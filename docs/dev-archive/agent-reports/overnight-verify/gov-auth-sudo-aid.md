# Verification audit — gov-auth-sudo-aid (R26–R40)

Repo: `~/ai-maestro` · branch `governance-rules` · READ-ONLY audit
Scope: auth / sudo-mode / AID proof-of-possession, plus the 3 security proposals in `design/proposals/`.

## TL;DR

The **sudo subsystem is now hardened** — every item the sudo-token-binding proposal
(`TRDD-bb344037`) asked for (op-binding, subject-binding, auth-before-consume, TTL
clamp, per-subject quota) **IS implemented in current code and covered by tests**.
The proposal's own realignment note ("NOT implemented in `e238d4ec`") is **stale**:
the R32 refactor landed in commits `322b5aa7` / `1604e6df` / `37035ad9` **after**
`e238d4ec`. That proposal should be moved to `archived/` as completed.

The **AID proof-of-possession replay gap** (`TRDD-15ff13ae`) is **REAL and PRESENT**:
there is no challenge endpoint and no consumed-proof cache, so a captured Ed25519
proof can be replayed within the ±300 s window to mint fresh `aim_tk_*` tokens. It is
**bounded** (verify-against-registered-key + serverUrl pin + 30/min-per-identity +
200/min-global rate limits, all confirmed present), so it is replay-amplification on a
single host — **MEDIUM**, owner = ai-maestro.

The CLI-bypasses-API proposal (`TRDD-a6d93b9c`) is a script↔API surface issue; its
**server-side controls already exist** — the gap is that CLI scripts don't call them.
Owner is mostly plugin-fleet/scripts; not an ai-maestro auth-layer code gap.

---

## 1. AID proof-of-possession — replay within the 300 s window (GAP, MEDIUM)

**Verified present.** `lib/aid-token.ts:204-216`:

- Anti-replay is ONLY a `Math.abs(now - timestamp) > 300` drift check (line 205-209).
- The proof is verified (`verify(...)`, line 216) but **never recorded or consumed**.
- `app/api/v1/auth/token/route.ts:133` calls `verifyProofWithPublicKeyHex` and mints a
  token; it does **not** look up / consume / cache the proof.
- `grep -rliE 'consumed.?proof|seen.?proof|proof.?cache|challenge.?nonce'` over
  `lib/` + `app/api/` returns **nothing**. There is **no** `POST /api/v1/auth/challenge`
  endpoint (`ls app/api/v1/auth/` → ibct, revoke-key, rotate-key, rotate-keys, token).

**Exploitability (real but bounded):** a passively-captured proof POSTed again within
300 s mints another 1 h token for that agent. Bounded by:
- Ed25519 verify against the agent's **registered** key (`route.ts:118-133`) → no
  cross-agent forgery.
- `serverUrl = http://localhost:${PORT}`, x-forwarded-host refused (`route.ts:128-131`)
  → no off-domain replay.
- Rate limits: 30/min per identity (`route.ts:84`) + 200/min global (`route.ts:28`).

So: replay-amplification of one captured proof, single-host, ≤300 s — not escalation.
Crucially, **code-signing the CLI does not fix this** (the threat is wire-replay,
independent of which client sent it). Sub-note: the drift check is symmetric
(`Math.abs`), so a +300 s **future**-dated timestamp is also accepted; this does not
change the severity (still no nonce), it just confirms the window is the only guard.

**Fix sketch (matches proposal):** add `POST /api/v1/auth/challenge` issuing a
single-use, short-TTL server nonce; include the nonce in the signing input; consume it
on first successful exchange. Interim lower-risk fix: a `sha256(proofB64url)`
consumed-proof cache with TTL ≥ 300 s. Update `scripts/aid-maestro-token.sh` to fetch
the challenge first.

**Not a separate gap — token revocation works:** `revokeTokensForAgent`
(`lib/aid-token.ts:412`) is called by `services/element-management-service.ts` on
delete/title-change, and the in-memory token cache TTL was reduced to 5 s
(`aid-token.ts:75`), so a revoked agent's token blind-window is ≤5 s. COMPLIANT.

---

## 2. Sudo token hardening (TRDD-bb344037) — all 5 items IMPLEMENTED (COMPLIANT)

The proposal's realignment note says "NOT implemented in `e238d4ec`". That is **stale** —
the R32 sudo refactor landed afterward (`git log lib/sudo-guard.ts lib/sudo-auth.ts`:
`322b5aa7 feat(security): R32 — make the sudo guard agent-aware`, `1604e6df` R36/R37/R38,
`37035ad9` accept active-maestro subject). Every claimed gap is closed:

