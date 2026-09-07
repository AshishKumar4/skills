---
name: wrangler
description: Cloudflare Workers CLI. Load before running wrangler commands, editing wrangler.jsonc, or wiring a binding to a Cloudflare resource.
---

# Wrangler CLI

Your knowledge of Wrangler CLI flags, config fields, and subcommands may be outdated. **Prefer retrieval over pre-training** for any Wrangler task.

## Retrieval Sources

Fetch the **latest** information before writing or reviewing Wrangler commands and config. Do not rely on baked-in knowledge for CLI flags, config fields, or binding shapes.

| Source | How to retrieve | Use for |
|--------|----------------|---------|
| Wrangler docs | `https://developers.cloudflare.com/workers/wrangler/` | CLI commands, flags, config reference |
| Wrangler config schema | `node_modules/wrangler/config-schema.json` | Config fields, binding shapes, allowed values |
| Cloudflare docs | Search tool or `https://developers.cloudflare.com/workers/` | API reference, compatibility dates/flags |

## Install

```bash
wrangler --version  # Requires v4.x+
```

If Wrangler is missing: `npm install -D wrangler@latest`. Prefer Wrangler over hand-constructed API requests.

## Key Guidelines

- **Use `wrangler.jsonc`**: prefer JSON config over TOML — newer features are JSON-only. Version-control it as the source of truth for Worker config.
- **Set `compatibility_date`**: today's date on a new project; review and bump it periodically on an existing one. Check https://developers.cloudflare.com/workers/configuration/compatibility-dates/
- **Generate types after config changes**: run `wrangler types`, and run it in CI so a binding mismatch fails the build.
- **Local dev defaults to local storage**: bindings use local simulation unless `remote: true`.
- **Use environments for staging/prod**: define `env.staging` and `env.production` in config.
- **Use `.dev.vars` for local secrets**: never commit secrets to config.
- **Omit resource IDs to auto-provision**: Wrangler creates the resource on deploy.
- **Validate before a risky deploy**: `wrangler dev` with local bindings first, then `wrangler deploy --dry-run`.
- **Never embed secrets in commands**: use the interactive prompt (`wrangler secret put`), file-based input (`wrangler secret bulk`), or secure CI environment variables. Never echo, log, or pass secret values as CLI arguments.

## Quick Start: New Worker

```bash
# Initialize new project
npx wrangler init my-worker

# Or with a framework
npx create-cloudflare@latest my-app
```

## Quick Reference: Core Commands

| Task | Command |
|------|---------|
| Start local dev server | `wrangler dev` |
| Deploy to Cloudflare | `wrangler deploy` |
| Deploy dry run | `wrangler deploy --dry-run` |
| Generate TypeScript types | `wrangler types` |
| Profile Worker startup time | `wrangler check startup` |
| View live logs | `wrangler tail` |
| Delete Worker | `wrangler delete` |
| Auth status | `wrangler whoami` |
| Read config reference | `wrangler docs configuration` |

---

## Configuration (wrangler.jsonc)

### Minimal Config

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "my-worker",
  "main": "src/index.ts",
  "compatibility_date": "<today's date, YYYY-MM-DD>"
}
```

### Worker-Level Fields

```jsonc
{
  "compatibility_flags": ["nodejs_compat"],

  // Environment variables
  "vars": {
    "ENVIRONMENT": "production"
  },

  // Durable Objects
  "durable_objects": {
    "bindings": [
      { "name": "COUNTER", "class_name": "Counter" }
    ]
  },

  // Cron triggers
  "triggers": {
    "crons": ["0 * * * *"]
  },

  // Environments
  "env": {
    "staging": {
      "name": "my-worker-staging",
      "vars": { "ENVIRONMENT": "staging" }
    }
  }
}
```

Per-resource binding shapes (KV, R2, D1, Vectorize, Hyperdrive, Workers AI, Queues, Workflows, Pipelines, Secrets Store) live in the product reference for that resource — see [Per-Resource Commands](#per-resource-commands). `node_modules/wrangler/config-schema.json` is the authoritative field list.

### Generate Types from Config

```bash
# Generate worker-configuration.d.ts
wrangler types

# Custom output path
wrangler types ./src/env.d.ts

# Check types are up to date (CI)
wrangler types --check
```

---

## Local Development

### Start Dev Server

```bash
# Local mode (default) - uses local storage simulation
wrangler dev

