---
trdd-id: KQC23MOP
title: takeOverForeign swallows non-busy BEGIN IMMEDIATE errors
column: backburner
status: tasked
created: 2026-10-22T18:11:01+0200
updated: 2026-10-22T18:27:08+0200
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

# takeOverForeign swallows non-busy BEGIN IMMEDIATE errors

## Problem

lib/pillar/index-db.ts takeOverForeign (starts line 797): in the first try/catch (about lines 809-815) a BEGIN IMMEDIATE error that is not busy hits a bare return with only a comment: no throw, the error and its code are discarded, nothing is logged. Verified by reading: the function returns void, so openIndex proceeds as if the takeover ran; the next open then throws foreign-builder (index-db.ts:941) advising the same --take-over-foreign command the operator just ran, or a raw SQLite error. The caller prints nothing about the swallowed error. The second catch (about lines 820-823) has the same shape: non-busy errors become ROLLBACK plus silent return, and that ROLLBACK may itself throw if no transaction began.

## Proposed fix

Rethrow non-busy errors from BEGIN IMMEDIATE with the SQLite code preserved (a typed fault) and let the caller print it; keep the busy path unchanged; do not swallow in the second catch.

## Acceptance

- [ ] a non-busy BEGIN IMMEDIATE failure surfaces to the --take-over-foreign caller with its SQLite code
- [ ] busy still maps to the busy fault
- [ ] a neuter run (restore the bare return) is recorded and reddens the new test

## Approval log

- 2026-10-22T18:11:01+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Audit 2026-10-22

PARTLY valid. The second catch (non-busy error from foreignBuilderStamp: ROLLBACK then silent return) does discard the error; VALID. The first catch bare return after a non-busy BEGIN IMMEDIATE is deliberate and documented in a comment (pre-existing behaviour); for a non-database file the next open does not throw foreign-builder but heals by nuking the file, so the claim that the next open advises the same command is false for that case and holds only for other non-busy SQLite errors (readonly, IO).
