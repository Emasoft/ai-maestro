---
trdd-id: 0F5OXA7Y
title: trddgrep validate GRAPH-FALSE-COMPLETE should tolerate superseded parents and recorded successor work
column: backburner
status: tasked
created: 2026-10-08T22:19:10+0200
updated: 2026-10-08T22:19:10+0200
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
approval-datetime: 2026-10-08T22:19:10+0200
---

# trddgrep validate GRAPH-FALSE-COMPLETE should tolerate superseded parents and recorded successor work

## Problem
GRAPH-FALSE-COMPLETE is raised from the frozen parent's frontmatter, so child-side repairs cannot clear it: five janitor-board cases (SLFMG704, EQ792YPX, ULEGRT01, PH8SAQKS, K60FT7PJ) with real open children. Terminal cards are frozen (3P-ZON-07) - reopening a completed parent to silence a warning would misstate history.

## Proposed fix
(1) A superseded parent tolerates open children (supersession deliberately leaves work behind). (2) A completed parent may declare open children as successor work via a validator-recognised field/STATE line, without reopening.

## Verification
validate on a superseded card with open children exits clean; a completed card with the successor-work declaration and open children exits clean; a completed card with undeclared open children still warns.

## Estimated risk
MED - softens an existing guard; needs a positive control that the undeclared case still warns.

## Approval log

- 2026-10-08T22:19:10+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
