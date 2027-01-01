# Implementation Plan — User-Authority Model (R36 / R37 / R38 / R39)

**Branch:** governance-rules @ 291758a4
**Scope:** Introduce the MAESTRO / MAESTRO-DELEGATE / normal-USER distinction; enforce "MANAGER obeys only the active MAESTRO"; split the comm-graph `human` node so a non-MAESTRO user may message ONLY own ASSISTANT + own-team COS + MANAGER (no user↔user, no inbound from users); implement single-active-MAESTRO + delegate handoff (incl. whose sudo password applies).
**Status:** READ-ONLY analysis. No source edited.

---

## 0. The central finding — this is GREENFIELD, not a refinement

The codebase models **exactly one anonymous local user.** There is **no user identity, no user AID, no user title, and no ASSISTANT machinery anywhere.** Verified:

- `lib/governance.ts` + `types/governance.ts:25` — `GovernanceConfig` is `{ version, passwordHash, passwordSetAt, managerId, userName?, userAvatar? }`. ONE `userName`, ONE password, ONE `managerId`. No `users[]`, no per-user AID, no `maestroId`/`maestroDelegateId`.
- `types/agent.ts:486` — `AgentRole = 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous' | 'maintainer'`. **No `assistant`.** (Note R39.2 calls it `ai-maestro-assistant-role-agent` — a ROLE-PLUGIN — but the governance TITLE the ASSISTANT bears must still be representable; this plan adds the `assistant` title.)
- Grep for `MAESTRO`/`maestroId`/`isMaestro`/`MAESTRO-DELEGATE`/`'assistant'` title across `lib/ types/ services/ app/api/`: **zero** matches (all `assistant` hits are Claude transcript message-roles in cerebellum/sessions code — unrelated).
- `lib/agent-auth.ts:249` — `AuthContext = { agentId?, isSystemOwner, governanceTitle?, teamId?, ibctScope?, ibctMaxDepth?, reason? }`. `isSystemOwner: boolean` is `!result.agentId` — i.e. **any** web-UI session is "the system owner" with full power. No user subject.
- `lib/session-auth.ts:152` — `validateSession(token): boolean`. The cookie carries **no identity** — just "valid web session yes/no".
- `app/api/auth/login/route.ts:70` — login = `verifyPassword(password)` against the single `governance.passwordHash` → anonymous session cookie. `app/api/auth/setup-verify/route.ts` sets `userName`+`passwordHash` once.
- `lib/sudo-auth.ts:72` — `issueSudoToken(password, subject)` verifies against the single `governance.passwordHash`; `subject` is `'system-owner'` or an agentId.

**Consequence:** R36–R40 cannot be "enforced in the comm-graph as a follow-up" (as the v4.0.2 changelog note hopes). They require a **new user registry, a user-AID subject, a user-title model, a per-user sudo password, and a re-plumb of `AuthContext` + every `enforceSystemOwner` route + both comm-graph callers.** This plan sequences that as 7 phases (P0 data model → P6 tests). Each phase is independently shippable behind a feature flag.

---

## 1. Current enforcement points (the "before" map)

| Concern | File:line | Today's behavior | Required change |
|---|---|---|---|
| User identity | `lib/session-auth.ts:152` `validateSession→boolean` | anonymous session | session must resolve to a **user AID** |
| Auth context | `lib/agent-auth.ts:249,275` `AuthContext`, `buildAuthContext` | `isSystemOwner=!agentId` | add `userId?`, `userTitle?` (`maestro`\|`maestro-delegate`\|`user`), keep `isSystemOwner` as derived `userTitle==='maestro'\|'maestro-delegate'` |
| Admin routes | 22× `enforceSystemOwner` (`lib/route-auth.ts:161`) | any session passes | must require **active MAESTRO** (R37/R38.1) |
| MANAGER obeys | nowhere — no gate exists | n/a | MANAGER-directed mutations must verify caller is **active MAESTRO** (R37.1) |
| Comm-graph data | `lib/communication-graph.ts:57-94` | single `human` node, full-Y out, reply-only in | split `human` into sub-modes; non-MAESTRO restricted |
| Comm-graph fn | `lib/communication-graph.ts:236` `validateMessageRoute` | `isUserMessage`→`{allowed:true}` short-circuit (`:258`) | branch on the user's title + relationship to recipient |
| Send (UI) | `services/send-message-service.ts:199` | `senderTitle==='user'` ⇒ **graph check SKIPPED entirely** | must NOT skip; pass user identity + run restricted check |
| Send (AMP) | `services/amp-service.ts:1212` | `isUserSender` is "always false today" | becomes live; pass user identity |
| Sudo | `lib/sudo-auth.ts:72` | single password, subject string | password keyed to the **acting user's** AID (R37.4) |
| Manager set | `lib/governance.ts:176` `setManager` | sets `managerId` | unchanged, but MANAGER's "obeys" gate reads active-MAESTRO |

