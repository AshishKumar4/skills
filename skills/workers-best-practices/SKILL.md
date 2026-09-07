---
name: workers-best-practices
description: Reviews and authors Cloudflare Workers code against production best practices. Load when writing new Workers, reviewing Worker code, configuring wrangler.jsonc, or checking for Workers anti-patterns.
---

Your knowledge of Cloudflare Workers APIs, types, and configuration may be outdated. **Prefer retrieval over pre-training** for any Workers code task — writing or reviewing.

## Retrieval Sources

Fetch the **latest** versions before writing or reviewing Workers code. Do not rely on baked-in knowledge for API signatures, config fields, or binding shapes.

| Source | How to retrieve | Use for |
|--------|----------------|---------|
| Workers best practices | Fetch `https://developers.cloudflare.com/workers/best-practices/workers-best-practices/` | Canonical rules, patterns, anti-patterns |
| Workers types | `node_modules/@cloudflare/workers-types/index.d.ts`; `npx wrangler types` regenerates `Env` | API signatures, handler types, binding types |
| Wrangler config schema | `node_modules/wrangler/config-schema.json` | Config fields, binding shapes, allowed values |
| Cloudflare docs | Search tool or `https://developers.cloudflare.com/workers/` | API reference, compatibility dates/flags |

## Retrieval

Look something up when you are about to assert that an API, config field, or binding shape is wrong, or when you cannot name it from the code in front of you. Guessing and then retrieving is the wrong order; retrieving before every trivial edit is the other failure.

Read the installed versions first — `node_modules/@cloudflare/workers-types/index.d.ts` and `node_modules/wrangler/config-schema.json` are what the project actually compiles against, and `npx wrangler types` regenerates `Env` from the local config. Reach for the published package only when the installed copy lacks the symbol under review or is absent; `references/review.md` carries those steps and the fallbacks.

## Reference Documentation

- `references/rules.md` — all best practice rules with code examples and anti-patterns
- `references/review.md` — type validation, config validation, binding access patterns, review process

## Rules

One entry per rule: what to do, and the anti-pattern it flags. `references/rules.md` has the correct pattern and a code example for each.

### Configuration

- **Compatibility date** — set `compatibility_date` to today on new projects; update periodically on existing ones.
- **nodejs_compat** — enable the flag; many libraries depend on Node.js built-ins.
- **Generated types** — run `wrangler types` to generate `Env`. Flag a hand-written `Env` interface (drifts from the actual wrangler config bindings), `any` on `Env` or handler params (defeats type safety for every binding access), and `as unknown as T` double-casts (hide real type incompatibilities — fix the design).
- **Secrets** — use `wrangler secret put`. Flag hardcoded secrets in config or source: credential leak via version control.
- **wrangler.jsonc** — use JSONC config for non-secret settings; newer features are JSON-only.

### Request & response handling

- **Streaming** — stream large or unknown payloads. Flag `await response.text()` on unbounded data: memory exhaustion against the 128 MB limit.
- **waitUntil** — use `ctx.waitUntil()` for post-response work, and do not destructure `ctx`: `const { waitUntil } = ctx` loses the `this` binding and throws "Illegal invocation" at runtime.

### Architecture

- **Bindings over REST** — use in-process bindings (KV, R2, D1, Queues). Flag the Cloudflare REST API called from inside a Worker: unnecessary network hop, auth overhead, added latency.
- **Queues & Workflows** — move async/background work off the critical path.
- **Service bindings** — use service bindings for Worker-to-Worker calls, not public HTTP.
- **Hyperdrive** — always use Hyperdrive for external PostgreSQL/MySQL connections.
- **Platform base classes** — `extends`, never `implements`, on `DurableObject`, `WorkerEntrypoint` and `Workflow`: `implements` is legacy and loses `this.ctx` / `this.env`. Inside those classes the binding is `this.env.X`, not `env.X`.

### Observability

- **Logs & traces** — enable `observability` in config with `head_sampling_rate`; use structured JSON logging.

### Code patterns

- **No global request state** — never store request-scoped data in module-level variables. Flag module-level mutable variables: cross-request data leaks, stale state, I/O errors.
- **Floating promises** — every Promise must be `await`ed, `return`ed, `void`ed, or passed to `ctx.waitUntil()`. Flag a bare `fetch()` with none of those: dropped result, swallowed error.

### Security

- **Web Crypto** — use `crypto.randomUUID()` / `crypto.getRandomValues()`. Flag `Math.random()` for tokens or IDs: predictable, not cryptographically secure.
- **Timing-safe comparison** — compare secret values with `crypto.subtle.timingSafeEqual`; direct string comparison is a timing side-channel.
- **Explicit error handling** — use try/catch with structured error responses. Flag `ctx.passThroughOnException()` as error handling: it hides bugs and makes debugging impossible.

## Review Workflow

1. **Read full files** — not just diffs; context matters for binding access patterns
2. **Check types** — binding access, handler signatures, no `any`, no unsafe casts (see `references/review.md`)
3. **Check config** — compatibility_date, nodejs_compat, observability, secrets, binding-code consistency
4. **Check patterns** — streaming, floating promises, global state, serialization boundaries
5. **Check security** — crypto usage, secret handling, timing-safe comparisons, error handling
6. **Validate with tools** — `npx tsc --noEmit`, lint for `no-floating-promises`
7. **Reference rules** — see `references/rules.md` for each rule's correct pattern

## Scope

This skill covers Workers-specific best practices and code review. For related topics:

- **Durable Objects**: load the `durable-objects` skill
- **Workflows**: see [Rules of Workflows](https://developers.cloudflare.com/workflows/build/rules-of-workflows/)
- **Wrangler CLI commands**: load the `wrangler` skill

## Principles

- **Be certain.** Look up the API, config field, or pattern before flagging it, rather than flagging on recall.
- **Provide evidence.** Reference line numbers, tool output, or docs links.
- **Focus on what developers will copy.** Workers code in examples and docs gets pasted into production.
- **Correctness over completeness.** A concise example that works beats a comprehensive one with errors.
