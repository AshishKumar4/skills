---
name: transcript-handoff-chronology
description: Reconstruct a project's prior AI work from transcripts when the user says "take over from where it left" or asks for chronological transcript research before coding.
argument-hint: [project-root-or-name]
disable-model-invocation: false
user-invocable: false
allowed-tools:
  - Read
  - Grep
  - Bash
---

# Transcript Handoff Chronology

Use this when:
1. The user wants you to take over an existing AI-built project.
2. The user explicitly asks to read transcripts chronologically.
3. Repo state alone is not enough to understand what the last agent was doing.

Do not use this when:
1. The task is a normal feature/debug request with no handoff requirement.
2. There is already a current, verified project handoff in `MEMORY.md` that directly answers the need.

Inputs / context to gather:
1. Project root and any `.claude`, `.codex`, or other agent-specific folders.
2. Session ids, worktree names, or branch names mentioned by the user.
3. Repo-local memory indexes and any project `CLAUDE.md` / `AGENTS.md` files.

Procedure:
1. Confirm the scope.
   - Identify the target project root and whether the user wants a specific prior session or a general chronology.
2. Locate transcript candidates before reading code deeply.
   - Search for transcript stores such as `.claude/projects/**.jsonl`, `.codex/sessions/**`, or project-local transcript mirrors.
   - Prefer explicit session ids from the user when available.
   - If the supplied UUID is truncated, resolve it against filenames before declaring the session missing. If a JSONL has one malformed/NUL-prefixed record, skip or strip that record and continue; do not treat the whole transcript as unavailable.
3. Build chronology structurally, not by raw line-by-line reading.
   - Extract transcript filenames, timestamps, and session ids first.
   - Sort chronologically and identify the most likely active thread.
4. Find the active implementation checkout.
   - Search for `.claude/worktrees`, repo worktrees, and branch names mentioned in transcripts or memory files.
   - Distinguish the root checkout from the active worktree if both are dirty.
   - Snapshot protected stashes, dirty/corrupted worktrees, and any waiting agent process before editing; preserve them unless the user explicitly authorizes cleanup.
5. Use project memories as accelerators.
   - Read the project memory index and a small number of linked high-signal memory files to map major phases before deep-diving transcript excerpts.
6. Produce the handoff state.
   - Identify what the previous agent was trying to achieve, the latest validated state, the current branch/worktree, and the next plausible work item.
7. Only then begin code changes or deeper repo inspection.

Efficiency plan:
1. Search for transcript paths and session ids first; do not open huge JSONL files blindly.
2. Use memory indexes and existing summaries to narrow which transcript windows matter.
3. Stop once you can name:
   - the authoritative transcript,
   - the active worktree/branch,
   - the last validated milestone,
   - and the likely next step.
4. Reopen raw transcript chunks only when chronology or stopping-point evidence is still ambiguous.
5. Before trusting an old handoff, recheck main/origin, worktree state, relevant deployment health, and the closest realistic end-to-end behavior. Branch ancestry alone may be unreliable after rewritten history; compare tree/content and current behavior.

Pitfalls and fixes:
1. Symptom: transcript is enormous and progress stalls.
   - Likely cause: trying to read it linearly.
   - Fix: extract timeline structure first, then sample only decisive windows.
2. Symptom: edits happen in the wrong checkout.
   - Likely cause: root repo and worktree both exist and are dirty.
   - Fix: explicitly identify the active worktree/branch before touching code.
3. Symptom: handoff summary is shallow and misses why prior choices were made.
   - Likely cause: only current files were read.
   - Fix: combine transcript chronology with project memory files and commit/worktree evidence.

Verification checklist:
1. You can name the authoritative transcript path or explain why none was found.
2. You can name the active worktree/branch or explain the ambiguity.
3. You can summarize the project's recent evolution in chronological order.
4. You can point to the last validated milestone and the likely next step.
5. You have not started feature edits before finishing the context reconstruction.
