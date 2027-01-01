# Step 3 relocatability report (TRDD-7KY62GNB)
Scratch: /private/tmp/claude-501/3p-step3/{bundle,out,home,home2,nogit}. Node v22.23.3 via scripts/with-node.sh. No repo file edited.

| # | Check | Result |
|---|---|---|
| 1 | Entry points identified: scripts/trddgrep.mjs, prrdgrep.mjs, specgrep.mjs, pillars-lint.mjs (package.json "pillars:lint"), reap-pillar-index.mjs | PASS |
| 2a | esbuild exactly as specified (ESM, node22, bundle, better-sqlite3 external): all 5 build, 0 warnings, exit 0 | PASS |
| 2b | ...but the specified bundle FAILS AT RUNTIME: `Error: Dynamic require of "fs" is not supported` (gray-matter/index.js, via lib/pillar/store.ts). Fix: add banner `import{createRequire as __cr}from'module';const require=__cr(import.meta.url);` (used for everything below; saved error: out/FAIL-nobanner-error.txt) | FAIL as specified, PASS with banner |
| 2c | trddgrep metafile: 134 input modules; 0 inputs containing next/ or node_modules/next; lib/trdd-authz.ts NOT in the bundle (no 'authz' input at all) - the lazy import is not pulled in statically. Others: prrdgrep 61, specgrep 61, pillars-lint 66, reap 4 modules | PASS |
| 3 | npm init -y && npm i better-sqlite3 --omit=dev (Node 22) exit 0 | PASS |
| 4 | trddgrep --help/lint/board/next, bundle vs repo (tsx), same fake HOME, --design-dir repo design: exit codes equal (help 0, lint 1, board 0, next 0). Byte diffs: (a) bundle stderr adds a 4-line MODULE_TYPELESS_PACKAGE_JSON warning (bundle/package.json lacks "type":"module"; fix: set it or emit .mjs); (b) lint prints paths relative to cwd (`../../../../../Users/.../design/tasks/...`) vs repo's `design/tasks/...` - cosmetic, cwd-relative; help/board/next otherwise identical. Repo reference outputs were captured a minute earlier; board count later read 244 vs 242 because the live design dir gained cards (index records 796 to 798), not a CLI difference | PASS with 2 differences |
| 4b | prrdgrep, specgrep --help exit 0 (45 lines); pillars-lint, reap-pillar-index --help exit 0 (print 2 / 1 lines; not exercised beyond that) | PASS (smoke only) |
| 5 | Index reuse: fake HOME index = home/.cache/3-pillars/pillar-index/ai-maestro-e916c2513721.sqlite (1015808 bytes, no -wal left). Before: files 796, records 796, edges 360, mtime 20:21; after 2nd run (+2s): files 798, records 798, edges 360, mtime 20:22. Same file reused and incrementally refreshed (corpus grew by 2), not recreated | PASS |
| 6 | Non-git nogit/design/tasks: board exit 0, "0 open cards"; HOME2 got only .cache/3-pillars/pillar-index/nogit-e8e398c6eb04.sqlite; no ~/.aimaestro created | PASS |
| 7 | better-sqlite3 renamed away: exit 0, board still produced via walk. Warning (stderr): `trddgrep: the index could not answer - better-sqlite3 is unavailable (Cannot find module 'better-sqlite3') - the index needs it: native build, Node 22-25; the corpus is unaffected` then `trddgrep: falling back to the corpus walk (--no-index skips this attempt)`. Renamed back | PASS |

Key result: 6/7 pass as specified; check 2 needs a createRequire banner in the esbuild command (else runtime crash), plus "type":"module" to silence the warning.
Commands: `bash scripts/with-node.sh node_modules/.bin/esbuild scripts/X.mjs --bundle --format=esm --platform=node --target=node22 --external:better-sqlite3 --outdir=BUNDLE --metafile=... "--banner:js=<above>"`; run: `cd BUNDLE; HOME=FAKE bash scripts/with-node.sh node trddgrep.js --design-dir DESIGN <verb>`.
