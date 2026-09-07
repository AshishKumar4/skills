# Authentication, credentials, egress, and integrations

## Official baseline

- [Cloudflare Access service tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) covers paired service credentials and Access-issued assertions for non-interactive callers.
- [MCP authorization](https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/) covers OAuth protocol handling, consent, CSRF protection, scoped permissions, and keeping raw access tokens out of logs and responses.
- [MCP client API](https://developers.cloudflare.com/agents/model-context-protocol/apis/client-api/) covers durable server registrations, reconnecting after wake, waiting for connections, current tool discovery, and conversion to namespaced AI SDK tools.
- [Durable execution](https://developers.cloudflare.com/agents/runtime/execution/durable-execution/) and [webhooks](https://developers.cloudflare.com/agents/communication-channels/webhooks/) cover durable acceptance, retained status, recovery, and retry deduplication through managed fibers.
- [Workers request redirect behavior](https://developers.cloudflare.com/workers/runtime-apis/request/#properties) covers the risk of forwarding sensitive headers through followed redirects and recommends manual redirect handling where policy must be reapplied.
- [Containers outbound traffic](https://developers.cloudflare.com/containers/platform-details/outbound-traffic/) covers static outbound allow/deny policy, interception handlers, and credential injection at the container egress boundary.
- [Sandbox security](https://developers.cloudflare.com/sandbox/concepts/security/#authentication) establishes that sandbox identifiers are not authentication and that applications must enforce their own access control.
- [Sandbox preview URLs](https://developers.cloudflare.com/sandbox/concepts/preview-urls/) covers preview forwarding and stable URL mechanics, but not application authorization or credential sanitization around the proxy.
- [Chat stream recovery](https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/#stream-recovery) and the [client SDK](https://developers.cloudflare.com/agents/communication-channels/chat/client-sdk/) cover baseline reconnect, state synchronization, durable stream recovery, and cancellation forwarding.

## Gaps to inspect

### Browser provenance is rejected only after authenticated state access

**Trigger:** A mutating browser route accepts cookies or another ambient browser credential.

**Inspect:** The baseline authenticates callers but does not order application CSRF checks; trace `Origin` and Fetch Metadata rejection relative to session lookup, Durable Object access, and mutation.

**Finding:** A hostile browser request reaches tenant state before rejection, permitting login CSRF, consent forgery, mutation, or unnecessary state access.

**Not a finding when:** Unsafe provenance is rejected first, and the route has an explicit policy for requests carrying neither signal.

**Verify only if needed:** Instrument state calls and send a hostile-origin mutation; expect denial with zero state access.

### Ambient bearer authentication authorizes hostile browser mutations

**Trigger:** A browser automatically supplies a valid Access or equivalent bearer credential to an administrative endpoint.

**Inspect:** Access proves identity but does not define application browser-origin policy; inspect every mutating method after identity verification.

**Finding:** Another origin can induce an authenticated administrator to mutate control-plane state.

**Not a finding when:** Mutations require an approved exact-origin, same-origin, or explicitly non-browser request form.

**Verify only if needed:** Replay a valid administrative request with hostile provenance and confirm rejection before the handler.

### Session validity substitutes for target authorization

**Trigger:** Caller-controlled routing data selects a workspace, tenant, upload, share, integration, or Durable Object.

**Inspect:** Cloudflare routing and authentication do not establish resource ownership; follow each HTTP, WebSocket, RPC, and callback seam from principal resolution to target access.

**Finding:** Any valid session can address another principal's object or an ownerless object.

**Not a finding when:** Durable ownership or an explicit capability binds the current principal to every target, with unknown ownership denied.

**Verify only if needed:** Exercise owned, foreign, and ownerless targets using two test principals.

### OAuth callback state substitutes for owner binding

**Trigger:** OAuth state or callback routing identifies user-scoped integration storage.

**Inspect:** MCP OAuth covers protocol state and CSRF, not the application's tenant-to-storage mapping; compare the authenticated callback principal with the durable owner before credential mutation.

**Finding:** A victim can register credentials into another user's integration state.

**Not a finding when:** The callback validates protocol state and exact durable ownership before registration, token, or connection changes.

**Verify only if needed:** Start OAuth as one test user and complete it while authenticated as another.

### Owner persistence is not a prerequisite for owner-routed work

**Trigger:** Workspace initialization starts RPC, integration, or external-thread work.

**Inspect:** Durable execution covers recovery, not application ownership initialization; check that owner persistence is awaited and that missing ownership never falls back to the caller.

**Finding:** Work begins without durable authority or later adopts whichever caller arrives.

**Not a finding when:** Owner identity is durably committed before dependent work and missing ownership fails closed.

**Verify only if needed:** Delay owner persistence and confirm no dependent dispatch begins.

### A claim race reuses another owner's winner

**Trigger:** Concurrent callers can create or claim the same workspace, thread mapping, or external identity.

**Inspect:** Managed fibers deduplicate a job key but do not decide domain ownership; inspect compare-and-set loser handling and returned winner data.

**Finding:** The loser accepts or exposes a foreign winner and dispatches into it.

**Not a finding when:** Existing winners are reused only after exact durable owner equality; foreign and unknown results are scrubbed and denied.

**Verify only if needed:** Force a foreign winner in a concurrency test and assert no identity or dispatch escapes.

### Logout leaves the server-side session replayable

**Trigger:** A cookie references a server-side session token.

**Inspect:** Cloudflare cookie transport does not revoke application session stores; inspect token invalidation and all cookie domain, path, and name variants.

**Finding:** A copied pre-logout token remains valid after the browser cookie is cleared.

**Not a finding when:** Logout revokes the server token and clears every applicable cookie variant.

**Verify only if needed:** Replay a copied token after logout.

### Identity-bearing responses cross principals through caches

**Trigger:** Authentication, role, share, client-gate, or filesystem results are cached.

**Inspect:** Platform caching primitives do not supply application authorization keys; inspect CDN, client, in-flight, and object caches for principal, resource, version, and invalidation inputs.

**Finding:** Public, URL-only, anonymous-fallback, or stale in-flight entries expose one principal's result to another.

**Not a finding when:** Authenticated responses are non-public by default and reviewed caches include every authorization-relevant namespace and version.

**Verify only if needed:** Resolve a delayed response after switching test identities and confirm it cannot commit or satisfy the new identity's lookup.

### Mutable authorization state is isolate-global

**Trigger:** Grants, consent bypasses, visibility, or role decisions use module-level mutable objects.

**Inspect:** Durable Object isolation does not make module globals tenant-local; inspect maps, sets, mutable defaults, and singleton caches.

**Finding:** One object instance or tenant influences another instance in the same isolate.

**Not a finding when:** Mutable authority is instance-scoped or keyed by every relevant principal, resource, scope, and version.

**Verify only if needed:** Exercise two object instances in one isolate and authorize only one.

### Human role exceptions survive current group removal

**Trigger:** Roles combine directory groups, static identity exceptions, cached assignments, and service identities.

**Inspect:** Access supplies identity claims but does not define application role precedence; inspect whether current group policy can be bypassed by an email-like exception.

**Finding:** A removed human retains authority, or a service identity acquires a human administrator role.

**Not a finding when:** Human roles derive from current trusted group data and service identities use a closed capability path.

**Verify only if needed:** Remove test groups and confirm no static human exception preserves the role.

### Identity lookup failures create or prolong authority incorrectly

**Trigger:** Role resolution can return network errors, 5xx, policy 4xx, malformed data, or no record.

**Inspect:** Platform retries do not classify application identity semantics; inspect retry classes, schema validation, trusted prior state, and fallback identity sources.

**Finding:** Policy denials are retried, malformed data grants access, request data substitutes for trusted identity, or an untrusted user is admitted during an outage.

**Not a finding when:** Only transient failures receive bounded retries, payloads are validated, and failure cannot create new authority.

**Verify only if needed:** Inject each failure class independently and count attempts and resulting authority.

### Malformed authorization configuration becomes permissive

**Trigger:** Deployment configuration contains identity, host, or capability lists.

**Inspect:** Secret and environment bindings carry strings but do not define the application grammar; inspect structured parsing and fallback behavior.

**Finding:** Malformed array-like input is reinterpreted as valid entries by permissive splitting.

**Not a finding when:** Supported grammars are distinct, strictly parsed, and malformed structured forms produce no authority.

**Verify only if needed:** Test truncated arrays, nested values, malformed brackets, and valid inputs.

### Development identity bypass is enabled by one weak signal

**Trigger:** Local development can synthesize identity or disable authentication.

**Inspect:** Cloudflare environments and preview hostnames do not enforce the application's bypass predicate; inspect every enabling condition.

**Finding:** A development-looking variable or hostname enables synthetic identity in preview or production-like deployment.

**Not a finding when:** The bypass requires an explicit development mode and an independently constrained local application origin.

**Verify only if needed:** Test the predicate matrix across local, preview, and production-like hostnames.

### Pre-authentication routes have overlapping verifier ownership

**Trigger:** OAuth callbacks, native callbacks, signed webhooks, and proxies share an entrypoint.

**Inspect:** Official protocol guides cover individual verifiers, not application route precedence; inspect aliases, rewrites, broad matchers, and signature-covered bytes.

**Finding:** The wrong verifier receives a request, or rewriting changes the signed path, query, or body.

**Not a finding when:** Each pre-authentication request form maps to exactly one verifier and required bytes remain unchanged.

**Verify only if needed:** Exercise canonical and alias routes and record the sole verifier reached.

### Server-only methods remain browser-callable

**Trigger:** A privileged webhook, platform, or service method exists on RPC or a Durable Object.

**Inspect:** Service routing does not automatically remove browser RPC exposure; inspect browser-callable metadata separately from trusted ingress.

**Finding:** A browser invokes a method intended only for verified server traffic.

**Not a finding when:** The method is absent from browser-callable surfaces and reachable only through its trusted verifier.

**Verify only if needed:** Enumerate browser-callable methods and attempt direct invocation.

### Public webhooks perform expensive work before tenant authentication

**Trigger:** A webhook contains caller-selected workspace identity and potentially large content.

**Inspect:** The webhook baseline covers durable execution and deduplication, not workspace-specific authentication order; inspect ownership, secret verification, body limits, parsing, and enqueue order.

**Finding:** Unauthenticated callers force parsing or enqueue work into an addressed workspace.

**Not a finding when:** Target authorization precedes bounded parsing, schema validation, and enqueue.

**Verify only if needed:** Send foreign credentials and oversized or malformed bodies and assert no enqueue.

### Routing aliases and deep links are treated as capabilities

**Trigger:** Email aliases, reply addresses, links, or routing tokens encode a workspace identity.

**Inspect:** Cloudflare routing identifies a destination but does not authorize the sender; inspect current sender authority and exact owner comparison.

**Finding:** Possession or guessability of routing data grants target access.

**Not a finding when:** Routing data selects only a candidate target and current authorization remains mandatory.

**Verify only if needed:** Use the same valid alias with an owner and non-owner.

### Inbound content is parsed before sender authorization or without bounds

**Trigger:** Email or external message content reaches an agent, model, or parser.

**Inspect:** Ingress products deliver content but do not define application admission order; inspect raw-size limits, authorization, history removal, normalized-text limits, and enqueue semantics.

**Finding:** Unauthorized or unbounded content consumes resources or enters model context.

**Not a finding when:** Sender authorization precedes expensive parsing and both raw and normalized content have explicit limits.

**Verify only if needed:** Test oversized raw input, nested quoted history, and overlong normalized content.

### Optional attribution disables validation when present

**Trigger:** Feedback or telemetry accepts an optional workspace identifier.

**Inspect:** Platform schemas do not imply authorization semantics; compare omitted, owned, foreign, and stale values.

**Finding:** Making the field optional also makes supplied values trusted.

**Not a finding when:** Omission is allowed but every supplied target requires current authorization.

**Verify only if needed:** Submit foreign and stale identifiers and confirm no target-specific effect.

### Authorization denials disclose internal topology

**Trigger:** A caller addresses a foreign object, workspace, tenant, or integration.

**Inspect:** Cloudflare error transport does not sanitize application identifiers; inspect bodies and structured errors after ownership denial.

**Finding:** Denials reveal internal IDs, owner identities, object classes, routing details, or connection metadata.

**Not a finding when:** The caller receives a target-independent generic denial.

**Verify only if needed:** Compare denial output across several foreign target classes.

### Consent replay bypass exceeds the approved capability

**Trigger:** Approved work is replayed under temporary authorization.

**Inspect:** MCP consent covers protocol approval, not application replay scope; inspect whether bypass state is an exact capability or a global flag.

**Finding:** Approval for one action disables guards for unrelated actions during replay.

**Not a finding when:** Replay authority binds action, resource, scope, principal, and relevant context.

**Verify only if needed:** Hold replay for capability A open and invoke guarded capability B.

### Consent storage and replay use different identity grammars

**Trigger:** Consent keys encode action or resource identity.

**Inspect:** Official consent handling does not define application key canonicalization; compare storage, lookup, replay, comparison, and revocation parsers.

**Finding:** Approval for one action or resource authorizes another through parser disagreement or omitted comparison.

**Not a finding when:** One canonical grammar governs all transitions and replay arguments exactly match the stored key.

**Verify only if needed:** Store a read approval and attempt a write replay.

### Approval success masks protected-operation failure

**Trigger:** Consent is valid but the replayed operation fails.

**Inspect:** Protocol approval and downstream execution are separate outcomes; inspect result propagation and success side effects.

**Finding:** The application reports successful execution merely because approval resolution succeeded.

**Not a finding when:** The protected operation's actual result is propagated and failure emits no success effect.

**Verify only if needed:** Inject a downstream failure after successful approval.

### Consent resolution can mutate an unrelated external message

**Trigger:** Resolution updates an external card or message using a supplied identifier.

**Inspect:** Official consent mechanics do not bind application message identities; inspect whether the exact external message ID is persisted and compared.

**Finding:** A valid approval updates an unrelated bot-authored message.

**Not a finding when:** Exact association is required and a mismatch suppresses only the external update.

**Verify only if needed:** Resolve valid consent with a different message identifier.

### Repository aliases create inconsistent grants or revocation

**Trigger:** Repository identity varies by case, host form, provider syntax, suffix, wildcard-like character, or legacy spelling.

**Inspect:** Cloudflare egress policy does not canonicalize provider resources; inspect grant lookup, storage, sensitive-path checks, migration, and revocation.

**Finding:** Equivalent forms gain different authority, wildcard syntax broadens matching, or revocation removes only one alias.

**Not a finding when:** One canonical literal key governs authorization and all aliases revoke transactionally.

**Verify only if needed:** Grant through one form, access through equivalents, and revoke through another.

### Numeric provider identifiers bypass canonical repository identity

**Trigger:** A provider accepts numeric project or repository identifiers.

**Inspect:** Egress classification does not resolve provider-specific aliases; inspect whether the provider resolves the number before grant evaluation.

**Finding:** The number becomes an independent grant namespace or cannot be tied to the canonical repository.

**Not a finding when:** Provider resolution precedes authorization and yields the canonical repository key.

**Verify only if needed:** Resolve two numbers to different repositories and confirm grants do not cross.

### Repository read authority also authorizes writes

**Trigger:** An integration supports reads and mutations.

**Inspect:** Static outbound policy does not classify application operations; inspect provider, repository, protocol mode, and operation class before credential resolution.

**Finding:** A generic repository grant authorizes push or provider mutations.

**Not a finding when:** Read and write authority are separate and checked before credential lookup.

**Verify only if needed:** Attempt a write with read-only authority and assert the credential broker is not called.

### Creation permission becomes overwrite permission under race

**Trigger:** A caller may create a missing shared path but may not overwrite an existing object.

**Inspect:** Storage APIs do not infer the intended authorization distinction; inspect exclusive-create semantics and `EEXIST` handling.

**Finding:** A check-then-write race converts create authority into overwrite authority.

**Not a finding when:** Only successful exclusive creation uses create authority and an existing object requires explicit write authority.

**Verify only if needed:** Insert another writer between the existence check and mutation.

### Multipart handles are not bound to upload identities

**Trigger:** Chunk, finalize, or abort requests contain both an opaque handle and upload identifier.

**Inspect:** Object storage multipart mechanics do not bind application handles; inspect every transition for exact equality.

**Finding:** A valid handle can operate on another upload.

**Not a finding when:** Every transition requires the authenticated handle and upload identity pair.

**Verify only if needed:** Cross two uploads' handles and identifiers for all operations.

### Declared upload length substitutes for actual stream limits

**Trigger:** Upload size is checked through `Content-Length` or another declaration.

**Inspect:** Platform streaming does not make declarations authoritative; inspect bounded consumption of the actual body.

**Finding:** Missing or false length declarations permit oversized streams.

**Not a finding when:** Excessive declarations reject early and actual reading aborts at the configured limit.

**Verify only if needed:** Stream one byte beyond the limit with and without a length header.

### Share records outlive current target authority

**Trigger:** A share points to a mutable path, item, or virtual-filesystem identity.

**Inspect:** Storage bindings serve the selected key but do not preserve application share semantics; inspect current path identity, existence, shareability, owner, scope, and recipient at delivery.

**Finding:** A share permanently authorizes whatever later occupies the path.

**Not a finding when:** Delivery revalidates the exact current target and all current constraints.

**Verify only if needed:** Replace or rename a shared item and request the old link.

### Share links are enumerable or weakly bound

**Trigger:** Share URLs contain predictable or reusable identifiers.

**Inspect:** Cloudflare routing does not make route identifiers capabilities; inspect entropy and record binding.

**Finding:** Enumeration or record substitution exposes unrelated output.

**Not a finding when:** Identifiers are cryptographically random and records bind owner, target, scope, and recipient constraints.

**Verify only if needed:** Perform a structural entropy and substitution test without probing real user links.

### Child assets bypass the parent output capability

**Trigger:** Rendered output references separately fetched child assets.

**Inspect:** Object storage access does not prove the parent capability; inspect parent identity, manifest association, metadata, and ambiguous path forms.

**Finding:** Direct child lookup bypasses parent authorization or path parsing changes the selected asset.

**Not a finding when:** Delivery validates the parent capability and exact manifest association before child lookup.

**Verify only if needed:** Attempt direct, traversed, encoded-separator, query, and fragment variants.

### Storage lookup precedes canonical path validation

**Trigger:** Caller-controlled segments form virtual-filesystem paths or R2 keys.

**Inspect:** R2 accepts opaque keys and does not enforce the application path grammar; inspect every route variant before cache or storage access.

**Finding:** Traversal, encoded separators, controls, duplicate separators, absolute paths, or URL-like values reach lookup.

**Not a finding when:** One bounded grammar rejects unsafe forms before any cache or storage call.

**Verify only if needed:** Run a hostile path corpus and assert zero storage calls for rejected forms.

### Capability gating exists only in client or catalog state

**Trigger:** Private models, tools, workspace kinds, or integrations can be selected through multiple server seams.

**Inspect:** MCP conditional registration can hide unauthorized tools, but it does not authorize unrelated application mutations; inspect creation, aliases, defaults, invocation, and runtime declarations.

**Finding:** Client filtering or a stale catalog is the only gate.

**Not a finding when:** Every server mutation and invocation independently checks current durable authority.

**Verify only if needed:** Invoke a hidden capability directly through each server seam.

### Credentials have competing durable owners

**Trigger:** Configuration, registration, tokens, refresh state, and live connections can be written by multiple components.

**Inspect:** MCP securely stores its own OAuth tokens, but official mechanics do not define the application's ownership graph; trace every durable writer.

**Finding:** Competing writers produce stale tokens, callback mismatch, duplicate connections, or divergent registration metadata.

**Not a finding when:** One durable owner controls credential-bearing state and other components receive sanitized projections, opaque identifiers, or delegated results.

**Verify only if needed:** Race callback, refresh, reconciliation, and user configuration writes.

### Credential material escapes through projections

**Trigger:** Integration state is serialized, broadcast, logged, or returned outside its credential owner.

**Inspect:** MCP guidance protects raw access tokens but does not sanitize every application projection; inspect snapshots, frames, logs, errors, and browser state.

**Finding:** Tokens, secrets, credential-bearing URLs, or live connection objects cross into less-trusted state.

**Not a finding when:** Projections contain only sanitized configuration, status, descriptions, and opaque proxy identifiers.

**Verify only if needed:** Capture representative serialized outputs using synthetic credentials.

### Semantic endpoint identity does not govern reconciliation

**Trigger:** Equivalent endpoints differ by host case, default port, fragment, trailing slash, or SDK-normalized identifier.

**Inspect:** McpClient handles its own persisted registrations and catalog, but custom SQL, prompts, waiters, and reconciliation remain application-owned; compare normalization at every key boundary.

**Finding:** Equivalent endpoints create duplicate registrations, unresolved waiters, zombie connections, prompt loops, or repeated recreation.

**Not a finding when:** One semantic normalizer governs uniqueness, lookup, callbacks, prompts, SDK comparison, and stale-row removal.

**Verify only if needed:** Race equivalent endpoint forms and require one durable identity and one live connection.

### Credential-bearing endpoint URLs survive registration

**Trigger:** An integration endpoint can contain URL user information.

**Inspect:** OAuth token handling does not reject credentials embedded in application endpoint identity; inspect validation, persistence, logs, and reconciliation.

**Finding:** Embedded credentials become durable identity or remain in connection state.

**Not a finding when:** New credential-bearing URLs are rejected and stale rows are removed without exposing their values.

**Verify only if needed:** Use synthetic user-information URLs in a non-production store.

### Readiness polling forces connection replacement

**Trigger:** Polling runs while OAuth or connection establishment is active.

**Inspect:** McpClient supplies connection waiting and discovery, but custom readiness endpoints may still invoke forcing synchronization; inspect the polling path.

**Finding:** Polling repeatedly removes and re-adds connections, causing state oscillation or changing tool identities.

**Not a finding when:** Watched readiness checks are non-forcing and only explicit retry paths reconnect.

**Verify only if needed:** Poll during delayed connection establishment and count additions and removals.

### OAuth registration identity omits redirect metadata

**Trigger:** Callback origin, path, or redirect metadata changes while registration and token state remain cached.

**Inspect:** OAuth validates redirect behavior but does not define the application registration cache key; inspect invalidation inputs.

**Finding:** Incompatible registration or token state is reused, causing loops, callback mismatch, or account confusion.

**Not a finding when:** Redirect metadata participates in registration identity and changes invalidate associated state.

**Verify only if needed:** Change redirect metadata after test registration and confirm old state is not reused.

### Token refresh failure classes collapse into one outcome

**Trigger:** Refresh can fail transiently, terminally, or with malformed provider data.

**Inspect:** OAuth covers protocol handling but not application retry and stale-token policy; inspect classification and state transitions.

**Finding:** Terminal failure leaves stale tokens usable, transient failure requires needless reconnection, or the current call proceeds with an expired token.

**Not a finding when:** Transient failure returns retry-later without using the old token, while terminal invalidation marks or removes usable state and requires reconnection.

**Verify only if needed:** Inject transient and invalid-grant failures and assert distinct outcomes.

### Encrypted credentials are transplantable across contexts

**Trigger:** Tokens or grants are encrypted for durable storage.

**Inspect:** Platform secret bindings do not provide application ciphertext domain separation; inspect authenticated encryption, key derivation, and bound principal, resource, endpoint, and purpose inputs.

**Finding:** Ciphertext copied between users or resources still decrypts.

**Not a finding when:** Decryption authenticates the intended context and uses unique nonces with an approved AEAD construction.

**Verify only if needed:** Alter each bound context input independently in a synthetic encryption test.

### Missing cryptographic roots select predictable or plaintext fallback

**Trigger:** Signing, verification, or mandatory encryption depends on configured root secrets.

**Inspect:** Secret bindings can be absent; inspect empty and missing paths, built-in defaults, rotation keys, and compatibility storage.

**Finding:** Protection silently falls back to a predictable key or plaintext while represented as secure.

**Not a finding when:** Missing primary roots abort the protected operation and previous keys are accepted only through explicit bounded rotation.

**Verify only if needed:** Start synthetic sign, verify, and encryption operations with missing and empty bindings.

### User-scoped credentials exceed workspace-scoped authority

**Trigger:** One user owns multiple workspaces while integration credentials are stored at user scope.

**Inspect:** MCP token persistence does not decide application workspace scope; inspect every invocation before token resolution.

**Finding:** Credentials connected from one workspace are usable from all of the user's workspaces despite a workspace-scoped authorization claim.

**Not a finding when:** User-wide authority is explicit policy or every invocation requires a workspace-specific capability.

**Verify only if needed:** Use two authorized test workspaces after the operator confirms the intended policy.

### Durable authorization prompts follow ephemeral connection state

**Trigger:** Browser-visible state combines connection status with consent or authorization prompts.

**Inspect:** McpClient covers live connection state, not application prompt durability; inspect prompt keys, legal transitions, replay, and deduplication.

**Finding:** Prompts duplicate, regress, disappear on reconnect, or reappear from stale connection snapshots.

**Not a finding when:** Durable prompts use semantic endpoint identity and an independent lifecycle from ephemeral connection state.

**Verify only if needed:** Replay reconnect and stale-state sequences against one semantic endpoint.

### Remote integration metadata becomes model control syntax

**Trigger:** Third-party names, descriptions, schemas, or errors enter model-visible context.

**Inspect:** MCP validates server-side tool input and converts schemas, but official guidance does not define provenance, complexity, sanitization, or prompt-admission budgets for remote metadata.

**Finding:** Hostile or oversized metadata alters prompt structure, obscures provenance, or consumes the context budget.

**Not a finding when:** Metadata is provenance-tagged, structurally validated, sanitized for its prompt position, and subject to explicit size and complexity limits.

**Verify only if needed:** Supply controls, structural metacharacters, deep schemas, and overlong values in a test server.

### Cross-object tool arguments or results bypass trust-boundary validation

**Trigger:** Tool data crosses Durable Object, service-binding, or integration RPC.

**Inspect:** MCP validates registered tool input at the server, not arbitrary application RPC results; inspect argument and result schemas and byte, item, depth, and text limits.

**Finding:** Malformed or unbounded values cross the boundary and reach storage, model context, or downstream execution.

**Not a finding when:** Both directions are validated and bounded before use.

**Verify only if needed:** Send malformed shapes and progressively larger valid and failed results.

### Empty-string cleanup changes required tool arguments

**Trigger:** A proxy removes empty strings before tool invocation.

**Inspect:** Schema conversion does not define application cleanup semantics; inspect whether removal is schema-aware.

**Finding:** Required or undeclared empty strings are deleted, or optional omission semantics are applied indiscriminately.

**Not a finding when:** Only declared optional string properties whose exact value is empty are removed.

**Verify only if needed:** Test required, optional, undeclared, nested, and non-string properties.

### Newly discovered tools are exposed without becoming callable

**Trigger:** A connection becomes ready after the active turn's initial tool snapshot.

**Inspect:** McpClient can provide the current catalog, but the application still controls the active turn's callable tool map; inspect discovery-to-installation ordering.

**Finding:** The model sees a tool that has no callable proxy in the current turn.

**Not a finding when:** Discovery queries the authoritative live surface and installs the proxy before exposing the tool.

**Verify only if needed:** Make a test tool ready after turn start, discover it, and invoke it in that turn.

### Credential selection precedes egress authorization

**Trigger:** Untrusted input controls an outbound URL or provider operation.

**Inspect:** Container interception supplies a credential-injection point but not application authorization; trace URL, destination, provider, resource, operation, connection, and grant classification before credential lookup.

**Finding:** Secrets are resolved or attached before exact egress approval.

**Not a finding when:** Credentials are selected only inside the trusted egress component after all classifications succeed.

**Verify only if needed:** Instrument credential resolution and send denied destinations; expect no lookup or upstream call.

### Host exceptions bypass complete SSRF policy

**Trigger:** Direct egress has exceptions for application, preview, or internal hosts.

**Inspect:** Containers support static host policy, but the application must define exact exceptions, ports, DNS/IP handling, and protected destinations.

**Finding:** Suffix matches, sibling hosts, loopback, private addresses, or identity endpoints bypass the general policy.

**Not a finding when:** Exceptions use exact configured hosts and every other destination passes the complete outbound policy.

**Verify only if needed:** Use controlled domains and addresses; never probe real internal services.

### Redirect targets are not reauthorized per hop

**Trigger:** A privileged request receives a redirect.

**Inspect:** Workers documentation covers manual handling and sensitive-header forwarding; the residual is application reclassification of destination, provider, resource, operation, and grant for every hop.

**Finding:** A redirect enables SSRF or carries credentials to a destination that was never authorized.

**Not a finding when:** Redirects stop at the privileged boundary or each target is fully reclassified before a new request is constructed.

**Verify only if needed:** Redirect a controlled approved URL to loopback, another provider, and an unapproved host.

### Policy denial is translated into a transport retry

**Trigger:** Egress rejects a destination or requires an exact capability.

**Inspect:** Outbound handlers enforce decisions but do not preserve application error taxonomy through every caller; inspect translation and retry layers.

**Finding:** A denial becomes a network error and is retried without the required approval.

**Not a finding when:** Policy denial remains classified and retry occurs only after the exact capability is granted.

**Verify only if needed:** Count upstream calls before and after approving a different resource.

### Provider-supplied browser redirects escape the provider allowlist

**Trigger:** A provider response supplies an installation or recovery URL.

**Inspect:** OAuth and egress guidance do not authorize application-issued browser redirects; inspect scheme, exact host, user information, port, and lookalike handling.

**Finding:** The application redirects a user to an arbitrary or suffix-matched destination.

**Not a finding when:** Redirects require an approved scheme and exact provider authority with unsupported forms rejected.

**Verify only if needed:** Test subdomains, suffix confusion, user information, alternate ports, and unrelated hosts.

### Caller-controlled segments alter privileged upstream paths

**Trigger:** A privileged proxy inserts identifiers into an upstream API path.

**Inspect:** Egress host policy does not validate path-segment grammar; inspect decoding order, separators, dot segments, controls, length, and independent encoding.

**Finding:** Caller input changes the intended upstream route.

**Not a finding when:** Each segment is validated against a bounded closed grammar and encoded independently.

**Verify only if needed:** Test raw and encoded separators, dot segments, controls, and overlong values.

### Reusable source-control credentials reach an untrusted sandbox

**Trigger:** A sandbox performs authenticated repository or provider operations.

**Inspect:** Sandbox security requires application authorization, while outbound interception only supplies a mediation point; inspect sandbox-visible headers, environment, URLs, arguments, logs, and broker messages.

**Finding:** The sandbox receives reusable provider tokens or a generic authenticated proxy.

**Not a finding when:** A trusted Worker authorizes provider, repository, mode, and operation, then passes only an opaque connection reference.

**Verify only if needed:** Capture synthetic sandbox-visible traffic and confirm read-only authority cannot write.

### Preview proxies forward control-plane credentials

**Trigger:** Authenticated browser traffic is proxied into an untrusted preview or Container workload.

**Inspect:** Preview forwarding covers transport, not application authorization or sanitization; inspect request headers, cookies, and response `Set-Cookie`.

**Finding:** Application cookies, Access headers, authorization tokens, proxy credentials, or parent-domain cookies cross the trust boundary.

**Not a finding when:** The outer Worker authorizes the target, strips protected request credentials, and removes reserved or parent-domain response cookies.

**Verify only if needed:** Use an echo workload with synthetic headers and cookies.

### Invalid preview hostnames fall through to permissive routing

**Trigger:** Preview hostnames use a configured suffix and tenant-identifying labels.

**Inspect:** Preview URL mechanics do not define the application hostname grammar; compare strict parsing with all lower proxy fallbacks.

**Finding:** A hostname rejected by the authoritative parser is accepted by a permissive fallback and reaches a workload.

**Not a finding when:** Every hostname under the preview suffix is conclusively accepted or denied by one parser.

**Verify only if needed:** Test valid and malformed multi-label hostnames.

### Telemetry confuses workload identity with collector credentials

**Trigger:** An untrusted workload sends telemetry through a Worker.

**Inspect:** Observability products collect data but do not define this relay's identity model; inspect workload-token claims, expiry, body limits, collector path, and secret injection point.

**Finding:** The workload receives the collector credential or can submit under another workspace or sandbox identity.

**Not a finding when:** A scoped workload assertion binds both identities and the collector secret is injected only after complete validation.

**Verify only if needed:** Alter each claim, signature, expiry, path, and body limit independently.

### Generated code falls back to Worker ambient authority

**Trigger:** Model-generated or user-generated code normally runs through an isolated loader or sandbox.

**Inspect:** Sandbox products provide isolation when invoked, but do not make application fallback safe; inspect executor construction when isolation configuration is missing.

**Finding:** Generated code executes in Worker global context with bindings or ambient authority.

**Not a finding when:** Isolation is mandatory and execution aborts when unavailable.

**Verify only if needed:** Remove the loader in a non-production test and confirm execution never starts.

### Models can choose external email recipients

**Trigger:** A model-callable tool accepts recipient or attachment arguments.

**Inspect:** Email delivery mechanics do not define application exfiltration policy; inspect recipient derivation, attachment path normalization, and size limits.

**Finding:** Model output selects an arbitrary recipient or unsafe attachment.

**Not a finding when:** The recipient is derived from durable authorized state and attachments use canonical bounded paths.

**Verify only if needed:** Supply a foreign recipient, traversal path, and oversized test attachment.

### Partial gateway configuration creates an unauthenticated mode

**Trigger:** A gateway supports service-binding and authenticated HTTP modes.

**Inspect:** Service bindings and Access service tokens each cover their valid mode; inspect selection when a binding, URL, or credential is missing.

**Finding:** Partial configuration silently constructs an unauthenticated client or enables development stripping outside the approved local environment.

**Not a finding when:** Startup requires one complete authenticated mode and otherwise fails closed.

**Verify only if needed:** Test every incomplete configuration combination without exposing credential values.

### CI clone credentials can reach caller-selected upstreams

**Trigger:** Repository, branch, or clone targets influence an authenticated CI checkout.

**Inspect:** Cloudflare credentials do not validate Git upstreams; inspect closed upstream policy, protocol, path, process arguments, logs, and credential delivery.

**Finding:** Tokens appear in URLs, arguments, or environments usable against attacker-controlled hosts.

**Not a finding when:** Targets are validated first and credentials are delivered through a short-lived mechanism that is cleaned up.

**Verify only if needed:** Use synthetic credentials against disallowed test hosts and inspect logs and arguments.

### Unprotected CI contexts can resolve production credentials

**Trigger:** Secret selection varies by branch, environment, or release job.

**Inspect:** Repository configuration cannot prove external branch protection or secret-manager policy; inspect explicit selectors and context restrictions.

**Finding:** Feature branches or non-production jobs can resolve production credentials.

**Not a finding when:** Only the protected production context can select production secrets.

**Verify only if needed:** This is runtime-dependent; use authorized dry-run jobs that record only whether resolution succeeded.

### OAuth completion wakes unrelated pending work

**Trigger:** Multiple providers or workspaces can have concurrent blocked operations.

**Inspect:** OAuth covers callback validity, not application wake routing; inspect pending keys, workspace validation, success ordering, and consumption.

**Finding:** One completion clears or wakes another provider's operation, or a failed callback consumes pending work.

**Not a finding when:** Pending work is keyed by provider and originating workspace and consumed once only after successful completion.

**Verify only if needed:** Complete one of two concurrent test flows and fail the other.

### External platform provenance is lost at ingress

**Trigger:** Verified external messages and ordinary browser chat share processing infrastructure.

**Inspect:** Webhook verification covers the ingress request, not downstream capability provenance; inspect durable platform binding, provenance metadata, server-only dispatch, and reply-tool exposure.

**Finding:** External content enters browser-chat handling, gains the wrong capability surface, or can be forged through browser RPC.

**Not a finding when:** Verified ingress preserves provenance through a server-only path and platform reply capabilities require a durable binding.

**Verify only if needed:** Attempt to construct the same downstream message through browser-callable RPC.

### Missing integration relay falls back to direct provider credentials

**Trigger:** Interactive platform mutations normally use a credential-owning relay.

**Inspect:** Service bindings provide transport but do not enforce single credential ownership; inspect missing and unavailable relay paths.

**Finding:** The Worker falls back to direct provider credentials, creating a second authorization and token-custody path.

**Not a finding when:** Interactive post, edit, delete, and card operations fail explicitly without the relay.

**Verify only if needed:** Disable the relay in authorized staging and confirm zero direct provider calls.

### Assistant text is posted externally without explicit delivery intent

**Trigger:** A platform-triggered turn finishes without invoking its reply capability.

**Inspect:** Chat recovery governs turn continuity, not external-delivery intent; inspect fallback posting.

**Finding:** Incidental, internal, or partial assistant text is sent to the external platform.

**Not a finding when:** Raw captured text is never auto-posted and any fallback is bounded and deliberate.

**Verify only if needed:** Complete a test turn without invoking the reply capability.

### Failed external mutations poison deduplication state

**Trigger:** An outbound intent is reserved before the remote mutation completes.

**Inspect:** Managed fibers deduplicate retries but cannot determine whether an external effect completed; inspect reservation rollback, provider idempotency keys, and reconciliation.

**Finding:** A failed post remains marked complete, so a valid retry is rejected as duplicate.

**Not a finding when:** Failure restores the prior reservation or reconciliation proves the remote effect before committing.

**Verify only if needed:** Fail the first remote call after reservation, then retry the same intent.

### External edit or delete lacks a durable target

**Trigger:** Edit or delete may occur after wake, restart, or replacement.

**Inspect:** Durable execution preserves application records only when the application stores them; inspect the last remote message identity and missing-target semantics.

**Finding:** Mutation relies on volatile memory or selects an ambiguous remote message.

**Not a finding when:** The target identity is durable and missing-target behavior is explicit and safe.

**Verify only if needed:** Wake or restart between post and mutation.

### Malformed cards silently degrade to text

**Trigger:** An outbound request contains structured card data and fallback text.

**Inspect:** Provider transport does not define application validation order; inspect card validation before fallback delivery.

**Finding:** Invalid card structure is ignored and fallback text is posted as though card delivery succeeded.

**Not a finding when:** Malformed structured content fails before either form is posted.

**Verify only if needed:** Submit invalid nested card structures with valid fallback text.

### Custom integration queues lack durable claim and reconciliation

**Trigger:** The application uses a custom queue instead of, or around, managed fibers for external events and turns.

**Inspect:** Durable execution covers fiber claims and recovery, not custom rows or ambiguous third-party effects; inspect atomic claims, lease recovery, scheduling, correlation IDs, and external reconciliation.

**Finding:** Concurrent drainers duplicate work, abandoned rows remain stranded, or recovery repeats an effect whose remote outcome is unknown.

**Not a finding when:** Claims are durable and bounded, every exit restores scheduling, and ambiguous external states are reconciled before retry.

**Verify only if needed:** Run two claimers, terminate the winner after the external boundary, and observe one safe recovery.

### Cancellation commits undelivered integration work

**Trigger:** Cancellation races with queued events, placeholders, or remote mutations.

**Inspect:** Chat cancellation forwards intent but does not define business-state rollback; inspect requeue, scheduling, and in-flight mutation tracking.

**Finding:** Undelivered work is marked handled or cleanup races a mutation that recreates remote state.

**Not a finding when:** Undelivered events return to pending state and cleanup waits for tracked mutations to settle.

**Verify only if needed:** Cancel at each boundary around claim, mutation, and commit.

### Stale callbacks mutate successor state

**Trigger:** Streams, retries, reconnects, or provider turns emit callbacks after a successor starts.

**Inspect:** Baseline stream recovery does not define application multi-turn ownership; inspect stream, turn, event, provider, and operation fencing on every reducer transition.

**Finding:** Delayed callbacks alter current content, completion, wake, or connection state.

**Not a finding when:** Every callback must match the active operation identity.

**Verify only if needed:** Start A, replace it with B, then emit A's delayed callbacks.

### Control tokens are recognized inside untrusted content

**Trigger:** Integration processing interprets literals such as ignore or no-reply markers.

**Inspect:** Model and webhook APIs do not define application control-token boundaries; inspect quoted input, ordinary prose, output branches, and terminal positions.

**Finding:** Token-like text supplied by an external party changes control flow.

**Not a finding when:** Only supported tokens at explicitly defined output boundaries carry control semantics.

**Verify only if needed:** Place token-like strings in quoted content, prose, and each output branch.

### User cancellation can remove platform-owned schedules

**Trigger:** User and platform-managed tasks share storage or RPC.

**Inspect:** Durable scheduling primitives do not define application row ownership; inspect cancellation authorization and snapshot publication order.

**Finding:** Generic user cancellation removes a platform-owned task or reports success before durable removal.

**Not a finding when:** Platform-owned rows are inaccessible to user cancellation and snapshots publish only after successful mutation.

**Verify only if needed:** Attempt cancellation through every user-callable seam against a platform-owned test row.

### Authenticated JSON responses lack a private no-store default

**Trigger:** Authenticated routes return dynamic JSON containing identity, authorization, tenant, integration, or control-plane state.

**Inspect:** Review shared response construction, route-specific headers, and outer middleware for a default authenticated cache policy.

**Finding:** Protected JSON responses omit `Cache-Control: private, no-store`, allowing browser, intermediary, or CDN caching unless each route handles caching independently.

**Not a finding when:** Authenticated dynamic responses receive a private no-store policy by default, with only explicit reviewed exceptions.

**Verify only if needed:** Request representative protected JSON routes and inspect final response headers at the client and any configured cache boundary.

### Re-originated fixed-length request bodies become chunked

**Trigger:** An egress boundary intercepts and reconstructs an upload to an endpoint that requires a fixed `Content-Length`.

**Inspect:** Determine whether the reconstructed body retains fixed-length semantics in the outbound runtime. Do not assume that copying the original `Content-Length` header controls transfer framing.

**Finding:** The outbound request uses chunked transfer despite carrying a length header, causing strict object-storage or provider endpoints to reject the request or lose transfer-integrity assumptions.

**Not a finding when:** The final outbound request preserves the known body length and exact byte count using framing recognized by the runtime and destination.

**Verify only if needed:** Send a synthetic upload through the egress boundary to a controlled endpoint that rejects chunked requests and records the received framing and byte count.

### Egress exceptions escape as empty responses

**Trigger:** An outbound handler performs durable authorization, credential resolution, or an upstream request that can throw.

**Inspect:** Trace exception handling around authority calls, mixed-version deployment states, request construction, and upstream transport failures.

**Finding:** An uncaught exception escapes the handler and the platform returns an empty or otherwise uninformative response, obscuring whether authorization, migration compatibility, or upstream transport failed.

**Not a finding when:** Authority failures remain fail closed and all expected exceptions become bounded, sanitized, classified responses without exposing credentials or internal topology.

**Verify only if needed:** Inject durable-call and upstream transport failures separately and confirm each produces a non-empty bounded response with the intended status classification.

### Optional empty tool arguments are forwarded instead of omitted

**Trigger:** A tool schema declares an optional string property and an invocation supplies that property as exactly `""`.

**Inspect:** Compare argument normalization with the declared input schema across every tool proxy and invocation path.

**Finding:** The empty string is forwarded even when the downstream tool distinguishes omission from an explicitly empty value, changing defaulting or provider behavior.

**Not a finding when:** Exact empty strings are omitted only for declared optional string properties, while required, undeclared, nested, and non-string values retain their defined semantics.

**Verify only if needed:** Invoke a test tool with omitted, optional-empty, required-empty, undeclared-empty, nested-empty, and non-string arguments and inspect the received payload.

### Accepted email lacks an immediate receipt and has unbounded threading metadata

**Trigger:** An inbound email is accepted for asynchronous processing and later outbound messages derive threading headers from inbound message identifiers or reference chains.

**Inspect:** Review immediate receipt behavior, bounded waiting and failure handling, message identifier validation, reference deduplication, aggregate header limits, and generated date metadata.

**Finding:** The sender receives no prompt acceptance receipt, while repeated or oversized threading values can grow outbound headers without an application-defined bound.

**Not a finding when:** Accepted mail produces a prompt bounded receipt whose delivery failure does not invalidate acceptance, and outbound threading uses validated identifiers, deduplicated bounded references, and valid date metadata.

**Verify only if needed:** Use controlled messages with duplicate, oversized, malformed, and line-break-bearing threading values. Inspect receipt timing, emitted headers, and provider or runtime rejection behavior.

### Sandbox egress lacks a stable service User-Agent

**Trigger:** An untrusted sandbox or container sends outbound traffic through a trusted egress boundary.

**Inspect:** Review final request construction after workload headers are copied or filtered, including whether service identity is assigned independently of caller input.

**Finding:** Outbound requests have no stable service `User-Agent`, or an untrusted workload controls the value seen by providers and audit systems.

**Not a finding when:** The trusted egress boundary assigns a stable service-specific `User-Agent` and does not rely on workload-supplied identity.

**Verify only if needed:** Send synthetic sandbox traffic to a controlled echo endpoint and inspect the final `User-Agent` for absent, spoofed, and caller-supplied cases.

### Public environments grant ambient anonymous authority

**Trigger:** A public hostname or named environment synthesizes a user or service identity when no caller credential is present.

**Inspect:** Effective route exposure, authentication precedence, every capability granted to the synthetic principal, resource-spend authority, and whether a separate network or access gate actually constrains the host. Treat comments that call the environment safe or internal as claims to verify.

**Finding:** An anonymous internet request becomes an authenticated principal that can create or mutate durable state, start paid work, use shared credentials, or consume account resources.

**Not a finding when:** An independently enforced access boundary restricts the host to intended callers before synthetic identity is created, or the synthetic principal has no material authority.

**Verify only if needed:** Exercise the public hostname without credentials and enumerate the exact routes, Durable Objects, storage, providers, and spend authority the returned identity can reach.

### Every durable credential replica preserves its protection boundary

**Trigger:** A credential is decrypted for use and copied into SDK-owned rows, connection state, caches, URLs, or another durable store.

**Inspect:** Every persisted or projected copy, encryption envelope, principal and endpoint binding, rotation, deletion, and what becomes browser or model visible.

**Finding:** One owner stores an encrypted credential while another component persists the plaintext or ciphertext that can be transplanted across principals or endpoints.

**Not a finding when:** Every durable copy remains encrypted and cryptographically bound to its authorized principal and usage context, or the decrypted value exists only inside a bounded trusted operation.

**Verify only if needed:** Store a synthetic credential, enumerate every durable and projected representation, and attempt decryption after changing principal, endpoint, and purpose context.

### Credential changes do not reconcile dependent sessions and projections

**Trigger:** A credential is refreshed, revoked, rotated, or replaced while live sessions, cached tool catalogs, provider clients, or browser projections depend on it.

**Inspect:** The credential mutation, every derived client or session, cache invalidation, user-visible reconnect state, and what happens between mutation and re-establishment.

**Finding:** Durable credential state changes but a dependent client, session, tool set, or user projection remains stale, usable, or silently broken.

**Not a finding when:** Credential mutation atomically updates or invalidates every dependent authority and exposes a bounded retry or reconnect state.

**Verify only if needed:** Rotate and revoke a synthetic credential while dependent sessions are live; verify each dependent state converges or becomes visibly reconnect-required.

## Runtime-only questions

Runtime experiments require suitable tools, a non-production or otherwise approved target, and explicit user authorization. Never print secret values, probe real internal services, or mutate production data unless the user specifically authorizes that scope.

### Are metadata-free mutation requests legitimate?

Source can identify routes that accept requests with neither `Origin` nor Fetch Metadata, but it cannot decide whether required non-browser clients depend on that behavior.

**Authorized experiment:** Replay representative programmatic clients against a non-production deployment under the proposed route-specific provenance policy.

### Does the deployed role-staleness window meet revocation requirements?

Source can reveal cache TTLs and outage fallback, but only the operator can define acceptable offboarding and emergency-revocation delay.

**Authorized experiment:** Remove a test user's groups, induce an identity-service failure, and measure retained authority against the approved objective.

### Are required cryptographic roots present and legacy plaintext records absent?

Secret presence and existing durable record formats are deployment facts.

**Authorized experiment:** Inspect binding presence without printing values, exercise a synthetic encrypted record, and inspect storage metadata rather than real token contents.

### Is user-wide integration authority intentional?

Source can show cross-workspace reachability but cannot decide the intended product policy.

**Authorized experiment:** After the operator confirms that the test is safe, connect an integration in one test workspace and attempt invocation from another owned by the same test user.

### Does deployed egress resist resolver and redirect behavior?

Source cannot fully decide DNS changes, proxy behavior, or deployed redirect handling.

**Authorized experiment:** Use controlled public domains to exercise direct and redirected loopback, RFC1918, link-local and metadata addresses, alternate ports, DNS changes between checks, and DNS rebinding. Record validation at every hop; do not target real internal services.

### Can unprotected CI contexts resolve production secrets?

Branch protection, inherited CI policy, and secret-manager authorization may exist outside the repository.

**Authorized experiment:** Run dry-run resolution checks in production, staging, and feature-branch contexts, recording only success or denial.

### Are integration payload limits sufficient for deployed workloads?

Source can show configured bounds, but memory pressure, RPC limits, and model-context impact depend on runtime behavior.

**Authorized experiment:** Return progressively larger valid synthetic results in non-production while measuring rejection, memory, RPC size, and context use; stop before platform limits.

### Does any preview deployment enable development authentication bypass?

The predicate is inspectable, but deployed values and hostname routing are runtime facts.

**Authorized experiment:** Query non-secret deployment settings and exercise approved local, preview, and production-like hostnames.

### Is the credential-owning relay present on every interactive deployment?

Bindings declared in source may be missing or misconfigured at runtime.

**Authorized experiment:** In authorized staging, disable or substitute the relay and attempt each interactive mutation while confirming explicit failure and zero direct provider calls.