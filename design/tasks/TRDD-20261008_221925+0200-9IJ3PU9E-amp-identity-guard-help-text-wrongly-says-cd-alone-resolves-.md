---
trdd-id: 9IJ3PU9E
title: amp identity-guard help text wrongly says cd alone resolves identity
column: backburner
status: tasked
created: 2026-10-08T22:19:25+0200
updated: 2026-10-08T22:19:25+0200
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
approval-datetime: 2026-10-08T22:19:25+0200
---

# amp identity-guard help text wrongly says cd alone resolves identity

## Problem
The unbound-session refusal printed by amp-kanban-list.sh and amp-helper.sh offers as option 1 changing into the agent's directory. A manual cd cannot resolve identity - only an AI Maestro-spawned session injecting AIM_AGENT_ID/AIM_AGENT_NAME is bound. Moved from Emasoft/ai-maestro-janitor#318.

## Proposed fix
Reword option 1 to state it only works for an AI Maestro-spawned session (or drop the option).

## Verification
grep the two scripts for the reworded text; the refusal flow still lists valid options.

## Estimated risk
LOW - one help-string change in two installed scripts.

## Approval log

- 2026-10-08T22:19:25+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
