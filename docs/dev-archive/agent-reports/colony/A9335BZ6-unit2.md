# unit2 — dev-token route (TRDD-A9335BZ6)

## Files touched
- `app/api/auth/dev-token/route.ts` (NEW) — GET (status / `?challenge=1` webauthn options),
  POST (password + webauthn assertion, both required, mints once), PATCH (enable/disable),
  DELETE (revoke). Owner-gated via `enforceSystemOwner`; rate-limit + kill-switch mirrored
  from `sudo-password/route.ts`.
- `security-registry.json` — added `POST/PATCH/DELETE_/api/auth/dev-token` as `strict`
  (documentation classification; the route's own password+webauthn gate is the real
  factor, so no `requireSudoToken` call site was added — verified this does not violate
  `tests/security/sudo-template-coverage.test.ts`, which for a route with no
  `requireSudoToken` call only requires the route.ts file to exist, which it does).
- `tests/unit/dev-token-route.test.ts` (NEW) — 9 tests, owner gate / password / webauthn /
  no-passkey / challenge-GET / status-never-exposes-token / PATCH / DELETE.

## Verification
1. `tsc --noEmit`: exit 0.
2. `vitest run tests/unit/dev-token-route.test.ts`: 9/9 green.
3. Neuter: made the WebAuthn assertion check unconditionally pass. Re-run: **1 test
   reddened** (`refuses when the assertion verification fails`), the other 8 stayed
   green. Restored the file (byte-identical diff to backup), re-ran: 9/9 green again.

## Notes
- No `AI_MAESTRO_DEV_MODE` env var added (TRDD-CC9PY337 compliance) — untouched by this unit.
- Password-only fallback explicitly refused (400 `no_passkeys_registered`) when no passkey
  is registered, even with a correct password — verified by its own test.
