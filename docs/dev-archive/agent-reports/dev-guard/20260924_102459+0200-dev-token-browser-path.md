# Does the dev-mode token skip a passkey prompt for the dev-browser scenario runner?

Investigation for TRDD-7IJ08EUV / TRDD-A9335BZ6 (referenced OPEN item in 7IJ08EUV's
2026-09-24 approval log: "whether the browser login and sudo flows actually skip the
passkey with the dev token is being verified").

## 1. Browser login flow

**File: `app/api/auth/login/route.ts`** (118 lines). ✓ VERIFIED (full file read).

- Line 20-23: `LoginSchema = z.union([{password}, {devToken}])` — the route accepts
  either credential, mutually exclusive (`.strict()` on each variant).
- Line 69-72:
  ```
  const valid = isDevToken
    ? await verifyDevToken(devToken as string)
    : await (await import('@/lib/governance')).verifyPassword(password as string)
  ```
- **There is no WebAuthn/passkey call anywhere in this route**, on either branch. It
  imports only `verifyDevToken` (`@/lib/dev-mode-token`), `verifyPassword`
  (`@/lib/governance`), rate-limit and kill-switch helpers. Grepped the whole route:
  zero occurrences of `webauthn`/`passkey`.

**What the browser UI actually sends.** ✓ VERIFIED.
`components/LoginGate.tsx:169-174` renders `<PasswordDialog purpose="login" .../>` when
not authenticated. `components/governance/PasswordDialog.tsx:177-182` (`submitPassword`,
native login path, used when no `onSubmit` prop is given — `purpose="login"` never passes
one):
```js
const res = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ password }),
})
```
**The browser UI's login form only ever POSTs `{ password }`. It never sends `devToken`.**
Grepped the whole non-test, non-worktree tree for `devToken`: the only writer of a
`{devToken}` body anywhere in the codebase is the shell CLI (`scripts/aimaestro-governance.sh`,
§4 below) — no `.tsx`/client code constructs one.

**Where a passkey (WebAuthn) prompt DOES appear in the browser, and it is not login.**
✓ VERIFIED, 3 call sites of `startAuthentication`/`startRegistration` in the whole
non-test tree:
1. `components/settings/HostsSection.tsx:216-217` — registering a NEW passkey (`startRegistration`), unrelated to login.
2. `components/settings/SecuritySection.tsx:214-217` — **minting the dev-mode token itself** ("Generate" button in Settings → Security), requires the assertion.
3. `components/governance/PasswordDialog.tsx:276-279` — one of THREE optional "forgot password?" reset methods (`console` / `email` / `passkey`), reached only via the "Did you forget your password?" link, never on a normal login.

**Conclusion for §1:** normal browser login (`purpose="login"`) never triggers a passkey
prompt in the first place — it is password-only in the UI and the route enforces neither
password nor WebAuthn on the devToken branch. So there is no "skip the passkey" behaviour
to observe at `/api/auth/login`: nothing asks for a passkey there to begin with. Server-side,
`isDevToken` truthfully bypasses `verifyPassword` too (not just a hypothetical passkey check).

## 2. Sudo / re-auth flow

**File: `contexts/SudoContext.tsx`** (202 lines, full file read). ✓ VERIFIED.
Line 160-167 (`onSubmit` handed to `<PasswordDialog purpose="sudo">`):
```js
const res = await fetch('/api/auth/sudo-password', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(operation ? { password: pw, operation } : { password: pw }),
})
```
Only `password` (and the op-binding metadata) is ever sent. No `devToken` field, no
WebAuthn call, anywhere in this file.

**File: `app/api/auth/sudo-password/route.ts`** (205 lines, full file read). ✓ VERIFIED.
- Line 54-66: `SudoSchema = z.object({ password: z.string()..., operation: {...}.optional() }).strict()` — **the schema has no `devToken` field at all.** A body containing `devToken` instead of `password` fails validation (line 145-148, 400).
- Line 177: `issueSudoToken(password, subject, boundOperation)`.

**File: `lib/sudo-auth.ts:149-169`** (`issueSudoToken`). ✓ VERIFIED.
```js
const passwordHash = resolveSudoPasswordHash(subject)
const ok = await verifyPasswordAuto(passwordHash, password)
if (!ok) throw new Error('sudo_mode_bad_password')
```
Pure password-hash comparison. No `verifyDevToken` import, no WebAuthn import in this file.

**File: `lib/dev-mode-token.ts`** (docblock + full body read). ✓ VERIFIED — this module
exports `getDevTokenStatus`, `setDevModeEnabled`, `mintDevToken`, `verifyDevToken`,
`revokeDevToken`, `assertDevModeAbsentInProduction`. Nothing in it is imported by
`sudo-auth.ts` or `app/api/auth/sudo-password/route.ts` (checked by grep: `dev-mode-token`
appears only in `login/route.ts`, `dev-token/route.ts`, its own test files, and
`SecuritySection.tsx`).

**Conclusion for §2:** the sudo modal requires the real governance password (via
`PasswordDialog purpose="sudo"` → `/api/auth/sudo-password` → `issueSudoToken` →
`verifyPasswordAuto`). **There is no code path by which the dev-mode token satisfies a
sudo re-auth.** This matches the archived TRDD-A9335BZ6's own finding, box "the master
governance password can be removed from `.env.local`": *"RESOLVED AS NOT ACHIEVABLE …
`POST /api/auth/sudo-password` accepts `{ password: string }` only … sudo step-up is
password-only."*

## 3. Scenario helpers (`tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`)

Full 747-line file read (targeted sections for `aim_login`, `aim_sudo_modal`,
`aim__password_json`, and a grep for every `devToken`/`DEV_TOKEN`/`AI_MAESTRO_DEV_MODE`
occurrence — zero hits outside the ones cited below). ✓ VERIFIED.

- `aim__password_json()` (line 50-65): resolves **`AIM_GOVERNANCE_PASSWORD`** — env var
  first, else sourced from the gitignored `.env.local` — and JSON-encodes it. This is the
  REAL governance password, the env var NAME only (never the literal in the script), per
  Rule 12 of `SCENARIOS_TESTS_RULES.md`.
- `aim_login()` (line 69-115): navigates the persistent `dashboard` page to the dashboard
  URL and (if a login form is present) fills the password field with the value from
  `aim__password_json` and clicks Sign In. **No `devToken` field, no `AI_MAESTRO_DEV_MODE_TOKEN`
  reference anywhere in this function or file.**
- `aim_sudo_modal()` (line 171-…): same — resolves `aim__password_json`, fills the sudo
  modal's password input, clicks Confirm.

**Conclusion for §3:** the dev-browser scenario helpers **do not use the dev-mode token at
all.** They authenticate the actual browser session with the real `AIM_GOVERNANCE_PASSWORD`
env var, through the exact same UI path a human uses. The dev token literally never enters
this code path.

## 4. The shell CLI that reads `AI_MAESTRO_DEV_MODE_TOKEN`

**Constant:** `lib/dev-mode-token-constants.ts:27` — `export const DEV_TOKEN_ENV_NAME =
'AI_MAESTRO_DEV_MODE_TOKEN'`. ✓ VERIFIED. Deliberately kept import-free (its own docblock,
lines 1-21) so a client bundle (`SecuritySection.tsx`) can read the name without pulling
`fs`/`child_process` into webpack.

**Only non-test caller found repo-wide** (grep for `AI_MAESTRO_DEV_MODE_TOKEN` /
`DEV_TOKEN_ENV_NAME`, excluding `.next`/`node_modules`/worktrees):
`scripts/aimaestro-governance.sh`, function `cmd_login()` (lines ~413-499, targeted read).
✓ VERIFIED:
- Line 405-418 (TTY path, unattended-caller falls through here only when `[ -t 0 ]` is
  false, i.e. **no terminal attached** — a cron job, an agent's non-interactive shell,
  CI): resolves `AI_MAESTRO_DEV_MODE_TOKEN` from the env or by sourcing `.env.local`,
  refuses (exit 1) if still unset.
- Line 474: `login_body="$(printf '%s' "$AI_MAESTRO_DEV_MODE_TOKEN" | jq -Rnc '{devToken: input}')"` then `unset`s the var immediately.
- Line 480-489: `curl -s -i -X POST … "${base}/api/auth/login"` with that body, extracts
  the `Set-Cookie: aim_session=…` header from the raw HTTP response with `sed`, and (line
  ~495-500) writes it to `~/.aimaestro/cli-session` at mode `0600`.

This is a **pure `curl` HTTP client** — it never opens or drives a browser, never touches
`dev-browser`, and is a completely separate consumer of `/api/auth/login` from the browser
UI (§1) and the scenario helpers (§3). Its output (a cookie file) is consumed by other
`aimaestro-*.sh` / `amp-*.sh` scripts for their own `curl` calls, not by the dev-browser
scenario runner's browser session.

**Corroborating source: archived TRDD-A9335BZ6** (`design/archived/TRDD-20260821_174824…`),
the card that built this feature. Its own "Findings"/STATE block explicitly states (line
42-47, dated 2026-08-21, before the token existed): *"There is no passkey barrier to
authentication. `POST /api/auth/login` takes `{ password }` alone… `POST
/api/auth/webauthn/authenticate` is an alternative login… not a second factor. Sudo
step-up… is password-only too. Grepped `requirePasskey|passkeyRequired|webauthnRequired|
secondFactor|stepUp` across `lib app services components` → zero hits."* And later (line
119-140, its own acceptance box on removing the master password from `.env.local`):
*"NOT ACHIEVABLE TODAY… `POST /api/auth/sudo-password` takes `{ password: string }` and
nothing else… Sudo step-up is password-only, so any scenario driving a destructive UI flow
genuinely needs the master password."*

