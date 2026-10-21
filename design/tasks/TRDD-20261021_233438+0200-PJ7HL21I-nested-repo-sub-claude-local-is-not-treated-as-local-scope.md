---
trdd-id: PJ7HL21I
title: nested repo sub .claude/local is not treated as LOCAL scope
column: backburner
status: tasked
created: 2026-10-21T23:34:38+0200
updated: 2026-10-21T23:35:54+0200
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
approval-datetime: 2026-10-21T23:34:38+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
---

# nested repo sub .claude/local is not treated as LOCAL scope

A nested repo/sub/.claude/local is not recognised as LOCAL scope because detection is nearest-ancestor only, so the walk can reach a project design/ from there. Follow-up of TRDD-18X03E6N.

## Approval log

- 2026-10-21T23:34:38+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
