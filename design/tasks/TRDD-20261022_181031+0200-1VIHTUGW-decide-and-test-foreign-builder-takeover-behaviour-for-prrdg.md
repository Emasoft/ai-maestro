---
trdd-id: 1VIHTUGW
title: Decide and test foreign-builder takeover behaviour for prrdgrep and specgrep
column: backburner
status: tasked
created: 2026-10-22T18:10:31+0200
updated: 2026-10-22T18:13:05+0200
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

# Decide and test foreign-builder takeover behaviour for prrdgrep and specgrep

## Problem
scripts/prrdgrep.mjs (22 lines) and scripts/specgrep.mjs (18 lines) contain no reference to index, openIndex, foreign or take-over-foreign (grep returned nothing), and lib/pillar/cli.ts has none either. The modules that open the SQLite index are lib/pillar/index-open.ts, index-build.ts, index-db.ts, index-verify.ts and scripts/trddgrep.mjs. So prrdgrep and specgrep appear not to use the SQLite index at all and so never meet a foreign-builder index; --take-over-foreign is trddgrep index-verify only (scripts/trddgrep.mjs:991). This is INFERRED from grep, not from reading every call path.

## Proposed fix
1. Confirm by reading that neither CLI opens an index (including through lib/pillar/cli.ts imports).
2. Add a test that places a foreign-builder index in a corpus and runs prrdgrep and specgrep, asserting they succeed and print nothing about an index, so the independence is pinned.
3. If either CLI does open one, expose the same flag and message.

## Acceptance
- [ ] Fix implemented as described
- [ ] A neuter run is recorded: the fix is reverted or disabled and the named test goes red, then green again with the fix restored
- [ ] trddgrep validate and the unit tests for the touched files pass

## Approval log

- 2026-10-22T18:10:31+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
