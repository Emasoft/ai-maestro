# Step 2.3 fix 1 — the builder stamp must not strand indexes at the next schema bump (TRDD-7KY62GNB)

Rationale (one sentence): a stamp mismatch means "a different builder" only at the CURRENT schema
version; an older-version file is our own lineage's past and must migrate and be re-stamped.

Files you own: `lib/pillar/index-db.ts`, `tests/unit/pillar-index-builder-stamp.test.ts`. Nothing else.

## Code — `lib/pillar/index-db.ts`, `attempt()`
1. Read the current foreign check (it reads `application_id` before `applyPragmas`, throws
   `IndexFaultError` 'foreign-builder' when stamp is not 0 and not `SCHEMA_DIGEST`).
2. Change it so the foreign refusal fires ONLY when `user_version >= SCHEMA_VERSION` (read
   `user_version` the same way the existing downgrade check does; keep the existing downgrade
   check and its ordering — read it first, do not change what a `user_version > SCHEMA_VERSION`
   file does). Below `SCHEMA_VERSION`, let `migrate(db)` run.
3. After `migrate(db)` succeeds: if the stamp is not `SCHEMA_DIGEST`, write
   `application_id = SCHEMA_DIGEST` (covers stamp 0 AND an older stamp). Replace the current
   `if (stamp === 0)` with this.
4. The stamp write is a WRITE and can throw `SQLITE_BUSY` under contention. Find how `attempt()`
   (or its caller) classifies a busy error today (look for `isBusyError` / the `'busy'` fault code).
   Make sure a busy error from the stamp write is classified as `'busy'`, never as damage. If the
   existing classification already covers any throw inside `attempt()`, state the file:line that
   proves it in your report and change nothing; otherwise wrap the write with that mapping.
5. Keep a WHY comment at the check: an older-version stamp is our own lineage (MIGRATIONS is
   append-only, so every bump changes the digest); refusing it would strand every index at the
   first schema change.

## Tests — `tests/unit/pillar-index-builder-stamp.test.ts`
- Change the import `@/lib/pillar/index-db` to a relative import (`../../lib/pillar/index-db`).
- INVERT test (e): a file with a foreign stamp at an OLDER `user_version` (e.g. 3) is MIGRATED
  (no throw), ends at `SCHEMA_VERSION`, and is re-stamped to `SCHEMA_DIGEST`; its existing rows
  survive if the migration path keeps them (assert what the code actually does — read migrate).
- New test (f): a file stamped with `SCHEMA_DIGEST` but at an older `user_version` migrates and
  stays stamped `SCHEMA_DIGEST`.
- Test (d) (foreign stamp at current version refused, file untouched): find the REAL heal-ledger
  path in `index-db.ts` (grep `heal` — the ledger filename and location). If the test's
  `${db1}.heal.json` is not that path, fix the assertion to the real path.
- Each test asserts the REASON (fault code / exact stamp value), not just "did not throw".

## Neuters (record exact mutation + reddened test names, then revert each)
- N1: restore the old rule (foreign at any version) → (e) must redden.
- N2: remove the re-stamp after migrate → (e) must redden (f stays green — say if not).
- N3: make the heal path record a heal for the foreign case (e.g. call the ledger writer before
  throwing) → (d)'s ledger assertion must redden. If it stays green, the assertion is vacuous: fix it.
- N4: `SCHEMA_DIGEST + 1` in the constant → test (a) must redden.

## Checks (run with absolute paths; Node via the wrapper)
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts ~/ai-maestro/tests/unit/pillar-index-open.test.ts` — read the FILE count too.
- `bash ~/ai-maestro/scripts/with-node.sh npx tsc --noEmit` (capture to a file, read whole).
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/lib/pillar/index-db.ts ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts --quiet`
- `git -C ~/ai-maestro diff --stat -- lib/pillar/index-db.ts tests/unit/pillar-index-builder-stamp.test.ts`
