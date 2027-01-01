# Implementation Plan — R39 ASSISTANT agent + `ai-maestro-assistant-role-agent` role-plugin

**Scope:** GOVERNANCE-RULES R39 (+ R38). Branch `governance-rules`. READ-ONLY analysis; no source edited.
**Date:** 2026-06-18 +0200

---

## 0. TL;DR / Verdict

R39 presumes a **multi-user world that does not exist in code yet**. The blocking prerequisite is
that AI Maestro today has **exactly one local user**, stored as three string fields inside
`governance.json` (`userName`, `userAvatar`, `passwordHash`) — there is **no user registry, no
per-user record, no MAESTRO title, no foreign-user record, no `ownerUserId` linkage on agents**.
The ASSISTANT feature is *not* implementable as a self-contained slice; it requires first
introducing a User entity and the MAESTRO/non-MAESTRO distinction (R36/R37). I therefore split
the plan into **NPT prerequisites** (must land first) and the **ASSISTANT feature proper**.

Two new governance titles are needed in the core enum (`ASSISTANT`, and — for R37 — `MAESTRO`/
`MAESTRO-DELEGATE` are *user* titles, not agent titles, so they live on the User entity, NOT in
`AgentRole`). Only `ASSISTANT` is added to `AgentRole`.

---

## 1. ✓ VERIFIED current-state findings (the facts the plan rests on)

