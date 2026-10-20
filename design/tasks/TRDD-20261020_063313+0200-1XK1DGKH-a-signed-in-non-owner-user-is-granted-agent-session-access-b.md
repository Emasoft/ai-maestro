---
trdd-id: 1XK1DGKH
title: A signed-in non-owner user is granted agent-session access because the service's Gate 0 drops the userId authorize() needs — and the same dropped field exists at TEN call sites in TWO services
column: dev
status: tasked
created: 2026-10-20T06:33:13+0200
updated: 2026-10-20T09:34:52+0200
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
approval-datetime: 2026-10-20T06:33:13+0200
external-refs: Found during the 2026-10-20 open-issue triage of Emasoft/ai-maestro; independently measured by the tenth adversarial review of TRDD-1XK1DGKH. ISSUE-COVERAGE NOTE: the sweep's claim that every open issue has a card was REFUTED against the corpus by the eleventh review — #61 and #72 are cross-plugin coordination threads, answered in-thread on 2026-07-16, and deliberately not carded (a coordination conversation is not an executable work item). The honest claim is: every open issue that is ai-maestro CODE WORK has a card.
---

# A signed-in non-owner user is granted agent-session access because the service's Gate 0 drops the userId authorize() needs

A signed-in non-owner user can unlink an agent's session in FULL mode, because the service's Gate 0 drops the identity authorize() needs to refuse them.

MEASURED 2026-10-20 with a throwaway vitest probe driving the real route module under the
model-ON authority semantics (the probe lived outside the committed suite, so the
MEASUREMENTS below are the durable record):

  caller            full mode                          headless
  non-owner user    200 (session unlinked)             200 (session unlinked)

Both modes ALLOW. The headless central gate refused this caller BEFORE the TRDD-FUAK2C18 deferral; the deferral made headless MATCH full mode, which is what that card wanted. But full mode's permissiveness is the real defect and it is PRE-EXISTING — it is not introduced by, nor specific to, the headless deferral.

ROOT CAUSE, IN CODE. The service's Gate 0 (services/agents-core-service.ts:1891-1897) builds the identity it hands authorize() from only three fields:

  const authResult = { agentId, governanceTitle, teamId }

authorize() needs a FOURTH field to refuse an ordinary signed-in user: the model-ON branch (lib/authorization.ts:378) tests `auth.userId && auth.userTitle !== 'maestro' && auth.userTitle !== 'maestro-delegate'` and refuses. userId and userTitle are DROPPED, so that branch never fires from this call site. Control then falls to the next branch (lib/authorization.ts:386): `if (!auth.agentId) return { allowed: true }`. A signed-in user has no agentId, so the call is ALLOWED.

The comment at lib/authorization.ts:365-380 says this exact hazard ("a userId-bearing principal whose title is NOT maestro/maestro-delegate is the active-non-owner user and MUST be denied here"). The service's Gate 0 is a call site that cannot express it.

WHY IT IS DORMANT TODAY. `userAuthorityModelEnabled` is off in this installation, so a signed-in web session resolves to `{}` (no userId) and takes the legacy system-owner path — byte-equivalent to pre-model behaviour. The hole opens when the flag is switched on.

SCOPE — TEN CALL SITES IN TWO SERVICES, NOT ONE ROUTE. COUNTED 2026-10-20, CORRECTED the same day after the tenth adversarial review (see Approval log 09:30): the six sites in `services/agents-core-service.ts` are the ones with MEASURED symptoms; the same defect exists at four more in `services/sessions-service.ts` (:845, :1271, :1392, :1490). ALL TEN rebuild the identity by hand and drop the same two fields —

  services/agents-core-service.ts:1085  authorize(authResult, 'register-agent')
  services/agents-core-service.ts:1515  authorize(authResult, 'link-session', agentId)
  services/agents-core-service.ts:1591  authorize(authResult, authAction, agentId)
  services/agents-core-service.ts:1899  authorize(authResult, action, agentId)      <- delete-session / delete-agent
  services/agents-core-service.ts:2176  authorize(authResult, 'wake-agent', agentId)
  services/agents-core-service.ts:2658  authorize(authResult, 'hibernate-agent', agentId)

