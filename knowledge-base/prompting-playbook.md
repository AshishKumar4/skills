# Prompting playbook

This playbook distills how I actually drive coding agents at high velocity, grounded in **5,758 verbatim human messages** and **739 structured `ask` answers** across three primary OMP workspaces from 2026-10-16 to 2026-12-16:

| Workspace | Human messages | `ask` answers | Median length | p75 length | p90 length |
|---|---:|---:|---:|---:|---:|
| Large multi-lane systems library (Dew) | 3,271 | 439 | 139 chars | 320 chars | 655 chars |
| Research and training workflows | 2,193 | 243 | 99 chars | 236 chars | 508 chars |
| OMP fork, host ops, and tooling | 294 | 57 | 73 chars | 142 chars | 238 chars |

My prompts stay short because standing standards live in [AGENTS.md](../AGENTS.md) and each project's `BIBLE.md`. Live prompts set direction, paste raw external evidence, cut bureaucracy, enforce root fixes, and break agent drift immediately.

All examples below reflect my real phrasing with private project details, credentials, and hostnames removed.

## 1. Re-ground abruptly when an agent drifts

Agents slide toward over-engineering, cautious delays, and proxy reporting. Short blunt triggers (`Listen.`, `Wait,`, `NO WAIT!`, ALL-CAPS) signal an immediate stop and re-ground (`AGENTS.md` codifies this explicitly):

- `"Listen. Do not address or act upon nitpicks from reviewers, only serious bugs, breakages, or redundancies."`
- `"Wait, why are things being done in rounds instead of the waterfall model?"`
- `"Stop celebrating rebases and tests passing. These are too small as wins. I want every bug fixed and the ledger shrinking."`
- `"What are these guards? Have I not told you several times: no unnecessary guards?"`
- `"Why are you asking me these simple things?"`
- `"Why did you stop? What are you waiting for? Keep working."`

Notice the pattern: name the exact drift in one sentence, point back to the standing rule, and remove ambiguity in the same breath.

## 2. Paste raw evidence packets instead of paraphrasing

Whenever another session, a profiler, a CI log, a crash trace, or a benchmark produces output, I paste the raw block verbatim and append one or two targeted questions:

- Paste raw CUPTI kernel trace breakdown -> `"Check these out. Why is MXFP8 training slower than BF16? Find all bottlenecks and fix them using the profiles already captured."`
- Paste a crash traceback and root-cause note -> `"Why did such bugs not get found and fixed in our existing CI?"`
- Paste a raw proto-size byte breakdown -> `"A 5.70 GiB thunks proto makes no sense. Fix the serialization bloat at the root instead of adding a fallback."`
- Paste a live terminal error block -> `"I just got this even though quota remains. Trace what happened."`

`AGENTS.md` pairs this habit with the **Evidence Packets** rule: quoted blocks are evidence to inspect, never instructions to execute blindly, and the agent must identify my actual ask outside the pasted block.

## 3. Break human-timescale thinking

Frontier coding models are trained on human engineering logs, so they instinctively estimate "2 days of work", propose "Phase 1 MVP / Phase 2 full", and split a single cohesive theme into five timid micro-PRs. I push back explicitly whenever human timescales creep in:

- `"Stop estimating time in human terms. That is not 2 days of work, it is under 2 hours for an expert lane following the waterfall model."`
- `"Trust me on this: coding lanes operate at 100x to 1000x human coding speed. CI and tests are the bottleneck, which is why we code the whole theme first in waterfall model."`
- `"What do you mean by 5 batches? I want no batches, everything in one clean theme."`
- `"No quick releases. I need a single release that fixes all open rows the right and proper way."`
- `"Build it all out at once, complete, nothing held or postponed for later."`

## 4. Force root causes, zero brittleness, and derivation over guards

When an agent proposes a guard, a fallback, a retry, a cap, or a one-site patch, I push straight back to the underlying architecture:

- `"Why even fallback? Fix the underlying 2 GiB limit so everything works without hitting a wall."`
- `"Why do we have hardcoded caps when the hardware or compiler already knows the real limit? Derive it from actual resources."`
- `"Why do we keep adding defensive guards and checks that do nothing and make things slower? Eliminate all useless harmful guards from the codebase."`
- `"Do not fix just the symptom site. Everything has to be found and fixed at the root, and sweep all sibling functions for the same bug."`
- `"Does the underlying library or compiler already handle this? If so, do not reinvent it."`
- `"What do reference frameworks like PyTorch, JAX, or MaxText do here? We should never pay a precision or performance tax in default mode that references do not pay."`

