# R32 Sudo-Subsystem Refactor — File-Level Implementation Plan

**Date:** 2026-06-18  **Branch:** governance-rules  **Mode:** READ-ONLY analysis (no source edited)
**Design source:** `design/proposals/TRDD-20260616_233854+0200-bb344037-sudo-token-binding.md` (§"Realignment 2026-06-18")
**Governing rules:** R28 (AID→title→portfolio-token), R32 (agents NEVER sudo; sudo is USER/UI-only), R38.

---

## 1. The governing decision (what R32 mandates)

Today `requireSudoToken(request, method, path)` is applied uniformly to all 22 strict routes regardless of WHO calls. R32 says:

- **Agent caller** (authenticated via AID `aim_tk_*` / session-secret `mst_*` / AMP key) → **MUST NOT face a sudo gate**. The gate for agents is the R28 three-check (AID identity → title privilege → portfolio token). No `X-Sudo-Token`.
- **USER/UI caller** (valid `aim_session` cookie, no agentId) → sudo as today (re-enter governance password, one-shot 60s token).

**The discriminator already exists and is exact** (`lib/agent-auth.ts:48-176` + `buildAuthContext` at :275-284):
`authenticateFromRequest(request)` → `AgentAuthResult`. `buildAuthContext().isSystemOwner === !agentId`.
- `error` set → reject (401/403). 
- no error, `agentId` present → AGENT.
- no error, no `agentId` (valid session cookie) → SYSTEM-OWNER/USER.

There is no ambiguous case: an agent can only authenticate via a Bearer token path (Cases 3a/3b/3c), all of which set `agentId`; the cookie path (Case 1) returns `{}` (system-owner). So "agent vs USER" is a reliable, already-computed boolean.

---

## 2. Core change: make `requireSudoToken` agent-aware (`lib/sudo-guard.ts`)

**Current** (`lib/sudo-guard.ts:28-78`): sync, signature `requireSudoToken(request, method, pathTemplate)`. It checks `requiresSudo()`, reads `x-sudo-token`, calls `validateAndConsumeSudoToken(token)`, returns 403/null. It does NOT authenticate and does NOT read `subject`.

**New behavior (the load-bearing change):**

```
requireSudoToken(request, method, pathTemplate):
  if (!requiresSudo(method, pathTemplate)) return null          // unchanged

  const authResult = authenticateFromRequest(request)            // NEW — auth FIRST
  if (authResult.error) return 401/403 from authResult           // NEW — reject pre-consume (fixes SUDO-04 token-burn)
  const ctx = buildAuthContext(authResult)

  if (!ctx.isSystemOwner) {
    // R32: AGENT path — NO sudo. Fall through to the R28 title check.
    return requireAidTitle(ctx, method, pathTemplate)            // NEW helper, see §3
  }

  // SYSTEM-OWNER / USER path — sudo as today, now also bound to op + subject
  const token = request.headers.get('x-sudo-token')
  const result = validateAndConsumeSudoToken(token)
  if (!result.ok) return <existing 403 sudo_required body>
  // SUDO-02 binding: USER tokens are minted with subject 'system-owner'
  if (result.subject !== 'system-owner') return 403 sudo_subject_mismatch
  // SUDO-01 binding: token must be for THIS op (added in §5)
  if (result.operation && (result.operation.method !== method || result.operation.path !== pathTemplate))
    return 403 sudo_operation_mismatch
  return null
```

**Signature must become `Promise<NextResponse|null>`** because `requireAidTitle` may need a registry/team lookup that is already-sync (`authorize()` is sync) — keep it sync if possible. `authenticateFromRequest` is sync; `authorize()` (`lib/authorization.ts:55`) is sync. So `requireSudoToken` **can stay synchronous** as long as we use the sync `authenticateFromRequest` (not the async IBCT variant). This avoids touching every `await`-less call site. KEEP IT SYNC. (If IBCT-token agents must be supported on strict routes, see §7 Risk R-7.)