These are the line numbers as of 2026-10-20 in this tree; an earlier draft of this card
carried them stale (by 5 at five of the six, by 6 at the delete-session site).
A line number in a 2700-line file that is edited drifts, so the
ANCHOR for each site is its authorize ACTION, not its line.

the six in agents-core-service.ts and the four in sessions-service.ts, ALL TEN carrying only `{agentId, governanceTitle, teamId}`. THEY DO NOT ALL READ THE SAME SOURCE: the :1085 site (register-agent) reads
`body.authContext.agentId` / `body.authContext.governanceTitle` / `body.authContext.teamId`,
while the other NINE read `authContext.agentId` / `authContext.governanceTitle` /
`authContext.teamId`. CONSEQUENCE: a single mechanical edit keyed on the identical literal will
MISS the :1085 site or break it, so all ten must be addressed by their authorize ACTION, and
:1085's source is `body.authContext.*`. The measured symptom above is the
:1899 one (delete-session); the other NINE are the SAME defect on paths this card has not
exercised — register-agent, link-session, the authAction family, wake-agent, hibernate-agent, and the four sessions-service sites (create-session, delete-session, send-command, interrupt).
A fix that touches only :1899 leaves NINE exposed. The fix must be at the
ROOT: carry userId and userTitle into every one of these literals, so the model-ON branch can
fire. A per-site patch is TEN patches, and the tenth is the one nobody will remember.

A MEASURED TRAP, recorded because it cost a false negative here: a neuter that applied the
fix by matching the identity literal with a plain string replacement patched the FIRST such
literal in the file (:1515, link-session) and left the Gate 0 (:1899) untouched — and the
test still PASSED, i.e. it could not tell the fixed site from the broken one. The identical
literal appears six times, so a text-anchored edit silently picks the wrong one. Any
implementation must address the sites by their AUTHORIZE ACTION, not by their first textual
match.

DORMANT-BUT-LIVE IS NOT THE SAME AS SAFE. The flag is one config flip away, and the model's whole purpose is to restrict non-maestro users.

## Approval log

