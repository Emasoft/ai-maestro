---
trdd-id: FUAK2C18
title: DELETE agent session refuses with plain text in full mode but an error code in headless
column: testing
status: tasked
created: 2026-10-17T16:08:33+0200
updated: 2026-10-20T09:31:41+0200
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
approval-datetime: 2026-10-17T16:08:33+0200
---

# DELETE agent session refuses with plain text in full mode but an error code in headless

Found by the TRDD-HGE9T6VT parity test (tests/unit/headless-fullmode-strict-parity.test.ts, table UNEXPECTED_CATEGORY_DIVERGENCES; report reports/trdd-hge9t6vt/20261017_160652+0200-box6-fixforward.md). For DELETE /api/agents/[id]/session, callers CHIEF-OF-STAFF of another team, AUTONOMOUS and MEMBER: both modes refuse (same decision), but full mode answers 403 with an inline English message and no error code, while headless answers 403 aid_title_forbidden from the central strict gate. A client branching on the error code behaves differently by mode. MEASURE FIRST (review of ead224fdb): read the full-mode DELETE /api/agents/[id]/session route and find where its refusal text comes from, and whether requireSudoToken/requireAidTitle runs for agents before it. If full mode decides in the handler on purpose (likely: the route is in the same not-determinable family as the two deferred orchestrator routes), the fix is HEADLESS-side: add the key to HEADLESS_DEFER_TO_HANDLER with a cited WHY so both modes return the handler message, then test the own-team COS and self callers for a hidden decision divergence. Only if the inline text bypasses a table call that should come first is the fix full-mode side; that changes the live server error body, so first grep scripts/ and the plugin caches for consumers of the current text. The other 4 rows in that table (PATCH /api/agents/[id] rows 151/152, AUTONOMOUS and MEMBER) belong to HGE9T6VT increment B, not here. Done when the 3 rows are gone and the parity test is green.

## Verification — the adversarial review of f9113727, and what it found (2026-10-20)

An adversarial REVIEW fork examined the fix and raised four findings. Each was MEASURED
with a throwaway probe (a vitest file that drives the real route module and the real
headless router, in ONE process, with the defer set emptied in place for the OFF arm; it
lives outside the committed suite, so the MEASUREMENTS below are the durable record and the
probe itself is not recoverable from this repository). Two findings are REFUTED by the measurement;
one is CONFIRMED and now fixed; one is CONFIRMED but already covered by existing tests.

