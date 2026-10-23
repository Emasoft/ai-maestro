---
trdd-id: QMM0UIE9
title: Lint a LOCAL card left in the retired in-tree location
column: backburner
status: tasked
created: 2026-10-23T16:22:21+0200
updated: 2026-10-23T16:23:07+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: feature
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-23T16:22:21+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# Lint a LOCAL card left in the retired in-tree location

## Problem

Parent TRDD-7KY62GNB records three USER answers (13:47:54Z, 13:53:59Z, and the ~14:00Z directive) that put LOCAL cards in ~/.claude/projects/<slug>/design/, beside the LOCAL wikimem memory/ folder. The in-tree location <project>/.claude/local/design/ is therefore RETIRED, but nothing flags a card that is still there or later lands there.

## Scope (plugin code, in the 3-pillars plugin repository)

A lint rule: any card file under <project>/.claude/local/design/ is a finding, message "LOCAL card in retired location", exit 1. It is a DETECTOR only and never a read root. It does not move or delete anything (the move is D2).

## Acceptance

- [ ] A fixture card under <repo>/.claude/local/design/ gives the finding and rc 1; a card in the slug LOCAL root gives no finding.
- [ ] A neuter (the rule dropped) reddens a test named for the rule.

## Approval log

- 2026-10-23T16:22:21+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
