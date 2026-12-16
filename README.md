# Agent rules and skills

This repository is the single source of truth for the global agent instructions and the skill library on this machine. Every harness reads it through symlinks, so an edit here is live everywhere at once.

## Layout

- `AGENTS.md` — canonical global instructions, loaded by omp, pi, Codex, and OpenCode.
- `harnesses/claude/CLAUDE.md` — Claude Code profile: imports `AGENTS.md` and adds the rules that apply only there.
- `harnesses/codex-opencode/AGENTS.md` — symlink to `AGENTS.md`; Codex and OpenCode have no include mechanism.
- `skills/<name>/` — one directory per skill, `SKILL.md` plus references. Frontmatter `name` must equal the directory name.
- `install-manifest.json` — which harness reads which global file and which skills.
- `host-overrides/` — configuration for vendor-owned skills whose text cannot be edited locally (Codex plugin caches, system skills).
- `archive/` — superseded source material kept for reference; never installed.
- `docs/prompt-memory-webapp/` — local viewer for prompt and transcript analysis. Its `data.json` is gitignored on purpose, because it can hold raw prompt and transcript content: generate or copy it locally before previewing.
- `work/` — sanitized work-machine global rules (`work/AGENTS.md`) and custom OMP dev-lane definition (`work/agents/expert.md`), kept separate from the root `AGENTS.md`. See [work/README.md](work/README.md).

## Related repository

- [AshishKumar4/my-agentic-setup](https://github.com/AshishKumar4/my-agentic-setup) ([`work-setup/`](https://github.com/AshishKumar4/my-agentic-setup/tree/main/work-setup), [START-HERE.md](https://github.com/AshishKumar4/my-agentic-setup/blob/main/work-setup/START-HERE.md)): full handbook and archive of my work OMP setup, sanitized configs (`config.yml`, `models.yml`), 7 operational templates, public skills, playbooks (build, prompting, evals, debugging, UI craft, multi-agent worktrees, mining skills/rubrics), and 4-month session telemetry.

## Install

```bash
node bin/install.mjs            # print the plan, change nothing
node bin/install.mjs --apply    # link every installed harness to this repo
node bin/install.mjs --verify   # exit non-zero if any link is missing or wrong
```

`--apply` replaces each harness path with a symlink into this repository. Files it replaces are moved to `~/.local/state/agent-rules/backup-<timestamp>/` with a `journal.json`; nothing is deleted. Harnesses are detected from `PATH`, editor extensions, and desktop launchers, so a harness that is not installed gets no links and its stale links are removed.

## Working on the library

- Edit here, then run `--verify`. There is no reverse sync: the installed paths are links, not copies.
- Add a skill as `skills/<name>/SKILL.md` with a `name` and a short `description` that states the task and when to use it. Keep reference material in sibling files behind pointers.
- Retire a skill by deleting its directory and adding the name to `retiredSkills` in the manifest so the next `--apply` removes its links.
- Run `python3 check-library.py .` before committing: it checks frontmatter, links, and references to retired skills.
