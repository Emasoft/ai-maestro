# Unit Audit — team/kanban/repo `amp-*.sh` scripts

**Unit:** `scripts/amp-kanban-{create-task,list,move,archive}.sh` +
`scripts/amp-{team-members,task-blocked,task-done,project-info,project-repos}.sh` +
`scripts/amp-{create-repo,clone-repo,list-local-repos}.sh`
**Date:** 2026-06-16 · **Branch:** governance-rules · READ-ONLY audit.
**Premise:** the scripts (`~/.local/bin`, user-writable PATH) are UNTRUSTED. The SERVER
(`app/api/**` + `lib/` + `services/`) is the only real boundary. An agent can bypass any
script and `curl` the API directly with its `AID_AUTH`. A finding is REAL only if a concrete
server-side gap exists; if the server enforces the control regardless of the script, it is
`server_enforced=yes` and MOOT.

## Audit question (per the unit brief)
*"…whether any team/task mutation trusts a client-supplied actor/team/role instead of the
authenticated caller."* — **ANSWER: NO.** Every team/task/repo route resolves the actor's
identity server-side from the verified token (`auth.agentId`), refuses a spoofed
`requestingAgentId`, and authorizes via a server-side team ACL (`checkTeamAccess`) that reads
the title/membership from the registry — never from the request body/header. The `--id`/
`--team`/`assignee`/role values a script supplies are at most *target selectors*, never the
authority. The dominant verdict is `server_enforced=yes`.

## Scope facts verified in source

- **None of the 12 unit scripts attach ANY auth.** They `source amp-helper.sh`
  (`amp-kanban-create-task.sh:34`, etc.), which has **no `AID_AUTH`/`get_auth_args`
  injection** — its only `Authorization: Bearer` uses (`amp-helper.sh:1777,1828,1854,2014`)
  are the AMP *provider* API (`/api/v1/register|route|messages/pending`) signed with the AMP
  `api_key`, NOT the REST `/api/teams/*` & `/api/agents/*` calls these scripts make. Contrast
  `shell-helpers/common.sh:370-402` which DOES inject `AID_AUTH` (SCEN-022 BUG-001) — but the
  `amp-*` scripts do not source it. Grep for `AID_AUTH|Bearer|Authorization|get_auth_args`
  across all 12 scripts returns **zero hits**.
- **Every REST call in this unit is bare `curl`** (`amp-kanban-create-task.sh:189`,
  `amp-kanban-list.sh:157`, `amp-kanban-move.sh:133`, `amp-kanban-archive.sh:120`,
  `amp-create-repo.sh:116`, `amp-project-repos.sh:67`, `amp-project-info.sh:69`,
  `amp-team-members.sh:67/75`, `amp-task-blocked.sh:79/85/92`, `amp-clone-repo.sh:101`).
- **`--id <uuid>` sets `CLAUDE_AGENT_ID`** (each script's pre-source loop, e.g.
  `amp-kanban-create-task.sh:22-30`), which `amp-helper.sh:133-136` turns into the LOCAL
  `AMP_DIR` path. For the kanban/team REST scripts this only selects the *team-resolution
  target* (`GET /api/agents/$CLAUDE_AGENT_ID → .agent.teamId`); it is NOT an authority claim
  to the server.
