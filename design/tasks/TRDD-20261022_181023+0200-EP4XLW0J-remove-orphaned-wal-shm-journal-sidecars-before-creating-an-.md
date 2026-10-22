---
trdd-id: EP4XLW0J
title: Remove orphaned -wal/-shm/-journal sidecars before creating an index at a path that has no main file
column: backburner
status: tasked
created: 2026-10-22T18:10:23+0200
updated: 2026-10-22T18:27:07+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: spike
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-22T18:10:23+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# Remove orphaned -wal/-shm/-journal sidecars before creating an index at a path that has no main file

## Problem
VERIFIED in part. lib/pillar/index-db.ts nuke() (:889-898) and the takeover (:843-852) remove the main file AND the -wal/-shm/-journal sidecars, so those two delete paths are correct. But the create path at :926 (new Database(file)) does not check for sidecars when the main file is absent. If a main file was removed by any other means (a user rm, a clean tool, a partial failure) the leftover sidecars sit beside the new empty database. That SQLite then applies them is INFERRED, not reproduced here; the takeover code itself warns of it (:850).

## Proposed fix
In the create path, when the main file does not exist, remove any -wal/-shm/-journal beside it before new Database(file), failing loudly if one cannot be removed.

## Acceptance
- [ ] Test: plant a -wal and -shm beside a missing main file, open the index, assert the sidecars were not applied (and report whether the reproduction showed real harm; if SQLite ignores them, record that and close as not needed)
- [ ] A neuter run is recorded: the new removal is disabled and the test goes red, then green with it restored
- [ ] trddgrep validate and the pillar index unit tests pass

## Approval log

- 2026-10-22T18:10:23+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Audit 2026-10-22

Harm not shown: a valid -wal/-shm planted beside a MISSING main file was NOT applied (0 tables seen after opening with better-sqlite3 and setting WAL). A stray -journal is untested. Closing as not needed is allowed by the acceptance box above.
