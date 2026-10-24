---
trdd-id: 2WMZFP1T
title: Make the plugin npm test and typecheck run on Node 22 and a fresh clone
column: dev
status: tasked
created: 2026-10-24T05:46:09+0200
updated: 2026-10-24T06:20:04+0200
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
approval-datetime: 2026-10-24T05:46:09+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
implementation-commits: [3-pillars-tasks-management@849a661cf8c25303017d994a2d6fb74fe37a425c, 3-pillars-tasks-management@e356d6365537d051aa5cb97d23590553a796dd0e]
npt: []
eht: []
repo: 3-pillars-tasks-management
---

# Make the plugin npm test and typecheck run on Node 22 and a fresh clone

## Problem

In the plugin repository (3-pillars-tasks-management) three defects stop the test and type-check scripts from working outside the plugin session's own tree. (1) The npm test script runs node --test tests/, which fails on Node 22 with MODULE_NOT_FOUND. (2) npm test and npm run typecheck run on whatever node is first on PATH; when the first node on PATH is outside 22-25, better-sqlite3 loads against the wrong ABI. (3) A fresh clone installed with ignore-scripts=true gets no better-sqlite3 native binding, so 4 of the 11 tests fail; they passed only after a prebuilt binding (12.8.0, not the pinned 12.11.1) was copied in by hand. Found while verifying TRDD-G8X0AJ8X at 3-pillars-tasks-management@7cb3c7f.

## Acceptance

- [x] npm test and npm run typecheck select a Node in the supported range through the repository's pick_node, even when the first node on PATH is outside 22-25.
- [x] npm test runs tests/*.test.mjs (a file list, not a directory) and runs every test file.
- [ ] On a fresh git archive copy installed with ignore-scripts=true, the repository's own documented setup step, run under the picked Node, followed by npm test exits 0 with every test passing; no binding is copied in by hand, and the setup step runs better-sqlite3's install script only through a path the USER has consented to (on 2026-10-22 the USER consented to that run through scripts/ensure-deps.sh).
- [ ] The loaded better-sqlite3 binding was built for the pinned 12.11.1 and for the ABI of the picked Node.

## Approval log

- 2026-10-24T05:46:09+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-24T05:47:58+0200 — column → todo. derived from the C1 verification; work under way in the plugin repository
- 2026-10-24T06:01:11+0200 — column → dev. plugin session working on the fresh-clone binding

## Implementation log

- 2026-10-24 — Checked at 849a661 on a git archive copy (reports/7KY62GNB/20261024_054801+0200-verify-849a661.md, gitignored): npm test and npm run typecheck go through pick_node, npm run build still runs on the first node on PATH, and pick_node prints nothing and exits 1 when it finds no Node 22-25. Box 1 was checked with the first node on PATH at v26.10.0, where pick_node chose a Node 22 build.
- 2026-10-24 — Checked at e356d63 on a git archive copy (reports/7KY62GNB/20261024_055306+0200-verify-e356d63.md, gitignored): build, test and typecheck all go through pick_node, which prints need Node 22-25 and exits 1 when it finds none (read in the source, not run; no test asserts that message). Box 2: tests/ holds three test files and no subfolders, and npm test ran all three, 15 tests. Box 3 is not met: a fresh copy installed with ignore-scripts=true has no better-sqlite3 binding and npm test passes 7 of 15. Box 4 waits on box 3. The Problem section describes the state at 7cb3c7f.
