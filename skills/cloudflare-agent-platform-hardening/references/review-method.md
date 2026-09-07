# Review method and evidence thresholds

The workflow, scratch reports, claim validation, and adversarial passes live in `SKILL.md`. This reference covers only test evidence and permission-gated runtime validation.

## Official baseline

For Cloudflare Workers tests, defer to the current official documentation for supported helpers and test-runtime limitations:

- [Workers Vitest integration ; Test APIs](https://developers.cloudflare.com/workers/testing/vitest-integration/test-apis/)
- [Workers Vitest integration ; Known issues](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/)

Do not reproduce official lifecycle-helper recipes. Use those APIs where applicable, then add only candidate-specific fault injection, controlled interleavings, dirty-state setup, and invariant assertions that the official helpers do not supply.

A passing local test establishes behavior only for the tested configuration and runtime model. It does not by itself establish production transform parity or settle behavior that the official known-issues page identifies as divergent or unsupported.



## Test evidence

A test is useful evidence only when its oracle observes the invariant implicated by the candidate.

- Assert authoritative state, transition identity, effect count, ownership, ordering, or completion disposition as appropriate.
- Do not rely solely on final text, response status, snapshots, logs, timeouts, or eventual visible symptoms when the candidate concerns an earlier boundary.
- Distinguish a deterministic invariant failure from an unrelated timeout, assertion cascade, or fixture failure.
- Compare test doubles with the full accepted production contract, including asynchronous behavior and non-throwing failure forms.
- Do not treat a mock-only behavior as production evidence unless the production path admits the same behavior.

**Controlled interleavings**

When the candidate depends on ordering:

1. Place barriers immediately around the disputed operation rather than using broad sleeps or polling.
2. Pause the first action at the last boundary necessary for the candidate.
3. Admit the competing action or continuation.
4. Confirm that the required ordering occurred.
5. Release the paused action.
6. Assert the invariant at its authoritative boundary.

Test both the candidate ordering and a non-failing ordering. A flaky occurrence or elapsed-time assumption does not establish the race.

**Dirty state implicated by the candidate**

Exercise dirty state only when the candidate's mechanism can create or encounter it. Derive the setup from the traced interruption point rather than inventing arbitrary corruption.

Relevant test setup may include:

- a mutation completed before a later step was interrupted;
- a retained in-progress marker without its matching completion;
- an older continuation resuming after newer work;
- a partially consumed or partially normalized result;
- stale process-local state surviving within the tested interleaving.

Assert both recovery from the dirty state and the absence of an incorrect duplicate, rollback, publication, or terminal transition. Include a clean-state control so the test distinguishes recovery logic from ordinary execution.

**Negative controls**

For each decisive reproduction, include at least one control that proves the oracle is sensitive to the claimed mechanism:

- remove or bypass the relevant guard and confirm the test fails for the intended reason;
- reverse the disputed ordering and confirm the failure disappears;
- inject a nearby but irrelevant fault and confirm it does not satisfy the oracle;
- exercise a valid boundary value alongside the invalid or failed value.

A test that still passes after deliberately introducing the claimed defect is not evidence for that claim.

**Transform parity**

Tests can produce false confidence when source is transformed differently for test and runtime execution. Compare:

- entry points and module conditions;
- aliases and resolution rules;
- generated-code steps;
- syntax or decorator transforms;
- plugin ordering;
- compile-time definitions;
- bundling and dead-code elimination;
- runtime-facing exports.

If parity cannot be established statically, inspect the built output or add a narrow contract test through the runtime-shaped entry point. Keep the result as a test-environment limitation if the test path does not execute the same transformed behavior.

Account for the limitations documented in the official [Workers Vitest known-issues page](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/). Do not infer production behavior from a simulator feature that the official documentation says is unaffected by the chosen test control.

## Runtime-only questions

Use runtime validation only when a necessary premise cannot be decided from active source, resolved build output, tests, and official contracts. Typical unresolved premises include:

- which conditionally selected implementation is active after resolution;
- whether the runtime-shaped build preserves required exports or transforms;
- whether an ambiguous runtime boundary behaves as assumed;
- whether a runtime-selected dependency returns a shape or timing behavior not fixed by its contract;
- whether behavior reproduced in the test runtime also occurs through the real runtime entry point.

Before any experiment, obtain explicit user authorization for:

- the target and environment;
- credentials and access scope;
- permitted reads and mutations;
- test data and handling requirements;
- expected external effects;
- cleanup actions;
- the observation window.

Prefer a disposable or non-production target, least-privilege credentials, synthetic non-sensitive inputs, read-only inspection, and reversible mutations. Define the expected observation and stop conditions before running the experiment.

A valid runtime experiment must:

- isolate one unresolved premise;
- use uniquely identifiable synthetic input;
- capture only the evidence needed for that premise;
- record the target, relevant configuration, and observation time;
- distinguish absence of evidence from evidence of absence;
- avoid using telemetry receipt as proof that product work did or did not occur;
- clean up authorized artifacts and report any incomplete cleanup.

If tools or authorization are unavailable, state the exact unresolved premise and the bounded experiment that would decide it. Do not convert source-versus-runtime uncertainty into a production finding.
