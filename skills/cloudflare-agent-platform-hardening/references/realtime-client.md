# WebSockets, streams, terminals, previews, and client state

## Official baseline

- <https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/#stream-recovery> ; Covers client reconnect recovery, Durable Object eviction recovery, and their distinct scopes.
- <https://developers.cloudflare.com/agents/communication-channels/chat/autonomous-responses/#cancellation> ; Covers the in-memory nature of cancellation signals, their inability to cross Durable Object RPC boundaries, and durable cancellation intent.
- <https://developers.cloudflare.com/durable-objects/best-practices/websockets/> ; Covers hibernatable WebSockets, constructor re-entry, serialized attachments, and attachment lifetime and size limits.
- <https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/> ; Covers hibernation, shutdown, deployment termination of WebSockets, and the need to persist state incrementally.
- <https://developers.cloudflare.com/durable-objects/platform/known-issues/#global-uniqueness> ; Covers the possibility that an old event continues without realizing its Durable Object activation was replaced.
- <https://developers.cloudflare.com/sandbox/1-0-preview/lifecycle/> ; Covers the distinction between stable sandbox identity and replaceable container resources.
- <https://developers.cloudflare.com/sandbox/1-0-preview/errors/> ; Covers stale handles and the fact that a local timeout or abort ends observation rather than necessarily stopping remote work.
- <https://developers.cloudflare.com/sandbox/concepts/preview-urls/> ; Covers custom preview tokens and the baseline preview URL model.
- <https://developers.cloudflare.com/sandbox/concepts/security/#authentication> ; Covers the requirement for application authentication because sandbox identifiers are not secure capabilities.
- <https://developers.cloudflare.com/sandbox/guides/browser-terminals/#handle-websocket-upgrades-in-the-worker> ; Covers the documented direct WebSocket response path for browser terminals.
- <https://developers.cloudflare.com/workers/runtime-apis/rpc/#readablestream-writeablestream-request-and-response> ; Covers ordinary `Request`, `Response`, and stream transport over RPC, but does not explicitly guarantee WebSocket-upgrade responses.

## Gaps to inspect

### Stream events lack execution identity

- **Trigger:** A message is retried, restarted, or replaced while events from its previous execution remain in flight.
- **Inspect:** Identity carried by start, delta, tool, catch-up, finish, error, and stop events, plus reducer acceptance checks.
- **Finding:** Official recovery support does not define application event identity. Events keyed only by message identity, or by a reused execution identifier, can let a late event overwrite the replacement execution; acceptance must be fenced by the active message-and-execution pair.
- **Not a finding when:** Message identity is unique for every execution and cannot survive retry or restart.
- **Verify only if needed:** Interleave two executions of one logical message and release the older execution's terminal events last.

### A delayed stop targets a newer execution

- **Trigger:** A stop request is delayed until its original execution has ended and another has started.
- **Inspect:** Stop payload identity, server abort lookup, stop outcomes, and client handling of stale-stop responses.
- **Finding:** Official cancellation guidance covers durability and boundary limitations, not target selection. A browser stop that means "stop whatever is active" can cancel the wrong execution; it must identify the intended execution and stale requests must settle without affecting the current one.
- **Not a finding when:** The operation is explicitly server-owned and defined to stop the current execution regardless of the browser's earlier view.
- **Verify only if needed:** Delay the first execution's stop until the second begins and confirm the second remains active.

### Cancellation does not fence later phases

- **Trigger:** Cancellation races provider setup, tool execution, continuation, publication, or final persistence.
- **Inspect:** Phase transitions and ownership checks after awaited operations and immediately before new side effects.
- **Finding:** Official guidance explains persistent cancellation intent but does not define application phase fencing. Recording cancellation is insufficient if a resumed callback can still begin a tool, continuation, or publication.
- **Not a finding when:** Every continuation and side-effect boundary independently proves that the same execution remains active and uncancelled.
- **Verify only if needed:** Pause immediately before each side-effect boundary, cancel, then release the continuation.

### Transport completion removes content before durable history arrives

