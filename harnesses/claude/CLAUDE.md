# Global Rules — Claude Code

The shared standards are the canonical global file, imported inline below. Only rules that differ
for Claude Code belong in this profile.

The import path is absolute on purpose. Claude Code expands `@` imports relative to the importing
file, and this file is loaded through a symlink at `~/.claude/CLAUDE.md`, so a relative path would
resolve against `~/.claude/` instead of the repository.

@~/skills/AGENTS.md

## Git Authorization

- Work on a work branch. When the work is complete, fully verified with typecheck, tests, and build green, and audited, merge it to main and push. Do not leave finished work stranded on a branch waiting for me to ask.
