# Agent product reliability

## Official baseline

Browser and UI fundamentals come from standard web-platform guidance. Use these patterns only when the target exposes the matching chat, CLI, file, attachment, feedback, or rendering surface. They cover agent-specific state, streaming, and failure interactions.

## Gaps to inspect

### Recall fallback does not fill underfull strict results

**Trigger:** Conversation or memory search uses strict all-term matching followed by relaxed partial matching.

**Inspect:** Trace result limits, fallback conditions, ranking, and deduplication across both queries.

**Finding:** Relaxed search runs only when strict search returns zero rows. A nonzero but underfull strict result leaves capacity unused and omits relevant partial matches. Strict results should remain first, followed by deduplicated ranked partials until capacity is reached.

**Not a finding when:** The product intentionally forbids partial results whenever any strict result exists, or strict search already guarantees a full result set.

**Verify only if needed:** Test a corpus that produces fewer strict matches than the requested capacity plus several relevant partial matches.

### Chat send lacks a synchronous same-turn mutex

**Trigger:** A chat turn can be submitted from buttons, keyboard handlers, automation, or multiple UI entry points.

**Inspect:** Determine whether an imperative latch is acquired before any asynchronous work. Treat reactive busy state as a UI mirror, not mutual exclusion.

**Finding:** Submission is guarded only by render-driven streaming or busy state. Two sends in the same event-loop turn can both observe the old state and proceed.

**Not a finding when:** Every send path atomically acquires the same synchronous latch before validation, state updates, or network work, and releases it on all terminal paths.

**Verify only if needed:** Invoke two send entry points synchronously and confirm that only one transport request starts.

### CLI reconnect retires resumable turn state before acknowledgment

**Trigger:** A cloud or remote CLI supports reconnecting or resuming an in-flight agent turn.

**Inspect:** Trace transport close handling, active-turn storage, replacement connection setup, resume acknowledgment binding, and failure cleanup.

**Finding:** Closing the old transport fails and removes the active turn before a replacement or resume acknowledgment can bind to it. A later acknowledgment cannot recover the deleted controller or turn state.

**Not a finding when:** Active state remains available or is transferred until a healthy replacement acknowledges the resume. Failure occurs only after resume rejection or a bounded deadline.

**Verify only if needed:** Force a disconnect while a turn is active, delay the resume acknowledgment, and inspect whether the replacement continues the original turn.

### File preview reads and decodes before binary or size gating

**Trigger:** A file browser offers text previews for local, virtual, or remote files.

**Inspect:** Follow metadata lookup, viewer dispatch, byte allocation, file reads, text decoding, binary detection, and presentation clipping.

**Finding:** The preview path reads and decodes the complete file before checking size or binary markers. Clipping the rendered text afterward does not bound I/O, allocation, or decoding cost.

**Not a finding when:** Viewer type is selected first and non-text files are excluded. Text reads are rejected by metadata size or bounded to an explicit byte range before allocation and decoding.

**Verify only if needed:** Measure read volume and memory only when the underlying file API might apply an undocumented range limit.

### Image extensions are dispatched through the text viewer

**Trigger:** File preview dispatch uses a configured collection of supported image extensions.

**Inspect:** Compare the collection type with the membership operation and trace each supported raster and vector format to its viewer.

**Finding:** A set-like extension collection is queried with an object-property ownership check instead of a membership check. Every configured image lookup fails, so image files enter the text-preview path.

**Not a finding when:** The collection and membership operation are compatible, and a representation-aware dispatcher sends supported images only to an image-capable viewer.

**Verify only if needed:** Open representative raster, animated, and vector formats when the extension collection is built dynamically.

### Stale requests can reclaim current UI state

**Trigger:** Lists, previews, rosters, or paginated views can refresh, reset, clear, navigate, or change selection while requests remain in flight.

**Inspect:** Trace request identity, generations or epochs, cancellation, state publication, loading cleanup, pagination reset, and cache clearing.

**Finding:** Older completions can publish data or clear loading state after a newer request or reset. Cleared history or pages can remain visible or reappear because publication is not restricted to the current promise and generation.

**Not a finding when:** Only the current request in the current generation may publish or clear state. Abort handling also prevents stale completion paths from mutating current state.

