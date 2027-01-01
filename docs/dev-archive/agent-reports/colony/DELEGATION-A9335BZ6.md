# Delegation plan — TRDD-A9335BZ6 (unattended dev-mode login)

Units: 5

**Gate: OPEN — 5 independent units, ≥3 threshold met; ~12 files.**

> Written BEFORE any artifact work, per the colony rule. The prior batch's ledger is
> `DELEGATION.md` in this folder and is NOT overwritten (it is gitignored evidence — RULE 0).

## The contract every worker compiles against

`lib/dev-mode-token.ts` is written by the COORDINATOR (unit 1) FIRST, so units 2-5 code
against a file that already exists on disk. Exported surface, frozen:

```ts
export const DEV_TOKEN_PREFIX = 'am-'
export const DEV_TOKEN_ENV_NAME = 'AI_MAESTRO_DEV_MODE_TOKEN'
export interface DevTokenStatus { enabled: boolean; issued: boolean; createdAt: string | null; lastUsedAt: string | null }
export function getDevTokenStatus(): DevTokenStatus
export async function setDevModeEnabled(enabled: boolean): Promise<void>
export async function mintDevToken(): Promise<string>      // returns the ONLY plaintext copy
export async function verifyDevToken(token: string): Promise<boolean>  // false unless enabled+issued+match
export async function revokeDevToken(): Promise<void>
```

## Units

| # | Unit | Files (mine, exclusive) | Worker | Acceptance | Status |
|---|------|-------------------------|--------|------------|--------|
| 1 | Core: mint/verify/revoke + the dashboard-owned enable flag, stored in `governance.json` | `lib/dev-mode-token.ts` (new), `types/governance.ts` | COORDINATOR | ~~`tsc --noEmit` clean~~ — INSUFFICIENT, see Evidence: raised to a neuter of the enable flag + `tests/unit/dev-mode-token.test.ts` 9/9 | verified |
| 2 | `POST/GET/DELETE /api/auth/dev-token` — mint behind password **+ passkey**, status, revoke | `app/api/auth/dev-token/route.ts` (new), `security-registry.json`, `tests/unit/dev-token-route.test.ts` (new) | worker-2 | new test green under `bash scripts/with-node.sh`; a neuter that drops the passkey check reds it | verified |
| 3 | Login accepts `{ devToken }` in place of `{ password }` | `app/api/auth/login/route.ts`, `tests/unit/auth-login-dev-token.test.ts` (new) | worker-3 | new test green; neuter (accept any token) reds it | verified |
| 4 | Settings UI panel: status, generate (password+passkey), show-once + copy, regenerate, revoke, enable toggle | `components/settings/SecuritySection.tsx` | worker-4 | `tsc --noEmit` clean; panel renders the exact `.env.local` line | verified |
| 5 | CLI unattended login via `AI_MAESTRO_DEV_MODE_TOKEN` from env or `.env.local` | `scripts/aimaestro-governance.sh`, `tests/unit/aimaestro-governance-dev-login.test.ts` (new) | worker-5 | `bash -n` clean; fail-closed with no token; test drives the script in a subprocess with a fake `$HOME` | verified |

## Rules of this ledger

- One row per unit. No two rows share a file. Unit 1 lands FIRST (it is the contract).
- Acceptance is a command or a neuter, never "works".
- `pending` → `done` (worker reported) → `verified` (I ran the check myself).
- No "done" for the task until every row is `verified`.

## Constraint imposed on every worker (project IRON rule)

`.claude/rules/prevent-subagents-to-write-outside.md` — `isolation: worktree` is filesystem
isolation only, NOT process sandboxing, and a plugin/user-scope agent's frontmatter `hooks:`
is ignored, so **Option B applies**: the write-scope constraint is stated explicitly in every
brief, with a `[DEFERRED]` escape hatch instead of any outside write.

Also imposed on every worker:
- Run every test through `bash scripts/with-node.sh` (this shell is Node v26.5.0 against an
  `engines` cap of `<26`; `npx vitest` alone is NOT protected and manufactures failures).
