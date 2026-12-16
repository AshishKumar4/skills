---
name: session-history-audit
description: "Audit days or weeks of a long-running OMP session: extract raw user messages, restore shaken regions, reconcile every ask against live records, and append findings to one audit log."
---

# Session history audit

Use this skill when the user asks to re-read raw messages over days or weeks, find what was done, missed, or forgotten, or reconcile open work against live repo state.

## 1. Extract

If your host restricts local script execution, read the live session via `history://Main` and read older JSONL slices directly. Otherwise extract with lightweight single-threaded Python:

- Session file: `~/.omp/agent/sessions/<project>/<session>.jsonl`, one JSON record per line.
- Useful records: `type == "message"` with `message.role` in `user` or `assistant` (text blocks only), `type == "compaction"` (`summary`), and `type == "custom_message"` (`content`: background results and agent messages).
- For multi-gigabyte files, check `"timestamp":"` in the raw line and skip lines outside the target window before calling `json.loads`.
- Strip harness-injected wrapper blocks (`<system-reminder>`, `<system-notice>`, `<experimental-context-notes>`) before checking whether text remains, and drop pure agent/system deliveries (`<irc>`, `<advisory`, `<task-result`, `Background job`, `Supervised process`).
- Write all owner messages for the window to one file with timestamps and line numbers, and read all of it yourself. For long windows, also generate a compact reading copy where fenced quotes of earlier replies are trimmed to 260 characters while the user's own text stays whole.
- Scan the extracted file for pasted secrets (API keys, bearer tokens, PEM blocks) and redact them before any reviewer reads the file. Tell the user if a live key appeared in the transcript.
- Write per-day digests (`OWNER`, `MAIN`, `COMPACTION SUMMARY`, `DELIVERY` capped at 6,000 characters), or an evolution digest for multi-week windows (each owner message plus the first and last reply text of the main turn). Split at entry boundaries into parts of at most 430 KB.

## 2. Restore elided text first

- Shaken placeholders look like `[shaken ~T tokens ... recover: artifact://N (region R)]` or `local://N.log (region R)`.
- Recover them from `<session dir without .jsonl>/N.shake.log` under heading `### region R (<role>, ~T tok)`. Match roles with `[^,\n]+` because roles such as `irc:incoming` contain a colon.
- Restore placeholders in the owner message file in place. For each digest part, write a companion file holding every restored entry under its original heading. Count recovered and missing entries; missing must be zero.

## 3. Run reviewers (cap at 5 total)

- Use at most five `reviewer` agents for the entire audit (for example, three by time slice and two by theme). Never fan out 15 to 25 reviewers.
- Brief them in one parallel call with a shared contract: read-only, no tests or builds, cite session line numbers or `file:line` for every claim, separate confirmed facts from inferences and unknowns, never trust main's summaries, quote owner decisions verbatim, and read the companion file of restored text in full.
- Required output sections: standing rules and compliance; every owner ask with status and evidence (plus message and ask counts); verified wins and whether main ships them; losses (idea vs execution); forgotten, dropped, or mishandled items; recurring process patterns; and a machine-readable line per open ask.
- When estimating remaining backlog, precompute objective signals per open item (queued head, commit on main, landing receipt) and have reviewers classify every open row (`build`, `queued`, `fixed-unclosed`, `measure`, `standing`, `owner-blocked`, `duplicate`, `stale`, `unclear`).

## 4. Collect and verify

- Save each reviewer report to a scratch file instead of loading five huge raw reports into main context at once.
- Confirm every reviewer read its restored companion file; if one skipped it, request an addendum.
- Reconcile total owner message counts across slices against the raw extraction count.
- Verify every headline win and a sample of each disposition class against live git history, queue state, and source files before reporting.

## 5. Deliver

- Report in chat first: verified wins, unshipped wins, losses, forgotten asks, items waiting on the user, and exact counts (distinguishing validated counts from raw reviewer tallies).
- Append the audit as a new dated section at the end of a single consolidated audit document (oldest first, so earlier citations stay stable). Never spawn a fresh standalone audit doc per run. Store the raw reviewer reports and merge notes in one sibling evidence file.
