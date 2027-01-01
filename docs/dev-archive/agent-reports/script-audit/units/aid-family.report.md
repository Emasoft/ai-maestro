# AID Script Family — Identity / Token Security Audit

**Unit:** `scripts/aid-*.sh` (identity CLI) + shared `scripts/aid-helper.sh`
**Members:** `aid-init.sh`, `aid-auth.sh`, `aid-maestro-token.sh`, `aid-token.sh`, `aid-register.sh`, `aid-status.sh`, `aid-helper.sh`
**Audited fork:** `~/ai-maestro` (branch `governance-rules`)
**Date:** 2026-06-16 · all citations are `file:line` read from actual source.

## Premise

The CLI scripts run on the agent's own machine on a **user-writable PATH** and
carry the agent's `AID_AUTH`. They are UNTRUSTED. The SERVER
(`app/api/v1/auth/token/route.ts` + `lib/aid-token.ts` + `lib/agent-auth.ts` +
`lib/amp-auth.ts` + `lib/amp-keys.ts`) is the only real boundary. A finding is
REAL only where I can point at a concrete server-side gap OR a script-side
secret-handling weakness that the server cannot compensate for; where the server
re-derives/re-verifies regardless of the script, the issue is MOOT.

## What the AID family does (verified)

- **`aid-init.sh`** generates a local Ed25519 keypair into
  `~/.agent-messaging/agents/<uuid>/keys/` (`aid-init.sh:173-179`,
  `aid-helper.sh:316-337`), writes `config.json` + `IDENTITY.md`, and maintains a
  name→UUID `.index.json`. Private key chmod 600 (`aid-helper.sh:326`); public
  644 (`:329`). Pure local FS — no server boundary involved.
- **`aid-maestro-token.sh`** exchanges an Ed25519 proof-of-possession for a
  short-lived AI Maestro governance token `aim_tk_*` at
  `POST /api/v1/auth/token` (`aid-maestro-token.sh:[REDACTED]`), then **caches the
  returned bearer token to `${AMP_DIR}/tokens/<key>.json`** (`:150-163`).
- **`aid-auth.sh`** is the credential picker every other script uses: returns
  `$AID_AUTH` env var first, else a fresh `aim_tk_*` via `aid-maestro-token.sh`,
  else the **legacy `amp_*` API key** read from `${AMP_DIR}/api-key`
  (`aid-auth.sh:18-46`).
- **`aid-token.sh`** / **`aid-register.sh`** target the **external 23blocks auth
  server** (`{AUTH_URL}/oauth/token`, `{AUTH_URL}/agent_registrations` —
  `aid-token.sh:307`, `aid-register.sh:153`), NOT AI Maestro. Out of the
  AI-Maestro boundary; only local secret-handling is in scope for them.
- **`aid-status.sh`** is local-FS read-only display.
- **`aid-helper.sh`** is the shared library: OpenSSL detection, dir resolution,
  Ed25519 sign/keygen.

## Server boundary — verified SOUND (these make several "obvious" attacks MOOT)

- **Proof-of-possession is cryptographically sound + replay-bound.** Server loads
  the agent's **registered** public key by `loadKeyPair(agent.id)`
  (`route.ts:118`) and verifies the Ed25519 proof with
  `verifyProofWithPublicKeyHex(body.proof, keyPair.publicHex, serverUrl)`
  (`route.ts:133`). `serverUrl` is hardcoded `http://localhost:${PORT}` and
  `x-forwarded-host` is deliberately NOT trusted (`route.ts:127-131`); the proof
  carries a timestamp checked against a 300s window
  (`aid-token.ts:57,194-199`). Signing input
  `aid-token-exchange\n{ts}\n{server_url}` matches the script's heredoc exactly
  (`aid-maestro-token.sh:[REDACTED]` ↔ `aid-token.ts:202`).
- **The identity document the script SIGNS-AND-SENDS (`public_key`, `alias`,
  `fingerprint`) is NOT trusted for key material.** The server verifies against
  the **stored** key, not the document's `public_key` field — so a forged
  identity document cannot substitute an attacker key. MOOT.
