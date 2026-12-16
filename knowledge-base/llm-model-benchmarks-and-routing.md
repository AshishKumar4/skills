# LLM model benchmarks and role routing

Over 62 days (2026-10-16 to 2026-12-16), I ran 130,300+ main orchestrator turns and 9,825 subagent sessions across virtually every frontier model family available through OMP, switching models live on real production codebases and commissioning independent audits whenever I rotated models.

These are not synthetic coding benchmarks. Every observation below comes from live multi-week workloads (systems ML, GPU/TPU kernels, e-graph compilers, Rust + Lean 4/Verus formal verification, distributed infrastructure, and TypeScript/Bun tooling), along with honest caveats where comparisons were not controlled A/B trials.

## 1. Current production role map (2026-12-16)

| Role | Primary model + effort | Backup / specialist | Why this pairing won |
|---|---|---|---|
| **Main orchestrator (multi-lane)** | `antigravity-cli/gemini-4-neon:xhigh` | `openai-codex/gpt-6.3-astra:max` (single-session) | Best long-horizon architectural synthesis, fastest multi-tool turns, and strongest cross-domain reasoning once OMP sync keeps its context unbroken. |
| **Core persistent dev lanes (`expert`)** | `anthropic/claude-opus-5-5:xhigh` | `antigravity-cli/gemini-4-neon:xhigh` or `openai-codex/gpt-6.3-astra:high` on selected high-complexity tracks | Most dependable sustained implementation across 8+ concurrent domain lanes; highest rate of landed defaults that hold without follow-up breakage. |
| **Greenfield compiler + formal proofs** | Pair: `gemini-4-neon:xhigh` (core Rust compiler) + `claude-opus-5-5:xhigh` (Lean 4/Verus proofs) | Dedicated `gpt-6.2-astra:xhigh` architecture reviewer | Neon drives rapid clean systems architecture and Python deletion; Opus grinds through exhaustive Aeneas/Lean 4 and Verus proof obligations; Astra audits soundness and stage boundaries. |
| **Code review, train review & audits (`REVIEWER`)** | `openai-codex/gpt-6.2-sol:xhigh` | `openai-codex/gpt-6.2-astra:xhigh` (compiler/formal) | Sharpest cross-model bug hunter; catches silent bugs, sibling divergences, and contract breaks that Anthropic and Gemini builders miss. Strictly better than retired `gpt-6.1-sol`. |
| **Root-cause debugging & consults (`DEBUGGER`, `SolConsult`)** | `openai-codex/gpt-6.2-sol:xhigh` | None | Relentless trace-and-verify discipline; never hand-waves past a failing witness. |
| **Live advisor / watchdog (`advisor`)** | `openai-codex/gpt-6.3-astra:high` | `gpt-6.2-sol:xhigh` | Different model family from Main; catches rule drift, premature claims, and process creep mid-turn. |
| **Fast read-only search (`smol` / `scout`)** | `openai-codex/gpt-6.1-terra:xhigh` | `anthropic/claude-sonnet-5-5:xhigh` | Fast, cheap, compressed codebase mapping without burning frontier coding quota. |
| **Helper tasks (`task`)** | `anthropic/claude-sonnet-5-5:xhigh` | `muse-code/muse-wonder-full-1.0` | Good for trivial bounded chores; never used for design or expert ownership. |
| **Commits, titles, classification (`commit`, `tiny`)** | `devin/swe-2:max` | `openai-codex/gpt-5.6-luna` | Near-instant commit message synthesis and small background tasks. |

## 2. Head-to-head empirical findings by model family

