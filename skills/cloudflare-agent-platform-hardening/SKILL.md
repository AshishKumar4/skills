---
name: cloudflare-agent-platform-hardening
description: Review an existing Cloudflare Workers, Durable Objects, R2, Containers, Sandbox, or agent repository for concrete production bugs in durability, concurrency, security, recovery, provider handling, clients, and deployment.
metadata:
  scope: Workers, Durable Objects, R2, Containers, agent runtimes, realtime and CLI clients, integrations, release operations
---

# Cloudflare agent platform hardening

Review the current repository and identify production bugs or material reliability gaps. Work read-only unless the user asks for fixes.

## Review process

### Read the code before the failure catalog

Start from current source and configuration. Do not read the domain references yet.

Identify:

- public and internal entrypoints;
- Durable Object classes, queues, alarms, schedules, migrations, and bindings;
- durable records, caches, snapshots, files, and indexes;
- container and sandbox lifecycle code;
- external effects and credential copies;
- browser, CLI, daemon, webhook, email, and provider paths;
- build, release, rollback, and deployment commands;
- dependency patches, generated code, and production transforms.

For every active surface, trace its authority, state transitions, consumers, failure paths, retries, cancellation, cleanup, and tests. Pay particular attention to work that resumes after `await`, RPC, callbacks, queues, streams, alarms, reconnects, or runtime replacement.

Before reading the historical patterns, write a temporary set of repository-specific failure hypotheses. Ask:

- What durable fact is treated as authoritative?
- What can complete after its owner, generation, request, or revision changes?
- What external effect can happen twice or happen before its durable claim?
- What partial state survives if setup or cleanup fails halfway?
- What becomes stale after credential, ownership, configuration, or runtime changes?
- Which two individually safe components compose unsafely?
- What changes between test, build, and deployed execution?
- What exclusion, fallback, empty result, or permissive default can silently lose state?

Do not force a finding count. Preserve these hypotheses so the later catalog does not replace repository-specific reasoning.

### Ask the governing questions

Read [question-bank.md](references/question-bank.md). Apply each question only to capabilities that exist in the repository.

A simpler design that removes a failure precondition is not a finding. A framework guarantee counts only when current code actually uses the guaranteed path.

Always ask what can fail because of this repository's own composition, assumptions, exclusions, defaults, and operational paths beyond the supplied examples.

### Use the failure references as prompts

Load only the references that match discovered surfaces. Treat each concrete pattern as a hypothesis or counterexample, not as an expected answer.

Assign review work by source surface or file cluster. Large or high-risk surfaces should receive a second independent pass. Add seam reviews where state or authority crosses between concerns, such as:

- credential changes and live sessions;
- local creation and cloud registration;
- recovery work and deadlines;
- provider history and destination wire formats;
- production transforms and test harnesses;
- durable state and realtime projections.

Complete the breadth pass before spending most of the review on one finding. Finding one instance does not clear the same failure mechanism from other clients, routes, providers, or lifecycle paths.

### Validate each candidate

For every candidate, re-read the relevant producer, consumer, authority, error path, retry, cleanup, configuration, and test.

Keep a finding only when current evidence establishes:

1. a reachable precondition;
2. the failure mechanism;
3. a concrete consequence.

Record in temporary scratch space:

- complete source locations;
- trigger and required state;
- producer, consumer, authority, and failure sequence;
- why the current logic fails;
- what happens to users, data, credentials, work, or operations;
- the strongest supported consequence and why it is not stronger;
- the current guard and why it is insufficient;
- the smallest sound fix direction;
- what changes after the fix, including tradeoffs;
- one triggering example;
- one counterexample where the claim is not a bug;
- test evidence and any runtime premise still needing validation.

Do not use the number of findings or confirmation rate as evidence for or against an individual claim. Downgrade a candidate only when a cited guard, contract, or missing precondition defeats it.

If dependency behavior is unavailable, decide the first-party wiring from source and separate the external premise into a validation question with a specific experiment.

### Re-review for false positives and false negatives

False-positive pass:

- Can the claimed state occur under the actual contract?
- Does a transaction, ownership fence, route restriction, runtime guarantee, or existing guard close it?
- Is the consequence observable, or only a style preference?
- Would the proposed fix reduce a real production risk?

False-negative pass:

- Which entrypoint, client, retry, cancellation, cleanup, reconnect, old-state, or deploy path was not read?
- Did one finding stop the search for another instance?
- Is there another copy of the same credential, state, cache, or authority?
- Did a subsystem failure hide the separate case where the subsystem is absent or partly configured?
- Which join between reviewed concerns still has no owner?
- Which repository-specific hypothesis from the blind pass has not been confirmed, disproved, or left as an explicit validation gap?

Continue until every discovered high-risk surface and every blind-pass hypothesis has a disposition.

## Return the findings

Do not add reports or documentation to the reviewed repository unless asked.

Order findings by severity, but do not discard a confirmed issue because it is lower severity. For each material finding, provide:

- source location;
- trigger and failure sequence;
- concise explanation of why it fails;
- concrete impact;
- fix direction;
- expected result after fixing;
- example and counterexample;
- verification method.

List unresolved candidates and runtime validation gaps separately. If no material issue remains, state which entrypoints and consumers were inspected and what could not be verified.

## Evidence rules

- Current source and active configuration outrank comments, intended design, and old reports.
- Tests prove only the behavior exercised by their harness and oracle.
- Search results and scout summaries do not prove absence.
- Runtime experiments are for premises source cannot decide. Run them only with suitable tools and user authorization.
- Never deploy, mutate production, or use credentials implicitly.

## References

| Surface | Reference |
|---|---|
| Governing production questions | [Question bank](references/question-bank.md) |
| Test evidence, interleavings, dirty state, and runtime validation | [Review method](references/review-method.md) |
| Durable work, events, schedules, cancellation, and recovery | [Durable work](references/durable-work.md) |
| Container startup, replacement, processes, ports, and sandbox execution | [Containers](references/containers.md) |
| R2, snapshots, restore, filesystems, caches, and byte integrity | [Storage](references/storage.md) |
| Authentication, credentials, egress, OAuth, MCP, and external ingress | [Security and integrations](references/security-integrations.md) |
| WebSockets, SSE, terminals, previews, reconnect, browser, and CLI state | [Realtime and client state](references/realtime-client.md) |
| Provider formats, context, compaction, tools, memory, and skills | [Providers and tools](references/provider-tools.md) |
| Telemetry failure isolation, correlation, and diagnosis | [Observability](references/observability.md) |
| Build paths, dependencies, patches, images, and deployment | [Deployment](references/deployment.md) |
| Optional chat, files, attachments, feedback, and UI reliability | [Agent product reliability](references/agent-product-reliability.md) |