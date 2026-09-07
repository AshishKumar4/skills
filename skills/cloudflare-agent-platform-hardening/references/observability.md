# Observability and production diagnosis

## Official baseline

- [Workers observability](https://developers.cloudflare.com/workers/observability/) documents standard logging, tracing, metrics, querying, and telemetry export.
- [Agent diagnostics channels](https://developers.cloudflare.com/agents/runtime/operations/observability/diagnostics-channels/) automatically forward production Agent diagnostic events to Tail Workers.
- [Workers source maps](https://developers.cloudflare.com/workers/observability/source-maps/) documents Wrangler-generated uploads and asynchronous stack remapping.
- [ExecutionContext `waitUntil`](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil) extends Worker execution after a response while registered work remains pending.
- [Durable execution](https://developers.cloudflare.com/agents/runtime/execution/durable-execution/) provides persisted fiber state, checkpoints, retained status, retry deduplication, inspection, cancellation, and recovery.
- [Think Actions](https://developers.cloudflare.com/agents/harnesses/think/actions/) provides an experimental durable action ledger with pending and settled states, approval, and idempotency-key-based replay control.
- [AI Gateway logging](https://developers.cloudflare.com/ai-gateway/observability/logging/) records request diagnostics and stops retaining new logs at the configured storage limit unless automatic deletion is enabled.
- [Testing Durable Object eviction](https://developers.cloudflare.com/durable-objects/examples/testing-with-durable-objects/#testing-eviction) provides supported eviction and alarm test primitives.
- [Agents configuration](https://developers.cloudflare.com/agents/runtime/operations/configuration/#vite-configuration) documents the required production transform for decorated Agent entrypoints.

## Gaps to inspect

### Optional telemetry failure changes the primary result

**Trigger:** Product work invokes a custom logger, serializer, exception reporter, metric writer, timeline recorder, or exporter.

**Inspect:** Trace synchronous throws, awaited rejections, backpressure, timeouts, and shared batch failure from the telemetry adapter to the response or durable action boundary.

**Finding:** Optional telemetry can reject successful product work, replace its response, or stop unrelated actions. The official observability surfaces provide collection and export mechanisms but do not establish a fail-open invariant for application-owned instrumentation.

**Not a finding when:** Telemetry is the product contract itself, or optional emission is bounded and isolated so its failure cannot alter the primary result or exception policy.

**Verify only if needed:** Inject serializer, binding, exporter, and capture failures in tests and compare the primary result with uninstrumented execution.

### Local emission is treated as durable downstream receipt

**Trigger:** Code marks telemetry as delivered, auditable, or investigation-ready after a capture call, write attempt, generated artifact, or `waitUntil` registration.

**Inspect:** Identify the event that advances delivery state and whether it represents local scheduling, backend acceptance, or confirmed retention.

**Finding:** Local invocation or lifetime attachment is used as proof that an independent service accepted and retained the item. Official documentation explains collection and Worker lifetime behavior, not an application-level durable-receipt contract.

**Not a finding when:** The state is explicitly best-effort, or acceptance is confirmed by an independent downstream receipt or query.

**Verify only if needed:** Use the downstream-receipt runtime question below.

### Correlation breaks across durable and external boundaries

**Trigger:** Diagnosis must join a request, Durable Object or fiber, tool or action, provider request, AI Gateway log, and deployed release.

**Inspect:** Check where identifiers originate, which durable records retain them, how they cross asynchronous boundaries, and whether provider and Gateway identifiers are mapped back to the owning operation.

**Finding:** Required identifiers are absent, caller-controlled, reused across owners, lost after an `await`, or leaked into another invocation. Official diagnostics collect events but do not define a trusted cross-system correlation convention.

**Not a finding when:** Bounded identifiers originate at trusted boundaries, persist with durable ownership, propagate to each required diagnostic plane, and remain isolated between concurrent invocations.

**Verify only if needed:** Use the end-to-end correlation runtime question below.

### AI Gateway retention exhaustion becomes a silent coverage gap

**Trigger:** Incident diagnosis or audit evidence depends on AI Gateway logs.

**Inspect:** Review storage-limit monitoring, automatic-deletion policy, degradation signals, alternative correlation evidence, and any UI or API claim that results are complete.

**Finding:** New Gateway logs can stop at the documented storage limit while the application continues to represent observability as complete. Official documentation states the stopping behavior but does not define continuity or degradation handling for dependent applications.

**Not a finding when:** Retention exhaustion is detected and exposed, required evidence remains available through an approved alternative, or automatic deletion and capacity policy satisfy the stated investigation window.

**Verify only if needed:** Use the current-coverage runtime question below.

### Durable recovery can replay an ambiguous external effect

**Trigger:** A fiber, action, webhook job, or recovered turn invokes an external operation and can fail after the external system accepts it but before local settlement is retained.

**Inspect:** Check the external idempotency key, durable domain operation ID, checkpoint placement, ambiguous-result state, reconciliation lookup, and handling of out-of-order provider events.

**Finding:** Durable acceptance or an action ledger is treated as exactly-once execution of the external effect, allowing recovery to duplicate a completed operation or permanently report a completed operation as failed. Official durable execution covers fiber recovery and SDK-level deduplication; it cannot determine whether an external system completed an operation during the failure window.

**Not a finding when:** The external system enforces a stable idempotency key, or an ambiguous result enters bounded reconciliation that resolves the authoritative external state before retry or settlement.

**Verify only if needed:** In a controlled test, interrupt execution after external acceptance but before the local checkpoint, then confirm that recovery neither duplicates nor loses the operation.

### Local cancellation is mistaken for remote termination

**Trigger:** A caller cancels a fiber, command, session, browser task, or other remotely executed operation.

**Inspect:** Separate local settlement and ownership fencing from remote cancellation delivery, remote terminal state, cleanup retries, and late-completion handling.

**Finding:** Local cancellation is reported as remote termination, or a late remote completion can mutate a newer owner. Official cancellation controls local durable execution state but does not prove termination of an independently executing external operation.

**Not a finding when:** Local cancellation settles promptly, ownership is generation-fenced, cleanup has separate bounded ownership, remote terminal state is reconciled when required, and stale completion is rejected.

**Verify only if needed:** Use the remote-termination runtime question below.

### Federated investigation hides source failure or truncation

**Trigger:** An application query combines Workers logs, traces, Durable Object or Container events, Gateway records, or application analytics.

**Inspect:** Review per-source authentication, timeout and parse failures, pagination, time bounds, result caps, and completeness metadata.

**Finding:** A failed source becomes an unmarked empty result, one failure discards successful sources, or capped data is presented as complete. Official query surfaces cover their own data but do not define failure semantics for an application-owned federated investigation endpoint.

**Not a finding when:** Empty success is distinct from failure, partial results preserve successful sources, and every timeout, cap, and truncation state is exposed per source.

**Verify only if needed:** Fail one source and exceed one source cap in tests; use the current-coverage runtime question for an actual incident window.

### Tests miss cross-boundary failure windows or deployed transform behavior

**Trigger:** Correctness depends on durable recovery, external effects, optional telemetry, cancellation fencing, federated diagnostics, or decorated Agent entrypoints.

**Inspect:** Compare tests with the actual failure boundaries and compare test compilation with the deployed build path.

**Finding:** Tests cover only ordinary eviction or alarms while omitting exporter failure, interruption after external acceptance, stale remote completion, source degradation, or execution of the production-transformed decorated path. Official test primitives and transform configuration do not provide an end-to-end fault matrix or guarantee production/test transform parity.

**Not a finding when:** Applicable boundary failures are injected against a deployed-equivalent bundle and decorated entrypoints receive a runtime contract test.

**Verify only if needed:** Run only the smallest missing fault or compiled-artifact contract test.

### Durable recovery telemetry omits outcome dimensions

**Trigger:** Incident analysis or dashboards depend on telemetry for durable recovery attempts.

**Inspect:** Compare recovery lifecycle records, emitted analytics rows, and dashboard dimensions for typed outcome, attempt number, duration, optional error category, and stable grouping fields.

**Finding:** Recovery telemetry retains stage, attempt, or delivery state but omits successful recovery, duration, or error category. This prevents accurate success-rate, latency, and failure-class analysis or breaks established dashboard grouping.

**Not a finding when:** Every recovery attempt produces a consistently grouped record with a typed terminal outcome, attempt number, duration, and an error category when applicable.

**Verify only if needed:** Exercise one successful and one failed recovery, then confirm that query results and dashboards preserve every required outcome dimension and grouping field.

### Readiness and terminal failures lack resource correlation

**Trigger:** A terminal, process, listener, attach, or readiness failure is emitted outside the diagnostic context that knows workspace, executor, runtime generation, or session identity.

**Inspect:** Where tags are established, whether asynchronous callbacks inherit them, and which identifiers reach logs, traces, incidents, and client-visible errors.

**Finding:** Operators can see that readiness failed but cannot identify the affected durable resource or execution generation, making stale-generation and repeated-failure diagnosis ambiguous.

**Not a finding when:** Every failure path carries stable resource and generation identities without exposing user content or credentials.

**Verify only if needed:** Fail each readiness phase from both direct and deferred callbacks and assert the same correlation fields are present.

### An absent or degraded observability backend changes product execution

**Trigger:** A tracing, metrics, logging, source-map, or export subsystem is missing, disabled, unsupported, or only partly configured.

**Inspect:** Initialization, no-op fallback, feature detection, callback execution, return values, and whether absence is distinguishable from successful untraced work.

**Finding:** Missing observability skips or fails the primary callback, changes return or error behavior, or leaves operators unable to distinguish untraced execution from no execution.

**Not a finding when:** Absence selects a tested no-op path that preserves product behavior and emits a bounded configuration signal where one can still be observed.

**Verify only if needed:** Run the callback with the backend present, absent, non-callable, and throwing; compare primary results and side effects.

## Runtime-only questions

Source review cannot establish these premises. Do not run an experiment unless suitable tools are available and the user explicitly authorizes the target environment, synthetic traffic, and data handling.

### Did telemetry reach and remain queryable in the downstream service?

A successful local call or `waitUntil` registration cannot establish remote acceptance or retention.

**Experiment:** Emit a uniquely correlated synthetic item, query the independent downstream service, and confirm acceptance and retention without using production user data.

### Does one deployed operation correlate across every required diagnostic plane?

Correct propagation in source does not prove that deployed Workers, durable records, providers, Gateway logs, and release metadata expose the same operation.

**Experiment:** Execute one authorized synthetic operation and query each required plane for its request, durable-operation, provider, Gateway, and release identifiers.

### Is current observability incomplete because a storage or source limit was reached?

Configuration cannot establish whether Gateway retention, query caps, time bounds, or pagination truncated the incident window.

**Experiment:** Inspect authorized storage and degradation signals, run bounded per-source counts for the same window, and compare them with returned counts and exposed limits.

### Did remote cleanup actually stop canceled execution?

Prompt local cancellation and a cleanup request do not establish remote process termination.

**Experiment:** Start a harmless long-running operation, cancel it locally, and query authoritative remote state until termination or the cleanup deadline.

### Does the deployed artifact preserve decorated entrypoint behavior?

Repository configuration cannot prove that the active artifact passed through the reviewed transform chain.

**Experiment:** Invoke a harmless decorated entrypoint in an authorized environment and confirm the expected runtime dispatch and metadata behavior.