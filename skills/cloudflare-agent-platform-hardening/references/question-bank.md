# Production questions

Use these after reading the repository. Apply a question only when the corresponding authority, state, effect, client, or boundary exists. The questions guide investigation; they do not prescribe an implementation.

## Production contract and objectives

What reliability, security, recovery, latency, cost, retention, and revocation outcomes does this system promise, and which findings are requirements rather than preferences?

## Durable authority and derived state

Which data, effects, credentials, and user-visible states are authoritative, derived, cached, best-effort, or reconstructable, and can a projection overwrite its authority?

## Concurrency and isolation domains

What are the actual concurrency and isolation domains, and where can work overlap across requests, objects, queues, containers, processes, tabs, tenants, regions, or deployments?

## Canonical identity and aliases

What are the canonical identities for principals, resources, attempts, generations, releases, storage objects, external effects, and sessions, and where can aliases or stale identities enter?

## Authorization and capability scope

Where is authority created, attenuated, checked, cached, delegated, and revoked, and does every operation prove authority over the exact target and action?

## Credential custody and copies

Where are credentials selected, decrypted, copied, persisted, projected, exposed, rotated, and revoked, and can untrusted code or another principal obtain them?

## Ingress trust before cost and mutation

Which public or semi-public inputs reach parsing, allocation, durable state, or external effects before authenticity, ownership, replay, and size checks complete?

## Egress and external effect safety

How are destinations, redirects, credentials, retries, effect identity, and ambiguous outcomes controlled for every external side effect?

## Durable admission and work claims

When does accepted work become durable, who claims it, and can it be lost, duplicated, reordered, or stranded across reset and recovery?

## State-machine ownership and legal transitions

Which state transitions are legal, who owns each transition, and what happens to waiters, retries, indexes, and side effects on every terminal and nonterminal path?

## External effect delivery semantics

Which operations require at-most-once, at-least-once, effectively-once, idempotent, compensatable, or observable behavior, and how is ambiguity reconciled?

## Stale asynchronous work

Where can control resume after authority, identity, revision, ownership, or cancellation changed, and what revalidation prevents obsolete work from publishing?

## Cancellation and remote ownership

What does cancellation stop locally, what continues remotely, who owns cleanup, and can cancellation affect a successor or unrelated task?

## Recovery classification and bounded progress

How does recovery distinguish transient, capacity, stale-identity, writer-risk, corrupt-state, and terminal failures while guaranteeing bounded progress?

## Failure, unknown, absent, and empty

Can failed, malformed, partial, stale, unknown, or unobserved state be mistaken for a successful empty result and drive deletion, completion, or replacement?

## Resource and workload bounds

Which payload, context, queue, scan, retry, timeout, retention, memory, and concurrency limits are contractual, how are they derived, and are they enforced before materialization?

## Runtime generation and readiness

Who selects the runtime, what defines one generation, which claims reset on replacement, and what semantic postconditions must hold before readiness?

## Backup, restore, and recovery points

What state is captured or excluded, when is a recovery point valid, what happens if the newest candidate is bad, and can cleanup delete a live recovery dependency?

## Storage identity, paths, and atomic mutation

Are storage paths canonical and literal, are compound mutations atomic or fail-closed, and can partial operations or aliases corrupt the authoritative view?

## Cache and derived-state publication

What revision, generation, lease, or identity authorizes a cache or derived result to publish, and can an older result reclaim current state?

## Realtime streams and reconnect authority

How do stream identity, ordering, resume, bounded catch-up, terminal outcomes, and authoritative hydration behave across disconnect and replacement?

## Client actions and asynchronous UI state

Which client operations can duplicate, race, become permanently pending, decode unbounded data, or publish after route, session, or request identity changes?

## Provider request and response contracts

How are requests and responses normalized for every reachable provider, including roles, tool pairs, reasoning, caching, finish reasons, usage, errors, and retries?

## Context, tools, memory, and skill budgets

How are dynamic context sources, tools, metadata, outputs, memory, and skills bounded, ordered, trusted, and admitted before model execution?

## Integration, OAuth, MCP, and messaging semantics

For each integration, what identity, authority, durable state, delivery, replay, and failure semantics govern inbound and outbound work?

## Observability, correlation, and failure isolation

Can telemetry fail the primary action, and can operators correlate one durable operation across runtime, provider, deployment, and recovery without leaking sensitive data?

## Build and artifact identity

Which inputs and transforms determine deployed bytes, and can stale generated state, duplicate runtimes, missing assets, or source-map mismatch make the artifact differ from review?

## Deployment, topology, and rollback authority

Which entrypoints can change production, what controls each path, are dependencies and bindings compatible, and can rollback restore the whole system rather than one artifact?

## Dependency, patch, and runtime resolution

Which concrete dependency implementation, patch, export condition, image, and protocol reaches each deployed target, and has a change preserved relied-upon contracts?

## Test evidence and runtime premises

Which oracle observes the claimed invariant, what does the harness erase, which interleavings or dirty states remain untested, and what authorized experiment would decide unresolved premises?

## Optional agent-product reliability

Which interactive chat, file, attachment, feedback, rendering, or input capabilities exist, and can each action reach bounded success, failure, cancellation, retry, or recovery without stale state?

## Architecture-specific unknown hazards

What failure modes follow from this repository's unique architecture, assumptions, exclusions, defaults, and cross-boundary composition that are not represented by the catalog?