- **Trigger:** Streaming finishes before the authoritative assistant message reaches the browser.
- **Inspect:** Terminal-event handling, transient-message removal, durable-message matching, and reconnect behavior.
- **Finding:** Official stream recovery does not define the handoff from transient content to durable history. Clearing the transient answer at transport completion creates disappearance or duplication windows; it must remain until matching durable content or an explicit interrupted state replaces it.
- **Not a finding when:** The terminal event atomically carries and commits the authoritative message.
- **Verify only if needed:** Delay durable publication after stream completion and inspect every intermediate client state.

### Reconnect retains stale browser authority

- **Trigger:** Durable history, authorization, consent, queue state, or active execution changes while the browser is disconnected.
- **Inspect:** Socket-open resets, snapshot replacement, synchronization boundaries, event buffers, and any WebSocket attachment treated as authority.
- **Finding:** Official reconnect and attachment documentation does not define application snapshot authority. Appending a new snapshot to stale browser memory, or treating an attachment as durable session truth after socket loss, preserves state the server has removed.
- **Not a finding when:** Client state is durably versioned and reconciled through an authoritative conflict protocol rather than append semantics.
- **Verify only if needed:** Reconnect with stale local rows while delaying multipart snapshot completion.

### Partial history is mistaken for a live execution

- **Trigger:** Durable history contains a partial assistant message but no active execution owns it.
- **Inspect:** Reconnect lookup of active execution identity and handling of partial durable records.
- **Finding:** Official stream recovery does not make a partial message proof of current ownership. Waiting for deltas based only on partial history can leave the client indefinitely pending; active ownership must be established separately.
- **Not a finding when:** Durable state records a current owner and the server can produce matching catch-up data.
- **Verify only if needed:** Reconnect to a partial message with no active execution and confirm it becomes interrupted rather than permanently live.

### Reconnect catch-up has no fixed budget

- **Trigger:** A long-running execution accumulates substantial deltas or tool results while the browser is disconnected.
- **Inspect:** Accumulator retention, reconnect serialization limits, response limits, and durable-history fallback.
- **Finding:** Official recovery support does not prescribe an application catch-up bound. Serializing an unbounded in-memory accumulator can exceed transport or memory limits; oversized recovery must switch to bounded pages or durable reconstruction.
- **Not a finding when:** Catch-up is a durable paginated log with explicit page and flow-control limits.
- **Verify only if needed:** Exercise values immediately below, at, and above each configured limit.

### Authorization denial enters the reconnect loop

- **Trigger:** WebSocket setup rejects missing, invalid, or wrong-owner identity.
- **Inspect:** Connection error classification, credential refresh behavior, and reconnect termination.
- **Finding:** Official reconnect support does not decide which application errors are retryable. Treating access denial as a transport failure creates an indefinite loop against a surface the caller cannot access.
- **Not a finding when:** The denial is explicitly refreshable and the client performs a bounded credential refresh before stopping.
- **Verify only if needed:** Return a permanent ownership denial and confirm no transport retry begins.

### Concurrent collection writers derive from stale state

- **Trigger:** Pagination, local actions, socket events, and finalization complete before a framework commit becomes visible.
- **Inspect:** Every writer to the shared collection and the source each writer treats as current.
- **Finding:** The official client baseline does not define application reducer concurrency. Independent writers that derive from delayed UI state can silently discard each other's updates; all writers need one synchronously current owner or a serialized reducer.
- **Not a finding when:** A single serialized reducer computes every update from its own current state.
- **Verify only if needed:** Resolve multiple writers in the same scheduling window and permute their order.

### An older read publishes after route or session identity changes

- **Trigger:** Route, file, workspace, model, or session identity changes while an earlier request remains pending.
- **Inspect:** Requested identity capture, generation allocation, and commit checks for data, errors, and loading state.
- **Finding:** The official baseline does not fence application reads. Unconditional completion lets an old request replace the current surface or regress its loading state.
- **Not a finding when:** Results are written only to an immutable cache key for their original identity and cannot affect the current view.
- **Verify only if needed:** Resolve the newer request first and the older request last.

### An invalidated promise reclaims cache ownership

- **Trigger:** Request A remains in flight while invalidation assigns ownership to request B.
- **Inspect:** Cache generation, promise identity, publication checks, and `finally` cleanup.
- **Finding:** The official baseline does not define in-flight cache ownership. A stale promise that can publish or clear the current slot may overwrite B or make duplicate work appear available.
- **Not a finding when:** The cache provides equivalent atomic generation and exact-owner cleanup semantics.
- **Verify only if needed:** Invalidate A, complete B, then settle A successfully and exceptionally.

