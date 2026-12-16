# Engineering philosophy

Speed without architectural discipline produces 500,000 lines of unmaintainable code in a month. These eight principles govern how I design systems and review every change across both personal and work codebases.

## 1. Derive, do not declare

Hand-written lookup tables, static size caps, hardcoded device tables, and parallel hand-coded predictors always drift from reality and break on the next hardware generation or model shape.

- **Compute from facts at the source:** read hardware limits (shared memory, registers, tensor memory, clock, bandwidth), schemas, and ASTs dynamically instead of maintaining manual tables.
- **Delete predictors once the real oracle is fast:** in Dew, we deleted a 5,869-line hand-written memory predictor and ~30 hand-written kernel work formulas once we let XLA's own memory analysis judge fit and derived kernel work directly from emission.
- **Keep family bundles minimal:** declare only genuinely non-derivable hardware or domain invariants; derive everything else.

## 2. One path, one source of truth

Every bug investigation asks two questions before writing code: *did a duplicated path or redundant state cause this?* and *how did the code get here?*

- Fix the bug at its canonical owner and delete the duplicate in the same commit.
- Never apply a one-site band-aid. When a walker, barrier, dtype, or sharding check fails at one call site, sweep every sibling function in the module and collapse duplicated inline checks onto one shared helper.
- Run periodic **semantic duplicate sweeps** (`skill://semantic-duplicate-sweep`) to catch "one fact stated by two different pieces of code" that text-similarity linters miss (unfinished migrations, duplicated reader/writer schemas, restated dependency metadata).

## 3. Compose on framework primitives; fix the owning seam

Never build a parallel mini-interpreter, fetch shim, or shadow runtime beside a framework you already depend on.

- Use every SDK, compiler, and framework through its designed extension points (model interfaces, middleware, compiler passes, structured custom calls).
- When an upstream library has a genuine boundary defect (for example, a missing VJP rule, a 2 GiB protobuf serialization wall, or a broken layout rule), prefer three options in order: public APIs first, a clean upstream-style patch in a single unified fork, and import-time shims only with an exact version pin and deletion condition.
- Never keep a second legacy path beside a replacement. Delete superseded machinery immediately.

## 4. Fast by default, accurate one option away

Default execution must match or beat reference frameworks (PyTorch, JAX/Flax, MaxText, FlashAttention, CUTLASS) without paying hidden precision or safety taxes.

- Never pay IEEE-exact float division, compensated sums, `Precision.HIGHEST` over hardware TF32/mixed precision, or extra gradient-read passes in default mode when references do not pay them.
- Keep higher precision where hardware gives it for free (such as fp32 accumulation inside tensor cores) or behind an explicit opt-in `accurate` option where scientific or adversarial inputs genuinely require it.
- Do not write guards, branches, or tests for constructed synthetic inputs (`2^128` cancellation edges, artificial subnormals) that no real workload emits and no contract promises.

## 5. Zero brittleness (P0 at sight)

Brittleness compounds silently in agent-written codebases because agents love adding defensive safety nets when they feel uncertain. We ban them at P0:

- **No runtime error-string matching:** never branch on `"..." in str(error)` or regex-parse stderr prose. Return typed status payloads or error codes across boundaries.
- **No silent `except` fallbacks or degraded switches:** if an explicit user option cannot run, raise loudly or report the degradation where the operator reads it.
- **No static refusal walls (`WIDTH`, `MAX_*`):** replace arbitrary ceilings with resource-derived bounds.
- **No concrete allocations in abstract paths:** pricing, routing, lowering, and compile-only paths use abstract shapes only.
- **Be optimistic, not conservative:** switch defaults on evidence already held and fix forward when a real workload surfaces an edge case, rather than stacking speculative pre-deploy gates.

## 6. Deep modules and net-negative complexity

- **Deep module test:** before extracting a new file, interface, or wrapper, name the complexity it owns, the policy it hides, and what callers stop needing to know. If inlining the call sites reads clearer, delete the abstraction.
- **Seams only at real boundaries:** external APIs, SDKs, storage, network, UI/backend, trust, and FFI boundaries. Never insert adapter layers between tightly coupled internal helpers for tidiness.
- **Track code weight actively:** agents naturally grow codebases monotonically. Measure net `src/` and `tests/` line deltas on every landed theme, run explicit consolidation passes to delete 10% to 25% of redundant source lines and 50% to 70% of bloated test lines while preserving every real failure catch.

## 7. Behavioral end-to-end tests over single-axis unit tests

- Prove every fix and feature in the real composed end-to-end flow it lives in, checking many invariants together (forward, backward with nonzero gradients, sharding, eval, checkpoint save, resume, and public CLI/API entry).
- Ban narrow unit tests that pin a single symptom, string, wording, regex, source text, DOM structure, CSS class, or emitted order. They freeze bugs in place, slow CI, and miss 94% to 95% of real production defects. Delete them when you meet them.
- Mock only at real external seams. Never weaken a test assertion, add a lint suppression, or add an allowlist entry to turn a red gate green; a red quality gate is design feedback.

## 8. Formal verification where compiler or protocol bugs are expensive

When a subsystem is a compiler core, scheduler, memory allocator, or GPU simulator where subtle soundness bugs cost hours of compute or corrupt results:

- Isolate unsafe FFI/runtime code to a tiny audited boundary and put `#![forbid(unsafe_code)]` on all core compiler crates.
- Move past bounded model checking alone (such as Kani finite unwinds) toward **unbounded deductive verification** (extracting safe Rust via Aeneas/Charon into Lean 4 with zero `sorry` and clean `#print axioms`, paired with Verus over the audited `unsafe` boundary) to prove soundness, panic-freedom, and deadlock-freedom for all input sizes.
- Use a dedicated cross-model architecture reviewer (`gpt-6.2-astra:xhigh`) alongside the implementation and proof lanes (`gemini-4-neon:xhigh` + `claude-opus-5-5:xhigh`) to ensure the formal model matches real execution semantics.
