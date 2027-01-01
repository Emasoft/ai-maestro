# Spec — option A: structural SCHEMA_DIGEST (TRDD-7KY62GNB, Step 2.3)

USER chose option A (2026-10-22, verbatim: "A"). Replace the marker-source digest with a digest of
the schema SQLite actually builds. Repo: ~/ai-maestro (branch governance-rules).

## Files
- NEW `lib/pillar/index-schema-digest.ts` — exported PURE function
  `deriveStructuralDigest(db: Database.Database): number`. Only tests call it (the runtime keeps a
  literal; no load-time cost). Import Database type the same way index-db.ts does, with RELATIVE
  imports only (no `@/`).
- `lib/pillar/index-db.ts` — set `SCHEMA_DIGEST` to the new value; rewrite its doc comment (36-41);
  REMOVE the 4 markers `// <schema-digest-source>` / `// </schema-digest-source>` (lines ~89, 236,
  261, 271) and nothing else around them. Do not touch the openIndex stamp logic (~745-776).
- `tests/unit/pillar-index-builder-stamp.test.ts` — replace `deriveSchemaDigest(source)` (marker
  text) with the structural derivation. KEEP every existing behavioural test (fresh stamped,
  unstamped adopted, foreign refused + untouched, foreign older migrated, own v3 migrated, foreign
  newer = downgrade). Temp dirs only.

## The derivation (reference probe: scratchpad/m2/d.mts — reuse its logic)
On a db that has run `migrate()`:
1. Read `sqlite_master`. Virtual tables = `CREATE VIRTUAL TABLE` rows. Shadow tables = names starting
   `<vt>_` — EXCLUDE them. Today: real `files, records, edges`; virtual `records_fts`; shadows
   `records_fts_{config,content,data,docsize,idx}`.
2. Per non-shadow table: `table_xinfo` columns {name,type,notnull,dflt_value,pk} — DROP `hidden`
   and SKIP every column with hidden != 0 (SQLite-version-sensitive, review change 1). For the
   virtual table, columns come from its normalized SQL (below), not xinfo.
3. Per table `index_list`, skipping origin='pk' and `sqlite_autoindex_*`; per index {name, unique,
   origin, partial} + `index_xinfo` rows with key=1 only {seqno,cid,name,desc,coll} (drop the
   trailing cid -1 / key=0 rows).
4. Text-only features, normalized (strip `/* */` and `--` comments OUTSIDE string literals, collapse
   whitespace OUTSIDE string literals, trim): partial-index WHERE clause; CHECK clauses extracted from
   the table's CREATE SQL with a STRING-LITERAL-AWARE paren-balanced scanner (`'…'` with `''`
   escapes, `"…"`, backtick, `[…]`); every `trigger` and `view` row's SQL; the virtual table's SQL.
5. Foreign keys: `foreign_key_list` rows {table,from,to,on_update,on_delete,match,seq}.
6. Do NOT hash rootpage, sqlite_master.sql of normal tables (ALTER rewrites it), user_version
   (already guarded separately), or row content.
7. Canonical key-sorted JSON → sha256 → `(parseInt(hex.slice(0,8),16) >>> 1) || 1`.

## Doc comment on SCHEMA_DIGEST must say (review changes 2, 7, 8)
- What it hashes (step list above, one line each) and that comments/whitespace in the TS source or
  inside SQL cannot change it — and that OTHER textual edits inside the WHERE/CHECK/trigger/view/
  virtual-table SQL still can (case, quoting, option order). Do not claim "can never" beyond that.
- KNOWN LIMIT: row derivation (MIGRATIONS run bodies, REQUIRED_TABLES) is NOT covered; two builders
  with identical DDL but different re-derivation at the same SCHEMA_VERSION share a stamp — that is
  SCHEMA_VERSION's job.
- WHY: after first publish, any change to the derivation or the DDL needs a SCHEMA_VERSION bump,
  which means appending a (possibly no-op) ladder step, because MIGRATIONS is append-only —
  bumping the constant alone makes migrate() fail on a missing step.

## Tests to add (review changes 1, 3-7)
- Equality: fresh `:memory:` + migrate → `deriveStructuralDigest(db) === SCHEMA_DIGEST`. On
  mismatch the assertion MESSAGE says: "if you did not change the schema this is derivation/SQLite
  drift — do NOT just update the literal; bump SCHEMA_VERSION with a (no-op) migration step".
- Positive control: 3 real tables, 1 virtual, 5 user indexes collected; AND the 5 shadow names are
  each asserted ABSENT from the canonical JSON.
- Stability: (a) two independent fresh migrate() runs give equal digests; (b) a schema built from
  DDL differing only in whitespace + comments + redundant parentheses gives an equal digest.
- Mutations — each built by RECREATING (DROP + CREATE with altered DDL, or DROP INDEX + CREATE
  INDEX; FTS tokenizer change = DROP + recreate records_fts), never ALTER; each must CHANGE the
  digest: column type, notnull, default, pk, added column, index uniqueness, index column order,
  index DESC, index collation, partial WHERE, CHECK (containing a `)` inside a string literal, e.g.
  `CHECK (x <> 'a)b')`), foreign key, trigger, view, FTS tokenizer.
- Neuter runs (record in the report): for EACH collected field/feature, remove it from the
  derivation and record WHICH tests redden as a set ("dropping notnull reddens {…}"). Restore after
  each. Not "exactly one test".

## Then
- Compute the new literal by running the derivation (never type it from memory); record it.
- `bash scripts/with-node.sh npx tsc --noEmit`, `npx eslint . --quiet` (both: zero output lines =
  pass, capture to files, print exit codes), `npx vitest run tests/unit/pillar-index-builder-stamp.test.ts`
  and `npx vitest run tests/unit/pillar` (compare file count to what you passed). Report exit codes.
- Do NOT commit, do NOT touch any live index under ~/.aimaestro, do NOT rebuild or restart the server.
