# Spec — digest round 3b (TRDD-7KY62GNB): apply review findings on commit 6d64e0aac
Repo ~/ai-maestro, branch governance-rules. Files (ONLY these 3):
lib/pillar/index-schema-digest.ts, lib/pillar/index-db.ts (doc comment only), tests/unit/pillar-index-builder-stamp.test.ts.
HARD: SCHEMA_DIGEST must stay 1281849066 (equality test green). If any change would alter it, STOP and report.

1. MEASURE first (scratch script in the session scratchpad, better-sqlite3): does `PRAGMA main.table_list("T")`
   return only the main row when a same-named TEMP T exists? Record the output.
2. Strengthen the temp-table test so EACH of the 5 `main.` qualifiers (table_xinfo, table_list, index_list,
   index_xinfo, foreign_key_list) is load-bearing on its own: give main T a plain index and give temp T a
   different-shaped index and an FK (and differing column shapes as needed) so that unqualifying any ONE
   PRAGMA changes the digest. Then run 5 neuters, ONE qualifier removed at a time, and record the set of
   reddened tests for each. If a qualifier cannot be made to discriminate, say so and why (measured).
   Keep the positive control, and change its comment to say it is a tripwire on SQLite's ordering
   (a SQLite upgrade reordering table_list reddens it with no code bug — that is when the schema filter matters).
3. Code comment above the table_list `.find`: replace "table_list lists temp too, so also select the main row"
   with wording true to step 1's measurement (e.g. belt-and-braces if main.table_list already excludes temp).
4. Doc comment on SCHEMA_DIGEST in index-db.ts: add (a) the digest covers the main schema only — temp objects,
   including TEMP triggers on main tables, are connection-scoped and excluded; (b) an expression index's whole
   key-list text is hashed, so the quoting/case of PLAIN columns in a mixed key list like (x, lower(y)) also counts.
5. Rerun the two round-3 neuters and record reddened sets: (a) drop the expr field, (c) always emit expr: null.
6. Checks: `bash scripts/with-node.sh npx tsc --noEmit`, `npx eslint <3 files> --quiet`,
   `npx vitest run tests/unit/pillar-index-builder-stamp.test.ts`. Capture each to a file in the scratchpad, print exit codes.
Do NOT commit, push, touch ~/.aimaestro, rebuild, or restart anything.
