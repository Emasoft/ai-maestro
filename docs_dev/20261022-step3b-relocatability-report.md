# Step 3b relocatability report (TRDD-7KY62GNB) - re-run
Scratch: /private/tmp/claude-501/3p-step3b/{bundle,corpus,out,home4..home9,idx,idx2,idx3,idx3b,idx3c,nogit}. Node v22.23.3. No repo file edited; nothing written to the real ~/.aimaestro (only cp -p READ of two v5 files).
Harness: /private/tmp/claude-501/3p-step3b/run.sh (env -u AIM_PILLAR_INDEX_DIR -u PILLARS_INDEX_DIR -u CLAUDE_PLUGIN_DATA -u NODE_PATH -u PILLARS_USER_DESIGN_DIR HOME=<fresh>; EXTRA= sets AIM_PILLAR_INDEX_DIR only where a check says so). Repo CLI = `node --import <repo>/node_modules/tsx/dist/loader.mjs scripts/X.mjs` (absolute --import needed so it also runs from another cwd; the loader.mjs entry works, esm/index.mjs gives ERR_REQUIRE_CYCLE_MODULE). Index inspection: bundle/inspect.cjs (better-sqlite3 read-only: application_id, user_version, per-table count, max(rowid), sha1 of rows).
Amendment timing: the coordinator amendments arrived after check 4 ran. Check 4 ran before them (it needs no amendment; fallback detection for both strings was re-grepped afterwards: none). Checks 5-9 ran after.

## Setup - PASS
esbuild x5 (same command as first run + createRequire banner), 0 errors. bundle/package.json has "type":"module" (kept after npm i, which added better-sqlite3 ^13.0.3 + node-addon-api, 0 vulnerabilities). MODULE_TYPELESS_PACKAGE_JSON warning: gone (stderr 0 bytes in every bundle run). Frozen corpus: cp -R design -> corpus/design (798 records); all comparisons use it.

## 4 Output parity - PASS (zero byte differences)
cwd = corpus for both, same home4, stdout/stderr/exit captured separately and cmp'd: trddgrep --help (8777 B), lint (4472 B, exit 1), board (13004 B), next (2599 B), prrdgrep --help (2525 B), specgrep --help (2525 B), prrdgrep lint (48 B), specgrep lint (50 B). stdout, stderr (all 0 B) and exit codes identical for all 8. Index used: home4/.cache/3-pillars/pillar-index/corpus-21939dc92dcc.sqlite (1048576 B, application_id 1281849066, user_version 5, files 798/records 798/edges 360); no "falling back" / "answering from the walk" in any stderr.

## 5 Cross-builder index reuse - PASS
(a) repo builds idx: app_id 1281849066, user_version 5, edges 360, files 798, records 798, max(rowid) 798 each, records sha a26b9a31e059, files sha b875cfc610aa, mtime 1792693555676.
(b) bundle board on same idx (+2 s): app_id, counts, max(rowid), BOTH shas and mtime identical to (a); stderr empty; board stdout byte-identical to the repo's.
(c) idx2 built by bundle (records sha a26b9a31e059 = repo-built records sha, so independent builders produce identical row content; files sha differs only through indexed_at timestamps), then repo CLI reuses: counts, shas (files eb97f55a4c96, records a26b9a31e059), mtime 1792693558494 all unchanged; no warning; board identical.
Stamp 1281849066 == SCHEMA_DIGEST on both sides - expected by construction (literal constant), NOT counted as coexistence evidence. The evidence is the unchanged row checksums/mtime and zero foreign-builder warning.

## 6 Real existing index - PASS with one observation
File: ~/.aimaestro/pillar-index/ai-maestro-architect-agent-c8dfa92b8f40.sqlite (v5, application_id 0 = pre-stamp, 18 files/records, 0 edges; corpus ~/Code/EMASOFT-ARCHITECT-AGENT/ai-maestro-architect-agent/design exists). Copy with cp -p to idx3b; verbs board, next, lint (read-only), bundle, exit 0, stderr 0 B, no warning.
- application_id 0 -> 1281849066 (adoption: PASS per amendment). user_version 5 unchanged. Counts unchanged (18/18/0).
- Content: the stored paths were the symlink spelling ~/Code/... ; after the run all 18 `path` values (records and files) are the realpath /Volumes/EmaUITEK4TBSSD/Code/..., and all 18 `files.indexed_at` changed. So the first touch re-ingested/refreshed the rows (could not distinguish incremental refresh from rebuild; rowids kept 1..18). Not a bundle-specific effect: the repo CLI on a fresh copy (idx3c) produced records rows 0/18 different and files differing only in indexed_at vs the bundle result. A second bundle run on idx3b left mtime and shas unchanged (stable after adoption).
- Pitfall found in my own first attempt (idx3, copy of the 9c0db12ec836 file whose name hashes the /Users spelling): the bundle ignored it and built a new c8dfa92b8f40 file (name keyed on the realpath). Not a defect of relocation; the old /Users-spelling files in ~/.aimaestro are simply orphaned by realpath keying (same for the repo CLI, which names by the same code).
- Lint output for that corpus identical bundle vs repo.

## 7 better-sqlite3 unavailable - PASS
node_modules/better-sqlite3 renamed away (home7): exit 0, board stdout 13004 B byte-identical to the indexed board. stderr: `trddgrep: the index could not answer - better-sqlite3 is unavailable (Cannot find module 'better-sqlite3') - the index needs it: native build, Node 22-25; the corpus is unaffected` then `trddgrep: falling back to the corpus walk (--no-index skips this attempt)`. Renamed back, restored.

## 8 Non-git folder - PASS
nogit/design/tasks (no git above it), HOME=home8, no flags: exit 0, "0 open cards (design/tasks)", stderr empty. Created under home8: only .cache/3-pillars/pillar-index/nogit-f45511e0dcb5.sqlite. No home8/.aimaestro.

## 9 Walk-up (no --design-dir) - PASS
git init corpus; cwd corpus/design/tasks, home9; verbs board, lint. Both CLIs print on stderr `trddgrep: corpus /private/tmp/claude-501/3p-step3b/corpus/design (found by walk-up from .../corpus/design/tasks)` (143 B); same root. board 13004 B and lint 4290 B, exit 0/1: stdout, stderr, exit byte-identical repo vs bundle. One index created: home9/.cache/3-pillars/pillar-index/corpus-21939dc92dcc.sqlite (same name as home4's: keyed on corpus path).
Cwd-relative path explanation (lint with --design-dir): finding paths are printed relative to the CALLER'S CWD, not the project root, in both CLIs identically. Same card prints `design/tasks/TRDD-...` from cwd=corpus, `TRDD-...` from cwd=corpus/design/tasks, `../corpus/design/tasks/TRDD-...` from cwd=bundle, `../../../private/tmp/.../design/tasks/TRDD-...` from cwd=ai-maestro. The first run's difference was therefore the harness (repo CLI run from the repo, bundle from the bundle dir), not a code difference. Outputs from cwd = corpus, corpus/design, corpus/design/tasks are byte-identical between repo and bundle.

## Summary
All of 4-9 PASS. No discriminating failures. Single root cause for first run's two differences: (1) missing "type":"module" (fixed), (2) differing cwd (harness). Not verified: pillars-lint and reap-pillar-index beyond bundling (not asked in 4-9); whether the check-6 refresh was an incremental refresh or a full rebuild.
