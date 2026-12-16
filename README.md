# Agent rules and skills

This repository is the single source of truth for my global agent instructions and cross-harness skill library. Every local harness reads `AGENTS.md` and `skills/` through symlinks, so an edit here goes live everywhere at once.

Want the full setup handbook, sanitized OMP configs, multi-agent playbooks, model benchmarks, and templates? See [AshishKumar4/my-agentic-setup](https://github.com/AshishKumar4/my-agentic-setup) ([START-HERE.md](https://github.com/AshishKumar4/my-agentic-setup/blob/main/START-HERE.md)).

## Layout

- `AGENTS.md`: canonical global instructions, loaded by `omp`, `pi`, Codex, OpenCode, and Antigravity CLI.
- `harnesses/claude/CLAUDE.md`: Claude Code profile importing `AGENTS.md` and adding Claude-specific rules.
- `harnesses/codex-opencode/AGENTS.md`: symlink to `AGENTS.md` (Codex and OpenCode have no include mechanism).
- `skills/<name>/`: one directory per skill (`SKILL.md` plus sibling references; frontmatter `name` matches the directory name). Includes my authored workflow skills (`code-quality-audit`, `planning-review`, `review-fix-loop`, `root-cause-debug`, `frontend-polish`, `prompt-evaluation`, `no-ai-slop`, `thermo-nuclear-code-quality-review`, `raw-messages`, `session-audit`, `dedup-audit`, `session-cost`, `launch-video`).
- `install-manifest.json`: maps each harness to its global rules file and installed skill roots.
- `host-overrides/`: configuration for vendor-owned skills whose text cannot be edited locally (Codex plugin caches, system skills).
- `archive/`: superseded source material kept for reference; never installed.
- `docs/prompt-memory-webapp/`: local viewer for prompt and transcript analysis (`data.json` is gitignored on purpose so raw transcript content stays local).
- `work/`: sanitized work-machine global rules (`work/AGENTS.md`) and custom OMP dev-lane definition (`work/agents/expert.md`), kept separate from the root `AGENTS.md`. See [work/README.md](work/README.md).

## Related repositories

- [AshishKumar4/my-agentic-setup](https://github.com/AshishKumar4/my-agentic-setup): full operator handbook and archive for both machines:
  - **Personal workstation setup (root):** [START-HERE.md](https://github.com/AshishKumar4/my-agentic-setup/blob/main/START-HERE.md), sanitized OMP configs, agents (`expert`, `reviewer`, `debugger`, `watchdog`), hook/extension, 7 operational templates, and 9 playbooks (multi-agent orchestration, land queue/CI, formal verification, full-stack UI and delivery, LLM benchmarks and routing, prompting, meta-audits, engineering philosophy, workstation telemetry).
  - **Work-machine setup ([`work-setup/`](https://github.com/AshishKumar4/my-agentic-setup/tree/main/work-setup)):** [work-setup/START-HERE.md](https://github.com/AshishKumar4/my-agentic-setup/blob/main/work-setup/START-HERE.md), sanitized configs, 7 templates, archived public skills, 9 playbooks, and 4-month work telemetry.
- [AshishKumar4/oh-my-tau](https://github.com/AshishKumar4/oh-my-tau): my OMP fork with native Antigravity CLI state synchronization, Codex CLI wire parity, multi-account credential pools with per-family holds, prefix-bound compaction safety, live mid-turn advisor steering, and giant-session performance fixes.

## Install

```bash
node bin/install.mjs            # print the plan, change nothing
node bin/install.mjs --apply    # link every installed harness to this repo
node bin/install.mjs --verify   # exit non-zero if any link is missing or wrong
```

`--apply` replaces each harness path with a symlink into this repository. Replaced files move to `~/.local/state/agent-rules/backup-<timestamp>/` with a `journal.json`; nothing is deleted. Harnesses are detected from `PATH`, editor extensions, and desktop launchers, so uninstalled harnesses get no links and stale links are removed.

## Working on the library

- Edit here, then run `--verify`. There is no reverse sync: installed paths are symlinks, not copies.
- Add a skill as `skills/<name>/SKILL.md` with `name` and a short `description` that states the task and when to use it. Keep reference material in sibling files behind pointers.
- Retire a skill by deleting its directory and adding the name to `retiredSkills` in `install-manifest.json` so the next `--apply` removes its links.
- Run `python3 check-library.py .` before committing to verify frontmatter, links, and zero references to retired skills.
