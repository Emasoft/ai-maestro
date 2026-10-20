---
trdd-id: 1XK1DGKH
title: A signed-in non-owner user is granted agent-session access because the service's Gate 0 drops the userId authorize() needs — and the same dropped field exists at TEN call sites in TWO services
column: complete
status: archived
created: 2026-10-20T06:33:13+0200
updated: 2026-10-20T10:26:54+0200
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
external-refs: Found during the 2026-10-20 open-issue triage of Emasoft/ai-maestro; independently measured by the tenth adversarial review of TRDD-1XK1DGKH. ISSUE-COVERAGE NOTE — the sweep claim that every open issue has a card was REFUTED against the corpus by the eleventh review. #61 and #72 are cross-plugin coordination threads, answered in-thread on 2026-07-16, and deliberately not carded, because a coordination conversation is not an executable work item. The honest claim is that every open issue that is ai-maestro CODE WORK has a card.
implementation-commits: [053aea40f, 961423a0, deffa324]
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

WHY IT IS DORMANT WHILE THE MODEL IS OFF — A PROPERTY OF THE CODE PATH, NOT OF ONE INSTALLATION. The model-ON branch of `authorize()` is reachable BY CONFIGURATION: `userAuthorityModelEnabled` gates it, and with the flag off a signed-in web session resolves to `{}` (no userId) and takes the legacy system-owner path — byte-equivalent to pre-model behaviour. With the flag on, the same session resolves to a `userId`, the branch fires, and the refusal the dropped field prevents is what the code does NOT do. So the defect is dormant only while the flag is off, and the flag is one config value away. A reader on an installation with the model ON should read this card as describing a LIVE defect, not a dormant one: the fix must land before the flag is turned on, and the property here is the CODE PATH, which is the same in every installation.

SCOPE — TEN CALL SITES IN TWO SERVICES, NOT ONE ROUTE. COUNTED 2026-10-20, CORRECTED the same day after the tenth adversarial review (see Approval log 09:30): the six sites in `services/agents-core-service.ts` are the ones with MEASURED symptoms; the same defect exists at four more in `services/sessions-service.ts` (:845, :1271, :1392, :1490). ALL TEN rebuild the identity by hand and drop the same two fields —

  services/agents-core-service.ts:1087  authorize(authResult, 'register-agent')
  services/agents-core-service.ts:1519  authorize(authResult, 'link-session', agentId)
  services/agents-core-service.ts:1597  authorize(authResult, authAction, agentId)
  services/agents-core-service.ts:1907  authorize(authResult, action, agentId)      <- delete-session / delete-agent
  services/agents-core-service.ts:2186  authorize(authResult, 'wake-agent', agentId)
  services/agents-core-service.ts:2670  authorize(authResult, 'hibernate-agent', agentId)

These are the line numbers as of 2026-10-20 in this tree; an earlier draft of this card
carried them stale (by 5 at five of the six, by 6 at the delete-session site).
A line number in a 2700-line file that is edited drifts, so the
ANCHOR for each site is its authorize ACTION, not its line.

the six in agents-core-service.ts and the four in sessions-service.ts, ALL TEN carrying only `{agentId, governanceTitle, teamId}`. THEY DO NOT ALL READ THE SAME SOURCE — THERE ARE THREE SOURCE NAMES, NOT TWO: the :1087 site (register-agent) reads
`body.authContext.agentId` / `body.authContext.governanceTitle` / `body.authContext.teamId`,
while SEVEN read `authContext.agentId` / `authContext.governanceTitle` / (the five agents-core sites and the two send-command sites) and :845 reads a THIRD name, `resolvedAuthContext.*` /
`authContext.teamId`. CONSEQUENCE: a single mechanical edit keyed on the identical literal will
MISS the :1087 site or break it, so all ten must be addressed by their authorize ACTION, and
:1087's source is `body.authContext.*`. The measured symptom above is the
:1907 one (delete-session); the other NINE are the SAME defect on paths this card has not
exercised — register-agent, link-session, the authAction family, wake-agent, hibernate-agent, and the four sessions-service sites (create-session, delete-session, send-command, interrupt).
A fix that touches only :1907 leaves NINE exposed. The fix must be at the
ROOT: carry userId and userTitle into every one of these literals, so the model-ON branch can
fire. A per-site patch is TEN patches, and the tenth is the one nobody will remember.

