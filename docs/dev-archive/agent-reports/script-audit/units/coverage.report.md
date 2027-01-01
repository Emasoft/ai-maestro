# UNIT: coverage — operations role-plugins + governance flows NEED but NO script wraps

**Audit target:** `~/ai-maestro` (branch `governance-rules`), READ-ONLY.
**Question:** Which API operations the role-plugins + governance flows actually
need are NOT wrapped by any CLI script — forcing a plugin/skill to call the API
directly (a violation of the "Plugin Abstraction Principle": *plugin skills MUST NOT
embed API syntax — no curl, no endpoint URLs, no header patterns; they reference the
global AI Maestro skill/script by name*, CLAUDE.md "Plugin Abstraction Principle ▸
Rules for External Plugins ▸ rule 1)? Any missing flags that force a direct call?

**Method:** Cross-checked the inventory script-map (`inv-scripts.md`) and route-map
(`inv-routes.md`) against ACTUAL source. Extracted every `/api/…` endpoint the
`scripts/*.sh` layer calls vs every `route.ts` that exists, then VERIFIED — against
the *authoritative* bundled skills (`ai-maestro-plugin` `team-governance` +
`team-kanban`, which CLAUDE.md designates as the canonical reference for governance
operations) — whether each governance/role-plugin NEED is wrapped, and whether the
server enforces the control regardless (adversarial: server_enforced=yes ⇒ the
*security* impact is MOOT and the finding is a decoupling/code-quality gap, not a
hole).

**Layer tags:** L1 = closed by future code-signing / scan-before-execute (a script
*shape* problem). L2 = server-authority, must be solid NOW. A pure **decoupling
violation** (skill embeds curl because no wrapper exists) is fundamentally an
**L1-class** concern: the *content* of the skill/script is the issue, the server
still enforces auth at the boundary — so these do NOT weaken the L2 boundary, but
they DO defeat the abstraction layer the project mandates and (COV-01/02) ship
*broken* curl that 401s. They are real findings the unit explicitly asks for, tagged
honestly with their server-enforcement status.

