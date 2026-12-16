# Agent rules, skills, and personal setup handbook

This repository is the single source of truth for my personal global agent instructions, cross-harness symlinked skill library, sanitized `oh-my-pi` (OMP) fork configuration, and multi-agent engineering handbook. Every local coding harness reads `AGENTS.md` and `skills/` through symlinks, so an edit here goes live everywhere at once.

New here and want to adopt how I build with agents? Start with [START-HERE.md](START-HERE.md).

## Layout

- `START-HERE.md`: 15-minute onboarding guide for my personal multi-agent setup and the seven habits behind its velocity.
- `AGENTS.md`: canonical global instructions, loaded by `omp`, `pi`, Codex, OpenCode, and Antigravity CLI.
- `harnesses/claude/CLAUDE.md`: Claude Code profile importing `AGENTS.md` plus Claude-specific rules.
- `harnesses/codex-opencode/AGENTS.md`: symlink to `AGENTS.md` (Codex and OpenCode have no include mechanism).
- `omp/`: sanitized personal OMP setup ([README](omp/README.md)), `config.yml`, `models.yml`, custom agent definitions (`expert.md`, `reviewer.md`, `debugger.md`, `watchdog.md`), pre-tool hook (`ban-detachers.ts`), and wire-payload extension (`dump-payload.ts`).
- `knowledge-base/`: seven playbooks grounded in 62 days of raw OMP transcripts (5,758 human prompts, 739 `ask` answers, 9,825 subagent transcripts, 46,683 commits on Dew `main`, and multiple formal session/bug audits):
  - [multi-agent-orchestration.md](knowledge-base/multi-agent-orchestration.md): persistent domain lanes, `BIBLE.md`/`PLAN.md`, waterfall themes, cooperative multitasking, `agent://` actor messaging, and live advisor watchdogs.
  - [land-queue-and-ci.md](knowledge-base/land-queue-and-ci.md): composed train CI (peaking at 30 trains and 119 heads/day), causal red attribution, two-tier testing, cache hygiene, and the queue freeze rule.
  - [llm-model-benchmarks-and-routing.md](knowledge-base/llm-model-benchmarks-and-routing.md): 2-month empirical findings across Opus 5.5, Gemini 4 Neon, GPT-6.2/6.3 Astra, GPT-6.1/6.2 Sol, Fable 5.2, Sonnet 5.5, Terra 6.1, and SWE-2.
  - [prompting-playbook.md](knowledge-base/prompting-playbook.md): real prompting style, blunt steering, raw evidence packets, anti-bureaucracy pushback, and compaction recovery.
  - [meta-audits-and-failure-modes.md](knowledge-base/meta-audits-and-failure-modes.md): the 95% escape-bug audit, 568-verdict reviewer spend breakdown, 32-P0 brittleness audit, 85% layered-review proof, and Main's 12 recurring failure modes.
  - [engineering-philosophy.md](knowledge-base/engineering-philosophy.md): derive over declare, zero brittleness, fast by default, deep modules, behavioral E2E testing, and formal verification.
  - [session-telemetry.md](knowledge-base/session-telemetry.md): measured 62-day workstation telemetry.
- `templates/`: seven copy-pasteable operational templates ([index](templates/README.md)) for `BIBLE.md`, `PLAN.md`, waterfall theme briefs, composed review briefs, twice-daily whole-repo audits, model handovers, and session-history audits.
- `skills/<name>/`: one directory per skill (`SKILL.md` plus sibling references; frontmatter `name` matches directory name). Includes my authored workflow skills (`code-quality-audit`, `planning-review`, `review-fix-loop`, `root-cause-debug`, `frontend-polish`, `prompt-evaluation`, `no-ai-slop`, `thermo-nuclear-code-quality-review`, `read-owner-messages-raw`, `session-history-audit`, `semantic-duplicate-sweep`, `omp-session-cost-analysis`, `product-launch-video`).
- `install-manifest.json`: maps each harness to its global rules file and installed skill roots.
- `host-overrides/`: configuration for vendor-owned skills whose text cannot be edited locally.
- `archive/`: superseded source material kept for reference; never installed.
- `docs/prompt-memory-webapp/`: local viewer for prompt and transcript analysis (`data.json` is gitignored so raw transcript content stays local).
- `work/`: sanitized work-machine global rules (`work/AGENTS.md`) and custom OMP dev-lane definition (`work/agents/expert.md`), kept separate from the root `AGENTS.md`. See [work/README.md](work/README.md).

## Related repositories

- [AshishKumar4/oh-my-tau](https://github.com/AshishKumar4/oh-my-tau): my OMP fork with native Antigravity CLI state synchronization, Codex CLI wire parity, multi-account credential pools with per-family holds, prefix-bound compaction safety, live mid-turn advisor steering, and giant-session performance fixes.
- [AshishKumar4/my-agentic-setup](https://github.com/AshishKumar4/my-agentic-setup) ([`work-setup/`](https://github.com/AshishKumar4/my-agentic-setup/tree/main/work-setup), [START-HERE.md](https://github.com/AshishKumar4/my-agentic-setup/blob/main/work-setup/START-HERE.md)): full handbook and archive of my work-machine OMP setup, sanitized configs, templates, public skills, playbooks, and 4-month work telemetry.

## Install

```bash
node bin/install.mjs            # print the plan, change nothing
node bin/install.mjs --apply    # link every installed harness to this repo
node bin/install.mjs --verify   # exit non-zero if any link is missing or wrong
```

`--apply` replaces each harness path with a symlink into this repository. Replaced files move to `~/.local/state/agent-rules/backup-<timestamp>/` with a `journal.json`; nothing is deleted. Harnesses are detected from `PATH`, editor extensions, and desktop launchers, so uninstalled harnesses get no links and stale links are removed.

## Working on the library

- Edit here, then run `--verify`. There is no reverse sync: installed paths are symlinks, not copies.
- Add a skill as `skills/<name>/SKILL.md` with `name` and a short `description` stating the task and when to use it. Keep reference material in sibling files behind pointers.
- Retire a skill by deleting its directory and adding the name to `retiredSkills` in `install-manifest.json` so the next `--apply` removes its links.
- Run `python3 check-library.py .` before committing to verify frontmatter, links, and zero references to retired skills.