# With specific environment
wrangler dev --env staging

# Force local-only (disable remote bindings)
wrangler dev --local

# Remote mode - runs on Cloudflare edge (legacy)
wrangler dev --remote

# Custom port
wrangler dev --port 8787

# Live reload for HTML changes
wrangler dev --live-reload

# Test scheduled/cron handlers
wrangler dev --test-scheduled
# Then visit: http://localhost:8787/__scheduled
```

### Remote Bindings for Local Dev

Use `remote: true` in binding config to connect to real resources while running locally:

```jsonc
{
  "r2_buckets": [
    { "binding": "BUCKET", "bucket_name": "my-bucket", "remote": true }
  ],
  "ai": { "binding": "AI", "remote": true },
  "vectorize": [
    { "binding": "INDEX", "index_name": "my-index", "remote": true }
  ]
}
```

**Recommended remote bindings**: AI (required), Vectorize, Browser Rendering, mTLS, Images.

### Local Secrets

Create `.dev.vars` for local development secrets:

```
API_KEY=local-dev-key
DATABASE_URL=postgres://localhost:5432/dev
```

---

## Deployment

### Deploy Worker

```bash
# Deploy to production
wrangler deploy

# Deploy specific environment
wrangler deploy --env staging

# Dry run (validate without deploying)
wrangler deploy --dry-run

# Keep dashboard-set variables
wrangler deploy --keep-vars

# Minify code
wrangler deploy --minify
```

### Manage Secrets

> **Security**: Never pass secret values as command arguments or pipe them via `echo`.
> Use the interactive prompt (preferred), pipe from a file, or use `secret bulk`.
> Never output, log, or hardcode secret values in commands.

```bash
# Set secret — interactive prompt (preferred, wrangler will ask for the value securely)
wrangler secret put API_KEY

# Set secret from a file (useful for PEM keys, CI environments)
wrangler secret put PRIVATE_KEY < path/to/private-key.pem

# List secrets
wrangler secret list

# Delete secret
wrangler secret delete API_KEY

# Bulk secrets from JSON file (do not commit this file to version control)
wrangler secret bulk secrets.json
```

### Versions and Rollback

```bash
# List recent versions
wrangler versions list

# View specific version
wrangler versions view <VERSION_ID>

# Rollback to previous version
wrangler rollback

# Rollback to specific version
wrangler rollback <VERSION_ID>
```

---

## Observability

### Tail Logs

```bash
# Stream live logs
wrangler tail

# Tail specific Worker
wrangler tail my-worker

# Filter by status
wrangler tail --status error

# Filter by search term
wrangler tail --search "error"

# JSON output
wrangler tail --format json
```

### Config Logging

```jsonc
{
  "observability": {
    "enabled": true,
    "head_sampling_rate": 1
  }
}
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `command not found: wrangler` | Install: `npm install -D wrangler` |
| Auth errors | Run `wrangler login` |
| Startup time limit exceeded | Run `wrangler check startup` to profile startup and generate CPU profiles |
| Type errors after config change | Run `wrangler types` |
| Local storage not persisting | Check `.wrangler/state` directory |
| Binding undefined in Worker | Verify binding name matches config exactly |

---

## Per-Resource Commands

Load the reference for the resource you are working on; each carries its create/list/delete commands and its `wrangler.jsonc` binding shape.

| Resource | Reference |
|----------|-----------|
| KV | [references/kv.md](references/kv.md) |
| R2 | [references/r2.md](references/r2.md) |
| D1 (incl. migrations, export) | [references/d1.md](references/d1.md) |
| Vectorize | [references/vectorize.md](references/vectorize.md) |
| Hyperdrive | [references/hyperdrive.md](references/hyperdrive.md) |
| Workers AI | [references/workers-ai.md](references/workers-ai.md) |
| Queues | [references/queues.md](references/queues.md) |
| Containers & registries | [references/containers.md](references/containers.md) |
| Workflows | [references/workflows.md](references/workflows.md) |
| Pipelines | [references/pipelines.md](references/pipelines.md) |
| Secrets Store | [references/secrets-store.md](references/secrets-store.md) |
| Pages | [references/pages.md](references/pages.md) |
| Local testing (vitest-pool-workers) | [references/testing.md](references/testing.md) |