### Lower-revision snapshots replace newer state

- **Trigger:** Delayed snapshots arrive around optimistic changes or newer authoritative snapshots.
- **Inspect:** Authoritative revision fields, reducer ordering, and optimistic-state confirmation or rejection.
- **Finding:** Official state synchronization does not define the application revision relation. Accepting a lower revision, or confusing invalidation counters with content revisions, can resurrect deleted or superseded state.
- **Not a finding when:** A stronger serialized protocol prevents reordering and provides explicit conflict authority.
- **Verify only if needed:** Deliver authoritative revisions out of order around an optimistic deletion.

### Readiness publishes before semantic reconciliation

- **Trigger:** A container becomes reachable before required services, ports, state restoration, or lifecycle streams are reconciled.
- **Inspect:** The exact condition that publishes readiness and the ordered preparation, service, port, and supervision phases.
- **Finding:** Official lifecycle APIs cover container and port readiness, not application semantics. Reachability alone is insufficient when callers require restored state, healthy dependencies, or an established lifecycle stream.
- **Not a finding when:** Those later phases are optional and no caller interprets their absence as incomplete readiness.
- **Verify only if needed:** Block each required phase independently and confirm readiness remains false.

### An older lifecycle continuation commits after replacement

- **Trigger:** Cold start, wake, recovery, or reprovision awaits external work while another activation or container generation replaces it.
- **Inspect:** Durable generation or claim ownership after each wait and immediately before external effects, readiness, URL publication, and error commits.
- **Finding:** Official lifecycle and global-uniqueness documentation describe replacement but do not prescribe effect fencing. An old continuation without a durable claim, generation check, and idempotent effect identity can mutate external systems or publish stale state after replacement.
- **Not a finding when:** A serialized durable transaction prevents overlap and every external effect has equivalent ownership and idempotency protection.
- **Verify only if needed:** Complete a replacement generation, then release the blocked predecessor.

### Recovery completion has multiple owners

- **Trigger:** Reprovision succeeds after lifecycle-stream loss or queued-work interruption.
- **Inspect:** Which layer restarts supervision, resumes queued work, and settles the recovery transition.
- **Finding:** Official lifecycle APIs do not assign application recovery ownership. Nested helpers that all claim completion can skip required work or resume it more than once.
- **Not a finding when:** Recovery actions are idempotent and coordinated by one singleflight owner.
- **Verify only if needed:** Complete one recovery through every nested callback and count restarts and resumptions.


### Transient transport faults consume destructive recovery budget

- **Trigger:** A lifecycle stream, tunnel, or supported WebSocket upgrade fails temporarily.
- **Inspect:** Error normalization, retry classification, destructive thresholds, and whether container identity changes.
- **Finding:** Official error taxonomies do not define the application's destructive budget. Counting a supported transient transport fault like corruption or permanent restore failure can cause premature replacement and loss of container-local work.
- **Not a finding when:** The deployed runtime contract classifies that exact fault as unrecoverable.
- **Verify only if needed:** Use captured runtime error shapes rather than matching prose or arbitrary numeric substrings.

### Startup logic recursively depends on its own transport

- **Trigger:** A startup callback calls an SDK operation that uses the same not-yet-established command or upgrade path.
- **Inspect:** Startup callbacks, transport initialization order, recursive SDK calls, fallback scope, and deadlines.
- **Finding:** Official startup hooks do not specify application re-entry behavior. Recursive dependence on the transport being initialized can deadlock startup; any alternate path must be narrowly limited to the recursive call and bounded.
- **Not a finding when:** Startup operations use an independent transport or the selected SDK path explicitly guarantees re-entry.
- **Verify only if needed:** Block the primary startup transport and confirm recursive startup work either uses the intended bounded path or fails promptly.

### WebSocket upgrade correctness relies on undocumented typed-RPC behavior

