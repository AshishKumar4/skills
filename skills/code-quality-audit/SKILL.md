---
name: code-quality-audit
description: Deep code quality and architecture audit for DRY, type safety, comments, bloat, dead code, module depth, seams/adapters, source-of-truth drift, and maintainability.
compatibility: opencode
---

## Use When

- The user asks for code quality, architecture, DRY, duplication, comments, type safety, cleanup, bloat, refactoring, or `right and proper way` analysis.
- The task involves broad cleanup, PR readiness, deep review, or finding hacky patterns.

## Standards

- Clean, elegant, readable, well typed, maintainable, strictly DRY, non-hacky code.
- Prefer source-of-truth schemas, generated/shared types, existing helpers, framework APIs, and shared code paths.
- No unnecessary bloat, dead code, debug scaffolding, stale comments, redundant wrappers, duplicate state, drift-prone lists, or parallel systems.
- Comments should be rare and explain non-obvious why/constraints. **Flag** comments that restate code or sound AI-generated; this skill reports, it does not rewrite.

## Vocabulary

Call the Skill tool with "codebase-design" for the **module**, **interface**, **implementation**, **depth**, **seam**, **adapter**, **leverage** and **locality** definitions, and for the dependency categories (in-process, local-substitutable, remote-but-owned, true-external) that decide how a deepened module gets tested. Use those terms exactly in findings; don't drift into "component," "service," "API," or "boundary."

## Audit Workflow

1. Inspect current patterns and source-of-truth types/schemas/configs before proposing changes.
2. Find duplicate logic, duplicate state, redundant wrappers, re-export clutter, stale comments, unsafe casts, dead paths, and designs whose logic does not hold.
3. Apply the deletion test: if deleting an abstraction and inlining call sites makes code clearer, the abstraction should not exist.
4. Run the test in reverse too: propose an abstraction when generalizing deletes more code than it adds and leaves the result easier to follow. Such an abstraction must be minimal and concrete, never speculative.
5. When 3 and 4 disagree, locality wins until reuse is real: centralize only when one policy prevents duplication/drift or creates high leverage.
6. Use seams/adapters only at real boundaries: external APIs, SDKs, storage, network calls, UI/backend boundaries, trust boundaries.
7. Treat the interface as the test surface. If tests must reach past the interface, the module is probably the wrong shape.
8. Internal seams can stay private to the implementation. Do not expose one only because tests use it.
9. Present deepening candidates before interfaces: files, problem, solution, benefits in locality/leverage, and tests that improve. Interfaces come after the user picks a candidate.
10. Classify findings by severity and risk.

## Output Format

- Findings first, ordered by severity.
- Each finding: files/lines, problem, evidence, impact, recommended smallest correct fix.
- Deepening opportunities: files, problem, solution, benefits, test impact.
- What not to change.
- Verification recommendations.

## Never Do

- Do not split files because they are large unless conceptual complexity is reduced.
- Do not add narrow interfaces that mirror a large context object.
- Do not introduce a seam with only one adapter unless there is a concrete second adapter or external boundary.
- Do not keep old shallow-module tests once behavior is covered through the deepened interface.
- Do not create new files for tiny helpers without real reuse or boundary value.
- Do not hide type issues with `any`, broad `unknown`, non-null assertions, or unsafe casts.
