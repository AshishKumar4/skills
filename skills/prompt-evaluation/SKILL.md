---
name: prompt-evaluation
description: "Prompt and agent-behavior workflow: system prompts and skills, tool/mode gating, prompt bloat, raw request/response analysis, eval and judge output, and subagent behavior."
disable-model-invocation: true
compatibility: opencode
---

## Use When

- Editing or reviewing system prompts, agent instructions, tool descriptions, skills, mode/tool gating, memory, evals, benchmarks, or agent behavior.
- The user mentions prompt bloat, raw requests/responses, transcripts, judge models, evals, subagents, tool misuse, mode regressions, or delegated coding sessions.

## Principles

- Avoid prompt bloat. Prefer concise, targeted edits that replace, tighten, or gate existing text.
- Preserve important constraints from original prompts unless explicitly removed.
- Gate instructions by actual tool availability and mode. Do not reference unavailable tools.
- Prefer deterministic system design over relying only on model obedience.
- Inspect raw model requests/responses, transcripts, tool events, and background events before diagnosing behavior.
- Use judge/eval/subagent results as signals, not truth. Filter false positives and validate important claims manually.

## Subagent/Delegation Rules

- Use subagents for whole coherent problems, not tiny chores.
- One session per problem is the default; the session owns its internal parallelism.
- Do not repeatedly poll long-running delegated sessions with shell/git/file/build/status commands unless there is a concrete blocker.
- Use mid-flight steering only when new information changes the task or the session is off track.
- Verify delegated output before reporting success.

## Workflow

1. Name the exact observed behavior and the desired behavior, from raw requests/responses rather than recollection.
2. Classify the issue: missing instruction, overbroad instruction, conflict, prompt bloat, bad gating, unavailable tool reference, deterministic system gap.
3. Propose concise edits and say what each one replaces.
4. Validate with evals, replay, raw samples, static checks, or manual inspection, then track variants, false positives, and regressions.

## Skill Authoring Rules

- The skill description is the trigger surface. It must clearly say what the skill does and when to use it.
- Keep `SKILL.md` short and operational. Split rarely needed details into adjacent reference files.
- Add scripts for deterministic repeated operations such as validation, formatting, extraction, or report generation.
- Avoid time-sensitive claims in skills.
- Use consistent terminology across related skills.
- Review whether a new skill should be a separate skill, a reference file under an existing skill, or a rule in `AGENTS.md`.
- For description wording, progressive disclosure, and invocation choice, follow the `writing-for-agents` skill rather than restating it.

## Never Do

- Do not remove important constraints only to shorten text.
- Do not trust judge output without manual triage.
- Do not leak hidden slash-command directives into user-visible prompts.
