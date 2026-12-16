# Land queue, composed trains, and fast CI

Running 8 to 10 parallel expert lanes breaks down immediately if every lane fights to rebase and push onto `main` independently, or if every single commit waits on a 60-minute full test suite.

This document records the composed train system and two-tier CI architecture we built and audited across 1,858+ trains on Dew, including what pushed delivery to 30 trains and 119 heads per day, what caused it to collapse to 7 trains per day in late November, and how we restored throughput.

## 1. The core train mechanism

Instead of merging individual lane PRs serially or maintaining long-lived integration branches (like a separate `base/kernels` branch, which stalled development for 10 days before we abolished it), every lane queues commits directly to `main`:

1. **Pre-queue lane proof.** A lane finishes a waterfall theme on its branch, passes its pre-queue checks (targeted red/green tests, fast direct-importer pass, composed E2E smoke test when touching core modules, touched-file lint, privacy hook, and 1 to 2 local cross-model review passes), and submits its SHA with `land-queue.sh add <sha>`.
2. **Same-lane ancestor supersession.** While the lane keeps coding its next theme on the same branch, queueing a newer SHA that is a strict git ancestor of an already-queued head from that lane automatically supersedes the older queued head (folding its closed rows and declarations) instead of piling up redundant queue entries.
3. **Train composition.** The queue composes ready heads onto current `main` (normal cap 12 heads per train, uncapped during backlog drains), respecting explicit cross-lane producer dependencies so a consumer rides its producer's train.
4. **Parallel CI + async train review.** As soon as a train composes, two things launch in parallel:
   - full composed CI on the train tip, and
   - one persistent cross-model train reviewer (`TrainReviewer`) inspecting the composed diff and cross-head interactions.
5. **Fenced publish on green CI.** When CI passes, the queue advances `main` atomically via a fenced publish without waiting for the train review to finish. Train review findings land asynchronously: P1/P2/P3 findings route back to their owning lanes as fix-forward items inside active themes; only a proven P0 wrong result or crash stops or immediately follows a train.
6. **Push notification to lanes.** Platform notifies lanes when `main` moves so lanes rebase onto clean tips rather than polling `main`.

## 2. Causal red attribution (never guess, never retry flakes to green)

When a composed train goes red in CI, blaming the wrong head or retrying until green destroys queue velocity and lets flaky bugs accumulate. Our rule is strict causal attribution:

- **Return a head only on experimental proof:** run the failing test rows on the suspect head alone (red) and on the train without that head (green). Return the proven culprit and any heads depending on it in one action, and recompose and publish the remaining clean heads immediately.
- **No silent retries for flakes.** If no single head reproduces the red, it blocks the queue as a P1 for the test's owner. The sole exception for a non-repeating flake: rerun the exact failing rows 30 times under identical CI settings. If all 30 pass, publish the train, keep an open P1 row with evidence, and block on its first recurrence until root-caused.
- **Direct-land escape hatch when trains stall.** If accumulated reds or infra failures jam the train pipeline, Main can directly merge clean, reviewed, verified heads onto `main` through a fenced direct-land command (preserving privacy hooks and ledger accounting), then run CI on `main` and fix residual reds forward rather than letting 30+ reviewed heads rot in the queue.

## 3. Two-tier testing and why test suites explode

Over 6 weeks of rapid AI coding, Dew's test suite ballooned to **482,519 lines of Python** (larger than the 432,363 lines of production `src/`), pushing cold CI from ~15 minutes to 57+ minutes and 66.8 CPU-hours per run.

Our session audits identified three structural causes and their fixes:

### Cause A: Agents write narrow, single-axis unit tests by default
Every bug fix spawned another small isolated unit test (tiny forward-only, unsharded, unscanned fixtures, or tests pinning source strings, regexes, or emitted ordering). Those tests cost massive compilation and runtime while missing 94% to 95% of real production bugs (cross-feature composition, multi-device sharding, full `train -> eval -> save -> resume` lifecycles).

**Fix:**
- Ban narrow symptom-pinning and source-text/regex/DOM/wording tests in `AGENTS.md` and `reviewer.md`. Delete them on sight.
- Replace hundreds of narrow tests with **one permanent, fast composed E2E gate** (~45 to 60 seconds on CPU) exercising the full stacked feature matrix end to end (forward, backward with nonzero gradients, sharding, eval warmup, checkpoint save, resume, and scoring).
- Require every lane to fold new coverage into existing behavioral flows and share compilation across cases, reporting its net `src/` and `tests/` line delta in every landing note. Target a 70% cut in cold suite CPU and wall time without dropping any failure coverage.