## 5. Verdict

**(a) Browser login (`/api/auth/login` via the dashboard UI, and via `dev-browser`
scenario runs): the owner's described end-to-end behaviour does NOT exist as described,
because there is no missing link to fill — the premise itself does not hold in this code.**
Two independent facts, both ✓ VERIFIED:
1. The browser's own login form never sends the dev token — it only ever POSTs
   `{ password }` (`PasswordDialog.tsx:[REDACTED]`), so there is nothing for the dev token to
   "skip" from the browser's side.
2. Neither branch of `/api/auth/login` (password OR devToken) ever calls a WebAuthn
   verification function. `verifyPassword` and `verifyDevToken` are both plain credential
   checks with no passkey step to skip. So even hypothetically, if the browser DID send a
   `devToken`, there would be no passkey check present to be bypassed at that route — the
   "skip" the owner describes is not implemented, because the thing it would skip isn't
   there.

The **actual** mechanism that keeps the dev-browser scenario runner logged in without a
human present is entirely different from what the owner described: `aim-helpers.sh`
drives the real password-based login form using the real `AIM_GOVERNANCE_PASSWORD`
secret from `.env.local` (§3). No dev token is involved in the browser path at all.

**(b) Sudo modal: same non-existence, more starkly** — `SudoSchema` (`sudo-password/
route.ts:54-66`) has no `devToken` field in its Zod schema at all; a request with
`devToken` instead of `password` is a 400 before any auth logic runs. `issueSudoToken`
(`lib/sudo-auth.ts:149-169`) only ever compares against the governance password hash.
There is no code path, present or historical, in which the dev-mode token satisfies a
sudo re-auth. `aim_sudo_modal` in the scenario helpers likewise only ever supplies the
real password.