---

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| COV-01 | `team-governance` skill embeds raw `curl` for team CRUD + COS-assign because there is **no `chief-of-staff` script verb** — and the curls carry NO `Authorization`, so they 401 | HIGH | skill: `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.7.3/skills/team-governance/SKILL.md:5,38,41,46-72`; route: `app/api/teams/[id]/chief-of-staff/route.ts:26`; wrapper gap: `scripts/aimaestro-teams.sh:280-286` (verbs = list/show/create/update/delete/add-agent/remove-agent only) | The canonical governance skill `allowed-tools: "Bash(curl:*) …"` and hand-rolls `curl -s -X POST .../api/teams/<id>/chief-of-staff -H "X-Agent-Id: <id>" -d '{...,"password":...}'` (L55-59) and `curl … /api/teams … -H X-Agent-Id …` (L46-51). `aimaestro-teams.sh` has NO `chief-of-staff`/`assign-cos` verb (only `--cos` at *create* time, `:142`). So standalone COS-(re)assignment can ONLY be done by direct curl = decoupling violation. Worse: every curl sends `X-Agent-Id` but **no `Authorization: Bearer`** (verified: zero `Authorization`/`Bearer` tokens in the file) — `agent-auth.ts:87-91` rejects `X-Agent-Id` without `Authorization` with **401**, so the documented snippet is also non-functional for an agent. | yes — route `enforceAuth` (`chief-of-staff/route.ts:26`) + `verifyPassword`/`getManagerId` (`:3`); `agent-auth.ts:87-91` 401s the header-only call | L1 (decoupling: skill content embeds API syntax; boundary holds) | Add `aimaestro-teams.sh chief-of-staff <team> <cos-agent>` (wrap `POST /api/teams/[id]/chief-of-staff`, password as a flag prompted at call-time) and `team-governance broadcast` (loop wrapper). Rewrite the skill to call those verbs, deleting all embedded curl. |
| COV-02 | `team-governance` broadcast loop curls `/api/agents/{id}` with NO auth, and there is **no group/broadcast wrapper** — `/api/groups/*` is wrapped by ZERO scripts | MEDIUM | skill: `…/team-governance/SKILL.md:65-72`; scripts: `grep '/api/groups' scripts/*.sh` → NONE; route: `app/api/groups/[id]/notify/route.ts` (`enforceAuth`+`authenticateFromRequest`, per `inv-routes.md §10`) | The skill's "Broadcasts" step loops `curl -s http://localhost:23000/api/agents/$AID -o "$AGENT_FILE"` (L69) with no `Authorization`, then `amp-send`. There is no wrapper for team broadcast, and the entire Groups subsystem (`GET/POST /api/groups`, `…/notify`, `…/subscribe`) — the project's designated "broadcast to a collection of agents" mechanism (CLAUDE.md "Groups Feature") — has **no `amp-*`/`aimaestro-*` script**, so any agent flow that broadcasts must curl `/api/groups/{id}/notify` directly. | yes — `groups/[id]/notify` `enforceAuth`+`authenticateFromRequest` (`inv-routes.md §10`); bare `curl /api/agents/$AID` 401s (no localhost exemption, `middleware.ts:34-46`) | L1 (decoupling + under-auth in shipped skill; server enforces) | Ship `aimaestro-groups.sh` (list/create/subscribe/unsubscribe/notify) routed through `get_auth_args`; rewrite the skill's broadcast block to call it. |
| COV-03 | `team-kanban` skill curls EVERY kanban op directly — `amp-kanban-*.sh` wrappers EXIST but the canonical skill ignores them, and `kanban-config` has NO wrapper | HIGH | skill: `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/2.7.3/skills/team-kanban/SKILL.md:5,33-49,108-114`; existing-but-unused wrappers: `scripts/amp-kanban-create-task.sh`, `amp-kanban-list.sh`, `amp-kanban-move.sh`, `amp-kanban-archive.sh`; config gap: route `app/api/teams/[id]/kanban-config/route.ts:28,49`, no script | The kanban skill `allowed-tools: "Bash(curl:*) …"` and documents `POST/GET/PUT/DELETE /api/teams/{id}/tasks` (L33-36, 45-49) and `GET/PUT /api/teams/{id}/kanban-config` (L38, 49, 112-113) as raw curl. Verified the skill mentions `amp-kanban` **zero times** (only `kanban-sync.py` for GitHub sync, L39) — so the four shipped task wrappers are bypassed entirely (decoupling), AND `kanban-config` has no wrapper at all (forced direct call). ORCHESTRATOR/COS kanban management is a core governance flow (CLAUDE.md "Team Meeting Architecture", role-plugin kanban skills). | yes — `kanban-config` GET/PUT `authenticateFromRequest` (`kanban-config/route.ts:28,49`); task routes `authenticateFromRequest` (`inv-routes.md §5`) | L1 (decoupling: skill embeds curl, ignores existing wrappers; boundary holds). NB the existing `amp-kanban-*.sh` send NO `Authorization` header (`inv-scripts.md:111-114` "bare curl") — fixing those is the related under-auth task | Add `aimaestro-teams.sh kanban-config get/set <team>`; route the existing `amp-kanban-*.sh` through `get_auth_args`; rewrite the kanban skill to call the wrappers, deleting all embedded curl + endpoint tables. |
| COV-04 | `composition-check` (R12 team-staffing gate) has NO script wrapper AND no handler auth — ARCHITECT must curl it directly | MEDIUM | route: `app/api/teams/[id]/composition-check/route.ts:11-40` (handler has NO `enforceAuth`/`authenticateFromRequest`); no script: `grep composition-check scripts/*.sh` → only help-text/flag mentions (`agent-commands.sh:391`, `aimaestro-teams.sh:105`), zero endpoint calls | `export async function GET(_request, {params})` (`:11`) reads `getTeam`/`getAgent` and returns missing R12 titles with **zero authentication** — relies solely on the middleware shape-check (same posture as `GET /api/sessions`, `inv-routes.md §4`). ARCHITECT's "verify minimum team composition" flow (CLAUDE.md "Team Staffing Workflow"; R12) has no wrapper, forcing a direct call. | partial — handler has NO crypto auth; only middleware shape-check gates it (a forged-cookie-shape caller reads team composition). Read-only metadata, no mutation/escalation. | L2 (a real *missing* handler-auth gap, like the `GET /api/sessions` finding) **and** L1 (no wrapper ⇒ decoupling) | Add handler `authenticateFromRequest` to match every other `teams/[id]/*` route; add `aimaestro-teams.sh composition-check <team>` wrapper. |
| COV-05 | Team `documents` sharing (COS/ARCHITECT flow) and `batch-create-agents` (team staffing) have NO script wrapper — forced direct curl | LOW | routes: `app/api/teams/[id]/documents/route.ts:24,47` (`authenticateFromRequest`), `app/api/teams/[id]/batch-create-agents` (`authenticateFromRequest`+buildAuthContext, `inv-routes.md §5`); no script: `grep -E 'documents\|batch-create-agents' scripts/*.sh` → none (only `agent-commands.sh:391` help text) | `GET/POST/PUT/DELETE /api/teams/{id}/documents[/docId]` and `POST /api/teams/{id}/batch-create-agents` are governance flows (team doc-sharing per CLAUDE.md `~/.aimaestro/teams/…documents`; COS team-staffing batch). Neither `aimaestro-teams.sh` nor any `amp-*` script wraps them, so any agent/skill performing these must embed curl. | yes — `documents` `authenticateFromRequest` (`:24,47`); `batch-create-agents` auth+buildAuthContext (`inv-routes.md §5`) | L1 (decoupling; boundary holds) | Add `aimaestro-teams.sh documents …` and `aimaestro-teams.sh batch-create-agents …` verbs; or explicitly scope these as UI-only and remove from any agent-facing skill. |
| COV-06 | Role-plugin lifecycle (`/api/agents/role-plugins/{install,status,required,sync-defaults}`) has NO API wrapper — `agent-plugin.sh` does it via LOCAL `claude plugin install`, bypassing the server pipeline entirely | HIGH | route: `app/api/agents/role-plugins/install/route.ts:22,27,91,95` (`requireSudoToken`+`requireAuth`); no API wrapper: `grep role-plugins/install scripts/*.sh` → NONE; local-CLI path: `scripts/agent-plugin.sh:183` `run_claude_command "$agent_dir" plugin install "$plugin" --scope "$scope"`, `:314` `claude plugin uninstall …` | The ONLY agent-facing tool for installing a role-plugin (`agent-plugin.sh plugin install`) shells out to the **local `claude plugin install` CLI on disk** (`:183`), NOT the server route. The server route `POST /api/agents/role-plugins/install` is **sudo-gated** (`requireSudoToken`, `:22`) ⇒ user-only ⇒ an agent CANNOT drive it. So role-plugin install/uninstall by an agent NECESSARILY bypasses the ChangeTitle/ChangePlugin pipeline gates (`gate0Auth`, compatibility checks, R17 core-plugin enforcement). This is the inverse of a coverage gap: not "forced to curl" but "no API path is reachable, so the wrapper bypasses the API". For the coverage question: there is no agent-usable API wrapper, and the server route is intentionally user-only — so role-plugin install is *designed* to be UI/sudo-only and the script's local-CLI behavior is an out-of-band bypass (a `bypass`-unit concern, flagged here for cross-reference). | partial — the API route IS server-enforced (sudo+auth, user-only); but `agent-plugin.sh` never touches it (local `claude plugin install` has NO server boundary). So the *API* is enforced; the *agent-facing action* is unguarded. | L2 (the local-CLI path defeats the server pipeline; the boundary that should gate role-plugin install is not on the agent's path) **and** L1 | Either: route `agent-plugin.sh plugin install/uninstall` through `POST/DELETE /api/agents/role-plugins/install` (and decide sudo policy for agents), OR explicitly document role-plugin install as UI-only and remove the local-CLI verb from the agent-facing CLI. Cross-ref the `bypass` unit. |
| COV-07 | `/api/agents/role-plugins/status` + `/required` (read-only role-plugin introspection ARCHITECT/COS need) have no wrapper | LOW | routes exist (`app/api/agents/role-plugins/status`, `/required`); no script: `grep -E 'role-plugins/(status\|required)' scripts/*.sh` → NONE | An ARCHITECT/COS deciding which role-plugin satisfies a title (the N:1 compatibility model, CLAUDE.md "Role-Plugin Compatibility") would query `role-plugins/status`/`required`, but no script wraps them, forcing direct curl in any agent flow that needs the data. | unknown — read-only; route auth not re-verified this unit (flag) | L1 (decoupling) | Add read verbs to `aimaestro-agent.sh` (e.g. `role-plugin status <agent>`) routed through `get_auth_args`. |
| COV-08 | The under-authenticated AMP team/repo/kanban helpers ARE the wrapper, but send no `Authorization` — so the operations they "cover" are effectively NOT covered for an agent (forced fallback to authed direct curl) | MEDIUM | `scripts/amp-kanban-create-task.sh`, `amp-kanban-list.sh`, `amp-kanban-move.sh`, `amp-kanban-archive.sh`, `amp-create-repo.sh`, `amp-team-members.sh`, `amp-project-*.sh`, `amp-list-local-repos.sh` (all per `inv-scripts.md:104-117` issue bare `curl -sf` to `/api/teams/*` & `/api/agents/*` with NO `Authorization`) | These scripts NOMINALLY wrap kanban/repo/team-member reads+writes, but because they attach no `Authorization` header and `middleware.ts:34-46` has no localhost exemption, the calls 401/403 for an agent (no cookie). So in practice the agent CANNOT use them and must either curl directly with `get_auth_args` (decoupling) or the operation is unavailable. The "coverage" is illusory. | yes (route side) — the server enforces auth (`authenticateFromRequest` on `tasks`/`repos`), so the bare calls fail closed; the gap is the scripts being mis-wired, not the boundary | L1 (script content under-auth; boundary holds) | Route all listed helpers through `shell-helpers/common.sh::get_auth_args` (Bearer `AID_AUTH`) so the wrappers actually work — then skills can stop curling directly. |

