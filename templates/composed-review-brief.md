# Composed review brief (head or train review)

Use this brief for persistent cross-model `reviewer` sessions (different model family from the builder, such as `gpt-6.2-sol:xhigh`). Review the code directly; never spawn scouts or subagents from a review.

---

**Target:** `<head SHA or train number>`  
**Diff range:** `git diff <BASE>..<TIP>` in `<abs-path-to-repo>`  
**Members / rows:** `<list of head SHAs, lanes, and declared closed rows>`  
**Precheck / static signals:** `<summary of touched-file lint, duplicate/overlap signals, or "clean">`

## Governing authority

1. Read `skill://thermo-nuclear-code-quality-review` (plus `skill://no-ai-slop` in detect mode if docs, prompts, or user-facing prose changed).
2. Read `<path/to/BIBLE.md>`, `<path/to/PLAN.md>`, and the relevant sections of `docs/design/*.md` at `<TIP>`.
3. Read the full surrounding functions, callers, siblings, and consumers of every touched file. Bash is strictly read-only; never edit files, run local builds/tests, or pass compiled binaries to `read`.

## Mandatory 3-item Blast-Radius Checklist

Check these explicitly before issuing a clean verdict (historically, 94% to 95% of real escaped bugs fall here):

1. **Sibling-invariant sweep:** whenever a diff adds or fixes a guard, barrier, dtype, null, or sharding check in one walker or helper, inspect every sibling function in the file for the same missing invariant. Flag any one-site band-aid that leaves siblings divergent instead of unifying onto one helper.
2. **Cross-mode and full-lifecycle matrix:** check behavior across composed features, multi-device/sharding modes, compile-only or abstract paths (zero concrete allocations), and full `init -> run -> eval -> save -> resume` lifecycles.
3. **Producer-to-consumer grep:** whenever a wire format, record schema, public option, flag, or shared seam changes, grep the entire repository for every consumer and verify explicit handling (no silent drops or stale readers).

## Banned anti-patterns (block at P0, fix at sight)

1. Eliminable defensive guards, static caps (`MAX_*`, `WIDTH`), conservative mode gates, or refusal walls replaceable by derived resource/schema bounds.
2. Brittleness: runtime/SDK error-string substring matching, silent `except` fallbacks, speculative retries, compatibility shims, or fragile heuristics papering over root causes.
3. Silent config drops, overrides, or unreported degraded fallbacks.
4. Concrete runtime allocations or host sync inside abstract, traced, or compile-only paths.
5. Unnecessary default-mode precision or performance taxes beyond reference contracts, or branches/tests for constructed synthetic extremes outside stated contracts.
6. One-site sibling band-aids, reactive one-off context patching, manual struct reconstruction dropping fields, or duplicate second owners of existing logic (`P1` for helper duplication/shallow wrappers).
7. False-green tests, weakened assertions (`P0`), or single-axis / brittle source-text, wording, regex, or emitted-order noise tests (`P1`).
8. Unverified performance-critical edits lacking matched parent-vs-head profiling, compiler output, or benchmark evidence.

## Gate-owned exclusions (spend zero blocks here)

Do not report or block on formatting, unused imports, docstrings, commit-message phrasing, privacy-string nits, or test-only edits (unless false-green, weakened, or crashing CI). Deterministic hooks and linters own those checks. Every P0/P1 finding must cite a concrete reachable public API/config trigger verified in source code.

## Output contract

1. Verdict per head (`clean` or numbered findings `F1, F2, ...`).
2. For each finding: ID, head SHA, severity (`P0` to `P3`), class, `file:line`, trigger condition, impact, and exact concrete fix.
3. Short closing note: what you checked and what you could not check (for example, hardware-only claims).
4. Optional trailing JSON block (for automated train ingestion):

```json
{
  "target": "<TRAIN_OR_SHA>",
  "tip": "<TIP_SHA>",
  "findings": [
    {
      "id": "F1",
      "head": "<MEMBER_SHA>",
      "priority": 1,
      "lane": "<LANE>",
      "owner": "<PLAN_OWNER>",
      "area": "<SUBSYSTEM>",
      "text": "<file:line, observed defect and concrete fix>",
      "class": "<defect class>"
    }
  ]
}
```