**Concrete edits to `lib/sudo-guard.ts`:**
- Add imports: `authenticateFromRequest`, `buildAuthContext` from `./agent-auth`; the new title-check helper (§3).
- Insert the auth-first block at the top of the post-`requiresSudo` body (after :38).
- Branch on `ctx.isSystemOwner`.
- Add the `subject !== 'system-owner'` guard on the USER path (depends on §5 mint change).
- New 403 bodies: `sudo_subject_mismatch`, `sudo_operation_mismatch`, plus an agent-denied body `aid_title_forbidden` for the agent branch.
- Update the file header doc (`:1-22`) to state the agent-vs-USER split.

---

## 3. Where the R28 title check lives (new `requireAidTitle`)

**Two viable homes; recommend a thin function in `lib/sudo-guard.ts` that delegates to `lib/authorization.ts`** rather than duplicating RBAC.

`lib/authorization.ts::authorize(auth, action, targetAgentId)` (`:55-180`) is the existing single-source RBAC: system-owner→all, MANAGER→all, COS→own-team, others→self/deny, with special rules for `change-title`/`delete-agent`/`manage-team`/`register-agent`. It already returns `{allowed, reason}`.

**Plan:** map each strict (method, pathTemplate) → an `AuthAction` (or a new coarse "strict-op" action). Add a route→action table in `lib/sudo-guard.ts` (or co-locate beside `security-registry.json` parsing):

| pathTemplate | method | AuthAction (existing) |
|---|---|---|
| `/api/agents/[id]` | DELETE | `delete-agent` (target = `[id]`) |
| `/api/agents/[id]/title` | PATCH | `change-title` (target = `[id]`) |
| `/api/agents/[id]/transfer` | POST | `change-title`/`modify-agent` (target = `[id]`) |
| `/api/agents/[id]/session` | DELETE | `delete-session` (target = `[id]`) |
| `/api/teams/[id]` | DELETE/PUT | `manage-team` |
| `/api/agents/cemetery` | POST/DELETE | `delete-agent` (no specific target → MANAGER-only) |
| `/api/agents/import` | POST | `register-agent` (→ already system-owner-only; agents DENIED) |
| `/api/agents/role-plugins`, `/install` | POST/DELETE | `manage-skills` (target = body.agentId) |
| `/api/sessions/[id]/{stop,restart,kill}` | POST | `restart-session`/`delete-session` (target = session→agent) |
| `/api/sessions/[id]` | DELETE | `delete-session` |
| `/api/settings/security`, `/marketplaces`, `/auto-update*`, `/governance/password` | * | **system-owner-only** — agents always DENIED (these routes already use `enforceSystemOwner`) |
| `/api/v1/agents/me` | DELETE | self-delete by AMP agent — see §6 |

`requireAidTitle(ctx, method, path)`:
1. Resolve `targetAgentId` from the path's `[id]` (parse from `request.nextUrl` — the guard already has `request`) or from the body for role-plugins. **GOTCHA:** the guard cannot read the JSON body without consuming it; for body-target routes (role-plugins, session→agent), pass `targetAgentId` explicitly OR let the route's own `authorize()` call remain the authority and have the guard only enforce "title >= MEMBER and route not system-owner-only". RECOMMENDED: the guard does the **coarse** check (is this route reachable by an agent at all? is the title sufficient for the op class?), and the route's existing pipeline `authorize()`/Gate-0 keeps doing the **fine** per-target check. This avoids double-parsing the body and keeps one source of truth for target-scoped RBAC.
2. Build an `AgentAuthResult` from `ctx` (it has `agentId`, `governanceTitle`, `teamId`) and call `authorize(...)`.
3. `allowed===false` → return 403 with `authorize().reason`.

**Important:** the strict routes that are `enforceSystemOwner`-gated today (`governance/password`, `settings/security`, `settings/marketplaces`, `settings/auto-update*`) ALREADY reject every agent at the route level. For those, `requireAidTitle` must ALSO deny all agents (return 403) so the guard agrees with the route. The cleanest rule: a small set `SYSTEM_OWNER_ONLY_STRICT` listing those path templates → agent branch returns 403 immediately.

---

## 4. Data-model change: `SudoRecord` gains `operation` (SUDO-01) — `lib/sudo-auth.ts`

