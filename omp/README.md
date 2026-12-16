# Personal oh-my-pi (OMP) setup

On my personal Linux workstation, I run a custom fork of [oh-my-pi](https://github.com/can1357/oh-my-pi) at [AshishKumar4/oh-my-tau](https://github.com/AshishKumar4/oh-my-tau), compiled to a single Bun binary at `~/.bun/bin/omp` with configuration under `~/.omp/agent/`.

## Files in this folder

| Path | What it holds |
|---|---|
| [config.yml](config.yml) | Sanitized snapshot of `~/.omp/agent/config.yml` (model roles, fallback chains, compaction order, memory backend, tool flags) |
| [models.yml](models.yml) | Sanitized snapshot of `~/.omp/agent/models.yml` (1.05M context-window overrides and custom gateway model pattern) |
| [agents/expert.md](agents/expert.md) | Persistent waterfall dev-lane agent (`@slow`, worktree isolation, cooperative multitasking, zero-brittleness rules) |
| [agents/reviewer.md](agents/reviewer.md) | Two-axis correctness + design reviewer (`@REVIEWER`, 8-point P0 anti-pattern hunt, cross-boundary sibling/consumer sweep) |
| [agents/debugger.md](agents/debugger.md) | Root-cause diagnosis agent (`@DEBUGGER`, minimal repro loop, CONFIRMED/INFERENCE/UNKNOWN contract, never ships fixes) |
| [agents/watchdog.md](agents/watchdog.md) | Advisor/watchdog prompt catching Main's recurring orchestration failures in real time |
| [hooks/pre/ban-detachers.ts](hooks/pre/ban-detachers.ts) | Pre-tool hook blocking `setsid`, `nohup`, and `disown` so background jobs always wake `wait` |
| [extensions/dump-payload.ts](extensions/dump-payload.ts) | Inert wire-payload dumper (active only when `OMP_PAYLOAD_DUMP_DIR` is set) for verifying prompt-cache breakpoints |

## Why I maintain a fork (`AshishKumar4/oh-my-tau`)

Stock `oh-my-pi` moves fast, and my personal multi-lane sessions push its limits (1+ GB main JSONL transcripts, 10 persistent worktree lanes running concurrently, and frequent model switching across providers). My fork (currently on `e4f67c2652` over upstream `19.4.5`) adds six groups of capabilities:

1. **Native Antigravity CLI (`agy`) synchronization instead of lossy handoffs.** Running Gemini 4 Neon through `agy` used to restart the conversation with a handoff whenever OMP rewrote or compacted a message, throwing away prompt cache and making the agent forget context. The fork syncs missed turns, compaction summaries, and parked tool calls into the live `agy` conversation via `<conversation_update>` instead of starting over, routes `agy` user questions through OMP forms, keeps OMP's `read`/`write`/`grep` available over MCP for internal `agent://` and `history://` URIs, and delivers mid-turn advisor notes, peer messages, and background job results directly into a running `agy` turn without waiting for user input.
2. **Codex CLI wire parity and latest model routing.** Tracks current Codex CLI wire surfaces (0.177.1) and adds catalog pricing and routing for GPT-6.3 Astra alongside GPT-6.2 Sol and Claude Fable/Opus/Sonnet 5.5.
3. **Multi-account credential pools with priority and per-family holds.** Supports multiple OAuth accounts per provider with explicit `priority`, `reservePct`, cooldown handling, and namespace-scoped holds (for example, holding one model family on an account without disabling the account for other models).
4. **Compaction safety for prefix-bound thinking models.** Routine threshold, idle, and incomplete compaction passes skip mechanical `shake` on models whose reasoning tokens are prefix-bound (so cache prefixes stay intact and APIs do not drop reasoning blocks); overflow compaction still allows it. Responses replay also skips reasoning IDs the API already recorded as removed on a changed prefix.
5. **Giant-session performance.** Live sessions routinely pass 1 GB on disk with thousands of subagent transcripts. The fork makes persisted-message indexing, tree-fork position tracking, and change-journal drafts incremental; renders `history://` transcripts on a worker thread; caches subagent history openings in SQLite (`subagent-history.db`); scores giant `mnemopi` recall rows on their first and last 128K characters; and shares string trees in Codex fork snapshots instead of deep-copying per request.
6. **Live advisor isolation and mid-turn delivery.** Marks every advisor note explicitly as coming from the advisor (never the user) with user instructions taking precedence, and wakes running turns on any queued aside rather than holding notes until the user types.

To install the fork from source or update the binary:

```bash
git clone https://github.com/AshishKumar4/oh-my-tau.git
cd oh-my-tau
bun install
cd packages/coding-agent && bun run build
./dist/omp --smoke-test
cp -p dist/omp ~/.bun/bin/omp.new && mv -f ~/.bun/bin/omp.new ~/.bun/bin/omp
```

Back up `~/.bun/bin/omp` before replacing it so rollback is one `install -m 755` command. Running OMP sessions keep their loaded binary until you restart them.

## Model role design

Every role in [config.yml](config.yml) maps to a distinct model family and effort level based on 2 months of live production audits (see [LLM benchmarks and routing](../knowledge-base/llm-model-benchmarks-and-routing.md)):

| Role | Configured model | Where it runs |
|---|---|---|
| `default` / `NEON` | `openai-codex/gpt-6.3-astra:max` or `antigravity-cli/gemini-4-neon:xhigh` | Primary orchestrator (Main) depending on task and quota; Neon leads long multi-lane orchestration |
| `slow` | `anthropic/claude-opus-5-5:xhigh` | Persistent `expert` dev lanes (most reliable steady-state defaults and sustained domain ownership) |
| `REVIEWER` / `DEBUGGER` | `openai-codex/gpt-6.2-sol:xhigh` | Independent cross-model code reviews, train reviews, root-cause debugging, and read-only consults |
| `advisor` / `ASTRA` | `openai-codex/gpt-6.3-astra:high` | Live watchdog/advisor and selective high-complexity specialist lanes |
| `plan` | `openai-codex/gpt-6.2-astra:xhigh` | Dedicated architectural and compiler/formal-verification reviews |
| `task` | `anthropic/claude-sonnet-5-5:xhigh` | Light, self-contained helper tasks |
| `smol` | `openai-codex/gpt-6.1-terra:xhigh` | Fast, compressed read-only `scout` searches |
| `commit` / `tiny` | `devin/swe-2:max` | Fast commit drafting, titles, and bulk classification |

Three config settings prevent silent quality drops:

- `retry.modelFallback: false` stops OMP from silently downgrading a session to a weaker model on transient errors.
- `retry.waitForUsageReset: true` waits cleanly on rate limits instead of thrashing or failing mid-turn.
- `compaction.methodOrder: [remote, shake, snapcompact, soft]` prefers native provider compaction first, falling back to mechanical shaking and snapshot compaction.

## Guardrails and memory

- **Memory backend:** `mnemopi` with `polyphonicRecall`, `enhancedRecall`, and `proactiveLinking` enabled, plus `autolearn` enabled so operational fixes turn into managed skills automatically.
- **Disabled built-in tools:** `glob`, `grep`, `manage_skill`, and `find` are disabled in favor of direct `bash` (`rg`, `fd`, `git grep`) and explicit repo-tracked skills.
- **Pre-tool hook (`ban-detachers.ts`):** blocks `setsid`, `nohup`, and `disown` in `bash` tool calls because detached shells never wake OMP's reactive `wait` tool. Background work uses `run_in_background` or managed systemd user services instead.
- **Host protection:** On a workstation running 10+ agents, `/tmp` is RAM (`tmpfs`), and OMP's `read` tool routes compiled ELF binaries through Ghidra (10 parallel decompilers). All agent definitions explicitly forbid scratch/builds in `/tmp`, forbid local heavy compute on the orchestration host, and forbid passing compiled binaries to `read`.
