---
trdd-id: YNZO5DX4
title: trdd-graph decision-only blocker has no legal non-mangling spelling
column: todo
status: tasked
created: 2026-10-08T22:18:53+0200
updated: 2026-10-21T05:27:21+0200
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
approval-datetime: 2026-10-08T22:18:53+0200
external-refs: Emasoft/ai-maestro issue #177 (https://github.com/Emasoft/ai-maestro/issues/177)
implementation-commits: [8cac8e3368743cdacaaa6d65f46d9834f02b3548, 668dd58d803f27a517e08925255ba61e220eda92]
---

# trdd-graph decision-only blocker has no legal non-mangling spelling

## Problem
A blocked TRDD whose only blocker is a pending human decision cannot express it without a false ERROR: decision:<who> tokens truncate to a fake id (DECISION) and GRAPH-UNKNOWN-BLOCKER fires; blocked-by: [] fires BLOCKED-WITHOUT-BLOCKER; gh-sentinel refs are a lie in a field whose contract names real external issues (janitor cards QHACQPPG, 9ZPU69UC, POA0157J, 2026-10-08).

## Root cause
classifyBlockerRef (lib/trdd-graph.ts:160) has only local and external-issue kinds; descriptive tokens fall through to normalizeTrddRef which truncates to 8 chars uppercased.

## Proposed fix
Teach classifyBlockerRef a non-local decision:<who> kind (arguably a bare descriptive token class too), reported as WARN (decision blocker; no graph edge) not ERROR. Mirrors the rules-reference direction to unblock-when: [decision:<who>].

## Verification
trddgrep validate on a card with column: blocked and blocked-by: [decision:owner] exits 0 (WARN only); the graph verb renders it without a fake-id edge.

## Estimated risk
LOW - one classifier branch + one WARN path; graph consumers already tolerate warnings.
Shared-file note (review 2026-10-08, corrected for self-contradiction): 7P3K5H8B and SZZTVPJF edit scripts/trddgrep.mjs; this card's PRIMARY target is lib/trdd-graph.ts (classifyBlockerRef) — but if its WARN path needs trddgrep.mjs render changes too, it joins that file's queue. Sequence the trddgrep.mjs writers one at a time.

## Approval log

- 2026-10-08T22:18:53+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