---

## 2. New data model (Phase P0)

### 2.1 `types/user.ts` (NEW)

```ts
export type UserTitle = 'maestro' | 'maestro-delegate' | 'user'   // 'user' = normal/non-maestro

export interface UserRecord {
  id: string                 // user UUID (stable, repo-independent)
  aid: string                // the user's AID (R36.1) — public-key hex or DID
  name: string               // display name (migrated from governance.userName for the first user)
  avatar?: string
  title: UserTitle           // R36.2/R37 — exactly ONE 'maestro' OR 'maestro-delegate' active at a time
  native: boolean            // R36.1/R40 — false = foreign (other-host) user
  homeHostId?: string        // for foreign users
  passwordHash: string | null   // R37.4 — each user's OWN sudo password (Argon2id)
  passwordSetAt: string | null
  assistantAgentId: string | null  // R39.1/R39.6 — the user's bound ASSISTANT (null only for maestro, who has MANAGER)
  approvedByMaestroAt?: string      // R35/R40 — foreign-user approval timestamp
  createdAt: string
  deletedAt?: string         // R39.6 cemetery soft-delete model
}

export interface UsersFile { version: 1; users: UserRecord[] }
```

### 2.2 `lib/user-registry.ts` (NEW) — mirror `lib/team-registry.ts` patterns exactly

- File: `~/.aimaestro/users.json`, atomic temp+rename, `withLock('users', …)`, append to a **SignedLedger** (R34 — a user AID with no ledger emission is untrusted).
- Functions: `loadUsers()`, `getUser(id)`, `getUserByAid(aid)`, `getUserByName(name)`, `saveUser(rec)`, `softDeleteUser(id)` (cascades ASSISTANT soft-delete per R39.6), `getActiveMaestroUserId()`, `getMaestroDelegateUserId()`.
- **Single-active-MAESTRO invariant (R37.2):** `getActiveMaestroUserId()` returns the delegate's id when a delegate is set (delegate SUSPENDS the maestro), else the maestro's id. Encapsulate so callers never compute it.

### 2.3 `GovernanceConfig` migration (`types/governance.ts:25`, `lib/governance.ts:49`)

- Add `maestroUserId: string | null` and `maestroDelegateUserId: string | null` to `GovernanceConfig` (single source of truth for "who is MAESTRO", complementing the per-user `title`). Keep them in sync with `UserRecord.title` via the registry write path (registry is authoritative for the title flag; governance.json holds the two ids for O(1) lookup + ledger).
- **Back-compat migration in `loadGovernance()`** (alongside the existing `userName` auto-gen at `:71`): if `users.json` is absent, create the first `UserRecord` from `{userName, userAvatar, passwordHash}` and set its `title='maestro'`, `assistantAgentId=null` (maestro uses MANAGER). Gate the one-shot save behind a `_userMigrationDone` flag (mirror `_governanceMigrationDone` at `:33`). This is the **only** writeback; idempotent.

### 2.4 `AgentRole` extension (`types/agent.ts:486`)

- Add `'assistant'` to the `AgentRole` union → it flows into `GovernanceTitle` (`types/governance.ts:21`) and `GraphNode` (`lib/communication-graph.ts:30`). Derived task: every exhaustive `switch (role)` / `Record<AgentRole, …>` must get an `assistant` arm — see §7 grep checklist (this is the highest-fan-out edit).

---

## 3. Comm-graph rework (Phase P3) — `lib/communication-graph.ts`

### 3.1 The node-split problem

Today `human` is ONE node with full-Y outbound (`:69`) and the `isUserMessage` short-circuit (`:258`). R38.2 makes the user's permitted set **relational** (own ASSISTANT, own-team COS, MANAGER), not title-based — so a static adjacency row can't express it alone. The recipient identity matters, not just its title.

**Design:** keep the graph PURE (no registry imports) but extend `validateMessageRoute` options to carry the *resolved relationship*, computed by the callers (who already have registry access):

