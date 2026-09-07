---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
argument-hint: "What will the next session be used for?"
disable-model-invocation: true
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS - not the current workspace.

Include a "suggested skills" section in the document, naming which skills the next agent should call the Skill tool for.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information: the document may end up as another agent's prompt.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.

## Seeding a fresh agent

Write the document first, always. Starting an agent from it is a separate act that needs the user's say-so: do it when they ask for the work to carry on without them, never by default.

When they do ask, launch a background agent seeded with the summary as its prompt: `claude --bg --name "<descriptive name>" "<handoff summary>"`. It starts in the current working directory and returns immediately; the user manages it with `claude agents`. Always pass `-n`/`--name` (e.g. `--name "Fix login bug"`): it sets the display name shown in the job list, session picker, and terminal title.