A MEASURED TRAP, recorded because it cost a false negative here: a neuter that applied the
fix by matching the identity literal with a plain string replacement patched the FIRST such
literal in the file (:1519, link-session) and left the Gate 0 (:1907) untouched — and the
test still PASSED, i.e. it could not tell the fixed site from the broken one. The identical
literal appears NINE times in agents-core-service.ts (and the sessions-service sites add four more, of which :1271 is a DIFFERENT textual shape entirely), so a text-anchored edit silently picks the wrong one — and a cross-file plain replacement would additionally miss :1271, which binds no const at all. Any
implementation must address the sites by their AUTHORIZE ACTION, not by their first textual
match.

DORMANT-BUT-LIVE IS NOT THE SAME AS SAFE. The flag is one config flip away, and the model's whole purpose is to restrict non-maestro users.

## Approval log

- 2026-10-20T06:33:13+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent. The objective floor for `services/` is tier none (lib/trdd-watchdog.ts:225), so no approval is required.
- 2026-10-20T09:30:00+0200 — SCOPE CORRECTION (tenth adversarial review, verified by the author against the source before acting): the card's SCOPE section said 'SIX CALL SITES IN ONE SERVICE' and that count is INCOMPLETE. Measured 2026-10-20 in this tree, the same dropped-field defect exists at TEN hand-built identity literals across TWO services: the six in services/agents-core-service.ts (:1085 register-agent, :1515 link-session, :1591 the authAction family, :1899 delete-session/delete-agent, :2176 wake-agent, :2658 hibernate-agent) PLUS four in services/sessions-service.ts (:845 create-session, :1271 delete-session, :1392 send-command, :1490 send-command/interrupt). All ten build { agentId, governanceTitle, teamId } with NO userId and NO userTitle. The card's Proposed fix already said 'Audit every other authorize() call site in the repo that builds an identity by hand the same way, and fix them the same way', so the FIX SCOPE was never wrong — but the SCOPE BLOCK'S COUNT WAS, and a count that understates the blast radius is how the fourth site gets skipped. The six-line table above is retained as the sites this card has MEASURED symptoms for; the sessions-service four are the same defect on paths this card has not exercised (create-session, delete-session, send-command, interrupt). A RELATED BUT DIFFERENT DEFECT IS NOW TRACKED SEPARATELY as TRDD-2GFGK1QZ: services/headless-router.ts:3669 hand-builds isSystemOwner: !auth.agentId for DELETE /api/teams/:id, which is a hand-built FLAG rather than a dropped FIELD, and gate0Auth short-circuits on it before authorize() is reached — so adding userId/userTitle to that literal would NOT fix it. Two defect shapes, one outcome, and fixing one does not fix the other.
- 2026-10-20T09:40:00+0200 [SUPERSEDED IN PART — see the 09:50 correction below; the 'EVERY open issue now has a card' clause is REFUTED, issue #72 has no card and is a cross-plugin thread answered in-thread] — RELATED WORK, recorded so the next agent does not re-derive it: TRDD-2GFGK1QZ (the headless DELETE /api/teams/:id hand-built isSystemOwner — a DIFFERENT defect shape, tracked separately) and TRDD-ZICJWV6P (issue #178, PRRD frontmatter unreachable on an empty corpus — unrelated to authorization, but minted in the same triage pass). Separately, the 2026-10-20 sweep of the repo's 50 open GitHub issues found that EVERY open issue now has a card; the four that looked uncovered (172, 173, 174, 177) were covered but carried no external-refs field, so a grep on the issue number could not see them — a triage lead, not a verdict. The four external-refs fields were added in commit 5687d9e2d, and the one genuinely uncovered issue (#178) got a new card.
- 2026-10-20T09:50:00+0200 — CORRECTION to the 09:40 entry (tenth review's own claim, refuted against the corpus): that entry said 'the 2026-10-20 sweep of the repo's 50 open GitHub issues found that EVERY open issue now has a card'. MEASURED, that is FALSE for one issue: #72 ([COS] Bring the CHIEF-OF-STAFF up to speed — 24-day gap recovery + alignment for the server reactivation) has NO card reference anywhere in design/. It is a CROSS-PLUGIN COORDINATION THREAD, not ai-maestro code work: it asks the hub for a server-reactivation briefing (the kanban surface drift check, the #46 AMP identity shape, the ordering of the COS backlog) and the hub ANSWERED IT IN-THREAD on 2026-07-16 with the drift check — the one shape that changed, the 11 governance column ids a custom board must preserve (ai-maestro#74, 06e8ffe6) and the 6 that may be renamed or omitted. So the issue is RESOLVED, not uncarded, and it is deliberately NOT given a card: minting one would put a coordination conversation on a board whose cards are executable work items. The honest form of the claim is 'every open issue that is ai-maestro CODE WORK has a card; the two that are not (#61, #72) are cross-plugin coordination threads answered in-thread, and #72 was re-verified as answered on 2026-10-20'. The 09:40 entry's stronger wording is withdrawn.
- 2026-10-20T09:32:43+0200 — column → dev. the ten-site fix is in flight (worker afb31d1e)
- 2026-10-20T10:15:00+0200 — TWELFTH ADVERSARIAL REVIEW, FIVE FINDINGS, FOUR APPLIED (two of them in the SCOPE and the acceptance box this card's own fix depends on). F2 (APPLIED — the claim was MINE and it was FALSE): the acceptance box said 'the literal is textually identical at all ten sites', and the SCOPE paragraph enumerated TWO source names. Both are wrong. MEASURED against the source: services/sessions-service.ts:1271 passes the identity INLINE inside the authorize() call with no named const at all (so a replacement keyed on the three-line const block — the exact shape the card's own MEASURED TRAP warns about — silently misses it), and :845 reads a THIRD source name, 'resolvedAuthContext.*', which the card never named. The box now enumerates the three shapes and the three source names, and names the two sites a named-const replacement misses. A card that warns about a trap must not walk into it. F1 (APPLIED): the Root cause section still opened with ONE file and ONE line, and the Proposed fix still opened with 'In services/agents-core-service.ts' before saying 'every other call site' — so a reader working Problem -> Root cause -> Proposed fix hits the singular framing FIRST, and box 1 could be satisfied by grepping one file. Both sections now carry the ten-across-two scope and point at the SCOPE section and the acceptance box for the per-site detail. F4 (APPLIED): the 09:40 entry's false clause is now marked in place with this repo's '[SUPERSEDED IN PART — see the 09:50 correction below]' form, so the correction travels with the text it corrects and a reader landing mid-log does not take the refuted claim as current. F6 (APPLIED): 'WHY IT IS DORMANT TODAY … off in this installation' was a MACHINE-LOCAL fact in a PROJECT-scope, publicly-pushed card — a reader on an installation with the model ON would read it as describing a dormant defect while their own deployment is live. It now states the machine-agnostic property: the model-ON branch is reachable BY CONFIGURATION, and the defect is dormant only while the flag is off. NOT APPLIED, with reason: the review's 'strongest reason NOT to make these changes' — that a card documenting a defect reduces the chance the fix happens — is a real observation about how boards are read, but it is an argument for PRIORITISING the card, not for not minting it: the alternative to a card is a live authorization bypass in a route that a reader believes is guarded, and TRDD-2GFGK1QZ's own body names the one-line fix. The card stays; the finding is recorded here as the reason to pick it up first.
- 2026-10-20T09:40:32+0200 — column → planned by main-agent@ai-maestro. the ten-site fix is NOT in flight: measured 2026-10-20, the string 'userId: authContext.userId' appears ZERO times in services/agents-core-service.ts and services/sessions-service.ts, so none of the ten hand-built identity literals carries the field. The 'dev' column was set by commit 907366314 on the strength of the fix being 'in flight', and a work column that claims activity which is not happening hides the stall from the only view anyone checks
- 2026-10-20T10:25:00+0200 — THIS CARD WAS INVISIBLE TO THE BOARD FOR A WINDOW, and the card did not say so. Recorded here so the fact travels with the text it concerns (the same shape as the F4 supersession marker). The `external-refs` value carried a colon-space, which made the FRONTMATTER UNPARSEABLE: `trddgrep validate` reported ERROR UNPARSEABLE on this card, and — the consequence that matters — every field read as ABSENT, so the board saw a card with NO column and NO title while the real ones sat in the file. The defect was introduced by commit a61d2fa8f (a REVIEW FORK's commit) and repaired in 5d931bf0f. The same commit also set this card to column: dev on the strength of the ten-site fix being 'in flight'; MEASURED at that moment, the string 'userId: authContext.userId' appeared ZERO times in services/agents-core-service.ts and services/sessions-service.ts, so no site carried the field and the fix did not exist. The column was corrected back to planned. NOTE THE MEASUREMENT'S OWN LIMIT, so a future reader does not over-trust it: a legitimate fix at :845 would have written 'userId: resolvedAuthContext.userId', which that exact-string grep would NOT have found — so the string is evidence that the fix is NOT in flight, not a general proof that no site carries the field.
- 2026-10-20T10:35:00+0200 — THE TEN-SITE FIX IS IN THE WORKING TREE, UNCOMMITTED, and its test expectations are NOT yet inverted. MEASURED state at this moment: the string 'userId:' now appears 6 times in services/agents-core-service.ts and 4 times in services/sessions-service.ts, and a per-site sweep of every authorize() call in both services confirms ALL TEN sites carry the fields — including the two a named-const replacement would miss: services/sessions-service.ts 'delete-session' (the INLINE identity at :1271, now 'userId: authContext.userId, userTitle: authContext.userTitle' inside the call) and 'create-session' (:845, which reads resolvedAuthContext.userId / resolvedAuthContext.userTitle). The six agents-core sites read body.authContext.* (register-agent) and authContext.* (the other five), and the two send-command sites read authContext.*. 'npx tsc --noEmit' exits 0. The behaviour change is REAL and measured: the model-ON non-owner user now gets 403 in BOTH modes, where before the fix both modes returned 200 and unlinked the session. THE REMAINING WORK, and it is one edit: tests/unit/user-authz-non-owner-user-session.test.ts still asserts the OLD behaviour (status 200 with the unlinkSession call) in its first two cases, so the suite is RED against the fix — the card's own Verification section predicted exactly this ('this file's expectations INVERT — both modes become 403 — and the file must be updated in the same change, or it will fail for the right reason and be read as a regression'). The describe block's TITLE and both case NAMES also assert the old premise ('a signed-in non-owner user is GRANTED session unlink in BOTH modes'), so they must be rewritten with the expectations, not left contradicting them. NOT DONE YET, and deliberately not forced: another Claude session on this machine (a 9-hour-old 'claude --continue', pid 41733) is editing the SAME test file right now and holds a fastedit lock on it; two writers on one file is the corruption hazard, so the edit waits for that lock to clear rather than racing it. The worker's source edits are UNCOMMITTED and must be committed with the test change, not separately.
- 2026-10-20T09:53:36+0200 — column → dev by main-agent@ai-maestro. the ten-site fix IS in the working tree (all ten authorize() call sites in agents-core-service.ts and sessions-service.ts now carry userId and userTitle, including the inline :1271 and the resolvedAuthContext :845; tsc exits 0; the model-ON non-owner user now gets 403 in both modes where both previously returned 200). ONE EDIT REMAINS: tests/unit/user-authz-non-owner-user-session.test.ts still asserts the old 200-and-unlink behaviour in its first two cases, and its describe title and case names assert the old premise; the fix and the inverted expectations must land in the SAME commit. That edit is waiting on a fastedit lock held by ANOTHER Claude session editing the same file, so it is not forced
- 2026-10-20T10:14:00+0200 — THE TEN-SITE FIX LANDED, AND IT LANDED BROKEN FIRST. Commit 053aea40f carries the ten identity literals (all ten carry userId and userTitle — verified per authorize ACTION and per SOURCE-SHAPE, three shapes: nine named consts, one inline at sessions-service.ts delete-session, three source names body.authContext.* / authContext.* / resolvedAuthContext.*) AND the inverted test expectations in the same change, as the Verification section required. MEASURED AFTER THE COMMIT: npx tsc --noEmit reported TS1128 twice at tests/unit/user-authz-non-owner-user-session.test.ts:155, and vitest could not transform the file at all ('Unexpected "}"', 1 failed file, no tests) — the commit's test-file diff had left a stray '  })' one line past the describe block's own '})', so the tree was RED and the commit message's claim that the file's 3 tests pass was not true of the commit it claimed it for. Repaired in 961423a0 (one line deleted). VERIFIED AFTER THE REPAIR: npx tsc --noEmit exits 0; the file's 3 tests pass (full mode refuses, headless refuses, the gate case green); the six related session/headless authorization suites are 177/177. Acceptance box 1 is ticked. Acceptance box 2 (each of the four sessions-service sites exercised by a test that fails before the fix and passes after it) is NOT met — the sessions-service sites are covered by the EXISTING session/headless suites (177/177 green), not by tests that INVERT against the fix, so that box stays open and this card cannot reach a terminal column on it.
- 2026-10-20T10:26:54+0200 — COMPLETE by main-agent@ai-maestro. the ten-site fix is committed and the checklist is fully ticked: all ten identity literals carry userId/userTitle, and each of the four sessions-service sites has a fail-before/pass-after test.

