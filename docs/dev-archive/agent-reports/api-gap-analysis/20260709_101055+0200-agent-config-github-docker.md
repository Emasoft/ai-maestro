# API gap analysis — agent full config, GitHub repo, Docker detection

## 1. Full agent config in one call

EXISTS: `app/api/agents/[id]/route.ts:12-37` (`GET`) → `services/agents-core-service.ts:635-652` (`getAgentById`).
Returns `{ agent: sanitized }` where `sanitized = {...agent}` with only `metadata.sessionSecretHash` stripped.
Since the service spreads the FULL `Agent` record (`types/agent.ts:182-289`), the response includes:
- `name`, `label`, `avatar` (agent.ts:184-187)
- `governanceTitle` (agent.ts:218)
- `program` + `programArgs` (agent.ts:207,210) — the launch string, see item 2
- `workingDirectory` (agent.ts:193)
- `ampIdentity` (agent.ts:190, shape at agent.ts:27-45: fingerprint, publicKeyHex, ampAddress, tenant) — this is the AMP identity, NOT the separate AID Ed25519/WebAuthn identity (see below)
- `hooks: Record<string,string>` (agent.ts:248)
- `status`, `createdAt`, `lastActive`, `sessions[]`
- `githubRepo` (agent.ts:274) — but see item 4, only populated for MAINTAINER-title agents
- `roleMissing`, `corePluginMissing`, `ampIdentityMissing`, `deletedAt`

MISSING: a distinct **AID** field (the Agent Identity / Ed25519+WebAuthn cryptographic system referenced in CLAUDE.md, separate from AMP). Grep of `types/agent.ts` shows no `aid` field on the `Agent` interface — AID lives in `lib/aid-token.ts`, `lib/aid-nonce.ts`, `lib/aid-ledger-authority.ts`, `lib/agent-auth.ts`, keyed by per-agent key files under `~/.aimaestro/agents/<id>/keys/`. There is no API surface returning an agent's AID public key/fingerprint alongside its config — only the AMP identity is exposed.

## 2. Launch string (program + programArgs)

EXISTS as a **live field on the Agent record**, not a separate history API:
- `types/agent.ts:210` — `programArgs?: string // CLI arguments passed to the program on launch (e.g., "--continue --chrome")`, stored alongside `program` (agent.ts:207).
- Both are part of `CHANGEABLE_FIELDS` in `services/agents-core-service.ts:684-692` (mutated via `ChangeCLIArgs`/`ChangeClient` pipelines, sudo-gated per `app/api/agents/[id]/route.ts:64-123`).
- Returned by `GET /api/agents/[id]` (item 1) since it's a plain Agent field.

EXISTS (secondary, append-only, NOT API-exposed): `lib/session-history.ts:19-59` `SessionHistoryEntry` interface and `recordSessionPairing()` also persist `program`/`programArgs` per tmux-session pairing event (agent.ts comment: "the revivable-orphan dataset"). `lookupSessionAgent()` / `lookupSessionAgents()` (session-history.ts:96,104) read it back.

MISSING: no API route consumes `session-history.ts` (`grep -rln "session-history" app/api` → empty). So there is no endpoint to fetch the **launch-string HISTORY** (past programArgs across relaunches) — only the CURRENT value via the agent record.

## 3. Team membership for an agent

EXISTS (boolean only): `lib/team-registry.ts:539-546` `isAgentInAnyTeam(agentId): boolean` — checks `t.agentIds.includes(agentId) || t.chiefOfStaffId === agentId || t.orchestratorId === agentId` across all teams. Used only by the wake guard, not exposed as an API route.

EXISTS (forward lookup only): `app/api/teams/[id]/route.ts` (via `services/teams-service.ts:521` `getTeamById`) returns one team's full record including `agentIds`, `chiefOfStaffId`, `orchestratorId`. `GET /api/teams` (`app/api/teams/route.ts`) lists all teams (`services/teams-service.ts:235` `listAllTeams`).

MISSING: no reverse-lookup API `GET /api/agents/[id]/teams` (or a `?agentId=` filter on `/api/teams`) that returns the actual team object(s) an agent belongs to. `app/api/teams/route.ts` request body only accepts `agentIds` for filtering agents INTO a team on create (line 18), not the reverse. A caller today must `GET /api/teams`, then filter client-side by `agentIds.includes(id)` — there is no server-side helper returning the resolved Team object(s) for a given agent id, only the boolean `isAgentInAnyTeam`.

## 4. GitHub repo associated with an agent

EXISTS, in THREE separate places with different semantics — no single unified field/API:

a) **Stored field, MAINTAINER-only**: `types/agent.ts:274` `githubRepo?: string // Format: 'owner/repo'. Required when governanceTitle === 'maintainer'. Immutable once set.` Set via `services/element-management-service.ts:1990-1991,2303-2312` (Gate 9a, R19.2 — required + uniqueness-checked only when assigning the MAINTAINER title). Returned by `GET /api/agents/[id]` since it's a plain Agent field, but for non-MAINTAINER agents this field is simply absent/unset — no repo association is tracked.

