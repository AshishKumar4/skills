# Session history audit brief (Main -> up to 5 reviewers)

Use with `skill://session-history-audit` when velocity drops, asks feel forgotten, or you want an objective audit of 1 to 3 weeks of work.

---

**Audit window:** `<YYYY-MM-DD>` to `<YYYY-MM-DD>` UTC  
**Sources (prepared by Main):**
- Full raw owner messages: `<path/owner-msgs.txt>` (`<N>` messages, all shaken regions restored, `0` missing; secrets redacted)
- Evolution digest slice: `<path/digest-part-K.txt>`
- Restored elided companion: `<path/digest-part-K-restored.txt>` (must be read in full)
- Repo snapshots: `main` at `<MAIN_SHA>`, `ops` at `<OPS_SHA>`, ledger at `<LEDGER_PATH>`, queue journal at `<JOURNAL_PATH>`

## Rules

- Strictly read-only. No tests, no builds, no remote SSH, no compiled binaries passed to `read`.
- Cite the exact session line number (`L<num>`), commit SHA, ledger row, or `file:line` for every single claim.
- Label every claim `CONFIRMED`, `INFERENCE`, or `UNKNOWN`.
- Never trust Main's compaction summaries or status reports as evidence; check git, queue receipts, and raw code.
- Quote owner decisions verbatim where needed inside the private audit evidence file (never into a public repo).
- Confirm explicitly in your closing note that you read the restored companion file in full.

## Output contract

1. **Standing rules and compliance:** every owner rule issued or reiterated in the window, where it was followed, and where Main or lanes broke it (with evidence).
2. **Owner ask table:** message count, distinct ask count, and disposition per ask (`done`, `partly done`, `not done`, `superseded`, `answered only`), citing the exact proving commit or gap.
3. **Delivery and quality metrics:** trains/heads landed vs returned, CI wall times and cache reuse, code/test LOC deltas, lane wait shares, and model-level performance comparisons (published vs returned, follow-up fix rates, P0 counts).
4. **Verified wins vs losses:** what actually improved the product (and whether it is enabled by default on `main`), vs what failed (distinguishing bad idea from broken execution).
5. **Forgotten, dropped, or mishandled items:** promises or asks with no follow-through.
6. **Top 3 systemic root causes and concrete fixes:** focus on structural process/architecture fixes (never propose adding new bureaucracy gates).
7. **Machine-readable open-ask trailer:** one JSON line per `not done` or `partly done` ask (`{"line": "L...", "ask": "...", "status": "...", "owner": "...", "evidence": "..."}`).
