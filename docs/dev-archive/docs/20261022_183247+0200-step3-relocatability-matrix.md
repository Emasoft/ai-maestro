# Step 3 relocatability matrix (measure only; no source changed)

Artifacts: /tmp/3p-bundle (dist/, run.sh, tsx.sh, out/). All claims MEASURED unless marked INFERRED.

## Build (step 2)
esbuild --bundle --format=esm --platform=node --target=node22 --external:better-sqlite3 + createRequire banner, from ai-maestro/node_modules/.bin/esbuild. Entries: trddgrep (733 KB), prrdgrep (203 KB), specgrep (203 KB), pillars-lint (177 KB), reap-pillar-index (6 KB). All 5 rc=0, ZERO warnings (log files 0 bytes). (First attempt rc=127 was my zsh word-splitting of a command variable, not esbuild.)

## better-sqlite3 install (step 3)
- `npm i --omit=dev better-sqlite3@^12.8.0` rc=0 resolved 12.11.1, but global npm config has ignore-scripts=true so NO native binary was built (no build/Release). `npm rebuild` also rc=0 with no binary. A hook blocked `--ignore-scripts=false`.
- Reinstalled exact 12.8.0 (matches ai-maestro package.json range and installed version) rc=0 and COPIED the prebuilt better_sqlite3.node from ai-maestro/node_modules/better-sqlite3/build/Release (ABI node22). So the native binary in the matrix is borrowed, not built by npm. A real consumer install must run better-sqlite3 install scripts (or ship prebuilt). 
- With the JS package present but binary missing (my first runs, MEASURED): tools did NOT crash: stderr "trddgrep: the index could not answer — Could not locate the bindings file ... trddgrep: falling back to the corpus walk", rc=0, stdout byte-identical to tsx; a *.heal.json was written in the fake HOME index dir.

## (a) ai-maestro/design, bundle vs tsx CLI (step 5). Same cwd=ai-maestro, same HOME, --design-dir ~/ai-maestro/design; env var AIM_PILLAR_INDEX_DIR unset and set (set -> /tmp/3p-bundle/idx; unset -> $HOME/.cache/3-pillars/pillar-index)
| verb | unset: bundle rc / tsx rc / cmp | set: bundle rc / tsx rc / cmp |
|---|---|---|
| help | 0/0 IDENTICAL | 0/0 IDENTICAL |
| lint | 1/1 IDENTICAL (findings, not crash) | 1/1 IDENTICAL |
| board | 0/0 IDENTICAL | 0/0 IDENTICAL |
| next | 0/0 IDENTICAL | 0/0 IDENTICAL |
| env | 0/0 IDENTICAL (re-run with identical HOME; first run differed only by the HOME path text) | 0/0 same verb, HOME-path diff only in first run |
| show E5AAE555 | 0/0 IDENTICAL | - |
Stderr empty on all. Caveat: lint output embeds paths relative to cwd, so bundle run from /tmp/3p-bundle cwd differs from tsx run from ai-maestro cwd (DIFF caused by cwd, confirmed IDENTICAL once cwd equalised, MEASURED on dotenclave and ai-maestro).
Other tools (bundled, run outside ai-maestro, cwd /tmp/3p-bundle): prrdgrep --help rc0, prrdgrep env rc0, specgrep --help rc0, specgrep env rc0, pillars-lint (cwd ai-maestro) rc0 "806 documents ... DAG holds", reap-pillar-index --help rc0 (usage). Not cmp-ed against tsx (only trddgrep was cmp-ed).

## (b) 3 other corpora (~/Code/{ai-maestro-web-scenario-tester,claude-acct-switcher,dotenclave}/design; note the find needs a trailing slash on ~/Code because it is a symlink)
board and next: bundle rc0 / tsx rc0, IDENTICAL on all 3. lint: rc1/rc1 on all 3; stdout DIFF with different cwd (relative-path text); IDENTICAL on dotenclave with equal cwd; the other two INFERRED same cause, not re-run with equal cwd. Stderr empty.

## (c) fresh git project, (d) non-git folder
Both need design/tasks pre-created: `trddgrep new` otherwise rc2 "no TRDD corpus at .../design". `--author test` rc2 (not an identity); `--author user` works. `trddgrep new --title T --task-type docs --author user` rc0 in both, warns "no project-id ... PRRD.md absent" (stderr, expected). Then board/lint/next/env/validate rc0 in both; env shows corpus_rule=no-git for the non-git folder. Index sqlite is created under $HOME/.cache/3-pillars/pillar-index/<dir>-<hash>.sqlite for both. `archive <id>` without --approver rc2 (no project-id to derive identity); `archive <id> --approver user --as cancelled` rc0 and moved the card to design/archived (standalone archive works from the bundle, MEASURED).

## Step 6 archive/aid blocker
Could NOT drive the real aid path (needs a registered live agent + AID_AUTH; not done to avoid touching real state). Reproduced in isolation: bundling an entry that imports lib/trdd-authz.ts and running it -> `ReferenceError: __dirname is not defined` at next/dist/compiled/ua-parser-js (dist/iso.mjs). Still reproduces (MEASURED for the module; the CLI call path is INFERRED from the diagnosis + code at trddgrep.mjs:1675-1680). Other failing verbs found: none; the lazy import means every other verb run above works. Standalone (user/main-agent) archive does not touch next.

## Step 7 real ~/.aimaestro writes
`find ~/.aimaestro/pillar-index -newer /tmp/3p-bundle/MARKER` returned nothing: no files written there by bundle runs (MARKER touched after build, before all runs). All index files went under fake HOME or AIM_PILLAR_INDEX_DIR. (Both HOME=/tmp/3p-bundle/home always set, so this proves containment only because HOME was overridden.) Note: with unset AIM_PILLAR_INDEX_DIR the default dir is $HOME/.cache/3-pillars/pillar-index, not ~/.aimaestro/pillar-index, in this mode.

## Step 8 better-sqlite3 package removed (renamed node_modules/better-sqlite3)
trddgrep board rc1, trddgrep lint rc1, pillars-lint rc1, reap-pillar-index --help rc1: all CRASH at load with ERR_MODULE_NOT_FOUND "Cannot find package better-sqlite3" (esbuild hoists the static external import), stdout empty -> NO fallback to the walk. Only the binary-missing case (above) falls back. prrdgrep/specgrep do not import it (not tested here; INFERRED from zero externals in diagnosis). Package restored afterwards.

## Verdict
Bundle reproduces tsx stdout byte-for-byte for help/lint/board/next/env/show on all measured corpora (given equal cwd/HOME). Gaps: (1) native better-sqlite3 binary must be installed with scripts enabled; (2) missing package = hard crash, no walk fallback; (3) aid-sourced archive still dies on next/server __dirname.
