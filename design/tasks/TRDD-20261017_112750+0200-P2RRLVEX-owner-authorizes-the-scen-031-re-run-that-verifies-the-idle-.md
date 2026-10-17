---
trdd-id: P2RRLVEX
title: Owner authorizes the SCEN-031 re-run that verifies the idle-agent inbox wake
column: todo
status: tasked
created: 2026-10-17T11:27:50+0200
updated: 2026-10-17T11:27:50+0200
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
approval-datetime: 2026-10-17T11:27:50+0200
---

# Owner authorizes the SCEN-031 re-run that verifies the idle-agent inbox wake

TRDD-4ALV5ISB (idle agent never wakes on an AMP mandate) has no code work left: the server inbox nudge from TRDD-7HRDAD0U is built and its watchdog runs in the current server. What is unproven is the end-to-end effect, which only a SCEN-031 re-run to S009 shows (a worker consumes tokens after the MANAGER's mandate with no runner help). A scenario run costs tokens and creates live agents and a GitHub repo, so it is the owner's call (see TRDD-L58QB3FR for the batch-cost decision). Record the owner's answer verbatim here, then move this card to complete; if the answer is no, move it to refused and say so on 4ALV5ISB.

## Approval log

- 2026-10-17T11:27:50+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
