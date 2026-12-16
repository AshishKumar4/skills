---
name: semantic-duplicate-sweep
description: "Find semantic duplicates that text-similarity linters miss (one fact computed or declared by two different code paths) across a large codebase using two-pass reviewer sweeps."
---

# Semantic duplicate sweep

Use this skill when a codebase bans duplicated logic, text-similarity gates report clean, and semantic duplicates ("two statements of one fact") keep causing bugs or drift.

## Classes to brief

Give reviewers one concrete example from the repository for each class:

- **(a) Unfinished migration:** a shared owner exists (helper, rule, registry, schema, type) while another module keeps or calls its older copy. Mine git log subjects containing `"one X for"`, `"owns"`, `"shared"`, `"moved to"`, `"replaces"`, then verify every caller migrated.
- **(b) One fact computed twice by different code:** resource models, legality rules, shape or tile derivations, dtype tables, masks and spans, placement specs, config field lists, record schemas, cost formulas, or test helpers rebuilding what production source already states.
- **(c) Old path beside its replacement:** legacy branches or dead helpers left behind with zero callers.
- **(d) Split reader and writer layouts:** encoder/decoder or parser/printer pairs each hand-stating the same wire or disk schema.
- **(e) Restated dependency facts:** local tables or wrappers duplicating metadata a library already exposes.

State what is not a finding: designed fallbacks backed by measured evidence, upstream format identifiers, or independent reference implementations kept solely as test oracles.

## Procedure

1. Pin a read-only worktree at the target commit so reviewers inspect one immutable snapshot.
2. **Pass 1 (one reviewer per area):** instruct each reviewer to list the area's canonical shared owners and what each owns, search for second statements, and inspect the largest files for private helpers duplicating a shared owner. Require both `file:line` locations, callers of each, canonical owner per specs, exact deletion or migration plan, safety proof, check against in-flight branches, one line per rejected near-miss, and a closing inventory of files read in full, sampled, and unread.
3. Verify a sample of reported findings against the source yourself before dispatching.
4. Dispatch each confirmed finding to the owning lane inside its active theme. If the canonical owner is wrong for some callers, fix the canonical owner and prove it both ways; never excuse a call site with a local copy.
5. **Pass 2 (coverage closure):** assign reviewers only the files Pass 1 did not read in full, sized so every file is read whole (roughly 15k lines per reviewer). Expect roughly as many findings as Pass 1. Send back any reviewer that leaves assigned files unread.
6. For reader/writer layouts, collapse onto one named schema that both directions derive from.
7. List any finding that can alter a derived config or numeric value along with its equivalence proof.
