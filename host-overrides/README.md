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

## The defects, and the fix

`~/.codex/config.toml` disables skills with `[[skills.config]]` entries. The schema takes **either** a `path` **or** a `name` selector, and every rule below was confirmed against the installed `codex-cli 0.147.0` binary by driving `initialize` + `skills/list` over stdio in an isolated `CODEX_HOME` (no thread, model, or network request). `SkillMetadata` in that response reports each skill's `name`, `path`, `scope` and `enabled`, so a disable is directly observable.

- a `name` selector disables the matching skill — the mechanism this plan relies on;
- the name matched is the `SKILL.md` frontmatter `name`, not the directory name;
- a plugin skill needs its fully qualified `<plugin manifest name>:<frontmatter name>`; a bare name does not match it;
- a user-scope skill with no plugin manifest above it *is* matched by its bare name;
- an entry carrying both `path` and `name` is silently ignored, so the installer must emit exactly one selector;
- a `path` selector is canonicalized, so it resolves through a symlink — and stops matching the moment that path no longer resolves.

That last property is what makes the existing config fragile, in two ways.

**Version pinning.** Five disables were pinned to `google-drive/0.1.11/...` while the installed payload is `0.1.16`, so those five selectors match nothing. `plugin-management/0.1.0` matches today and breaks on its next upgrade. Name selectors carry no version and cannot drift again.

**Symlink hops.** `~/.codex/skills/web-perf` is a symlink into `~/.agents/skills`, and its disable only works because the selector is canonicalized through that link. Once the installer removes the redundant `~/.codex/skills` links, the path stops resolving and `web-perf` silently re-enables — observed directly: dangling path leaves it `enabled: true`, while `name = "web-perf"` disables it. Migrating that entry to a name selector keeps the user's setting.

Disabling a skill is not the same as disabling its plugin: `.app.json` apps and MCP servers stay registered, so the Google Drive connector and its tools keep working. What is withheld is the workflow guidance.

Two entries point at payloads that are not installed at all: the `gmail/0.1.8` skill (gmail 0.1.10 ships no `skills/` directory) and the six `microsoft-foundry/**` paths (absent from this machine). The gmail entry is dropped as dead config; the foundry entries are kept verbatim by instruction, with the observation recorded in the plan.

## What is deliberately left alone

**The 20 `artifact-template-*` skills.** Each ships `agents/openai.yaml` with `policy.allow_implicit_invocation: false`, and Codex excludes such skills from the prompt (`core-skills/src/model.rs:108-118`, `ext/skills/src/host.rs:124-126`). They already cost nothing automatically while staying reachable as `$artifact-template-<name>`. The audit's aggregate-description finding assumed they were always loaded; in Codex they are not. No disable, no router, no aliases: their `artifact-template.json`, `assets/reference.pptx` and the required `connector_openai_default_templates` app all stay as shipped. A consolidating router would have to hard-code a version-bearing cache path — the same drift bug this work removes — to save context that is already zero.

**`imagegen` and `review-agent`.** Live, useful, and inside the regenerated system-skills directory. `review-agent` was a clean KEEP. `imagegen`'s disclosure findings are accepted rather than fixed, because the only durable lever is upstream.

**The three Claude Code plugin skills.** `settings.json` already sets `enabledPlugins["codex@openai-codex"] = false`, so they do not load. All three audited as KEEP; nothing to do. (The audit read `installed_plugins.json` alone and called them live — `settings.json` is the authority.)

**The eight Claude Desktop skills.** Toggling one off is an account-level UI action, and the payload is Anthropic-managed and proprietary (`pdf/SKILL.md` declares `license: Proprietary. LICENSE.txt has complete terms`). Nothing from this store is copied into the repo. Recommended default is to leave all eight enabled: the two flagged manuals still carry real capability behind them (`FORMS.md`, `REFERENCE.md`, `scripts/recalc.py`).

**OMP.** Provider discovery is non-recursive one level under a registered `skills/` root, and none of these four stores is such a root, so all 44 files are invisible to this harness today. Adding `skills.ignoredSkills` globs for names no provider yields would be configuration nobody can verify. The glob set is recorded in the plan for the day a release registers the Codex plugin cache.