| ID | Proposal claim | Current code | Verdict |
|---|---|---|---|
| SUDO-01 (op-binding) | token minted for op X accepted on any strict route | `SudoRecord.operation` stored at mint (`sudo-auth.ts:58,165`); guard rejects `sudo_operation_mismatch` when op differs (`sudo-guard.ts:176-189`); test `sudo-guard.test.ts:122` | **compliant** |
| SUDO-02 (subject minted-but-unchecked) | token from A accepted from B | guard checks `validSubjects.has(result.subject)` → `sudo_subject_mismatch` (`sudo-guard.ts:148-171`); test `sudo-guard.test.ts:133` | **compliant** |
| SUDO-04 (consume-before-auth on 13 routes) | fake-cookie burns a token before auth | guard AUTHENTICATES FIRST (`sudo-guard.ts:77-80`) then consumes — structurally closes it for **every** route calling the guard, regardless of route ordering | **compliant** |
| SUDO-03 (TTL not re-clamped) | tampered `.enc` keeps token valid for hours | `clampConfig` clamps `sudoTokenTtlSeconds` to [10,600] and `sessionTtlDays` to [1,90] on load (`security-config.ts:185-189`) | **compliant** |
| SUDO-05 (no per-subject quota) | flood of un-consumed tokens accumulates | `MAX_OUTSTANDING_USER_SUDO_TOKENS = 2`, enforced via `countBySubject` before password verify (`sudo-password/route.ts:29,125`) | **compliant** |

The proposal's R32 governing-follow-up ("make `requireSudoToken` agent-aware") is also
DONE: the guard splits USER (sudo) vs AGENT (AID→title→portfolio) paths
(`sudo-guard.ts:83-86`, `requireAidTitle`), and the mint route hard-rejects any agent
caller with `sudo_user_only` (`sudo-password/route.ts:76-84`).

**Recommendation:** archive `TRDD-bb344037` as completed and correct its realignment
note.

---

## 3. Sudo guard ordering on strict routes (COMPLIANT)

Spot-checked representative strict routes — all call `requireSudoToken` as the first
real gate, and the guard auths-before-consume internally:

- `app/api/agents/[id]/route.ts:151` DELETE → `requireSudoToken(...,'DELETE','/api/agents/[id]')`
- `app/api/agents/[id]/route.ts:105` PATCH title → guard
- `app/api/governance/password/route.ts:28→38→50` enforceSystemOwner → authenticate → sudo
- `app/api/sessions/[id]/stop/route.ts:40` → guard
- 24 route files import `requireSudoToken` (`grep -rln requireSudoToken app/api/`).

`security-registry.json` lists 28 strict entries; the guard's `SYSTEM_OWNER_ONLY_STRICT`
set and `STRICT_AGENT_RULES` map cover the agent-callable ones, and unmapped strict
routes **fail closed** for agents (`sudo-guard.ts:403-416`). The
`validateGovernanceToken` lookup is O(1) by hash with timing-safe compare on the single
candidate (`aid-token.ts:[REDACTED]`) — no timing-leak, no linear scan.

---

## 4. CLI-bypasses-API (TRDD-a6d93b9c) — owner mostly plugin-fleet/scripts (PARTIAL)

The proposal documents that `agent-plugin.sh`, `agent-skill.sh`, and `amp-send.sh`
local-`.local` delivery write to the FS / call `claude` directly, never hitting
`app/api/**`, so governance gates (gate0Auth, R17 core-plugin, R20 marketplace, IRON
"never user-scope", comm-graph + closed-team) are never consulted. The proposal itself
notes the **server-side controls already EXIST and are solid** — the durable fix is to
route the scripts through the existing endpoints. From the ai-maestro auth-layer's
perspective the API gates are present and correct; the gap lives in the CLI scripts
(`scripts/agent-plugin.sh`, `scripts/agent-skill.sh`, `scripts/amp-send.sh`), which
this dimension does not own as a server code gap. Owner = plugin-fleet/scripts; HIGH if
an attacker has shell on the host, but that is the script-trust boundary, not an
auth-route flaw. `TRDD-c94c60e9` (code-signing readiness) is out of scope for this
auth/sudo/AID dimension.

---

## Confidence

All claims ✓ VERIFIED by reading the cited code (not bare grep): `lib/aid-token.ts`,
`lib/sudo-auth.ts`, `lib/sudo-guard.ts`, `lib/sudo-fetch.ts`, `lib/security-config.ts`,
`app/api/auth/sudo-password/route.ts`, `app/api/v1/auth/token/route.ts`, representative
strict routes, and the 4 sudo test files + git history.