Add to `SudoRecord` (`:34-40`):
```
operation?: { method: string; path: string }   // the (method, pathTemplate) the token was minted for
```
- `issueSudoToken(password, subject, operation?)` (`:72-90`) — accept and store `operation`.
- `validateAndConsumeSudoToken` (`:102-124`) — already returns `subject`; extend the `ok` result to `{ ok: true; subject; operation? }` (type at `:92-94`).
- TTL clamp (SUDO-03): the TTL is sourced from `loadSecurityConfig().sessionAuth.sudoTokenTtlSeconds` (`:29-31`). Clamp belongs in `lib/security-config.ts::clampConfig` (see §8), not here — keep `getSudoTokenTtlMs()` as-is.

`subject` is **already** stored and returned but read by zero consumers (SUDO-02). The §2 USER-path guard now reads it.

---

## 5. Mint-route change: USER-only, op-bound, per-subject quota — `app/api/auth/sudo-password/route.ts`

Current (`:48-69`): authenticates, computes `subject = isSystemOwner ? 'system-owner' : agentId`, issues a token to ANY authenticated caller — **including agents** (R32 violation: an agent can mint a sudo token today).

**Changes:**
1. **R32 hard gate — USER only.** After `buildAuthContext` (:52), if `!ctx.isSystemOwner` → `403 sudo_user_only` ("sudo password may be requested only of the USER via the UI"). Drop the `(ctx.agentId ?? 'unknown')` branch — `subject` is always `'system-owner'`. (Equivalently, swap `authenticateFromRequest` for `enforceSystemOwner` from `lib/route-auth.ts:161` and keep the password verify.)
2. **Op binding (SUDO-01).** Accept `operation?: { method, path }` in the request body (extend `SudoSchema` at :24-26). Pass to `issueSudoToken(password, 'system-owner', operation)`. The client (`lib/sudo-fetch.ts`) supplies it from the request being retried.
3. **Per-subject quota (SUDO-05).** Before issuing, if `activeSudoTokenCount()` for `'system-owner'` ≥ 2 → reject or evict oldest. (`activeSudoTokenCount()` at `sudo-auth.ts:127` counts all; add a `countBySubject(subject)` helper.) Since subject is now always `system-owner`, this is effectively a global cap of 2 outstanding USER tokens — acceptable for a single-user UI.
4. Keep the existing rate-limit (`:39-46`) and kill-switch (`:31-37`).

---

## 6. The 22 strict routes — auth-before-sudo reorder + agent self-routes

### 6a. The reorder (fixes SUDO-04, becomes automatic)
Because §2 moves `authenticateFromRequest` INTO `requireSudoToken` (auth-first inside the guard), the consume-before-auth DoS is fixed **centrally** — every route that calls `requireSudoToken` now authenticates before consuming. The 13 "sudo-first" routes no longer need a manual reorder. BUT the routes still call `authenticateFromRequest` a SECOND time after the guard (for their own logic). That double-auth is cheap (sync, in-memory) and harmless; optionally each route can reuse the result, but that is an optimization, not required for correctness. **Decision: do NOT refactor all 22 routes' bodies — let the guard own auth-first.** Minimizes blast radius.

### 6b. Routes needing per-file attention (NOT just the guard):

- **`app/api/v1/agents/me/route.ts:77-113` (DELETE) — DIRECT R32 VIOLATION.** This is an **agent-facing** route (AMP auth via `authenticateRequest`, `:87`) yet is sudo-gated (`:82`). Under R32 an agent self-deleting must NOT face sudo. **Fix:** remove the `requireSudoToken` call; the route already runs `DeleteAgent` with `authContext:{agentId, isSystemOwner:false}` whose Gate-0 is the R28 authority check. Also remove `DELETE_/api/v1/agents/me` from `security-registry.json` (§9) OR keep it strict but rely on the guard's agent-branch (which would call `delete-agent` authorize → "no agent can delete itself" → this would BREAK legitimate self-delete). **Therefore: drop it from the strict registry AND remove the guard call** — self-delete authority is DeleteAgent's own pipeline. FLAG: confirm AMP `authenticateRequest` agents are exactly the R32 "agent" class (they are — `agent-auth.ts:153-171` Case 3c).

