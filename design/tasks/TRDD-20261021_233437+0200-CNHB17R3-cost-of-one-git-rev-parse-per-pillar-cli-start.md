---
trdd-id: CNHB17R3
title: cost of one git rev-parse per pillar CLI start
column: backburner
status: tasked
created: 2026-10-21T23:34:37+0200
updated: 2026-10-21T23:35:53+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: refactor
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-21T23:34:37+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# cost of one git rev-parse per pillar CLI start

Each pillar CLI start now pays one git rev-parse to find the toplevel for the bounded walk-up. Measure it and decide whether to cache or avoid it. Follow-up of TRDD-18X03E6N.

## Approval log

- 2026-10-21T23:34:37+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
