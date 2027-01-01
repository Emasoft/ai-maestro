# optA structural SCHEMA_DIGEST (TRDD-7KY62GNB 2.3)

Literal: SCHEMA_DIGEST = 1547743508 (was 531618039). Computed by running deriveStructuralDigest on a fresh :memory: db after migrate() (scratch runner optA/run.mts via tsx); the test asserts equality.

Files: NEW lib/pillar/index-schema-digest.ts (deriveStructuralDigest + exported deriveStructuralCanonical for the positive control); lib/pillar/index-db.ts (literal, doc comment, 4 markers removed, openIndex untouched); tests/unit/pillar-index-builder-stamp.test.ts (marker derivation removed; equality, positive control 3 tables/1 virtual/5 indexes/5 shadows absent, stability x2, 15 mutations, all 6 behavioural tests kept). Backups: scratchpad/optA/{index-db.ts,pillar-index-builder-stamp.test.ts}.

Fixture note: whitespace normalization only collapses runs; it does not remove space next to punctuation, so "( x" differs from "(x" inside CHECK/WHERE. The stability test uses run-collapsing only there (documented limit: other textual edits still change the digest).

Checks: tsc --noEmit rc=0, 0 lines; eslint . --quiet rc=0, 0 lines; stamp test rc=0, 25/25; `vitest run tests/unit/pillar`: 20 files expected (find count 20), 20 ran: 19 passed, 1 failed (pillar-grep-cli.test.ts, 2 tests) rc=1. Those 2 failures are live-corpus pins (MANDATE-FORGED ERROR rows on 5 cards, STALE-COLUMN WARN) caused by the dirty working-tree TRDD cards, unrelated to this change.

Neuter sets (feature removed from derivation -> reddened tests; E = "SCHEMA_DIGEST equals structural digest" equality test):
- type {E, column type}; notnull {E, notnull}; default {E, default}; pk {E, pk}; unique {E, index uniqueness}; desc {E, index DESC}; coll {E, index collation}
- where {partial WHERE only}; checks {CHECK only}; fks {foreign key only}; extras {trigger, view}
- virtualSql {E, FTS tokenizer}; shadow-exclusion removed {E, positive control}
- origin {E}; partial-flag {E}; seqno {E}; cid {E}; index-column-name {E}; key=1 filter removed {E}; (these have no dedicated mutation; only caught by equality; seqno/cid/name are redundant with order mutation which still passes because array order is retained)
- hidden-skip removed: {} none (no hidden columns exist in this schema; untestable here)
- quote-aware CHECK keyword skip removed: {} none (no literal contains the word CHECK)
- quote-aware paren scanning removed {CHECK mutation with ')' in literal}
- whitespace collapse removed {stability}; comment strip removed {stability}
Files restored after each neuter (cmp confirmed identical to optA/digest.orig).