- **Trigger:** A terminal upgrade response is returned through typed RPC rather than the documented direct request/response path.
- **Inspect:** The exact boundary carrying the `101` response and its WebSocket endpoint.
- **Finding:** RPC documentation covers ordinary `Request` and `Response` values but does not explicitly guarantee a WebSocket-upgrade response. Reliance on that behavior without a runtime contract test is a validation gap, not proof that RPC necessarily fails.
- **Not a finding when:** The route returns the documented direct upgrade response or an authorized deployed smoke test establishes the selected boundary's behavior.
- **Verify only if needed:** Use the runtime-only upgrade experiment below.

### Terminal upgrade has no caller-local deadline

- **Trigger:** The target Durable Object or container may never settle the upgrade.
- **Inspect:** Deadline ownership and settlement of the outer request.
- **Finding:** Official local-abort semantics explain what cancellation affects but do not require a terminal-upgrade deadline. An unbounded outer wait can retain request and UI ownership indefinitely.
- **Not a finding when:** A stricter outer deadline reliably returns a controlled terminal error.
- **Verify only if needed:** Replace the target with a never-settling operation and confirm bounded settlement.

### Caller cancellation corrupts shared remote ownership

- **Trigger:** Multiple callers share remote setup, but one caller times out or disconnects.
- **Inspect:** Local promise races, shared-operation ownership, remote cancellation, and per-caller cleanup.
- **Finding:** Official guidance covers the non-transferable and local nature of cancellation but not shared ownership. One caller must be able to settle locally without cancelling work still owned by another caller or leaving itself busy.
- **Not a finding when:** Every remote operation has one caller, or the boundary supplies correct reference-counted cancellation semantics.
- **Verify only if needed:** Cancel one of two callers sharing setup and confirm the other completes normally.

### Browser state selects the terminal container

- **Trigger:** The browser submits a stale or forged container identifier during replacement.
- **Inspect:** Route parameters, server lookup of the current generation, and the final assertion before upgrade.
- **Finding:** Official lifecycle documentation says containers are replaceable but does not define terminal routing authority. Client-provided identity must not select a stale or foreign container; the server must resolve current ownership immediately before upgrade.
- **Not a finding when:** The submitted value is an authenticated, expiring capability bound to owner and current generation.
- **Verify only if needed:** Submit stale and forged values while replacement occurs.

### Terminal requests forward privileged browser credentials

- **Trigger:** An authenticated upgrade contains authorization, Access identity, control-plane tokens, or protected cookies.
- **Inspect:** Request reconstruction after authorization and before the container boundary.
- **Finding:** Official terminal guides cover connection shape, not credential delegation. Forwarding control-plane credentials into an untrusted terminal target exposes authority unrelated to terminal operation.
- **Not a finding when:** A credential is intentionally delegated with narrow scope and the target is part of the trusted control plane.
- **Verify only if needed:** Use the authorized sentinel-header experiment below.

### Local command ownership depends on remote abort success

- **Trigger:** A command is stopped but best-effort remote abort or session deletion fails or hangs.
- **Inspect:** Ordering of local task, token, session, and busy-state cleanup relative to remote cleanup.
- **Finding:** Official error guidance says local abort may end only the wait, but it does not define UI ownership cleanup. Keeping local ownership until remote cleanup succeeds can leave the client permanently busy and allow stale completion to publish.
- **Not a finding when:** Remote abort is transactional and guaranteed to settle within the caller's deadline.
- **Verify only if needed:** Force remote cleanup to fail and confirm local ownership remains settled and rejects stale completion.

### Preview intent is conflated with current activation

- **Trigger:** A container is replaced while a port remains intended for exposure.
- **Inspect:** Durable port intent, current-generation activation, URL readiness, watches, and proxy eligibility.
- **Finding:** Official custom tokens cover stable naming, while lifecycle docs cover replacement; they do not define application intent versus activation. Stable intent may survive, but old-generation readiness and routing authority must not.
- **Not a finding when:** Replacement intentionally revokes exposure and requires new user action.
- **Verify only if needed:** Replace the container while a preview is open and confirm the old target becomes ineligible until reactivation completes.

### Port watches are keyed by unstable object identity

- **Trigger:** An intent object is cloned, reloaded, or replaced while a readiness watch is pending.
- **Inspect:** Watch keys, singleflight ownership, generation capture, and intent revalidation before publication.
- **Finding:** Official preview APIs do not define application watch ownership. Object-reference keys or unconditional completion allow an old watch to publish a URL after unexpose or replacement.
- **Not a finding when:** Intent objects have canonical lifetime identity and cannot overlap replacement or removal.
- **Verify only if needed:** Replace or remove the intent before releasing its old watch.