---

## What is correctly covered / moot (NOT findings)

- **Agent lifecycle** (create/show/list/delete/rename/wake/hibernate/restart/session/skill add-remove) — fully wrapped by `aimaestro-agent.sh` + modules; server-enforced (`inv-scripts.md §aimaestro-agent.sh`). No coverage gap.
- **Governance request submit/approve/reject + transfers** — wrapped by `aimaestro-governance.sh`; server-enforced (`inv-routes.md §6, §7`). No gap.
- **AMP messaging (send/reply/inbox/read/fetch/register)** — wrapped by `amp-*.sh`; `/api/v1/route` Ed25519+comm-graph enforced (`inv-routes.md §8`). No gap.
- **AID token exchange** — `aid-maestro-token.sh` → `/api/v1/auth/token`, Ed25519 PoP enforced (`inv-auth.md §1`). No gap.
- **`/api/auth/sudo-password` has no MINTING wrapper** — CORRECT and intentional, NOT a gap: agents must not mint sudo tokens (the three scripts only PASS THROUGH `AIMAESTRO_SUDO_TOKEN`, `inv-scripts.md:12`). Strict routes are user-only by design.
- **Team task CRUD** — `amp-kanban-*.sh` wrappers exist (their *under-auth* is COV-08; their *non-use by the skill* is COV-03).