- **`app/api/teams/[id]/route.ts` (PUT :122-125, DELETE :194)** — the PUT comment (`:115-121`) already anticipates this refactor. After the guard is agent-aware, a MANAGER agent doing a membership PUT will pass via the title check (manage-team → MANAGER allowed) with NO sudo, while a USER doing it still needs sudo. **No body change needed** beyond confirming the (method, path) mapping in §3 routes `PUT /api/teams/[id]` → `manage-team`. Remove the now-stale "separate sudo-subsystem refactor tracked as follow-up" note (this IS that refactor).

- **`app/api/agents/[id]/route.ts` (PATCH title :105, DELETE :151)** — PATCH-title is conditional on body fields; the guard handles the agent/USER split. Confirm `change-title`/`delete-agent` mappings. The route's own `authorize()`/pipeline Gate-0 remains the fine target check.

- **`app/api/agents/import/route.ts:24`** and the `enforceSystemOwner` routes — agents are denied by §3's `SYSTEM_OWNER_ONLY_STRICT` set, matching the route-level `enforceSystemOwner`. No body change.

### 6c. Full strict-route inventory (18 files / 22 entries) and post-refactor caller class

| File:line (guard call) | (method, path) | USER path | Agent path (R28) |
|---|---|---|---|
| `agents/[id]/route.ts:151` | DELETE `/api/agents/[id]` | sudo | `delete-agent` (MANAGER) |
| `agents/[id]/route.ts:105` | PATCH `/api/agents/[id]/title` | sudo | `change-title` (MANAGER/COS, never self) |
| `agents/[id]/session/route.ts:160` | DELETE `/api/agents/[id]/session` | sudo | `delete-session` |
| `agents/[id]/transfer/route.ts:26` | POST `/api/agents/[id]/transfer` | sudo | `change-title`/`modify-agent` (MANAGER) |
| `agents/cemetery/route.ts:145` | POST `/api/agents/cemetery` | sudo | `delete-agent` (MANAGER) |
| `agents/cemetery/route.ts:266` | DELETE `/api/agents/cemetery` | sudo | `delete-agent` (MANAGER) |
| `agents/import/route.ts:24` | POST `/api/agents/import` | sudo | DENY (system-owner-only) |
| `agents/role-plugins/route.ts:104` | DELETE `/api/agents/role-plugins` | sudo | `manage-skills` |
| `agents/role-plugins/install/route.ts:22` | POST `/api/agents/role-plugins/install` | sudo | `manage-skills` |
| `agents/role-plugins/install/route.ts:91` | DELETE `…/install` | sudo | `manage-skills` |
| `governance/password/route.ts:29` | POST `/api/governance/password` | sudo | DENY (system-owner-only) |
| `sessions/[id]/kill/route.ts:19` | POST `/api/sessions/[id]/kill` | sudo | `delete-session` |
| `sessions/[id]/restart/route.ts:68` | POST `/api/sessions/[id]/restart` | sudo | `restart-session` |
| `sessions/[id]/route.ts:33` | DELETE `/api/sessions/[id]` | sudo | `delete-session` |
| `sessions/[id]/stop/route.ts:40` | POST `/api/sessions/[id]/stop` | sudo | `restart-session`/`delete-session` |
| `settings/auto-update/route.ts:60` | PATCH `/api/settings/auto-update` | sudo | DENY (system-owner-only) |
| `settings/auto-update/run/route.ts:27` | POST `…/run` | sudo | DENY (system-owner-only) |
| `settings/marketplaces/route.ts:661` | DELETE `/api/settings/marketplaces` | sudo | DENY (system-owner-only) |
| `settings/security/route.ts:75` | PATCH `/api/settings/security` | sudo | DENY (system-owner-only) |
| `teams/[id]/route.ts:123` | PUT `/api/teams/[id]` | sudo | `manage-team` (MANAGER) |
| `teams/[id]/route.ts:194` | DELETE `/api/teams/[id]` | sudo | `manage-team` (MANAGER) |
| `v1/agents/me/route.ts:82` | DELETE `/api/v1/agents/me` | n/a (agent-only route) | self-delete via DeleteAgent Gate-0 → **DROP guard + registry entry** |

