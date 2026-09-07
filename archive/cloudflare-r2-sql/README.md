# Archived: pre-split R2 SQL skill

`r2-sql-pre-split-SKILL.md` (512 lines) is the single-file R2 SQL document that preceded
`skills/cloudflare/references/r2-sql/{README,api,configuration,patterns,gotchas}.md` (867 lines).
It sat inside `references/r2-sql/` as `SKILL.md.backup`, where it was a second authority for the
same product: no frontmatter, so it cost nothing at load time, but any file-glob over the
reference tree surfaced it beside the live files.

It is kept here for provenance, not for reading. The live reference set is authoritative.

## Reconciliation performed before archiving

Section headings were renamed during the original split, so heading comparison proves nothing
about coverage. The check was content-level: every non-heading line of the backup was tested for
presence in the split set, then the residue was reduced to distinctive technical tokens
(identifiers, config keys, engine names) and each was read in context.

Everything in the backup was already covered by the live reference set except two facts, both of
which were ported into `references/r2-sql/README.md` before this file was moved:

- `Arrow IPC format for inter-process communication` — added to the Query Execution list.
  (The only other `arrow` in the tree was a `pyarrow` import in `patterns.md`, a different fact.)
- The **Iceberg metadata structure** — the on-disk `metadata/` and `data/` layout
  (`snap-{id}.avro`, `{uuid}-m0.avro`, `version-hint.text`, `v{n}.metadata.json`,
  `00000-0-{uuid}.parquet`) and the five-level metadata hierarchy. The live tree previously
  mentioned only "row-group pruning" without naming the files that pruning reads.

Where the two disagreed, the live set was kept as correct rather than ported over:

- Auth: the backup passes a bare `<TOKEN>` and generic `<WAREHOUSE>` / `<CATALOG_URI>` values;
  `configuration.md` uses `WRANGLER_R2_SQL_AUTH_TOKEN` (env var or `.env`), which is the current
  mechanism.
- Pricing: the backup carries a "Pricing (Future)" section. Per the `cloudflare` skill's own rule,
  pricing comes from the docs, not from a cached file.

No content was deleted during reconciliation; this file is intact and byte-identical to the
`SKILL.md.backup` that was in the reference tree.
