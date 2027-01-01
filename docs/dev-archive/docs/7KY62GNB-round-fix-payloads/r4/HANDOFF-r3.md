# Handoff — round-2 card writes (TRDD-7KY62GNB), written at context hard-stop 2026-10-23

Read first:
- MEASURE report (10 steps, 9 confirmed): /private/tmp/claude-501/-Users-USER-ai-maestro/4a5c0c51-f62d-42a6-8ef2-6e8af7df0c73/tasks/a9b67f3114be3302a.output
- REVIEW round-2 report: /private/tmp/claude-501/-Users-USER-ai-maestro/4a5c0c51-f62d-42a6-8ef2-6e8af7df0c73/tasks/ab1d073cf943ffd9c.output
- PROPOSAL-r2: docs_dev/7KY62GNB-round-fix-payloads/r4/PROPOSAL-r2.md

## New blocker (verified by reading janitor 3.8.13 code + ai-maestro .janitor/logs/dispatch.log)
- Janitor `scripts/hooks/on-session-start-trdd-state.py:149-237` `_migrate_local_design` moves the SLUG design dir
  (~/.claude/projects/<slug>/design) INTO <project>/.claude/local/design at EVERY SessionStart. The DRIFT branch sets no
  marker, so it re-fires every session (dispatch.log: ~30 DRIFT lines since 2026-10-22T12:52, "human must resolve",
  never surfaced to the USER).
- Consequence: if D2 7N3XAFKS empties the in-tree folder, the next SessionStart does rmtree(new) + shutil.move(slug -> in-tree):
  D2 is undone within one session. Nothing may be emptied on either side before the janitor hook changes.
- Janitor readers that must change (for C9 B3X4SE8A's janitor delta): `_migrate_local_design` (re-fires on DRIFT),
  `trdd_common.py:203` `local_design_root` -> in-tree, `design_roots()`/`trdd_files()` read in-tree only,
  `ensure_local_design` scaffolds in-tree; module docstring :28-60.

## Advisor verdict (applied plan for PROPOSAL-r3)
1. D2: add blocked-by C9 B3X4SE8A; unblock-when add `trdd:B3X4SE8A terminal`; janitor-release half = `decision:` or
   added when C9 files the issue (no invented issue:/file: predicate). State the reversal mechanism in D2's body.
2. Card E (stop inferring LOCAL from .claude/local/) needs the same janitor gate + C9. MEASURE step 6: with the
   `.claude/local/design` branch removed, an in-tree path falls to `return 'project'` (plugin kinds.ts:434) — write
   that into E's box 2 and carry "that folder now holds the PROJECT index".
3. Sequence: commit r4 FIRST (tree status == recorded r4 list: 7 M + 4 new; cmp of `git diff` vs scratchpad
   r4-writes.diff was about to run), then E before C4, then D2.

## MEASURE corrections to the worker brief
- C4: single `move YBJCY913 complete --approver main-agent@ai-maestro` after box :39 -> `[~]` (split box 3: `[x]` half 1
  + `[~]` half 2 moved to E). No dev/testing replay. It writes no approval-* fields; it bumps updated itself; it runs
  git mv + `git add -u` (stages C4's earlier edits too). Stage both C4 paths by name.
- E: `new --author main-agent@ai-maestro`; then `set derived true`, `set derived-kind eht`, blocked-by (before move
  blocked), unblock-when, blocker-probe, blocker-holds-if; append E to parent eht: (line 22) in the SAME pass.
- Probe set: (complete|published|live); probe's `find design` is cwd-relative.
- implementation-commits: full 40-char SHA of plugin 8cf05ee.
- Plan 0.2.4 -> 0.2.5 valid ("(1 today)" occurs once, :541).
- BAXXIG0J: in-tree holds LMHV9EIC, AJ7F4YQY (absent in slug) + BAXXIG0J (identical duplicate).

## Progress (2026-10-23, after compaction)
- r4 COMMITTED as 64d75440f (11 paths by name). Diff was cmp-identical to scratchpad r4-writes.diff; home-path grep clean.
- Round-2 writes: WORKER-BRIEF-r3.md (supersedes PROPOSAL-r2 "Writes"); lean-worker dispatched; report lands at
  WORKER-REPORT-r3.md. Next: REVIEW fork on the worker's output, then commit round 2 by name (both C4 paths, E, D2,
  parent, plan), then ROUND2-NOTES, then message the plugin session.
- Verified: janitor DONE_COLUMNS = {complete, completed, published, live}; TERMINAL lacks completed; overlap =
  (complete|published|live). Plugin 8cf05ee full SHA 8cf05eebcda50e3b71f30bdf73ed3ad00ab75d2c; kinds.ts at that blob:
  :431 .claude/local/design -> local, :432 .claude/projects/*/design -> local, :434 return 'project'.

- r3 worker DONE (WORKER-REPORT-r3.md), verified by diff: E = SQG3WBX8 (untracked, blocked, home-path clean); C4
  archived complete (staged rename); D2 + parent eht + plan 0.2.5 unstaged. C4's appended log line lacks a leading
  "- " (renders as continuation of the previous bullet) — C4 is terminal now, left as is (frozen). Side effect:
  D9VQWLCS (C5) BLOCKER-RELEASED/GRAPH-DANGLING-BLOCKER → fast-worker dispatched to move it to todo
  (report WORKER-REPORT-d9.md). REVIEW fork on r4 commit + brief r3 still pending. Then: one REVIEW fork on the
  round-2 RESULT, commit round 2 by name (C4 old+new path, E, D2, parent, plan, D9VQWLCS), validate committed state.

## User report items to add
- The janitor DRIFT "human must resolve" since 2026-10-22, never surfaced.
- Janitor TERMINAL_COLUMNS lacks `completed`; janitor LOCAL root is in-tree vs the USER slug directive (WY198OIP must
  be reversed in the janitor).
