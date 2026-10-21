---
trdd-id: 6JTX3ARV
title: pillars-lint trdd-doctor watchdog and bash launcher resolve design from cwd only
column: backburner
status: tasked
created: 2026-10-21T23:34:36+0200
updated: 2026-10-21T23:35:48+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: infra
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-21T23:34:36+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# pillars-lint trdd-doctor watchdog and bash launcher resolve design from cwd only

pillars-lint, trdd-doctor, the watchdog and the bash launcher still resolve design/ from cwd only, not via findDesignRoot, so they miss the corpus when launched from a subdirectory. Follow-up of TRDD-18X03E6N.

## Approval log

- 2026-10-21T23:34:36+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