**Finding 1 — "the deferral makes headless MORE PERMISSIVE for a signed-in non-owner user" —
REFUTED.** The claim was that the gate refused a model-ON non-owner user and the handler
allows them, so the deferral removed a refusal. Measured, both modes ALLOW that caller
(200/200): full mode's own session-only branch is equally permissive, because the service's
Gate 0 rebuilds its `authResult` from `{agentId, governanceTitle, teamId}` only
(`services/agents-core-service.ts:1891-1897`) and so drops the `userId` that
`authorize()` needs to refuse a non-owner user (`lib/authorization.ts:378`). The deferral
therefore makes headless MATCH full mode; it does not remove a refusal full mode still
allows. The underlying permissiveness — a model-ON non-owner user may unlink a session in
FULL mode too — is PRE-EXISTING and OUT OF SCOPE for this card (it is a property of the
service's Gate 0, not of the headless deferral). It is filed as its own card,
TRDD-1XK1DGKH, and is NOT recorded here as fixed.

**Finding 2 — "for an IBCT token the answer changes from 403 to 401" — REFUTED as a
divergence, because BOTH modes 401.** `authenticateFromRequest` CALLS the sync
`authenticateAgent` (`lib/agent-auth.ts:273-279`), so full mode's handler is as IBCT-blind
as head mode's handler; only the headless GATE validates IBCTs (async). Measured with the
real sync/async asymmetry: with the deferral ON, full = 401 and headless = 401; with it OFF,
headless = 403 (`aid_title_forbidden`) and full = 401. So the deferral moves headless from
403 to 401 — i.e. TOWARD full mode, which is the point of the card. My first probe measured
this wrong (it made only the headless credential IBCT-sensitive, so full mode still
answered 403 and looked like a divergence); the corrected probe made BOTH sync variants
blind, as the real code has them, and the divergence disappeared.

**Finding 3 — "the commit message's 'untouched' claim about `?deleteAgent=true` is
imprecise" — CONFIRMED on the wording, already covered by tests.** The delegation to the
full-mode twin IS unchanged, but the gate's refusal previously sat IN FRONT of it, so the
headless refusal's PRODUCER changed even though the outcome did not. The commit message
described the delegation rather than the refusal, and this card's body repeated the
imprecise phrasing. Corrected here: the DELEGATION is unchanged; the gate refusal in front
of it is what the deferral removed. The branch itself is already covered by two dedicated
`0SRD09AX` describes in the parity file (same decision in both modes; the DeleteAgent
pipeline is reached, not the session path), so no new test was needed for it.

**Finding 4 — "the fix's own success case has no test" — CONFIRMED, NOW FIXED, BUT THE
FINDING'S FRAMING WAS WRONG.** The finding said the deferral's purpose is that the headless
own-team COS "now reaches the service and is granted". IT IS NOT: the table's
`delete-session` policy grants `cosOwnTeam` (lib/authorization.ts:310), so the gate allowed
the own-team COS too, and the deferral changes NO grant. MEASURED: with the defer entry
removed, the own-team COS is still allowed. What the deferral changes is the ENVELOPE of a
REFUSAL — the gate answers `{error:'aid_title_forbidden'}`, the handler answers the
authorize() reason as the error string — and the callers whose refusals moved are exactly
the three this card is about (COS-other-team, AUTONOMOUS, MEMBER(self)). The first version
of my load-bearing test asserted the gate would REFUSE the own-team COS without the
deferral; IT FAILED, AND THE FAILURE WAS CORRECT, and its fix exposed the false framing
rather than the false test. The card text and the test block then CONTRADICTED each other
in the same commit: the card said the deferral changes the ENVELOPE and not the DECISION,
while the test block's comment said "the grant the deferral enables" and titled the test
"the deferral's own effect". Both are corrected.

WHAT IS NOW PINNED (`tests/unit/headless-fullmode-strict-parity.test.ts`): the own-team
COS is ALLOWED in both modes (the ABSOLUTE verdict for the one allow-class caller on this
route, which the parity loop's agreement-only assertion cannot express — it would pass if
BOTH modes refused); the refusal ENVELOPE is pinned for ALL THREE refused callers, with
and without the defer entry, so a regression that restored the gate's code for one of them
while leaving the others on the handler path cannot pass; and every defer entry has a
`STRICT_AGENT_RULES` entry, so a deferral can never be inert.

THE THREE CALLERS ARE NOT ONE HOMOGENEOUS CLASS. They hit three DIFFERENT authorize()
branches — the own-team COS rule (lib/authorization.ts:977) and the all-other-titles tail
at lib/authorization.ts:985, and the self-target rule at lib/authorization.ts:895.
Line numbers as of 2026-10-20; the ANCHOR is the branch, not the line. Their refusal REASON
differs per caller: it is that per-caller reason, NOT the shared error code, that makes the
envelope observable; only the message identifies the branch, so the envelope test pins each
caller's own reason.
WHY EACH CALLER REACHES THAT BRANCH — the durable anchor, unlike the line numbers. Each reason
below is a CHECKABLE CONDITION on the fixture, not a prose claim: the test's per-caller literal is
the RUNTIME message produced when that condition holds, so a fixture that stops satisfying the
condition produces a different message and the envelope test goes red.
  - the other-team COS (`expectedId: OTHER_COS_ID`, `governanceTitle: chief-of-staff`, `teamId:
    OTHER_TEAM`): the target `MEMBER_ID` is in TEAM, not OTHER_TEAM, so `cosSupervision` is not
    'ok' and the own-team COS rule refuses — message "Chief-of-Staff can only delete-session agents
    in their own team" (lib/authorization.ts:977).
  - the AUTONOMOUS caller (`expectedId: AUTO_ID`, `governanceTitle: autonomous`, no teamId): no
    branch above the tail grants 'autonomous', so the all-other-titles tail refuses — message
    "autonomous cannot delete-session other agents" (lib/authorization.ts:985).
  - the MEMBER (`expectedId: MEMBER_ID`, `governanceTitle: member`): the target IS the caller, so
    the self-target rule refuses before the tail is reached — message "No agent can modify itself
    via the AI Maestro API" (lib/authorization.ts:895).
The conditions are properties of the CALLERS, not of line numbers, so they survive the file being
edited. The test's per-caller literals pin the resulting message for each, so rewiring a caller to
a different branch turns the envelope test red on the message — the signal that the BRANCH changed,
not that a reason string was reworded.





























NEUTER, MEASURED: removing the defer set entry reddens EXACTLY 4 tests (the two
pre-existing pins, the new envelope test, and the pre-existing categorisation assertion).
The own-team COS test is NOT among them — correct, because the grant is independent of the
deferral. `npx tsc --noEmit` exits 0; the 4 headless test files pass (239 tests). THE FULL
SUITE IS UNCHANGED: 12 files / 88 tests fail before and after, with an IDENTICAL
failing-file set (diffed with the vitest JSON reporter); a 13th file appeared in one run
and PASSES in isolation both with the change stashed and applied — CONSISTENT WITH a flake, but not establishing one (one red full-suite run and two green isolated runs).

**The card's remaining gap is CLOSED — with the gap restated correctly.** The gap was
never "the own-team COS is unexercised"; it was that the deferral's actual effect, the
refusal envelope for the three originally-diverging callers, was unpinned. It is pinned for
all three now.

## Approval log

- 2026-10-17T16:08:33+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-20T09:50:00+0200 — MEASURED, NOT MINE: the corpus gate in tests/unit/trdd-doctor.test.ts ('design/ has zero ERROR-level findings') is RED on the live corpus, and it was ALREADY red before this session's work. The finding is MANDATE-FORGED on five cards — 41M8XTVK, 2JGN9GC8, JLA4OG1M, 0F5OXA7Y, KU4SI6MQ — all of the same shape: a card minted with 'mandate: true, mandated-by: none' at floor 'none', whose floor was later raised to 'manager' WITHOUT re-issuing the mandate, so the issuer's rank (0) no longer meets the floor (3). Measured on 41M8XTVK: minted 2026-10-16 21:39 (f17299e2f) with min-approval-requirement: none + mandate: true + mandated-by: none; the floor was raised to manager 74 SECONDS LATER (5b2282540, 21:40) and the mandate fields were not touched. This session's commits touch NO mandate field (verified: git show 5687d9e2d changes no mandate/mandated-by/min-approval line), so this gate is not this session's regression. WHY IT IS RECORDED HERE ANYWAY: this card owns the gate's OWN test file, and a red corpus gate is exactly the signal a later session would otherwise read as 'my change broke it'. The five cards are the OWNER's to fix (raising a floor above the issuer's rank is a governance act), and each one is already parked with a STATE block that says so — 2JGN9GC8's own Approval log (2026-10-09T05:52) names the 'void self-mandate' and parks it backburner awaiting owner sudo revocation. Not this card's scope, and not silently dropped: named here so the next agent checks the date before blaming the last commit.


## Verification — the implementation (commit f9113727, 2026-10-20)

The headless-side fix the measurement pointed to: `DELETE /api/agents/[id]/session` added to `HEADLESS_DEFER_TO_HANDLER` in `lib/headless-strict-gate.ts:61`, with the cited WHY in the constant's doc comment (:44-53). The three parity rows for this route (COS of another team, AUTONOMOUS, MEMBER(self)) are gone from `UNEXPECTED_CATEGORY_DIVERGENCES`; the count pin drops from 7 to 4. The `?deleteAgent=true` branch's DELEGATION is untouched — it delegates to the full-mode route and is a different code path. (The gate's refusal previously sat IN FRONT of that delegation, so the headless refusal's PRODUCER changed even though the outcome did not; the delegation itself is unchanged.) NEUTER RUN, MEASURED: removing the defer key (the single set entry at lib/headless-strict-gate.ts:61) reddens EXACTLY 3 tests — the parity assertion `both modes categorise a shared refusal the same way (code vs pinned message)`, the defer-set pin `pins the exact defer set and that every member has an agent rule`, and the coverage pin `pins the strict routes served headless that the CENTRAL GATE judges`. The red is on the CATEGORISATION — on the two modes disagreeing about the refusal's SHAPE — not on an unrelated precondition. Restored: 215/215 green in those 3 files. A FIRST NEUTER ATTEMPT REDDENED NOTHING, and the reason is worth recording: the deletion targeted a DOC-COMMENT line (the WHY bullet at :44) rather than the set entry, because the bullet was the more findable occurrence of the route string. The parity test correctly stayed green — a neuter that changes nothing proves nothing, and the false negative was caught only by re-reading the file after the edit rather than trusting the green. `npx tsc --noEmit` exits 0. The 4 affected test files pass (236 tests). THE FULL SUITE IS UNCHANGED BY THIS FIX: 12 test files / 88 tests fail both BEFORE and AFTER the change — measured by stashing the diff and re-running the same 12 files (identical counts: 12 failed, 88 failed, 240 passed). Every one of them is pre-existing; none is caused by this card. That gap is closed by the review round recorded above.



























## Verification — the fifth review's structural move (2026-10-20)
The fifth adversarial REVIEW fork did not find a new defect in the assertions; it found that the
assertions were in the WRONG PLACE, and that a sixth round of prose would not fix that. Its
recommendation was to move each assertion to where its subject lives, so the parity file carries
the parity contract and each module's own test file carries that module's own invariants. Applied:
  - the PER-ROUTE deferral semantics (removing one route's defer entry leaves every OTHER route
    deferred) moved OUT of the two parity files and INTO tests/unit/headless-strict-gate.test.ts,
    as `removing ONE route defer entry leaves every OTHER route deferred (the deferral is
    per-route)`. The gate is the SUBJECT there, not a collaborator. The previous home asked the
    GATE about each route in the filter's own output, and it was SOUND for the question it
    asked: "with THIS route's defer entry removed, are the OTHER routes still deferred?" Its
    question set was necessarily the filter's own output, and it DID catch a gate that honoured
    only one route — it was ONE of the 9 parity-file reds under the neuter, not the source of
    the 9. Nothing about it was FIXED by the move. What is new in the new home is stated as
    three facts: (i) the old home removed EXACTLY ONE route's entry (the session route) and the
    new one removes ANY of the four, so a gate that special-cased the other three would have
    passed the old assertion; (ii) the tightened shape and message assertions — the old home's
    assertion on the OTHER routes' deferral was "not null" ONLY (a 500 drift or a no-identity 403
    satisfied it); the old home DID assert the shape and the per-caller message for the REMOVED
    route itself, but that assertion stayed in the parity file and was never part of what moved;
    (iii) the premise loop. The old home DID exercise an injected set, so "the INJECTED-set
    behaviour" is NOT the new contribution. Corrected 2026-10-20 after the seventh and eighth reviews: the earlier
    wording here called the question set a "defect" (a defect that caught the regression is not a
    defect) and credited the moved guard with the injected-set value (the old home had it too).
























  - the resolution assertion's EXPECTED side moved from a second authored list
    (`EXPECTED_REFUSED_IDS`) onto each `REFUSED_CALLERS` entry as its own `expectedId` field. Two
    parallel lists can be reordered independently, and a reordering then makes the resolution
    assertion report a mismatch blaming the WRONG id. One list, one entry, one id.
  - the user-authz file's header no longer restates the acceptance criterion one paragraph above
    the pointer to the card's `## Verification`; it points, and the card holds the criterion.
NEUTER, MEASURED (2026-10-20), the production neuter the moved guard needed: `lib/headless-strict-
gate.ts:164`'s defer lookup was changed to honour only ONE route
(`[...tables.deferToHandler][0] === key`) — a PRODUCTION mutation, not a test-side one. It reddens
12 tests, of which NINE are in the parity FILE (row 14 COS-own-team; PATCH /api/agents/[id] rows
15/151/152; the envelope test; the categorisation test; the divergence test) — six of those nine
are in the "parity — same caller, same route" MATRIX block, the other three in the two other
describe blocks of the same file. The two counts are recorded separately so they are never
conflated again: the matrix block and the rest of the file are not one population. So the
parity matrix independently DETECTS the same regression end-to-end, through the real router
with the real defer set. What the moved guard adds is NOT the injected-set behaviour (the old
home injected a set too) and NOT the detection itself: it removes ANY of the four routes'
entries where the old home removed exactly one (the session route), it asserts the refusal's
SHAPE and MESSAGE where the old home asserted only "not null" for the OTHER routes, and it pins the guard's own
premise. Recorded here so a future reader does not prune the parity matrix's per-route
coverage on the belief that the moved guard replaces it — it does not.
Restored byte-identically (`git diff --stat` empty for the file); the 3
files then pass 216/216. `npx tsc --noEmit` exits 0.












THE RESOLUTION ASSERTION IS A FIXTURE-INTEGRITY CHECK, with two limits worth recording so it is not read as more than it is. The assertion (in tests/unit/headless-fullmode-strict-parity.test.ts — the PARITY file; CALLERS is a parity-file concept, which is why this note lives on this card and not on TRDD-1XK1DGKH) proves 'this id still exists in CALLERS'. Its success path is tautological by construction (the caller is derived by CALLERS.find(c => c.who.agentId === r.expectedId)), so it can only fail with UNRESOLVED, for one named id, and the compared strings carry that id — the misattributed-id problem of the earlier positional form is gone. LIMIT (a): it cannot detect a DUPLICATE id in CALLERS (find returns the first match, so a second entry with the same id is invisible) — negligible at 7 callers, but a real coverage delta. LIMIT (b): it deliberately does NOT cover a caller whose id survived but whose title or team changed — that drift is caught by the per-caller MESSAGE assertion instead, which is the clean division of labour between the two.
A SECOND NEUTER, measured 2026-10-20, covers what the first one never exercises. The first neuter honours the FIRST element of the injected set, so the route it removes is never that element and the FIRST half of the guard's loop (the "must now be DECIDED" assertions) never fails under it — the guard is caught by the second half. The second neuter rewrites the decision's MESSAGE to the no-identity text (the gate's own return of a body whose message is "No verified identity for a strict operation."), which is what the first half's message-exclusion exists to catch: it reddens the guard with "a no-identity refusal means the gate never reached decide()", proving that exclusion is load-bearing rather than argued. A third neuter (the gate honouring the session route unconditionally) reddens the PREMISE loop, which is the fail-fast's own line. Both restored byte-identically (git diff --stat empty for the file).