### Claude Opus 5.5 (`xhigh`)
- **Where it shines:** Persistent domain-owning `expert` lanes executing 10-to-30-item waterfall themes. In Dew's Dec 3 session audit (Oct 25 to Dec 3, not a controlled A/B):
  - **GEMM kernels:** Opus shipped the most defaults that held on main (**86 published / 55 returned**, compared to Neon GEMM's **10 published / 30 returned**).
  - **Algebra engine:** Slower per head than Sol, but shipped zero P0s in the audited window (compared to Sol's 6 P0s).
  - **Formal verification partner:** Pairs cleanly with Neon on unbounded Lean 4 / Verus proof work (`RimeVerifyOpus`).
- **Observed failure modes:**
  - **Poor Main orchestrator over multi-week sessions:** Repeatedly added defensive bureaucracy, extra gates, canaries, and temporary ledgers after incidents; forgot standing owner orders across compactions; overstated subcomponent completion as "DONE"; and serialized heads instead of letting waterfall themes flow.
  - **Defensive guard creep and CPU-only guesses:** When unchecked, Opus coding lanes tend to add static safety caps (`MAX_*`, `WIDTH` ceilings), conservative mode gates, and precision taxes that silently disable fast GPU paths. Hardening [omp/agents/expert.md](../omp/agents/expert.md) and [omp/agents/reviewer.md](../omp/agents/reviewer.md) to block every eliminable guard at P0 directly counters this habit.
  - **Effort sensitivity:** Dropping Opus from `xhigh` to `high` produced a noticeable drop in design judgment; keep core lanes locked to `xhigh`.

### Gemini 4 Neon (`xhigh`, via Antigravity CLI)
- **Where it shines:**
  - **Primary orchestrator (Main):** Strongest strategic synthesis, fastest multi-tool execution (often running 50 to 100 tool calls inside one coherent turn), and strongest cross-domain architecture intuition (e.g., designing clean compiler seams, analyzing CUPTI traces, and driving greenfield Rust compiler crates).
  - **Creative problem solving:** Better at stepping back from local patches to propose unifying architectural restructurings.
- **Observed failure modes:**
  - **Higher defect/fix-up rate in tricky low-level kernel writing:** In the Dec 3 audit, Neon Attention shipped the most rows per day, but at least **42 heads needed follow-up fixes** later, and Neon GEMM had a 10/30 publish-to-return ratio. Works best on kernels when paired with strict Sol 6.2 review and off-GPU `ptxas`/HLO verification, or assigned to greenfield architecture/compiler work while Opus holds steady-state kernel maintenance.
  - **Harness-induced "dementia" (fixed in my OMP fork):** Before we fixed OMP <-> `agy` state sync (`26c6fa3519`), any message rewrite or compaction triggered a fresh `agy` handoff that dropped prompt cache and made Neon look forgetful. Running Neon at medium effort instead of `xhigh` also degraded reasoning sharply. Always run Neon at `xhigh` with live state sync rather than handoffs.
  - **Mid-turn advisor blindness (fixed in `e4f67c2652`):** Because Neon executes long multi-tool turns inside one OMP step, queued advisor notes used to wait until user input unless the harness explicitly steered all queued asides into the running turn.

### GPT-6.2 Sol & GPT-6.1 Sol (`xhigh`)
- **Where it shines:**
  - **Gold standard for independent review, debugging, and consults.** Across 9,825 subagent transcripts, Sol accounted for over 6,400 runs (4,917 `gpt-6.1-sol` early on, then 1,525 `gpt-6.2-sol` after upgrading and retiring 6.1).
  - **Layered review value:** In the Dec 3 audit, **85% of P1 bugs caught in composed train review had not been caught in individual head review**, proving that running persistent Sol reviewers at both the head level and the composed train level catches distinct interaction defects.
  - **Upgrading 6.1 -> 6.2 Sol:** GPT-6.2 Sol substantially reduced false-positive nitpicking and improved cross-boundary invariant tracing compared to 6.1 Sol (which we retired from `@REVIEWER` in December).
- **Observed failure modes:**
  - **Over-caution and synthetic edge-case nitpicking when unguided:** Left with a generic review prompt, Sol will spend 6 rounds arguing over constructed extreme inputs (like subnormals or `2^128` cancellation edges no real workload emits) and formatting/test nits while missing real sibling-invariant bugs. Explicitly banning gate-owned nits and synthetic extremes in `reviewer.md` and adding the 3-item Blast-Radius Checklist cut wasted rounds dramatically.
  - **Risky as a solo high-speed writer:** As an algebra coding lane, Sol moved fastest per head but introduced 6 P0s in the audited window. It is far stronger critiquing, debugging, and consulting than carrying an unsupervised multi-week writing lane.

### GPT-6.2 Astra & GPT-6.3 Astra (`high` / `xhigh` / `max`)
- **Where it shines:**
  - **Deep single-shot reasoning, high-stakes compiler/architecture reviews (`AstraRustReviewer` on `gpt-6.2-astra:xhigh`), live advisor role, and targeted massive waterfall themes.**
  - When reasoning effort actually engages deeply, Astra spots subtle soundness, concurrency, and cross-layer design holes faster than any other model.
- **Observed failure modes (critical harness finding):**
  - **ChatGPT/Codex OAuth low-thinking quirk (Dec 12 investigation):** When running GPT-6.3 Astra through Codex OAuth sign-in, OpenAI's backend spent noticeably fewer reasoning tokens than equivalent API-key calls even when OMP sent `reasoning: { effort: "max", summary: "auto", context: "all_turns" }` verbatim (confirmed matching upstream `openai/codex` behavior). This made Astra feel under-thought as a long-running Main orchestrator on Dew, where it also fell into polling/eval waits and stalled multi-lane flow.
  - **Takeaway:** Always inspect actual thinking depth and turn behavior after adopting a new model release rather than trusting release notes. On Dew, we rotated Main back to Gemini 4 Neon (`xhigh`) while keeping Astra on advisor, single-session deep work, and dedicated `gpt-6.2-astra:xhigh` architecture/compiler reviews.

### Claude Fable 5.2
- **Findings from November trials:** Tested both as Main orchestrator and on specialist expert lanes.
  - Capable on general software tasks, but on multi-lane orchestration it proved **overly cautious and slow to commit**, adding unnecessary approval stops, extra verification runs, and conservative reversals.
  - On kernel optimization and frontier ML work, it did not justify its higher quota burn over Opus 5.5 `xhigh`. We retired Fable from Main and banned it from consult lanes.

### Secondary & fast models (Sonnet 5.5, Terra 6.1, SWE-2, Muse Wonder, Gemini Argon, Grok 4.7)
- **`devin/swe-2:max`:** Fast, reliable default for `commit` and `tiny` roles.
- **`openai-codex/gpt-6.1-terra:xhigh`:** Strong default for `smol` read-only scouts; compresses large code searches cleanly.
- **`anthropic/claude-sonnet-5-5:xhigh`:** Reliable for bounded `task` helpers and fast backup scouts; noticeably weaker than Opus 5.5 on multi-file domain ownership.
- **`muse-code/muse-wonder-full-1.0`:** Tested head-to-head against Sol 6.1 for reviews in October; produced useful second opinions and stays in fallback chains, though Sol 6.2 remains the primary reviewer.
- **`google-antigravity/gemini-4-argon`:** Fast, but poorly calibrated in confidence/severity judgments; kept off critical review paths.
- **`xai-oauth/grok-4.7`:** Tested briefly for scouts; replaced by Terra 6.1 and Sonnet 5.5 for better search precision.

## 3. Operational rules that matter more than model choice

Three findings held across every model swap we tried:

1. **Cross-family review is non-negotiable.** Never review Claude code only with Claude, or Gemini code only with Gemini. Shared training biases cause same-family reviewers to agree with the author's blind spots.
2. **Process failures beat model intelligence.** Our Dec 3 audit concluded that *no model saved Main from bad process*: when Main ran blocking train reviews, added bureaucracy after incidents, skipped raw owner messages after compaction, or fed lanes 1-row fragments, Opus, Fable, Astra, and Neon all stalled. Fixing the workflow in `BIBLE.md` and `reviewer.md` gave a larger jump in shipping quality than any single model upgrade.
3. **Reuse persistent reviewer sessions.** Spawning a fresh reviewer per commit destroys prompt cache and forces the reviewer to reread the entire subsystem every time. Keeping one persistent `reviewer` session per domain (and one persistent `TrainReviewer` for trains), rotating only near context limits or when concurrent reviews need a second slot, cut review latency and token spend sharply while improving architectural continuity.
