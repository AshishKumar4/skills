---
name: root-cause-debug
description: Evidence-first root-cause debugging for bugs, regressions, production issues, workspace/sandbox failures, logs, transcripts, and raw request/response investigations.
disable-model-invocation: true
compatibility: opencode
---

## Use When

- The task involves a bug, regression, production issue, flaky behavior, workspace/sandbox failure, event-stream issue, auth/proxy issue, CI failure, or unclear behavior.
- The user provides logs, transcripts, audit logs, Sentry/observability data, HARs, raw AI gateway requests/responses, PR diffs, screenshots, or asks for root cause / what exactly went wrong.
- The user says `pure investigation`, `research only`, `no code changes`, or `make no changes`.

This skill is artifact-driven: it starts from evidence someone captured. When there is no artifact and the job is to manufacture a repro from scratch, the `diagnosing-bugs` skill is the loop-first discipline for that.

## Workflow

1. **Frame.** Identify the user's current ask and whether changes are allowed.
2. **Collect evidence.** Extract artifacts: IDs, timestamps, logs, transcripts, raw requests/responses, screenshots, PR/MR numbers, commits, branches, environment, file paths. Build a timeline, preserving exact ordering when it matters, and keep confirmed facts, hypotheses, and unknowns in separate buckets.
3. **Build a feedback loop before hypothesizing** when feasible (see examples below). No loop is possible in a pure-investigation ask; say so rather than substituting a guess.
4. **Reproduce the exact user-described failure.** Wrong bug = wrong fix.
5. **Hypothesize.** Generate 3-5 ranked falsifiable hypotheses before testing any of them. Each must predict what evidence would confirm or falsify it.
6. **Instrument one variable at a time.** Prefer debugger/REPL or targeted logs at the boundaries that distinguish hypotheses. Never "log everything and grep". Tag temporary debug logs with a unique prefix so cleanup is a single search.
7. **Trace the code path and runtime lifecycle end-to-end.** For regressions, compare against last known good behavior and recent commits/PRs.
8. **Inspect raw artifacts for perception-class failures.** For perception, tracking, CV, UI-visual, screenshot, image, video, sensor, or classifier failures, inspect representative raw artifacts directly. Compare true positives, false positives, false negatives, and "unknown/unscored" cases visually or numerically before trusting aggregate metrics.
9. **Audit metric denominators and data eligibility.** Confirm whether "unknown", "missing", "dropped", "filtered", or "not scoreable" means real absence/failure or only missing labels/reference/telemetry.
10. **Name the failure precisely:** the concrete failing transition, invariant, code path, state owner, external API behavior, or missing call.
11. **State confidence and the evidence gap.** Say which artifacts support the conclusion and what would have to be true for it to be wrong. If the evidence does not carry it, say what is missing instead of upgrading a hypothesis to a conclusion.
12. **Propose the smallest correct fix.** Avoid broad retries, guards, fallbacks, shims, migrations, or compatibility code unless evidence shows they fix the actual failure.
13. **Lock it down.** Add a regression test before or with the fix when there is a correct seam. If no correct seam exists, say that architecture is preventing the bug from being locked down.
14. **Verify and clean up.** Define verification: tests, local repro, logs, raw replay, staging/prod evidence, screenshots, or API checks. Then remove tagged debug logs, throwaway harnesses, prototypes, and temporary instrumentation unless explicitly retained.

## Workspace/Sandbox Checklist

- Trace Workspace DO, sandbox/container lifecycle, hibernation/wake, backup/restore, keep-alive, OpenCode sessions, SSE/background events, ports/services, and frontend state.
- Verify whether the visible audit log proves actual backend behavior, or only that a user-facing event was emitted.
- Check raw model requests/responses for agent behavior bugs. Do not infer what the model saw from UI alone.

## Feedback Loop Examples

- Failing test at the seam that reaches the bug.
- HTTP script against a running dev/staging endpoint.
- CLI invocation with fixture input and expected output.
- Playwright script asserting DOM, console, and network behavior.
- Replay of a captured request, event, transcript, or log sequence through the target code path.
- `git bisect run` or equivalent when a regression window is known.
- Stress loop for nondeterministic failures to raise reproduction rate.

If no loop can be built, stop and say what was tried and what artifact/access is needed.

## Output Format

- Current ask and constraints.
- Evidence inspected.
- Timeline.
- Confirmed facts vs hypotheses.
- Root cause and proof.
- Confidence level and any evidence gap.
- Targeted fix direction.
- Verification plan or exact checks run.
- Residual risk.

## Never Do

- Do not patch before root cause unless the user explicitly asks for a quick mitigation.
- Do not say `likely` or `probably` as a conclusion.
- Do not anchor on a single hypothesis before generating alternatives.
- Do not add debug logs without a cleanup strategy.
- Do not summarize away timestamps, IDs, exact errors, or event ordering.
- Do not repeat secrets, API keys, raw credentials, full sensitive URLs, or HAR secrets in summaries/docs/commits.
