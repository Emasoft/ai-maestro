# Card-write spec r4h (2026-10-24). Corpus ~/ai-maestro/design (cards in design/tasks/).

Rules: define t() { AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design "$@"; } as a
FUNCTION (never a variable: zsh does not word-split). Read each card WHOLE first:
tldr body "<file>" --from 1 --to "$(grep -ac '' "<file>")" -f text . Write ONLY with t (set, append [--create], move
--reason, check-box, edit --at-line N --expect X --replace Y). Before any edit, assert the built value is non-empty and
differs from the old one. NO backtick in any shell argument. NO literal home path. NEVER touch mandate, mandated-by,
min-approval-requirement, approved, approval-judge, approval-datetime, approval-token. Do not commit. Where a replacement
target below is a phrase inside a longer line, replace the WHOLE line with the line rewritten (guarded by --expect of the
old full line). Re-read each changed line after writing.

## A. C1 G8X0AJ8X (stays dev)
A1. implementation-commits = [3-pillars-tasks-management@7cb3c7f9a01f80d1b42485f7c0b460ac6deecd1f, 3-pillars-tasks-management@849a661cf8c25303017d994a2d6fb74fe37a425c, 3-pillars-tasks-management@e356d6365537d051aa5cb97d23590553a796dd0e]
A2. In the existing 2026-10-24 Implementation log line ("Verified first-hand on a git archive copy of ...@7cb3c7f"):
  "the LOCAL throw hold;" -> "the LOCAL throw are as described;"
  "npm test, the Node selection and the fresh-clone binding moved to TRDD-2WMZFP1T." -> "npm test, the Node selection and the fresh-clone binding are tracked on TRDD-2WMZFP1T; they were never C1 acceptance boxes, so C1 does not wait on that card."
  "The acceptance boxes stay open until the plugin session's follow-up commit lands." -> "The acceptance boxes stay open; see the 849a661 and e356d63 entries below."
A3. Append to ## Implementation log, in order:
- 2026-10-24 — 3-pillars-tasks-management@849a661 (C1 review follow-ups) and @e356d63 (LOCAL index beside the LOCAL cards) checked on git archive copies (reports/7KY62GNB/20261024_054801+0200-verify-849a661.md and reports/7KY62GNB/20261024_055306+0200-verify-e356d63.md, gitignored). Verified in the source at e356d63: the LOCAL index of a slug-layout corpus is ~/.claude/projects/<slug>/pillar-index; the slug is the as-typed path with every character outside A-Z, a-z and 0-9 replaced by a dash; the unconditional LOCAL throw is gone (an error remains only when neither spelling shows a LOCAL layout); the in-tree layout keeps working until TRDD-SQG3WBX8; the kinds.ts docstring is fixed; a test covers the DD4 unwritable-index-dir fallback for trddgrep and asserts the warning prints once. Typecheck and build exit 0 on Node 22; the e356d63 diff carries no literal home path.
- 2026-10-24 — Not yet met at e356d63. No box is proven by a test run: a fresh git archive copy installed with ignore-scripts=true has no better-sqlite3 binding and npm test passes 7 of 15 (TRDD-2WMZFP1T); the plugin session's 15 of 15 ran on a tree with a hand-built binding. Box 4 (the neuter) has not been run. Box 6 is not met: the test re-derives the slug rule and asserts that two spellings give two different slug folders, but nothing ties the slug to the folder Claude Code itself creates for a session, and no test opens a session through both spellings. C1 stays in dev; the plugin session proposed testing.
- 2026-10-24 — Plugin-session review notes on e356d63 kept here: (a) when a symlink hides the LOCAL layout from the as-typed path, the slug falls back to the realpath spelling, so the commit message's never-realpath claim is too strong; (b) opening an index under any spelling creates its slug folder, including one Claude Code never creates for a session; (c) the tests re-derive the slug regex instead of asserting it equals the session's wikimem slug (box 6). The commit message's claim that the realpath slug names a folder Claude Code never creates should read: the realpath slug may differ from the session's own slug. Still unchecked: that trddgrep resolves the design path lexically on the walk-up path.

## B. D4 HGBAMGGS
B1. t move HGBAMGGS todo --reason "no worker on boxes 2 and 3; box 3 needs a plugin publish pipeline that no card owns yet"
B2. Box 1 text -> "typescript, @types/node and @types/better-sqlite3 are devDependencies pinned to exact versions (no caret or tilde range) in package.json." then check-box 1 (verified at e356d63: 7.0.2, 22.20.5, 9.6.0).
B3. Box 2 text -> "tsc reports 0 errors with no baseline file (the npm run typecheck gate added at 1cd9282 exits 0 only by tolerating a fixed 27-error baseline)."
B4. In the last existing Implementation log line (starts "- 2026-10-24 — Per the plugin session, 3-pillars-tasks-management@1cd9282 pins"):
  "with the global ignore-scripts=true setting in force" -> "with ignore-scripts=true in force from the user-level npm config (the repository itself does not set it)"
  "Checked on a git archive copy (report" -> "Checked on a git archive copy at 7cb3c7f, which contains 1cd9282 (report"
  "Box 1 is met in effect but stays unticked, because its wording names --save-exact and whether that flag was passed is unconfirmed (the plugin session's notes, not a re-check)." -> "Box 1 is reworded in the next entry."
  "Box 2 is not met: raw tsc still reports 27 errors (the title's 39 is now 27)." -> "Box 2 is not met: raw tsc reports 27 errors; the title's 39 was counted before the tsconfig change for TypeScript 7, so the drop is not a count of fixed errors."
