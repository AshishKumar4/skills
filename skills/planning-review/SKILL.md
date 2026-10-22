---
name: planning-review
description: "Plan-only and plan-review workflow: read-only planning for risky, architectural, or ambiguous changes, and critique of another agent's plan."
disable-model-invocation: true
compatibility: opencode
---

## Use When

- The user says `plan first`, `pure planning mode`, `research only`, `no code changes`, `make no changes`, `read-only`, `report first`, `think deeply`, `revise the plan`, or asks for plan critique.
- The change is risky, architectural, large, ambiguous, regression-prone, prompt-related, or production-facing.

## Hard Boundary

- In no-code/planning/research mode, do not edit files, commit, push, deploy, or run write-producing commands.
- Investigation is expected: read code, logs, docs, PR diffs, and current behavior. Keep the workspace unchanged.
- If the request mixes planning and implementation language, obey the stricter boundary: plan first and wait for approval.

## Plan Workflow

1. Inspect enough current code, logs, and diffs to state current behavior and its source of truth without guessing.
2. Name the root cause or the uncertainty, then the invariant the design has to hold.
3. Propose the smallest correct design: the alternatives you rejected and why, the exact affected areas, what will not change, regression risks, and what will prove it worked.
4. For unclear product/domain decisions, walk the design tree one branch at a time: one question, with your recommended answer. If code or docs can answer it, explore instead of asking.
5. Stop for approval if implementation was not explicitly authorized.

## Plan Review Workflow

- For another agent's plan, cross-examine against code and evidence.
- Keep correct parts, reject unsafe/bloated parts, and produce a revised final plan.
- For reviewer comments, classify each as agree/disagree/needs clarification before edits.

## Domain And Decision Docs

- If `CONTEXT.md`, `CONTEXT-MAP.md`, or `docs/adr/` exist, read relevant entries before major architecture plans.
- Use project domain vocabulary from `CONTEXT.md` when present.
- When a term is fuzzy or overloaded, propose a precise canonical term.
- Offer an ADR only when the decision is hard to reverse, surprising without context, and the result of a real tradeoff.
- Do not create or update domain docs in no-code planning mode unless explicitly asked.

## Never Do

- Do not produce a plan from assumptions.
- Do not add compatibility layers, migrations, flags, fallbacks, state, or abstractions without concrete need.
- Do not broaden scope beyond the requested slice.
