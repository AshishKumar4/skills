# R2, snapshots, VFS, and durable storage

## Official baseline

- [Sandbox Backups API](https://developers.cloudflare.com/sandbox/api/backups/) and [backup and restore guide](https://developers.cloudflare.com/sandbox/guides/backup-restore/) cover R2-backed directory backups, restore mechanics, serialized backup/restore calls, handle persistence, expiry checks, and object cleanup.
- [Sandbox local waits and aborts](https://developers.cloudflare.com/sandbox/1-0-preview/errors/#local-waits-and-aborts) explains that a caller timeout or abort can end a wait without terminating the underlying process.
- [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/#operations-and-consistency) and the [Workers API reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) cover direct-operation consistency, per-key conditional writes, checksums, multipart operations, and cursor-based listing.
- [R2 object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/#behavior) and [bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/#notes) cover age/prefix cleanup and deletion or overwrite protection, but not application history ownership.
- [Durable Object SQLite storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) and [Durable Object rules](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/) cover transactional embedded storage and point-in-time recovery of the entire embedded database.
- [Sandbox bucket mounts](https://developers.cloudflare.com/sandbox/guides/mount-buckets/) and [R2 FUSE behavior](https://developers.cloudflare.com/containers/examples/r2-fuse-mount/) cover mount configuration and the limits of treating object storage as a POSIX filesystem.
- [Sandbox file APIs](https://developers.cloudflare.com/sandbox/api/files/#readfile) cover binary streams, while R2 accepts byte-oriented and streaming bodies.
- [R2 caching consistency](https://developers.cloudflare.com/r2/reference/consistency/#caching) and the [Workers Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) cover stale edge responses, purge mechanisms, and per-data-center cache scope.
- [Workers Vitest integration](https://developers.cloudflare.com/workers/testing/vitest-integration/) and its [fake-timer limitation](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/#fake-timers) cover local binding tests but not the recovery fault cases below.

## Gaps to inspect

### Snapshot history publication is not fenced at the final commit

- **Trigger:** Archive work can outlive its runtime generation, ownership lease, or commit deadline.
- **Inspect:** Locate the final mutation that makes the archive discoverable as a recovery point.
- **Finding:** Official R2 coverage provides strong, conditional operations per key, not an atomic archive-and-history transaction; stale or late work can publish history after ownership or the deadline has changed.
- **Not a finding when:** Current generation ownership and the commit deadline are rechecked immediately before the authoritative history mutation.
- **Verify only if needed:** Pause after upload, replace the runtime or expire the deadline, then resume; history must not reference the uploaded object.

### Backup throttling advances before a recovery point commits

- **Trigger:** Retry eligibility depends on a persisted last-backup value.
- **Inspect:** Compare the throttle mutation with archive upload, validation, ownership fencing, and history publication.
- **Finding:** The backup API defines archive creation, not the application's throttle success boundary; a failed attempt or orphan upload suppresses an otherwise valid immediate retry.
- **Not a finding when:** Only a committed recovery point advances the throttle, while diagnostic attempt timestamps have no scheduling effect.
- **Verify only if needed:** Fail upload and history publication separately and confirm both leave retry eligibility unchanged.

### Meaningful-content admission is evaluated outside the backup owner's session

- **Trigger:** Empty or scaffolding-only workspaces must not become recovery points.
- **Inspect:** Compare session ownership, the meaningful-content check, staging, archive creation, and history publication.
- **Finding:** Official backup success does not establish application-level meaningfulness; checking before ownership permits content to change between admission and capture.
- **Not a finding when:** The operation owns the backup session before evaluating meaningful content and keeps that ownership through publication.
- **Verify only if needed:** Race content creation or removal against admission and confirm the published decision matches the captured state.

### Structurally unusable state can enter completed history

- **Trigger:** Recovery depends on repository metadata, required mounts, manifests, or filesystem-hosted databases.
- **Inspect:** Find pre-publication readability, structural, and database-integrity checks.
- **Finding:** Official backup completion proves that an archive was produced, not that required application structures form a usable recovery point.
- **Not a finding when:** Required structures are validated before history publication and failed validation leaves only an unreferenced cleanup candidate.
- **Verify only if needed:** Make each required structure independently unreadable or corrupt and confirm no completed history entry appears.

### Recovery stops at the newest unusable candidate

- **Trigger:** History contains multiple completed recovery points.
- **Inspect:** Trace candidate ordering and handling of expired, missing, unreadable, corrupt, or semantically invalid archives.
- **Finding:** Official restore errors identify individual failures but do not provide a newest-to-oldest fallback policy; one bad newest entry can hide an older viable recovery point.
- **Not a finding when:** Recovery tries completed candidates newest to oldest, records or demotes failed candidates, and preserves a visible fallback or loss signal.
- **Verify only if needed:** Arrange an unusable newest archive, a missing middle archive, and a valid oldest archive; recovery must reach the oldest.

### Archive deletion ignores ownership shared across histories

- **Trigger:** Forked, copied, or otherwise related histories can reference the same archive.
- **Inspect:** Separate history-entry retirement from R2 object deletion and identify the durable ownership protocol.
- **Finding:** Lifecycle rules, locks, and direct deletion do not know which histories reference an object; rotating one history can destroy another history's live recovery point.
- **Not a finding when:** Object deletion occurs only after an atomic durable update proves that no authoritative reference remains, or each history owns an immutable copy.
- **Verify only if needed:** Reference one archive from two histories, retire one reference, restore through the other, and delete only after retiring the final reference.

### Restore success lacks application postconditions

- **Trigger:** Restore or extraction can return success before the target is ready for use.
- **Inspect:** Locate checks for expected manifests, required files, database readability, service reconciliation, and readiness publication.
- **Finding:** Official restore success describes the platform operation, not application-level recoverability; an unreadable or incomplete target can be marked ready.
- **Not a finding when:** Readiness follows target validation and all required reconciliation, with failures preventing promotion.
- **Verify only if needed:** Supply structurally invalid bytes or simulate successful extraction into an incomplete target and confirm readiness remains false.

### A restore timeout can leave an overlapping writer

- **Trigger:** A caller deadline can expire while restore work continues in the runtime.
- **Inspect:** Distinguish timeouts that only abandon a wait from timeouts that prove the underlying writer stopped.
- **Finding:** Official guidance warns that local waits may end without killing work but does not define backup-specific containment; retrying on the same runtime can overlap two destination writers.
- **Not a finding when:** A timeout with possible writer continuation invalidates and destroys that runtime before retry, while validation-only timeouts preserve a healthy runtime.
- **Verify only if needed:** Use a controlled restore that ignores caller cancellation and confirm no retry starts against the same runtime identity.

### Filesystem-hosted SQLite restore ignores committed WAL state

- **Trigger:** A SQLite database stored in a sandbox filesystem can operate in WAL mode.
- **Inspect:** Examine archive contents, checkpoint assumptions, sidecar handling, import method, and post-restore integrity checks.
- **Finding:** Durable Object PITR covers embedded Durable Object SQLite only; copying a filesystem database's main file can omit committed `-wal` state.
- **Not a finding when:** Filesystem SQLite recovery is WAL-aware and validates committed rows and integrity after restore; embedded Durable Object SQLite uses its platform recovery mechanism instead.
- **Verify only if needed:** Commit rows while WAL state remains relevant, snapshot and restore, then compare rows and integrity without relying on an unrelated checkpoint.

### SQL subtree mutation interprets path characters as patterns

- **Trigger:** Rename or recursive delete selects path-keyed descendants using SQL prefix matching.
- **Inspect:** Examine separator boundaries, sibling prefixes, collation, and handling of `%` and `_`.
- **Finding:** Official SQL transactions do not define VFS path semantics; an unescaped `LIKE` or ambiguous prefix can mutate unrelated sibling trees.
- **Not a finding when:** Descendants are selected by a literal, separator-aware range or an equivalently proven escaped predicate under a compatible collation.
- **Verify only if needed:** Exercise sibling prefixes and directory names containing `%` and `_`, then compare every unaffected row and chunk.

### Compound SQLite VFS mutation is only partially transactional

- **Trigger:** Chunked writes, rename, or recursive delete span multiple SQL statements.
- **Inspect:** Trace destination removal, source selection, chunk writes, metadata updates, source removal, and the enclosing transaction.
- **Finding:** Platform transaction primitives do not make an application mutation atomic unless every constituent statement shares one rollback boundary; failures can expose partial chunks or duplicate or missing paths.
- **Not a finding when:** The complete logical mutation commits as either the before-state or after-state.
- **Verify only if needed:** Inject failure after each statement and reopen storage; no intermediate state may be observable.

### VFS normalization can change storage authority

- **Trigger:** Callers may supply mount paths, bare paths, runtime paths, VFS URLs, external URLs, or conflicting address fields.
- **Inspect:** Identify the single normalization point, scheme policy, traversal rejection, mount selection, and precedence rules.
- **Finding:** Official mount documentation defines mount behavior, not an application VFS grammar; divergent resolvers can route one logical path to different authorities or allow encoded traversal and external schemes into VFS routing.
- **Not a finding when:** One resolver produces one canonical address, rejects escapes and unsupported schemes, and cannot infer a different tenant or mount from equivalent inputs.
- **Verify only if needed:** Table-test equivalent paths, encoded traversal, conflicting fields, unsupported schemes, and explicit versus inferred mounts.

### Remote operational failures collapse into absence

- **Trigger:** A remote adapter returns exact reads, metadata, or directory results through thrown errors or resolved result objects.
- **Inspect:** Trace successful empty results, exact not-found, permission denial, timeout, transport failure, and non-throwing failed results.
- **Finding:** Official APIs define their result forms but not the adapter's application taxonomy; broad fallback to `null`, empty lists, or stale data can erase live metadata or conceal an outage.
- **Not a finding when:** Only exact not-found maps to absence, successful empty results remain authoritative, and every operational failure propagates as failure.
- **Verify only if needed:** Inject each outcome independently and confirm reconciliation never treats operational failure as empty authoritative state.

### Shared storage keys accidentally include workspace identity

- **Trigger:** A shared mount is intended to expose one tenant's artifacts across multiple workspaces.
- **Inspect:** Trace tenant selection, key construction, path translation, and provenance metadata at the mount boundary.
- **Finding:** Official mount documentation does not define application tenancy; including a workspace storage prefix in the byte namespace creates different shared roots for the same tenant.
- **Not a finding when:** All authorized workspaces resolve to the same tenant-rooted object identity and workspace identity remains policy or provenance metadata.
- **Verify only if needed:** Use deterministic key tests to show equivalent tenant paths from two workspaces resolve to the same remote object identity.

### Correct pagination still materializes an unbounded namespace

- **Trigger:** Listing, cleanup, migration, or reconciliation can visit an arbitrarily large object or VFS namespace.
- **Inspect:** Determine whether pages are processed and discarded or accumulated into one collection.
- **Finding:** Official cursor guidance prevents skipped pages but does not impose an application memory or work budget; retaining every page can exhaust Worker memory or execution time.
- **Not a finding when:** Processing is page-bounded, resumable where necessary, and does not retain the full namespace.
- **Verify only if needed:** Run against a namespace larger than the expected memory budget and observe bounded resident data and resumable progress.

### Implicit root traversal enters an expensive remote mount

- **Trigger:** Recursive operations begin at a VFS root containing local and RPC- or FUSE-backed mounts.
- **Inspect:** Compare traversal behavior for an implicit root with an explicitly named remote mount.
- **Finding:** Official mount behavior does not define traversal policy; a generic root walk can unexpectedly fan out into remote storage and exceed latency, request, or CPU budgets.
- **Not a finding when:** Implicit traversal excludes designated expensive mounts and an explicit mount path is required to opt in.
- **Verify only if needed:** Compare backend calls for implicit-root and explicit-mount traversal over the same tree.

### Binary transfers lack an end-to-end byte invariant

- **Trigger:** Archives or arbitrary files cross runtime files, JSON or RPC boundaries, Durable Objects, R2, or downloads.
- **Inspect:** Trace string decoding, base64 contracts, buffering, streams, database blobs, supplied checksums, and retrieval verification.
- **Finding:** Official APIs support binary bodies and checksums but do not prove byte equality across the complete application path; accidental text conversion or unbounded buffering can corrupt or prevent recovery.
- **Not a finding when:** Bytes remain byte-oriented end to end, buffering is bounded, and any required integrity guarantee is checked against a trusted content digest rather than multipart-sensitive ETag equality.
- **Verify only if needed:** Round-trip invalid UTF-8, zero bytes, all byte values, and large incompressible content while comparing lengths and trusted digests at each durable boundary.

### Cache publication is not gated by authoritative revision

- **Trigger:** The same path can be overwritten remotely while requests or isolates hold cached or in-flight results.
- **Inspect:** Examine content, stat, directory, list, and detail cache keys; parent revisions; explicit historical reads; and publication ordering between concurrent requests.
- **Finding:** Official cache controls provide expiry, ETags, and purge primitives but no application generation protocol; a stale request can publish after a newer write or invalidate only part of the cache surface.
- **Not a finding when:** Current-version publication is conditional on the authoritative revision still being current, every dependent surface changes with that revision, and historical or encrypted reads cannot alias mutable current entries.
- **Verify only if needed:** Delay stale request A, complete mutation and request B, then release A; no cache or ownership state may regress to A's revision.

### Authenticated file uploads are fully buffered before application bounds apply

**Trigger:** An authenticated file upload accepts a request body that may be large or lacks a trustworthy declared length.

**Inspect:** Trace declared-length validation, request-body buffering, stream limits, RPC transfer, and later VFS chunking.

**Finding:** The complete body is materialized and transferred as one in-memory byte value before an application-enforced bound applies. Authentication, platform ceilings, and chunking after transfer do not prevent memory pressure at the initial boundary.

**Not a finding when:** Declared size is validated and the body is consumed as a bounded stream before full materialization or RPC transfer.

**Verify only if needed:** Send oversized, undeclared-length, and slowly streamed bodies and confirm rejection occurs before memory use or transfer exceeds the application bound.

### Fallback rename and recursive delete expose partial mutations

**Trigger:** A storage provider lacks an atomic rename or recursive-delete operation, so the adapter composes the mutation from individual writes and deletions.

**Inspect:** Trace destination creation, source removal, descendant enumeration, per-child deletion, failure handling, and rollback or staging behavior.

**Finding:** A later failure can leave both source and destination names after rename, or a partially removed directory tree after recursive delete, while the generic operation reports only the terminal error.

**Not a finding when:** Unsupported atomic mutations fail closed, use a provider-native atomic operation, or use a staged protocol that exposes only the complete before-state or after-state.

**Verify only if needed:** Inject failure after destination creation and after each descendant deletion, then reopen storage and confirm no duplicate rename state or partially deleted tree is visible.

### Snapshot-chain rotation removes every older restore generation

**Trigger:** Recovery uses a current base-and-delta generation while superseded generations are deleted during rotation.

**Inspect:** Determine how many complete generations remain recoverable after publication and whether recovery can move to an older generation when any current layer is missing or corrupt.

**Finding:** Retaining only the current generation makes current-layer loss unrecoverable even if earlier generations were previously valid. Candidate fallback logic cannot help when rotation has already removed every older candidate.

**Not a finding when:** A bounded set of independently recoverable generations remains available, suspect current generations are recorded or demoted, and recovery can continue to an older complete generation.

**Verify only if needed:** Publish multiple generations, corrupt or remove a layer from the newest generation, and confirm recovery reaches an older complete generation without reconstructing it from the damaged chain.

### Content-addressed attachment reuse trusts path existence without byte identity

**Trigger:** Attachment spill storage derives a reusable path from a non-cryptographic hash and file attributes such as extension.

**Inspect:** Trace digest strength, size handling, collision behavior, existing-path checks, byte verification, and write-skipping decisions.

**Finding:** An existing path is treated as proof that the intended bytes are already stored. A hash collision can substitute unrelated pre-existing content.

**Not a finding when:** Reuse requires a collision-resistant content digest plus size verification, with stored bytes verified when the namespace or threat model requires it.

**Verify only if needed:** Create two distinct payloads that map to the same derived spill path and confirm the second payload cannot silently resolve to the first payload's bytes.

### R2 filesystem mounts omit lower-level timeout and retry bounds

**Trigger:** Production storage attaches an R2-backed filesystem mount that performs network connections, reads, writes, parallel requests, and retries.

**Inspect:** Examine effective mount options for connection timeout, read and write timeout, concurrency limits, retry count, and retry backoff.

**Finding:** Missing lower-level bounds allow mount operations and retry amplification to outlive request deadlines or hold runtime resources for an indeterminate period.

**Not a finding when:** The deployed mount has explicit finite connection, read, write, concurrency, and retry limits aligned with the operation deadline and recovery policy.

**Verify only if needed:** Delay connection establishment and data transfer, induce retryable failures, and measure whether each lower-level operation settles within its configured bound independently of the caller deadline.

### Directory listing serially stats children and fails on one child error

**Trigger:** A directory adapter lists child names and then performs a separate metadata lookup for each child.

**Inspect:** Check whether the backend already returns type and size, whether child metadata requests run serially, and whether one failed child lookup rejects the complete listing.

**Finding:** Per-child serial metadata calls create latency proportional to directory size, and one transient or inaccessible child can make every otherwise valid entry unavailable.

**Not a finding when:** Listing consumes metadata already supplied by the backend, or bounded metadata lookups isolate individual child failures under an explicit partial-result policy.

**Verify only if needed:** List a large directory while delaying metadata calls and failing one child lookup; confirm latency remains bounded and unaffected entries remain available according to the documented result semantics.

### Backup exclusions omit non-regenerable state

**Trigger:** Snapshot, archive, or migration code excludes paths or file classes to reduce size or latency.

**Inspect:** Every exclusion and the consumer that would rebuild it. Check repository metadata, worktrees, local databases, unpushed state, generated manifests, and application control files. A label such as cache or build output is not proof of regenerability.

**Finding:** Restore produces files that look complete while omitting state that cannot be reconstructed from another durable authority or that a later recovery, rollback, or release operation requires.

**Not a finding when:** The excluded state is reproducible from retained durable inputs and restore explicitly rebuilds and verifies it before readiness.

**Verify only if needed:** Create unique state in each excluded class, restore into an empty runtime, and prove either byte/semantic preservation or deterministic reconstruction before dependent operations run.

## Runtime-only questions

Repository source cannot establish these deployed premises. Propose the experiment first and run it only with suitable tools and explicit authorization for the target environment and mutations.

### Does the deployed binding reach the intended R2 bucket?

- **Premise source cannot decide:** Generated or repository configuration does not prove the binding currently installed in the target deployment.
- **Experiment:** Create a uniquely namespaced canary through the backup path, read it through the restore path, remove it through the same binding, and check only approved alternative bindings for accidental presence.
- **Gate:** Require authorization for the environment, object namespace, cross-binding checks, and cleanup.

### Can restore continue writing after the caller times out?

- **Premise source cannot decide:** The effective cancellation behavior depends on the deployed runtime and restore implementation.
- **Experiment:** In an isolated runtime, make restore continue beyond the caller deadline and observe whether writes persist and runtime destruction precedes retry.
- **Gate:** Require fault-injection tools and authorization for destructive runtime replacement.

### Is lower-level archive or mount work bounded independently of the request deadline?

- **Premise source cannot decide:** An outer timeout does not prove that a FUSE, RPC, or archive operation settles or cancels.
- **Experiment:** Delay the lower operation and measure settlement independently of the caller deadline.
- **Gate:** Require a non-production target or fault adapter and authorization to alter storage latency.

### Does the deployed shared mount enforce the intended tenant boundary?

- **Premise source cannot decide:** Static key construction does not prove deployed credentials, routing, or tenant mapping.
- **Experiment:** Write a namespaced artifact from one authorized workspace and resolve it from another authorized workspace for the same tenant, comparing remote object and version identity before cleanup.
- **Gate:** Require authorization for both workspaces, cross-workspace access, metadata inspection, and deletion.

### Do authoritative revisions invalidate caches across runtimes and data centers?

- **Premise source cannot decide:** Source can show a revision protocol but not deployed propagation timing or cache configuration.
- **Experiment:** Warm relevant cache surfaces in one runtime, mutate through another, and observe revision changes and subsequent reads without relying solely on fake timers.
- **Gate:** Require authorization to mutate a disposable artifact and inspect cache or revision metadata across runtimes.

### What archive integrity guarantee is operationally required?

- **Premise source cannot decide:** Only the user can decide whether structural readability, accidental-corruption detection, or authenticated integrity is required.
- **Experiment:** After the requirement is stated, apply controlled corruption to disposable archives, including corruption that preserves basic structure, and run normal validation.
- **Gate:** Require an explicit integrity requirement, disposable objects, suitable corruption tools, and authorization for destructive testing.