### Cause B: Running too much pre-queue, or running too little
- Running whole-file or whole-suite sweeps during lane coding starves CI capacity and stalls lanes for 20+ minutes per edit.
- Conversely, running only one isolated `::node_id` lets obvious 5-second sibling regressions reach trains and blow up 10-head compositions.

**Fix (two-tier balance):**
- **During coding iteration:** strictly targeted `file.py::test_name` node IDs (red on parent + green on head launched together) on cheap/free CPU runners.
- **Once on final SHA before queueing:** run one fast direct-importer pass (`<= 60s`, auto-selecting test files that directly import modified `src/` modules and historically run under 60 seconds) plus the composed E2E gate whenever core shared modules change.
- **On composed trains only:** whole-file sweeps, full test suite, and whole-tree duplicate/slop lint.

### Cause C: Cache-key poisoning
In December, train cache reuse collapsed from 98% (306,283 / 312,944 compile hits) down to 53%, and result-cache keys dropped to near zero. Root causes we uncovered:
- Cache keys accidentally hashed test timing files or the entire library version/import graph, so any commit anywhere invalidated every cached test and compiled program.
- Moving native dependency pins frequently wiped XLA compilation caches across the entire fleet.

**Fix:** key caches strictly on semantic inputs (code AST/body of the traced target, flags, hardware target, fixtures) rather than repo version strings or timing metadata; keep native dependency bumps batched and rare; treat any CI time or cache-reuse regression as a P0.

## 4. Velocity audit: why 30 trains/day collapsed to 7 trains/day

From our Oct 25 to Dec 3 session audit (813 trains, 3,021 heads published):

| Period | Trains | Heads | Daily rate | What actually happened |
|---|---:|---:|---:|---|
| Oct 25 to Nov 1 | 211 | 573 | 26 trains/day | Early queue; async reviews beside CI; high lane wait share |
| Nov 2 to Nov 12 | 164 | 429 | 15 trains/day | Long-lived `base/kernels` branch freeze stalled main for days |
| **Nov 13 to Nov 23** | **334** | **1,311** | **30 trains, 119 heads/day** | **Peak:** queue v2, `base/kernels` retired, direct lane-to-main queueing, async reviews, warm cache |
| Nov 24 to Nov 28 | 75 | 527 | 15 trains/day | Main took over pre-queue reviews and started pulling trains on review findings (163 of 167 invalidated trains stopped by Main) |
| Nov 29 to Dec 3 | 29 | 181 | 7 trains/day | Blocking process creep, cold caches (36% of CI run-hours spent on trains that never published), lock/disk incidents |

The audit proved that the train mechanism itself was sound. The collapse came purely from operational drift:

1. **Turning async reviews into blocking train pulls.** Making Main pull active trains over non-P0 review findings spiked resubmissions per branch from 1.2 to 1.8 and burned 74 CI run-hours on unpublished trains.
2. **Adding defensive queue gates after every incident.** Each incident triggered a new guard script (for example, a stale `pay_owed` check that re-ran obsolete reds from days earlier and discarded green publishes on current `main`). At audit time, 2,000 to 3,400 lines of retired ops machinery were still executing.
3. **Centralizing pre-queue review in Main.** Moving pre-queue review from lanes into Main created a single bottleneck and broke lane ownership.

## 5. The queue freeze rule

After seeing process creep destroy velocity twice, we adopted two permanent rules in `BIBLE.md`:

- **Freeze the workflow and queue against new gates.** Never add a new gate, pre-deploy check, shadow CI, or confirmation step after an incident. Fix the incident's root cause instead. Changes to the queue or CI are allowed only to fix a proven bug or delete harmful bureaucracy, and the commit must state the exact defect or harm.
- **Leave what works alone.** A working queue, test cache, or fleet runner changes only for an observed failure in use, never to "tidy", "generalize", or "harden" it in passing. If a fallback degrades speed or drops a cache hit, count and log it loudly instead of hiding it silently.
- **Keep CI compute cheap and warm.** Split workloads by cost: stateless lint, packaging, and light CPU shards go to free GitHub Actions runners; lane targeted tests and fast direct-importer runs go to free/flat-rate High-RAM CPU nodes; only heavy-RAM and multi-host gang tests use a small, warm, capped paid pool with a 30-minute idle drain (avoiding 15-minute cold-boot taxes between consecutive trains).