| # | Fact | Evidence |
|---|------|----------|
| F1 | **Single-user model.** The "user" = `governance.json` `{ version, passwordHash, passwordSetAt, managerId, userName?, userAvatar? }`. No multi-user store. | `types/governance.ts:26-44` (`GovernanceConfig`); `lib/governance.ts:42-72,301-312` (auto-`generateUserName`, `getUserName`, `setUserName`) |
| F2 | **No MAESTRO concept in code.** `MAESTRO`/`maestro` appears only in `lib/governance.ts` comments (`REG-MIN-04`), never as a title or field. The grep for `MAESTRO` in `lib/*` hit only unrelated files. | `grep -n "maestro" lib/governance.ts` → only comment lines 27/29 |
| F3 | **`AgentRole` is a hardcoded 8-value union** with NO `assistant`/`maestro`. | `types/agent.ts:486` `export type AgentRole = 'manager'\|'chief-of-staff'\|'architect'\|'orchestrator'\|'integrator'\|'member'\|'autonomous'\|'maintainer'`; `:488` `VALID_GOVERNANCE_TITLES` |
| F4 | **Three independent title-set constants** must all be updated together. | `services/element-management-service.ts:1801` `VALID_TITLES`; `:1806` `TEAM_TITLES`; `:1811` `STANDALONE_TITLES`; `:1816` `SINGLETON_TEAM_TITLES`; **plus** `CreateAgent` re-declares its own local sets at `:6407` `NON_TEAM_TITLES` and `:6587` `TEAM_REQUIRED_TITLES_G06` |
| F5 | **Role-plugin maps are centralized** in `lib/ecosystem-constants.ts`: `TITLE_PLUGIN_MAP` (`:313`), `PLUGIN_COMPATIBLE_TITLES` (`:325`), `PREDEFINED_ROLE_PLUGIN_NAMES` (`:281`), `ROLE_PLUGIN_MAIN_AGENTS` (`:293`), and 8 `ROLE_PLUGIN_*` consts (`:271-278`). Mirrored in `scripts/ecosystem-config.sh`. | listed above |
| F6 | **Comm-graph** has a first-class `human` pseudo-node with **unconditional outbound `allow` to every node** and reply-only-from-team-agents inbound. `GraphNode = AgentRole \| 'human'`. | `lib/communication-graph.ts:30,58-93` (`ALLOW_EDGES`, `REPLY_ONLY_EDGES`) |
| F7 | **Authorization** is title-based: `lib/authorization.ts:55-180` `authorize()`. System-owner (no `agentId`) = allow-all (`:75`). MANAGER = allow-all on OTHER agents. `delete-agent` allowed only for system-owner + MANAGER (`:118-126`). "No agent can modify itself" universal rule (`:150-152`). | as cited |
| F8 | **CreateAgent** (`services/element-management-service.ts:6218`) is a multi-gate pipeline: G01 name, G01b uniqueness (tombstone-filtered via `getAgentByName`), G01c rate/cap limits, G01d IBCT scope, G02 client infer, G03 workdir (`~/agents/<name>/`), then G06 `ChangeTitle`, G07 team join. Folder rule at `:6402-6425`. | as cited |
| F9 | **DeleteAgent** (`:5815`) options `{authContext, hard?, deleteFolder?}`. G00 `gate0Auth('delete-agent')`, G02 auto-demote MANAGER, **G03 cemetery zip archive BEFORE cleanup** (`:5879-5901`, soft-delete only), G04 team strip, soft-delete sets `deletedAt` tombstone in registry (`:6044-6068`), folder preserved on soft-delete (`:6080`). | as cited |
| F10 | **Cemetery / soft-delete** = the established lifecycle: zip to `~/.aimaestro/cemetery/`, registry tombstone with `deletedAt`. Restore API exists at `app/api/agents/cemetery/route.ts`. | F9 + `ls app/api/agents/cemetery/` |
| F11 | **`gate0Auth`** (`:98-129`) bridges `AuthContext` → `authorize()`; `isSystemOwner` short-circuits allow. `AuthContext` shape in `lib/agent-auth.ts:25-27` `{agentId?, governanceTitle?, teamId?}` + `isSystemOwner`. | as cited |
| F12 | **PATCH `/api/agents/[id]`** is a dispatcher → `updateAgentById()` in `services/agents-core-service.ts:725`. `CHANGEABLE_FIELDS` whitelist at `:686-702`; dispatch order: ChangeName (`body.name\|body.alias`), ChangeTitle (`body.governanceTitle`, `:842-868`), ChangeTeam, ChangeFolder, ChangeAvatar, ChangeCLIArgs, ChangeClient. A sudo-token gate fires for the title route (`app/api/agents/[id]/route.ts:105`). | as cited |
| F13 | **User-profile UI already exists**: `components/HumanUserPanel.tsx` ("chat only", NO terminal/memory/team — `:10-12,196-203` renders only `MessageCenter`, identity `user:<userName>`). Sidebar card `components/sidebar/HumanUserCard.tsx`. | as cited |
| F14 | **MANAGER bootstrap is NOT automatic at user setup.** `app/api/auth/setup-verify/route.ts` only writes `userName`/`userAvatar`; `lib/governance.ts:176 setManager()` is called separately (UI title assignment). So the MAESTRO user has the MANAGER agent assigned manually — R39.1's "MAESTRO is exempt (already has MANAGER)" is currently aspirational. | as cited |
| F15 | **Tasks** carry `assigneeAgentId` only (`types/task.ts:16-22`, `lib/task-registry.ts:115`). No `assigneeUserId`. So "user's kanban tasks" (R38.2/R39.5/R39.7) has no current representation. | as cited |
| F16 | An existing TRDD touches adjacent ground: `design/tasks/TRDD-b02f376b-...-manager-user-scope-writes.md`. No TRDD/design doc exists yet for `ai-maestro-assistant-role-agent` or R39. | `ls design/tasks` + grep |

**? INFERRED (verify during impl):** the messaging identity for a user is the string `user:<userName>`
(F13, `HumanUserPanel.tsx:113`). A per-user ASSISTANT messaging restriction (R39.5) will need the comm
layer to recognize an agent↔its-owning-user pairing, which does not exist today (F6 treats all humans
as one `human` node).

---

## 2. Data-model changes (NEW types + fields)

### 2.1 User entity (NPT-1 — the hard prerequisite)

There is no `User` today. Introduce one. **Recommended minimal multi-user store** (mirrors the
`agent-registry.json` pattern, F1/F10):

