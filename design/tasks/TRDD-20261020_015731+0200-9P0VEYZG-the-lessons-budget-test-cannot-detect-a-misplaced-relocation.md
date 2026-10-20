---
trdd-id: 9P0VEYZG
title: The lessons budget test cannot detect a misplaced relocation marker on an over-length entry
column: planned
status: tasked
created: 2026-10-20T01:57:31+0200
updated: 2026-10-20T02:03:05+0200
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
approval-datetime: 2026-10-20T01:57:31+0200
priority: 2
---

# The lessons budget test cannot detect a misplaced relocation marker on an over-length entry

## Approval log

- 2026-10-20T01:57:31+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Problem

The lessons-file budget test (tests/governance/lessons-file-budget.test.ts) enforces the reference's admission rule: the reference may hold only entries that EARNED a place there — over-length (over 500 chars) or explicitly relocated for the file cap. The relocation is marked with a trailing `<!-- moved-for-file-cap -->` comment, and the test's marker regex is anchored to END-OF-LINE: `new RegExp(marker + '[ \\t]*$', 'm')`.
THE GAP, MEASURED 2026-10-20: a reference entry that is OVER 500 chars is admitted by LENGTH alone, so the test never checks its marker — and a misplaced marker is therefore undetectable for exactly the entries where it is most likely to be misplaced. A concrete instance: an entry in the reference had its dated judgement appended AFTER the marker, so the marker no longer ended its line and the regex would not have matched it. The budget test PASSED in that state, and passed again after the marker was moved back. The green was identical either way.
WHY IT MATTERS: the marker is the mechanism the budget rule names for keeping the reference from becoming a dumping ground — the test's own case-3 comment says a relocated short entry must carry it "so the reference still cannot become a dumping ground — that is what case 3 protects". For over-length entries that protection is currently UNENFORCED. A future editor can append text after a marker and the guard will not notice.
- TIER AND HOME (2026-10-20): this card changes a TEST FILE (tests/governance/lessons-file-budget.test.ts), not a governance rule, a persona or a runtime linter that every cloner depends on — so the objective floor's manager tier does not apply and `min-approval-requirement: none` with a self-mandate is CORRECT here, in contrast to TRDD-XGVZUNU4 (the same re-mint exercise applied to a card that DOES change lib/trdd-doctor.ts). It is assigned to main-agent@ai-maestro. It is in design/tasks/ and therefore visible on the board; it is not a note.

## Verification

- The test must FAIL when an over-length reference entry carries a marker that is not at end-of-line, and PASS when it is. A seeded fixture: copy a real over-length entry, append text after its marker, and assert the rule fires.
- The test must still admit an over-length entry with NO marker at all (it earns its place by length) — so the fix distinguishes a MISPLACED marker from an ABSENT one, and does not over-fire on the legitimate case.
- A NEUTER run: remove the new check and the seeded test must go RED, and the red must be on the REASON (the misplaced marker), not on an unrelated precondition.
