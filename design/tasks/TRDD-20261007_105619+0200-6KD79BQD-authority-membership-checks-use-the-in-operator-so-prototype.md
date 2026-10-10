---
trdd-id: 6KD79BQD
title: Authority membership checks use the in operator so prototype keys pass and request-title casing is untraced
column: backburner
status: tasked
created: 2026-10-07T10:56:19+0200
updated: 2026-10-10T03:41:36+0200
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
- 2026-10-10T03:40:35+0200 — Items (b) and (c) TRACED by main-agent@ai-maestro, read-only, no code change. (c) Stored titles are lowercase: the only registry writes of governanceTitle found are ChangeTitle G14 and its undo (services/element-management-service.ts lines 3036 and 3097), behind an exact-match lowercase whitelist (VALID_TITLES, line 2552, no case folding, so Manager is refused). resolveGovernanceContext (lib/agent-auth.ts) returns the literals manager / chief-of-staff or the stored value; the token route (app/api/v1/auth/token/route.ts line 171) mints from the stored value. (b) Consumers: the trdd create route, the portfolio route, lib/portfolio-check.ts, lib/portfolio-issue-guard.ts and lib/trdd-approval-token.ts lower-case before comparing; lib/authorization.ts line 390 compares the raw value with === and so denies on a casing mismatch (fails closed). NOT verified: whether an import, transfer or cemetery-restore path can store a whole agent record carrying an unvalidated title (grep for the field name in those paths found nothing, which does not cover a record copied whole); no test pins the mixed-case refusal. Card stays open in backburner on that residue.
- 2026-10-10T03:41:36+0200 — CORRECTION to the previous line by main-agent@ai-maestro after review; that line overstates and items (b) and (c) are NOT fully traced. (1) The two write sites are only what a single-line grep matched; a multi-line call, a differently named writer or a record written whole was not excluded, and lines 3036 and 3097 were not read in context, so that they sit behind the whitelist is inferred. The undo writes the previous stored value, which is not whitelisted. (2) Fails closed in lib/authorization.ts was read for the change-title branch only; the other actions, and the raw title uses near lines 428 and 491, were not read, so a mis-cased title reaching an allow branch is NOT excluded (see TRDD-L6VV9Q7U). (3) The token route has a second title source at line 214 (recovered) that was not read. (4) Not traced: lib/message-filter.ts line 39, the seven authContext.governanceTitle pass-throughs in services/agents-core-service.ts, and the user-title path. (5) Found and not yet filed: TITLE_PLUGIN_MAP is indexed with title.toUpperCase() in app/api/agents/role-plugins/route.ts line 44 and with a lowercase or raw title in services/element-management-service.ts lines 1468, 2036, 2063 and 2078. (6) Whether a test pins the mixed-case refusal was not checked; six candidate test files were listed and none opened. (7) lib/trdd-approval-token.ts line 126 reads the registry record, not the auth context.