- **Title is registry-derived, never script-supplied.** Issued token's title =
  `agent.governanceTitle || 'autonomous'` from the registry (`route.ts:143`);
  team derived by looping `loadTeams()` server-side (`route.ts:146-157`). The
  script cannot claim a higher title.
- **`aim_tk_*` token is opaque, hashed at rest, expiry-checked, revocable.**
  1h lifetime (`aid-token.ts:56`), stored as SHA256 hash in
  `active-tokens.json` (mode 0600, `aid-token.ts:148,265`), validated O(1) +
  `timingSafeEqual` + expiry (`aid-token.ts:[REDACTED]`), revoked on delete /
  title-change with a 5s cache blind window (`aid-token.ts:65,349`).
- **`AID_AUTH` (the `mst_*` session secret path) is server-resolved by stored
  hash.** `findAgentBySessionSecret` matches `validateSessionSecret(secret,
  storedHash)` over the registry (`agent-auth.ts:329-352`); `X-Agent-Id`
  mismatch → 403 (`agent-auth.ts:137-142`). Identity is never the script's claim.

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| AID-FAM-01 | Long-lived `amp_*` API key (never expires) is the AID family's auth fallback and lives unprotected on disk | MEDIUM | `scripts/aid-auth.sh:42-46`; `lib/amp-auth.ts:185,324,335` | `aid-auth.sh` 3rd-priority returns `cat "${AMP_DIR}/api-key"` as the bearer credential for every API call. Server `createApiKey`/`rotateApiKey` set `expires_at: null` (`amp-auth.ts:185,324,335`) — the AMP key **never expires**; only explicit `revokeApiKey` (`:344`) kills it. A stolen `api-key` file is valid indefinitely. Mitigated server-side only insofar as an `amp_*` key authenticates as the agent with **NO governance title** (`authenticateRequest` → `{agentId}` only, `agent-auth.ts:154-171`), so it cannot drive title-gated/sudo ops — but it CAN drive every agent-authenticated non-title-gated route (messaging, reads, session sends per the comm graph) forever. | partial | L2 | Give AMP keys a finite `expires_at` and force rotation; or stop having `aid-auth.sh` emit the long-lived AMP key as a generic API credential (prefer the short-lived `aim_tk_*`). The server cannot fix a never-expiring credential it was asked to mint. |
| AID-FAM-02 | `aim_tk_*` governance bearer token cached to disk for ~1h with no caller-binding | LOW | `scripts/aid-maestro-token.sh:119-163,177,296`; `lib/aid-token.ts:56,307-343` | `save_cache` persists the full `access_token` to `${AMP_DIR}/tokens/<key>.json` and `--quiet` re-emits it from cache for up to the server's 3600s lifetime (minus a 60s buffer). The token is a **bearer** credential: the server applies proof-of-possession ONLY at issuance, never at USE (`validateGovernanceToken` checks only hash+expiry, `aid-token.ts:[REDACTED]`) — so any same-uid process or a privilege escalation that reads the 600-perm cache file replays it against governance routes for the remaining lifetime. | partial | both | Acceptable for a bearer model IF the file perm + 1h cap hold; to fully close, bind the token to the caller (DPoP-style per-request proof) or shorten the cached lifetime. L1 code-signing/scan-before-execute reduces the "malicious local script reads the cache" vector; L2 caller-binding closes the replay window. |
| AID-FAM-03 | `aid-auth.sh` AMP-key fallback does not verify the key's perms before emitting; the AMP-key file write path is outside the AID family | LOW | `scripts/aid-auth.sh:42-46` | `aid-auth.sh` blindly `cat`s `${AMP_DIR}/api-key` with no perm check. The AID family never CREATES this file (it's written by the AMP `register`/init flow, not by any `aid-*` script — grep over `scripts/aid-*.sh` shows only the read at `aid-auth.sh:44`), so if that producer wrote it world-readable, the AID family silently propagates the exposure. Bounded by AID-FAM-01 (the key itself is the real problem). | partial | L2 | The AMP-key producer must chmod 600 the `api-key` file; `aid-auth.sh` could refuse to emit it if perms are loose (defence-in-depth). |
| AID-FAM-04 | Identity/keys/tokens directories created without explicit restrictive mode (umask-dependent) | LOW | `scripts/aid-init.sh:173-175`; `scripts/aid-maestro-token.sh:120`; `scripts/aid-helper.sh:320` | `mkdir -p "${AGENT_DIR}/keys" / api_registrations / tokens` and the token cache `mkdir -p "$MAESTRO_CACHE_DIR"` pass no `-m 0700`; `generate_keypair` does `mkdir -p "$keys_dir"` likewise. Dir perms therefore follow the process umask (default 022 → 0755, verified `umask`=022 on this host). The secret-bearing FILES are protected (private.pem 600 `aid-helper.sh:326`; cache file 600 `aid-maestro-token.sh:162`; reg file 600 `aid-register.sh:243`), so contents are not leaked by a 0755 dir — but the dir-listing of agent names/UUIDs is world-readable, and the posture relies on every file write remembering 600. Contrast the SERVER side which DOES `mkdir … {mode: 0o700}` (`amp-keys.ts:89,93`; `aid-token.ts:85`). | no (script-side; server dirs are 0700) | L1 | Add `chmod 700` (or `mkdir -m 700`) to the keys/tokens/api_registrations dirs in `aid-init.sh`, `aid-helper.sh::generate_keypair`, and `aid-maestro-token.sh`, matching the server's 0700 convention. Closed by L1 scan-before-execute only insofar as it stops a tampered script; the real fix is the explicit mode. |
| AID-FAM-05 | `aid-token.sh` / `aid-register.sh` target the EXTERNAL 23blocks auth server — outside the AI-Maestro boundary | INFO | `scripts/aid-token.sh:307`; `scripts/aid-register.sh:153,189` | `aid-token.sh` POSTs to `{AUTH_URL}/oauth/token` and `aid-register.sh` to `{AUTH_URL}/agent_registrations` with an admin JWT (`Bearer ${AUTH_TOKEN}`) + optional `X-Api-Key`. Neither touches AI Maestro; the RS256 JWT they obtain is for 23blocks/JWT-validating APIs. The admin JWT passed via `--token` is a powerful credential handled only on argv/in-memory (not persisted by these scripts), but its security is the external server's concern. The local registration record is written 600 (`aid-register.sh:243`). | n/a (external) | — | No AI-Maestro action. Note for completeness that the AI-Maestro server NEVER consumes a 23blocks RS256 JWT in any auth path read this pass — the AI-Maestro `aim_tk_*` path is `aid-maestro-token.sh`, a separate script. |

