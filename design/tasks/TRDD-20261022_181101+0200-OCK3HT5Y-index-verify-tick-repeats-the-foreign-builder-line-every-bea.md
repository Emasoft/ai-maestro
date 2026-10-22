---
trdd-id: OCK3HT5Y
title: index-verify tick repeats the foreign-builder line every beat
column: backburner
status: tasked
created: 2026-10-22T18:11:01+0200
updated: 2026-10-22T18:13:03+0200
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
approval-datetime: 2026-10-22T18:11:01+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# index-verify tick repeats the foreign-builder line every beat

## Problem

lib/pillar/index-verify.ts runIndexVerifyTick (about lines 358-387) logs the "built by another binary" line (about line 384) on every sweep while a foreign-builder index exists. The heal LEDGER dedupes (lines 262-267 compare against the last entry) but the console log does not, so the same line repeats on every heartbeat beat and buries new information. Record a transition, not a poll.

## Proposed fix

Keep memory of the last foreign/behind/unreadable set (per process, or ledger-backed) and log only when it changes; log a recovery line when it clears.

## Acceptance

- [ ] two consecutive ticks over an unchanged foreign index log the line once
- [ ] a changed set logs again
- [ ] a neuter run (remove the dedupe) is recorded and reddens the repeat-tick test

## Approval log

- 2026-10-22T18:11:01+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