B5. Append to ## Implementation log:
- 2026-10-24 — Boxes 1 and 2 reworded after review: box 1 named how an install was run, which the repository cannot show, so it now names the exact pins, checked in package.json at e356d63 and ticked; box 2 read as met by the baseline gate, so it now names the raw tsc count. Outside the authorization line: the @types/better-sqlite3 9.6.0 pin (accepted after the fact: dev-only types, exact pin, installed with scripts off) and, per the plugin session, a hand run of better-sqlite3's own install script under Node 22 in the plugin session's tree (not covered: the USER's 2026-10-22 consent on TRDD-7KY62GNB covers that script only through ensure-deps). The Node selection of the typecheck gate is tracked on TRDD-2WMZFP1T box 1. Boxes 2 and 3 have no worker yet; box 3 needs a plugin publish pipeline, which no card owns.

## C. 2WMZFP1T
C1. t move 2WMZFP1T dev --reason "plugin session working on the fresh-clone binding"
C2. implementation-commits = [3-pillars-tasks-management@849a661cf8c25303017d994a2d6fb74fe37a425c, 3-pillars-tasks-management@e356d6365537d051aa5cb97d23590553a796dd0e]
C3. check-box 1 and 2 (verified: package.json build, test and typecheck go through pick_node; npm test ran tests/*.test.mjs, 15 tests in 3 files).
C4. Box 3 text -> "On a fresh git archive copy installed with ignore-scripts=true, the repository's own documented setup step run under the picked Node (for example scripts/ensure-deps.sh, whose better-sqlite3 install-script run the USER consented to on 2026-10-22) followed by npm test exits 0 with every test passing, and no binding is copied in by hand."
C5. Box 4 text -> "The loaded better-sqlite3 binding was built for the pinned 12.11.1 and for the ABI of the picked Node."
C6. Problem section: wording naming this host's PATH Node version -> "when the first node on PATH is outside 22-25"; "because Node 22 does not accept a directory argument" (or similar cause clause) -> the symptom only, "with MODULE_NOT_FOUND"; "4 of the 11 index tests" -> "4 of the 11 tests".
C7. Append to ## Implementation log (--create if absent):
- 2026-10-24 — Checked on git archive copies (reports/7KY62GNB/20261024_054801+0200-verify-849a661.md and reports/7KY62GNB/20261024_055306+0200-verify-e356d63.md, gitignored): at 849a661 and e356d63 package.json runs build, test and typecheck through pick_node, which picks a Node 22 build; npm test runs tests/*.test.mjs, 15 tests in 3 files at e356d63. Boxes 1 and 2 are met. Box 3 is not met: a fresh copy installed with ignore-scripts=true has no better-sqlite3 binding and npm test passes 7 of 15. Box 4 waits on box 3. With no Node 22-25 the scripts print need Node 22-25 and exit 1; no test asserts that message yet. npm run build now also needs a Node 22-25. The Problem section describes the state at 7cb3c7f.

## D. Parent 7KY62GNB: append one line to its STATE block (exact heading from the file):
- 2026-10-24 — Plugin commits 1cd9282, 7cb3c7f, 4caf685, 849a661 and e356d63 recorded: C1 G8X0AJ8X stays dev (no test run with a binding yet, box 4 neuter not run, box 6 not met); D4 HGBAMGGS in todo (box 1 met, boxes 2-3 unowned); new EHT TRDD-2WMZFP1T in dev (npm scripts on Node 22, fresh-clone binding). Plugin-session review notes routed to E SQG3WBX8, C5 D9VQWLCS and J UFQUF21L.

## E. Notes (append under ## Notes, --create):
- SQG3WBX8: 2026-10-24 — From the plugin session's e356d63 review: localLayout and scopeOfDesignDir each decide whether a path is LOCAL, by two separate derivations; when E removes the in-tree LOCAL inference, fold them into one.
- D9VQWLCS: 2026-10-24 — From the plugin session's e356d63 review: the LOCAL slug is derived from the design path as typed; CLAUDE_PROJECT_DIR, which Claude Code uses for the session's own slug, is not an input. Decide in C5 whether the slug writer should take it.
- UFQUF21L: 2026-10-24 — From the plugin session's e356d63 review (not verified here): when the janitor's _migrate_local_design moves the slug design folder in-tree across filesystems, the LOCAL index may go stale at every session start. Check this when J is worked.

## F. Checks (read-only): t validate > validate3.out (expect rc 1, exactly the 5 MANDATE-FORGED errors 0F5OXA7Y 2JGN9GC8 41M8XTVK JLA4OG1M KU4SI6MQ, nothing new); t index-verify (NO --repair); git -C ~/ai-maestro status --short; git diff --stat.
