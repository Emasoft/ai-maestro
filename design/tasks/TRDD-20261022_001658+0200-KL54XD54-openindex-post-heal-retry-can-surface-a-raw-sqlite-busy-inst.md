---
trdd-id: KL54XD54
title: openIndex post-heal retry can surface a raw SQLITE_BUSY instead of the busy fault
column: backburner
status: tasked
created: 2026-10-22T00:16:58+0200
updated: 2026-10-22T00:17:12+0200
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
approval-datetime: 2026-10-22T00:16:58+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# openIndex post-heal retry can surface a raw SQLITE_BUSY instead of the busy fault

In lib/pillar/index-open.ts openIndex, the retry attempt() and the final attempt() after a heal run outside any try, so a lock contention there escapes as a raw SqliteError instead of an IndexFaultError with code busy. Found by the Step 2.2/2.3 review (2026-10-22). Fix: classify a busy error from those calls as the busy fault; test by holding a write lock across the retry.

## Approval log

- 2026-10-22T00:16:58+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
