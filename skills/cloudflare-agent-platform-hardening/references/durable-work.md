# Durable work, ownership, and recovery

## Official baseline

- [Agents durable execution](https://developers.cloudflare.com/agents/runtime/execution/durable-execution/) covers retained fiber admission, checkpoints, recovery metadata, deduplication, status, cancellation, and cleanup for managed fibers.
- [Think Actions](https://developers.cloudflare.com/agents/harnesses/think/actions/) and [Think recovery](https://developers.cloudflare.com/agents/harnesses/think/recovery/) cover durable action ledgers and interrupted tool-call repair when those abstractions are used.
- [Durable Object lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/) and [global uniqueness limitations](https://developers.cloudflare.com/durable-objects/platform/known-issues/#global-uniqueness) cover memory loss, reactivation, shutdown behavior, and the possibility that a replaced event continues until it accesses storage.
- [`blockConcurrencyWhile()` and `waitUntil()`](https://developers.cloudflare.com/durable-objects/api/state/) cover initialization serialization, the lock timeout/reset boundary, and the fact that `waitUntil()` does not extend Durable Object lifetime.
- [Input and output gates](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/#understand-how-input-and-output-gates-work) and [SQLite storage semantics](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) cover default storage ordering, gate opt-outs, synchronous transactions, `sync()`, and the requirement to consume SQL cursors before an `await`.
- [Durable Object alarms](https://developers.cloudflare.com/durable-objects/api/alarms/) cover one alarm per object, at-least-once delivery, bounded automatic retries, in-handler `getAlarm()` behavior, and best-effort retry suppression.
- [Hibernatable WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [chat stream recovery](https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/#stream-recovery), and [durable cancellation](https://developers.cloudflare.com/agents/communication-channels/chat/autonomous-responses/#cancellation) cover connection restoration, attachment limits, client recovery, and cancellation across restart or RPC boundaries.
- [Durable Object stubs](https://developers.cloudflare.com/durable-objects/api/stub/), [RPC error handling](https://developers.cloudflare.com/workers/runtime-apis/rpc/error-handling/), and [service-binding lifecycle](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/#lifecycle) cover same-stub ordering, broken-stub replacement, reduced error fidelity, awaited calls, and compatible service rollout ordering.
- [Workers test APIs](https://developers.cloudflare.com/workers/testing/vitest-integration/test-apis/) cover direct Durable Object access, alarm execution, graceful eviction, socket hibernation or closure, and forced in-memory teardown.

## Gaps to inspect

### Durable acceptance does not include the domain input

**Trigger:** A managed fiber, queue row, or occurrence record references a prompt, event, or payload stored separately.

**Inspect:** The transaction ordering among stable identity creation, payload persistence, durable acceptance, and any wake signal.

**Finding:** Official managed execution durably accepts its own record, but does not make separately stored application input atomic; accepted work can recover without the exact input it references.

**Not a finding when:** The payload and acceptance record commit atomically, or the payload commits first and acceptance stores only its stable durable identity.

**Verify only if needed:** If transaction scope is unclear, use authorized reset injection immediately after each commit boundary.

### Alternate ingress bypasses business-level admission

**Trigger:** Browser, webhook, schedule, callback, email, or service paths can create the same logical work.

**Inspect:** Stable request identities, authorization boundaries, and the final admission function for every ingress.

**Finding:** Official fibers can deduplicate calls that reach them, but do not ensure all application ingress converges on the same owner, identity, and admission policy.

**Not a finding when:** Every path preserves its distinct authority check and then submits the same stable logical identity through one durable admission boundary.

**Verify only if needed:** Submit equivalent authorized requests concurrently through each enabled ingress and compare durable identities.

### A replaced activation can still perform an external effect

**Trigger:** Work awaits non-storage I/O while another activation recovers or supersedes the same logical turn.

**Inspect:** Durable execution generations, claim versions, and the last ownership check before provider calls, mutations, callbacks, or publication.

**Finding:** Cloudflare detects replacement at event start and storage access, but an old continuation that performs no later storage access can affect an external system after a successor has taken ownership.

**Not a finding when:** Every effectful continuation is fenced by a durable execution identity checked immediately before the effect, and downstream operations also use that identity for idempotency or reconciliation.

**Verify only if needed:** Use an authorized barrier that pauses the old continuation, replaces the object, recovers the work, and then releases the old continuation.

### Retry credit is granted before recoverable domain progress

**Trigger:** A turn can span resets, provider retries, or execution budgets.

**Inspect:** Attempt increments, checkpoint contents, retry-credit rules, and terminal exhaustion.

**Finding:** Managed execution supplies checkpoints, but cannot decide whether streamed output, CPU activity, or an invocation start constitutes application progress; premature credit can prevent repeated pre-checkpoint failures from exhausting.

**Not a finding when:** Attempts increment on claim and credit is granted only after state useful to the next activation commits durably.

**Verify only if needed:** Compare repeated resets before and after the first valid domain checkpoint.

### Long work depends on a lifecycle lock or detached promise

**Trigger:** Startup, an alarm, or recovery starts provider work, queue draining, or a scan that may run for an extended period.

**Inspect:** `blockConcurrencyWhile()` scope, detached promises, alarm return paths, and the durable wake mechanism.

**Finding:** The official APIs document lock and lifetime behavior, but do not turn either mechanism into durable ownership; a long operation can block all events, reset at the lock boundary, or disappear without durable recovery state.

**Not a finding when:** Startup performs bounded reconstruction, long work runs under a durable execution record, and an alarm or equivalent durable signal can resume it.

**Verify only if needed:** Use the authorized lifecycle experiment below when await placement alone does not establish behavior.

### Alarm retry exhaustion strands unfinished work

**Trigger:** Recovery relies on an alarm succeeding eventually.

**Inspect:** Durable pending state after alarm failure, explicit rescheduling, retry exhaustion, and concurrent alarm replacement.

**Finding:** Cloudflare supplies only a bounded automatic retry sequence; unfinished work has no application-owned wake after that sequence ends.

**Not a finding when:** Pending durable state explicitly schedules another bounded attempt before return or is discoverable by another reliable activation path.

**Verify only if needed:** Force failures through automatic exhaustion and confirm a later durable wake remains scheduled.

### Blocked work synchronously recreates its wake

**Trigger:** Progress depends on provisioning, compaction, approval, capacity, migration, or another state transition outside the current drain.

**Inspect:** Retry branches, recursive drain calls, immediate alarm replacement, and unchanged blocker state.

**Finding:** The application repeatedly invokes or schedules itself while the blocking condition remains unchanged, producing a hot loop despite durable execution support.

**Not a finding when:** The attempt returns and only a bounded timer or completion signal associated with the blocker starts the next attempt.

**Verify only if needed:** Hold the blocker open and confirm invocation and alarm counts remain bounded.

### Recovery overwrites application-managed staged output

**Trigger:** A custom provider loop stores partial text, tool calls, or tool results outside official chat recovery.

**Inspect:** Recovery hydration, accumulator initialization, part identities, and terminal cleanup.

**Finding:** Official chat recovery does not protect a separate application staging schema; resumed output can start from an empty accumulator or overwrite previously committed parts.

**Not a finding when:** Recovery loads durable history and append-only staged parts before accepting new deltas, preserves part identities, and clears obsolete staging only after terminal persistence.

**Verify only if needed:** Reset after staged text and a settled tool result, then compare recovered part identity and order.

### External intent and result are not reconciled across the crash window

**Trigger:** A tool, provider, browser, payment, webhook, or remote runtime can mutate state outside the Durable Object.

**Inspect:** Stable operation ID, durable intent, upstream idempotency support, result persistence, and ambiguous-state reconciliation.

**Finding:** Managed fibers and action ledgers coordinate local retries but cannot atomically include a third-party effect; recovery may repeat an effect that succeeded before its local result committed.

**Not a finding when:** Intent is durable before execution and the remote system either deduplicates the same operation ID or exposes enough state to reconcile an ambiguous result before retry.

**Verify only if needed:** Use an authorized sandbox or test double that records the effect before local result persistence.

### Terminal publication relies on gates after opting out of them

**Trigger:** Important writes use `allowConcurrency`, `allowUnconfirmed`, or publication occurs before an explicit `sync()`.

**Inspect:** Terminal write options, cache invalidation, acknowledgments, callbacks, and WebSocket publication.

**Finding:** Default output-gate protection is bypassed, allowing observers to receive a clean terminal result whose application terminal state did not become durable.

**Not a finding when:** Terminal state is confirmed durable before stale partial state is cleared and before publication or acknowledgment.

**Verify only if needed:** Fail the terminal write and confirm no clean terminal signal escapes.

### Cancellation fabricates a clean durable outcome

**Trigger:** Cancellation races partial finalization, provider completion, or a storage failure.

**Inspect:** Durable cancellation intent, execution ownership, finalization errors, publication, and cleanup.

**Finding:** Official cancellation carries intent across boundaries, but does not decide application terminal semantics; the application can publish a clean cancellation despite failed persistence or allow the cancelled execution to finalize successfully.

**Not a finding when:** Cancellation and terminal transitions are durably fenced, finalization failure remains visible, and runtime ownership is always released.

**Verify only if needed:** Inject failure during cancellation finalization and reconnect from durable state.

### A warning threshold owns hard termination

**Trigger:** Remote work has both a warning or delegation threshold and a maximum deadline.

**Inspect:** Timer callbacks, abort ownership, and terminal compare-and-set logic.

**Finding:** Crossing the warning threshold aborts productive work, or warning and hard-stop paths can both finalize the same turn.

**Not a finding when:** The warning performs only its declared advisory action and one separately fenced hard deadline owns termination.

**Verify only if needed:** Advance a controlled clock across both thresholds.

### Accepted background events lack durable dispositions

**Trigger:** Events can arrive during generation, preparation, capacity pressure, cancellation, or reset.

**Inspect:** Durable acceptance, retry availability, attempt metadata, terminal dispositions, and acknowledgment ordering.

**Finding:** Managed turn recovery does not define the application's event state machine; an accepted event can disappear or become replayable after an unclassified outcome.

**Not a finding when:** Every accepted event ends retryable with a reason and availability time, or terminal with a distinct success, ignored, cancelled, or failed disposition.

**Verify only if needed:** Interrupt each event transition and account for every accepted identity.

### Event placement changes on retry

**Trigger:** A background event is inserted at a controlled position in a transcript or ordered work set.

**Inspect:** Persisted insertion identity, original position, and reconstruction after transcript changes.

**Finding:** Retry recomputes placement from current length, trusts an invalid index, or appends unconditionally.

**Not a finding when:** The original position is durable and application is deterministic about clamping it to the current valid range.

**Verify only if needed:** Change surrounding history between failure and retry and compare placement.

### Event disposition ignores visible or mutating effects

**Trigger:** Event delivery may invoke tools, post replies, create reactions, or explicitly choose no action.

**Inspect:** Mutability classification, unknown-tool handling, visible effects, and ignored-event replay rules.

**Finding:** An event that produced a visible or mutating effect is marked ignored, or unknown mutability defaults to read-only, permitting unsafe replay.

**Not a finding when:** Unknown effects fail closed as mutating and ignored is reserved for proven nonmutating no-op work.

**Verify only if needed:** Exercise declared read-only, declared mutating, unknown, and malformed operations.

### Competing terminal signals repeat session effects

**Trigger:** Provider completion, idle detection, stream closure, error handling, and reconciliation can race for one session.

**Inspect:** The durable terminal claim and ordering of message persistence, event completion, notification, and cleanup.

**Finding:** Each signal independently executes terminal effects; official execution status does not define this application-level terminal owner.

**Not a finding when:** One durable compare-and-set claims the terminal transition before effects and all other paths observe the settled state.

**Verify only if needed:** Release all terminal signals concurrently and count durable transitions and downstream effects.

### Unreadable reconciliation data becomes empty authority

**Trigger:** A remote list controls destructive pruning of durable rows.

**Inspect:** Transport status, fulfilled-failure unions, timeouts, schema validation, pagination completion, and deletion conditions.

**Finding:** Missing, malformed, failed, partial, or timed-out data is normalized to an empty collection and authorizes deletion; official RPC error handling does not define this application distinction.

**Not a finding when:** Only a positively validated complete list authorizes pruning, and a valid empty result remains distinct from unreadable data.

**Verify only if needed:** Compare every documented or observed failure shape with a valid empty response.

### Repeated interaction upserts change deadlines or notices

**Trigger:** Permission, approval, or question requests can be observed repeatedly or before their owning session is tracked.

**Inspect:** Stable request IDs, notification state, expiry updates, per-kind reconciliation, and pending attachment.

**Finding:** Re-observation duplicates notices, extends an established deadline, or permanently loses an attach-before-track request.

**Not a finding when:** Upsert preserves notification state and the earliest expiry, and pending requests attach when ownership becomes available.

**Verify only if needed:** Replay the same request around reset and partial reconciliation failure.

### Manual ownership disappears after wake

**Trigger:** A session can be controlled manually or by automated execution.

**Inspect:** Durable ownership mode, activation behavior, reconciliation, and reattachment transitions.

**Finding:** Runtime activity is treated as ownership, allowing wake or recovery to transfer a manually controlled session to automation.

**Not a finding when:** Ownership mode is durable and only an explicit authorized transition returns control to automation.

**Verify only if needed:** Reset sessions in both modes and compare recovered ownership.

### Remote history retrieval has no complete bound

**Trigger:** Recovery fetches paginated remote history.

**Inspect:** Page size, page count, cumulative bytes, deadlines, abort handling, and bound-exhaustion disposition.

**Finding:** Any dimension is unbounded or a stalled page cannot be cancelled, allowing recovery to consume indefinite time or memory.

**Not a finding when:** All relevant bounds are explicit and exhaustion produces a retryable or terminal state rather than false completion.

**Verify only if needed:** Use the authorized remote-limit experiment below.

### Remote error bodies become durable prompt material

**Trigger:** Arbitrary remote errors are persisted, shown to a model, or included in later context.

**Inspect:** Error extraction, type validation, redaction, truncation, and durable storage.

**Finding:** Raw or effectively unbounded remote content enters durable messages or prompts.

**Not a finding when:** Persisted diagnostics are bounded, redacted, and reduced to a safe structured summary.

**Verify only if needed:** Return a large sentinel-bearing error from an authorized test service and inspect durable output.

### Confirmed remote completion is discarded when retrieval fails

**Trigger:** A remote stream confirms completion, but later response retrieval exhausts retries.

**Inspect:** Completion evidence, uncertain disconnect handling, retrieval exhaustion, and repair escalation.

**Finding:** Confirmed completion without a retrievable result is treated as ordinary success, generic failure, or silently discarded.

**Not a finding when:** It receives a distinct durable outcome and invokes repair only when positive completion evidence exists.

**Verify only if needed:** Compare retrieval exhaustion after confirmed completion with exhaustion after an uncertain disconnect.

### A stale remote handle retries without refreshing authority

**Trigger:** A remote runtime or connection can be replaced while a long-lived handle remains cached.

**Inspect:** Error classification, handle invalidation, refresh limits, and generic retry behavior.

**Finding:** A stale-handle condition repeatedly retries through the same invalid handle.

**Not a finding when:** The known stale condition performs one bounded refresh while unrelated disconnects retain their normal retry policy.

**Verify only if needed:** Use the authorized adapter experiment below if actual error signatures are not source-defined.

### Context admission lacks deterministic headroom

**Trigger:** Dynamic tools, history, system instructions, and completion output share a model-specific context limit.

**Inspect:** Provider token accounting, tool-schema size, completion reservation, compaction attempts, and terminal overflow handling.

**Finding:** Official compaction and model limits do not supply a portable admission equation; dispatch occurs without bounded tool output and reserved completion headroom, or overflow retries indefinitely.

**Not a finding when:** Admission uses provider/model-specific accounting, bounds dynamic material, reserves completion capacity, and has a finite overflow path.

**Verify only if needed:** Exercise one compactable request and one irreducibly oversized request against an authorized provider or deterministic tokenizer.

### Provider output limits are recorded as success

**Trigger:** A provider stops because of output, generation, or context capacity.

**Inspect:** Finish-reason normalization and durable terminal classification.

**Finding:** Partial output caused by a capacity limit is saved as an ordinary completed answer.

**Not a finding when:** Capacity exhaustion has a distinct outcome from prose completion, completed tool work, cancellation, and provider failure.

**Verify only if needed:** Force each supported limit finish reason and inspect durable state.

### Outputless terminal tool work has multiple continuation owners

**Trigger:** A provider step ends with settled tool calls but no prose, or terminal tool work settles after the main model loop.

**Inspect:** Provider adapters, tool wrappers, post-await reconciliation, and finalization.

**Finding:** No continuation occurs, or multiple layers each start one and repeat already settled calls.

**Not a finding when:** One owner permits at most one continuation over settled results and reconciles delayed tool completion before finalization.

**Verify only if needed:** Delay the last tool result and count continuations and executions.

### Custom transcript repair breaks call-result pairs

**Trigger:** The implementation bypasses Think or official chat repair and retains interrupted, malformed, or orphaned tool records.

**Inspect:** Normalization before provider admission and before durable re-save.

**Finding:** Only one half of a pair is removed or rewritten, a result matches no call, or interrupted work receives a new identity.

**Not a finding when:** Official repair owns the transcript, or custom normalization preserves exactly one stable call identity and one settled matching result.

**Verify only if needed:** Property-test malformed histories against every supported provider adapter.

### Tool identities are rewritten inconsistently across providers

**Trigger:** Stored tool-call IDs are sent through protocols with different character, length, or collision constraints.

**Inspect:** Validation, deterministic rewriting, collision handling, and updates to both halves of each pair.

**Finding:** Unsafe IDs pass unchanged or calls and results are truncated independently.

**Not a finding when:** Only incompatible IDs are rewritten deterministically and pair identity survives collision handling.

**Verify only if needed:** Property-test long, decorated, and colliding identities.

### Authentication readiness can occur between registration steps

**Trigger:** A remote tool connection requires durable authentication state and an asynchronous readiness waiter.

**Inspect:** Surface lookup, request persistence, waiter registration, readiness observation, and failure cleanup.

**Finding:** Readiness can occur before the waiter becomes observable, or a failed lookup leaves leaked waiter state.

**Not a finding when:** Lookup completes first and registration plus readiness observation cannot miss an already-completed transition.

**Verify only if needed:** Resolve readiness synchronously during registration, then separately fail lookup.

### Repeated redaction is not idempotent

**Trigger:** Durable transcript content is redacted repeatedly as capabilities or policies change.

**Inspect:** Identity matching, generated stubs, escaping, and repeated application.

**Finding:** Redaction duplicates retained bodies, corrupts generated text, or changes unmatched records.

**Not a finding when:** Reapplication yields the same transcript, preserves one intended body, escapes generated text, and leaves unmatched identities unchanged.

**Verify only if needed:** Apply the transformation repeatedly to matched, unmatched, and malformed inputs.

### Custom compaction is not an atomic replacement

**Trigger:** Application code writes a summary and removes the covered message range instead of relying entirely on an official compaction owner.

**Inspect:** Summary validation, dependent effects, transaction scope, and treatment of prior summaries.

**Finding:** Summary insertion and deletion commit separately, or failed and empty summaries mutate history.

**Not a finding when:** Validation completes first and insertion plus covered-range deletion commit atomically, leaving original history intact on failure.

**Verify only if needed:** Fail each logical storage boundary and compare pre- and post-compaction state.

### More than one component destructively edits context

**Trigger:** Application compaction, provider context editing, redaction, or another feature can delete, reorder, or replace messages.

**Inspect:** Configuration and ownership of destructive transcript transformations.

**Finding:** Independent components choose different cut points or operate on noncanonical copies.

**Not a finding when:** One authority owns destructive editing and every other layer consumes its canonical result.

**Verify only if needed:** Source configuration is normally sufficient; otherwise compare the exact context sent after each editor runs.

### Derived-state markers advance after failed rebuilding

**Trigger:** Compaction, indexing, or reference generation records a next-due marker.

**Inspect:** Generated-section replacement, success criteria, marker updates, and concurrent due checks.

**Finding:** Failure advances the marker, stale generated data is appended rather than replaced, or callers rebuild concurrently.

**Not a finding when:** One due-checked path serializes rebuilding and advances the marker only after successful replacement.

**Verify only if needed:** Fail after generation starts and confirm the next due check retries.

### Deletion removes cleanup authority before teardown succeeds

**Trigger:** Deletion spans mappings, schedules, sessions, grants, remote runtimes, or multiple Durable Objects.

**Inspect:** Visibility revocation, tombstone state, cleanup retries, and final identity removal.

**Finding:** The row containing identity or cleanup authority is deleted before dependent teardown succeeds.

**Not a finding when:** A durable cleanup-pending state revokes visibility while retaining enough authority to retry, and physical removal occurs last.

**Verify only if needed:** Fail each dependency independently and inspect the retained tombstone.

### Deletion waits synchronously for unbounded teardown

**Trigger:** Remote cleanup may exceed the request or RPC budget.

**Inspect:** The synchronous deletion path, visibility changes, attempt bounds, and later wake mechanisms.

**Finding:** Visibility remains active until every dependency completes, or timeout leaves neither a visible result nor durable cleanup state.

**Not a finding when:** Deletion commits invisibility first, performs one bounded cleanup attempt, and leaves durable work for later recovery.

**Verify only if needed:** Delay teardown beyond the request budget and confirm prompt invisibility plus later retry.

### Creation paths leave divergent or partial ownership state

**Trigger:** Multiple create, import, repair, or backfill paths initialize the same logical resource.

**Inspect:** Shared initialization, owner and capability validation, metadata precedence, and rollback.

**Finding:** Entry points persist different authoritative metadata or leave a routable registry record after target initialization fails.

**Not a finding when:** All paths converge on one validated bootstrap operation and partial routing state is removed or tombstoned on failure.

**Verify only if needed:** Inject failure after each durable phase for each active entry point.

### Logical ownership is unresolved when dependent work begins

**Trigger:** One object resolves another owner-scoped object, registry entry, or external resource.

**Inspect:** Durable owner persistence, mapping validation, fallback behavior, and the first dependent call.

**Finding:** Physical identity or the incoming actor is substituted for unresolved logical ownership, or a foreign mapping is used before canonical validation.

**Not a finding when:** Logical ownership commits before dependent work and unknown or conflicting mappings fail closed without dispatch.

**Verify only if needed:** Block owner persistence or return a conflicting mapping and confirm no target call occurs.

### Server-authorized ingress is exposed through browser authority

**Trigger:** An ingress method relies on authentication established outside the browser RPC channel.

**Inspect:** Browser-exposed methods, server adapters, and shared lower-level admission code.

**Finding:** A browser can invoke the server-only facade and bypass platform authentication or canonical mapping checks.

**Not a finding when:** Browser and server entry points retain distinct authority boundaries even if they share durable admission internals.

**Verify only if needed:** Source-level exposure analysis should suffice; use an authorized request only when generated RPC exposure is unclear.

### Service-bound work assumes caller authentication propagated

**Trigger:** Privileged work crosses a service binding.

**Inspect:** Explicit principal evidence, re-authentication, delegated scopes, and target-side authorization.

**Finding:** The target trusts caller context that service bindings do not propagate or accepts an unscoped assertion from the calling Worker.

**Not a finding when:** The target validates explicit narrowly scoped authority or independently authenticates the operation.

**Verify only if needed:** Inspect the actual target request context in an authorized non-production deployment.

### Mutable module state crosses object or principal boundaries

**Trigger:** Module-global caches contain grants, ownership, consent, visibility, or admission decisions.

**Inspect:** Cache keys, invalidation, mutability, and whether authority state is instance-scoped.

**Finding:** Entries omit object, principal, action, or generation identity and can influence another Durable Object instance.

**Not a finding when:** Authority-related state is instance-scoped or shared data is immutable and cannot affect authorization.

**Verify only if needed:** Use the authorized multi-instance experiment below if isolate sharing is decisive.

### Best-effort provisioning becomes authoritative

**Trigger:** Creation eagerly warms a remote runtime or Container.

**Inspect:** Environment support, state-transition guards, single-flight handling, rejection observation, and user-triggered provisioning.

**Finding:** Warmup failure makes the resource unusable, unsupported environments attempt it, or detached failures and duplicate transitions are unobserved.

**Not a finding when:** Warmup is optional, supported-state-only, single-flight, failure-contained, and real work can provision authoritatively.

**Verify only if needed:** Use the authorized environment matrix below.

### Forking copies operational or unknown state

**Trigger:** A resource is cloned from SQLite-backed state.

**Inspect:** Explicit table classification for user-visible data, queues, sessions, schedules, authentication, cleanup, and unknown tables.

**Finding:** Operational rows or unknown tables are copied into the target, reviving source execution or authority.

**Not a finding when:** Forking is an explicit allowlist projection of user-visible data, unknown tables default to exclusion, and operational state is reinitialized.

**Verify only if needed:** Seed each transient category and an unknown table, then inspect the target.

### Fork target validation mistakes bootstrap state for user data

**Trigger:** Construction creates system rows before fork import.

**Inspect:** The populated-target guard and classification of constructor-created rows.

**Finding:** Bootstrap-only rows cause every fresh target to be treated as populated.

**Not a finding when:** The guard considers only user-evident data.

**Verify only if needed:** Compare a target containing only bootstrap rows with one containing user-created data.

### Fork identity or transfer bounds corrupt valid clones

**Trigger:** A fork needs a logical owner, target identity, copied grants, and potentially large allowed data.

**Inspect:** Registry inputs, fresh grant identities, chunk framing, per-operation bounds, total caps, and truncation behavior.

**Finding:** Identity is inferred from source internals, grants reuse source IDs, or an arbitrary aggregate cap rejects or truncates otherwise valid allowed data.

**Not a finding when:** Owner and target identity cross the registry boundary explicitly, grants receive fresh IDs, and allowed data streams in bounded framed operations with explicit failure.

**Verify only if needed:** Transfer many medium rows and a large allowed row, then compare identities and bytes.

### Schedule delivery deduplicates after creating work

**Trigger:** The same nominal schedule occurrence can be delivered more than once.

**Inspect:** Stable occurrence identity, uniqueness enforcement, and event creation order.

**Finding:** Each callback creates work before claiming the occurrence identity.

**Not a finding when:** A transactional uniqueness claim occurs first and only the winner creates the event.

**Verify only if needed:** Deliver identical callbacks concurrently and count occurrences and events.

### Disabled schedules still authorize stale callbacks

**Trigger:** A schedule is disabled while an old callback may still arrive.

**Inspect:** Execution-time enabled checks, owned schedule rows, occurrence cleanup, and event creation.

**Finding:** Delivery itself is treated as current authority or disabling creates replacement state without invalidating old ownership.

**Not a finding when:** Every callback rechecks current durable authority and stale callbacks emit no work.

**Verify only if needed:** Deliver a retained callback after disable.

### Schedule cancellation or policy does not control effective execution

**Trigger:** Schedule rows have different owners or execution may be paused, approved, or demoted.

**Inspect:** Cancellation ownership, commit-before-snapshot ordering, and the actual parameters passed to execution.

**Finding:** A caller cancels another authority's row, publication precedes committed cancellation, or policy records a decision without changing whether or how execution runs.

**Not a finding when:** Cancellation proves ownership and the committed policy directly controls execution and effective parameters.

**Verify only if needed:** Force cancellation failure and separately inspect downstream execution parameters for each policy outcome.

### Schedule indexes outlive their owner

**Trigger:** Secondary schedule indexes exist outside the owning resource.

**Inspect:** Tombstoning, bulk deletion, index cleanup, and read-time orphan handling.

**Finding:** Owner deletion leaves visible or dispatchable orphan index rows.

**Not a finding when:** Lifecycle cleanup removes indexes where possible and reads reject or prune rows whose owner no longer exists.

**Verify only if needed:** Delete an owner while forcing index cleanup failure.

### Realtime and client ownership use a separate review surface

Stream identity, browser cancellation, reconnect hydration, bounded catch-up, stale client promises, and terminal delivery fallback belong in [realtime and client state](realtime-client.md). Keep this file focused on durable admission, claims, events, schedules, external effects, and recovery.

### Recovery scans follow a moving or stale result set

**Trigger:** A recovery or reconciliation scan operates on a table that can change during the pass.

**Inspect:** Frozen upper boundary, page limits, cursor materialization before `await`, candidate rereads, identity guards, and deadlines.

**Finding:** The pass follows newly appended rows, loads all candidates, carries a cursor across `await`, or mutates a candidate without rechecking current identity and status.

**Not a finding when:** Each pass freezes its range, materializes bounded pages synchronously, and rereads candidates under identity and status guards.

**Verify only if needed:** Use the authorized mutation-during-scan experiment below.

### Client admission races use a separate review surface

Same-tick send fences and stale client actions belong in [realtime and client state](realtime-client.md). Durable admission still requires a stable request identity at the server boundary.

### Persisted turns wait behind process-local admission

**Trigger:** An external turn is persisted, then placed into an in-memory queue or promise chain before durable execution begins.

**Inspect:** Durable pending state, claim transitions, queue ordering, execution-record creation, and the durable wake used after reset.

**Finding:** A reset after payload persistence but before in-memory queue execution strands the turn because no durable admission record or wake owns it.

**Not a finding when:** Every external turn is durably recorded as pending, atomically claimed for execution, and discoverable by a durable FIFO drain after reset.

**Verify only if needed:** Reset after persistence but before queued execution and confirm the same turn is later claimed exactly once.

### Terminal response effects lack a durable claim and replay state

**Trigger:** Terminal response handling performs multiple downstream effects such as event completion, derived-state updates, notifications, or reply publication.

**Inspect:** The durable terminal claim, per-effect state, persistence-before-publication ordering, failure handling, and recovery replay.

**Finding:** Terminal state is recorded before downstream effects, but those effects have no durable once-only claim or replay state. A reset or suppressed failure can leave an unrecoverable prefix, while retry can repeat completed effects.

**Not a finding when:** One durable transition owns terminal processing, each recoverable effect has durable pending and completed state, and external effects use stable idempotency identities.

**Verify only if needed:** Interrupt terminal processing after each downstream effect and confirm recovery completes only the missing effects.

### Re-pended work does not durably rearm its drain

**Trigger:** Pending work is unbound, compensated, or returned from running to pending after a terminal or failure path.

**Inspect:** Wake derivation from pending rows and retry deadlines, alarm updates, stale-claim repair, compensation paths, and reliance on activation-local keepalive work.

**Finding:** Durable scheduling is rearmed only on selected repair paths. Fresh pending rows or compensated rows rely on the current activation remaining alive, so reset can leave them pending without a successor wake.

**Not a finding when:** Every transition to pending or retryable state durably establishes or preserves a wake derived from the earliest eligible deadline.

**Verify only if needed:** Return work to pending through each failure and compensation path, terminate the activation, and confirm a later durable wake drains it.

### Pending consent protocols exist only in process memory

**Trigger:** Permission or question handling stores pending requests and response resolvers in process-local state.

**Inspect:** Durable request identity, prompt state, response reconciliation, duplicate delivery behavior, expiry, and reset recovery.

**Finding:** Reset removes the only record connecting a consent response to its pending request, so the prompt may remain visible while the response protocol is no longer completable.

**Not a finding when:** Pending requests are durably keyed by stable request identity and repeated prompts or responses reconcile idempotently after restart.

**Verify only if needed:** Reset after prompt publication but before response, then submit the original response and inspect the durable disposition.

### Local cancellation leaves remote commands running

**Trigger:** A caller aborts while waiting for a command, process, browser action, or remote session that can continue independently.

**Inspect:** Cancellation propagation, remote operation identity, termination acknowledgment, session cleanup, and durable status after local abort.

**Finding:** Cancellation stops only the local wait. The remote operation continues running and can produce side effects after the caller observes cancellation.

**Not a finding when:** Cancellation targets the correlated remote operation and durable state distinguishes confirmed termination from an unresolved or still-running command.

**Verify only if needed:** Cancel during a long remote operation and directly confirm whether the remote process or session stops.

### Turn-scoped cancellation terminates unrelated background jobs

**Trigger:** A foreground turn and detached background jobs share a cancellation controller, runner, or global stop operation.

**Inspect:** Cancellation scope, turn identities, background-job identities, selection predicates, and the order of foreground and background aborts.

**Finding:** Stopping one displayed turn first cancels all running background jobs, including work not owned by that turn.

**Not a finding when:** Turn cancellation targets only the named foreground execution and detached jobs require cancellation by their own explicit identities.

**Verify only if needed:** Run one foreground turn with multiple unrelated detached jobs, stop the turn, and confirm which execution identities terminate.

### Local finalization settles before durable terminal persistence

**Trigger:** A local or non-Durable-Object backend has separate persistence, waiter settlement, client publication, and event-disposition steps.

**Inspect:** Exact ordering and failure propagation when terminal persistence rejects after generation has completed.

**Finding:** The caller or client observes success before the terminal message, event disposition, or result is durable; persistence failure then leaves history inconsistent with the settled outcome.

**Not a finding when:** Terminal persistence and required event disposition succeed before publication and waiter settlement, and failure returns an error without emitting a clean finish.

**Verify only if needed:** Make terminal persistence fail after generation succeeds and assert that no success event or resolved waiter escapes.

### Multi-step creation leaves partial local or remote state without compensation

**Trigger:** Creation spans more than one durable or filesystem mutation and a later initialization step can fail.

**Inspect:** The first authoritative write, every later setup step, rollback or tombstone behavior, retry identity, and whether a partial object remains discoverable.

**Finding:** Failure leaves a directory, database, registry row, capability, index, or external resource that later code treats as a complete object.

**Not a finding when:** Creation is atomic, or failure records compensatable state and cleanup or retry converges idempotently.

**Verify only if needed:** Fail after each creation step and inspect every authority and index for a partial object.

### Recovery materializes expensive state before ownership or deadline checks

**Trigger:** Recovery scans durable rows or snapshots that can be large, stale, or numerous under a deadline or generation lease.

**Inspect:** The ordering of candidate filtering, deadline and ownership checks, paging, snapshot or payload materialization, and mutation.

**Finding:** Recovery allocates or decodes expensive state before proving the candidate is current and still within its budget, so stale work exhausts memory or time before it can be rejected.

**Not a finding when:** Recovery pages cheap metadata, checks ownership and deadline, then materializes one current candidate at a time.

**Verify only if needed:** Seed large stale and current candidates, interrupt near the deadline, and measure which payloads are materialized.

## Runtime-only questions

Source inspection cannot decide these premises. Do not run an experiment unless suitable non-production tools are available, the blast radius is understood, and the user explicitly authorizes it.

- **Does lifecycle recovery preserve domain identities at real reset boundaries?** Use controlled eviction or abort at selected commit boundaries and compare payload identity, execution generation, attempts, checkpoints, staging, and terminal state.
- **Can an external mutation be deduplicated or reconciled after an ambiguous crash?** Terminate after the remote effect but before local result persistence, then query remote state before permitting retry.
- **Do alarm-driven drains remain recoverable after handler failure and retry exhaustion?** Force bounded failures and confirm unfinished durable state schedules or receives a later wake.
- **How does long work behave across startup serialization, alarm return, and forced reset?** Block the external operation, deliver concurrent requests and alarms, then observe lock duration, duplicate ownership, and recovery.
- **Can multiple object instances share module-global mutable state?** Alternate conflicting authority decisions across two disposable instances while instrumenting module initialization and cache hits.
- **Does a recovery scan remain frozen under concurrent mutation?** Insert rows above the initial boundary, change candidate status, and recreate logical candidates during a paged pass; the original pass must not act on new or changed rows.
