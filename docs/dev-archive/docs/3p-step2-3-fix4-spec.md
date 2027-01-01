# Step 2.3 fix 4 — comment accuracy + pin "rows and schema untouched" (TRDD-7KY62GNB)

Rationale (one sentence): three sentences in the builder-stamp comments claim more than the code proves, and one of
them ("Its rows and schema are untouched") must be pinned by a test or removed.

Files you own: `lib/pillar/index-db.ts` (COMMENTS ONLY — no code change), `tests/unit/pillar-index-builder-stamp.test.ts`.
Nothing else. No git writes.

## index-db.ts, inside `attempt()` (find with `grep -n "THE STAMP IS READ BEFORE" lib/pillar/index-db.ts`)
1. "so a foreign index at OUR schema version is declined before this binary touches its file" -> replace "touches"
   with "writes to" (the file IS opened and read before the refusal).
2. "(never healed, see NEVER_HEALED)" -> "(never healed: see NEVER_HEALED, which `openIndex` applies and which
   `trddgrep index-verify --repair` goes through too)".
3. "An OLDER version is this lineage's past:" -> "An OLDER version is ASSUMED to be this lineage's past:" and append,
   after the sentence ending "re-stamped.": "Known limit: an older-version file written by a DIVERGED builder (different
   DDL at an older version) cannot be told apart, and would be migrated and re-stamped as ours."
4. The later comment just above `if (stamp !== SCHEMA_DIGEST) db.pragma(...)` (after migrate) says a non-matching
   stamp there is 0 or an older digest "of this same lineage". Reword so it says "assumed to be of this same lineage
   (see the known limit above)". Read the comment whole first; change only that claim.

## tests/unit/pillar-index-builder-stamp.test.ts, test g (the one expecting code 'downgrade' at SCHEMA_VERSION + 1)
After the refusal assertion, reopen the fixture file read-only (better-sqlite3, `{ readonly: true, fileMustExist: true }`)
and assert, with messages:
- `user_version` === `SCHEMA_VERSION + 1`
- `application_id` === `FOREIGN`
- the table list (`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`) equals what the fixture had before
  the open (capture it before calling the code under test, in the same way).
Close the handle.
Do NOT assert journal mode, file bytes, or the absence of -wal/-shm sidecars: applyPragmas switches the file to WAL before the refusal (a known, pre-existing write) and a read-only reopen of a WAL file creates sidecars.

## Neuters (record exact mutation + reddened test names, then revert each)
- N1: in `attempt()`, move the re-stamp line `if (stamp !== SCHEMA_DIGEST) db.pragma(\`application_id = ${SCHEMA_DIGEST}\`)`
  to BEFORE the `migrate(db)` call -> test g's application_id assertion must redden. Revert.
- N2: delete the `currentVersion(db) === SCHEMA_VERSION` conjunct from the foreign check. Check order (verified): the foreign check is in attempt() before applyPragmas; 'downgrade' is thrown inside migrate() (`grep -n "code: 'downgrade'" lib/pillar/index-db.ts`). So under N2 BOTH test e (older foreign stamp must migrate; now refused) AND test g (newer file; now 'foreign-builder' not 'downgrade') must redden (
  name every reddened test and its failing assertion). If either e or g stays green, say so. Revert.
Confirm with `cmp` or `fastedit diff` that index-db.ts code (non-comment lines) is identical to before after reverts.

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts ~/ai-maestro/tests/unit/pillar-index-open.test.ts` — read FILE count (2) and test names.
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/lib/pillar/index-db.ts ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts --quiet`
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit > /tmp/fix4b-tsc.txt 2>&1; echo $?` — read whole.
- `git -C ~/ai-maestro diff -- lib/pillar/index-db.ts` (paste in report) and `fastedit diff` for the test file.
