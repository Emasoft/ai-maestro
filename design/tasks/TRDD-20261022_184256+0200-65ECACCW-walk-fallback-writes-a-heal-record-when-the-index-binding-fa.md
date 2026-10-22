---
trdd-id: 65ECACCW
title: Walk fallback writes a heal record when the index binding fails to load
column: testing
status: tasked
created: 2026-10-22T18:42:56+0200
updated: 2026-10-22T19:47:39+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-22T18:42:56+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
implementation-commits: [eab736c60]
---

# Walk fallback writes a heal record when the index binding fails to load

When the better-sqlite3 binding is missing, the walk fallback wrote a *.heal.json heal record. A load failure is not index damage, so this pollutes the heal ledger read by the NEVER_HEALED logic and the tick.

Found in the Step 3 relocatability matrix (docs_dev/20261022_183247+0200-step3-relocatability-matrix.md).

The fix belongs with the planned lazy better-sqlite3 loader.

## Approval log

- 2026-10-22T18:42:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-22T19:38:26+0200 — CORRECTION (to commit eab736c60's message; revised in place several times; current text as of 2026-10-22T19:42:48+0200): (1) the commit message's 'pinned as a pair' (its words: removing the position guard alone stays green) is CONFIRMED by the measurement in (2) — only removing both guards reddens; what is RETRACTED is its 'removing the join (N1) reddens 3 tests' as evidence for the guards — that N1 was the round-3 redaction-join neuter (worker report docs_dev/20261022_193056+0200-loader-round5-report.md and earlier rounds), not an openIndex guard. (2) MEASURED 2026-10-22, files pillar-sqlite-loader + pillar-index-verify (49 tests), neutered diffs recorded in docs_dev/20261022_193848+0200-65ec-neuter-proof-report.md: class guard only removed → 49/49 pass, rc=0 (nothing reddens); position guard only removed → 49/49 pass, rc=0 (nothing reddens); both removed → rc=1, 3 failed / 46 passed, all in pillar-sqlite-loader (pillar-index-verify 37/37 pass); failing tests: 'loadSqlite in-process > openIndex with sqlite unavailable throws SqliteUnavailableError and leaves a real index untouched'; 'bundled trddgrep with better-sqlite3 unavailable (subprocess) > MISSING PACKAGE: board exits 0, matches --no-index byte for byte, falls back loudly, writes no heal file'; 'bundled trddgrep with better-sqlite3 unavailable (subprocess) > PACKAGE PRESENT, BINARY MISSING (the card bug): a real index is not nuked, no heal file, walk answers'. So each guard alone is redundant with the other; these 49 tests pin only that at least one exists (the full suite was not neutered). (3) REASONED, NOT MEASURED: the class guard is unreachable in production today because loadSqlite() runs first and caches only a working constructor, so a later failure is a native error, never SqliteUnavailableError; DECISION: keep it as a defensive guard against a future opener added inside the heal try (the second loadSqlite() call inside openIndex (lib/pillar/index-db.ts at eab736c60) calls loadSqlite() again, but once the top-of-function loadSqlite() in openIndex succeeded it returns the cached constructor); its code comment (index-db.ts, the WHY (TRDD-65ECACCW) defence-in-depth line in the outer catch) already says so, so no follow-up is owed. (4) the commit ran 4 pillar test files, not the full suite. (5) better-sqlite3 lib/database.js:48 (better-sqlite3 12.8.0) covers only the missing-binary retry (read, not reproduced); the missing-package retry rests on Node not caching a failed require (not reproduced). (6) whether the running server carries this change is unverified (needs yarn build && pm2 restart ecosystem.config.js --update-env, then grep .next/server for sqlite-unavailable).
- 2026-10-22T19:38:38+0200 — column → testing. eab736c60 landed; deploy unverified

## Acceptance

- [x] eab736c60 landed: lazy loader, position guard and class guard, 4 pillar test files green (100 tests: pillar-sqlite-loader, pillar-index-verify, pillar-index-builder-stamp, pillar-closure-no-alias, run at eab736c60)
- [ ] full yarn test suite green with eab736c60
- [ ] deployed: yarn build and pm2 restart ecosystem.config.js --update-env, then grep .next/server for sqlite-unavailable finds it
- [ ] missing-package fallback reproduced against the real bundle, or explicitly waived with a reason