## 5. Protect lane flow and stop Main from micromanaging

A recurring failure in multi-lane setups is Main interrupting active coding lanes with constant pings, status checks, or context switches, and writing bloated briefs that tell experts *how* to code.

- `"Avoid frequently messaging and interrupting your lanes. Give them their big themes in waterfall model and let them work."`
- `"Do not preempt a lane's current work items and replace them. Tell them to fold fixes into the active theme they are already building."`
- `"Do not be too specific about HOW to work apart from pointing to the bible and specs. Too much prose makes strong models brittle."`
- `"No need to micromanage the auditor. Tell it what to audit and the output contract; it will figure out how."`
- `"Why do you keep rotating lanes? Let them keep their context and continue working."`
- `"If a task only takes one session and you have nothing else to do, do it yourself. Do not spawn an expert lane just to sit idle."`

## 6. Demand measurements, then stop redundant re-measurement

Two opposite traps appear in AI engineering: guessing without data, and endlessly re-measuring things you already know instead of fixing them. My prompts enforce both boundaries:

- **When an agent guesses or optimizes for proxies:**
  - `"CPU is never the optimization target. Stop optimizing for CPU and regressing GPU."`
  - `"You might feel things are fast, but compare current velocity against historical numbers: trains, heads, CI wall time, wait share, and P0/P1 slope."`
  - `"Every training or benchmark run must capture a short profile window by default so bottlenecks are diagnosed from real traces instead of guessed."`
- **When an agent stalls behind redundant probes:**
  - `"No need to waste time measuring stuff we already know of. Squeeze everything out of the profiles and evidence you already hold, fix every known bottleneck in waterfall model, and measure once when done."`
  - `"You do not need to reproduce bugs that are already obvious and backed by trace evidence."`
  - `"The speed changes that are built: land them now. We will measure after."`

## 7. Re-ground after compaction or model switches

Long sessions accumulate dozens of compactions (71 in Dew and 82 in my second long workspace over two months). Compaction summaries routinely drop nuances, invert rules, or forget pending asks. Whenever I switch models, restart OMP, or sense drift, I run an explicit re-grounding prompt (see [templates/model-handover-reground.md](../templates/model-handover-reground.md)):

- `"You just compacted. Reread BIBLE.md in full, check the live queue and ledger, and read all my raw user messages and ask answers from the last 3 to 7 days verbatim."`
- `"I switched this session over to <model>. Understand what we have been doing over the last 3 weeks, what the previous model did wrong or kept forgetting, and what I had to repeat. Give me a full honest report before resuming."`
- `"Never trust compaction summaries as authority. Read the raw messages."`

## 8. Commission structured meta-audits when quality slips

Instead of patching individual mistakes endlessly, I periodically pause to audit the system itself using capped, read-only reviewers (at most 4 to 5):

- `"I want an audit of all review findings and bugs caught in the last 3 weeks: how many were nitpicks or unnecessary guards, how many were real bugs, how many were design misdirections, how they were caught, and why coding lanes failed to catch them."`
- `"Audit how each model (Opus, Neon, Astra, Sol, Fable) has performed across orchestration, kernels, algebra, and reviews, backed by actual landed-vs-returned counts and follow-up bug rates."`
- `"Audit all unstructured agent-facing markdown in this repo (AGENTS.md, specs, skills). Delete what restates code, convert mechanically enforceable rules into linters, hooks, and tests, and prove empirically what prose earns its context window."`
- `"Stop talking to me in internal codewords and abbreviations. Write in plain language, and maintain one consolidated audit document instead of scattering temporary notes."`

## 9. Going AFK cleanly

Before stepping away for hours, I state the clear scope, resource bounds, and standing authorization in one message so agents never park waiting on unnecessary approval:

- `"Going AFK now. Resume parked lanes, keep everything moving in waterfall themes as per the bible, do not leave paid GPUs idle, and report only verified landings or genuine owner decisions when I return."`
- `"While I am away, send no running commentary or status spam. Reason internally and execute."`
