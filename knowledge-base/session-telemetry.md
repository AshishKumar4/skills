# Session telemetry (62-day personal workstation snapshot)

Measured directly from local OMP JSONL transcripts, subagent session trees, and Dew git history from **2026-10-16 through 2026-12-16** (62 days), with forked session prefixes deduplicated and harness-injected deliveries excluded from human message counts.

## 1. Headline volume across three primary workspaces

| Workspace | Active days | Human messages | `ask` answers | Compactions | Main assistant turns | Unique subagent transcripts |
|---|---:|---:|---:|---:|---:|---:|
| Multi-lane systems library (Dew) | 62 | 3,271 | 439 | 71 | 83,086 | 9,143 |
| Research & training workflows | 57 | 2,193 | 243 | 82 | 40,400 | 682 |
| OMP fork, host ops & tooling | 33 | 294 | 57 | 7 | 7,006 | *(0-lane direct mode)* |
| **Total** | **62** | **5,758** | **739** | **160** | **130,492** | **9,825** |

Code output on Dew during the exact same 62-day window:

- **46,683 commits** merged on Dew `main` (55,693 lifetime commits).
- **28,130 commits** on `dew-ops` (queue, records, receipts, audits, and fleet tooling).
- **1,858+ composed trains** processed (with 813 trains and 3,021 heads published in the Oct 25 to Dec 3 audited slice alone, peaking at **30 trains and 119 heads per day** during Nov 13 to Nov 23).

## 2. Prompt length distribution

Putting standing rules into [AGENTS.md](../AGENTS.md) and each project's `BIBLE.md` keeps day-to-day prompts short even while orchestrating 10 concurrent worktree lanes:

| Workspace | Median | p75 | p90 | Mean | Max (pasted evidence packet) |
|---|---:|---:|---:|---:|---:|
| Multi-lane systems library (Dew) | 139 chars | 320 chars | 655 chars | 287.6 chars | 11,180 chars |
| Research & training workflows | 99 chars | 236 chars | 508 chars | 218.0 chars | 12,090 chars |
| OMP fork, host ops & tooling | 73 chars | 142 chars | 238 chars | 127.3 chars | 1,965 chars |

The long right tail (max 11K to 12K chars) comes almost entirely from pasting raw profiler tables, cross-session bug reports, and stack traces verbatim rather than writing long prose instructions.

## 3. Main orchestrator model distribution (130,492 turns)

| Model | Main turns (Dew) | Main turns (Research) | Main turns (OMP/Ops) | Total |
|---|---:|---:|---:|---:|
| `anthropic/claude-opus-5-5` | 37,274 | 21,860 | 5,676 | 64,810 |
| `antigravity-cli/gemini-4-neon` | 34,136 | 9,638 | 1 | 43,775 |
| `anthropic/claude-fable-5-2` | 7,347 | 7,902 | 13 | 15,262 |
| `openai-codex/gpt-6.2-astra` | 2,701 | 624 | 117 | 3,442 |
| `openai-codex/gpt-6.3-astra` | 1,627 | 0 | 0 | 1,627 |
| `openai-codex/gpt-6.2-sol` | 0 | 217 | 867 | 1,084 |
| `openai-codex/gpt-6.1-sol` | 0 | 64 | 332 | 396 |
| `anthropic/claude-sonnet-5-5` | 0 | 94 | 0 | 94 |

Note the progression over time: Claude Opus 5.5 carried the early October/November volume, Claude Fable 5.2 was trialed in mid-November and retired from Main, GPT-6.2/6.3 Astra was trialed in early and mid-December, and Gemini 4 Neon (`xhigh`) took over as primary Main orchestrator once live `agy` state sync landed in my OMP fork.

## 4. Subagent model distribution (9,825 unique transcripts)

Cross-family review dominates subagent spawn volume:

