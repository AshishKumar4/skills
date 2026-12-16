# Multi-agent orchestration

This playbook documents the persistent multi-lane architecture I evolved while building Dew (a 480k-LOC public JAX/Flax ML library with custom GPU/TPU kernel templates, an e-graph algebra engine, a JAX/XLA fork, and a formally verified Rust compiler core) and running high-throughput engineering sessions inside OMP.

Between 2026-10-16 and 2026-12-16, this model shipped 46,683 commits on Dew's `main` branch and 28,130 commits on its ops repository, reaching a sustained peak of 30 composed trains and 119 landed heads per day.

## 1. Scale the topology to the problem

Do not default to spawning lanes on every project. Delegation carries real coordination overhead: briefing, context divergence, merge conflicts, and review cost. Match the lane count to the repo's independence structure:

| Workload shape | Topology | Why |
|---|---|---|
| Single repo, tight feedback loop, or harness/fork debugging | **0 expert lanes** (Main codes directly; optional 1 `reviewer` at the end) | Briefing an expert and waiting while Main sits idle is pure waste. |
| Research or experiment-heavy single codebase | **0 to 1 expert lane** + persistent `reviewer` lanes (cap 4 to 5) | Keeps experimental state in one head; prevents contradictory branches and duplicated pipelines. |
| Large modular systems library with clear subsystem seams | **Up to 8 to 10 persistent domain lanes** + persistent cross-model reviewers + 1 read-only consult lane | Independent subsystems (kernels, algebra, models, training, platform, compiler core) advance in parallel without stepping on each other. |

Two hard rules apply at every scale:

- **No nested builders.** An expert lane writes its own code, tests, and docs. It may spawn `reviewer`, `scout`, or `debugger` children, never another builder. When lanes started spawning sub-builders in late October, quality dropped and context fragmented immediately.
- **No ephemeral churn.** Keep and resume established domain lanes so architectural context accumulates over days. Rotating or respawning fresh lanes throws away prompt cache and forces repeated ramp-up.

## 2. Main owns orchestration, architecture, and the rulebook

In the multi-lane setup, Main writes almost no product code. In a 10-day sample of Dew's live session (Dec 6 to Dec 16), Main made 6,504 `write` calls directly to `agent://<Name>` URIs to coordinate lanes and reviewers, compared to only 43 writes to ops files.

Main's job breaks down into six responsibilities:

1. **Maintain the single operating rulebook (`BIBLE.md`) and ownership table (`PLAN.md`).** The newest owner decision wins, replaces the superseded rule in the same commit, and cites its date. Never let rules drift across scattered notes or chat summaries.
2. **Assign whole domains, not single tickets.** Every file and shared module in `PLAN.md` has exactly one writer. Cross-lane edits go through the file owner.
3. **Settle cross-seam designs in one round trip.** Lanes design fixes from evidence; Main does not dictate low-level implementation. For a public API or cross-seam change, the lane sends a short plain-text plan to Main, settles it in one reply, and codes. No separate design docs or pre-code review boards.
4. **Integrate and run the land queue.** Lanes submit ready SHAs; Main composes trains, runs async train reviews, enforces causal red attribution, and lands verified batches.
5. **Measure wait share and eliminate bottlenecks.** Every three hours, Main measures what fraction of time each lane spent waiting. Anything above 20% triggers an immediate check of blockers and next buildable themes.
6. **Re-ground from primary sources after compaction.** Compaction summaries lose nuances and hard constraints. After every compaction or restart, Main rereads `BIBLE.md`, `PLAN.md`, the live queue, the ledger, and the last 3 to 7 days of raw user messages verbatim before issuing orders.

## 3. Domain ownership and `PLAN.md`

Parallel writers collide unless file ownership is explicit and machine-checkable. In Dew, `PLAN.md` maps every directory, test file, and shared module to one named lane (for example: `Attention`, `GEMM`, `Recurrence`, `Toolkit`, `Algebra`, `Models & Serving`, `Training & Data`, `Platform`, plus a two-lane `Rust Compiler Core` pair).

Key ownership rules that prevented merge wars:

- **One locked worktree per lane** (`worktrees/lane-<Name>`), on one long-lived lane branch (`lane/<domain>`). Never touch the primary checkout or another lane's worktree. Never use `git stash`.
- **One writer per shared module.** Shared utilities, precision policies, device facts, and base schemas each belong to one lane. Consumers build on a pinned producer SHA without waiting for main, and their dependent head rides its producer's train.
- **Automated owner lookup.** Queue tooling derives the owning lane from edited file paths automatically, and records a `merged_lanes` alias table whenever lanes merge so queued heads transfer cleanly.
- **Pre-build duplication check.** Before building a new helper or capability, every lane runs an in-flight overlap check (`inflight.py check` / `inflight.py symbols`) against both `main` and active lane branches so two lanes never invent parallel implementations of the same concept.

## 4. Waterfall themes, not micro-loops

The single biggest velocity unlock came from recognizing that AI agents do not share human cost curves:

- **Coding is cheap and fast.** Frontier lanes write 50,000+ lines of code per hour when unblocked.
- **Tests, builds, GPU runs, and reviews are the real bottlenecks.**

Because of this asymmetry, the classic human micro-loop (code 1 small fix -> run tests -> wait for review -> fix -> queue -> repeat) destroys throughput. In our November audits, fragmented 0-to-1-row heads caused resubmission churn, cold CI queues, and 70% to 90% idle wait share.