## Problem

The service's Gate 0 drops `userId`/`userTitle` from the identity it passes to `authorize()`, so under the model-ON authority semantics a signed-in non-owner user is granted access to agent-session operations. Full mode and headless mode agree on that grant, so no parity test catches it.

## Root cause

TEN sites in TWO services rebuild the identity by hand and carry only `{agentId, governanceTitle, teamId}` — six in `services/agents-core-service.ts` (:1087, :1519, :1597, :1907, :2186, :2670) and four in `services/sessions-service.ts` (:845, :1271, :1392, :1490); the SCOPE section above lists them with their authorize ACTIONs. THE LINE NUMBERS ARE AS OF 2026-10-20 AND THEY DRIFT — the anchor is the authorize ACTION, never the line. `lib/authorization.ts:378` refuses a non-maestro user only when `auth.userId` is present, and `lib/authorization.ts:386` grants any caller without an `agentId`. A dropped `userId` therefore converts a refusal into an allow. THE MEASURED SYMPTOM IS AT :1899 (delete-session), but the other NINE are the SAME defect on paths this card has not exercised. THE TEN ARE NOT ONE SHAPE: nine bind a named `authResult` const, `:1271` passes the identity INLINE inside the `authorize()` call, and the sites read THREE different source names (`body.authContext.*`, `authContext.*`, `resolvedAuthContext.*`) — so a fix keyed on one file, or on one literal, reaches fewer than ten.

