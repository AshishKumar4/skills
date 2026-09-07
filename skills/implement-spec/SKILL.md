---
name: implement-spec
description: "Implement a specification in code."
disable-model-invocation: true
---

You have been provided a spec. This spec should have tickets associated with it, describing how to implement the spec.

The goal is a PR which implements the entire spec on a single branch.

The tickets are not a list of steps. They are a **task graph** with blocking relationships between them. This means there is always a **frontier** of tickets which are ready to be grabbed.

Communication to and from subagents should be sparse. Communicate primarily through **context pointers**: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.

**Implementer subagents** should be run in the background where possible for **maximum concurrency**.

## Steps

1. Read the spec and tickets. Read enough to understand the task graph.

2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. Ensure the exploration subagent can save files - it should save its markdown notes in a directory outside the repo, accessible by all future subagents. This lets **implementer subagents** focus on implementation rather than exploration.

3. Create a branch, and a draft PR. The PR should be marked as 'closing' the spec issue and tickets.

4. Work the **frontier** with **implementer subagents**, one ticket each, each in its own worktree on its own branch: concurrent implementers must never share a checkout. As each one lands, merge it to the PR branch and start the tickets its completion unblocked, so work is always in flight while tickets remain.

5. When every ticket is merged, run /code-review on the PR branch and triage its findings through `/review-fix-loop` before touching anything: fix what holds up, and say why for whatever you reject.

6. Mark the PR as ready for review, then remove the implementer worktrees.

## One ticket, one session

When the work is a single ticket you can hold in one context window, build it here instead of fanning out. Drive `/tdd` at the pre-agreed seams, typecheck and run the tests covering what you touched, run the full suite once before you finish, then `/code-review` and commit to the current branch.
