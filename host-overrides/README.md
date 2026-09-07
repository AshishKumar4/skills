# Host-owned skill configuration

Four instruction stores on this machine are owned by a host, not by this repo: Codex system skills, the Codex plugin cache, the Claude Code plugin cache, and the Claude Desktop skills payload. The audit of those 44 `SKILL.md` files produced findings that cannot be fixed by editing the files: every store either regenerates or is replaced on upgrade.

This directory holds the remediation that *is* durable — host configuration — plus the named prerequisites for the findings that have no local mechanism.

[`install-plan.json`](install-plan.json) is the machine-readable plan and the single source of truth for what the installer applies. This file explains the mechanism behind it and why several findings are deliberately left unfixed.

## Why the files are not edited

| Store | Regeneration evidence |
| --- | --- |
| `~/.codex/skills/.system/` | `codex-rs/skills/src/lib.rs:41-53` — on a fingerprint mismatch Codex calls `remove_dir_all` on the whole directory and rewrites it from the binary. |
| `~/.codex/plugins/cache/` | Vendor payload keyed by version directory; a plugin upgrade installs a new tree beside it. |
| `~/.claude/plugins/cache/` | Same shape, plus a `marketplaces/` twin already on disk. |
| `~/.config/Claude/local-agent-mode-sessions/skills-plugin/` | Per-session directory keyed by account and session uuid, carrying `lastUpdated`; the catalogue description is served from `manifest.json`, not read from the file. |

A file edit in any of these buys time until the next upgrade or sync, so it is not a fix.

## The one live defect, and its fix

`~/.codex/config.toml` disables skills with `[[skills.config]]` entries. The schema takes **either** a `path` **or** a `name` selector:

- a `path` selector is canonicalized and matches one absolute file (`core-skills/src/config_rules.rs:107-109`);
- a `name` selector matches every loaded skill whose name equals it (`core-skills/src/config_rules.rs:86-98`);
- an entry carrying both is ignored with a warning (`config_rules.rs:119-122`).

Plugin skills are namespaced `<plugin-name>:<skill-name>` (`core-skills/src/loader/namespace.rs:10-12`), so `google-drive:google-docs` names the skill regardless of which version directory it lives in.

Five of the existing disables were pinned to `google-drive/0.1.11/...` while the installed payload is `0.1.16`. Those five selectors match nothing, so the skills the user disabled are loading — including the 1,001-character `google-docs` description. Migrating them to name selectors restores the intent and cannot drift again.

Disabling a skill is not the same as disabling its plugin: `.app.json` apps and MCP servers stay registered, so the Google Drive connector and its tools keep working. What is withheld is the workflow guidance.

## What is deliberately left alone

**The 20 `artifact-template-*` skills.** Each ships `agents/openai.yaml` with `policy.allow_implicit_invocation: false`, and Codex excludes such skills from the prompt (`core-skills/src/model.rs:108-118`, `ext/skills/src/host.rs:124-126`). They already cost nothing automatically while staying reachable as `$artifact-template-<name>`. The audit's aggregate-description finding assumed they were always loaded; in Codex they are not. No disable, no router, no aliases: their `artifact-template.json`, `assets/reference.pptx` and the required `connector_openai_default_templates` app all stay as shipped. A consolidating router would have to hard-code a version-bearing cache path — the same drift bug this work removes — to save context that is already zero.

**`imagegen` and `review-agent`.** Live, useful, and inside the regenerated system-skills directory. `review-agent` was a clean KEEP. `imagegen`'s disclosure findings are accepted rather than fixed, because the only durable lever is upstream.

**The three Claude Code plugin skills.** `settings.json` already sets `enabledPlugins["codex@openai-codex"] = false`, so they do not load. All three audited as KEEP; nothing to do. (The audit read `installed_plugins.json` alone and called them live — `settings.json` is the authority.)

**The eight Claude Desktop skills.** Toggling one off is an account-level UI action, and the payload is Anthropic-managed and proprietary (`pdf/SKILL.md` declares `license: Proprietary. LICENSE.txt has complete terms`). Nothing from this store is copied into the repo. Recommended default is to leave all eight enabled: the two flagged manuals still carry real capability behind them (`FORMS.md`, `REFERENCE.md`, `scripts/recalc.py`).

**OMP.** Provider discovery is non-recursive one level under a registered `skills/` root, and none of these four stores is such a root, so all 44 files are invisible to this harness today. Adding `skills.ignoredSkills` globs for names no provider yields would be configuration nobody can verify. The glob set is recorded in the plan for the day a release registers the Codex plugin cache.