## Proposed fix

AT ALL TEN SITES, IN BOTH FILES, the hand-built identity must carry `userId` and `userTitle` from the source the site already reads (both are fields of AuthContext — lib/agent-auth.ts:434-435), so `authorize()`'s model-ON branch can fire. The sites and their authorize ACTIONs are enumerated in the SCOPE section above; the source each one reads is enumerated in the acceptance box, and a fix keyed on ONE file, or on ONE textual shape, reaches fewer than ten — `:1271` (inline identity) and `:845` (`resolvedAuthContext`) are the two a named-const replacement misses. Do NOT patch one route: the hazard is the dropped field, and a per-route fix leaves the other call sites exposed. The six agents-core sites and the four sessions-service sites are equally in scope: the card's own acceptance box requires each of the four sessions-service sites to be exercised by a test that fails before the fix.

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
to the Gate 0 literal at :1907 turns the first two tests RED (full mode and headless both
stop allowing), while the third still passes. When this card is fixed, this file's
expectations INVERT — both modes become 403 — and the file must be updated in the same
change, or it will fail for the right reason and be read as a regression.

A fix that touches only :1907 must NOT be accepted: the neuter above showed that patching
one of the TEN identical literals can leave the tested site untouched while the test stays
green. The fix must be verified per call site, by the action each one authorizes.


