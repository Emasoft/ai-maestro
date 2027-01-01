# unit4 — Dev-mode login token settings UI (TRDD-A9335BZ6)

File touched: `components/settings/SecuritySection.tsx` only.

Added `DevModeTokenPanel` (new local component in the same file), wired in as a
`CollapsibleSection` right before the Save button. Pattern copied from
`RecoveryEmailSection.tsx` (sudoFetch + useSudo) and `PasswordDialog.tsx`
(dynamic `@simplewebauthn/browser` import + `startAuthentication`).

Behavior:
- `GET /api/auth/dev-token` on mount → status (enabled/issued/createdAt/lastUsedAt).
- Toggle → `sudoFetch PATCH /api/auth/dev-token { enabled }`.
- Generate: password input + `GET /api/auth/webauthn/authenticate` (existing
  unauthenticated options endpoint, same one used for passkey login) →
  `startAuthentication` → `sudoFetch POST /api/auth/dev-token { password, assertion }`.
  Assumes the POST response is `{ token: string }`; if the route contract differs,
  adjust the `data?.token` read in `generateToken()`.
- Token shown exactly once as `AI_MAESTRO_DEV_MODE_TOKEN=am-...` (built from
  `DEV_TOKEN_ENV_NAME`, imported from `lib/dev-mode-token.ts`) with a copy
  button and a "Done — I've saved it" button that clears `mintedToken` state.
  Never written to localStorage/sessionStorage, never logged (grepped, 0 hits).
- Revoke → `sudoFetch DELETE /api/auth/dev-token`.

Verification:
- `bash scripts/with-node.sh npx tsc --noEmit` → exit 0.
- `npx eslint` → could not run (pre-existing broken root `eslint.config.mjs`,
  resolves `@eslint/js` from `$HOME` instead of the project — unrelated to
  this change).
- No `process.env.AI_MAESTRO_DEV_MODE` reads added.
- No `git add -A` used; nothing committed.
