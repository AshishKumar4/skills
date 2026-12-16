# Twice-daily whole-codebase audit brief (5 reviewers max)

Run on a fixed cadence (for example, 06:00 and 18:00 UTC) against a pinned immutable snapshot of `main` to catch structural drift, semantic duplicates, spec departures, and test bloat that diff-only reviews miss.

## Step 1: pin read-only worktrees (Main)

Never point reviewers at a live working tree where lanes or deploys write:

```bash
SHA=$(git -C <repo> rev-parse --short=10 origin/main)
git -C <repo> worktree add --detach <worktrees>/audit-main-$SHA $SHA
```

Remove the previous audit's detached worktree first. Never place worktrees in `/tmp`.

## Step 2: collect one shared evidence packet (Main)

Save in `<scratch>/audit-<date>-<am|pm>/`:

- `git diff --numstat <prev-audit-sha>..<new-sha>` and `git log --format='%h %s' <prev-audit-sha>..<new-sha>`.
- One `rg` census across `src/` and `tests/`: broad `except`, lint/type suppressions (`noqa`, `type: ignore`, `as any`), `cast(`, `skip`/`xfail`, `retry`/`fallback` in `src/`, string/regex assertions in `tests/`, and `TODO`/`FIXME`/`HACK`.

## Step 3: launch 4 area reviewers in one parallel call

Cap the entire audit at **5 reviewers total** (4 area reviewers + 1 independent validator):

| Prefix | Area | Focus |
|---|---|---|
| `KAM` | Core / performance / hot paths | Algorithms, kernels/lowering, resource derivations, banned guards/caps, default-mode perf taxes |
| `PAM` | Product / runtime / APIs | Core user workflows, state/checkpoint lifecycles, public API contracts, silent config drops |
| `TAM` | Platform / CI / tooling / tests | Queue/CI scripts, cache keys, test bloat, false-green and single-axis noise tests to delete |
| `XAM` | Cross-cutting | Semantic duplicates (one fact in two places), unfinished migrations, spec drift, papered-over bugs |

Shared brief instructions:

- Read-only; no tests, builds, heavy scripts, or compiled binaries passed to `read`.
- Load `skill://thermo-nuclear-code-quality-review` and read `BIBLE.md` and relevant `docs/design/*.md`.
- Skip defects already tracked in `<records/ledger.md>` (cite `tracked as <row>` instead of refiling).
- Do not repeat findings from the previous audit (`<prev-audit-dir>`).
- Output one table: `ID | Severity (P0-P3) | file:line (pinned tree) | Concrete trigger & trace | Owner (PLAN.md) | Ledger rows checked`, followed by a list of low-value noise tests to delete.

## Step 4: persist losslessly

Save each reviewer's full raw output to `<records/reviews/audit-<date>-<am|pm>/<area>.md>`. Verify zero truncation markers before continuing.

## Step 5: validate with 1 independent reviewer (5th reviewer)

Brief a single validator (`reviewer` agent) to inspect every reported finding against current `origin/main` and assign one verdict per ID:

- `CONFIRMED` (with verified `file:line`, severity, owner, and real public trigger for any P0)
- `REJECTED` (citing the exact disproving code)
- `ALREADY FIXED` (citing the landing commit SHA)

## Step 6: file and dispatch (Main)

- Record `validation.md` beside the four area reports mapping every confirmed ID to its ledger row.
- File confirmed P0/P1 rows into the central ledger inside existing themes.
- Send **one batched message per owning lane** with its confirmed rows, `file:line`, smallest root fix, and behavioral test expectation (do not preempt active themes unless P0).
- Send the owner one concise summary, not a message per finding.