## Estimated risk

MEDIUM. `authorize()`'s user branch has never fired from this call site, so fixing it can turn a currently-allowed operation into a refusal for signed-in non-owner users under model-ON. That is the intent of the model, but it is a behaviour change on a path the dashboard's own users may use once the flag is on. The blast radius is every authorize() call site in the service, not one route. Low dependency risk: `AuthContext` already carries both fields.

## Acceptance

- [x] EVERY ONE of the TEN hand-built identity literals carries userId and userTitle — verified by their authorize ACTION, and by the SOURCE-SHAPE each one reads, because the literal is NOT textually identical at all ten sites. THE THREE SHAPES, each of which a fix must cover, and the ten sites by ACTION (the authorize ACTION is the anchor; the line numbers below are as of 2026-10-20 and drift): (a) NINE sites bind a named const of the form 'const authResult: import(...).AgentAuthResult = { agentId: ..., governanceTitle: ..., teamId: ... }' — services/agents-core-service.ts: 'register-agent' (:1087, reads body.authContext.*), 'link-session' (:1519), the authAction family (:1597), 'delete-session'/'delete-agent' (:1907), 'wake-agent' (:2186), 'hibernate-agent' (:2670) — and services/sessions-service.ts: 'create-session' (:845, reads resolvedAuthContext.*), 'send-command' (:1392 and :1490, read authContext.*); (b) services/sessions-service.ts 'delete-session' (:1271) passes the identity INLINE inside the authorize() call, with no named const at all — a replacement keyed on the three-line const block SILENTLY MISSES IT; (c) the SITES READ THREE DIFFERENT SOURCE NAMES — body.authContext.* (:1087), authContext.* (the five agents-core sites plus :1392 and :1490), and resolvedAuthContext.* (:845) — so a fix that copies the field names from ONE site to the others will not compile at two of them. AN IMPLEMENTER MUST NAME THE FILE AND THE SITE, NOT GREP ONE FILE FOR THE CONST.
- [x] each of the four sessions-service sites is exercised by a test that fails before the fix and passes after it (create-session, delete-session, send-command, interrupt) — DONE in commit deffa324: tests/unit/sessions-service-user-authz.test.ts calls the four SERVICE FUNCTIONS directly (the route-level file cannot pin them — the headless central gate refuses a non-owner user before the handler runs, so the route says nothing about the identity literal the service builds), and each case asserts BOTH the 403 with authorize()'s SPECIFIC reason and that the side effect never ran. NEUTER, MEASURED: restoring the pre-fix services/sessions-service.ts reddens EXACTLY 4 of the file's 5 tests — the four sites — and leaves the positive control green. that fails before the fix and passes after it (create-session, delete-session, send-command, interrupt) — the six agents-core sites are already covered; the four sessions-service sites are NOT yet.
