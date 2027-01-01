# unit3 — devToken login branch (TRDD-A9335BZ6)

Files touched:
- app/api/auth/login/route.ts — body accepts `{password}` XOR `{devToken}` (zod union), verifies via `verifyDevToken` on the devToken branch, skips `unlockSecurityConfig` (cited webauthn precedent), same rate-limit/kill-switch/session flow for both.
- tests/unit/auth-login-dev-token.test.ts (new) — 5 tests: valid token mints session, wrong token 401 "Invalid token", both-fields 400, neither-field 400, password branch unchanged.

Verification:
1. tsc --noEmit: exit 0.
2. vitest run tests/unit/auth-login-dev-token.test.ts: 5/5 green.
3. Neuter (devToken branch forced `true`): reds exactly 1 ("a wrong dev token 401s"), other 4 stay green. Restored → 5/5 green again.
4. tests/unit/password-dialog.test.tsx (only pre-existing test referencing api/auth/login): 7/7 green, unaffected.

Not touched: dev-mode-token.ts, dev-token/route.ts, security-registry.json. No commit made.
