---
trdd-id: G8ZD8K93
title: One shared constant for the destructive takeover precondition wording
column: backburner
status: tasked
created: 2026-10-22T18:10:23+0200
updated: 2026-10-22T18:13:06+0200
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
approval-datetime: 2026-10-22T18:10:23+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# One shared constant for the destructive takeover precondition wording

## Problem
The precondition is worded three ways: stop any other process using it first (lib/pillar/index-db.ts:944), stop any other process using each index first (lib/pillar/index-verify.ts:384), and stop any other process using this index (scripts/trddgrep.mjs:1079, :1085). Tests can pin one string only if there is one source.

## Proposed fix
Export a single constant (a function taking singular or plural) from lib/pillar, use it at all four sites, and pin it in one test.

## Acceptance
- [ ] Fix implemented as described
- [ ] A neuter run is recorded: the fix is reverted or disabled and the named test goes red, then green again with the fix restored
- [ ] trddgrep validate and the unit tests for the touched files pass

## Approval log

- 2026-10-22T18:10:23+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
