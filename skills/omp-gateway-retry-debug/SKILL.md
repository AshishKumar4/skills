---
name: omp-gateway-retry-debug
description: "Diagnose oh-my-pi AI Gateway 401/429/retry failures: check stored credential validity, trace fallback chain resolution, tune retry settings"
disable-model-invocation: true
---

# oh-my-pi AI Gateway retry/fallback debugging

## Symptoms
- `401 AiGatewayError code 2009 Unauthorized` on requests through `gateway.ai.cloudflare.com`
- Unexpected model in `Warning: Fallback: X -> Y` (Y not in configured chains)
- `Retry failed after N attempts: Provider requested Xms wait, exceeds retry.maxDelayMs`

## Where things live
- Config: `~/.omp/agent/config.yml` (modelRoles, retry.*, retry.fallbackChains)
- Custom models: `~/.omp/agent/models.yml` (provider baseUrl, api, auth, model list)
- Credentials: `~/.omp/agent/agent.db` → table `auth_credentials` (JSON in `data.key`)
- Session events: `~/.omp/logs/omp.YYYY-MM-DD.*.log` (grep "agent turn ended with provider error")
- Source: `~/oh-my-pi/packages/coding-agent/src/session/turn-recovery.ts` and `retry-fallback-chains.ts`

## 401 code 2009 diagnosis
1. List stored credentials: `sqlite3 ~/.omp/agent/agent.db "SELECT id, provider, credential_type, datetime(updated_at,'unixepoch') FROM auth_credentials WHERE provider LIKE '%cloudflare%';"`
2. Extract token: `SELECT json_extract(data,'$.key') FROM auth_credentials WHERE id=N` — may be a plain string or JSON `{"token","accountId","gatewayId"}`.
3. Verify each against `https://api.cloudflare.com/client/v4/user/tokens/verify` with `Authorization: Bearer <token>`.
4. OMP rotates credentials per request/session. One invalid token among several = intermittent 401s until rotation lands on the valid one. Fix: `omp auth` to remove invalid tokens; keep only valid ones.
5. Reproduce gateway auth state directly: `curl -X POST https://gateway.ai.cloudflare.com/v1/<account>/<gateway>/anthropic/v1/messages` — code 2009 with no token = gateway requires auth (normal); same error WITH token = token rejected.

## Fallback chain resolution (why an unexpected model appeared)
Chain key resolution order in `resolveRetryFallbackChainKey`:
1. Exact `provider/model-id` key
2. Longest matching `provider/*` wildcard
3. Hinted role, then role keys whose assigned model matches the failing model (`selectorMatchesCurrent` compares base selectors — a role key matches if its PRIMARY model equals the failing model)
4. `default` chain

Gotcha: if role A and role B both assign the same model, and only role A has a chain, failing on role B still walks to role A's chain via step 3. Fix: add a model-keyed chain (`provider/model-id:`) for the failing model — model keys beat role keys.

## Retry settings (config.yml `retry:` group)
- `maxRetries` (default 10): attempts per model
- `baseDelayMs` (default 500): backoff start
- `maxDelayMs` (default 300000): fail-fast ceiling. TurnRecovery aborts (by design) when provider retry-after exceeds this and no credential/model switch is available. Cannot bypass for multi-hour waits.
- A 429 with `retry-after` ~172509000ms from AI Gateway = "Wholesale Rate limited" (code 2018): gateway-level quota. Only fix is waiting or raising gateway limits.