- **The server boundary holds with no localhost exemption.** `middleware.ts:34-46` whitelists
  only auth-bootstrap + `v1/health|info|register`; `/api/teams/*` & `/api/agents/*` are NOT
  whitelisted, so a bare curl (no cookie, no Bearer) is rejected 401 at
  `middleware.ts:109-118` before any handler runs.

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| TK-01 | Task mutations do NOT trust a client-supplied actor/team/role (the brief's core question) | INFO (no vuln) | `app/api/teams/[id]/tasks/route.ts:32-36,65-69,100`; `app/api/teams/[id]/tasks/[taskId]/route.ts:38-42,75,100-107`; `services/teams-service.ts:828-835,892-899,956-964`; `lib/team-acl.ts:54-103` | Each task route calls `authenticateFromRequest` (fail-closed on `auth.error`), sets `requestingAgentId = auth.agentId` (server-derived, never from body), and the service runs `rejectMismatchedRequestingAgentId` + `checkTeamAccess`. Title/membership come from the registry (`isManager`/`isOrchestrator`/`team.chiefOfStaffId`/`team.agentIds`), not the request. | **yes** | L2 | None — control is correct. Documented to close the audit question. |
| TK-02 | `requestingAgentId` spoof is refused server-side | INFO (no vuln) | `services/teams-service.ts:61-75` (`rejectMismatchedRequestingAgentId`) | If a caller sends `requestingAgentId` ≠ `authContext.agentId` (and not system-owner) → 403 "Spoofing the requestingAgentId field is not permitted." System-owner exempt, reachable only via a verified `aim_session` cookie (`lib/agent-auth.ts:54-83`), not an agent token. | **yes** | L2 | None. |
| TK-03 | Cross-team task access blocked by server ACL | INFO (no vuln) | `lib/team-acl.ts:60-102` | Non-member, non-MANAGER, non-(this-team's COS/ORCH) agent → 403 "you are not a member of this team". The pre-2026-05-06 "missing header = trust" shortcut (LIB2-CRIT-02) is removed (`team-acl.ts:64-71`). A malicious script presenting its own valid token to another team's `/tasks` is denied. | **yes** | L2 | None. |
| TK-04 | `POST /api/teams/[id]/repos` omits the team ACL check that GET enforces | LOW (latent) | `app/api/teams/[id]/repos/route.ts:52-84` (POST: auth at 60-61, **no `checkTeamAccess`**) vs GET at 23-29 (`checkTeamAccess`) | POST authenticates identity but never calls `checkTeamAccess`. Today inert: the handler is a **501 stub** that persists nothing (lines 80-83, `registered:false, stub:true`). But the TODO at 80-82 ("add updateTeam(...repos...)") would, if implemented as-is, let ANY authenticated agent (incl. a non-member) register a repo URL with ANY team — the GET path already shows the correct pattern. `amp-create-repo.sh:116` posts here with bare curl. | partial (auth yes; **ACL missing**; write is a no-op today) | L2 | When implementing the TODO, add `checkTeamAccess({teamId:id, requestingAgentId:auth.agentId, authContext:buildAuthContext(auth)})` → 403 on deny, mirroring GET (line 28), BEFORE any persistent write. |
| TK-05 | Destructive task ops (move/archive) are not sudo-gated — governed by team-membership ACL only | LOW (advisory) | `security-registry.json:32-33` (only `DELETE_/PUT_ /api/teams/[id]` strict); `app/api/teams/[id]/tasks/[taskId]/route.ts:26-112` (no `requireSudoToken`) | `amp-kanban-move.sh` (PUT task) and `amp-kanban-archive.sh` (DELETE task) hit non-strict routes — no `X-Sudo-Token`. Any server-verified team member can move/delete a task. This is a deliberate "routine within-team work" choice (contrast team DELETE/PUT which ARE strict), but a DELETE of a kanban card is destructive and sits outside the sudo regime. | yes (ACL-gated, not sudo-gated) | L2 | Accept as designed, OR if task deletion is considered destructive enough, add `DELETE_/api/teams/[id]/tasks/[taskId]` to `security-registry.json` + a `requireSudoToken` call in the DELETE handler. Advisory only — not an escalation. |
| TK-06 | Unit scripts send no auth → mutating calls 401 server-side (under-authentication, not over-trust) | LOW (functional/correctness) | `amp-kanban-create-task.sh:189`; `amp-kanban-move.sh:133`; `amp-kanban-archive.sh:120`; `amp-create-repo.sh:116`; helper has no AID_AUTH (grep ∅) | The scripts attach no `Authorization`. With no localhost exemption (`middleware.ts:109-118`), an agent (no cookie) is rejected 401 before the handler. The control HOLDS server-side; the scripts are simply mis-wired vs `aimaestro-*.sh` which route through `common.sh`'s `get_auth_args`. No security gap — a *non-functional* path for agents, and a hardening fix. | **yes** (server rejects) | L2 (server-correct) / L1 (script wiring) | Route these scripts' curls through `get_auth_args`/`AID_AUTH` (as `shell-helpers/common.sh:382-402` does) so they work for agent callers AND fail closed identically. |
| TK-07 | `amp-task-blocked.sh` / `amp-task-done.sh` notify the orchestrator via SIGNED amp-send; `--id` cannot forge the sender | INFO (no vuln) | `amp-task-blocked.sh:62-94`, `amp-task-done.sh:62-94` (resolve ORCH via bare curl, then `amp-send.sh`) | The orchestrator-resolution GETs are bare/unauth (would 401 for agents), but the actual notification goes through `amp-send.sh` → `POST /api/v1/route`, where the sender title is registry-derived from the authenticated id / Ed25519-attested (per inv-auth §"comm graph"). `--id` selects which local AMP keypair signs; it cannot impersonate a different agent to the server's `validateMessageRoute`. | **yes** | L2 | None (the resolution-GET under-auth is the same TK-06 class). |
| TK-08 | GET reads (list/team-members/project-info/project-repos) are ACL-gated server-side | INFO (no vuln) | `app/api/teams/[id]/tasks/route.ts:32-48` (list→`listTeamTasks`→`checkTeamAccess` at `teams-service.ts:726`); `app/api/teams/[id]/route.ts:58-66`→`getTeamById`→`checkTeamAccess` (`teams-service.ts:428-437`); `app/api/teams/[id]/repos/route.ts:23-29` | Every GET the unit's read scripts hit re-derives identity and runs `checkTeamAccess`. A non-member cannot list another team's tasks/members/repos. (Scripts send bare curl → 401 for agents anyway; same TK-06 wiring class.) | **yes** | L2 | None. |
| TK-09 | `amp_resolve_agent_id` is referenced but never defined (broken helper) | LOW (bug, not security) | `amp-project-repos.sh:59`, `amp-project-info.sh:60`, `amp-team-members.sh:59` call `$(amp_resolve_agent_id)`; grep for its definition across `scripts/` returns **zero** | When `--id`/`CLAUDE_AGENT_ID` is unset these three scripts invoke an undefined function → "command not found", `AGENT_ID` empty, then the bare-curl `GET /api/agents/` 404s. No security impact (no escalation, fails toward no-access), purely a correctness defect. | n/a (client-only) | L1 | Define `amp_resolve_agent_id` in `amp-helper.sh` (resolve via `CLAUDE_AGENT_NAME`/tmux→index like the `AMP_DIR` block at `amp-helper.sh:138-159`), or drop the fallback. |

## Cross-cutting conclusion for this unit

- **The brief's question is answered NO.** No team/task/repo mutation trusts a client-supplied
  actor/team/role. Identity = `auth.agentId` (server-derived); spoofed `requestingAgentId`
  is refused (`teams-service.ts:61-75`); authority = server-side `checkTeamAccess`
  (`lib/team-acl.ts:54-103`) reading title/membership from the registry. `assignee`, `--team`,
  `--id` are target selectors, not authority. **server_enforced=yes** across TK-01/02/03/07/08.
- **One latent L2 gap (TK-04):** `POST /api/teams/[id]/repos` lacks the `checkTeamAccess` its
  GET sibling has. Not exploitable today (501 stub, no write), but the route's own TODO would
  ship a cross-team write authz hole if implemented without adding the ACL. Worth fixing now so
  the guard exists before the write is wired.
- **One design-note (TK-05):** task move/delete are normal-auth (team-ACL), not sudo — a
  destructive DELETE-card path outside the sudo regime. Advisory.
- **The scripts are under-authenticated, not over-trusting (TK-06):** they attach no
  `AID_AUTH`, so their mutating calls are *rejected* 401 by the server (no localhost
  exemption, `middleware.ts:109-118`). The fix is hardening/correctness (wire `get_auth_args`),
  not a vulnerability — the server already fails closed.

No CRITICAL or HIGH findings in this unit. TK-04 (LOW, latent L2) is the only item that becomes
a real authz gap if the repos-POST TODO is implemented without porting GET's `checkTeamAccess`.
