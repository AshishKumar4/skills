#!/usr/bin/env python3
"""Static integrity checks for the consolidated instruction library.

Checks: frontmatter name/description, retired-skill references, relative link
targets, and description budget. Read-only; exits non-zero on any failure.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
MANIFEST = json.loads((ROOT / "install-manifest.json").read_text())
RETIRED = set(MANIFEST["retiredSkills"])
SKILLS = ROOT / "skills"
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")
SLASH_RE = re.compile(r"(?<![\w/])/([a-z][a-z0-9-]+)\b")
SKILL_URL_RE = re.compile(r"skill://([a-z][a-z0-9-]+)")
failures: list[str] = []
warnings: list[str] = []
descriptions: dict[str, int] = {}
skill_names = {p.name for p in SKILLS.iterdir() if (p / "SKILL.md").is_file()}

for skill_dir in sorted(SKILLS.iterdir()):
    skill_md = skill_dir / "SKILL.md"
    if not skill_md.is_file():
        failures.append(f"{skill_dir}: missing SKILL.md")
        continue
    text = skill_md.read_text()
    match = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not match:
        failures.append(f"{skill_md}: missing frontmatter")
        continue
    front = match.group(1)
    name = re.search(r"^name:\s*(.+)$", front, re.M)
    if not name or name.group(1).strip().strip('"') != skill_dir.name:
        failures.append(f"{skill_md}: frontmatter name does not match directory")
    desc = re.search(r"^description:\s*(.*)$", front, re.M)
    if not desc or not desc.group(1).strip():
        failures.append(f"{skill_md}: missing description")
    else:
        body = desc.group(1).strip()
        if body in ("|", ">"):
            cont = re.search(r"^description:\s*[|>]\n((?:[ \t]+.*\n?)+)", front, re.M)
            body = " ".join(line.strip() for line in cont.group(1).splitlines()) if cont else ""
        descriptions[skill_dir.name] = len(body)

for md in sorted(ROOT.rglob("*.md")):
    if ".git" in md.parts or "archive" in md.parts:
        continue
    text = md.read_text()
    for target in LINK_RE.findall(text):
        if re.match(r"^[a-z]+://", target) or target.startswith("#") or target.startswith("mailto:"):
            continue
        target_path = target.split("#", 1)[0]
        if not target_path:
            continue
        resolved = (md.parent / target_path).resolve()
        if not resolved.exists():
            parts = Path(target_path).parts
            first = parts[0] if parts and parts[0] not in (".", "..") else (parts[1] if len(parts) > 1 else "")
            real_reference = bool(first) and (md.parent / first).exists()
            (failures if real_reference else warnings).append(f"{md.relative_to(ROOT)}: dangling link {target}")
    for token in SKILL_URL_RE.findall(text):
        if token in RETIRED:
            failures.append(f"{md.relative_to(ROOT)}: references retired skill://{token}")
    for token in SLASH_RE.findall(text):
        if token in RETIRED:
            failures.append(f"{md.relative_to(ROOT)}: references retired /{token}")
    for token in re.findall(r'Skill tool[^\n]*?"([a-z][a-z0-9-]+)"', text):
        if token in RETIRED:
            failures.append(f"{md.relative_to(ROOT)}: Skill-tool call to retired {token}")

print(f"skills: {len(skill_names)}")
print(f"description chars total: {sum(descriptions.values())}; max: {max(descriptions.values())}")
long = {k: v for k, v in descriptions.items() if v > 300}
if long:
    print("descriptions over 300 chars:", long)
for warning in warnings:
    print("WARN", warning)
for failure in failures:
    print("FAIL", failure)
sys.exit(1 if failures else 0)
