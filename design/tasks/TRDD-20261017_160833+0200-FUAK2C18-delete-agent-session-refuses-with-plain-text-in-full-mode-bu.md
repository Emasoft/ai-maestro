---
trdd-id: FUAK2C18
title: DELETE agent session refuses with plain text in full mode but an error code in headless
column: testing
status: tasked
created: 2026-10-17T16:08:33+0200
updated: 2026-10-20T06:02:37+0200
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

## Approval log

- 2026-10-17T16:08:33+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.


## Verification

IMPLEMENTED (commit f9113727, 2026-10-20). The headless-side fix the measurement pointed to: `DELETE /api/agents/[id]/session` added to `HEADLESS_DEFER_TO_HANDLER` in `lib/headless-strict-gate.ts:61`, with the cited WHY in the constant's doc comment (:44-53). The three parity rows for this route (COS of another team, AUTONOMOUS, MEMBER(self)) are gone from `UNEXPECTED_CATEGORY_DIVERGENCES`; the count pin drops from 7 to 4. The `?deleteAgent=true` branch is untouched — it delegates to the full-mode route and is a different code path. NEUTER RUN, MEASURED: removing the defer key (the single set entry at lib/headless-strict-gate.ts:61) reddens EXACTLY 3 tests — the parity assertion `both modes categorise a shared refusal the same way (code vs pinned message)`, the defer-set pin `pins the exact defer set and that every member has an agent rule`, and the coverage pin `pins the strict routes served headless that the CENTRAL GATE judges`. The red is on the CATEGORISATION — on the two modes disagreeing about the refusal's SHAPE — not on an unrelated precondition. Restored: 215/215 green in those 3 files. A FIRST NEUTER ATTEMPT REDDENED NOTHING, and the reason is worth recording: the deletion targeted a DOC-COMMENT line (the WHY bullet at :44) rather than the set entry, because the bullet was the more findable occurrence of the route string. The parity test correctly stayed green — a neuter that changes nothing proves nothing, and the false negative was caught only by re-reading the file after the edit rather than trusting the green. `npx tsc --noEmit` exits 0. The 4 affected test files pass (236 tests). THE FULL SUITE IS UNCHANGED BY THIS FIX: 12 test files / 88 tests fail both BEFORE and AFTER the change — measured by stashing the diff and re-running the same 12 files (identical counts: 12 failed, 88 failed, 240 passed). Every one of them is pre-existing; none is caused by this card. STILL OPEN: the own-team COS (whose verdict is an ALLOW, so the refusal path never runs) is not exercised by the three rows above and has no dedicated test — that is the remaining gap in this card's verification.