- **New file `lib/user-registry.ts`** + **`types/user.ts`**:
  ```ts
  export type UserTitle = 'maestro' | 'maestro-delegate' | 'user'   // user titles, NOT AgentRole
  export interface UserRecord {
    id: string                 // UUID
    name: string               // display name (was governance.userName)
    avatar?: string
    title: UserTitle           // exactly one 'maestro' per host (R36); rest 'user'
    hostId: string             // native vs foreign (R40)
    foreign: boolean           // registered on another host
    aid?: string               // R36 users have AIDs
    assistantAgentId: string | null   // the bound ASSISTANT (R39.6) — null only transiently
    passwordHash?: string | null      // per-user sudo (R37.4 delegate has own password)
    createdAt: string
    deletedAt?: string | null  // soft-delete tombstone (R39.6 cascade)
  }
  export interface UsersFile { version: 1; users: UserRecord[] }
  ```
  Storage `~/.aimaestro/users.json`. CRUD + `getUser`, `getUserByName`, `getMaestro()`,
  `listUsers({includeDeleted})`, file-lock via `lib/file-lock.ts` (same as registry).
- **Migration of `governance.json`**: on first load, if `users.json` absent, seed one `UserRecord`
  from `governance.userName`/`userAvatar` with `title:'maestro'`, `id` = new UUID. Keep
  `governance.json` for password/managerId back-compat but **stop using `userName` as the identity**
  (read it once for migration; `getUserName()` becomes `getMaestro().name`). This is the single
  riskiest migration — see §6.

### 2.2 `AgentRole` enum (add `assistant` ONLY)

- `types/agent.ts:486` → add `| 'assistant'` to `AgentRole`; `:488` add to `VALID_GOVERNANCE_TITLES`.
- **Do NOT add `maestro`/`maestro-delegate` to `AgentRole`** — those are *user* titles (R37 governs
  users, not agents). They live on `UserRecord.title` (§2.1).
- `services/element-management-service.ts`: add `'assistant'` to `VALID_TITLES` (`:1801`). Add to
  `STANDALONE_TITLES` (`:1811`) — ASSISTANT has no team (R39.4). Add to `NON_TEAM_TITLES` (`:6407`)
  so CreateAgent forces `~/agents/<name>/`. **Do NOT** add to `TEAM_TITLES`/`SINGLETON_TEAM_TITLES`/
  `TEAM_REQUIRED_TITLES_G06`.

### 2.3 Agent ↔ owning-user linkage

- `types/agent.ts` `Agent` interface: add `assistantForUserId?: string` (set on the ASSISTANT agent
  only; the inverse of `UserRecord.assistantAgentId`). This is the single source of truth tying an
  ASSISTANT to its user (used by R39.3/R39.5/R39.7 enforcement and the delete cascade).
- This field is **invisible to listing for other agents** (R39.7) — see §4.4.

### 2.4 Task ownership (for R39.7 "inherits user's kanban tasks")

- `types/task.ts` `Task`: add `assigneeUserId?: string | null`. `lib/task-registry.ts`: when
  resolving a task whose `assigneeUserId` is set, surface it to that user's ASSISTANT
  (`listTasksForAgent(assistantId)` ∪ tasks where `assigneeUserId === assistant.assistantForUserId`).
  Keeps the existing `assigneeAgentId` path intact.

### 2.5 Role-plugin constants (`lib/ecosystem-constants.ts`)

- Add `export const ROLE_PLUGIN_ASSISTANT = 'ai-maestro-assistant-role-agent'`.
- `TITLE_PLUGIN_MAP['ASSISTANT'] = ROLE_PLUGIN_ASSISTANT` (`:313`).
- `PLUGIN_COMPATIBLE_TITLES[ROLE_PLUGIN_ASSISTANT] = ['ASSISTANT']` (`:325`).
- Append to `PREDEFINED_ROLE_PLUGIN_NAMES` (`:281`).
- `ROLE_PLUGIN_MAIN_AGENTS[ROLE_PLUGIN_ASSISTANT] = 'ai-maestro-assistant-role-agent-main-agent'` (`:293`).
- Mirror **all** of the above into `scripts/ecosystem-config.sh` (shell SSOT — F5).

