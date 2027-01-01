# Step 2.3 — builder stamp so two index builders never delete each other's index (TRDD-7KY62GNB)

Rationale (one sentence): two binaries at the same SCHEMA_VERSION but with different DDL
must refuse each other's index (fall back to the walk) instead of "healing" it by deletion.

## Design (decided; advisor-reviewed)
- Stamp = SQLite `PRAGMA application_id` (32-bit header field; older binaries never read it,
  so no SCHEMA_VERSION bump and no 'downgrade' seen by the old server).
- `export const SCHEMA_DIGEST = <int>` in `lib/pillar/index-db.ts`: a HAND-SET constant equal to
  the first 31 bits of sha256 over the schema source (see test below); if that value is 0 use 1.
- New fault code `'foreign-builder'` added to `IndexFaultCode` (with a doc comment: CONTENTION OF
  BUILDERS, NOT DAMAGE — the index belongs to a binary with different DDL; answer from the walk,
  never rebuild) AND to `NEVER_HEALED` (the ONE set; line ~694). Do not add a second set.

## Code — `lib/pillar/index-db.ts` ONLY
1. Wrap the `MIGRATIONS` array (line ~74) and `REQUIRED_TABLES` (line ~244) each between marker
   comments `// <schema-digest-source>` and `// </schema-digest-source>` (two marked blocks).
2. Inside `openIndex`'s `attempt()`, ORDER IS LOAD-BEARING:
   open -> read `db.pragma('application_id', { simple: true })` -> decide -> THEN `applyPragmas`
   -> `migrate` -> validate. Reading BEFORE applyPragmas matters because applyPragmas sets
   `journal_mode = WAL`, which is persistent: a foreign index must not be rewritten by us before
   we decline it. Decide:
   - stamp != 0 && stamp != SCHEMA_DIGEST -> throw `IndexFaultError({code:'foreign-builder', detail:
     'index built by a binary with schema digest <stamp>, this binary is <ours> — answering from the
     walk; NOT damage, do not rebuild'})` at ANY user_version (before migrate, so our ladder never
     runs on their schema).
   - stamp == 0 -> continue; after `migrate` succeeds, `db.pragma(\`application_id = ${SCHEMA_DIGEST}\`)`
     (adopt once; covers brand-new files and every pre-stamp v5 file). Comment: SCHEMA_DIGEST is a
     literal constant, never input, so the interpolation is safe.
   - stamp == SCHEMA_DIGEST -> continue.
   The existing rethrow `if (err instanceof IndexFaultError && NEVER_HEALED.has(err.fault.code)) throw err`
   already lets it escape un-healed — confirm it, do not duplicate it.
3. Do NOT touch `index-verify.ts`, `index-open.ts` or `scripts/` (other workers). Callers already
   catch any throw and fall back: `scripts/trddgrep.mjs` `tryIndex()` catches everything;
   `scripts/pillars-lint.mjs:110` maps a throw to exit 2 (could not run). Report if you find a
   caller that would CRASH on the new code instead.

## Tests — NEW `tests/unit/pillar-index-builder-stamp.test.ts` (temp dirs only, never real $HOME)
- (a) derive: read `lib/pillar/index-db.ts`, extract the text between every marker pair, drop
  blank lines and lines whose trimmed form starts with `//`, collapse runs of whitespace to one
  space, sha256 the joined text, take `parseInt(hex.slice(0,8),16) >>> 1`, map 0 -> 1; assert
  `SCHEMA_DIGEST === derived`. Failure message must print the derived value so a dev can copy it.
  Positive control: assert at least 2 marker blocks were found and each is > 200 chars.
- (b) fresh index via `openIndex(tmpfile)` -> `application_id` equals SCHEMA_DIGEST.
- (c) pre-stamp adoption: create a valid v5 index with openIndex, close, set application_id = 0
  with raw better-sqlite3, reopen with openIndex -> stamp now SCHEMA_DIGEST, row count unchanged.
- (d) foreign stamp: valid index, set application_id = SCHEMA_DIGEST ^ 1 (raw), reopen -> throws
  IndexFaultError with `fault.code === 'foreign-builder'`; the file STILL EXISTS; its
  application_id is unchanged; the heal ledger file (`<file>.heal.json`) was NOT written;
  `PRAGMA journal_mode` on the file is whatever it was before (record it before the reopen).
- (e) foreign stamp at an OLDER user_version (set user_version = 3 raw as well) -> same refusal,
  user_version still 3 afterwards (our ladder did not run).

## Neuters (record mutation + reddened test names, then revert each)
- N1 change one column name inside a migration's DDL without changing SCHEMA_DIGEST -> (a) reddens.
- N2 remove 'foreign-builder' from NEVER_HEALED -> (d) reddens (the index gets deleted/rebuilt).
- N3 move the stamp check AFTER applyPragmas -> (d)'s journal_mode assertion reddens (if it does
  not, say so plainly — it means the fixture was already WAL; then set the fixture to
  `journal_mode = DELETE` before stamping it foreign and re-run).
- N4 move the stamp check after migrate -> (e) reddens.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts` and every `tests/**/pillar-index*.test.ts`
- `bash …/with-node.sh npx tsc --noEmit`; eslint on touched files `--quiet`
- `git -C ~/ai-maestro diff --stat` — only index-db.ts and your test.