- **The governance password and the dev token must never be echoed, never appear in argv,
  never be written to a report.** Read `.env.local` only by sourcing it; never `cat` it.
- Do NOT add any `process.env.AI_MAESTRO_DEV_MODE` read. The enable flag is dashboard-owned
  (see the TRDD's §Security ruling). A bare security-weakening env read would trip the
  regression fence in `tests/unit/test-only-env.test.ts` and violates TRDD-CC9PY337.

## Evidence

Every command below was run by ME in the coordinator thread after the worker reported, and its
output read. Nothing here is copied from a worker report.

### Unit 1 — `lib/dev-mode-token.ts` (COORDINATOR) — VERIFIED, **after it failed its own neuter**

`tsc --noEmit` → exit 0, exports match the frozen contract. That is ALL I gave myself as
acceptance, and it was not enough:

```
NEUTER: s/if (!rec || rec.enabled !== true) return false/if (!rec) return false/
        → 0 red / 14 green   ← the enable flag was pinned by NOTHING
```

The flag is the entire security justification for refusing to build an `AI_MAESTRO_DEV_MODE`
env var, so unpinned it made that refusal decorative. **The root cause is structural and mine:
I self-assigned unit 1 and wrote its acceptance as `tsc` alone, so the crypto core was the one
unit of five with no suite — the four I DELEGATED all got one, because I wrote their briefs
properly.** A brief that omits a check produces a report that cannot mention it. Closed by
`tests/unit/dev-mode-token.test.ts` (9 tests, commit `0f794535`):

```
SAME NEUTER, after → 1 red / 23 green
    RED: refuses a correct token while disabled, and honours it again when re-enabled
```

### Unit 5 — CLI unattended login — VERIFIED, and I fixed two defects in its test

```
$ bash -n scripts/aimaestro-governance.sh                                    → clean
$ (no TTY, no token, empty CLAUDE_PROJECT_DIR) … login </dev/null            → exit 1
    "Error: login has no terminal and no dev-mode token. / Generate one in Settings ->
     Security -> Dev Mode Token, then set AI_MAESTRO_DEV_MODE_TOKEN=am-... in .env.local"
$ vitest run tests/unit/aimaestro-governance-dev-login.test.ts × 3           → 3/3 green
```

The test is well built — a curl shim on PATH that RECORDS argv before delegating to the real
binary, plus a delta-0 count of the developer's real `~/.aimaestro` to prove containment. Two
defects I found and fixed rather than accepted:

1. **The argv assertion was vacuous.** `expect(argv).not.toContain(TOKEN)` over a log that
   defaults to `''` when the file is absent — so it passes just as happily when the shim never
   ran at all, i.e. it would certify argv-cleanliness *by having observed no argv*. Added the
   positive control `expect(argv).toContain('/api/auth/login')` first.
2. **It was FLAKY at vitest's 5s default** — one timeout, one pass, in two consecutive isolated
   runs. It spawns bash → curl shim → real curl → a loopback stub. Raised to 30s with the
   measurement written beside it. A flaky SECURITY test is worse than none: it gets re-run until
   green and then believed.

Also: **my brief for this unit omitted `tsc --noEmit`**, so the worker (correctly, per its
brief) reported "syntax clean, 2/2 green" while the test file carried 2 TS errors that broke the
whole-tree gate. Same lesson as unit 1, from the other side — I fixed them myself. A worker's
report covers the checks you specified and nothing else.

### Neuters — all four OBSERVED by me via `scripts/dev/neuter`, restores blob-verified

```
lib/dev-mode-token.ts        enable flag ignored   → 0 red / 14   ← the gap
lib/dev-mode-token.ts        enable flag ignored   → 1 red / 23   ← after the fix
app/api/auth/login/route.ts  accept ANY devToken   → 1 red / 5    "a wrong dev token 401s"
app/api/auth/dev-token/…     passkey check no-op   → 1 red / 9    "refuses when the assertion
                                                                   verification fails"
```
The workers' claimed red counts (1 each) are now CONFIRMED first-hand rather than taken.

### Unit 3 — login accepts `{ devToken }` — VERIFIED

```
$ bash scripts/with-node.sh npx vitest run tests/unit/auth-login-dev-token.test.ts
  ✓ tests/unit/auth-login-dev-token.test.ts (5 tests) 331ms   →  5 passed, exit 0
```
I read `git diff -- app/api/auth/login/route.ts` rather than the worker's claim. It is what the
brief specified: `z.union` of two `.strict()` objects (so BOTH fields is a 400 by construction,
not by a hand-written check), `verifyDevToken` on the token branch, distinct 401 text, and
`unlockSecurityConfig` skipped on the token branch only.

**I checked the CITED PRECEDENT rather than trusting the comment** — the worker's comment claims
the webauthn branch skips the unlock "for the same reason". `app/api/auth/webauthn/authenticate/
route.ts:125-127` reads: *"passkey auth does not provide the plaintext governance password, so we
skip unlockSecurityConfig here — the config uses its default-key fallback"*. The paraphrase is
faithful, including the default-key clause. A comment is the one artifact no neuter reds, so it
gets read, not assumed.

**Neuter NOT re-run by me:** `scripts/dev/neuter` refuses a dirty file, the file is dirty
(uncommitted), and `.git/index.lock` is present — so `git checkout --` could not restore it
either. Deferred to after the commit rather than run without a restore path. The worker reports
1 red; that number is UNVERIFIED and is recorded as such.

### Unit 2 — `POST/GET/PATCH/DELETE /api/auth/dev-token` — VERIFIED, and the ONE gate that matters traced end to end

```
$ bash scripts/with-node.sh npx vitest run tests/unit/dev-token-route.test.ts → 9 passed, exit 0
```
The security property of this whole card is *the mint requires BOTH factors*. Read, in order, in
`app/api/auth/dev-token/route.ts`: `verifyPassword` (:133, 403 on fail) → `hasRegisteredCredentials`
(:142, **refuses outright — no password-only fallback**) → `verifyWebAuthnAuthentication` (:150) →
`mintDevToken` (:173). No path reaches the mint with one factor.

**I chased the return-value trap rather than assuming it.** The route `await`s
`verifyWebAuthnAuthentication` inside a `try` and inspects nothing — which would be the classic
"result not checked" bug IF the function signalled failure by RETURNING. It does not:
`lib/webauthn-server.ts` **throws** on all three failure modes, including `if
(!verification.verified) throw` (:452-453), and returns `verification.authenticationInfo` only on
success. The route's `catch` returns on every branch — no swallow, no fall-through to the mint.
A `return {verified:false}` shape here would have minted a token on a forged assertion, silently.

### Unit 4 — Settings → Security panel — VERIFIED

```
$ grep -cE 'localStorage|sessionStorage|console\.(log|info|warn|error)\(.*token' …/SecuritySection.tsx → 0
$ grep -n 'DEV_TOKEN_ENV_NAME' …/SecuritySection.tsx
   11:import { DEV_TOKEN_ENV_NAME } from '@/lib/dev-mode-token'
  281:              {DEV_TOKEN_ENV_NAME}={mintedToken}          ← the literal .env.local line
  284:              onClick={() => copyLine(`${DEV_TOKEN_ENV_NAME}=${mintedToken}`)}
  277: "This token will never be shown again. Save it now."
  291: onClick={() => setMintedToken(null)}   294: "Done — I've saved it"
  329: {status?.issued ? 'Regenerate' : 'Generate token'}      342: "Revoke token"
  625: <DevModeTokenPanel />                                   ← actually rendered
$ bash scripts/with-node.sh npx tsc --noEmit → exit 0
```
The env-var NAME comes from the lib export, not a hardcoded string, so the UI and the CLI cannot
drift. The token is held in component state only — never persisted, never logged.
