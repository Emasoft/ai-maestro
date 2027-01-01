# Spec — lazy better-sqlite3 loader (TRDD-65ECACCW, eht of TRDD-7KY62GNB)

## The bug (verified by the orchestrator, file:line)
1. When the native binding is missing, `new Database(file)` in `lib/pillar/index-db.ts` `openIndex` -> `attempt()` (~926)
   throws "Could not locate the bindings file". The outer catch (~980-1000) is not NEVER_HEALED and not busy, so it
   runs `recordHeal(ledger, {reason: 'open failed'})` AND `nuke(file)` — it DELETES a healthy index, then the retry
   throws the same error. A load failure is not damage: no heal record, no deletion.
2. Static value imports `import Database from 'better-sqlite3'` in `lib/pillar/index-db.ts:25`,
   `lib/pillar/index-verify.ts:37`, `scripts/reap-pillar-index.mjs:14`. In an esbuild bundle (`--external:better-sqlite3`)
   these are hoisted, so a MISSING PACKAGE crashes every entry point at load (ERR_MODULE_NOT_FOUND, rc 1) with no walk
   fallback. Evidence: docs_dev/20261022_183247+0200-step3-relocatability-matrix.md lines 11 and 37-38.

## The change
- New `lib/pillar/sqlite-loader.ts`: `loadSqlite(): typeof Database` (type-only import of better-sqlite3).
  `createRequire(import.meta.url)('better-sqlite3')` inside a try, then ONE probe `new Database(':memory:')` + close
  (better-sqlite3 loads its native binding in the constructor, not at require — the probe is what detects a missing
  binary). Cache the module on success and the error on failure. On failure throw `SqliteUnavailableError`
  (`code = 'sqlite-unavailable'`, message names better-sqlite3, the cause, and "the index needs it: native build,
  Node 22-25; the corpus is unaffected"). Relative imports only (no '@/').
- `index-db.ts`, `index-verify.ts`: `import type Database`, and call `loadSqlite()` wherever a value is constructed.
  In `openIndex`, call `loadSqlite()` FIRST (before the takeover branch and before mkdir), outside every catch that heals,
  so the error propagates unchanged: no ledger write, no nuke. Check every other `new Database` in the pillar closure
  (`grep -rn "new Database" lib/pillar scripts/*.mjs`) — each goes through the loader.
- Callers: `scripts/trddgrep.mjs` `tryIndex` already warns and walks; keep it. `trddgrep index-verify`: on
  `SqliteUnavailableError` (now possible at call time, not only at import) print the existing two-line message and exit 2.
  `scripts/reap-pillar-index.mjs`: load via the loader (it is .mjs: import the .ts loader the way the file already imports
  .ts siblings, or inline the same createRequire+probe if it imports none — say which and why); exit 2 with a one-line message.
  pillars-lint: find its entry (`grep -rn pillars-lint package.json scripts`); it must warn and walk or exit 2, never crash.

## Tests (new file tests/unit/pillar-sqlite-loader.test.ts)
- In-process: an exported test seam on the loader (e.g. `_setSqliteLoaderForTesting(fn | null)`) that makes `loadSqlite`
  throw. Seed a REAL index with the real binding first, record its sha256, then with the seam failing call `openIndex`:
  assert it throws `SqliteUnavailableError`, the file sha is unchanged, and no `*.heal.json` exists. Restore the seam in
  `afterEach`.
- Subprocess (the case the bug report is about): bundle `scripts/trddgrep.mjs` with `node_modules/.bin/esbuild` using the
  exact command in the matrix report line 6, into a fresh `fs.mkdtempSync(os.tmpdir())` dir (no node_modules above it;
  delete NODE_PATH from the spawn env; HOME and AIM_PILLAR_INDEX_DIR redirected to tmp). Run `board` on a tiny fixture
  corpus: rc 0, stdout byte-identical to the same bundle run with `--no-index`, stderr contains the fallback line, no
  `*.heal.json` under the index dir. Positive control: assert the bundle file exists and is > 100 KB.
- Neuters (apply, run the test file, record WHICH tests redden by name, restore, show `git diff` clean):
  N1 move `loadSqlite()` back inside the healing try in openIndex -> the sha/heal test must redden.
  N2 restore the static `import Database from 'better-sqlite3'` in index-db.ts -> the subprocess test must redden.

## Checks (capture each to a file, report exit codes)
`bash scripts/with-node.sh npx tsc --noEmit`, `bash scripts/with-node.sh npx eslint <touched files> --quiet`,
`bash scripts/with-node.sh npx vitest run tests/unit/pillar-sqlite-loader.test.ts tests/unit/pillar-index-verify.test.ts tests/unit/pillar-index-builder-stamp.test.ts tests/unit/pillar-closure-no-alias.test.ts` (count files run = 4).
Do NOT change SCHEMA_VERSION (5) or SCHEMA_DIGEST (1281849066).
