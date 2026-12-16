# <Project> plan: lane ownership and landing dependencies

Main maintains this file. Read it before starting a theme. Open rows live in `records/ledger.md`; in-flight heads live in the land queue.

## Priorities

1. <Current #1 technical target, e.g., P0 correctness and core performance gaps>
2. <Current #2 target, e.g., CI speed and cache reuse>
3. <Current #3 target, e.g., code/test consolidation and structural simplification>
4. <Deferred breadth items>

## Lane topology and models

| Role | Model + effort | Cap | Notes |
|---|---|---:|---|
| Main orchestrator | `<model:effort>` | 1 | Architecture, `BIBLE.md`, `PLAN.md`, queue, integration |
| Core expert lanes | `<writer-model:effort>` | `<N>` | One locked worktree and long-lived branch per domain |
| Specialist lane (optional) | `<specialist-model:effort>` | `<0-2>` | Explicitly scoped high-complexity domain |
| Independent reviewers | `<reviewer-model:effort>` | 4 to 5 max per audit; 1 persistent per domain/train | Different model family from builders |
| Read-only consult / debugger | `<reviewer-model:effort>` | 1 shared consult | Edits no files, runs no compute |

## File ownership matrix

Every directory, core module, and test suite has exactly one owning lane. Changes to files owned by another lane go to that owner (or require explicit coordination and commit-message notice).

| Lane (agent name) | Branch | Worktree | Owns (paths and subsystems) |
|---|---|---|---|
| `<DomainA>` (`<AgentA>`) | `lane/<domain-a>` | `<worktrees/domain-a>` | `src/<pkg>/<area_a>/**`, `tests/test_<area_a>*.py`, `docs/design/<area_a>.md` |
| `<DomainB>` (`<AgentB>`) | `lane/<domain-b>` | `<worktrees/domain-b>` | `src/<pkg>/<area_b>/**`, `tests/test_<area_b>*.py` |
| `<Platform>` (`<AgentP>`) | `lane/platform` | `<worktrees/platform>` | `ci/**`, `.github/workflows/**`, `tools/**`, `ops/**`, queue and records tooling |
| Main alone | `main` | `<ops-checkout>` | `BIBLE.md`, `PLAN.md`, `docs/roadmap.md` |

## Shared modules: single writer

| Shared module / contract | Single owning lane | Consumer rule |
|---|---|---|
| `<src/pkg/precision.py>` | `<Models>` | Consumers request extensions from owner; never add parallel precision policies |
| `<src/pkg/shared_schema.py>` | `<Core>` | Consumers build on a pinned producer SHA; dependent head rides producer's train |
| `<ops/queue/**>` | `<Platform>` | Frozen against new gates; defect fixes and bureaucracy deletions only |

## Merged or retired lane aliases

Map retired agent/lane names to their current owner so queue tooling and ledgers transfer open rows cleanly:

| Former lane or agent | Current owner |
|---|---|
| `<OldLaneName>` | `<CurrentLaneName>` |

## Landing dependencies

| Work / theme | Owning lane | Waits on |
|---|---|---|
| `<Theme ID and short goal>` | `<Lane>` | `<Producer SHA or row ID, or "none">` |