---

## 7. Client side — `lib/sudo-fetch.ts`, `contexts/SudoContext.tsx`, ~15 components

`mintSudoToken(password)` (`sudo-fetch.ts:96`) and `sudoFetch`/`sudoFetchWithToken` are USER-UI helpers only — they already POST to `/api/auth/sudo-password` from the browser (cookie auth = system-owner). They stay, but:
- **Op binding:** `sudoFetch` (`:36-73`) must forward the `(method, path)` of the request being retried into `mintSudoToken`. It already has `input`+`init`; add a `pathTemplate` argument (or derive a template from `input` — but `[id]` substitution makes literal paths; safer to pass the template explicitly from each caller, OR have the server accept the LITERAL path and compare against the matched template via `matchedEntryKey`). **RECOMMENDED:** server binds to the matched registry template (`matchedEntryKey` already maps a literal path→template), so the client sends the literal path and the server normalizes. Then `mintSudoToken(password, {method, path: literalPath})` and the guard compares `result.operation` against `matchedEntryKey(method, literalPath)`.
- `mintSudoToken` signature gains an optional `operation` param; the ~15 component callers (`AgentProfilePanel`, `settings/*`, `DeleteAgentDialog`, `sidebar/TeamListView`, `governance/TitleAssignmentDialog.impl`, etc. — see grep list) keep working because the param is optional (back-compat). Op binding can roll out incrementally: a token with no `operation` is treated as "any op" until all callers pass it, THEN flip the server to require it. **Two-phase: ship unbound-tolerant first, enforce later.**
- `contexts/SudoContext.tsx` `requestSudoToken` resolver — same optional-op extension.

**No agent ever calls these** (agents have no browser/UI per R39) — so the client layer is purely the USER path, consistent with R32.

---

## 8. TTL clamp (SUDO-03) — `lib/security-config.ts`

In `clampConfig` add `clamp(sessionAuth, 'sudoTokenTtlSeconds', 10, 600)` and `clamp(... 'sessionTtlDays', ...)`. Defends a tampered `.enc` config from setting an absurd TTL. Independent of R32 but bundled per the TRDD. Low risk.

---

## 9. `security-registry.json` changes

