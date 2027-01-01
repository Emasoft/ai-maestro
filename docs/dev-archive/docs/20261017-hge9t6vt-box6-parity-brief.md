# TRDD-HGE9T6VT box 6 — parity test brief (2026-10-17)

Owning card: design/tasks/TRDD-20260714_155255+0200-HGE9T6VT-authentication-is-substituting-for-authorization.md (STATE head, NEXT ACTION; box 6).

Goal: one test file tests/unit/headless-fullmode-strict-parity.test.ts asserting that, for every strict route headless serves (the 27 in reports/trdd-hge9t6vt/20261017_114714+0200-measure-headless-strict.md), the same caller reaches the same decision (status class and error code) in both modes.

Required shape:
1. Drive FULL mode by calling the Next route handler module (app/api/.../route.ts METHOD export) with mocked identity/token seams, following the existing harnesses tests/unit/cemetery-route-owner-check*.test.ts and tests/unit/headless-delegated-strict-routes.test.ts. Drive HEADLESS with createHeadlessRouter().handle(). Name the harness you reuse in the file header; do not invent a weaker one.
2. Callers per route: system owner WITH a valid sudo token, owner WITHOUT, and agent titles MANAGER, CHIEF-OF-STAFF (own team and other team where target-dependent), AUTONOMOUS, MEMBER. Compare decisions at the authorization layer (403/401 vs passed-the-gate), not handler success, so missing fixtures do not masquerade as divergence.
3. KNOWN DIVERGENCES are EXPECTED-DIVERGENCE assertions, never skips: each row asserts the current difference explicitly and cites its tracker, so closing the gap turns the row red and forces its removal:
   - PATCH /api/agents/[id] plain-field bodies (name, governanceTitle, avatar, githubRepo): e.g. MANAGER self-rename allowed headless, refused full mode -> increment B.
   - Owner WITHOUT sudo on the IN-TABLE paths of the 18 non-delegated rows only (DELETE /api/agents/[id] soft, PATCH /api/agents/[id] non-exec): allowed headless, refused full mode -> TRDD-OCVO05B4. Delegated routes and delegated halves must be asserted SAME (sudo required in both).
   Keep the exception list as a single exported/const table in the test, pinned by count.
4. W5: assert the non-owner response BODY on owner-only routes (error + message) is identical in both modes.
5. A positive control proving the harness discriminates: one row where the two modes are known to agree on a refusal and one where they agree on an allow.
Neuters: for each expected-divergence row, show it reddens when the divergence is removed (e.g. force the headless decision to match full mode in a scratch copy); remove one SAME row's gate in headless and show the parity assertion reddens.
