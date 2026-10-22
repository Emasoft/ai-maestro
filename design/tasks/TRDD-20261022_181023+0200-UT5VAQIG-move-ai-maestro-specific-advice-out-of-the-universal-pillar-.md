---
trdd-id: UT5VAQIG
title: Move ai-maestro-specific advice out of the universal pillar CLIs behind a harness adapter
column: backburner
status: tasked
created: 2026-10-22T18:10:23+0200
updated: 2026-10-22T18:16:54+0200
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

# Move ai-maestro-specific advice out of the universal pillar CLIs behind a harness adapter

## Problem
The universal trddgrep CLI prints ai-maestro instructions: scripts/trddgrep.mjs:1079 and :1085 (stop a stale ai-maestro server, yarn build && pm2 restart ecosystem.config.js --update-env) and the help text at :1810-1811 (ai-maestro server running an older bundle, yarn build, then pm2 restart). grep across lib/pillar and scripts/*grep*.mjs found no other occurrence of those strings. A standalone user with no ai-maestro gets instructions that do not apply (the code at :982 already acknowledges standalone use).
Evidence (verified 2026-10-22): scripts/trddgrep.mjs:1079 and :1085 (commit 59d2c7d2a) print ai-maestro-specific advice (stop a stale ai-maestro server, or rebuild it first: yarn build && pm2 restart ecosystem.config.js --update-env) from the CLI that is meant to become universal; both are in scope for this card.

## Proposed fix
Keep the generic wording in the CLI (stop any other process using the index). Provide an optional harness adapter that supplies extra advice, registered only when running inside ai-maestro, and have the three sites ask the adapter.

## Acceptance
- [ ] Fix implemented as described
- [ ] A neuter run is recorded: the fix is reverted or disabled and the named test goes red, then green again with the fix restored
- [ ] trddgrep validate and the unit tests for the touched files pass

## Approval log

- 2026-10-22T18:10:23+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
