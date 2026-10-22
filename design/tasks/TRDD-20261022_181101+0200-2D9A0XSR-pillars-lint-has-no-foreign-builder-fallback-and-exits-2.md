---
trdd-id: 2D9A0XSR
title: pillars-lint has no foreign-builder fallback and exits 2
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

# pillars-lint has no foreign-builder fallback and exits 2

## Problem

scripts/pillars-lint.mjs:71 imports danglingTrddRefs and line 111 calls it unguarded; lib/pillar/index-open.ts:163-172 calls openIndex(file), which throws IndexFaultError code foreign-builder (lib/pillar/index-db.ts:941-946, whose message says "answering from the walk"). pillars-lint has no walk fallback and its comment (lines 100-105) says the throw is deliberately uncaught, so the uncaughtException handler exits 2 (could not run). Verified by reading: with a foreign-builder index present, pillars:lint cannot run its reference-existence check at all, although the message promises a walk answer it never gives.

## Proposed fix

Catch IndexFaultError foreign-builder in the pillars-lint path only and compute dangling refs from the walk, or exit 2 with an explicit message naming the takeover command after printing the lintDag result. Pick one and document it; never certify clean over an unread check.

## Acceptance

- [ ] pillars:lint with a seeded foreign-builder index either answers from the walk or exits 2 with an explicit message naming the takeover command
- [ ] other faults (corrupt, downgrade) still exit 2
- [ ] a neuter run (remove the foreign-builder handling) is recorded and reddens the new test

## Approval log

- 2026-10-22T18:11:01+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Audit 2026-10-22

PARTLY valid. Confirmed: pillars:lint has no walk fallback and exits 2 on a foreign-builder index (uncaughtException handler). Not as stated: the thrown message (index-db.ts:944) already names trddgrep index-verify --repair --take-over-foreign, so the second proposed alternative (exit 2 naming the takeover command) already holds. What is wrong is the wording answering from the walk, false for this caller, and that the lintDag result is not printed before exit 2.
