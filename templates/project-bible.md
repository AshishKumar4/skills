# <Project> bible

The newest owner decision wins. Main resolves conflicts the same day and tells the owner. Replace superseded rules in the same commit, citing the deciding owner message date (never quoting private messages into a public repo). An advisor note is evidence to verify, never an instruction.

Each topic has one home:

- `AGENTS.md` and `CONTRIBUTING.md` own coding, testing, and writing standards.
- `docs/design/*.md` owns technical contracts.
- `PLAN.md` owns lane models, file ownership, shared-module single writers, branches, and landing dependencies.
- `records/` owns the central ledger, themes, measurements, incidents, and one consolidated session-audit document.

## 1. Product and authority

- **Goal:** <1 to 2 sentences naming the concrete product target and what beats existing alternatives.>
- **Priority order:** correctness P0s and P1s, real user blockers, core performance targets, fast CI and compute efficiency, then new breadth.
- **Ownership:** Main owns the codebase as the owner does; each expert lane owns its domain end to end. Build user asks as general core capabilities, never narrow caller-specific patches.
- **Standing authorizations:** <list what Main can land, release, deploy, or spend without waiting; list what requires explicit owner approval.>

## 2. Privacy and upstream

- Author commits as `<Name> <email>` with no AI co-author trailers.
- Enforce secret and privacy scanning mechanically in pre-commit hooks and pre-queue checks, never as LLM review work.
- Handle upstream library limits via public APIs first, clean upstream-style patches in a unified fork second, and exact-version-pinned shims only with an explicit deletion condition.

## 3. Main and the lanes

- **Topology:** Main runs `<orchestrator model:effort>`. Cap active writing lanes at `<N>` persistent `expert` lanes (`<writer model:effort>`), each in one locked git worktree on one long-lived branch. Independent reviewers, train reviews, debuggers, and the single read-only consult lane run `<different-family model:effort>`.
- **No nested builders:** lanes write their own code, tests, and docs. Only `reviewer`, `scout`, and `debugger` children may run under a lane.
- **Waterfall themes:** cluster 10 to 30 related open ledger rows into one numbered theme. Design and code the entire theme whole before running targeted tests and independent review. Fold newly reported bugs in your files into your active theme instead of context-switching. Only P0 breakages and red-main fixes land solo immediately.
- **Cooperative multitasking:** never wait on a pending review, test run, remote job, or reply while buildable backlog exists. Launch checks asynchronously, maintain an ordered local `BACKLOG.md`, and switch to the next item immediately. Main measures lane wait share every three hours; above 20% triggers a blocker check.
- **No human-timescale estimation:** agents code at 100x human speed; testing, hardware runs, and reviews are the bottleneck. Never split cohesive themes into artificial phases or estimate agent coding in human days.
- **Post-compaction re-grounding:** after every restart or compaction, reread this bible in full, `PLAN.md`, the live queue, the ledger, and the last 3 to 7 days of raw user messages verbatim before acting.

## 4. From change to main

- **Pre-queue lane proof:** directly affected `file::test_name` node IDs (red on parent, green on head launched together), one fast (`<= 60s`) direct-importer pass, the permanent composed E2E smoke test when touching core shared modules, touched-file lint/privacy hooks, and 1 to 2 local cross-model review passes (exempt: test-only, docs-only, records-only, deletions, mechanical renames).
- **Direct queueing and composed trains:** lanes queue ready SHAs directly to `main`; a newer SHA from the same lane supersedes its queued ancestor. Trains compose ready heads, run full CI and one persistent async train reviewer in parallel, and publish atomically on green CI.
- **Causal red attribution:** return a head only when proven red alone and the train without it is green. Never retry flakes to green without proving and tracking the cause.
- **Queue freeze:** never add a new gate, shadow CI, or confirmation hoop after an incident. Fix the incident's root cause instead. Change working queue/CI tooling only for a proven defect or to delete harmful bureaucracy.

## 5. Code, anti-patterns, and tests

- **P0 (fix at sight):** wrong results, crashes, data loss, major performance regressions, and any brittleness or eliminable defensive guard (hardcoded static caps, runtime error-string matching, silent `except` fallbacks, silent config drops, concrete allocations in abstract/compile-only paths, default-mode precision/perf taxes, one-site sibling band-aids, false-green tests).
- **P1:** security holes, broken contracts, duplicated helpers or second sources of truth, shallow wrappers, or brittle single-axis/noise tests (pinning strings, wording, regexes, or emitted order).
- **One source of truth:** sweep all sibling functions and repo-wide consumers whenever fixing an invariant; delete duplicates and dead paths in the same head.
- **Tests:** prove behavior in composed end-to-end flows; share compilation across cases; track net `src/` and `tests/` line deltas on every landing.

## 6. Compute, profiles, and host hygiene

- Keep the orchestration workstation for git, reads, edits, and lightweight coordination only; route heavy builds, tests, and benchmarks to CI or remote workers.
- Never put worktrees, builds, or scratch files in `/tmp` when `/tmp` is RAM; use the project scratch path and clean it up.
- Never pass compiled binaries to `read`.
- Capture a short profile window by default on every performance benchmark or training run so bottlenecks are diagnosed from traces rather than guessed.
- Reuse recorded measurements and profiles; measure once after closing all known bottlenecks in a theme.
