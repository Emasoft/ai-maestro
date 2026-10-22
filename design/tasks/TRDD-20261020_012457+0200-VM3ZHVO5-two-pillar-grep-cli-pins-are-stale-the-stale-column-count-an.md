---
trdd-id: VM3ZHVO5
title: Two pillar-grep-cli pins are stale - the STALE-COLUMN count and the WARN census
column: planned
status: tasked
created: 2026-10-20T01:24:57+0200
updated: 2026-10-22T22:32:21+0200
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
approval-datetime: 2026-10-20T01:24:57+0200
---

# Two pillar-grep-cli pins are stale - the STALE-COLUMN count and the WARN census

## Approval log

- 2026-10-20T01:24:57+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-22 — duplicate TRDD-0JEX8XKF was cancelled in favour of this card.

## Problem

Found while running the full suite on HEAD during TRDD-0SRD09AX (2026-10-20). tests/unit/pillar-grep-cli.test.ts has two pins that no longer match the corpus, and both fail as assertions, not timeouts: (1) the --rule STALE-COLUMN test expects exactly 0 STALE-COLUMN findings, but the corpus now has 1 (SBJRNYYY, 'STATE block reads as finished but column is planned'); (2) the same test's WARN census expects EXACTLY the five WARN rows in CLI order, but the corpus has 94 WARN rows — the APPROVAL-NO-TOKEN rule (added in 461f23f4d 2026-10-09) emits one WARN per card with a typed approval and no token, and it was never added to the pin. Neither is MANDATE-FORGED: the 5 MANDATE-FORGED ERRORs break a DIFFERENT assertion in the same file (the --min-severity error stdout-is-empty one, tracked on TRDD-D5Z6B91H). The lesson-verification rule 'a linter and its --fix must share ONE predicate' and 'an EXACT-STRING coverage test under-reports against a document that normalizes as it merges' both apply: the pin is a census of a corpus that moved.

## Acceptance

- [ ] The --rule STALE-COLUMN assertion matches the corpus. BRANCH DECIDED (2026-10-20): RE-PIN THE TEST, do not move the card. SBJRNYYY's STATE block (2026-10-09) lists three genuinely OPEN items (provenance unrecorded, the #53 contract unverified, the USER-decision hygiene batch of 18 stale + 6 never-deployed), so its column (planned) is correct and the card is not stale. The test's pin is what moved. Re-pin it to the live set AND make it a SET comparison that names WHICH rows it expects — today it asserts stdout is empty, which a single legitimate finding breaks.
- [ ] The WARN census assertion. BRANCH DECIDED (2026-10-20): SCOPE THE ASSERTION, do not re-pin to 94. A census of ALL 94 WARN rows is a bare count that will break on the next card that gets an approval, and the rule that produced the bulk of them (APPROVAL-NO-TOKEN, added 461f23f4d 2026-10-09) is not what this test is about. Scope it to the rules this test means to census and assert the SET of ids, not a count.
- [ ] Both assertions state WHY the expected set is what it is, so the next corpus change is caught by the test rather than by a human reading a failure.
- [ ] The two MANDATE-FORGED failures in the SAME file (--min-severity error stdout-is-empty) are NOT fixed here — they belong to TRDD-D5Z6B91H. This card must not mask them.
- [ ] Re-measure the live-corpus pins in tests/unit/pillar-grep-cli.test.ts after TRDD-7KY62GNB plan Step 8 re-points scripts/trddgrep.mjs at the plugin bundle. Pass: the pinned values equal the re-measured ones, or the pins are updated in the same commit that re-points scripts/trddgrep.mjs.
