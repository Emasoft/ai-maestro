---
trdd-id: 3Z5OT22O
title: Hypothesis - a working-tree run (launcher, tsx, or dev server) stamps project indexes with mid-session code
column: backburner
status: tasked
created: 2026-10-22T18:12:55+0200
updated: 2026-10-22T18:33:44+0200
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
approval-datetime: 2026-10-22T18:12:55+0200
parent-trdd: 7KY62GNB
npt: []
eht: []
derived: true
derived-kind: eht
---

# Hypothesis - a working-tree run (launcher, tsx, or dev server) stamps project indexes with mid-session code

The user-scope launcher ~/.local/bin/trddgrep resolves the recorded ai-maestro install root and runs it via that root's node_modules/tsx, so it executes the live working tree. MEASURED: the 5 indexes reset at 15:51 on 2026-10-22 carried application_id 531618039, which equals SCHEMA_DIGEST at commit 1cbe9820b (git show 1cbe9820b:lib/pillar/index-db.ts line 42). That value was replaced in e5971952e (1547743508); HEAD is 1281849066. That is CONSISTENT WITH our own build at that commit, but the WRITER PROCESS IS NOT IDENTIFIED: the PATH launcher (which runs the live working tree), a vitest run, or a direct npx tsx call all fit the evidence; MEASURED 2026-10-22: ruled out only for .next-bundled code (BUILD_ID 2026-10-17, measured); whether the running server loads lib/pillar via tsx at runtime is UNMEASURED. Measured basis: the prebuilt .next BUILD_ID is dated 2026-10-17T04:01:05+0200, before 1cbe9820b (2026-10-22T00:39:12+0200), so no .next build can contain that digest. UNMEASURED: the process type that wrote the stamp (dev server, headless/tsx server, the PATH launcher, or a direct tsx run). The stamper was code carrying the 531618039 literal, which exists in this checkout working tree and also in commit 1cbe9820b, so any worktree checked out at that commit (the scratch headwt, agent worktrees, or a tsx run there) could have stamped too; the mtime window narrows the TIME, not the CHECKOUT. The mtime check is done (each mtime is the file LAST write, not the moment the stamp was written): the last writes to the five pre-reset files (05:57:21, 11:02:59, 11:46:31, 13:22:35, 14:39:03 on 2026-10-22) fall between 1cbe9820b (00:39:12) and e5971952e (15:40:49), so the stamper was working-tree code; the timings cannot tell the candidate process types apart, and a vitest run is unlikely because the indexes carry real project names (INFERRED). Still open: which process type. A grep of .next for either digest returned 0, including for the positive control 1281849066; that decided nothing because .next predates the constant (BUILD_ID 2026-10-17), so the positive control could never match. PROPOSED FIX DIRECTION (open): run a pinned bundle (plan Step 3/8) instead of the live tree.

## Approval log

- 2026-10-22T18:12:55+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
