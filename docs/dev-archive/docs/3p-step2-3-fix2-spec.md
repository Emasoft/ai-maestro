# Step 2.3 fix 2 — a foreign stamp on a NEWER-schema file is a downgrade, not a foreign builder (TRDD-7KY62GNB)

Rationale (one sentence): a file at a schema version above ours must take the existing downgrade
path (refuse, leave it alone), so the foreign-builder refusal may fire only at exactly our version.

Files you own: `~/ai-maestro/lib/pillar/index-db.ts`,
`~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts`. Nothing else.

## Code — index-db.ts, `attempt()`
- The foreign check reads `currentVersion(db) >= SCHEMA_VERSION`. Change `>=` to `===`, so a
  `user_version > SCHEMA_VERSION` file falls through to the existing downgrade handling
  (read how `migrate()` / the downgrade check reports it; do not change that code).
- Update the WHY comment at the check: equal version + different stamp = a different builder;
  newer version = downgrade (another, newer tool owns the file); older = our lineage, migrate.
- Add one sentence to the comment: the downgrade path runs `applyPragmas` (a WAL write) before it
  refuses; that is pre-existing and is NOT changed here.

## Tests — pillar-index-builder-stamp.test.ts
- New test (g): a file stamped with a foreign `application_id` and `user_version = SCHEMA_VERSION + 1`
  makes the open fail with fault code `downgrade` (NOT `foreign-builder`). Assert the code.
  Build the file the same way the other tests in this file build theirs.

## Neuter (record exact mutation + reddened test names, then revert)
- N1: restore `>=` → test (g) must redden (and only it).

## Checks
- `bash ~/ai-maestro/scripts/with-node.sh npx vitest run ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts ~/ai-maestro/tests/unit/pillar-index-open.test.ts` — read the FILE count.
- `bash ~/ai-maestro/scripts/with-node.sh npx eslint ~/ai-maestro/lib/pillar/index-db.ts ~/ai-maestro/tests/unit/pillar-index-builder-stamp.test.ts --quiet`
