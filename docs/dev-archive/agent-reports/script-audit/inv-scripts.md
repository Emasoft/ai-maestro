# AI Maestro CLI Script Inventory — Auth/Endpoint/Server-Enforcement Audit

**Scope:** `scripts/*.sh` installed to `~/.local/bin` (untrusted convenience wrappers on a user-writable PATH carrying the agent's `AID_AUTH`). The **server** (`app/api/**` + `lib/` + `services/`) is the only real security boundary. `server_enforced` is judged by reading the actual route handlers and `lib/agent-auth.ts` / `lib/route-auth.ts` / `lib/sudo-guard.ts` / `lib/security-registry.ts`, not by trusting the scripts.

**Date:** 2026-06-16 · **Branch:** governance-rules · all citations are `file:line` from read source.

## How the auth model actually works (verified)

- Every script attaches the agent's own token as `Authorization: Bearer $AID_AUTH` (built in `scripts/shell-helpers/common.sh:382-388 get_auth_args`, `scripts/agent-helper.sh:181-187 _build_auth_args`). The token is one of: server-issued session secret `mst_*`, AID governance token `aim_tk_*`, IBCT JWT (`eyJ…`), or legacy AMP key `amp_*`.
- **Identity is SERVER-resolved, NEVER script-supplied.** `lib/agent-auth.ts:48-176 authenticateAgent` derives `agentId` + `governanceTitle` + `teamId` FRESH from the token (`mst_*`→`findAgentBySessionSecret`+`resolveGovernanceContext` lines 128-150; `aim_tk_*`→`validateGovernanceToken` lines 101-122). The agent-name/UUID a script puts in the URL or `requestedBy`/`approver` body field is independent of who the server thinks the caller is. An agent token always yields `isSystemOwner=false` (`buildAuthContext:278`).
- **No localhost auth exemption.** `middleware.ts` whitelists ONLY `setup-init`, `setup-verify`, `v1/health`, `v1/info` (lines 39-40). With no cookie AND no Bearer, `authenticateAgent` Case 1 returns 401 (`agent-auth.ts:53-83`). The "BYPASS-2" no-password-configured backdoor is CLOSED.
- **Sudo gating** = a route classified `strict` in `security-registry.json` calls `requireSudoToken` (`lib/sudo-guard.ts`), which demands a fresh one-shot 60s `X-Sudo-Token` minted by `POST /api/auth/sudo-password` after re-entering the governance password. **No CLI script ever sends `X-Sudo-Token` derived from a password — agents cannot mint sudo tokens.** Three scripts (`aimaestro-governance.sh`, `aimaestro-teams.sh`, `aimaestro-hook.sh`) PASS THROUGH an `AIMAESTRO_SUDO_TOKEN` env var if one is set, but cannot create it. So strict routes are effectively user-only regardless of script behavior.

## `aimaestro-agent.sh` (+ agent-core/helper/session/commands/skill/plugin modules)

Entry `scripts/aimaestro-agent.sh:83-107`. Auth via `_build_auth_args` (Bearer `AID_AUTH`). Identity resolved server-side from the token; URL `agent_id` is just a target selector.

| Subcommand | Method + Endpoint | Payload fields sent | Auth attached | server_enforced | Notes |
|---|---|---|---|---|---|
| `list` | GET `/api/agents` | — | Bearer AID_AUTH | yes | read-only; `authenticateFromRequest` on route |
| `show` | GET `/api/agents/{id}` | — | Bearer | yes | read-only |
| `resolve` | GET `/api/agents` (+`/{id}`) | — | Bearer | yes | read-only lookup by name/`--cwd` |
| `create` | POST `/api/agents` | name, program, workingDirectory, createSession, model, taskDescription, tags[], programArgs, governanceTitle, teamId, label, avatar, client, pluginName, owner, githubRepo | Bearer | yes | route `authenticateFromRequest` + CreateAgent pipeline Gate 0; server zod-validates. **Also writes local FS**: `create_project_template` (`agent-helper.sh:306-499`) writes `<dir>/.claude/settings.local.json` with `Bash(*) Read(*) Write(*) … mcp__*` allow-list + `CLAUDE.md`/`.gitignore` — pure client-side, no server boundary |
| `delete` | DELETE `/api/agents/{id}?deleteFolder=&keepData=` | — (query only) | Bearer (+ would need X-Sudo-Token) | yes | **strict** (`security-registry.json` `DELETE_/api/agents/[id]`). Route `app/api/agents/[id]/route.ts:151 requireSudoToken` THEN auth THEN DeleteAgent Gate 0. Script intercepts the 403 `sudo_required` and prints UI guidance (`agent-commands.sh:691-702`) |
| `update` | PATCH `/api/agents/{id}` | taskDescription, model, tags[], programArgs | Bearer (+ X-Sudo-Token IF Change* field) | yes/partial | route gates ANY CHANGEABLE_FIELD behind sudo (`agent-commands.sh`→`route.ts:104-107 bodyHasChangeableField`→`requireSudoToken`). `programArgs`/`model` via Change* trip sudo; `tags`/`taskDescription` are normal-auth registry writes |
| `rename` | PATCH `/api/agents/{id}` `{name}` (+ optional 2nd PATCH `{workingDirectory}`) | name, workingDirectory | Bearer (+ X-Sudo-Token) | yes | name & workingDirectory are Change*-owned → sudo-gated server-side; script rolls back folder `mv` on 403 (`agent-commands.sh:983-998`). Local `tmux rename-session` + `mv` folder are client-side |
| `export` | GET `/api/agents/{id}` | — | Bearer | yes | read-only; writes JSON to local file |
| `import` | POST `/api/agents` | agent object (id/createdAt/sessions/status stripped) | Bearer | yes | route + CreateAgent Gate 0. (Note: `POST_/api/agents/import` is strict but this CLI posts to `/api/agents`, not `/import`) |
| `session add` | POST `/api/agents/{id}/session` `{role}` | role | Bearer | yes | `route-auth requireAuth` (`session/route.ts:22`) |
| `session remove` | DELETE `/api/agents/{id}/session?index=\|all=true` | — | Bearer | yes | `enforceAuth` + strict `DELETE_/api/agents/[id]/session` → `requireSudoToken` (`session/route.ts:132,160`) |
| `session exec` | PATCH `/api/agents/{id}/session` `{command}` | command | Bearer | yes | `requireAuth` (`session/route.ts:55`) |
| `session command` | POST `/api/sessions/{name}/command` `{command,requireIdle,addNewline}` | command, requireIdle, addNewline | Bearer | yes | route `authenticateFromRequest` + `authorize(auth,'send-command',targetAgent.id)` comm-graph check (`sessions/[id]/command/route.ts:47`). Script validates session-name regex (defence-in-depth only) |
| `session activity-update` | POST `/api/sessions/activity/update` `{sessionName,status,hookStatus,notificationType}` | sessionName,status,hookStatus,notificationType | Bearer | partial/unknown | route auth not re-verified in this audit — flag for follow-up |
| `session user-input` | POST `/api/sessions/me/user-input` | — | Bearer | yes | `me` resolves caller from auth (self-only) |
| `hibernate` | POST `/api/agents/{id}/hibernate` | sessionIndex (optional) | Bearer | yes | route auth + `hibernateAgent` Gate 0 governance (MANAGER/COS/user) — `hibernate/route.ts:23,44`. NOT strict (no sudo) |
| `wake` | POST `/api/agents/{id}/wake` | — | Bearer | yes | route auth + wake Gate 0 governance (same manager-gate cascade). NOT strict |
| `restart` | POST `/api/sessions/{name}/command` ×2 (`/exit`, relaunch) | command, requireIdle | Bearer | yes | via `restart_agent` (`agent-core.sh:389-461`); same `send-command` authorize gate |
| `skill list` | GET `/api/agents/{id}/skills` | — | Bearer | yes | read |
| `skill add` | POST `/api/agents/{id}/skills` `{type,ids[]\|id,path}` | type, ids[]/id, path | Bearer | yes | `authorize(auth,'manage-skills',id)` (`skills/route.ts:99`) |
| `skill remove` | DELETE `/api/agents/{id}/skills/{skillId}` | — | Bearer | yes | `authorize(...,'manage-skills',...)` (`skills/route.ts:142`) |
| `skill install` | **NO API — local FS** `unzip`/`cp` into `~/.claude/skills/<name>` (user) or `<agentdir>/.claude/skills/<name>` (project/local) | — | n/a (no HTTP) | **no boundary** | `agent-skill.sh:205-384`. **user scope writes `~/.claude/skills/` directly on disk — entirely client-side, no server gate.** Runs local `scan_skill_security` (pattern grep, `agent-core.sh:77`) — bypassable. Violates "AI Maestro never installs user-scope" IRON rule with zero server enforcement because it never touches the API |
| `skill uninstall` | **NO API — local FS** `rm -rf <…>/.claude/skills/<name>` | — | n/a | **no boundary** | `agent-skill.sh:386-483`; only safety = path-contains-`.claude/skills/` string check |
| `plugin …` | (module `agent-plugin.sh`, not exhaustively re-read this pass) | varies | Bearer / local `claude plugin` CLI | partial/unknown | mix of API calls + local `claude plugin` invocations; flag for dedicated follow-up |

## `aimaestro-governance.sh`

`_api` helper (`:49-82`) sends Bearer `AID_AUTH` + optional `X-Sudo-Token` (from `AIMAESTRO_SUDO_TOKEN`). Governance **password is a BODY field** (`--password`), never a header.

| Subcommand | Method + Endpoint | Payload fields | Auth attached | server_enforced | Notes |
|---|---|---|---|---|---|
| `whoami`/`config` | GET `/api/governance` | — | Bearer | yes | read-only |
| `requests` | GET `/api/v1/governance/requests?status&type&hostId&agentId` | — (query) | Bearer | yes | read-only list |
| `request` | POST `/api/v1/governance/requests` | type, password, targetHostId, requestedBy, requestedByRole, payload | Bearer + password-in-body | yes | server verifies governance password; `requestedBy`/`role` are claims recorded, the binding identity is the authenticated token |
| `approve` | POST `/api/v1/governance/requests/{id}/approve` | password, approverAgentId? | Bearer + password-in-body | **yes (strong)** | route takes approver from `auth.agentId` FIRST, body `approverAgentId` only for cookie/system-owner (`approve/route.ts:41`); password verified in `approveCrossHostRequest`. Agent cannot spoof approver |
| `reject` | POST `/api/v1/governance/requests/{id}/reject` | password, rejectorAgentId?, reason? | Bearer + password-in-body | yes | same pattern as approve |
| `transfer list` | GET `/api/governance/transfers?teamId&agentId&status` | — | Bearer | yes | read-only |
| `transfer create` | POST `/api/governance/transfers` | agentId, fromTeamId, toTeamId, note? | Bearer | yes | server takes requestedBy from auth identity (per script header comment :216-217), not a flag |
| `transfer resolve` | POST `/api/governance/transfers/{id}/resolve` | action(approve\|reject), rejectReason? | Bearer | yes | resolvedBy from auth identity |

## `aimaestro-teams.sh`

Same `_api` (Bearer + optional `X-Sudo-Token`). Governance password = body field `governancePassword`/`password`.

| Subcommand | Method + Endpoint | Payload fields | Auth attached | server_enforced | Notes |
|---|---|---|---|---|---|
| `list` | GET `/api/teams` | — | Bearer | yes | read |
| `show` | GET `/api/teams/{id}` | — | Bearer | yes | read |
| `create` | POST `/api/teams` | name, description?, agentIds[]?, type?, chiefOfStaffId?, governancePassword?, githubProject? | Bearer + password-in-body | yes | `verifyPassword(governancePassword)` server-side, 403 if missing/invalid (`teams/route.ts:80-84`). NOT sudo-gated (password-in-body is the gate) |
| `update` | PUT `/api/teams/{id}` | name?, description?, agentIds[]?, orchestratorId?, githubProject? | Bearer (+ X-Sudo-Token if privileged fields) | yes/partial | strict `PUT_/api/teams/[id]`; route calls `requireSudoToken` when body carries privileged fields (`teams/[id]/route.ts:115`) |
| `delete` | DELETE `/api/teams/{id}` `{password?,deleteAgents?}` | password, deleteAgents | Bearer (+ X-Sudo-Token) | **yes** | strict — route `requireSudoToken` FIRST (`teams/[id]/route.ts:186`). Password-in-body is moot; sudo token (user-only) is the real gate |
| `add-agent` | GET then PUT `/api/teams/{id}` `{agentIds[],governancePassword?}` | agentIds[] (read-modify-write), password? | Bearer (+ X-Sudo-Token) | yes/partial | no per-agent subroute; goes through PUT sudo logic |
| `remove-agent` | GET then PUT `/api/teams/{id}` `{agentIds[],governancePassword?}` | agentIds[], password? | Bearer (+ X-Sudo-Token) | yes/partial | same as add-agent |

## `aimaestro-hook.sh`

Resolves cwd→agent client-side (`_resolve_agent_by_cwd` :61-72, at-or-below-workdir match), then calls the API as the authenticated caller (Bearer `AID_AUTH` + optional `X-Sudo-Token`).

| Subcommand | Method + Endpoint | Payload fields | Auth attached | server_enforced | Notes |
|---|---|---|---|---|---|
| `activity` | POST `/api/sessions/activity/update` | sessionName, status, hookStatus, notificationType, subagentCount, errorType, endReason | Bearer | partial/unknown | route auth not re-verified this pass — follow-up |
| `notify` | POST `/api/sessions/{tmux}/command` `{command,requireIdle:false,addNewline:false}` | command(=message text) | Bearer | yes | **prompt-injection-relevant**: injects arbitrary text into the resolved agent's tmux. Gated server-side by `authorize(auth,'send-command',targetAgent.id)` (comm-graph). cwd→agent resolution is client-side but cannot escalate beyond what the comm graph permits |
| `check-messages` | GET `/api/messages?agent={id}&box=inbox&status=unread` | — (query) | Bearer | partial/unknown | read-only; route auth not re-verified this pass |

## AMP scripts (`amp-*.sh`) — sourced from `amp-helper.sh`

**Two distinct backends:** (a) the **AMP provider API** (`/api/v1/register`, `/api/v1/route`, `/api/v1/messages/pending`) authed with the **AMP API key** `amp_*` (NOT the AID session token) and Ed25519 message signatures; (b) ordinary AI Maestro REST (`/api/teams/*`, `/api/agents/*`).

| Script | Method + Endpoint | Payload / auth | server_enforced | Notes |
|---|---|---|---|---|
| `amp-send.sh` | POST `{provider}/api/v1/route` (federated) | signed message envelope; `Authorization: Bearer ${API_KEY}` (amp key); also auto-POST `/api/v1/register`; `X-AMP-Signature`/`X-AMP-Sender-*` headers | yes (sig) | `/api/v1/route/route.ts` does NOT use `authenticateFromRequest`; enforces via `routeMessage(... signatureHeader ...)` Ed25519 verify + comm-graph + per-sender rate-limit (`:6-36`). **LOCAL `.local` delivery path bypasses the server entirely** — writes directly to recipient `~/.agent-messaging/agents/<name>/inbox/` via `save_to_inbox`/`save_to_sent` (amp-send.sh:270,401,487 + amp-helper.sh `save_to_inbox:1106`). Local FS delivery is NOT subject to server `validateMessageRoute` comm-graph enforcement |
| `amp-inbox.sh` | (none — reads local `~/.agent-messaging/.../inbox`) | n/a | no boundary | local FS read via amp-helper `list_inbox` |
| `amp-read.sh` | (none — local FS) | n/a | no boundary | local `read_message`/`mark_as_read` |
| `amp-reply.sh` | POST `{provider}/api/v1/route` (or local FS) | signed envelope; amp key | yes (sig) | same path as send |
| `amp-delete.sh` | (none — local FS) | n/a | no boundary | local `delete_message` |
| `amp-init.sh` | POST `{provider}/api/v1/register` (+ key rotate) | tenant/address; `Authorization: Bearer ${REG_API_KEY}` | yes | also generates local keypair |
| `amp-register.sh` | POST `{API_URL}/v1/register`; optional POST `{callback}/api/agents/{id}/amp/addresses` | reg body; `Authorization: Bearer ${USER_KEY}`, optional `X-Api-Key` | partial/unknown | registers with provider; callback to AI Maestro addresses endpoint not re-verified this pass |
| `amp-fetch.sh` | GET `{API_URL}/v1/messages/pending`; DELETE `{API_URL}/v1/messages/pending/{id}` | `Authorization: Bearer ${API_KEY}` (amp key) | yes | provider relay-queue poll/ack |
| `amp-status.sh` | (none — local FS) | n/a | no boundary | shows local identity/registrations |
| `amp-identity.sh` | (none — local FS) | n/a | no boundary | local identity display |
| `amp-security.sh` | (none) | n/a | no boundary | local pattern-scan utility only |
| `amp-download.sh` | provider/local attachment fetch | amp key (when remote) | partial/unknown | downloads message attachments to local dir |
| `amp-statusline.sh` | GET `/api/agents` (no auth header) | — | partial/unknown | statusline; bare `curl` to localhost, no Authorization → would 401 against auth-enforcing server (read-only, cosmetic) |
| `amp-clone-repo.sh` | GET `/api/agents/{id}` (bare `curl -sf`, no auth) + local `git clone` | — | partial/unknown | bare curl lacks Authorization → 401 unless cookie present; main effect is local git clone |
| `amp-create-repo.sh` | GET `/api/agents/{id}` + POST `/api/teams/{teamId}/repos` (bare `curl -sf`, no auth header) | repo body | yes (route side) | route `authenticateFromRequest`+`authorize` access check (`teams/[id]/repos/route.ts:60`) → bare unauth call would 403/401. **Script sends no auth; server enforces → script non-functional for agents w/o cookie** |
| `amp-list-local-repos.sh` | GET `/api/agents/{id}` (bare) + local `ls` | — | partial/unknown | bare curl, no auth |
| `amp-project-info.sh` | GET `/api/agents/{id}`, GET `/api/teams/{id}` (bare) | — | partial/unknown | bare curl, no auth header |
| `amp-project-repos.sh` | GET `/api/agents/{id}`, GET `/api/teams/{id}/repos` (bare) | — | partial/unknown | bare curl, no auth header |
| `amp-team-members.sh` | GET `/api/agents/{id}`, `/api/teams/{id}`, `/api/agents/{aid}` (bare) | — | partial/unknown | bare curl, no auth header |
| `amp-task-blocked.sh` | GET `/api/agents/{id}`,`/api/teams/{id}`,`/api/agents/{orch}` (bare) then `amp-send` | — | partial (send=yes) | resolution via bare curl; notification via signed amp-send |
| `amp-task-done.sh` | same shape as task-blocked | — | partial | same |
| `amp-kanban-create-task.sh` | POST `/api/teams/{teamId}/tasks` (bare `curl`, **no auth header**) | subject, status, assignee, labels, taskType… | **yes (route side)** | route `authenticateFromRequest` (`teams/[id]/tasks/route.ts:65`). Script attaches no Authorization → 401 unless cookie. Server enforces; script wouldn't work for an agent without a cookie session |
| `amp-kanban-list.sh` | GET `/api/teams/{teamId}/tasks` (bare) | — | yes (route side) | route auth (`tasks/route.ts:32`) |
| `amp-kanban-move.sh` | PUT `/api/teams/{teamId}/tasks/{taskId}` (bare) | status/fields | yes (route side) | route auth (`tasks/[taskId]/route.ts:38`) |
| `amp-kanban-archive.sh` | DELETE `/api/teams/{teamId}/tasks/{taskId}` (bare) | — | yes (route side) | route auth (`tasks/[taskId]/route.ts:100`) |
| `amp-create-branch.sh` | (none — local `git checkout -b` + `git push`) | n/a | no boundary | pure git; auth = GitHub's own |
| `amp-submit-pr.sh` | (none — local `git push` + `gh pr create`) | n/a | no boundary | pure gh; auth = GitHub's own |
| `amp-kanban-archive`/repo helpers: **bare-curl finding** | — | — | — | A cluster of AMP helper scripts call `/api/teams/*` and `/api/agents/*` with `curl -sf` and **no Authorization header**. Server routes DO enforce auth (`authenticateFromRequest`), and `middleware.ts` has no localhost exemption — so these calls return 401/403 for an agent unless a browser cookie is present. The control HOLDS server-side (server_enforced=yes for the mutating ones); the scripts are simply under-authenticated. Worth a follow-up fix to route them through `get_auth_args` |

## AID scripts (`aid-*.sh`) — sourced from `aid-helper.sh`

| Script | Method + Endpoint | Payload / auth | server_enforced | Notes |
|---|---|---|---|---|
| `aid-auth.sh` | (none) | — | n/a | helper: echoes best token (AID_AUTH › aid-maestro-token › amp api-key). `scripts/aid-auth.sh:18-49` |
| `aid-init.sh` | (none — local Ed25519 keypair gen) | n/a | no boundary | `generate_keypair` into `~/.agent-messaging/keys/` |
| `aid-maestro-token.sh` | POST **AI Maestro** `/api/v1/auth/token` | grant_type, agent_identity(signed), proof(signed), scope | proof-of-possession | **yes (strong)** | server `verifyProofWithPublicKeyHex(proof, registeredPublicHex, serverUrl)` against the agent's REGISTERED key, uses real `serverUrl` not `x-forwarded-host` to block replay (`v1/auth/token/route.ts:133`). Returns `aim_tk_*`. Cryptographically unforgeable |
| `aid-token.sh` | POST **external 23blocks** `{AUTH_URL}/oauth/token` | grant_type=urn:aid:agent-identity, agent_identity(signed), proof(signed) | proof-of-possession | n/a (external) | targets the 23blocks files/AMP auth server, NOT AI Maestro |
| `aid-register.sh` | POST **external** `{REGISTER_URL}` | registration body; `Authorization: Bearer ${AUTH_TOKEN}`, optional `X-Api-Key` | n/a (external) | registers identity with external auth server |
| `aid-status.sh` | (none — local FS read of cached tokens/registrations) | n/a | no boundary | display only |
| `aid-helper.sh` | (none — library) | n/a | n/a | Ed25519 sign/verify, keygen, identity/config IO; sourced by other aid-* scripts |

## `shell-helpers/common.sh`

Library (no subcommands). Provides: `get_api_base` (self-host URL, never hardcoded localhost), `get_auth_args`/`get_auth_header` (Bearer `AID_AUTH`), `api_query` (auto-injects Bearer), `init_common`/`lookup_agent_by_session`/`lookup_agent_by_directory` (all pass `AID_AUTH`), `_init_self_host` (GET `/api/hosts/identity` with Bearer), PATH setup helpers. **All API helpers carry `AID_AUTH` when set; none can mint a sudo token or a cookie session.** `scripts/shell-helpers/common.sh:382-429`.

## Key cross-cutting findings

1. **Server is the boundary, and it largely holds.** Every mutating AI-Maestro route read this pass calls `authenticateFromRequest` (identity, server-resolved) and routes destructive ops through `requireSudoToken` (user-only) + per-pipeline Gate-0 authorization. Script-side regex validation (agent-name, session-name, path-traversal) is defence-in-depth only and moot.
2. **Strict/sudo routes are effectively user-only.** `delete agent`, `delete team`, `delete session`, `team PUT (privileged)`, agent `Change*` fields (rename/workingDirectory/programArgs/client/title) all require an `X-Sudo-Token` no agent can mint. Scripts only PASS THROUGH `AIMAESTRO_SUDO_TOKEN` and intercept the 403 with UI guidance.
3. **Two genuine client-side bypasses of the server boundary (no API involved):**
   - `aimaestro-agent.sh skill install --scope user` writes `~/.claude/skills/` directly on disk (`agent-skill.sh:283`) with only a bypassable local pattern-scan — **violates the "AI Maestro never installs user-scope" IRON rule with zero server enforcement** because it never hits the API.
   - `amp-send.sh` LOCAL (`.local`) delivery writes directly into the recipient's `~/.agent-messaging/.../inbox/` (`save_to_inbox`), bypassing the server's `/api/v1/route` Ed25519+comm-graph enforcement entirely.
4. **Under-authenticated AMP helpers:** the `amp-kanban-*`, `amp-create-repo.sh`, and the team/project/repo-info helpers issue `/api/teams/*` & `/api/agents/*` calls with NO `Authorization` header. The server enforces auth (no localhost exemption in `middleware.ts`), so these calls 401/403 for agents — the control holds, but the scripts are mis-wired (should use `get_auth_args`).
5. **AID proof-of-possession (`aid-maestro-token.sh` → `/api/v1/auth/token`) is cryptographically sound** — Ed25519 verify against the registered key, replay-protected via real `serverUrl`.
6. **`aid-token.sh`/`aid-register.sh` target the EXTERNAL 23blocks auth server**, not AI Maestro — out of scope for the AI-Maestro boundary.

## Follow-up (server routes not re-verified this pass)
`POST /api/sessions/activity/update`, `GET /api/messages`, the `amp-register` callback `/api/agents/{id}/amp/addresses`, and the entire `agent-plugin.sh` module (mix of API + local `claude plugin` CLI). Mark `partial/unknown` above.
