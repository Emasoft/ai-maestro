---
trdd-id: 6KD79BQD
title: Authority membership checks use the in operator so prototype keys pass and request-title casing is untraced
column: backburner
status: tasked
created: 2026-10-07T10:56:19+0200
updated: 2026-10-10T02:29:17+0200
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
approval-datetime: 2026-10-07T10:56:19+0200
implementation-commits: [0b731843b]
---

# Authority membership checks use the in operator so prototype keys pass and request-title casing is untraced

## Problem

(a) app/api/trdd/create/route.ts lines 46 and 48 (as of c85f57dca) and lib/trdd-create.ts line 243 test `x in AUTHORITY_RANK`, so constructor/toString/__proto__ pass. Traced consequence in the route: rank compares against a function, cannot yield a mandate, but the junk value reaches createTrdd as authorAuthority. Fix: Object.hasOwn.

(b) Other consumers of ctx.governanceTitle were not checked for a casing mismatch against lowercase tables.

(c) The casing of governance_title written by lib/aid-token.ts lines 380/403 and of resolveGovernanceContext().title is untraced.

Found during review of c85f57dca (TRDD-ADYYHLIC). Titles come from server records not caller input, hence low priority.

## Approval log

- 2026-10-07T10:56:19+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-10T02:29:16+0200 — Item (a) LANDED in 0b731843b by main-agent@ai-maestro: four membership tests on AUTHORITY_RANK now use Object.hasOwn (two in the create route, two in lib/trdd-create.ts including authorAuthority, one in lib/pillar/trdd-candidate.ts found by the sweep). 20 new cases red before, green after; 4 files 183 tests, tsc and eslint clean. Items (b) and (c), title casing, are NOT done, so the card stays open in backburner. Not rebuilt or deployed.