The replacement is **waterfall themes**:

1. **Cluster 10 to 30 related items into one numbered theme** in a central ledger (dependent chains of bugs, refactors, and feature gaps in the lane's domain).
2. **Think and design the whole theme first.** Read all relevant code, profiles, and specs up front. Settle any cross-seam question with Main in one round trip.
3. **Code the entire theme whole before testing or reviewing.** Self-review throughout, fold newly reported bugs in your files straight into the active theme instead of context-switching, and never artificially split a theme into "Phase 1 / Phase 2" or "Batch 1 / Batch 2".
4. **Verify once with targeted checks and one independent review.** Launch directly affected tests (`file.py::test_name`, red on parent and green on head in parallel), a fast direct-importer pass (`<= 60s`), and one persistent cross-model reviewer pass.
5. **Close review findings in one diminishing tail and queue the SHA.** A newer queued SHA on the same lane automatically supersedes its queued ancestor.

The only exceptions that bypass a theme and land solo immediately are P0 production breakages and red-main fixes.

## 5. Cooperative multitasking and wait-share control

During late October, audit telemetry showed expert lanes spending **62% to 96% of wall time waiting** on reviews, CI runs, GPU jobs, or Main's replies. Every 20-to-47-minute pause also evicted prompt caches, multiplying token cost while producing zero code.

We traced the habit to two root causes: agents naturally end their turn after reporting a result, and shells using `setsid`/`nohup`/`disown` detached jobs so OMP's reactive `wait` never woke the agent.

Four mechanisms fixed it:

1. **Persistent `BACKLOG.md` per lane.** Each lane maintains an ordered local `BACKLOG.md` (in-flight SHAs, active theme, next queued themes, one line per item). It rereads `BACKLOG.md` after every compaction.
2. **Never wait while buildable work exists.** Launching a review, test job, or GPU run happens asynchronously in the background. The lane immediately switches to the next theme on its branch and handles results when completion notifications arrive. It calls `wait` only when every remaining backlog item has a named blocker.
3. **Ban detached shell commands mechanically.** The pre-tool hook [omp/hooks/pre/ban-detachers.ts](../omp/hooks/pre/ban-detachers.ts) blocks `setsid`, `nohup`, and `disown` in `bash` calls, forcing background commands through the harness's managed background task runner so completions always wake `wait`.
4. **Stop interrupting lanes from Main.** One of the highest-impact corrections from my raw messages: *"avoid frequently messaging and interrupting your lanes. Just give them their big themes to work in waterfall model and let them work."* Main batches non-urgent findings into a lane's backlog instead of preempting active work. Only P0s, red-main fixes, and blocking owner decisions interrupt an active lane.

## 6. Actor messaging over `agent://` URIs

OMP exposes every persistent subagent as a file URI (`agent://<LaneName>`), making inter-agent coordination explicit and inspectable:

- Main and peer lanes send concise messages by writing to `agent://<LaneName>`.
- Peer-to-peer messages are strictly action-only: an interface change a consumer relies on, a request in another lane's owned files, a review request, or a cross-lane conflict. No status chatter or broadcast `all` messages for scoped work.
- Stopping a runaway or obsolete child uses `proc://<agent>/kill` without disturbing the parent session or sibling lanes.
- Reading a live session's full history without running scripts uses `history://Main`.

## 7. Live watchdog / advisor pattern

Even strong orchestrator models drift over multi-day sessions: they forget rules across compactions, invent extra gates after an incident, overstate progress from proxies, or ask the user to re-approve decisions already given.

To counter this without slowing down Main, I run an independent `advisor` model (GPT-6.3 Astra on `high`) loaded with [omp/agents/watchdog.md](../omp/agents/watchdog.md). In my OMP fork (`AshishKumar4/oh-my-tau`), advisor notes:

- arrive mid-turn at the next model step (even inside long Gemini 4 Neon turns that run 50 to 100 tool calls),
- carry explicit tags marking them as coming from the advisor rather than the user, and state that user instructions always take precedence, and
- target a short list of proven Main failure modes (unverified claims, rule hardening, lane interruptions, process creep, acting on truncated reads, re-measuring recorded facts, and ignoring raw owner messages).

Main treats every advisory as evidence to verify against live code and records, never as an automatic command.

## 8. Read-only cross-model consults

When any writing lane hits a tough algorithmic, numerical, lowering, or architectural wall, it messages one shared read-only consult lane (`SolConsult`, running GPT-6.2 Sol at `xhigh`, outside the writing-lane cap) with `file:line`, commit SHA, failing witness or profile, and constraints, then continues coding its backlog without blocking. The consult edits no files and runs no compute; the owning lane validates every suggestion against source and tests before adopting it.

## 9. Prompting subagents minimally

Long, prescriptive briefs make strong frontier models brittle. From our October and November audits:

- Give every spawned agent four things once, up front: **the outcome, the binding constraints and decisions, pointers to governing docs/files, and the output contract.**
- Leave the method to the expert. Do not step-by-step micromanage how an expert or auditor investigates.
- Do not add boilerplate "verify your work / double-check everything" fluff; ownership and verification belong in [omp/agents/expert.md](../omp/agents/expert.md) and `AGENTS.md`.
- Always treat subagent output as evidence, never ground truth. Verify key claims against code, git, and raw numbers before reporting or acting.