---

## Cross-cutting conclusion (coverage)

The dominant coverage gap is **the governance/kanban skills curl the API directly
instead of using scripts** — sometimes because no wrapper exists (`chief-of-staff`,
`kanban-config`, `composition-check`, `documents`, `batch-create-agents`, Groups
broadcast: COV-01/02/03/04/05), sometimes because the wrapper exists but is bypassed
and/or under-authenticated (`amp-kanban-*`: COV-03/08). Per the project's **Plugin
Abstraction Principle** (CLAUDE.md), every one of these embedded `curl` blocks in the
bundled `team-governance` / `team-kanban` skills is a decoupling violation — and two
of them (COV-01 header-only call, COV-02/08 no-`Authorization` calls) are also
**shipped-broken** (they 401 against the auth-enforcing server, which has no localhost
exemption — `middleware.ts:34-46`).

**Security-wise these are MOOT (L1):** the server boundary holds for every mutating
operation (auth + RBAC + sudo are server-derived, never script/header-supplied —
`inv-auth.md`), so a decoupled/forged curl cannot escalate. The two genuine
**L2** items are COV-04 (`composition-check` handler has no crypto auth — a real
missing-auth gap mirroring `GET /api/sessions`) and COV-06 (role-plugin install runs
via local `claude plugin install`, entirely off the server pipeline — a bypass that
defeats the gate that *should* govern role-plugin install; cross-ref the `bypass`
unit). Everything else is a code-quality / abstraction-layer defect: add the missing
`aimaestro-teams.sh`/`aimaestro-groups.sh` verbs, wire every wrapper through
`get_auth_args`, and rewrite the two bundled skills to call wrappers instead of
embedding endpoint URLs + curl.
