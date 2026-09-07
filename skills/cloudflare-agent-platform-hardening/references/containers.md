# Container lifecycle and sandbox execution

## Official baseline

- [Sandbox lifecycle](https://developers.cloudflare.com/sandbox/1-0-preview/lifecycle/) ; A stable sandbox ID does not identify a stable container; replacement invalidates container-local files, processes, terminals, and handles.
- [Sandbox errors](https://developers.cloudflare.com/sandbox/1-0-preview/errors/) ; Local timeout or abort ends observation rather than remote work, and retry decisions depend on whether work may have started.
- [Container lifecycle hooks and port waits](https://developers.cloudflare.com/containers/container-class/) ; Containers support startup hooks, port waiting, and configurable probe endpoints.
- [Sandbox processes](https://developers.cloudflare.com/sandbox/1-0-preview/processes/) and [sessions](https://developers.cloudflare.com/sandbox/api/sessions/) ; Process handles are container-local, while stateful shell sessions are available within the active runtime.
- [Sandbox backups](https://developers.cloudflare.com/sandbox/api/backups/) and [backup/restore guide](https://developers.cloudflare.com/sandbox/guides/backup-restore/) ; Backup handles, serialized same-sandbox operations, R2-backed archives, copy-on-write restore, and basic restore errors are documented.
- [Preview URLs](https://developers.cloudflare.com/sandbox/concepts/preview-urls/) and [Sandbox security](https://developers.cloudflare.com/sandbox/concepts/security/) ; Custom preview tokens and port exposure are documented, but sandbox IDs are not authentication credentials.
- [Browser terminals](https://developers.cloudflare.com/sandbox/guides/browser-terminals/) and [Durable Object WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) ; WebSocket upgrades use a WebSocket-compatible request path rather than treating the upgrade response as ordinary cloned RPC data.
- [Container outbound traffic](https://developers.cloudflare.com/containers/platform-details/outbound-traffic/) and [Workers request redirects](https://developers.cloudflare.com/workers/runtime-apis/request/#properties) ; Outbound policy mechanics are documented, and sensitive headers require manual redirect handling.
- [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/), [R2 listing](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/#r2listoptions), and [object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/) ; Per-key consistency, conditional operations, pagination, lifecycle cleanup, and retention primitives are documented but do not form a multi-record backup transaction.
- [Container rollouts](https://developers.cloudflare.com/containers/platform-details/rollouts/) and [Sandbox migration skill](https://github.com/cloudflare/skills/blob/main/skills/sandbox-migrate-to-next/SKILL.md) ; Worker activation and container replacement are non-transactional, and incompatible control-plane cutovers require coordinated rollout and invalidation of old runtime handles.
- [Container limits](https://developers.cloudflare.com/containers/platform-details/limits/) ; Published CPU, memory, disk, and account limits provide the capacity baseline.

## Gaps to inspect

### Server-owned runtime selection

**Trigger:** A request supplies a container identifier, generation, preview target, session target, or backup target.

**Inspect:** Official lifecycle guidance establishes that containers are disposable; inspect only whether durable server authority resolves the current generation instead of trusting mutable client state.

**Finding:** Client-controlled identity can select an obsolete or unauthorized runtime, or bypass the current generation.

**Not a finding when:** The server resolves the active generation and ownership from durable authority and rejects stale claims.

**Verify only if needed:** Replace the runtime and submit an old identity through each exposed boundary.

### Generation fencing after asynchronous work

**Trigger:** Replacement can occur while a transition, callback, timer, port watch, restore, backup, or detached promise is pending.

**Inspect:** Official lifecycle documentation does not define an application commit fence; inspect every continuation immediately before it publishes status, readiness, URLs, receipts, sessions, errors, or backup history.

**Finding:** Generation is checked only before the first await, allowing obsolete work to publish durable state after authority advances.

**Not a finding when:** Every continuation that can outlive a runtime revalidates the captured generation before durable effects.

**Verify only if needed:** Pause an old-generation continuation before commit, replace the runtime, and resume it.

### Durable transition ownership and waiter settlement

**Trigger:** Provisioning, wake, recovery, restore, alarms, or background warm-up can reconcile the same runtime concurrently.

**Inspect:** SDK start coalescing covers only its own start operation; inspect the application-level transition owner, joined callers, deadlines, timer cleanup, and repair of expired persisted transitions.

**Finding:** Multiple paths provision or restore concurrently, readiness has multiple publishers, a stale `provisioning` state persists indefinitely, or any terminal/mismatch path leaves waiters unsettled.

**Not a finding when:** One durable transition owns the mutation, foreground callers join bounded settlement, background work does not duplicate it, and every exit settles waiters and clears timers.

**Verify only if needed:** Join several callers, then inject timeout, generation mismatch, and owner replacement.

### Runtime-bound preparation proof

**Trigger:** Durable preparation state survives container or filesystem replacement, or several paths can request preparation.

**Inspect:** Official startup and backup material does not define preparation receipts; inspect singleflight ownership, runtime/image identity in the receipt, filesystem postconditions, and configuration acquisition order.

**Finding:** A workspace boolean survives replacement, concurrent callers mutate the destination, or reprovision prepares using stale cached setup.

**Not a finding when:** Preparation has one owner, the receipt identifies the current runtime and validated filesystem, and cold reprovision obtains fresh setup before mutation.

**Verify only if needed:** Preserve the receipt across replacement and concurrently invoke every preparation entry point.

### Warm reconciliation repeats cold initialization

**Trigger:** An alarm or ordinary wake encounters a stable prepared runtime.

**Inspect:** Official lifecycle hooks do not distinguish application cold and warm paths; inspect whether warm reconciliation unnecessarily restores, initializes, restarts services, or repeats post-ready effects.

**Finding:** Routine wake replays destructive or expensive cold initialization without explicit invalidation.

**Not a finding when:** Warm reconciliation performs only required lightweight checks until a durable invalidation requests reprovision.

**Verify only if needed:** Reconcile an unchanged warm runtime and record filesystem, service, and side-effect mutations.

### Semantic readiness beyond port reachability

**Trigger:** The application publishes a durable `ready` state after startup or recovery.

**Inspect:** Official port waiting covers endpoint reachability, not the application postcondition; inspect preparation, required services and system surfaces, primary-service reconciliation, event-stream reconciliation, and the final generation fence.

**Finding:** Allocation, `start()`, a listening port, an error response, or partial service startup publishes readiness; alternatively, a missing required surface is accepted as ready.

**Not a finding when:** One transition publishes readiness only after all required semantic phases succeed and the generation is revalidated.

**Verify only if needed:** Delay or fail each required phase independently and confirm readiness remains unpublished.

### Starting-state protection and bounded post-start probes

**Trigger:** A primary process starts slowly or reports startup complete while its readiness probe hangs.

**Inspect:** Official startup hooks and port waits do not define phase-aware supervision; inspect separate treatment of legitimate starting state and post-start probe deadlines.

**Finding:** The supervisor kills a process while it is still legitimately starting, or permits a completed-but-unready process to hang indefinitely.

**Not a finding when:** Wedge detection begins only after startup leaves its starting phase, after which a bounded semantic probe may trigger replacement.

**Verify only if needed:** Hold the process in starting state, then separately hang the probe after startup completion.

### Replacement partitions durable intent from runtime claims

**Trigger:** A new generation replaces a runtime that has sessions, desired ports, warnings, preparation state, or published URLs.

**Inspect:** Official lifecycle guidance says runtime resources disappear; inspect the missing application partition between durable intent and container-local claims.

**Finding:** Replacement retains stale URLs, readiness, watch versions, backup timestamps, or preparation proof, or instead drops durable session ownership and desired exposure intent.

**Not a finding when:** Durable intent survives, runtime claims reset at a defined transition, and any data-loss warning remains until explicit dismissal or a documented later policy.

**Verify only if needed:** Replace a runtime with active intent and compare state before replacement, during recovery, and after readiness.

### Deterministic recovery classification and budgets

**Trigger:** Recovery receives arbitrary thrown values, transport resets, storage exhaustion, capacity faults, upgrade failures, or application errors.

**Inspect:** Official error and limit documentation supplies platform categories but not application budgets; inspect normalization, stable discriminants, separate counters, and escalation policy.

**Finding:** Non-`Error` throws bypass policy, broad message fragments classify errors, transient faults consume destructive attempts, or storage/capacity failures retry without a bounded distinct policy.

**Not a finding when:** Unknown values are normalized, classification uses stable structure, and transient, destructive, storage, capacity, and application failures have separate bounded treatment.

**Verify only if needed:** Inject repeated transient faults followed by a non-transient or capacity failure and inspect the remaining destructive budget.

### Sequential recovery with a fresh-generation terminal rung

**Trigger:** Repair, destroy, force-destroy, restore, or swap is slow or repeatedly fails.

**Inspect:** Official lifecycle material does not define application escalation; inspect per-rung deadlines, sequencing, and exhausted-recovery behavior.

**Finding:** Destructive rungs overlap, an unbounded operation blocks escalation, or recovery remains indefinitely attached to a poisoned generation.

**Not a finding when:** Each rung settles or reaches its deadline before the next starts, and exhaustion advances durable authority to a fresh generation.

**Verify only if needed:** Hold each destructive rung unresolved and confirm that later rungs neither overlap nor reuse the exhausted generation.

### Unsafe live configuration restart

**Trigger:** Model, environment, identity, or tool configuration changes while sessions are active.

**Inspect:** Official process APIs do not decide application ownership policy; inspect whether the update restarts the primary service and whether active-session configuration remains coherent.

**Finding:** An in-place update interrupts active work without proving that interruption and configuration replacement are safe.

**Not a finding when:** The change is deferred, explicitly reprovisions, or uses a narrowly supported update that preserves active ownership and tool configuration.

**Verify only if needed:** Apply the change during each supported session ownership mode.

### Monotonic activity leases

**Trigger:** Activity touches are delayed, coalesced, or reordered.

**Inspect:** Official lifecycle documentation does not define application lease ordering; inspect how the next expiry is committed.

**Finding:** A delayed earlier timestamp shortens a later lease and permits premature idle handling.

**Not a finding when:** Expiry updates are monotonic, such as a maximum operation against durable state.

**Verify only if needed:** Commit touches out of order and confirm expiry never moves backward.

### Queue bookkeeping is not container activity

**Trigger:** Work is accepted into an application queue before dispatch to the container.

**Inspect:** Official container lifecycle controls do not define queue semantics; inspect whether enqueueing touches or wakes the runtime.

**Finding:** Queue bookkeeping extends the container lease before any container execution begins.

**Not a finding when:** Only actual dispatch or execution counts as runtime activity.

**Verify only if needed:** Queue work while dispatch is blocked and observe the lease.

### Idle handling does not self-wake indefinitely

**Trigger:** The runtime becomes quiescent.

**Inspect:** Official lifecycle facilities permit alarms but do not decide which application work is necessary; inspect recurring work scheduled solely by idle handling.

**Finding:** Idle processing creates an unbounded cycle that repeatedly wakes an otherwise unused runtime.

**Not a finding when:** Further work requires external demand or a necessary bounded lifecycle deadline.

**Verify only if needed:** Leave the runtime idle beyond all intended deadlines and observe wake activity.

### Non-throwing SDK failures fail closed

**Trigger:** A process, session, filesystem, approval, port, or backup query can return a failure result without throwing.

**Inspect:** Official APIs document result forms individually but not the application reconciliation rule; inspect discriminants before conversion to collections, optional values, or not-found.

**Finding:** Operational failure becomes `[]`, `{}`, `undefined`, or absence and causes live durable metadata to be erased.

**Not a finding when:** Only a successful empty result reconciles to empty state; all failure forms preserve authority and enter error handling.

**Verify only if needed:** Compare successful empty, non-throwing failure, and thrown transport outcomes.

### Narrowly scoped startup RPC reentry

**Trigger:** Startup callback code invokes an SDK operation during the same connection upgrade that is waiting for the callback.

**Inspect:** Official material acknowledges startup callbacks and transport behavior but does not specify the application compatibility boundary; inspect recursion detection, isolation, deadline, and concurrent unrelated upgrades.

**Finding:** Recursive use deadlocks startup, or a broad fallback bypasses normal connection ownership for unrelated operations.

**Not a finding when:** Only recursive use of the same in-progress upgrade receives an isolated fallback, unsupported operations fail explicitly, and unrelated upgrades remain normal.

**Verify only if needed:** Exercise recursive and concurrent non-recursive upgrades against the selected deployed dependency.

### Durable session projection and ownership-aware recovery

**Trigger:** Session state is represented across busy, tracked, grace-deferred, or uncataloged collections and the primary service restarts.

**Inspect:** Official session APIs expose session operations but not a durable application projection; inspect the canonical union used for keep-alive and recovery and the persisted ownership mode.

**Finding:** Recovery reads one legacy field, loses active IDs, or automatically restarts direct or user-owned processes.

**Not a finding when:** All durable active representations contribute to one projection and only explicitly restartable ownership modes are reclaimed.

**Verify only if needed:** Interrupt each ownership mode while its session appears in each supported representation.

### Ghost sessions reconcile before pruning

**Trigger:** The restarted service reports an empty or incomplete remote session list.

**Inspect:** Official lifecycle guidance says old resources may disappear but does not define callback settlement; inspect discovery, terminal-event emission, and pruning order.

**Finding:** Durable active IDs are deleted before the application emits the required completion or failure outcome.

**Not a finding when:** Candidate ghost sessions remain authoritative until reconciliation emits exactly one terminal outcome and clears ownership.

**Verify only if needed:** Restart with durable active IDs and an empty remote list.

### Dispatch-window result fencing

**Trigger:** History or completion output from an earlier dispatch races current session work.

**Inspect:** Official session APIs do not associate application history with a dispatch generation; inspect the authority token or history boundary used for settlement.

**Finding:** An old result can complete or fail a newer dispatch.

**Not a finding when:** Only records belonging to the current dispatch window are authoritative.

**Verify only if needed:** Delay an old completion until after a new dispatch starts.

### Busy-session compaction does not wait behind its owner

**Trigger:** Compaction targets a session that is actively executing.

**Inspect:** Official session primitives do not define application queue ordering; inspect lock acquisition and owner-queue dependencies.

**Finding:** Compaction waits behind the active owner and can block indefinitely or deadlock.

**Not a finding when:** Busy compaction fails immediately with a conflict or is deferred without joining the owner queue.

**Verify only if needed:** Hold the owner active and request compaction.

### Cancellation clears local ownership before remote cleanup

**Trigger:** A caller cancels while remote execution continues, the container is missing, or replacement is in progress.

**Inspect:** Official error guidance already establishes that local abort does not kill remote work; inspect only local busy/request/token cleanup, ownership checks, and detached best-effort termination.

**Finding:** Local settlement waits for remote completion, failed remote cleanup preserves stale busy state, or cleanup can terminate work now owned by another caller.

**Not a finding when:** The caller settles promptly, local ownership clears first, and remote cleanup is detached, generation-aware, and ownership-scoped.

**Verify only if needed:** Cancel during replacement and while ownership transfers to another caller.

### Post-tool transport failure reaches one terminal state

**Trigger:** A tool succeeds but continuation or result delivery fails over the network.

**Inspect:** Official process semantics do not define application task settlement; inspect terminal-event and active-state cleanup on post-tool failures.

**Finding:** The session remains active, reports success without delivery, or emits multiple terminal outcomes.

**Not a finding when:** The path emits exactly one terminal error and clears active-session state.

**Verify only if needed:** Break transport immediately after successful tool completion.

### Active writer inspection barrier

**Trigger:** One process mutates a working area while another inspects or analyzes it.

**Inspect:** Official filesystem APIs do not provide application ownership barriers; inspect coordination around multi-step writes and post-execution analysis.

**Finding:** Inspection can observe a partially updated tree and publish conclusions from incoherent state.

**Not a finding when:** Inspection waits for the owning process to complete or fail.

**Verify only if needed:** Pause the writer between dependent filesystem mutations and start inspection.

### Storage, preview, terminal, and egress use separate review surfaces

Keep container lifecycle findings here only when they concern startup, replacement, process ownership, capacity, runtime identity, or compatibility contracts.

- restore promotion, WAL handling, backup history, archive ownership, and writer-risk timeout details belong in [storage](storage.md);
- preview activation, terminal upgrades, and client-visible reconnect behavior belong in [realtime and client state](realtime-client.md);
- credential stripping, redirect revalidation, and egress mediation belong in [security and integrations](security-integrations.md);
- response-adjacent telemetry or audit work belongs in [observability](observability.md).

### Capacity failures preserve distinct recovery policy

**Trigger:** The runtime encounters disk exhaustion, memory pressure, account capacity, or image-capacity mismatch.

**Inspect:** Official limits publish capacity boundaries; inspect only application classification, observability, degradation, and destructive-recovery budget use.

**Finding:** Capacity faults are treated as generic transient transport failures or consume an unrelated recovery budget without bounded escalation.

**Not a finding when:** Capacity classes remain distinct and lead to bounded, appropriate degradation or fresh-capacity recovery.

**Verify only if needed:** Inject supported ENOSPC, memory, and allocation failures at non-production boundaries.

### Lifecycle identity includes the resolved image

**Trigger:** Readiness, preparation, or backup validity depends on which image actually produced the state.

**Inspect:** Official guidance covers package/image compatibility but not durable runtime attestation; inspect whether the resolved image identity is tied to the lifecycle generation and receipts.

**Finding:** A compatibility warning is non-blocking while readiness or backup history claims an image-dependent postcondition, or receipts remain valid across an image change.

**Not a finding when:** Image identity is established before publication and participates in generation, preparation, and backup validation where compatibility is safety-critical.

**Verify only if needed:** Roll between incompatible images while retaining durable receipts and candidate backups.

### Disabled runtime cutovers preserve the existing path

**Trigger:** A new container or sandbox implementation is introduced behind a feature flag.

**Inspect:** Official rollout guidance covers non-transactional deployment and migration constraints; inspect only shared parsing, environment unions, and behavior when the new path remains disabled.

**Finding:** Merely deploying the disabled implementation changes legacy semantics or removes a supported environment.

**Not a finding when:** The flag controls only runtime selection and the disabled branch remains behaviorally unchanged.

**Verify only if needed:** Run focused pre-cutover behavior tests with the new implementation deployed but disabled.

### Compatibility patch removal requires contract parity

**Trigger:** A dependency upgrade or patch removal is proposed for behavior relied on by lifecycle, restore, preview, egress, or cancellation code.

**Inspect:** Official changelogs and migration guidance do not prove equivalence to repository-specific compatibility contracts; inspect only the exact relied-upon behavior and focused tests.

**Finding:** A patch is removed because the dependency is newer without proving parity for the affected contract.

**Not a finding when:** The repository no longer relies on the behavior or the candidate dependency passes the same focused contract.

**Verify only if needed:** Run only the affected reentry, restore, preview, egress, WebSocket, or cancellation regression tests.

### Timed-out attach or mount work overlaps its retry

**Trigger:** Attach, mount, restore, or other container mutation has an outer caller deadline but the underlying SDK operation cannot be cancelled or proven stopped.

**Inspect:** Work ownership after timeout, replacement or invalidation policy, retry scheduling, and whether old completion can still mutate state.

**Finding:** The caller times out and starts a retry while the original writer remains active against the same runtime or destination.

**Not a finding when:** Timeout cancels and joins the underlying work, or the old runtime is fenced and invalidated before any retry starts.

**Verify only if needed:** Hold the first operation beyond its caller deadline, start the retry, then release the first and assert the two writers never overlap or publish into the same generation.

## Runtime-only questions

Source review should first establish that the premise matters. Run an experiment only when suitable tools are available and the user authorizes the target environment, traffic, and failure injection.

- **Does startup RPC reentry deadlock in the deployed dependency?** Exercise recursive same-upgrade use with a deadline and a concurrent unrelated upgrade.
- **Does a legitimate booting process survive supervision while a truly hung readiness probe is replaced?** Control process-start and probe completion independently.
- **Does the resolved image identity participate in generation, preparation, and backup validity where compatibility is safety-critical?** Roll between intentionally incompatible disposable images while retaining old receipts.
- **Does a candidate dependency satisfy a relied-upon compatibility contract?** When an upgrade or patch removal is proposed, run only the focused contract that source and official documentation cannot establish.
