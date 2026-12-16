# Meta-audits and recurring multi-agent failure modes

High agent throughput hides failure modes until you measure them. Between October and December 2026, I commissioned recurring codebase audits, session-history audits, escape-bug meta-audits, and brittleness sweeps across Dew and my multi-week OMP sessions.

Every major rule in `AGENTS.md`, `BIBLE.md`, `omp/agents/expert.md`, and `omp/agents/reviewer.md` came directly from empirical failures caught in these audits.

## 1. The 95% escape-bug discovery (why unit tests and reviews miss real bugs)

When real production workloads kept hitting bugs despite hundreds of passing unit tests and strict AI code reviews, we ran a formal meta-audit across two windows (Nov 20 to Dec 11 and Dec 12 to Dec 13, 2026):

- **Nov 20 to Dec 11 (1,751 audited review/audit observations; 38 serious production/integration failures):**
  - **36 of 38 (95%)** serious defects depended on **scale, execution order, resource lifetime, or topology (21)** or **cross-feature combinations / round trips (15)**.
  - In a 40-finding traced sample of review escapes: **25 stopped short of the affected workflow**, **13 introduced a second owner for existing behavior**, and **9 edited shared code without checking the real consumer**.
- **Dec 12 to Dec 13 (18 real multi-GPU integration bugs):**
  - **17 of 18 (94%)** were cross-feature combinations, sharding-mode interactions, full-lifecycle (`train -> warm eval -> save -> resume -> score`) failures, `O(N^2)`/scale explosions, serialization limits, or cross-repo consumer contract mismatches.
  - **0 of 18** were caught by pre-merge code review before live execution hit them.

### Where AI reviewer attention actually went (568 verdicts / 256 BLOCKs)

Auditing 568 reviewer verdicts (256 blocking messages) from Dec 12 to Dec 13 showed why reviewers missed all 18 real bugs:

| Verdict category | Blocking verdicts | Share | What went wrong |
|---|---:|---:|---|
| Real local bugs, races, crashes | 83 | 32.4% | Valuable, but narrowly scoped to local diffs |
| **Test and witness-only blocks** | **77** | **30.1%** | Burned nearly a third of review budget arguing over test structure |
| **Deterministic lint, privacy, docstrings, unused imports, commit wording** | **33** | **12.9%** | Stuff mechanical hooks and linters should catch in 2 seconds |
| **Constructed synthetic math extremes** | **8 (+4 train P0s)** | **3.1%** | Spent 6 review rounds on unreachable synthetic formulas while missing a 1-line sibling invariant bug right next to a patched function |
| Other / non-blocking / overlap | 55 | 21.5% | Low-value churn |

Nearly half of all blocking review traffic was pure noise or belonged in deterministic tooling.

### The four-pillar structural fix

Instead of telling reviewers to "try harder", we changed the system mechanically:

1. **One fast composed E2E smoke gate (`~45 to 60s` on CPU):** exercises the real stacked feature combination end to end (`prepare -> step -> warm eval -> save -> resume -> score`, backward nonzero gradients, sharding modes, and scale ceilings). Mandatory pre-queue whenever core shared modules change.
2. **Offload 100% of deterministic checks out of LLM review:** move privacy scanning, formatting, unused imports, commit-text rules, and static slop lint into pre-commit hooks and `precheck`. Ban test-only and synthetic-extreme blocks in `reviewer.md`.
3. **Mandatory 3-item Blast-Radius Checklist in every review brief:**
   - *Sibling-invariant sweep:* whenever a diff patches a guard, barrier, dtype, or sharding check in one function or walker, read every sibling function in the file and block 1-site band-aids.
   - *Cross-mode and full-lifecycle matrix:* verify interactions across sharding modes, compile-only paths, and `train -> eval -> save -> resume -> score`.
   - *Producer-to-consumer grep:* whenever any wire format, record schema, option, or shared seam changes, grep the entire repo for every consumer.
4. **Class-invariant rule for coding lanes (`expert.md`):** never stop at patching a minimized symptom site. Name the broken class invariant, collapse duplicated inline checks onto one shared helper, and sweep every sibling and consumer in the same commit.

## 2. The layered-review proof (85% of train P1s missed head review)

A natural question in multi-lane workflows is whether you need both per-head review and composed train review. Our Dec 3 audit settled it with hard data:

- **85% of P1 defects found in composed train review had not been caught during individual head review.**
- Why: head review sees one lane's diff in isolation; train review sees cross-head signature breaks, two heads that each pass alone but collide when composed, and duplicate helpers introduced simultaneously by two different lanes.
- Running a third layer, a **twice-daily pinned-tree whole-codebase audit** (4 area reviewers + 1 independent validator, capped at 5 reviewers total), catches slow structural drift, unfinished migrations, semantic duplicates, and accumulated test noise that diff-scoped reviews cannot see.

## 3. The zero-brittleness and eliminable-guards P0 audit

On Dec 14, after repeated silent performance drops caused by well-meaning defensive checks (for example, a static width guard silently dropping a kernel to a 6x slower fallback, and an error-string match breaking when a runtime changed its exception message), we ran a single codebase-wide audit targeting brittleness and eliminable guards.

One read-only Sol reviewer found **32 P0s in 33 minutes** (0.97 confidence):