b) **Computed, folder-browse enrichment (Wizard prefill only)**: `app/api/agents/folders/route.ts:130-155` — when browsing a candidate working-directory path, reads `.git/config` (handling `.git`-as-file for submodules/linked worktrees) and regexes out `owner/repo` from a `github.com` remote URL. This is a **directory-browsing side effect**, not an agent-id-keyed lookup — it only enriches the currently-browsed path, and is not tied to any existing agent's id.

c) **Full repo scan, agent-id-keyed**: `app/api/agents/[id]/repos/route.ts:1-93` (`GET /api/agents/[id]/repos`) — scans the agent's `workingDirectory` up to 3 levels deep for `.git` dirs and returns `{ repos: [{path, name, remote, branch, dirty}] }` per repo (remote via `git remote get-url origin`, not restricted to GitHub). Auth: agent may only enumerate its own repos, the web UI (no agentId) may enumerate any (line 12-20).
   Companion: `services/agents-repos-service.ts:98-131` `listRepos(agentIdOrName)` merges `agent.tools.repositories` (`types/agent.ts:331`, `Repository[]` shape at 343-352, includes `remoteUrl`) with a live-detected repo from the working directory — but **no API route wires this function** (`grep -rln "agents-repos-service" app/api` → empty; only `updateRepos`/`removeRepo` exist alongside it, also apparently unrouted). This appears to be dead/unwired service code — confirm before use.

MISSING: no single field/endpoint answers "what GitHub repo is agent X working on" uniformly for non-MAINTAINER agents — a caller must call `/api/agents/[id]/repos` and infer from the `remote` URL(s) returned (which are raw git remote URLs, not normalized `owner/repo`, and not filtered to `github.com`).

## 5. Docker detection

MISSING (in the specific sense asked — "is this agent's local repo clone run inside a Docker dev container"): No code anywhere in `services/`, `lib/`, `app/api/`, `types/` parses `docker-compose.yml`/`docker-compose.yaml`/`Dockerfile` presence in a repo/working-directory to determine if the REPO uses Docker for local dev (`grep -rln "docker-compose\|Dockerfile"` across those four trees → zero matches).

EXISTS but different semantics — **the AGENT ITSELF running inside Docker** (agent-as-container, not repo-uses-docker):
- `services/agents-docker-service.ts:1-282` `createDockerAgent()` — creates a brand-new agent whose Claude Code process runs inside a fresh `docker run` container (mounts `workingDirectory` at `/workspace`, picks a free host port 23001-23100, image `ai-maestro-agent:latest`). Routed by `app/api/agents/docker/create/route.ts`.
- `types/agent.ts:293-315` `AgentDeployment.cloud` — `provider: 'local-container'`, `containerName`, `websocketUrl`, `healthCheckUrl`, `status: 'running'|'stopped'|...` — persisted on `agent.deployment.cloud` after `createDockerAgent()` succeeds (agents-docker-service.ts:238-252). This IS returned via `GET /api/agents/[id]` (item 1) as part of the plain Agent record, so "is this agent running in a docker container" is answerable via `agent.deployment.type === 'cloud' && agent.deployment.cloud?.provider === 'local-container'`.
- `app/api/docker/info/route.ts` + `services/config-service.ts` `getDockerInfo()` — host-level "is Docker available at all" check, not agent- or repo-specific.

Net: the app can tell you an agent's OWN process is containerized (agent-as-container use case), but has NO mechanism to detect that a repo an agent is working on has its own docker-compose/Dockerfile-based dev environment.

## 6. Agent's pending tasks / TRDDs

EXISTS, team-scoped only: `lib/task-registry.ts:69` `loadTasks(teamId)`, `:152` `createTask()`, `:240` `getTask(teamId, taskId)`, `:248` `updateTask()`. Each `Task` carries `assigneeAgentId?: string | null` (task-registry.ts:156,204,252 — resolved to agent label/avatar at lines 122-147). Routed by `app/api/teams/[id]/tasks/route.ts` and `app/api/teams/[id]/tasks/[taskId]/route.ts` — both keyed by **team id**, requiring the caller to already know which team(s) the agent is in (compounding item 3's gap) and then filter client-side by `assigneeAgentId === id`.

MISSING: no `GET /api/agents/[id]/tasks` (or any cross-team aggregation) that returns "every task assigned to agent X across all teams it belongs to" in one call. Also out of API scope entirely: TRDD design-doc tasks (`design/tasks/TRDD-*.md`, per project CLAUDE.md's TRDD system) are file-based (`findtrdd.py`/grep), not backed by any app API — no endpoint links an agent id to its assigned TRDDs.

---

**Tally: 3 exist (fully) / 3 partially-exist-with-gaps counted as MISSING for the specific unified capability asked**

Strict per-checklist-item verdict:
1. Full agent config — **EXISTS** (comprehensive; AID field is the one gap noted inline)
2. Launch string — **EXISTS** (current value; history is unexposed)
3. Team membership reverse-lookup — **MISSING** (only boolean helper + forward-by-team-id API exist)
4. GitHub repo per agent — **MISSING** (three fragmented mechanisms, none unified/normalized for non-MAINTAINER agents)
5. Docker-for-repo detection — **MISSING** (only agent-as-container and host-docker-available exist)
6. Agent → pending tasks reverse-lookup — **MISSING** (team-scoped only, no agent-id endpoint, no TRDD linkage)

**1 exist / 5 missing** (counting each checklist item as a single pass/fail on the specific capability requested).