### Transient inspection failure erases a valid preview URL

- **Trigger:** A published preview URL exists and one non-authoritative port or readiness query fails.
- **Inspect:** Distinction among transient error, authoritative absence, replacement, and explicit unexpose.
- **Finding:** Official preview documentation does not prescribe UI treatment of inspection uncertainty. Converting every failure to an empty result causes avoidable URL loss and churn; only authoritative invalidation should clear current ownership immediately.
- **Not a finding when:** The failed operation proves that the exposure no longer exists.
- **Verify only if needed:** Fail one inspection between two successful checks and observe URL continuity.

### Stale-preview repair is replay-unsafe or unbounded

- **Trigger:** An authenticated preview request receives the platform's stable stale-preview classification while current port intent remains valid.
- **Inspect:** Method filtering, structured error classification, per-port singleflight, retry count, and recursion.
- **Finding:** Official preview behavior identifies stale activation but does not define application repair. Retrying unsafe methods, matching prose, starting one repair per request, or recursing can duplicate mutations or create repair storms; repair should be limited to authenticated replay-safe requests, serialized per current intent, with one retry.
- **Not a finding when:** The protocol has idempotency keys and a separately defined safe-replay contract.
- **Verify only if needed:** Release concurrent stale requests against a target that remains stale and count repairs and retries.


### Preview authorization relies on hostname possession or ambient login

- **Trigger:** A caller knows a plausible preview hostname but lacks scoped identity or owns a different workspace.
- **Inspect:** Authentication source, exact owner comparison, preview-session scope, and internal-browser exceptions.
- **Finding:** Official security guidance requires application authentication but does not define tenant ownership. Hostname possession or a general login alone must not authorize another owner's preview.
- **Not a finding when:** The hostname is an expiring, revocable, tenant-bound capability with sufficient entropy.
- **Verify only if needed:** Exercise missing, invalid, wrong-owner, and valid scoped identities against the same host.

### Preview proxy leaks privileged request or response metadata

- **Trigger:** Preview targets are less trusted than the control plane.
- **Inspect:** Request sanitization after authorization, response reconstruction, cookie filtering, proxy headers, and WebSocket upgrades.
- **Finding:** Official preview proxy behavior does not supply an application trust boundary. Browser authorization, Access headers, protected cookies, control-plane tokens, or parent-domain response cookies must not cross into or out of an untrusted target.
- **Not a finding when:** The target is explicitly trusted and every delegated field is documented and narrowly scoped.
- **Verify only if needed:** Use the authorized sentinel-header and sentinel-cookie experiment below.

### Same-site previews can issue control-plane mutations

- **Trigger:** Preview origins are same-site with the control plane and the browser carries a SameSite session cookie.
- **Inspect:** Origin-bound CSRF controls and whether they run before session or Durable Object access.
- **Finding:** Official sandbox authentication guidance does not define control-plane CSRF policy. SameSite cookies alone do not distinguish an untrusted preview origin; state-changing requests need an origin-bound control appropriate to the application.
- **Not a finding when:** Preview and control-plane origins are not same-site or an equivalent anti-CSRF mechanism is enforced before protected state access.
- **Verify only if needed:** Use the authorized Fetch Metadata and Origin experiment below.

### Delayed preview activity shortens the lease

- **Trigger:** Activity touches are coalesced, delayed, or delivered out of order.
- **Inspect:** Expiry update semantics and any ordering token.
- **Finding:** Official preview documentation does not define application leases. Assigning a delayed requested expiry can shorten a lease already extended by newer activity; unordered touches need monotonic expiry.
- **Not a finding when:** Touches carry a strictly ordered authoritative sequence and stale updates are rejected.
- **Verify only if needed:** Apply requested expiries out of order and confirm stored expiry never decreases.

### Standalone previews inherit hosted-preview trust assumptions