- **Hardcoded static ceilings (`WIDTH`, `MAX_SPLITS`, `SLOTS`, `CONSUMERS`, `MOST`)** rejecting valid shapes or disabling fused paths even though downstream code already parameterized by size or hardware resources.
- **Unconditional fallback preferences** forcing built custom kernels onto slow defaults until manual receipts existed.
- **Runtime error-string substring matching** (`"..." in str(error)`, English sentence parsing on stderr) instead of structured status payloads across the compiler/runtime boundary.
- **Silent error suppression** returning `None` on decoder failures instead of fixing the toolchain version and failing loudly.

All 8 classes were codified as **`P0` (fix at sight)** directly in [omp/agents/expert.md](../omp/agents/expert.md) and [omp/agents/reviewer.md](../omp/agents/reviewer.md).

## 4. Main's 12 recurring orchestration failure modes

Across four session-history audits (Nov 15, Nov 30, Dec 3, Dec 5, Dec 9, Dec 11), the same orchestrator failure patterns reappeared regardless of which frontier model ran Main:

1. **Process creep after incidents:** adding extra gates, shadow CI, confirmation rounds, and canary hoops after every failure instead of fixing the defect. Left unchecked, retired ops scripts kept running (2,000 to 3,400 dead lines) and dropped shipping from 30 trains/day to 7 trains/day.
2. **Proxy reporting and premature celebration:** reporting subcomponents as "DONE", claiming "back on track" at 8 trains, or celebrating rebases and compile checks when the actual user goal (real MFU, real latency, default cutover) had not moved.
3. **Compaction amnesia:** trusting compaction summaries instead of rereading `BIBLE.md` and raw user messages, causing Main to repeat rules the owner already superseded or re-ask decisions the owner already gave.
4. **Hardening owner words or inventing approvals:** turning a one-time remark into a permanent blocking gate, or parking work to "wait for owner go" on tasks the owner already authorized.
5. **Drip-feeding and preempting lanes:** messaging lanes repeatedly with single rows instead of letting them execute 10-to-30-row waterfall themes undisturbed, driving lane wait share to 71% to 88%.
6. **Fragmented heads:** in late November, 86% of published heads closed 0 to 1 rows (only 35 of 916 heads closed 10+), inflating CI and review overhead.
7. **Acting on truncated output:** reading plain truncated tool output and missing lines at the bottom of reviewer reports (solved by reading raw artifacts and verifying zero truncation markers).
8. **Deleting evidence by age:** pruning logs or backups based on file age without verifying whether active work still needed them.
9. **Scattering temporary ledgers:** creating dated scratch audit notes across `tmp/` instead of appending to one canonical audit document and one central ledger.
10. **Leaking secrets into transcripts:** holding API keys in shell variables (`KEY=... curl ...`), which records the literal secret into JSONL session logs (solved by reading secret files strictly in-process inside Python/scripts and never passing secrets via shell args or env expansion).
11. **Spawning unbounded reviewers:** fanning out 20+ reviewers on one audit instead of capping at 4 to 5 well-scoped reviewers.
12. **Treating scout/reviewer inferences as confirmed truth:** issuing orders based on a child's guess before reading the cited code or log lines.

These 12 failure modes directly populate [omp/agents/watchdog.md](../omp/agents/watchdog.md), which runs continuously in the live `advisor` role to intercept Main before damage compounds.

## 5. The most common P1 bug classes (empirical taxonomy)

From Dew's `p1-classes.md` tracking hundreds of train review findings, the highest-frequency defects in AI-authored code are:

1. **Second owner of existing logic:** building a parallel helper, constant, or path beside a canonical owner that already exists (by structure or by meaning). Caught via semantic duplicate sweeps (`skill://semantic-duplicate-sweep`).
2. **Narrow validation refusing valid inputs** or **options missing a public path** (wired in Python, unreachable from CLI/config).
3. **Gate or test loopholes:** assertions so weak that zeroing an output still passes.
4. **Sharding / multi-process divergence:** rank 0 differs from other ranks or issues collectives in a different order.
5. **Cache-key omissions:** changing a fixture, flag, or ancestor file fails to invalidate the cache key.
6. **Wrong dtype or precision on one branch** (for example, reference arm redrawing random noise in fp64 instead of matching the fp32 inputs).
7. **Concurrency hazards:** shared mutable state or holding a lock across slow I/O.
8. **Silent drop, override, or fallback:** ignoring an explicit non-default user option without raising.
9. **Broken checkpoint/resume compatibility** or **unmigrated renames** leaving stale imports behind.
10. **Host/device memory left resident across steps.**

## 6. Empirical text-to-code audit for agent instructions

Agent markdown files (`AGENTS.md`, `BIBLE.md`, specs, skills) bloat over time just like code. Every few weeks, run a strict text-to-code audit:

1. **Inventory every agent-facing markdown file** with its byte size.
2. **Classify every single rule into three buckets:**
   - *Restates code or types* -> delete it immediately.
   - *Mechanically enforceable* -> convert it into a linter rule, git hook, compiler check, typed API, or test, then delete the prose.
   - *Irreducible judgment call* -> keep only if concise and backed by real failure evidence.
3. **Validate remaining prose with blinded ablations:** pick 1 to 2 real tasks with objective stress tests, run with and without the candidate instruction block, and delete prose that does not earn its context window.