```ts
options: {
  isSubagent?: boolean
  // REPLACE the boolean isUserMessage with a richer user context:
  userSender?: {
    userTitle: UserTitle            // 'maestro' | 'maestro-delegate' | 'user'
    isActiveMaestro: boolean        // maestro OR delegate-currently-acting (R37.2)
    recipientIsOwnAssistant: boolean   // recipient is THIS user's bound ASSISTANT (R38.2/R39.5)
    recipientIsOwnTeamCos: boolean     // recipient is COS of a team this user follows (R38.2/R38.3)
    recipientIsManager: boolean        // recipient is the singleton MANAGER (R38.2)
    recipientIsUser?: boolean          // recipient is ANOTHER human user (R38.2 forbids)
  }
  recipientIsHuman?: boolean
  recipientUserTitle?: UserTitle       // when recipient is a user node (for inbound rules)
  inReplyToMessageId?: string
}
```

### 3.2 New `validateMessageRoute` branches (replacing `:254-260` and `:268-334`)

1. **`userSender.recipientIsUser === true`** → `{ allowed:false, reason:'user-to-user messaging is forbidden (R38.2)' }` for normal users. MAESTRO/delegate retain user↔user (the current full-Y is correct for them only). **Symmetric inbound** (R38.2 "do not receive from other users"): when sender is a user and recipient is a normal user, deny regardless of the sender's title EXCEPT MAESTRO→user (a maestro may still address a user).
2. **`userSender.isActiveMaestro === true`** → keep the existing `{ allowed:true }` full-access (R37/R38.1 — maestro is the admin). Foreign-maestro never exists (R36.2 one per host).
3. **`userSender.userTitle === 'user'` (normal)** → allow **only** if `recipientIsOwnAssistant || recipientIsOwnTeamCos || recipientIsManager`; else deny with suggestion "normal users may only message their own ASSISTANT, their own-team COS, or the MANAGER (R38.2)".
4. **ASSISTANT outbound** (sender title `assistant`): allow **only** to its own user + the active MAESTRO (R39.5). Add `'assistant'` to `ALLOW_EDGES`/`REPLY_ONLY_EDGES` with an essentially empty agent-facing row; the user/maestro targets are resolved via the `userSender`-style relationship flags (mirror image — needs an `assistantSender` relationship block, OR model "message to a user" through the human-recipient branch with `recipientUserTitle`).
5. **ASSISTANT invisibility (R39.7):** any agent→ASSISTANT edge is `deny` (other agents can't see/contact it). Encode by making `assistant` unreachable in every other title's `ALLOW_EDGES` row (it already will be, since we don't add it) AND an explicit guard: if `recipientRole==='assistant'` and sender is any agent title (not the bound user / maestro), deny.

### 3.3 Static-row edits

- `ALLOW_EDGES` (`:57`): add `'assistant': new Set([])` (its real targets are relational, handled in fn). Do **not** add `assistant` to any other row (invisibility).
- `REPLY_ONLY_EDGES` (`:84`): add `'assistant': new Set([])`.
- `human` row (`:69`): **narrow** — remove the unconditional full set; the fn now decides per `userSender.userTitle`. Keep `human` in the maps for typing, but `validateMessageRoute` must branch BEFORE consulting the static `human` row for user senders. (The static row becomes a maestro-only fallback.)
- `ROUTING_SUGGESTIONS` (`:155`): add `user->*` suggestions ("message your ASSISTANT / own-team COS / MANAGER only").

### 3.4 The reply-only forge surface (`:285-326`, AUTH-MAJ-02)

The recipient-is-human branch is currently "dead code" (`:308` comment). It goes LIVE with this work. The `inReplyToMessageId` is still only string-checked. **Derived NPT:** before enabling user-routable addresses, the AMP-inbox verification (load message, verify sender/recipient pair, mark-replied — TRDD-80557822) MUST ship, or reply-only edges to users are forgeable. Sequence P3 AFTER that inbox check, or keep reply-only to-user disabled until then.

---

## 4. AuthContext + user-identity plumbing (Phase P1)

### 4.1 `lib/session-auth.ts`

- `createSession(...)` must bind the cookie to a **user id**. Add a session→userId map (parallel to the current token set) OR embed a signed userId in the token. `validateSession` returns `{ valid, userId }` instead of bare boolean. `extractSessionFromCookie` unchanged.
- Migration: existing anonymous sessions resolve to the migrated first MAESTRO user (§2.3).

### 4.2 `lib/agent-auth.ts`

- `AgentAuthResult` (`:23`): add `userId?: string`, `userTitle?: UserTitle`. Outcome (1) (session cookie) now sets these from the resolved user (was the anonymous "system owner").
- For user-AID Bearer auth (R36.1 — users have AIDs): add a 5th outcome — `Bearer aid_user_*` (or reuse the AID-token path with a `subject_type: 'user'` claim in `aid-token.ts:254` issuance) → `{ userId, userTitle }`, NO `agentId`.
- `AuthContext` (`:249`): add `userId?`, `userTitle?`. Redefine `isSystemOwner` in `buildAuthContext` (`:275`) as `userTitle === 'maestro' || userTitle === 'maestro-delegate'` (the active admin), NOT merely `!agentId`. A normal user has a session but `isSystemOwner=false`.
- `buildSystemAuthContext` (`:304`): unchanged (internal callers stay `system`).

### 4.3 `lib/aid-token.ts`

- `AIDTokenRecord` (`:23`) + `mintGovernanceToken` (`:254`): add an optional `subject_type: 'agent' | 'user'` and `user_title` claim so a user-AID token carries the user's title. `validateGovernanceToken` (`:307`) returns it. Keep agent tokens unchanged (default `subject_type:'agent'`).

---

## 5. Enforcement points (Phase P2)

### 5.1 `lib/route-auth.ts` — split the admin gate

- `enforceSystemOwner` (`:161`) currently passes any web session. **Keep its name/contract** (`isSystemOwner` now = active MAESTRO) so the 22 call-sites tighten automatically. Verify each of the 22 routes (listed §1) is genuinely MAESTRO-only per R38.1 (they are: governance password, manager assignment, marketplaces, host tools, github auth, domains, organization, security settings, plugin push, directory sync, normalize-hosts, startup, trust). **All 22 are correctly MAESTRO-only** — splitting `isSystemOwner` to mean "active maestro" is the single change that secures them.
- Add `enforceMaestro(request)` as an explicit alias of the new `enforceSystemOwner` for readability in NEW routes (delegate handoff, user CRUD).
- Add `requireUser(request)` returning `{ ok, userId, userTitle }` for routes a normal user may hit (own-ASSISTANT profile edit per R38.1 exception, kanban, PR-request).

### 5.2 "MANAGER obeys only the active MAESTRO" (R37.1) — NEW gate

There is **no existing gate** for this. Two enforcement surfaces:
- **(a) Messaging:** a directive to MANAGER from a user is already constrained by the comm-graph (§3.2.3 allows normal-user→MANAGER for help/clarification; R38.3 says normal users "cannot order" MANAGER). Add a **content/authority tag**: the send path stamps `senderUserTitle` on the message; MANAGER's role-plugin persona is told (doc-level) to obey directives only when `senderUserTitle ∈ {maestro, maestro-delegate}` and treat normal-user messages as help-requests only. This is role-prompt enforcement (R38.3 is behavioral), backed by server refusal for *order-class* operations.
- **(b) API-level:** any MANAGER-titled mutation requested via a user session (not an agent AID) must verify `isSystemOwner` (active maestro). Already covered by the §5.1 split for routes that go through `enforceSystemOwner`. Audit `app/api/governance/manager/route.ts` and the wake/hibernate gates (`app/api/agents/[id]/wake|hibernate/route.ts` — currently key off `managerId`/agentId; add: a USER caller wake/hibernate is allowed only if active maestro).

### 5.3 Messaging — the two callers

- **`services/send-message-service.ts:199`** — the `senderTitle !== 'user'` skip is a **security hole** under R38. Rework G06:
  - Resolve the sender user from `authContext.userId` (no longer trust `from==='user'` blindly).
  - Compute the relationship flags (recipientIsOwnAssistant / OwnTeamCos / Manager / recipientIsUser) from the registries.
  - Call `validateMessageRoute(…, { userSender:{…} })`. Do NOT skip.
  - G07 team-isolation (`:235`) still applies.
- **`services/amp-service.ts:1212`** — `isUserSender` becomes live. Populate `userSender` from the authenticated user-AID. The "always false today" comment (`:1195`) is removed.

### 5.4 Sudo password per-user (R37.4)

- `lib/sudo-auth.ts:72` `issueSudoToken(password, subject)`: verify against the **acting user's** `UserRecord.passwordHash` (look up by `subject`=userId), not the global `governance.passwordHash`. The MAESTRO's password stays in `UserRecord(maestro).passwordHash`; the delegate uses `UserRecord(delegate).passwordHash` while acting (R37.4). The migrated first maestro keeps the old `governance.passwordHash` value.
- R37.4 also: delegate "cannot change the MAESTRO's sudo password" — `app/api/auth/sudo-password` / password-change route must refuse when `userTitle==='maestro-delegate'` targets the maestro user.

---

## 6. Delegate handoff (Phase P4) — single-active-MAESTRO + whose-password

### New routes
- `POST /api/governance/maestro-delegate` (assign) — MAESTRO-only (`enforceMaestro`): set `maestroDelegateUserId`, set delegate `UserRecord.title='maestro-delegate'`, set maestro `title` flag to suspended (keep a `suspended` marker; R37.2 — maestro title suspended while delegate acts). Requires the **maestro's** sudo password (R26/R37). One-at-a-time invariant: refuse if a delegate already exists.
- `DELETE /api/governance/maestro-delegate` (recall, R37.3) — callable by the MAESTRO (restores self). Clears `maestroDelegateUserId`, restores maestro title, demotes ex-delegate to `'user'`.
- All "who is the active maestro" reads route through `getActiveMaestroUserId()` (§2.2) so the suspension is honored everywhere atomically.

### Whose sudo applies (R37.4)
- While a delegate is active: sudo prompts verify the **delegate's** `passwordHash`. The maestro's own admin actions are effectively suspended (title suspended) — if the maestro wants control back it recalls the delegate first.
- Encode in `lib/sudo-auth.ts` by resolving `subject`→user→`passwordHash`, and gate maestro-only routes on `getActiveMaestroUserId() === authContext.userId`.

---

## 7. Migration / back-compat concerns

1. **One-user → multi-user migration** (§2.3) — idempotent, one-shot, ledger-recorded. The migrated user is `maestro`; its ASSISTANT is null (maestro uses MANAGER per R39.1). Existing `governance.userName`/`userAvatar`/`passwordHash` map onto `UserRecord[0]`.
2. **`AgentRole` += `assistant`** is the highest-fan-out edit. Derived task — grep every exhaustive consumer and add an `assistant` arm:
   - `grep -rn "Record<GraphNode" lib/` (ALLOW_EDGES/REPLY_ONLY_EDGES)
   - `grep -rn "Record<AgentRole\|Record<GovernanceTitle" lib/ services/ components/`
   - `grep -rn "switch.*\(.*role\|switch.*governanceTitle" lib/ services/ components/`
   - title→color maps in UI (`components/.../TitleBadge*`), `TITLE_PLUGIN_MAP`, `PLUGIN_COMPATIBLE_TITLES` (`lib/ecosystem-constants.ts`).
3. **`isSystemOwner` semantic change** — biggest behavioral risk. It flips from "any web session" to "active maestro". 22 `enforceSystemOwner` routes tighten (intended). But search for **direct** `ctx.isSystemOwner` reads outside route-auth — `grep -rn "isSystemOwner" app/ lib/ services/` — and confirm each still wants "active maestro" (e.g. `send-message-service.ts:153` skips auth-match for system owner; under the new meaning a normal user must NOT skip that — must be re-audited).
4. **Comm-graph callers must populate the new options** or fail closed. Until both callers pass `userSender`, the fn must treat a missing `userSender` for a `human` sender as **deny** (fail-closed), NOT the old full-Y. This is a breaking change to the `isUserMessage` short-circuit — coordinate the graph edit with both caller edits in the same phase (P3).
5. **Foreign users (R40 / R35):** `UserRecord.native=false` users require maestro approval (`approvedByMaestroAt`) before their AID is accepted — wire into `lib/agent-auth.ts` outcome for `aid_user_*` (refuse unapproved foreign user, mirroring R35 foreign-agent approval).
6. **Feature flag:** gate the whole model behind `governance.userAuthorityModelEnabled` (default off) so the migration + comm-graph fail-closed don't break the current single-user deployment until all phases land. Tests run with it on.

---

## 8. Test strategy

- **Unit — comm-graph (`tests/unit/communication-graph*.test.ts`, the existing home):**
  - normal-user→ownAssistant = allow; →ownTeamCOS = allow; →MANAGER = allow.
  - normal-user→ANOTHER user = deny (R38.2). user→other-team COS = deny. user→ARCH/INT/MEM/ORCH = deny.
  - inbound: agent→normal-user = deny except its own ASSISTANT/maestro (R39.7 invisibility). user→user inbound deny.
  - maestro→* = allow (incl. user↔user). delegate-acting→* = allow; ex-delegate (recalled)→admin = deny.
  - ASSISTANT→own-user = allow; ASSISTANT→MAESTRO = allow; ASSISTANT→any other agent = deny; any agent→ASSISTANT = deny.
  - fail-closed: `human` sender with no `userSender` ⇒ deny.
- **Unit — user-registry:** single-active-maestro invariant (`getActiveMaestroUserId` returns delegate when set); ASSISTANT cascade soft-delete on user delete (R39.6); ledger append on every mutation (R34).
- **Unit — sudo-auth:** delegate's password accepted while acting; maestro's rejected for delegate; delegate cannot change maestro password.
- **Integration — send-message-service / amp-service:** the `senderTitle==='user'` skip is gone — a normal-user send to a forbidden recipient returns 403; to own ASSISTANT/COS/MANAGER returns 200.
- **Integration — route-auth:** the 22 `enforceSystemOwner` routes return 403 for a normal-user session, 200 for active maestro.
- **Scenario (`tests/scenarios/`):** new SCEN — "delegate handoff": maestro assigns delegate (maestro pw) → delegate performs an admin op (delegate pw) → maestro can't (suspended) → maestro recalls delegate → maestro restored. Plus "normal user messaging isolation": user can only reach own ASSISTANT/COS/MANAGER in the UI. Follow `tests/scenarios/SCENARIOS_TESTS_RULES.md` (Rule 0: runner is the human user).
- **Negative/forge:** reply-only-to-user with bogus `inReplyToMessageId` must be rejected once the inbox verification (TRDD-80557822) lands; until then keep to-user reply-only disabled.

---

## 9. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| `isSystemOwner` semantic flip silently widens/narrows other gates | HIGH | grep all direct reads (§7.3); audit `send-message-service.ts:153`; feature-flag |
| Comm-graph `isUserMessage` short-circuit removal breaks current UI sends before callers updated | HIGH | edit graph + both callers in one phase (P3); fail-closed default |
| `AgentRole += assistant` misses an exhaustive switch → runtime fall-through | MED | TLDR/grep checklist §7.2; `tsc` exhaustiveness on `Record<AgentRole,…>` |
| reply-only-to-user forge (AUTH-MAJ-02) goes live before inbox verify ships | MED | sequence P3 after TRDD-80557822, or keep to-user reply-only off |
| Per-user sudo password migration leaves maestro locked out | MED | migrate `governance.passwordHash`→`UserRecord(maestro).passwordHash`; keep global as fallback during migration window |
| Two-MAESTRO race (assign delegate while another assign in flight) | MED | `withLock('governance')` + refuse-if-delegate-exists check inside the lock |
| Foreign-user AID accepted without maestro approval | HIGH (security) | R35/R40 approval gate in `agent-auth.ts` for `aid_user_*` |

---

## 10. Dependencies & sequencing

```
P0 data model      types/user.ts, lib/user-registry.ts, GovernanceConfig migration, AgentRole+=assistant
   │  (no behavior change; ledger + migration only)
P1 identity        session-auth userId, agent-auth AuthContext{userId,userTitle}, aid-token user subject
   │
P2 enforcement     route-auth isSystemOwner→active-maestro, enforceMaestro/requireUser, sudo per-user pw,
   │               MANAGER-obeys gate, foreign-user approval
   │
   ├── NPT: TRDD-80557822 (AMP-inbox reply verification) — REQUIRED before to-user reply-only
   │
P3 comm-graph      validateMessageRoute userSender branches + both callers (send-message + amp) TOGETHER
   │               (fail-closed; user↔user deny; ASSISTANT invisibility)
   │
P4 delegate        maestro-delegate assign/recall routes, single-active invariant, whose-password
   │
P5 ASSISTANT       auto-create ASSISTANT on user create (R39.1), bind lifecycle (R39.6), role-plugin
   │               ai-maestro-assistant-role-agent, kanban/permission inheritance (R39.7)
   │
P6 tests + scenarios + feature-flag flip
```

P5 (ASSISTANT auto-creation + role-plugin) is large and partly out of this design item's stated scope (the item is the user-title + comm-graph + delegate); flag it as a sibling TRDD. P0–P4 + P6 deliver the stated scope. The single most security-critical edit is **P3 (comm-graph fail-closed + the `senderTitle==='user'` skip removal in `send-message-service.ts:199`)** — that is the line that today lets any "user" message bypass all routing.
