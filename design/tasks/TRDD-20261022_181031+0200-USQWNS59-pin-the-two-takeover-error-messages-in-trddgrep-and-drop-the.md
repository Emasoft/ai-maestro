---
trdd-id: USQWNS59
title: Pin the two takeover error messages in trddgrep and drop the unproven corruption claim
column: backburner
status: tasked
created: 2026-10-22T18:10:31+0200
updated: 2026-10-22T18:27:07+0200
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
approval-datetime: 2026-10-22T18:10:31+0200
parent-trdd: 7KY62GNB
derived: true
derived-kind: eht
npt: []
eht: []
---

# Pin the two takeover error messages in trddgrep and drop the unproven corruption claim

## Problem
scripts/trddgrep.mjs:1079 prints the message the index changed while it was being taken over (takeOver true, fault foreign-builder). No test in tests/ contains that text (grep for it returned no hit). The message at :1085 (plain --repair on a foreign index) is only PARTLY pinned: tests/unit/pillar-index-verify.test.ts:481-483 asserts the prefix up to the stamp and the substring --repair --take-over-foreign, but not the stop-other-processes advice or the closing clause. That closing clause, or it can corrupt the rebuilt index, states a cause as fact; the only support in code is the comment at index-db.ts:859-861 (an old connection closing can remove the new index sidecars by path), which is an inferred mechanism, never reproduced.

## Proposed fix
1. Add a test that drives the takeOver branch (index replaced by another inode during takeover) and asserts exit 2 and the message text.
2. Extend the plain --repair test to assert the precondition advice.
3. Reword :1085 so the corruption claim is hedged (can, if an old process closes its connection) or cites the sidecar-by-path mechanism, matching index-db.ts:859.

## Acceptance
- [ ] Fix implemented as described
- [ ] A neuter run is recorded: the fix is reverted or disabled and the named test goes red, then green again with the fix restored
- [ ] trddgrep validate and the unit tests for the touched files pass

## Approval log

- 2026-10-22T18:10:31+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Audit 2026-10-22

PARTIAL. The :1085 message is now asserted by tests/unit/pillar-index-verify.test.ts (prefix, --repair --take-over-foreign, and the stop-a-stale-server advice). The :1079 wording and the can corrupt clause at :1085 are being addressed in the same uncommitted change set; pending verification, not claimed done. Step 1 (drive the :1079 branch from the CLI) is unreachable from a subprocess without a race: no env or flag seam exists.