---

## 3. The `ai-maestro-assistant-role-agent` role-plugin (separate repo — R-style)

**This is OTHER-PROJECT work** (a new GitHub repo `Emasoft/ai-maestro-assistant-role-agent`), per
the "how to fix issues in other projects" rule — author via fork/PR or new repo, NOT inside
ai-maestro source. The ai-maestro repo only references its NAME (§2.5).

Structure (quad-identity rule, CLAUDE.md "Fourfold Identity Rule"):
1. `.claude-plugin/plugin.json` `name: ai-maestro-assistant-role-agent`.
2. `ai-maestro-assistant-role-agent.agent.toml` with `[agent].name = ai-maestro-assistant-role-agent`,
   **`compatible-titles = ["ASSISTANT"]`**, `compatible-clients = ["claude-code"]` (start Claude-only;
   conversion covers others later).
3. `agents/ai-maestro-assistant-role-agent-main-agent.md` (frontmatter `name:
   ai-maestro-assistant-role-agent-main-agent`).
4. Folder name == plugin name.

**Persona content (R39.2):** a *merge* of MANAGER planning skills + AUTONOMOUS programming skills,
**MINUS** agent/team-creation privileges. Concretely, start from the union of
`ai-maestro-assistant-manager-agent` (planning: TRDD/PRRD/kanban authoring, decomposition) and
`ai-maestro-autonomous-agent` (programming: workspace-isolation, code edits, git/PR) personas, then
**strip** every CreateAgent/CreateTeam/ChangeTitle/wake/hibernate capability and every comm-graph edge
except *its user* and *MAESTRO* (R39.5). Persona MUST state: obeys ONLY its user + MAESTRO; cannot
create/modify agents or teams; messaging restricted to user + MAESTRO; no sudo (R32 — agents never use
sudo).

**Publish** via the plugin's own `scripts/publish.py` (CLAUDE.md "Editing Role-Plugins"). Add the repo
to the `Emasoft/ai-maestro-plugins` marketplace `.claude-plugin/marketplace.json` so
`TITLE_PLUGIN_MAP` resolution + `ChangeTitle` Gate-3 plugin install find it.

---

## 4. Server-side enforcement points (file:line)

### 4.1 Auto-create exactly one ASSISTANT per non-MAESTRO user (R39.1)

- **Where:** the user-creation path. Today users are created at `app/api/auth/setup-verify/route.ts`
  (the MAESTRO bootstrap — **exempt**, R39.1) and, once §2.1 lands, a new
  `POST /api/users` (native) + foreign-registration path (R40). After `createUser()` returns, if
  `user.title !== 'maestro'`, call `CreateAgent({ name: deriveAssistantName(user), governanceTitle:
  'assistant', pluginName: ROLE_PLUGIN_ASSISTANT, authContext: buildSystemAuthContext('assistant-
  autocreate'), createSession: false })`, then set `user.assistantAgentId` + agent's
  `assistantForUserId` atomically.
- **Idempotency:** guard so re-running never creates a 2nd ASSISTANT (check `user.assistantAgentId`
  first; reuse `getAgentByName` tombstone-filter pattern from `CreateAgent:6264`).
- **Naming:** `assistant-of-<user-slug>` (kebab, unique). Profile `label = "Assistant of <user.name>"`
  (R39.4 — the team-slot label). Workdir forced to `~/agents/<name>/` (ASSISTANT in `NON_TEAM_TITLES`).

### 4.2 ASSISTANT cannot be deleted independently; user-delete cascades (R39.6)

