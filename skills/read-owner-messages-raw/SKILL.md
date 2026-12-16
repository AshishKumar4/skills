---
name: read-owner-messages-raw
description: "Extract the user's own verbatim messages for a date range from an OMP session transcript to re-ground after compaction or before a status report."
---

# Read raw owner messages from a session transcript

Use this skill after compaction or before a status report or audit. A compaction summary drops nuance, tone, and exact decisions; read the raw user messages instead.

If your environment exposes OMP's `history://Main` resource, read the live session through `history://Main` first. Otherwise extract directly from the session JSONL on disk.

## Find the transcript

A main session transcript is a single JSONL file beside a sibling directory of the same name that holds subagent transcripts:

```text
~/.omp/agent/sessions/<project-slug>/<start-timestamp>_<session-id>.jsonl
~/.omp/agent/sessions/<project-slug>/<start-timestamp>_<session-id>/<AgentName>.jsonl
```

Find the active session by recent modification time:

```bash
find ~/.omp/agent/sessions -maxdepth 2 -name '*.jsonl' -mmin -10 -printf '%T@ %s %p\n' | sort -rn | head -5
```

## Extract

Prefilter with `grep` so only the target day's user records are parsed. Session files grow past 1 GB, so never load a whole transcript into memory:

```bash
S="<path to the main session .jsonl>"
LC_ALL=C grep -a '"timestamp":"2026-12-15T' "$S" | LC_ALL=C grep -a '"role":"user"' | python3 -c '
import json, re, sys
n = 0
for raw in sys.stdin:
    try:
        d = json.loads(raw)
    except Exception:
        continue
    m = d.get("message") or d
    if m.get("role") != "user":
        continue
    c = m.get("content")
    texts = [c] if isinstance(c, str) else [
        p.get("text", "") for p in (c or []) if isinstance(p, dict) and p.get("type") == "text"
    ]
    t = "\n".join(x for x in texts if x).strip()
    # Strip harness blocks first: a human message often arrives after a system reminder or context-notes block.
    t = re.sub(r"<(system-reminder|system-notice|experimental-context-notes)>.*?</\1>", "", t, flags=re.S).strip()
    if not t or t.startswith("<irc>") or "Incoming IRC message" in t[:80]:
        continue
    n += 1
    print("##", d.get("timestamp", "")[:19], "|", len(t), "chars")
    print(t[:1400])
    print()
print("count", n)
'
```

Change the date prefix for each day you need.

## After extraction

- For multi-day or multi-week audits, use `skill://session-history-audit` (it also restores shaken regions and caps reviewers at 4 to 5).
- Read every extracted message, not only the last few. Count them and report the count.
- Split messages into separate asks and assign each a status from live records (git, queue, ledger), never from memory.
- State plainly which messages were known only through a compaction summary before this read.
- Messages that quote an earlier reply start with a fenced block; the user's own words follow it.
