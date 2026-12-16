# Model handover and post-compaction re-grounding prompt

Use this prompt whenever you switch Main to a different frontier model, restart a long-running session, or recover after compaction. Never rely on a compaction summary alone.

---

I switched this session over to `<NewModel>` (or restarted after compaction). Take over from here cleanly.

Before issuing orders to any lane or making changes, re-ground yourself completely from primary sources:

1. Read `<path/to/BIBLE.md>` and `<path/to/PLAN.md>` in full.
2. Check the live state: `git status`, latest `origin/main`, live land queue (`<queue list cmd>`), open ledger counts, and active/parked subagent roster.
3. Read all of my **raw verbatim user messages** and `ask` answers from the last `<3 to 7 days / 3 weeks>` (use `history://Main` or `skill://read-owner-messages-raw`, never just compaction summaries).
4. Identify explicitly:
   - What has actually shipped and been measured vs what is only claimed or parked.
   - What mistakes, rule violations, or process drift occurred under the previous model or prior compaction window (including orders I had to repeat).
   - Every open owner ask with a verified disposition (`done`, `in-flight`, `not done`, `superseded`) backed by git/ledger evidence.
   - Any active lanes that are parked, idle, or blocked, and what big waterfall theme each owns next.

Give me a concise, honest status report right here in chat first, then resume parked lanes and continue executing per the bible without interrupting lanes unnecessarily.
