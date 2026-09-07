# Provider boundaries, context, tools, memory, and skills

## Official baseline

- [Durable execution](https://developers.cloudflare.com/agents/runtime/execution/durable-execution/) provides retained fibers, checkpoints, recovery, deduplication, status inspection, and cancellation.
- [Think Actions](https://developers.cloudflare.com/agents/harnesses/think/actions/) records pending actions before execution and replays settled results by stable idempotency key.
- [Think recovery](https://developers.cloudflare.com/agents/harnesses/think/recovery/) repairs interrupted tool calls before the next provider request.
- [Chat agents](https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/) covers supported AI SDK providers, stream resumption, durable recovery, and cancellation propagation.
- [Think](https://developers.cloudflare.com/agents/harnesses/think/) supplies context compaction, while [Workers AI model documentation](https://developers.cloudflare.com/workers-ai/models/kimi-k2.6/) publishes model-specific context and completion limits.
- [MCP client APIs](https://developers.cloudflare.com/agents/model-context-protocol/apis/client-api/), [MCP tools](https://developers.cloudflare.com/agents/model-context-protocol/protocol/tools/), and [MCP authorization](https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/) cover persistent registrations, restored connections, current-catalog conversion, input validation, conditional tool exposure, OAuth, and token storage.
- [Workers observability](https://developers.cloudflare.com/workers/observability/), [AI Gateway logging](https://developers.cloudflare.com/ai-gateway/observability/logging/), and [AI Gateway retries](https://developers.cloudflare.com/ai-gateway/configuration/request-handling/#request-retries) cover telemetry collection, Gateway request records, retention limits, and transport retries.
- [Durable Object testing](https://developers.cloudflare.com/durable-objects/examples/testing-with-durable-objects/) covers eviction and alarm tests, while [Agents configuration](https://developers.cloudflare.com/agents/runtime/operations/configuration/#vite-configuration) defines the required production decorator transform.
- [Worker versions and deployments](https://developers.cloudflare.com/workers/versions-and-deployments/), [deployment management](https://developers.cloudflare.com/workers/versions-and-deployments/deployment-management/), [resource immutability](https://developers.cloudflare.com/workers/platform/infrastructure-as-code/#resource-immutability), and [Container deployment](https://developers.cloudflare.com/containers/deploy/) cover staged promotion, deployment entry points, immutable Worker versions, and non-transactional Worker/image rollout.

## Gaps to inspect

### Custom provider paths make wire objects authoritative

**Trigger:** The application bypasses official chat or AI SDK abstractions, persists provider responses, or replays one transcript through incompatible protocols.

**Inspect:** The durable transcript authority, provider seams, capability declarations, and the selection of protocol-specific transforms.

**Finding:** Official provider support does not define a portable adapter contract for arbitrary SDKs. Provider request bodies, reasoning blocks, cache options, or route-specific metadata become durable truth, or model-name checks select legal options and transforms; this can make replay provider-dependent or emit invalid requests.

**Not a finding when:** Official abstractions own conversion end to end, or one fixed provider protocol is used and provider payloads are never durable conversation state.

**Verify only if needed:** Build requests for the same semantic transcript without sending them and compare only declared protocol differences.

### Custom loops replay unresolved tool calls

**Trigger:** A bespoke model loop can persist or resume a turn interrupted between a tool call and its result.

**Inspect:** The transcript immediately before the next provider request and the recovery treatment of rejected, orphaned, or interrupted calls.

**Finding:** Think supplies interrupted-call repair, but custom loops do not inherit it. A retained call lacks exactly one settled matching result, causing provider rejection or silent tool re-execution.

**Not a finding when:** Think owns recovery, or persistence transactionally prevents unresolved calls from reaching replay.

**Verify only if needed:** Interrupt a local or disposable turn after persisting the call and inspect the repaired request before any tool is executed again.

### Destination tool-ID repair breaks call/result pairing

**Trigger:** Durable tool IDs can violate a destination provider's character or length constraints.

**Inspect:** Whether one deterministic mapping is derived across all calls and results before destination-specific serialization.

**Finding:** Official provider support exposes no portable cross-provider ID-normalization contract. Per-occurrence truncation, call-only rewriting, or unbounded collision suffixes produce mismatched results or destination rejection.

**Not a finding when:** Destination constraints are enforced before persistence or every supported destination accepts stored IDs unchanged.

**Verify only if needed:** Serialize two colliding over-limit IDs with paired results and confirm distinct bounded IDs with preserved pairing.

### Prompt admission consumes completion headroom

**Trigger:** Requests approach a model limit or include dynamic tool schemas, retrieved context, images, or tool output.

**Inspect:** Capacity resolution for the selected provider/model, built-request counting, reserved completion space, and bounds on dynamic content.

**Finding:** Official compaction and model limits do not establish deterministic request admission. The application treats the full context window as prompt capacity, uses a global heuristic, or lets dynamic tool material consume reserved output space; the result is provider overflow, repeated compaction, or a turn that cannot reach a safe terminal response.

**Not a finding when:** The complete built request is statically bounded below every supported model's usable prompt capacity, including completion reservation.

**Verify only if needed:** Use the authorized provider-capacity experiment below; do not infer a safe limit from one successful request.

### Current MCP authority is replaced by a stale application snapshot

**Trigger:** Tool authorization or the remote catalog can change between turns or model steps.

**Inspect:** Where the application caches or composes the callable tool set after `listTools()` or `getAITools()` returns the current catalog.

**Finding:** Cloudflare restores connections and refreshes converted catalogs, but it cannot choose application exposure policy. A removed or newly unauthorized tool remains advertised or executable because an older application snapshot is reused.

**Not a finding when:** Availability is immutable for the agent lifetime or every dispatch is fenced by the current authorized callable snapshot.

**Verify only if needed:** With an authorized disposable MCP server, remove a tool between model steps and confirm that no subsequent dispatch can select it.

### Remote MCP metadata and output are trusted as prompt material

**Trigger:** Third-party MCP servers supply tool descriptions, schemas, annotations, or results.

**Inspect:** Provenance retained for the selected catalog, approval of material catalog changes, and size or complexity limits applied before remote material enters a prompt.

**Finding:** Official MCP support validates server-side inputs and converts current schemas, but does not establish trust, provenance, catalog-diff approval, or hostile-output limits. Unreviewed metadata can redirect model behavior, while oversized schemas or results can exhaust context.

**Not a finding when:** The catalog is controlled and immutable, and all remote prompt material is independently bounded and treated as untrusted.

**Verify only if needed:** Exercise catalog replacement and oversized or adversarial output only against a disposable authorized server.

### OAuth storage is mistaken for an application tenant boundary

**Trigger:** MCP credentials may belong to different users, tenants, agents, or server-owned integrations.

**Inspect:** The ownership key used to resolve credentials, separation of user and service credentials, and evidence of rotation or revocation.

**Finding:** Official OAuth handling covers protocol security and persistent token storage, but not the application ownership model. Credentials can be resolved across tenants, service credentials can be exposed through a user flow, or revoked authority can remain usable without an auditable state transition.

**Not a finding when:** The deployment has one security principal or credential lookup is durably bound to the exact tenant, agent, server, and authorization scope.

**Verify only if needed:** Test with disposable principals only after authorization to create, rotate, and revoke their credentials.

### Durable settlement is mistaken for exactly-once external mutation

**Trigger:** A fiber, Action, webhook, or resumed turn invokes an irreversible third-party operation.

**Inspect:** The relationship among the durable operation identity, upstream idempotency key, pending or settled ledger state, timeout recovery, and external status lookup.

**Finding:** Fibers and Actions cover local acceptance, recovery, and replay, but cannot atomically commit an external effect. Ambiguous pending work is rerun without an upstream idempotency contract or reconciliation path, so a crash after the external commit can duplicate the effect.

**Not a finding when:** The external service proves idempotency using the durable operation identity, or a reliable status lookup resolves every ambiguous outcome before retry.

**Verify only if needed:** Use the authorized external-idempotency experiment below.

### Provider retries cross a completed tool-effect boundary

**Trigger:** Generation is retried after a timeout, disconnect, malformed response, or context recovery, and the prior attempt may already have produced a tool effect.

**Inspect:** The transcript and durable tool ledger used as the retry starting point.

**Finding:** Gateway and provider retry controls cover transport requests, not workflow semantics. Retrying from a pre-tool checkpoint after an effect completed can generate and execute the operation again.

**Not a finding when:** Retries occur before any tool dispatch, or completed and ambiguous effects are durably reconciled before another model request.

**Verify only if needed:** Inject the failure after tool completion in staging and confirm that retry starts from the settled result rather than the earlier model state.

### Cross-domain review ownership

Provider code often touches other review surfaces. Keep each finding with its owning reference:

- custom telemetry failure and correlation belong in [observability](observability.md);
- production promotion, dependency graphs, and transform parity belong in [deployment](deployment.md);
- fault-oracle quality and runtime-test selection belong in [review method](review-method.md).

Use this file only for provider requests and responses, context admission, compaction, tool execution, memory, skills, MCP metadata, and external-effect ambiguity.

### Provider error prose crosses user-facing boundaries

**Trigger:** Provider or gateway failures are surfaced through user responses, command-line output, or other public interfaces.

**Inspect:** Error classification, structured detail allowlists, redaction, message length limits, and fallback behavior for unknown provider responses.

**Finding:** Raw or lightly transformed provider response bodies reach users. Provider-controlled prose can disclose sensitive data, inject misleading diagnostics, or produce unbounded output even when model rendering is capped and conversation compaction remains non-destructive.

**Not a finding when:** User-facing errors use closed typed categories, permit only bounded redacted structured details, and replace unknown content with a generic message.

**Verify only if needed:** Return synthetic provider failures containing secrets, markup, control characters, and oversized bodies, then inspect every user-facing and command-line representation.

### Prompt sources are fully materialized before clipping

**Trigger:** Agent instructions, memory notes, skill documents, retrieved files, or similar prompt sources can be large.

**Inspect:** Byte limits at the initial read boundary, metadata checks before allocation, streaming behavior, and the point at which rendering limits are applied.

**Finding:** Entire sources are read into memory before later clipping or rendering caps. Final prompt bounds therefore do not limit read amplification, allocation, latency, or failures caused by oversized inputs.

**Not a finding when:** A hard byte ceiling applies during the initial read, and oversized sources cannot be fully materialized before rejection or bounded truncation.

**Verify only if needed:** Use disposable oversized sources and measure bytes read and peak allocation before prompt rendering.

### Turn admission lacks an exact built-request token check

**Trigger:** A turn approaches the selected model's context limit and may include dynamic messages, tool schemas, images, retrieved context, or tool results.

**Inspect:** Token counting after the complete provider-specific request is built, completion reservation, model-specific capacity resolution, and overflow-recovery limits.

**Finding:** Admission relies on catalog metadata or approximate context accounting rather than an exact check of the current serialized request. A forced-compaction recovery path may handle one rejection, but it does not prevent avoidable overflow or establish that the retried request is within capacity.

**Not a finding when:** The complete current request is checked with provider-compatible token accounting before dispatch, reserved completion capacity is included, and any overflow recovery is bounded and revalidated.

**Verify only if needed:** Compare local admission results with redacted provider token accounting near the configured boundary using low-cost, non-sensitive requests.

### Usage-only SSE frames violate compatible-client schemas

**Trigger:** An OpenAI-compatible streaming provider emits a non-error usage-only event without a `choices` field.

**Inspect:** Raw SSE frames before client parsing, live-stream normalization, error-frame handling, and whether usage repair applies only to cached or reconstructed data.

**Finding:** The usage-only frame is forwarded unchanged even though the compatible client schema requires `choices`. The stream can fail after otherwise successful generation, and repairing cached usage later does not repair the live frame.

**Not a finding when:** Non-error usage-only frames missing `choices` are structurally normalized to include an empty array, while error and otherwise malformed frames retain their original semantics.

**Verify only if needed:** Feed a synthetic stream containing normal deltas followed by a usage-only frame through the deployed parser and confirm successful completion with preserved usage data.

### Skill discovery is unbounded and nondeterministically ordered

**Trigger:** Skills are discovered from a directory, remote catalog, or other collection whose size and enumeration order can vary.

**Inspect:** Limits on discovered entries, bytes read, concurrent work, total discovery time, per-source read size, duplicate resolution, and final ordering.

**Finding:** Discovery processes every eligible source without count, byte, concurrency, or deadline bounds, reads each source fully, and returns results in enumeration or insertion order. Large catalogs can exhaust resources, while unstable ordering can change prompt composition, duplicate selection, or model behavior across runs.

**Not a finding when:** Discovery has explicit count, byte, concurrency, and deadline bounds, each source is read under a hard ceiling, and the final catalog uses a stable deterministic order.

**Verify only if needed:** Run discovery against a disposable catalog with oversized files, duplicate names, delayed reads, and randomized enumeration, then compare resource use and output ordering across repeated runs.

### Cross-family replay is validated only within one provider family

**Trigger:** Durable history created under one provider family can later be sent to another family with different reasoning, role, tool, cache, or metadata contracts.

**Inspect:** The complete source-to-destination matrix, destination-declared fields, paired tool identities, reasoning blocks, provider options, and persisted versus request-only repairs.

**Finding:** Validation proves only same-family replay or one destination, while another reachable destination receives source-only fields or loses required semantic pairing.

**Not a finding when:** Every reachable source-to-destination pair is normalized to one provider-neutral durable form and then rebuilt only from destination-supported fields.

**Verify only if needed:** Persist representative history under each source family and capture every destination request without external side effects.

## Runtime-only questions

Source cannot decide these premises. Run an experiment only when suitable tools are available and the user explicitly authorizes the target environment, credentials, cost, fault injection, and possible external effects.

### Does the external service provide a usable idempotency or reconciliation contract?

In a disposable environment, submit one mutation twice with the same durable operation identity, then interrupt a request after the remote commit and query its status. Determine whether retry is safely deduplicated or must enter an operator-visible uncertain state.

### What request shapes and capacity does the deployed provider enforce?

Send low-cost, non-sensitive requests through the deployed adapter, capture redacted request and finish metadata, and compare provider token accounting and rejection categories near the configured admission boundary. Do not use one success to raise the limit.

### Can live MCP authority or metadata change during a turn?

Use a disposable authorized MCP server to replace its catalog, revoke one tool, and return bounded adversarial metadata or output. Observe when the application refreshes exposure and which material reaches the prompt.
