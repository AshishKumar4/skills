---
name: omp-session-cost-analysis
description: "Measure an OMP session's spend, prompt-cache hit rate, full context rewrites, and wait overhead across builds or model switches from transcripts and logs."
---

# OMP session cost and cache analysis

Use this skill to answer whether a harness upgrade, compaction change, or model switch raised or lowered spend, cache hit rate, or wasted waits.

## Steps

1. **Locate the session.** Main transcripts live at `~/.omp/agent/sessions/<cwd-slug>/<timestamp>_<id>.jsonl`; subagent transcripts live in the sibling directory of the same stem, one JSONL file per agent.
2. **Extract per-request rows.** Stream each JSONL line by line and extract:
   - assistant turns: timestamp, model, provider, `runtime.version`, `usage` (input, output, cacheRead, cacheWrite), recorded `usage.cost.*`, and tool call names;
   - wait calls: start, end, `useless` flag, and result metadata (`interrupted`, job statuses);
   - lifecycle events: `model_change`, `compaction`, `credential_pin`.
3. **Define period boundaries.**
   - `runtime.version` separates different OMP versions, not commits on the same version.
   - For restarts on the same version, take the process start time (`ps -o lstart= -p <pid>`) and cross-check `~/.omp/logs/omp.<date>.<pid>.log`.
4. **Compare metrics per period (slice by model and role, never lump main and subagents together):**
   - API-equivalent spend per active hour;
   - cost per million output tokens;
   - average cost per request and prompt-cache hit share (`cacheRead / (input + cacheRead + cacheWrite)`);
   - median and p90 prompt tokens per request;
   - `wait` calls per 100 requests and share of wait-only turns;
   - full context rewrites (requests writing 100K or more cache tokens).
5. **Attribute every full rewrite:**
   - gap of 1 hour or more since the previous request means cache TTL expiry;
   - prompt shrinking by 15% or more means compaction;
   - same-size rewrite with no gap means prefix invalidation or account switch. Correlate timestamps against process log lines (`Credential set aside`, `credential_pin`, manual account holds, or dynamic system-prompt/tool-list mutations).

## Pitfalls

- **Use recorded costs, never list prices.** Read `usage.cost.*` directly from the transcript; subscription-routed or cached pricing often differs from public list sheets. Calibrate any replay model so the baseline reproduces recorded spend.
- **Key rate limits by full `id`, not window.** Usage payloads can carry multiple limits with the same window duration (for example, standard weekly and per-model-family weekly caps).
- **Do not classify waits by text.** Context shaking elides old wait output; classify waits from structured `useless` and `details` fields instead.
- **Distinguish API-equivalent spend from subscription quota.** Output token counts include thinking tokens, so cost per output token is not cost per unit of completed work.
- **Run `python3 -I` for analysis scripts** so stray files in the working directory cannot shadow standard-library modules.
- **Reset, never clamp, in token-replay models.** When a real compaction shrinks context, reset the running count rather than clamping negative deltas to zero.