**Which specific link is missing, precisely, for both (a) and (b):** the docblock at
`lib/dev-mode-token.ts:21-26` is correct and is the load-bearing fact — *"The token itself
IS read from the environment — by the SHELL CLI only, never by this server."* The dev
token is consumed exclusively by `scripts/aimaestro-governance.sh`'s non-TTY `cmd_login()`
(§4), which is a `curl`-based HTTP client entirely separate from any browser session. It
was built (TRDD-A9335BZ6) to unblock `aimaestro-*.sh`/`amp-*.sh` CLI scripts calling the
JSON API directly, **not** to authenticate a browser page, and not to satisfy sudo. The
card that built it measured and recorded, before shipping, that no passkey barrier existed
at either `/api/auth/login` or `/api/auth/sudo-password` for it to bypass, and separately
confirmed (its unticked-then-superseded acceptance box) that the master password could
NOT be removed from `.env.local` precisely because sudo step-up remains password-only.

**On the owner's underlying reasoning ("the dev token is proof the passkey was verified,
so the server should skip the passkey check when it finds the token").** This reasoning is
sound as a DESIGN PRINCIPLE for the *mint* step (minting genuinely does require password +
passkey — `app/api/auth/dev-token/route.ts:1-16` docblock, and `verifyPasskey`'s enforcement
is neuter-pinned per TRDD-A9335BZ6/TRDD-7IJ08EUV's own test evidence). But **no code
implements "skip the passkey check" at browser login or sudo, because neither of those two
routes ever HAD a passkey check to skip** — they are, and always were, password-only (or,
for login, password-or-devtoken). The owner's mental model of "browser asks for a passkey,
and cannot provide it" does not correspond to any code path this trace found in the login
or sudo routes; the only place a passkey prompt is unavoidable is the **mint** flow itself
(Settings → Security → Generate), which is deliberately gated to the owner/system-owner and
is not something the dev-browser scenario runner ever needs to pass through, because it
authenticates with the real password instead (§3).

**Residual, separately-flagged risk (✓ VERIFIED, TRDD-7IJ08EUV's own Findings, line 96):**
an agent with filesystem write access to `~/.aimaestro/governance.json` (same-UID threat
model, TRDD-CC9PY337) can self-mint a `devModeLogin` record directly in that file,
bypassing the password+passkey gate that only lives in the API route, not in storage. This
is orthogonal to the browser/sudo question above — it does not change the "sudo has no
devToken path" or "browser login form never sends devToken" facts.

## Files read (evidence trail)

- `app/api/auth/login/route.ts` (full, 118 lines)
- `components/LoginGate.tsx` (full, 176 lines)
- `components/governance/PasswordDialog.tsx` (full, 574 lines)
- `contexts/SudoContext.tsx` (full, 202 lines)
- `app/api/auth/sudo-password/route.ts` (full, 205 lines)
- `lib/sudo-auth.ts:149-169` (`issueSudoToken`)
- `lib/dev-mode-token.ts` (full, incl. docblock lines 1-31, `verifyDevToken` 126-144,
  `assertDevModeAbsentInProduction` ~159-190)
- `lib/dev-mode-token-constants.ts` (full, 27 lines)
- `app/api/auth/dev-token/route.ts` (docblock + import list)
- `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` (targeted: lines 1-115,
  155-235, plus a full-file grep for devToken/DEV_TOKEN/AI_MAESTRO_DEV_MODE — 0 hits
  outside doc comments)
- `scripts/aimaestro-governance.sh` (targeted: lines 400-500, plus a full-file grep for
  `AI_MAESTRO_DEV_MODE_TOKEN`/`DEV_TOKEN_ENV_NAME`)
- `design/archived/TRDD-20260821_174824+0200-A9335BZ6-unattended-dev-mode-login-token.md`
  (full, 344 lines)
- `design/tasks/TRDD-20260826_181832+0200-7IJ08EUV-dev-mode-token-bypasses-the-key-custody-root.md`
  (full, 99 lines)

No `.env`/`.env.local` file was read. No token, password, or other secret value was
printed in this investigation.