- **Trigger:** Local HTML or document content is rendered without passing through the authenticated hosted-preview proxy.
- **Inspect:** The standalone renderer's sandbox and content policy for network access, forms, frames, objects, and navigation.
- **Finding:** The official hosted-preview baseline does not cover standalone active content. A generic sanitizer does not establish the same network and navigation boundary as the authenticated proxy.
- **Not a finding when:** Content is converted to a non-active representation before browser rendering.
- **Verify only if needed:** Exercise network, form, framing, object, and navigation attempts in an isolated test document.

### Tool preview data lacks structured redaction

- **Trigger:** Tool output containing credentials, bearer values, or sensitive URLs reaches a preview renderer.
- **Inspect:** Canonicalization and redaction before dispatch to every preview variant.
- **Finding:** The official preview baseline does not define tool-data handling. Ad hoc field hiding can leak secrets through text, attributes, links, or alternate renderers; redaction must occur on a structured preview representation before rendering.
- **Not a finding when:** The tool contract enforces server-side that preview payloads cannot contain secrets.
- **Verify only if needed:** Pass representative sensitive values through each renderer and inspect all output contexts.

### Service-worker caches mix deployment generations

- **Trigger:** A service worker caches navigation shells or manifests while a deployment changes referenced chunks.
- **Inspect:** Whether each served shell can resolve every asset it references for the supported client lifetime.
- **Finding:** The official realtime and lifecycle baseline does not define browser release consistency. An old shell paired with removed chunks, or eager deletion of assets still used by old tabs, breaks lazy loading after deployment.
- **Not a finding when:** Every referenced content-hashed asset is retained for the supported client lifetime or the worker atomically serves a complete release generation.
- **Verify only if needed:** Use the authorized two-deployment experiment below.

### Stale dynamic-import recovery reloads indefinitely

- **Trigger:** An open client requests a chunk no longer available after deployment.
- **Inspect:** Recognized stale-asset signatures, reload ownership, path scope, expiry, and manual recovery.
- **Finding:** The official baseline does not define application import recovery. Reloading on arbitrary import errors can loop and mask real defects; recognized stale-asset recovery must be bounded per path and expose a terminal manual action.
- **Not a finding when:** Old chunks are retained so an issued import path cannot become stale.
- **Verify only if needed:** Return the same recognized stale-asset failure twice and confirm only the first can trigger automatic recovery.

### Rejected lazy-module promises survive error-boundary reset

**Trigger:** A lazy import rejects with a recognized stale-asset failure after deployment.

**Inspect:** Lazy-loader lifetime, rejected-promise caching, error-boundary reset behavior, recovery ownership, reload limits, and coverage across routes and non-route surfaces.

**Finding:** Resetting rendered error state does not recover when the lazy loader retains the rejected promise. Subsequent renders can immediately reproduce the same failure without issuing a new import. Recovery must invalidate only the owned rejected load and permit at most one automatic reload for a recognized stale-asset signature. A manual reload offered by one connected surface does not cover other lazy routes or disconnected surfaces.

**Not a finding when:** Rejected imports can be retried through exact-owner invalidation, recognized stale-asset failures receive bounded one-shot recovery across every lazy surface, and repeated failure exposes a terminal manual action.

**Verify only if needed:** Reject a lazy import with a recognized stale-asset signature, reset the error boundary, and confirm a fresh load or one automatic reload occurs. Repeat the rejection and confirm no reload loop begins.

### Non-browser clients lose resumable work on disconnect

**Trigger:** A CLI, daemon, device, or automation client owns a long-running turn or stream across connection loss.

**Inspect:** Reconnect backoff, durable stream or turn identity, resume cursor, acknowledgement protocol, local buffer deletion, and behavior when the server completed while the client was offline.

**Finding:** Disconnect marks in-flight work failed, drops resumable state before a new connection acknowledges it, or starts a duplicate turn instead of resuming the existing authority.

**Not a finding when:** The client is intentionally fire-and-forget, or durable server state plus an acknowledgement-bound cursor lets it resume without duplicate submission or lost output.

**Verify only if needed:** Disconnect before terminal acknowledgement, let the server continue, reconnect through a fresh client process, and confirm exactly one turn plus complete ordered output.

### Abort on the final chunk produces contradictory terminal outcomes

**Trigger:** Cancellation arrives in the same scheduling window as final text, usage, finish reason, or terminal persistence.

**Inspect:** Provider callback ordering, cancellation phase, final accumulator acceptance, terminal persistence, reconnect hydration, and whether adapters differ.