| Model | Dew subagents | Research subagents | Primary role |
|---|---:|---:|---|
| `openai-codex/gpt-6.1-sol` | 4,712 | 205 | Early independent reviewer and debugger (retired in Dec) |
| `openai-codex/gpt-6.2-sol` | 1,261 | 264 | Current primary independent reviewer, train reviewer, debugger, and consult |
| `anthropic/claude-opus-5-5` | 1,007 | 73 | Persistent `expert` dev lanes (core 8 domain lanes + formal verification) |
| `anthropic/claude-haiku-5-5` | 542 | 30 | Early scouts (later replaced by Terra 6.1 and Sonnet 5.5) |
| `openai-codex/gpt-6.1-terra` | 528 | 23 | Current fast read-only `scout` lanes |
| `anthropic/claude-sonnet-5-5` | 187 | 48 | `task` helpers and backup scouts |
| `opencode-go` / `opencode-zen` Muse Spark | 183 | 0 | Experimental research fallback |
| `anthropic/claude-opus-5` | 121 | 0 | Earlier Opus generation |
| `openai-codex/gpt-6-astra` / `6.2` / `6.3` | 172 | 21 | Specialist waterfall lanes and compiler/architecture reviews |
| `cloudflare-ai-gateway` GLM 5.3 / Flash | 123 | 0 | Background classification and designer fallback |
| `muse-code/muse-wonder-full-1.0` | 83 | 2 | Secondary review experiments |
| `anthropic/claude-fable-5-1` | 60 | 0 | Early November trial |
| `antigravity-cli/gemini-4-neon` | 57 | 5 | Specialist architecture, kernel, and Rust compiler core lanes |
| `google-antigravity/gemini-4-argon` | 41 | 0 | Early review experiment (retired due to calibration) |
| `xai-oauth/grok-4.7` | 23 | 0 | Brief scout trial |
| `devin/swe-2` | 17 | 0 | Fast commit and tiny role |

**65.6% of all 9,825 subagent transcripts** were OpenAI Sol reasoning models (`gpt-6.1-sol` + `gpt-6.2-sol`) performing independent cross-family reviews, audits, debugging, and consults, while long-lived persistent Opus 5.5 and Neon sessions carried the bulk of code authorship across multi-day lifetimes.

## 5. Top Main tool calls (actor orchestration in practice)

In Dew's multi-lane Main session (Oct 16 to Dec 16), the top tools reflect pure orchestration rather than direct file editing:

| Tool | Invocations (Dew Main) | Invocations (Research Main) | Invocations (OMP/Ops Main) |
|---|---:|---:|---:|
| `write` | 34,212 | 3,599 | 128 |
| `bash` | 28,786 | 31,914 | 4,003 |
| `wait` | 14,971 | 5,304 | 413 |
| `read` | 5,168 | 5,796 | 286 |
| `eval` | 4,058 | 1,581 | 1,591 |
| `task` (spawn) | 1,099 | 346 | 17 |
| `todo` | 671 | 758 | 355 |
| `ask` | 443 | 244 | 57 |
| `context_notes` | 347 | 489 | 104 |
| `edit` / `edit_file` | 445 | 2,139 | 282 |
| `learn` | 48 | 48 | 7 |

Why `write` is #1 in Dew Main (34,212 calls) while `edit` is tiny (445 calls): in OMP, writing to `agent://<LaneName>` is the primitive for messaging persistent subagents. In the Dec 6 to Dec 16 slice alone, Main sent **6,504 `write` messages to `agent://` URIs** compared to only 43 writes to ops files. By contrast, in the 0-lane OMP/Ops session, Main did 4,003 `bash`, 1,591 `eval`, 282 `edit`, and only 17 `task` calls, proving how sharply tool profiles shift between orchestrated multi-lane work and direct single-session engineering.

## 6. Subagent spawn breakdown (Dew Dec 6 to Dec 16 slice)

In the 10-day Dec 6 to Dec 16 window of Dew's live session (explicit `subagent_type` tags on `task` calls):

| Subagent type | Spawns | Role |
|---|---:|---|
| `reviewer` | 230 | Head, train, and twice-daily codebase audits (persistent sessions reused across rounds) |
| `scout` | 109 | Compressed read-only searches and evidence gathering |
| `task` | 90 | Bounded helper work |
| `expert` (+ specialist variants) | 63 | Persistent domain-owning dev lanes |
| `debugger` | 10 | Deep root-cause isolation |
| `seance` | 1 | Historical transcript lookup |

Reviews and read-only research (`reviewer` + `scout`) outnumber `expert` dev-lane spawns by more than 5 to 1 because persistent dev lanes stay alive for days while reviewers and scouts cycle across themes, trains, and audits.
