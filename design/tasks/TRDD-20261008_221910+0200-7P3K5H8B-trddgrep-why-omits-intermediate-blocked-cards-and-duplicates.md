---
trdd-id: 7P3K5H8B
title: trddgrep why omits intermediate blocked cards and duplicates shared blockers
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

# trddgrep why omits intermediate blocked cards and duplicates shared blockers

## Problem
trddgrep why <id> drops every intermediate blocked card from the blocker tree (its row never prints, so its blockers appear attached to the previous sibling) and prints a blocker twice when a card names it in both npt: and blocked-by:. Exit 0, stderr empty. Reproducer in Emasoft/ai-maestro#176 (cards Q/B/R/P with a two-level blocked chain).

## Root cause
scripts/trddgrep.mjs printChain (:596): the open-blockers branch prints the blocked-by header (:616) without the card's own row, unlike the leaf branch (:606); blockerRefs (:411) concatenates npt and blocked-by without dedup. Cites verified against the working tree 2026-10-08 (the issue carried them low-confidence).

## Proposed fix
Print the card's own row before descending in the open-blockers branch; dedup blocker refs across npt/blocked-by (keep both semantics, print once).

## Verification
The issue's five-card scratch reproducer: why Q prints Q, B, ROOT R; why P prints A and B exactly once each.

## Estimated risk
LOW - display-only; the ROOT CAUSE summary is already correct.

## Approval log

- 2026-10-08T22:19:10+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
