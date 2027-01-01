# Lazy sqlite loader report (TRDD-65ECACCW)

Files: lib/pillar/sqlite-loader.ts (new), index-db.ts, index-verify.ts, scripts/reap-pillar-index.mjs, scripts/trddgrep.mjs, tests/unit/pillar-sqlite-loader.test.ts (new). pillars-lint unchanged: it dynamically imports index-open.ts, danglingTrddRefs throws, and its uncaughtException handler exits 2 with the message (INFERRED from reading; not run).
Edit tools: fastedit for most; Edit tool for 3 multi-line edits fastedit refused (index-verify.ts x2, reap/trddgrep import removal); small python replaces on my own new loader file, the test's env typing, and neuter runs.

Design
- loadSqlite(): nodeModule.createRequire(import.meta.url)('better-sqlite3') + ':memory:' probe; SUCCESS-ONLY cache (failure not cached, so a long-running server recovers; comment in code). Default import of node:module, not named createRequire: the pillar bundle banner declares createRequire itself and a named binding made the bundle a SyntaxError (found by the first subprocess run). Test seam _setSqliteLoaderForTesting.
- openIndex calls loadSqlite() first, outside every heal catch. takeOverForeign and attempt use new (loadSqlite())(...). No remaining new Database in pillar closure except reaper (via loader).
- verifyIndexFile loads before its try (no per-file 'unreadable'). Sweep catches SqliteUnavailableError: returns ONE verdict state 'unavailable' (file = dir), recorded [], no ledger. Tick logs one line. New IndexVerifyState 'unavailable'.
- trddgrep index-verify: loadSqlite() inside the existing guarded block -> existing two-line message, exit 2 (covers --all and --repair).
- Reaper: dynamic import of ../lib/pillar/sqlite-loader.ts like its sibling .ts imports; exit 2 one line. Manual check with bundle in a no-node_modules dir: rc=2 with message (not a committed test).
- next.config.js: webpack externals has 'better-sqlite3': 'commonjs better-sqlite3' (server side); no serverExternalPackages key. createRequire(import.meta.url) in the .next bundle is a runtime require relative to the rewritten import.meta.url (INFERRED, not built per instructions); needs a yarn build + live check by orchestrator.

Checks
- tsc --noEmit rc=0 (after fixing one test typing error); eslint on touched ts files --quiet rc=0
- vitest 4 files (loader, index-verify, builder-stamp, closure-no-alias): 4 files, 93 tests, rc=0; loader file alone 5 passed after the last edit.
- yarn install by other worker: no strange failures seen.

Neuters (tree restored, cmp with saved copy identical; note files carry other uncommitted edits so git diff is not empty by design)
- N1 remove top loadSqlite() in openIndex: reddened "openIndex with sqlite unavailable throws ... untouched", "MISSING PACKAGE: board exits 0...", "PACKAGE PRESENT, BINARY MISSING...". Others green.
- N2 static `import Database` in index-db.ts: first attempt (type-position only) stayed green because esbuild elides an unused value import; added `export const _n2StaticUse = Database` to make it a real use -> reddened ONLY "MISSING PACKAGE: board exits 0...". Restored.

Untested entry points: scripts/reap-pillar-index.mjs and scripts/pillars-lint.mjs have no test (reaper only manually checked); prrdgrep/specgrep not tested.
Addendum items 1-4,6 done (tests: binary-missing package copy w/o build/deps, require.resolve control, sweep/tick seam test, no failure cache).