- **Remove `DELETE_/api/v1/agents/me`** (`:48`) — it is agent-only; sudo there violates R32 (§6b).
- Everything else stays strict (USER/UI callers still gated; agent callers handled by the guard's R28 branch).
- Optionally add a comment block documenting the dual-path semantics (USER→sudo, agent→R28) so the file is self-explanatory.
- **No build-pipeline impact** — the loader (`lib/security-registry.ts`) parses at runtime (`:62`, `loadRegistry`); `__resetForTest()` exists for tests.

---

## 10. Portfolio-token enclave relationship (future, R28.2 check #3)

R28's third check — "presence in the agent's **portfolio** (server-stored secure enclave) of the required approval/mandate token" — is NOT YET BUILT (grep: no portfolio/enclave module). The current `authorize()` covers checks #1 (identity) and #2 (title). **Plan:** `requireAidTitle` (§3) implements checks #1+#2 now; design it with a **third hook** `requirePortfolioToken(ctx, operation)` that returns `{allowed}` and currently no-ops to `allowed:true`. When the enclave ships (separate TRDD), wire it in one place. Operations that "require approval" (e.g. `manage-team`, cross-team `transfer`) are the future consumers. This keeps the sudo refactor and the enclave decoupled but pre-wired. FLAG: do not block this refactor on the enclave; the title check is the immediate R32 deliverable.

---

## 11. Test strategy (currently ZERO unit tests for sudo — grep-verified)

There is **no** `tests/**/sudo*.test.ts`; only scenario *reports* reference sudo. Add `tests/lib/sudo-guard.test.ts` + `tests/lib/sudo-auth.test.ts` (runner: `vitest run`, `yarn test`).

**Unit (`tests/lib/`):**
1. `sudo-auth`: op+subject stored at issue, returned at consume; one-shot; expiry; `countBySubject` quota ≤2.
2. `sudo-guard` — USER path: valid op-bound token → null; wrong op → `sudo_operation_mismatch`; wrong subject → `sudo_subject_mismatch`; missing/expired/replayed → existing 403; **fake cookie (auth fails) → 401 with NO token consumed** (mock `validateAndConsumeSudoToken` to assert not-called) — the SUDO-04 regression.
3. `sudo-guard` — AGENT path: MANAGER AID on `DELETE /api/agents/[id]` → null (no sudo, no token); MEMBER AID → 403 `aid_title_forbidden`; agent on `governance/password` → 403 (system-owner-only set); agent on `/api/v1/agents/me` self-delete → handled by DeleteAgent (route test).
4. mint route: agent caller → 403 `sudo_user_only`; system-owner → token; quota cap.
5. `security-config.clampConfig`: tampered `sudoTokenTtlSeconds=99999` → clamped 600.

**Route/integration (`tests/api/`):** for 2-3 representative routes (`agents/[id]` DELETE, `teams/[id]` PUT, `settings/security` PATCH) assert: (a) USER+valid sudo → 200; (b) USER no sudo → 403; (c) MANAGER agent → 200 no sudo; (d) MEMBER agent → 403.

**Scenarios (UI, USER path — must NOT break):**
- **SCEN-007** (`manager-gate-mixed-clients`), **SCEN-010** (`r12-partial-team-detection`), **SCEN-020** (`core-plugins-unchangeable`) all exercise team/title/plugin strict ops via the UI. They run as the **USER** (Rule 0), so the USER→sudo path MUST behave identically (the sudo modal still appears, one token per op). The §7 op-binding two-phase rollout (unbound-tolerant first) guarantees these keep passing during transition. Re-run after the change; the only new behavior the USER sees is potentially a `sudo_operation_mismatch` if a token is reused across two different ops within 60s — design the client to mint per-op so this never surfaces.
- SCEN-016 (sudo smoke) report is the existing contract; verify the 60s/one-shot/modal copy still hold.

---

## 12. Migration / back-compat concerns

1. **`requireSudoToken` stays synchronous** (uses sync `authenticateFromRequest`) → the 22 call sites compile unchanged. If forced async, all 22 `const x = requireSudoToken(...)` become `await` — large mechanical diff; AVOID.
2. **Op binding is two-phase** (§7): server tolerates `operation===undefined` (legacy unbound tokens) first; flip to required after all minting call sites pass it. Prevents a flag-day break of in-flight tokens.
3. **`v1/agents/me`**: dropping the guard + registry entry changes that route from "USER-sudo-or-agent-sudo" to "agent-self-delete via Gate-0". Confirm no UI calls `DELETE /api/v1/agents/me` (it's AMP/agent-facing). Grep shows client sudo callers are all `/api/agents/[id]`, `/api/teams/[id]`, settings — none hit `/v1/agents/me`.
4. **Agents minting sudo today**: any agent code path that called `/api/auth/sudo-password` will now get 403 `sudo_user_only`. Per R32 that is CORRECT, but search CLI scripts (`scripts/aimaestro-*.sh`, `amp-*.sh`) for `sudo-password`/`AIMAESTRO_SUDO_TOKEN` before merge — the TRDD notes scripts only PASS THROUGH `AIMAESTRO_SUDO_TOKEN`, never mint, so this should be a no-op for agents, but verify.
5. **`isSystemOwner` semantics**: `buildSystemAuthContext` (internal cron/startup, `agent-auth.ts:304`) sets `isSystemOwner:true` — but those never flow through `requireSudoToken` (they call services directly, not HTTP routes). No interaction.

---

## 13. What must NOT break (FLAG)

- **USER UI flows on all 22 strict routes** — the sudo modal must still gate the human (R32.2). The agent-aware branch must NEVER let a cookie-less, agentId-less, error-free request slip the sudo gate. (Only a *valid session cookie* yields `isSystemOwner` + no error; a fake cookie sets `error` → rejected by the new auth-first block.)
- **`enforceSystemOwner` routes** (`governance/password`, `settings/security`, `settings/marketplaces`, `settings/auto-update*`, `agents/import`) — agents must remain fully denied. The guard's `SYSTEM_OWNER_ONLY_STRICT` set must mirror exactly the routes using `enforceSystemOwner`, or an agent could reach a route the guard's title check would (wrongly) allow.
- **SCEN-007/010/020 + SCEN-016** — USER-driven, must stay green.
- **The R28 fine-grained target checks** — keep the routes' existing `authorize()`/pipeline Gate-0 as the authority on target-scoped RBAC. The guard's title check is COARSE (op-class + system-owner-only). Do not move per-target logic into the guard (would double-parse bodies, two sources of truth).
- **`change-title`/`delete-agent` self-action bans** (`authorization.ts:89-90,119-120`) — an agent on its own id must still be denied (covered by `authorize()`).
- **The one-shot + 60s TTL + argon2 mint + 256-bit entropy** invariants of the USER sudo token — unchanged; only add op+subject binding + quota + clamp.

---

## 14. Dependencies & sequencing

1. `lib/security-config.ts` clamp (independent, no deps). 
2. `lib/sudo-auth.ts` — add `operation` to `SudoRecord` + result type + `countBySubject`. 
3. `lib/sudo-guard.ts` — agent-aware split + new helper `requireAidTitle` (delegates to `lib/authorization.ts::authorize`). Depends on 2.
4. `app/api/auth/sudo-password/route.ts` — USER-only gate + op param + quota. Depends on 2.
5. `lib/sudo-fetch.ts` + `contexts/SudoContext.tsx` — forward op (optional). Depends on 4 accepting op.
6. `app/api/v1/agents/me/route.ts` + `security-registry.json` — drop sudo on the agent self-delete route.
7. `app/api/teams/[id]/route.ts` — remove the stale "follow-up" comment (cosmetic).
8. Tests (§11). 
9. Re-run SCEN-007/010/020/016.

Files touched: **3 core lib (sudo-guard, sudo-auth, security-config) + 1 mint route + 2 client (sudo-fetch, SudoContext) + 1 registry json + 1-2 route bodies (v1/agents/me, teams comment) + new tests.** The 20 other strict route bodies are UNCHANGED (the guard owns the new logic).

---

## 15. Risks

- **R-1 (HIGH):** `requireAidTitle` body-target routes (role-plugins, sessions→agent). Resolving target inside the guard risks consuming the JSON body. MITIGATION: guard does coarse check; route's `authorize()` keeps fine check. Confirm each such route still calls `authorize()` post-guard.
- **R-2 (MED):** the `SYSTEM_OWNER_ONLY_STRICT` set drifting from the actual `enforceSystemOwner` route set → an agent reaching a system-owner route. MITIGATION: a test asserting the set matches every route file that imports `enforceSystemOwner` AND is in the strict registry.
- **R-3 (MED):** op-binding flag-day if enforced before all minting callers pass op. MITIGATION: two-phase (§7/§12.2).
- **R-4 (LOW):** double `authenticateFromRequest` per strict request (guard + route body). Cheap, sync, in-memory. Acceptable.
- **R-5 (MED):** IBCT-token agents (`authenticateFromRequestAsync`, `agent-auth.ts:201`) are NOT recognized by the sync `authenticateFromRequest` the guard uses — an IBCT agent would be seen as... actually it has a Bearer `eyJ` token, so sync `authenticateAgent` Case 3 would try `aim_tk_`/`mst_`/AMP and FAIL → `error` set → 401. So an IBCT agent hitting a strict route via the guard gets 401, not silently treated as USER. SAFE (fails closed), but if IBCT agents must use strict routes, the guard needs the async variant (making it async — see R-6). FLAG for product decision.
- **R-6 (LOW):** if async is required for IBCT, all 22 call sites need `await`. Defer unless IBCT-on-strict-routes is a real requirement.
- **R-7 (LOW):** `v1/agents/me` dropping strict — ensure no future USER UI path expects sudo there. It is AMP/agent-only today.

## Approval log
(plan only — no code changed)