**Verify only if needed:** Resolve deferred requests out of order around a clear, route change, selection change, or pagination reset.

### Concurrent attachment additions share the same aggregate budget

**Trigger:** Paste, drop, picker, or conversion paths can add attachments concurrently under a total-size cap.

**Inspect:** Locate when remaining capacity is calculated, what asynchronous work follows, and whether capacity is reserved or revalidated before commit.

**Finding:** Each operation calculates remaining capacity from the same render-time attachment total, awaits conversion, and then appends. Overlapping operations can both pass validation and exceed the aggregate cap.

**Not a finding when:** Capacity is reserved atomically before asynchronous work, or each operation revalidates against current committed and reserved state immediately before append.

**Verify only if needed:** Start two additions concurrently whose individual sizes fit the original remainder but whose combined size exceeds it.

### Feedback browser coverage stops at an isolated fixture

**Trigger:** Browser tests claim to cover feedback submission.

**Inspect:** Check whether tests use the real application route, exercise the actual request boundary, await request completion, activate the terminal action, and assert modal disappearance.

**Finding:** Coverage intercepts an isolated fixture request and checks only a sent marker. It does not prove that the real application path awaits the submission or reaches the terminal closed state.

**Not a finding when:** Browser coverage traverses a real user-facing route, observes the submission result, completes the final action, and verifies that the modal is gone.

**Verify only if needed:** Run the test without fixture interception when test routing or backend substitution is not clear from configuration.

### Existing chat can appear empty before history is authoritative

**Trigger:** An existing conversation loads its first history page asynchronously.

**Inspect:** Model explicit unknown, loading, loaded-empty, loaded-nonempty, and failed states in both primary and nested conversation views.

**Finding:** Empty-conversation or conversation-start content can render before authoritative history arrives. A failed first page may also be treated as empty because a nested view suppresses the loading or error boundary.

**Not a finding when:** Empty state appears only after a successful authoritative history response with zero messages, and first-page failures remain visible and retryable.

**Verify only if needed:** Throttle and fail the first history request for an existing conversation with known messages.

### Streamed tokens rebuild the full transcript multiple times

**Trigger:** The chat UI publishes token-level streaming updates.

**Inspect:** Profile transformations that derive live message identifiers, group messages, filter transcript entries, or construct read models. Check dependency identity and memoization boundaries.

**Finding:** Every token reconstructs a full live-identifier set, then another transcript pass constructs a second set and rebuilds the complete presentation model. Per-token work grows with transcript length.

**Not a finding when:** Streaming updates preserve stable identities, update only the affected message, or reuse memoized grouping and filtering results.

**Verify only if needed:** Profile a long transcript during rapid streaming when framework-level memoization or compilation could alter the static cost.

### Independent panels fail through one all-or-nothing fan-out

**Trigger:** A dashboard or settings page loads several independent panels concurrently.

**Inspect:** Review aggregate promise handling, branch deadlines, branch-local errors, publication timing, and partial-success behavior.

**Finding:** Independent requests are combined through an all-or-nothing aggregate. One rejection discards successful panel data and blanks the whole view. Individual branch timeouts do not prevent this if the aggregate still rejects.

**Not a finding when:** Loading has a finite overall deadline, each branch converts failure into a local fallback, and successful branches can publish independently.

**Verify only if needed:** Fail one branch and stall another while allowing the remaining branches to succeed.

### Enter submits during IME composition

**Trigger:** The composer submits on Enter and supports input method editors.

**Inspect:** Check keyboard handling for native composition state, legacy composition key code `229`, and Shift+Enter behavior.

**Finding:** Enter submits without excluding active composition, which can send incomplete text when the user confirms an IME candidate.

**Not a finding when:** Submission rejects composing events and key code `229` while preserving the intended Shift+Enter newline behavior.

**Verify only if needed:** Use at least one supported IME to confirm candidate selection does not submit the message.

### Feedback screenshots ignore nested scroll positions

**Trigger:** Feedback capture converts the current DOM into a screenshot.

**Inspect:** Check the capture library's scroll-restoration defaults, clone hooks, nested scroll compensation, viewport dimensions, and cleanup on success or failure.

**Finding:** Capture runs with nested scroll restoration disabled and supplies no compensating behavior. Scrolled child containers can be captured at the wrong offsets even when the top-level viewport is correct.

