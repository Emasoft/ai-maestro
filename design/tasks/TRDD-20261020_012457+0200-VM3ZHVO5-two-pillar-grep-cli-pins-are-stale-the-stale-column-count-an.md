---
trdd-id: VM3ZHVO5
title: Two pillar-grep-cli pins are stale - the STALE-COLUMN count and the WARN census
column: planned
status: tasked
created: 2026-10-20T01:24:57+0200
updated: 2026-10-20T01:25:33+0200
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

## Problem

Found while running the full suite on HEAD during TRDD-0SRD09AX (2026-10-20). tests/unit/pillar-grep-cli.test.ts has two pins that no longer match the corpus, and both fail as assertions, not timeouts: (1) the --rule STALE-COLUMN test expects exactly 0 STALE-COLUMN findings, but the corpus now has 1 (SBJRNYYY, 'STATE block reads as finished but column is planned'); (2) the same test's WARN census expects EXACTLY the five WARN rows in CLI order, but the corpus has 94 WARN rows — the APPROVAL-NO-TOKEN rule (added in 461f23f4d 2026-10-09) emits one WARN per card with a typed approval and no token, and it was never added to the pin. Neither is MANDATE-FORGED: the 5 MANDATE-FORGED ERRORs break a DIFFERENT assertion in the same file (the --min-severity error stdout-is-empty one, tracked on TRDD-D5Z6B91H). The lesson-verification rule 'a linter and its --fix must share ONE predicate' and 'an EXACT-STRING coverage test under-reports against a document that normalizes as it merges' both apply: the pin is a census of a corpus that moved.

## Acceptance

- [ ] The --rule STALE-COLUMN assertion matches the corpus: either the corpus is brought back to 0 STALE-COLUMN rows (move SBJRNYYY, whose STATE reads finished but whose column is planned) or the pin is updated to the live count AND becomes a set comparison that names WHICH rows it expects, so a new row is a red test rather than a surprise.
- [ ] The WARN census assertion is either scoped to a filter that actually selects 5 rows (e.g. --rule APPROVAL-NO-TOKEN plus a --column filter) or re-pinned to the live 94 with the same treatment: a named set, not a bare count.
- [ ] Both assertions state WHY the expected set is what it is, so the next corpus change is caught by the test rather than by a human reading a failure.
- [ ] The two MANDATE-FORGED failures in the SAME file (--min-severity error stdout-is-empty) are NOT fixed here — they belong to TRDD-D5Z6B91H. This card must not mask them.
