---
trdd-id: 7P3K5H8B
title: trddgrep why omits intermediate blocked cards and duplicates shared blockers
column: todo
status: tasked
created: 2026-10-08T22:19:10+0200
updated: 2026-10-21T05:27:42+0200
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
implementation-commits: [00bc5f3bd7ee12fe205819956d31c2487df2215c]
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

## Review disposition

ADVERSARIAL REVIEW 4 (agent ad81d0ff2d890dd75) covered the #176 printChain rewrite (commit b39ae4f9). POINT-IN-TIME RECORD: this section states the state as of 2026-10-20, before the fix it describes landed; the fix is the current truth. Its ONE finding against this change — that the 'already shown above' marker asserts a direction the tree does not guarantee — is CONFIRMED, and this section's FIRST version REFUTED it WRONGLY. The refutation's reasoning was that printChain's 'shown' set is populated at the point a card is printed, so a card is in 'shown' ONLY if it was already printed EARLIER in the same chain, making the marker sit BELOW the earlier occurrence. The first half is right; the conclusion is wrong. 'shown' records cards that have been VISITED, and a card is added to it at its OWN position in the tree — so the FIRST occurrence of a shared blocker can be DEEPER than the second. MEASURED on 2026-10-20 against a real 4-card fixture (root -> mid -> deep -> shared, with root ALSO pointing at shared): reached first through the DEEP path, the '↺ the blocker is already shown above' marker is printed at the SHALLOWER position, BELOW the earlier occurrence — 'above' is BACKWARDS in exactly the case the marker exists for. FIX: drop the directional claim, so the marker says the blocker is already shown in THIS CHAIN, which is true at whatever depth it appears. The change is a one-line wording fix in printChain, plus a test that pins the marker without asserting a direction. The related '↻ CYCLE back to — nothing in this ring can EVER start' wording is INHERITED, not introduced by this change, and is a claim about a cycle in the BLOCKER graph, which is what the walk detects. No change was made in response to either. The review's finding D (isRecordedSuccessor) belongs to card 2JGN9GC8 and is recorded there.