- **DeleteAgent guard** (`services/element-management-service.ts:5815`): add a gate after G01 —
  `if (agent.governanceTitle === 'assistant' && agent.assistantForUserId)` → **refuse** unless the
  caller is the cascade from user-deletion (pass an internal `options.viaUserDeletion = true` flag
  set ONLY by the user-delete path). Mirrors the MANAGER auto-demote special-case (G02).
- **New `DeleteUser` pipeline** (in `element-management-service.ts` or new `user-management-service.ts`):
  G00 auth (MAESTRO only — §4.3), soft-delete the user (tombstone), then **cascade**
  `DeleteAgent(user.assistantAgentId, {hard:false, viaUserDeletion:true, authContext})` — reusing the
  cemetery zip + tombstone path (F9/F10). This satisfies "only deleting the USER soft-deletes the
  ASSISTANT".
- **Invariant enforcement:** a background check (or a startup gate in `server.mjs` startup tasks) that
  every non-MAESTRO user has exactly one non-deleted ASSISTANT; re-create if missing (self-heal,
  mirrors PG04 R11 plugin-repair at `:1067`).

### 4.3 Lock NAME/TITLE/ROLE-PLUGIN/TEAM to MAESTRO+sudo; allow user to edit rest (R38.1/R39.4)

- **Where:** PATCH dispatcher `services/agents-core-service.ts:725` `updateAgentById` + its
  `CHANGEABLE_FIELDS` whitelist (`:686`). Add a pre-dispatch gate:
  - Resolve target agent. If `agent.governanceTitle === 'assistant'`:
    - If the caller is the **owning user** (auth resolves to a `UserRecord` whose
      `assistantAgentId === id`): **allow** all fields EXCEPT `name`/`alias` (NAME),
      `governanceTitle` (TITLE), role-plugin changes (ChangePlugin/ChangeClient → ROLE), `teamId`
      (TEAM). Those four → **403** for the user.
    - The four locked fields are mutable **only by MAESTRO + sudo** (R39.4, "consistent with R26").
      Since R32 forbids *agent* sudo but R39.4/R26 require *USER* sudo via the UI, the existing
      `requireSudoToken` gate (already on the title route, `app/api/agents/[id]/route.ts:105`) is the
      right mechanism — extend it to NAME/ROLE/TEAM edits of an ASSISTANT, and require the caller be
      MAESTRO (UserRecord.title === 'maestro').
- **Note on R32 vs R26/R39.4:** sudo is **USER/UI-only**. The MAESTRO editing the locked fields IS a
  user acting via the UI, so sudo is correct here; no agent ever presents a sudo token.

### 4.4 ASSISTANT invisible to other agents; visible to its user + MAESTRO (R39.7/R39.3)

- **Listing filter:** `GET /api/agents` (and `lib/agent-registry.ts listAgents`/AgentSummary path).
  Add `assistantForUserId` awareness: when the **requesting context** is an *agent* (not system-owner,
  not the owning user, not MAESTRO), **filter out** every agent with `governanceTitle === 'assistant'`
  except none. Cross-host directory (`lib/agent-directory.ts`) must also exclude ASSISTANTs.
- **Terminal/profile access (R39.3):** the terminal WebSocket (`server.mjs` `/term?name=`) and
  `GET /api/agents/[id]` profile must **deny** an ASSISTANT terminal to anyone but its owning user +
  MAESTRO. Add an ownership check at the WS upgrade and at the profile GET: `if requester is a user,
  allow ONLY user.assistantAgentId`; selecting any other agent shows profile-without-terminal.

### 4.5 Messaging restriction (R38.2/R39.5)

