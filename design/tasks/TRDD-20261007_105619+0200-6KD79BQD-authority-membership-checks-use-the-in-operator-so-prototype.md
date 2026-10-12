---
trdd-id: 6KD79BQD
title: Authority membership checks use the in operator so prototype keys pass and request-title casing is untraced
column: backburner
status: tasked
created: 2026-10-07T10:56:19+0200
updated: 2026-10-12T14:46:22+0200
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
implementation-commits: [0b731843b, 3b1434348, 8ee116ba5cfa1f30df62a15c5dba518bfd439cdf, 82a4ebf35314803c393d07084a180afe5000bf97]
---

# Authority membership checks use the in operator so prototype keys pass and request-title casing is untraced

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-12

Landed: TRDD creation own-key guards (0b731843b), authorization and communication-graph validator guards (3b1434348), and getEdgeType / getAllowedRecipients sender guards (8ee116ba5cfa1f30df62a15c5dba518bfd439cdf). The latest Approval log entry records validation evidence and its limits.

Legacy approval-tier decoder own-key fix LANDED in 82a4ebf35314803c393d07084a180afe5000bf97; main directly verified 39 focused tests passing, tsc exit 0 and lint exit 0. OPEN and unverified: token authority lookups, remaining tier validation before authorize, casing/whole-record writers and pass-throughs. Column remains backburner; the card is not complete. The earlier log listing sender guards as unfixed is superseded for those guards only.

NEXT ACTION: read lib/trdd-approval-token.ts authority lookup flow and callers before proposing a fix.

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
- 2026-10-10T03:42:53+0200 — READS done by main-agent@ai-maestro; this line supersedes items (1), (2), (4) and (5) of the correction above where they differ. READ: (i) G14 (services/element-management-service.ts line 3036) writes effectiveTitle, the variable the whitelist tests at line 2552; its undo (line 3097) writes oldTitle, the title the agent had on entry or the literal manager / chief-of-staff (lines 2663-2664). (ii) Item (5) is WITHDRAWN, there is no inconsistency: lib/ecosystem-constants.ts line 353 keys TITLE_PLUGIN_MAP in upper case, app/api/agents/role-plugins/route.ts imports that map and upper-cases, and element-management-service.ts line 298 builds its own lower-cased copy. (iii) lib/message-filter.ts line 39 passes the stored title through isValidRole and falls back to autonomous. (iv) The token route's second source (line 214) is the ledger-reconstructed title, used only when ledger.enforceAidAssociation is on; where the ledger gets it was not read. (v) In lib/authorization.ts a grep of every line using the caller title shows only exact comparisons with the lowercase literals manager, chief-of-staff and orchestrator, the agentAuthority lookup, and deny messages; the function bodies between those lines were not read whole, so fails-closed is supported by that grep, not by a full read. NEW, same class as item (a) and missed by its sweep: agentAuthority (lib/authorization.ts line 142) does a bare TRDD_AUTHORITY[title] lookup, and isValidRole (lib/communication-graph.ts line 180) tests role in ALLOW_EDGES, so a prototype key such as constructor passes both. Not fixed here. The agents-core-service.ts sites: 1081 to 2659 are six auth-context pass-throughs (773 is the request-body field), still untraced. Open to close this card: Object.hasOwn at those two sites with a test, and a look at the six pass-throughs.
- 2026-10-10T07:54:16+0200 — Item (a) class, second sweep, LANDED in 3b1434348 by main-agent@ai-maestro: Object.hasOwn at agentAuthority and the manage-trdd required-rung lookup (lib/authorization.ts) and at isValidRole / isValidNode (lib/communication-graph.ts). This corrects the earlier line that said a prototype key most likely denies: read at lib/authorization.ts lines 670 and 689, the deny is callerRung < requiredRung, which is false against a function, so before the fix a prototype-key title or a prototype-key min-approval value was ALLOWED on approve, promote and refuse. Test tests/unit/authority-tables-own-keys.test.ts, 18 cases, green on re-run; neuter results are the worker's. STILL OPEN: the same bare lookups in lib/trdd-approval-token.ts lines 399-400 and the unvalidated ALLOW_EDGES lookups in getEdgeType / getAllowedRecipients; whether the TRDD routes validate the tier before authorize; items (b) and (c) as listed above. Not rebuilt or deployed.
- 2026-10-12T11:39:45+0200 — Sender-lookup residue in getEdgeType / getAllowedRecipients LANDED in 8ee116ba5cfa1f30df62a15c5dba518bfd439cdf (sender guards and tests only, main agent verified commit history and two-file scope; integrated working-tree diff was inspected before commit). Main agent directly verified 31/31 focused tests passing, tsc exit 0 and eslint . --quiet exit 0. Neuter checks are worker-reported: each 4 failures / 27 passes. Token authority lookups, tier validation before authorize, casing/whole-record writers and pass-throughs remain unverified and OPEN; card stays backburner. Full suite/build/deploy not run.
- 2026-10-12T14:46:22+0200 — Legacy approval-tier own-key decoder fix landed in 82a4ebf35314803c393d07084a180afe5000bf97. Main-checkout verification passed 39 focused tests, TypeScript and whole-project ESLint. Remaining token authority and title-casing work stays open; full suite, build and deployment were not run.
