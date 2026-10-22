---
trdd-id: 65ECACCW
title: Walk fallback writes a heal record when the index binding fails to load
column: backburner
status: tasked
created: 2026-10-22T18:42:56+0200
updated: 2026-10-22T18:43:18+0200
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
approval-datetime: 2026-10-22T18:42:56+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# Walk fallback writes a heal record when the index binding fails to load

When the better-sqlite3 binding is missing, the walk fallback wrote a *.heal.json heal record. A load failure is not index damage, so this pollutes the heal ledger read by the NEVER_HEALED logic and the tick.

Found in the Step 3 relocatability matrix (docs_dev/20261022_183247+0200-step3-relocatability-matrix.md).

The fix belongs with the planned lazy better-sqlite3 loader.

## Approval log

- 2026-10-22T18:42:56+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
