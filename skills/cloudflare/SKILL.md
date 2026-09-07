---
name: cloudflare
description: Cloudflare platform router - Workers, Pages, storage (KV, D1, R2), AI (Workers AI, Vectorize, AI Gateway), feature flags, networking, security, and infrastructure-as-code. Use for any Cloudflare development task to find the right product and its reference.
---

# Cloudflare Platform Skill

Consolidated skill for building on the Cloudflare platform. Use decision trees below to find the right product, then load detailed references.

Your knowledge of Cloudflare APIs, types, limits, and pricing may be outdated. **Prefer retrieval over pre-training** — the references in this skill are starting points, not source of truth.

## Retrieval Sources

Fetch the **latest** information before citing specific numbers, API signatures, or configuration options. Do not rely on baked-in knowledge or these reference files alone.

| Source | How to retrieve | Use for |
|--------|----------------|---------|
| Cloudflare docs | Cloudflare docs search tool if you have one, else `https://developers.cloudflare.com/` | Limits, pricing, API reference, compatibility dates/flags |
| Workers types | `node_modules/@cloudflare/workers-types/index.d.ts`, or `npm pack @cloudflare/workers-types` when it is absent | Type signatures, binding shapes, handler types |
| Wrangler config schema | `node_modules/wrangler/config-schema.json` | Config fields, binding shapes, allowed values |
| Product changelogs | `https://developers.cloudflare.com/changelog/` | Recent changes to limits, features, deprecations |

When a reference file and the docs disagree, **trust the docs**. This is especially important for: numeric limits, pricing tiers, type signatures, and configuration options.

## Quick Decision Trees

### "I need feature flags"

```
Need feature flags?
└─ Feature toggles, targeting rules, percentage rollouts → flagship/
   ├─ Evaluate in Workers → Flagship binding (env.FLAGS)
   ├─ Evaluate in Node.js / browser → OpenFeature SDK (@cloudflare/flagship)
   └─ Manage flags via API → Flagship REST API
```

### "I need to run code"

```
Need to run code?
├─ Serverless functions at the edge → workers/
├─ Full-stack web app with Git deploys → pages/
├─ Stateful coordination/real-time → durable-objects/
├─ Long-running multi-step jobs → workflows/
├─ Run containers → containers/
├─ Multi-tenant (customers deploy code) → workers-for-platforms/
├─ Scheduled tasks (cron) → cron-triggers/
├─ Lightweight edge logic (modify HTTP) → snippets/
├─ Process Worker execution events (logs/observability) → tail-workers/
└─ Optimize latency to backend infrastructure → smart-placement/
```

### "I need to store data"

```
Need storage?
├─ Key-value (config, sessions, cache) → kv/
├─ Relational SQL → d1/ (SQLite) or hyperdrive/ (existing Postgres/MySQL)
├─ Object/file storage (S3-compatible) → r2/
├─ Versioned file trees (repos, build outputs, checkpoints) → artifacts/
├─ Message queue (async processing) → queues/
├─ Vector embeddings (AI/semantic search) → vectorize/
├─ Strongly-consistent per-entity state → durable-objects/ (DO storage)
├─ Secrets management → secrets-store/
├─ Streaming ETL to R2 → pipelines/
└─ Persistent cache (long-term retention) → cache-reserve/
```

### "I need AI/ML"

```
Need AI?
├─ Run inference (LLMs, embeddings, images) → workers-ai/
├─ Vector database for RAG/search → vectorize/
├─ Build stateful AI agents → agents-sdk/
├─ Gateway for any AI provider (caching, routing) → ai-gateway/
└─ AI-powered search widget → ai-search/
```

### "I need networking/connectivity"

```
Need networking?
├─ Expose local service to internet → tunnel/
├─ TCP/UDP proxy (non-HTTP) → spectrum/
├─ WebRTC TURN server → turn/
├─ Private network connectivity → network-interconnect/
├─ Optimize routing → argo-smart-routing/
├─ Optimize latency to backend (not user) → smart-placement/
└─ Real-time video/audio → realtimekit/ or realtime-sfu/
```

### "I need security"

```
Need security?
├─ Web Application Firewall → waf/
├─ DDoS protection → ddos/
├─ Bot detection/management → bot-management/
├─ API protection → api-shield/
├─ CAPTCHA alternative → turnstile/
└─ Credential leak detection → waf/ (managed ruleset)
```

### "I need media/content"

```
Need media?
├─ Image optimization/transformation → images/
├─ Video streaming/encoding → stream/
├─ Browser automation/screenshots → browser-rendering/
└─ Third-party script management → zaraz/
```

### "I need analytics/metrics data"

```
Need analytics?
├─ Query across all Cloudflare products (HTTP, Workers, DNS, etc.) → graphql-api/
├─ Custom high-cardinality metrics from Workers → analytics-engine/
├─ Client-side (RUM) performance data → web-analytics/
├─ Workers Logs and real-time debugging → observability/
└─ Raw logs (Logpush to external tools) → Cloudflare docs
```

### "I need infrastructure-as-code"

```
Need IaC? → pulumi/ (Pulumi), terraform/ (Terraform), or api/ (REST API)
```

## Product Index

Every product lives at `references/<slug>/`, holding `README.md`, `api.md`, `configuration.md`, `patterns.md` and `gotchas.md` (a few carry extras such as `testing.md` or `troubleshooting.md`).

- **Compute & runtime** — workers, pages, pages-functions, durable-objects, workflows, containers, workers-for-platforms, cron-triggers, tail-workers, snippets, smart-placement
- **Storage & data** — kv, d1, r2, artifacts, queues, hyperdrive, do-storage, secrets-store, pipelines, r2-data-catalog, r2-sql
- **AI & machine learning** — workers-ai, vectorize, agents-sdk, ai-gateway, ai-search
- **Networking & connectivity** — tunnel, spectrum, turn, network-interconnect, argo-smart-routing, workers-vpc
- **Security** — waf, ddos, bot-management, api-shield, turnstile
- **Media & content** — images, stream, browser-rendering, zaraz
- **Real-time communication** — realtimekit, realtime-sfu
- **Developer tools** — wrangler, miniflare, c3, observability, graphql-api, analytics-engine, web-analytics, sandbox, workerd, workers-playground
- **Infrastructure as code** — pulumi, terraform, api
- **Other services** — flagship, email-routing, email-workers, static-assets, bindings, cache-reserve

### Products with a standalone skill

Five of these also have their own skill, which is the entrypoint to prefer — it is scoped to that product and carries its own references:

| Product | Load this skill instead | Reference tree here |
|---------|------------------------|---------------------|
| Agents SDK | `agents-sdk` | `references/agents-sdk/` |
| Durable Objects | `durable-objects` | `references/durable-objects/`, `references/do-storage/` |
| Sandbox | `sandbox-sdk` | `references/sandbox/` |
| Wrangler CLI | `wrangler` | `references/wrangler/` |
| Email sending & routing | `cloudflare-email-service` | `references/email-routing/`, `references/email-workers/` |

The trees above stay as the deeper platform notes for those products. Two documents on one product can disagree; when they do, the retrieval rule at the top of this file applies — trust the docs.