- 2026-10-20T06:33:13+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent. The objective floor for `services/` is tier none (lib/trdd-watchdog.ts:225), so no approval is required.
- 2026-10-20T09:30:00+0200 — SCOPE CORRECTION (tenth adversarial review, verified by the author against the source before acting): the card's SCOPE section said 'SIX CALL SITES IN ONE SERVICE' and that count is INCOMPLETE. Measured 2026-10-20 in this tree, the same dropped-field defect exists at TEN hand-built identity literals across TWO services: the six in services/agents-core-service.ts (:1085 register-agent, :1515 link-session, :1591 the authAction family, :1899 delete-session/delete-agent, :2176 wake-agent, :2658 hibernate-agent) PLUS four in services/sessions-service.ts (:845 create-session, :1271 delete-session, :1392 send-command, :1490 send-command/interrupt). All ten build { agentId, governanceTitle, teamId } with NO userId and NO userTitle. The card's Proposed fix already said 'Audit every other authorize() call site in the repo that builds an identity by hand the same way, and fix them the same way', so the FIX SCOPE was never wrong — but the SCOPE BLOCK'S COUNT WAS, and a count that understates the blast radius is how the fourth site gets skipped. The six-line table above is retained as the sites this card has MEASURED symptoms for; the sessions-service four are the same defect on paths this card has not exercised (create-session, delete-session, send-command, interrupt). A RELATED BUT DIFFERENT DEFECT IS NOW TRACKED SEPARATELY as TRDD-2GFGK1QZ: services/headless-router.ts:3669 hand-builds isSystemOwner: !auth.agentId for DELETE /api/teams/:id, which is a hand-built FLAG rather than a dropped FIELD, and gate0Auth short-circuits on it before authorize() is reached — so adding userId/userTitle to that literal would NOT fix it. Two defect shapes, one outcome, and fixing one does not fix the other.
- 2026-10-20T09:40:00+0200 — RELATED WORK, recorded so the next agent does not re-derive it: TRDD-2GFGK1QZ (the headless DELETE /api/teams/:id hand-built isSystemOwner — a DIFFERENT defect shape, tracked separately) and TRDD-ZICJWV6P (issue #178, PRRD frontmatter unreachable on an empty corpus — unrelated to authorization, but minted in the same triage pass). Separately, the 2026-10-20 sweep of the repo's 50 open GitHub issues found that EVERY open issue now has a card; the four that looked uncovered (172, 173, 174, 177) were covered but carried no external-refs field, so a grep on the issue number could not see them — a triage lead, not a verdict. The four external-refs fields were added in commit 5687d9e2d, and the one genuinely uncovered issue (#178) got a new card.
- 2026-10-20T09:50:00+0200 — CORRECTION to the 09:40 entry (tenth review's own claim, refuted against the corpus): that entry said 'the 2026-10-20 sweep of the repo's 50 open GitHub issues found that EVERY open issue now has a card'. MEASURED, that is FALSE for one issue: #72 ([COS] Bring the CHIEF-OF-STAFF up to speed — 24-day gap recovery + alignment for the server reactivation) has NO card reference anywhere in design/. It is a CROSS-PLUGIN COORDINATION THREAD, not ai-maestro code work: it asks the hub for a server-reactivation briefing (the kanban surface drift check, the #46 AMP identity shape, the ordering of the COS backlog) and the hub ANSWERED IT IN-THREAD on 2026-07-16 with the drift check — the one shape that changed, the 11 governance column ids a custom board must preserve (ai-maestro#74, 06e8ffe6) and the 6 that may be renamed or omitted. So the issue is RESOLVED, not uncarded, and it is deliberately NOT given a card: minting one would put a coordination conversation on a board whose cards are executable work items. The honest form of the claim is 'every open issue that is ai-maestro CODE WORK has a card; the two that are not (#61, #72) are cross-plugin coordination threads answered in-thread, and #72 was re-verified as answered on 2026-10-20'. The 09:40 entry's stronger wording is withdrawn.
- 2026-10-20T09:32:43+0200 — column → dev. the ten-site fix is in flight (worker afb31d1e)

## Problem

The service's Gate 0 drops `userId`/`userTitle` from the identity it passes to `authorize()`, so under the model-ON authority semantics a signed-in non-owner user is granted access to agent-session operations. Full mode and headless mode agree on that grant, so no parity test catches it.

## Root cause

services/agents-core-service.ts:1891-1897 — the `authResult` literal carries only `{agentId, governanceTitle, teamId}`. `lib/authorization.ts:378` refuses a non-maestro user only when `auth.userId` is present, and `lib/authorization.ts:386` grants any caller without an `agentId`. A dropped `userId` therefore converts a refusal into an allow.

## Proposed fix

In `services/agents-core-service.ts`, the Gate 0 `authResult` literal must carry `userId` and `userTitle` from `authContext` (both are fields of AuthContext — lib/agent-auth.ts:434-435), so `authorize()`'s model-ON branch can fire. Audit every other `authorize()` call site in the repo that builds an identity by hand the same way, and fix them the same way. Do NOT patch one route: the hazard is the dropped field, and a per-route fix leaves the other call sites exposed.

THE FIX PATTERN ALREADY EXISTS IN THIS CODEBASE — the ten sites above are the REMAINING ones
that omit the two fields, not a novel design. services/element-management-service.ts:135-140
builds the same literal WITH `userId: authContext.userId, userTitle: authContext.userTitle`
beside agentId/governanceTitle/teamId, and the comment above it (:130-134) cites the same M1
audit — it says the deny now fires in authorize(). services/headless-router.ts:2034 inlines the
same five fields into its authorize() call. Copy that pattern; do not invent one.

TYPE COMPATIBILITY — VERIFIED, so the fix is a TWO-LINE change and needs no type widening. The literal's declared type is `import('@/lib/agent-auth').AgentAuthResult`, and that interface ALREADY declares both fields as optional: `userId?: string` (lib/agent-auth.ts:45) and `userTitle?: UserTitle` (lib/agent-auth.ts:47). `buildAuthContext` populates both (lib/agent-auth.ts:434-435), so `authContext.userId` and `authContext.userTitle` are simply assignable. This was the one premise the fix depended on and it was previously unverified; it is now checked against the declaration.

BEHAVIOUR TO ENUMERATE BEFORE THE FIX LANDS. Populating `userId` changes what `authorize()` sees for EVERY call in that service, not only the model-ON user case: the branch refuses when `auth.userId` is set and `auth.userTitle` is neither 'maestro' nor 'maestro-delegate'. A model-ON MAESTRO caller stays allowed (it is exempted by title), and an agent caller is unaffected (it has no userId). The flipping class is BOUNDED, and the bound is the branch's own condition: a caller carrying a `userId` whose `userTitle` is not 'maestro' and not 'maestro-delegate'. Two facts size it, and the second qualifies the first: (a) the TYPE is closed — `UserTitle = 'maestro' | 'maestro-delegate' | 'user'` (types/user.ts:30) — so 'user' is the only member outside {maestro, maestro-delegate}; but (b) the field is populated at runtime by a CAST, not a check: lib/agent-auth.ts:163 does `(aidRecord.user_title ?? 'user') as UserTitle`, so a value outside the union can reach `userTitle`. Therefore the bound is NOT 'userTitle === user' (a claim about a union member) but the branch's condition itself. `resolveUserTitle` (lib/agent-auth.ts:564-575) fails toward LESS privilege: it returns 'user' on any error.

## Verification

THE USER-CLASS MEASUREMENT IS COMMITTED AND AUDITABLE: `tests/unit/user-authz-non-owner-user-session.test.ts`
asserts the model-ON non-owner user case (full mode allows, headless allows, the gate WOULD
have refused before the deferral). THE IBCT-CREDENTIAL MEASUREMENT IS NOT COMMITTED: the
'401 in BOTH modes' finding rests on a throwaway probe that lived outside the committed suite
and is NOT recoverable from this repository. Two measurements, two different auditability
levels — do not read the first as covering the second.
asserts the CURRENT state as three real tests (full mode allows; headless allows; the headless
gate WOULD have refused before the deferral). The refutation of TRDD-FUAK2C18's review
Finding 1 previously rested on a throwaway probe that was deliberately not committed, so no
reader could check it; this file makes it checkable.

The test is NON-VACUOUS, measured by applying the proposed fix: adding `userId`/`userTitle`
to the Gate 0 literal at :1899 turns the first two tests RED (full mode and headless both
stop allowing), while the third still passes. When this card is fixed, this file's
expectations INVERT — both modes become 403 — and the file must be updated in the same
change, or it will fail for the right reason and be read as a regression.

A fix that touches only :1899 must NOT be accepted: the neuter above showed that patching
one of the TEN identical literals can leave the tested site untouched while the test stays
green. The fix must be verified per call site, by the action each one authorizes.


## Estimated risk

MEDIUM. `authorize()`'s user branch has never fired from this call site, so fixing it can turn a currently-allowed operation into a refusal for signed-in non-owner users under model-ON. That is the intent of the model, but it is a behaviour change on a path the dashboard's own users may use once the flag is on. The blast radius is every authorize() call site in the service, not one route. Low dependency risk: `AuthContext` already carries both fields.

## Acceptance

- [ ] EVERY ONE of the TEN hand-built identity literals (six in services/agents-core-service.ts, four in services/sessions-service.ts) carries userId and userTitle — verified by their authorize ACTION, not by their first textual match, because the literal is textually identical at all ten sites and a text-anchored edit silently picks the wrong one.
- [ ] each of the four sessions-service sites is exercised by a test that fails before the fix and passes after it (create-session, delete-session, send-command, interrupt) — the six agents-core sites are already covered; the four sessions-service sites are NOT yet.
