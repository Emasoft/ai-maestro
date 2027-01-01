# Script-vs-API COVERAGE Audit — AI Maestro fork

**Dimension:** COVERAGE. Enumerate the API operations the role-plugins + governance
flows actually need (agent lifecycle, teams, governance incl. transfer, sessions,
messaging, memory, kanban) and find any needed op that NO script (`scripts/*.sh` →
`~/.local/bin`) wraps — forcing a plugin to call the API directly, which violates
the Plugin Abstraction Principle (Layer 2: "Plugin hooks/scripts MUST NOT call the
API directly … they call globally-installed AI Maestro scripts").

**Premise (carried from inventories):** the CLI scripts are an UNTRUSTED convenience
layer; the SERVER is the only boundary. A coverage gap is therefore primarily a
DECOUPLING defect (a plugin/hook is forced to hand-roll the API), not a privilege
escalation — and `server_enforced` records whether the underlying control still
holds when a plugin bypasses the (missing) script.

**Method:** every claim verified against actual source (`file:line`). Cross-checked
the script dispatch tables (`aimaestro-agent.sh:88+`, `aimaestro-teams.sh:280-286`,
`aimaestro-governance.sh:278-283`, `amp-*`/`aid-*`) against `app/api/**` route
methods and `types/governance-request.ts`.

**Date:** 2026-06-16 · **Branch:** governance-rules

---

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| COV-01 | In-place same-host **COS (re)assignment** is wrapped by NO script — and `teams update` (the only PUT wrapper) explicitly STRIPS `chiefOfStaffId` | HIGH | `app/api/teams/[id]/route.ts:103-106` (strip); `app/api/teams/[id]/chief-of-staff/route.ts:20,26` (the only assign route); `scripts/aimaestro-teams.sh:280-286` (no `cos`/`chief-of-staff` subcommand) | `PUT /api/teams/[id]` does `const { type:_type, chiefOfStaffId:_cos, ...safeBody } = parsed.data` (line 106) "only dedicated governance endpoints can change these". `aimaestro-teams.sh cmd_update` builds only `{name,description,agentIds,orchestratorId,githubProject}` (`:198-208`) — never `chiefOfStaffId`. The dedicated `POST /api/teams/[id]/chief-of-staff` (`enforceAuth` + governance-password body) is wrapped by NO script (`grep '/chief-of-staff'` over `scripts/*.sh` → only prose/title-string hits, zero route calls). COS swap is settable ONLY at team-create (`teams create --cos`, `:142,166`) or via the cross-host `request --type assign-cos`. A MANAGER/COS doing an in-place same-host COS swap is forced to call the API directly. | yes (route is `enforceAuth` + `verifyPassword`, `chief-of-staff/route.ts:26,62`) | script (decoupling) | Add `aimaestro-teams.sh set-cos <teamId> --cos UUID\|null --password P` wrapping `POST /api/teams/[id]/chief-of-staff` (and surface it in the `team-governance` skill as the Layer-1 reference). |
| COV-02 | **ChangeTitle for an existing agent** is wrapped by NO script — `aimaestro-agent.sh update` cannot send `governanceTitle`; title is settable only at create-time | MEDIUM | `scripts/agent-commands.sh:773-776` (update payload fields); `scripts/agent-commands.sh:544` (create sets `governanceTitle`); `scripts/aimaestro-agent.sh:6-20` (no `title` subcommand); `app/api/agents/[id]/route.ts:104-107` (PATCH gate) | `cmd_update` builds the PATCH body from only `taskDescription, model, tags, programArgs` (`agent-commands.sh:773-776`); there is no `--title` flag and no `title`/`change-title` subcommand in the dispatch (`aimaestro-agent.sh:6-20`). `governanceTitle` is injected ONLY by `cmd_create` (`:544`). `change-title` is NOT a `GovernanceRequestType` either (`types/governance-request.ts:12-20` — only add/remove-team, assign/remove-cos, transfer, create/delete/configure-agent). So re-titling a live agent (the documented 23-gate ChangeTitle lifecycle) forces a direct `PATCH /api/agents/{id} {governanceTitle}`. | yes (PATCH gates `governanceTitle` behind `requireSudoToken` via `bodyHasChangeableField`, `agents/[id]/route.ts:104-107`; ChangeTitle Gate-0 `authorize('change-title')` runs server-side; agent tokens can't mint sudo) | script (decoupling) | Add `aimaestro-agent.sh title <agent> --to <title>` (or `update --title`) wrapping the PATCH; intercept the `sudo_required` 403 with the same UI guidance pattern already used for rename/workingDirectory (`agent-commands.sh:983-998`). |
| COV-03 | **Comm-graph reachability query** (`GET /api/governance/reachable?agentId=`) — what an agent is allowed to message — is wrapped by NO script | MEDIUM | `app/api/governance/reachable/route.ts:7-21`; `grep 'governance/reachable' scripts/*.sh` → none | The route returns the set of agents the given agent can message (`getReachableAgents(agentId)`), i.e. the proactive answer to the `agent-messaging` skill's core routing question "who can I send to?". No `amp-*` or `aimaestro-*` script wraps it, so a messaging plugin/hook that wants to enumerate reachable peers before composing must hit the API directly. (Reactive discovery exists — `amp-send` returns a routing suggestion on a 403 — so the impact is "no proactive query", not "no path".) | partial — the route handler has NO `authenticateFromRequest`/`enforceAuth` (relies on middleware shape-check only, `reachable/route.ts:9`), same class as the `GET /api/sessions` gap flagged in inv-routes §4; it is read-only metadata | script (decoupling) + server (read-auth) | Add a `amp-reachable.sh [--agent ID]` wrapper that uses `get_auth_args` (Bearer AID_AUTH); separately, add handler-level `authenticateFromRequest` to the route to match `GET /api/agents`. |
| COV-04 | **GitHub-synced kanban board** (`/api/teams/[id]/kanban/items` + `/kanban-config`) is wrapped by NO script — only the LOCAL `/tasks` board is wrapped | MEDIUM | `scripts/amp-kanban-create-task.sh:190` / `-list.sh:151` / `-move.sh:134` / `-archive.sh:121` (all hit `/api/teams/$TEAM_ID/tasks`); `app/api/teams/[id]/kanban/items/route.ts:17,57` + `[itemId]/route.ts:14,97`; `app/api/teams/[id]/kanban-config/route.ts:20,41` | Two parallel boards exist. The four `amp-kanban-*` scripts wrap the local team-task-registry board (`/tasks`). The GitHub-Projects-synced board (`/kanban/items` — "Create a kanban item (issue + project card)", governance-gated to ORCHESTRATOR/COS/MANAGER) and its column config (`/kanban-config`, GET/PUT) have NO wrapper. The `team-kanban` skill advertises "GitHub sync"; that surface is exactly the unwrapped one, so an ORCH/COS/MANAGER managing the GitHub board is forced to call the API directly. | yes (`kanban/items` POST is `authenticateFromRequest` + `isManager/isOrchestrator/isChiefOfStaff` write gate per inv-routes §5; `kanban-config` is `authenticateFromRequest`, `kanban-config/route.ts:30,…`) | script (decoupling) | Either add `amp-kanban-item-*` wrappers for `/kanban/items` + a `kanban-config` wrapper, OR (if `/tasks` is the canonical board) document `/kanban/items` as UI/GitHub-only and confirm the `team-kanban` skill points agents at `/tasks`. Resolve the two-board ambiguity first. |
| COV-05 | **AMAMA host mailbox SEND** (`POST /api/messages`) is wrapped by NO script — the host-local mailbox can only be READ (by the hook), never sent to, from the CLI | LOW | `app/api/messages/route.ts` (POST = `authenticateFromRequest` + buildAuthContext, inv-routes §9); `scripts/aimaestro-hook.sh:186` (only GET `/api/messages?...&status=unread`); `grep 'POST .*api/messages' scripts/*.sh` → none | All `amp-*` send paths target `/api/v1/route` (federated, Ed25519-signed) or write the recipient inbox on local FS directly. The host-local AMAMA mailbox (`/api/messages` POST/PATCH/DELETE/forward) is only READ by `aimaestro-hook.sh check-messages`. No script SENDS/forwards/marks-read via `/api/messages`, so any plugin needing the host-mailbox transport (as opposed to AMP) must call the API directly. Low because AMP (`amp-send`) is the documented primary inter-agent transport and IS wrapped. | yes (`/api/messages` all methods `authenticateFromRequest`, inv-routes §9) | script (decoupling) | If the AMAMA host mailbox is a supported plugin transport, add `aimaestro-messages.sh send|read|forward`; otherwise document `/api/messages` as a server/UI-internal mailbox not exposed to plugins. |
| COV-06 | **Session graceful-stop / force-kill** (`POST /api/sessions/[id]/stop`, `.../kill`) are wrapped by NO script — only `restart` (via `/command`) is wrapped | LOW | `scripts/aimaestro-agent.sh:6-20` (dispatch has `restart`, no `stop`/`kill`); `scripts/agent-core.sh:434` (restart uses `/sessions/{name}/restart` or `/command`); `app/api/sessions/[id]/stop/route.ts`, `.../kill/route.ts` (inv-routes §4) | The agent CLI exposes `hibernate`, `wake`, `restart` but neither `stop` nor `kill`. `stop` and `kill` are both sudo-strict (user-only) per inv-routes §4, so an agent cannot invoke them regardless; the agent-accessible equivalent (`restart` → `/exit` via `/command`, comm-graph-gated not sudo-gated) IS wrapped. So this is a user-via-UI operation with no CLI need for plugins — minimal decoupling impact, recorded for completeness. | yes (both routes `requireSudoToken` + auth + `authorize('send-command')`, inv-routes §4) | script (decoupling) | Optional: add `aimaestro-agent.sh stop`/`kill` wrappers that pass through `AIMAESTRO_SUDO_TOKEN` and intercept the 403, matching the `delete`/`update` UX (`agent-commands.sh:691-702`). Lowest priority — these are user-only ops. |

---

## Operations enumerated as NEEDED, and their wrap status (verification table)

`wrapped=yes` ⇒ a Layer-2 script exists; `no` ⇒ gap (a finding above); `n/a` ⇒ the
operation is intentionally human/UI-only or server-internal (NOT a plugin need).

| Flow | Operation | Route | Wrapped? | Note |
|---|---|---|---|---|
| Agent lifecycle | create / show / list / resolve / delete / rename / update(task,model,tags,args) | `/api/agents[/...]` | yes | `aimaestro-agent.sh` (`:6-20`) |
| Agent lifecycle | **change title (existing agent)** | `PATCH /api/agents/[id] {governanceTitle}` | **no** | **COV-02** |
| Agent lifecycle | hibernate / wake / restart | `/api/agents/[id]/{hibernate,wake}`, `/api/sessions/{name}/{restart,command}` | yes | `aimaestro-agent.sh` |
| Agent lifecycle | export / import | `GET /api/agents/[id]`, `POST /api/agents` | yes | `aimaestro-agent.sh export/import` |
| Agent lifecycle | skills add/remove/list | `/api/agents/[id]/skills` | yes | `aimaestro-agent.sh skill` |
| Agent lifecycle | role-plugin install/uninstall | `agent-plugin.sh` (API + local `claude plugin`) | partial | mixed; inv-scripts flagged for dedicated follow-up |
| Teams | list / show / create / update / delete | `/api/teams[/id]` | yes | `aimaestro-teams.sh` (`:280-286`) |
| Teams | add-agent / remove-agent | PUT `/api/teams/[id]` (read-modify-write) | yes | `aimaestro-teams.sh` |
| Teams | set orchestrator | PUT `/api/teams/[id] {orchestratorId}` | yes | `teams update --orchestrator` (`:181`) |
| Teams | **assign/remove COS (in-place, same-host)** | `POST /api/teams/[id]/chief-of-staff` | **no** | **COV-01** (create-time `--cos` & cross-host `request --type assign-cos` covered; in-place same-host swap not) |
| Teams | batch-create-agents | `POST /api/teams/[id]/batch-create-agents` | no (minor) | no script; achievable via repeated `aimaestro-agent.sh create --team` — convenience-only gap, not listed as a finding |
| Teams | composition-check | `GET /api/teams/[id]/composition-check` | no (read) | read-only validation; not a hard plugin need — not a finding |
| Governance | whoami / list-requests | `/api/governance`, `/api/v1/governance/requests` | yes | `aimaestro-governance.sh` |
| Governance | submit request (assign-cos, remove-cos, transfer-agent, add/remove-team, create/delete/configure-agent) | `POST /api/v1/governance/requests` | yes | `request --type <T>` passthrough (`:142`); types per `cross-host-governance-service.ts:174-175` |
| Governance | approve / reject request | `/api/v1/governance/requests/[id]/{approve,reject}` | yes | `aimaestro-governance.sh approve/reject` |
| Governance | transfer list/create/resolve | `/api/governance/transfers[/...]` | yes | `aimaestro-governance.sh transfer` |
| Governance | **reachable agents (comm-graph)** | `GET /api/governance/reachable` | **no** | **COV-03** |
| Governance | set/remove MANAGER | `POST /api/governance/manager` | n/a | `enforceSystemOwner` — human-only (web UI), NOT a `GovernanceRequestType`; agents have no path by design → not a plugin coverage gap |
| Governance | set/remove governance password | `POST /api/governance/password` | n/a | `enforceSystemOwner` + sudo — human-only |
| Governance | trust / hosts mgmt | `/api/governance/trust`, `/api/hosts` | n/a | `enforceSystemOwner` — human-only |
| Sessions | session add/remove/exec | `/api/agents/[id]/session` | yes | `aimaestro-agent.sh session` |
| Sessions | send command | `POST /api/sessions/{name}/command` | yes | `aimaestro-agent.sh session command`; `aimaestro-hook.sh notify` |
| Sessions | activity update / user-input | `/api/sessions/activity/update`, `/api/sessions/me/user-input` | yes | `aimaestro-hook.sh`, `aimaestro-agent.sh session` |
| Sessions | **stop / kill** | `/api/sessions/[id]/{stop,kill}` | **no** | **COV-06** (sudo-strict = user-only; restart-via-command IS wrapped) |
| Messaging (AMP) | send / reply / inbox / read / delete / fetch / init / register / status | `/api/v1/route`, `/api/v1/messages/pending`, local FS | yes | `amp-*.sh` (note inv-scripts: local `.local` delivery bypasses server `/api/v1/route`; bare-curl auth defects on several helpers) |
| Messaging (AMAMA) | **send/forward host mailbox** | `POST /api/messages`, `/api/messages/forward` | **no** | **COV-05** (only hook GETs inbox) |
| Memory | search / write / maintain | — | n/a | **NO server route and NO script** — by design: RAG memory removed in TRDD-70a521d9 Phase 1; memory is now Claude Code's built-in (file-based `~/.claude/.../memory/`), maintained client-side. NOT a gap. (Confirmed: no `app/api/*memor*` dir; no `memory-*.sh`.) |
| Kanban (local) | create / list / move / archive task | `/api/teams/[id]/tasks[/...]` | yes | `amp-kanban-*.sh` (inv-scripts: several send no `Authorization` header) |
| Kanban (GitHub) | **create item / list / patch / delete / column-config** | `/api/teams/[id]/kanban/items[/...]`, `/kanban-config` | **no** | **COV-04** |
| AID | maestro-token / init / status | `/api/v1/auth/token`, local | yes | `aid-*.sh` |

---

## Notes that are NOT findings (verified, to forestall re-litigation)

- **Memory is correctly absent.** The task lists "memory" as a needed flow, but RAG
  memory maintenance was removed (TRDD-70a521d9 Phase 1) once Claude Code shipped
  built-in memory. There is no `app/api/*memor*` route and no `memory-*.sh` script,
  and the subconscious only retains (off-by-default) message polling. So "no memory
  script" is intended, not a coverage gap. (The project CLAUDE.md still references a
  `memory-search` skill / `memory-*.sh` — that text is stale vs the current repo,
  but it is a doc-drift issue, not a missing-wrapper finding.)
- **MANAGER assignment having no script is correct.** `POST /api/governance/manager`
  is `enforceSystemOwner` (`governance/manager/route.ts:15`) and `assign-manager` is
  not a `GovernanceRequestType` — it is deliberately a human-via-UI operation. A
  plugin has no legitimate path, so the absence of a wrapper is by design.
- **Cross-host assign-cos / remove-cos ARE covered** by the generic
  `aimaestro-governance.sh request --type assign-cos|remove-cos` passthrough
  (`:142`; implemented in `cross-host-governance-service.ts:174-175,453`). COV-01 is
  narrowly the SAME-HOST, in-place direct-route swap.

## Severity rationale

These are COVERAGE/decoupling defects, so severity tracks (a) whether the operation
is a real, current plugin/hook need and (b) how often a plugin is forced to hand-roll
the API. **None is a privilege escalation** — every underlying route's control still
holds server-side (`server_enforced` column), so a plugin bypassing the missing
script is rejected/gated exactly as a wrapped call would be. HIGH (COV-01) = a
core MANAGER/COS governance op with an actively-blocked wrapper path (PUT strips the
field); MEDIUM (COV-02/03/04) = real role-plugin needs forced to the API; LOW
(COV-05/06) = either a sudo-user-only op or a transport with a wrapped primary
alternative.