**Finding:** One observer records completion while another records cancellation, final content appears after abort, or reconnect resurrects a partial result that the live path discarded.

**Not a finding when:** One terminal owner resolves the race, persists exactly one outcome, rejects post-terminal deltas, and reconnect reproduces that same outcome.

**Verify only if needed:** Pause each provider adapter before final text and usage, issue abort in the same turn of the event loop, reconnect or restart, and assert one durable terminal result with no later delta.

### A terminal stale-resource status has no bounded authoritative refresh

**Trigger:** A client uses a durable name or URL whose backing runtime, port, session, or generation was replaced and the server returns a stable stale-resource status.

**Inspect:** Structured status handling, current authority lookup, method safety, singleflight ownership, retry count, and the terminal user state when refresh fails.

**Finding:** The client remains permanently broken, retries unboundedly, refreshes a stale target, or replays a mutating request without an idempotency contract.

**Not a finding when:** One authoritative refresh for the current resource is allowed only for replay-safe operations, followed by one retry and a visible terminal failure.

**Verify only if needed:** Return the stale status concurrently for safe and unsafe methods and count refreshes and retries.

## Runtime-only questions

Source inspection cannot decide these deployed-runtime premises. Run an experiment only when the necessary tooling exists, the user explicitly authorizes the target and traffic, and the test can avoid production customer data.

### Does the selected terminal boundary preserve a WebSocket upgrade?

- **Premise:** Public RPC documentation does not explicitly establish whether the selected boundary preserves a `101` response and WebSocket endpoint.
- **Experiment:** Open an isolated terminal through the deployed boundary and confirm upgrade status, bidirectional traffic, bounded failure, and absence of transport or clone errors.
- **Gate:** Require explicit authorization for a disposable or staging target and tools capable of inspecting WebSocket handshakes.

### What deployed error values represent transient lifecycle faults?

- **Premise:** Source cannot determine the exact thrown values and status shapes emitted by deployed lifecycle streams, tunnels, or upgrade paths.
- **Experiment:** Inject controlled non-production faults and capture normalized error shape, retry classification, recovery action, and whether destructive budget changes.
- **Gate:** Require fault-injection tooling and authorization to disrupt the isolated target.

### Do credentials or response cookies cross deployed proxy layers?

- **Premise:** Source reconstruction may not reveal transformations performed by Access, routing, or intermediary proxy layers.
- **Experiment:** Send non-secret sentinel headers and cookies through authorized HTTP and WebSocket preview and terminal paths, then inspect both sides of the trust boundary.
- **Gate:** Require explicit staging authorization and observability at both proxy endpoints; never use real credentials as sentinels.

### Do all deployed routing layers agree on preview hostname validity?

- **Premise:** Source cannot prove that edge routing, Access, Worker routing, and downstream proxy parsing apply the same hostname grammar.
- **Experiment:** Send an authorized malformed-host corpus and confirm rejected preview-shaped hosts never reach a generic container proxy.
- **Gate:** Require control of the staging DNS or request host and logs proving downstream invocation.

### Can deployment and cache retention mix browser asset generations?

- **Premise:** Source cannot establish actual CDN retention, service-worker activation timing, or asset deletion behavior across deployments.
- **Experiment:** Keep a controlled tab on one deployment, activate the next deployment, then request a previously unloaded dynamic import from the old tab.
- **Gate:** Require authorization for two non-production deployments and browser automation or equivalent controlled tooling.

### Does container replacement preserve naming but require preview reactivation?

- **Premise:** Source may show intended token handling but cannot prove the deployed interaction among replacement, routing, and readiness.
- **Experiment:** Expose a test port, replace the isolated container, and observe hostname, activation, readiness, old-target rejection, and repair behavior.
- **Gate:** Require authorization to replace a disposable container and inspect preview routing.

### Are Origin and Fetch Metadata signals preserved before control-plane access?

- **Premise:** Source cannot determine whether deployed Access and proxy layers preserve or rewrite browser-origin signals.
- **Experiment:** Send authorized state-changing staging requests with controlled `Origin` and `Sec-Fetch-Site` values and observe whether rejection occurs before protected state access.
- **Gate:** Require a non-production mutation endpoint, explicit authorization, and instrumentation proving whether protected state was touched.