**Not a finding when:** The capture engine guarantees nested scroll preservation, or the integration explicitly restores cloned child scroll positions, captures viewport dimensions, and always cleans up temporary state.

**Verify only if needed:** Capture a viewport containing multiple independently scrolled nested containers.

### Long unbroken message text can overflow its bubble

**Trigger:** User or steering messages can contain long URLs, identifiers, generated tokens, or other text without break opportunities.

**Inspect:** Check flex and grid minimum sizing on message containers plus `overflow-wrap`, word-breaking, and shrink behavior.

**Finding:** Typography styles are present, but the message container cannot reliably shrink and does not permit arbitrary wrapping. Long unbroken text can overflow the bubble or viewport.

**Not a finding when:** Relevant flex or grid children use a shrinkable minimum width and message content permits emergency wrapping, such as `overflow-wrap: anywhere`.

**Verify only if needed:** Render a long unbroken URL and a long non-URL token at narrow viewport widths.

### Mixed clipboard content loses its text portion

**Trigger:** Pasting can include files together with plain text or HTML.

**Inspect:** Trace file detection, text and HTML detection, default prevention, attachment identity deduplication, and item-list fallback behavior.

**Finding:** The handler prevents the browser's default paste whenever any file is present. Mixed file-and-text content attaches the file but discards the text or HTML portion.

**Not a finding when:** Default paste is prevented only for file-only payloads, mixed textual content is preserved, attachment identities are deduplicated, and browser-specific item-list fallback is used only when the primary file list is unavailable.

**Verify only if needed:** Exercise mixed and items-only clipboard payloads across the supported browser matrix.

### Failed Markdown images remain unexplained broken elements

**Trigger:** Markdown or direct content renders images from external, resolved, or attachment-backed sources.

**Inspect:** Check for a dedicated image renderer, resource `error` handling, resolution diagnostics, fallback state, and raw-link exposure.

**Finding:** Images render as bare elements without resource-error state. Failed loads remain broken image elements because component error boundaries do not catch image resource failures.

**Not a finding when:** A failed resolved load is replaced with a diagnostic card that explains the source or resolution failure and exposes the raw link only after the resolved image request fails.

**Verify only if needed:** Test unreachable, malformed, unauthorized, and resolution-failed image sources.

### A stalled feedback request leaves the modal permanently busy

**Trigger:** A feedback modal disables dismissal while submission is active.

**Inspect:** Trace caller cancellation, request signals, local deadlines, busy-state cleanup, error recovery, and every modal dismissal path.

**Finding:** Submission has neither cancellation nor a finite deadline while all dismissal mechanisms are disabled during busy state. A request that never settles makes the modal permanently non-dismissible.

**Not a finding when:** Submission combines caller cancellation with a bounded deadline, returns to a dismissible error state on timeout or cancellation, and cleans up busy state on every terminal path.

**Verify only if needed:** Use a request that never resolves and confirm that the modal recovers after the configured deadline.

### Remote or generated assets fail without a user-visible failure state

**Trigger:** An image, document, thumbnail, code-split chunk, or other remote asset can fail resolution, authorization, loading, or decoding.

**Inspect:** Error events, source-resolution diagnostics, fallback UI, retry ownership, accessibility text, and whether a broken element remains interactive.

**Finding:** The interface leaves a broken or empty element with no explanation, recovery action, or distinction between resolution and load failure.

**Not a finding when:** Failure becomes an explicit bounded state with useful context and an appropriate retry, fallback, or download action.

**Verify only if needed:** Force resolution, authorization, network, and decode failures separately and inspect the rendered state.

## Runtime-only questions

- Can the production recall corpus produce nonempty but underfull strict results alongside useful partial matches?
- What close, replacement, and resume-acknowledgment orderings occur in the deployed remote CLI protocol?
- What maximum file sizes can reach preview endpoints in production, including virtual and remote sources?
- Which supported browsers expose mixed file-and-text clipboard payloads through file lists, item lists, or both?
- Do supported browser and screenshot-engine combinations preserve nested scroll offsets despite configuration defaults?
- Do deployed proxies or transports impose reliable upper bounds on feedback and panel requests that otherwise have no client deadline?