- **Comm-graph rework** (`lib/communication-graph.ts`): the single `human` node (F6) is too coarse for
  R38.2 (user↔user now FORBIDDEN; user reaches only own ASSISTANT + own-team COS + MANAGER) and R39.5
  (ASSISTANT reaches only its user + MAESTRO). This needs **per-pair** logic the static adjacency
  matrix cannot express. Plan:
  - Add `'assistant'` to `GraphNode`/`AgentRole` (§2.2) with `ALLOW_EDGES['assistant'] =
    Set(['human'])` and `REPLY_ONLY`/explicit handling so ASSISTANT↔its-user is allowed, ASSISTANT→
    other = denied.
  - Tighten the `human` outbound: replace the unconditional allow-all (`:69`) with a
    `validateMessageRoute` extension that takes the sender's `UserRecord` and recipient identity:
    a non-MAESTRO user may send only to (a) `user.assistantAgentId`, (b) own-team COS, (c) MANAGER;
    user→user denied; user does not *receive* from other users.
  - The version-banner note (GOVERNANCE-RULES line 6: "encoding the non-MAESTRO-user restriction
    there is a follow-up") confirms this is a known, deliberate follow-up.
- **Identity:** the user messaging identity `user:<name>` (F13) must become `user:<userId>` once
  multi-user lands, so two users with similar names don't collide.

---

## 5. UI implications

| UI | Change |
|----|--------|
| `components/HumanUserPanel.tsx` (F13) | Replace the "chat only" `MessageCenter` with the **ASSISTANT's terminal + chat** (R39.3: "selecting their own profile and typing in its terminal"). The user profile now embeds the ASSISTANT's `TerminalView` (keyed on `user.assistantAgentId`) + a chat tab. Keep avatar/name edit. |
| `components/AgentProfilePanel.tsx` / `AgentProfile.tsx` | When the viewed agent is an ASSISTANT and viewer is its user: show editable panel **minus** NAME/TITLE/ROLE/TEAM (gray/locked, "MAESTRO only"). Where the team label sits, render `Assistant of <user>` (R39.4). |
| `components/AgentList.tsx` / sidebar | ASSISTANTs hidden from the agent list for non-owner viewers (R39.7); the user's own ASSISTANT appears under the user's own profile, not as a free-standing sidebar agent. |
| Selecting any non-own agent | Profile shown with **no terminal** and **no edit** (R39.3). |
| New: Users management (Settings) | MAESTRO-only screen to create/list/delete users + see each user's bound ASSISTANT. Foreign-user approval queue (R40). |
| Title Assignment Dialog (`components/governance/TitleAssignmentDialog.impl.tsx`) | Add `ASSISTANT` to the radio set, but gate so only MAESTRO+sudo can set/clear it; hide it from the normal "promote my member" flows. |

---

## 6. Migration / back-compat concerns

1. **`governance.userName` → User entity (HIGHEST RISK).** Many call-sites read `getUserName()`
   (F1). Migration must (a) seed one MAESTRO `UserRecord` from `governance.userName`, (b) leave
   `getUserName()` working as a thin shim returning `getMaestro().name` to avoid a big-bang rename.
   Phase the User entity behind a feature flag; do not break the single-user dashboard.
2. **MANAGER bootstrap for MAESTRO (F14).** R39.1 says MAESTRO is exempt because "it already has the
   MANAGER agent" — but today MANAGER is assigned manually. Either (a) keep it manual and just *not*
   auto-create an ASSISTANT for the MAESTRO user, or (b) wire setup to also assign MANAGER. Choose (a)
   to minimize blast radius: the exemption is "no ASSISTANT for MAESTRO", not "auto-create MANAGER".
3. **Existing agents have no `assistantForUserId`.** Default `undefined`; only ASSISTANTs set it. No
   migration of existing agents needed.
4. **Comm-graph back-compat.** The `human`-node tightening (§4.5) changes observable behavior for any
   current single-user flow. Since there's one user today, user→user is moot; the risk is breaking
   user→arbitrary-agent (currently allow-all). Gate the tightening behind multi-user being active.
5. **Tasks without `assigneeUserId`.** Default null; existing `assigneeAgentId` path unchanged.
6. **Three duplicate title-set constants (F4)** plus the two `CreateAgent`-local sets — a partial edit
   (adding `assistant` to `VALID_TITLES` but forgetting `NON_TEAM_TITLES`) would let an ASSISTANT be
   forced into a team workflow. **All five must change together** (recheck rule).
7. **Cemetery restore of an ASSISTANT.** If a user is restored from cemetery, its ASSISTANT must be
   re-paired (or re-created). Define behavior in the restore endpoint.

---

## 7. Test strategy

- **Unit (vitest, `tests/unit/`):**
  - `user-registry` CRUD + migration-from-governance seeding (idempotent, one MAESTRO).
  - `authorize()` new cases: user editing own ASSISTANT non-locked field = allow; locked field =
    deny; non-owner agent editing ASSISTANT = deny; MAESTRO+sudo editing locked = allow.
  - `communication-graph`: ASSISTANT→user allow, ASSISTANT→other deny, user→user deny, user→own-COS/
    MANAGER allow.
  - `CreateAgent` with `governanceTitle:'assistant'` → workdir `~/agents/<name>/`, no team, label
    `Assistant of <user>`.
  - `DeleteAgent` of an ASSISTANT without `viaUserDeletion` → refused; via user-delete → cemetery zip
    + tombstone.
  - title-set constant parity test: assert `assistant ∈ VALID_TITLES ∩ STANDALONE_TITLES ∩
    NON_TEAM_TITLES` and `∉ TEAM_TITLES ∪ SINGLETON_TEAM_TITLES ∪ TEAM_REQUIRED_TITLES_G06` (guards F4).
  - `TITLE_PLUGIN_MAP['ASSISTANT'] === 'ai-maestro-assistant-role-agent'` + ecosystem-config.sh mirror
    parity (a shell-vs-TS consistency test like the existing ones).
- **Integration:** auto-create-on-user-create; user-delete cascade; ASSISTANT invisibility in
  `GET /api/agents` for an agent caller vs visible for owner.
- **UI scenario (`tests/scenarios/`):** new `SCEN-0NN_assistant-lifecycle` — MAESTRO creates a user
  (UI) → exactly one ASSISTANT auto-appears under that user's profile with a terminal → user edits
  avatar (allowed) but NAME/TITLE is locked → user messages only ASSISTANT/COS/MANAGER → MAESTRO+sudo
  renames ASSISTANT → MAESTRO deletes the user → ASSISTANT cascades to cemetery → cleanup. Follow
  SCENARIOS_TESTS_RULES (Rule 0: runner = human user, never an agent; all `~/agents/<name>/`).
- **Plugin tests:** the new role-plugin repo ships its own test suite + passes CPV (`/cpv-validate-
  plugin`), per "plugin tests are the plugin's job".

---

## 8. Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| **Scope explosion** — R39 silently requires the entire multi-user + MAESTRO model (R36/R37/R40) that doesn't exist. | HIGH | Sequence as NPTs (§9). Do NOT attempt ASSISTANT as a self-contained PR. |
| Single-user→multi-user migration breaks the existing dashboard | HIGH | Feature-flag; `getUserName()` shim; phase rollout. |
| Partial title-set constant edit (F4) leaks ASSISTANT into team flows | MED | Parity unit test (§7); recheck all five sets. |
| Comm-graph per-pair rework regresses current human messaging | MED | Gate behind multi-user; extensive `validateMessageRoute` tests. |
| ASSISTANT visible/terminal-reachable by another agent (security) | HIGH | Enforce at listing, profile GET, and WS upgrade (§4.4); deny-by-default. |
| Delete cascade orphans cemetery zip or leaves dangling `assistantAgentId` | MED | Atomic write of pairing; reuse proven cemetery path (F9/F10); startup self-heal. |
| R32 vs R39.4 sudo confusion (agent sudo forbidden, but locked-field edit needs sudo) | MED | Clarify: locked-field edit is a **USER (MAESTRO) UI** action → sudo OK; agents never present sudo. |
| New role-plugin authored inside ai-maestro source (rule violation) | MED | Build it as a separate repo via fork/PR; ai-maestro only references the name. |

---

## 9. Dependencies & sequencing (NPT → feature → EHT)

**NPT (blockers — land first, in order):**
1. **NPT-1 — User entity + multi-user store** (§2.1): `types/user.ts`, `lib/user-registry.ts`,
   migration from `governance.json`, `getMaestro()`, MAESTRO/non-MAESTRO distinction (R36). *This is
   the gate for everything else.*
2. **NPT-2 — `MAESTRO`/`MAESTRO-DELEGATE` user-title model** (R37) on `UserRecord` (NOT `AgentRole`),
   incl. the single-active-MAESTRO + delegate-suspension invariant + delegate's own sudo password.
3. **NPT-3 — `assistant` added to `AgentRole` + all five title-set constants + ecosystem maps** (§2.2,
   §2.5) and the shell mirror.
4. **NPT-4 — `ai-maestro-assistant-role-agent` role-plugin published** (§3, separate repo) and listed
   in the marketplace, so `ChangeTitle`/`TITLE_PLUGIN_MAP` can install it.

**Feature (after NPTs):**
5. ASSISTANT auto-create on user-create (§4.1).
6. Delete cascade + independent-delete refusal + `DeleteUser` pipeline (§4.2).
7. Locked-fields gate (§4.3) + invisibility/terminal gating (§4.4).
8. Comm-graph restriction (§4.5).
9. UI (§5).

**EHT (post-conditions):**
- E1: task `assigneeUserId` inheritance (§2.4) — R39.7.
- E2: foreign-user creation approval (R40) — separate but adjacent (needs NPT-1/NPT-2).
- E3: cemetery-restore-of-user re-pairs/re-creates ASSISTANT (§6.7).
- E4: scenario test + plugin CPV (§7).
- E5: bump GOVERNANCE-RULES enforcement-note (line 6 banner) once comm-graph encodes R38.2/R39.5.

**Per the TRDD rule:** author a parent TRDD (`task-type: feature`, `relevant-rules: [36,37,38,39,40,
26,32]`) for the ASSISTANT feature, with NPT-1..4 as `npt:` children and E1..E5 as `eht:`. The new
role-plugin is `release-via: publish` in its own repo; the ai-maestro changes are `release-via: none`
(internal) / merged via PR per the project's pre-PR checklist (yarn test + bump-version + yarn build).

---

## 10. Key files (quick index)

- `docs/GOVERNANCE-RULES.md:1321-1364` — R37/R38/R39/R40 text.
- `types/governance.ts:26-44` — `GovernanceConfig` (the current "user").
- `lib/governance.ts:42-72,176-203,301-312` — single-user + manager bootstrap.
- `types/agent.ts:486-488` — `AgentRole` / `VALID_GOVERNANCE_TITLES`.
- `services/element-management-service.ts` — `VALID_TITLES`/`TEAM_TITLES`/`STANDALONE_TITLES` (1801-1816); `ChangeTitle` (1818); `DeleteAgent` (5815); `CreateAgent` (6218, sets 6407/6587); `gate0Auth` (98).
- `lib/authorization.ts:55-180` — `authorize()`.
- `lib/communication-graph.ts:30,58-93` — comm adjacency + `human` node.
- `lib/ecosystem-constants.ts:271-334` — role-plugin maps; `scripts/ecosystem-config.sh` (mirror).
- `services/agents-core-service.ts:686-702,725,842-868` — PATCH dispatcher + `CHANGEABLE_FIELDS`.
- `app/api/agents/[id]/route.ts:105` — sudo-token title gate.
- `components/HumanUserPanel.tsx`, `components/sidebar/HumanUserCard.tsx` — user-profile UI.
- `types/task.ts:16-22`, `lib/task-registry.ts:115` — task assignment.
- `app/api/auth/setup-verify/route.ts` — user/MAESTRO bootstrap.
- `app/api/agents/cemetery/route.ts` — soft-delete/restore.
