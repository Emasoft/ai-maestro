---
trdd-id: FUAK2C18
title: DELETE agent session refuses with plain text in full mode but an error code in headless
column: todo
status: tasked
created: 2026-10-17T16:08:33+0200
updated: 2026-10-17T16:08:33+0200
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