## Non-findings (verified MOOT — do not raise)

- **"Script forges identity / claims a higher title in the identity document."**
  MOOT — server verifies against the registered key and reads title from the
  registry (`route.ts:118,133,143`); the document's `public_key`/`alias` are not
  authority.
- **"Proof replay against an attacker domain."** MOOT — `serverUrl` hardcoded,
  `x-forwarded-host` not trusted, 300s window (`route.ts:127-131`,
  `aid-token.ts:[REDACTED]`).
- **"`aim_tk_*` token tampering / forgery."** MOOT — opaque random token, hash
  lookup + `timingSafeEqual` + expiry server-side (`aid-token.ts:260,307-343`);
  cannot be forged without the stored hash.
- **"`AID_AUTH` lets the script assert any agentId."** MOOT — `mst_*` resolved by
  stored-hash match, `X-Agent-Id` mismatch → 403 (`agent-auth.ts:128-150`).

## Bottom line

The cryptographic core of the AID family (proof-of-possession → `aim_tk_*`) is
**server-enforced and sound**; the script cannot escalate identity or title. The
real residual risk is in **credential lifetime and local-disk handling**, which
the server cannot compensate for: a **never-expiring `amp_*` key** that
`aid-auth.sh` will hand out (AID-FAM-01, MEDIUM), a **replayable 1h bearer
`aim_tk_*` cached to disk** with no caller-binding (AID-FAM-02, LOW), and
**umask-dependent dir perms** on the local identity/token store (AID-FAM-04,
LOW). The two highest-value fixes are giving AMP keys a finite lifetime and
hardening the local dir modes to match the server's 0700 convention.
