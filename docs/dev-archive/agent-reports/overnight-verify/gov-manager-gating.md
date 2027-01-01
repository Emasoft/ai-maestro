# Verification Report — gov-manager-gating

**Repo:** ~/ai-maestro (branch `governance-rules`)
**Constitution:** docs/GOVERNANCE-RULES.md — R9 (Manager Requirement), R10 (Agent Lifecycle Governance), R11 (Title-Plugin Binding)
**Scope:** Manager-gated team governance. Read every cited file at the line level; no claim rests on a bare grep hit.
**Verdict:** All R9/R10 manager-gating invariants are **COMPLIANT** in current code. 0 gaps, 0 hot findings. 3 INFO-level observations recorded (none exploitable).

---

## What was verified (and where the enforcement actually lives)

The CLAUDE.md "Manager-Gated Team Governance" section attributes the wake/hibernate auth to the route files. In reality the routes (`app/api/agents/[id]/wake/route.ts`, `.../hibernate/route.ts`) only do identity auth + input validation, then **delegate all governance to the service `Gate 0`** in `services/agents-core-service.ts`, which calls the centralized RBAC in `lib/authorization.ts`. This is a correct (better) design; the doc is mildly stale. Findings below cite the real enforcement points.

### R9 — block + hibernate cascade

| Rule | Verdict | Evidence |
|---|---|---|
| R9.2/R9.4 block teams + hibernate team agents | compliant | `lib/team-registry.ts:427-498` `blockAllTeams()` — sets `team.blocked=true` under `withLock('teams')`, then kills each team agent's tmux session. Hardened: refuses unsafe session names (`:477`) and uses `execFile` (no shell) for `tmux kill-session` (`:481-485`). |
| R9.5 AUTONOMOUS unaffected | compliant | `blockAllTeams` only collects IDs from `team.agentIds / chiefOfStaffId / orchestratorId` (`lib/team-registry.ts:452-457`); a team-less AUTONOMOUS agent is never in that set. Wake Gate 1 keys on `isAgentInAnyTeam(agentId)` (`lib/team-registry.ts:532-539`), which also excludes team-less agents. |
| R9.6 unblock on MANAGER assignment | compliant | ChangeTitle `GATE 13` (`services/element-management-service.ts:2287-2305`) calls `unblockAllTeams()` when `newTitle==='manager'`. |
| R9.7 unblock does NOT auto-wake | compliant | `unblockAllTeams()` (`lib/team-registry.ts:511-527`) only clears `blocked`; explicit log "agents remain hibernated until manually woken". |
| R9.8 demote/remove MANAGER triggers cascade | compliant | ChangeTitle `GATE 10` (`services/element-management-service.ts:2209-2224`) fires when `oldTitle==='manager'` → `removeManager()` + `blockAllTeams()`. `oldTitle` falls back to `isManager(agentId)` (governance.json) even if the registry title is stale (`:2074`). Single MANAGER slot (`config.managerId`, `lib/governance.ts:236-269`) means demoting the manager always leaves zero managers → blocking is correct. Gate 7 enforces the singleton (`:2091-2099`). |
| R9.9 startup block when no MANAGER | compliant | `server.mjs:1552-1566` — startup task: `if (!getManagerId()) blockAllTeams()`. |
| R9.3 team CRUD blocked | compliant | `team.blocked` is checked in `services/teams-service.ts:544` (updateTeamById, covers agent add/remove via agentIds) and `:697` (orchestrator endpoint). ChangeTeam additionally gates on `!getManagerId()` (`services/element-management-service.ts:4482-4485`), with team REMOVAL (`teamId=null`) intentionally allowed as a teardown op. |

### R10 — wake/hibernate/restart RBAC

| Rule | Verdict | Evidence |
|---|---|---|
| R10.1/R10.2 user or MANAGER wake/hibernate ANY | compliant | `lib/authorization.ts:96-99` system-owner (no agentId) allowed; `:179-181` MANAGER allowed for actions on other agents. |
| R10.3 COS wakes/hibernates own-team only | compliant | `lib/authorization.ts:184-194` — COS allowed only when `cosTeamId === targetTeamId`; **fail-closed** if the team lookup throws (`lookupTeamIdForAgent` returns null → deny, `:235-258`). |
| R10.4 all other titles cannot | compliant | `lib/authorization.ts:196-201` — default deny for any other title. Self-action denied (`:172-174`). |
| R10.5 no wake of team agent w/o MANAGER (even user) | compliant | `wakeAgent` Gate 1 runs ALWAYS (even internal calls): `if (!getManagerId() && isAgentInAnyTeam(agentId)) return 403` (`services/agents-core-service.ts:1817-1826`). Independent of authContext, so a user web call is gated too. |
| R10.6 restart follows wake governance | compliant | `app/api/sessions/[id]/restart/route.ts:88-92` RBAC via `authorize(... 'restart-session' ...)` + `:94-104` identical manager-gate (`!getManagerId() && isAgentInAnyTeam → 403`). |

### Defense-in-depth confirmed
- `authorize()` is **fail-closed**: errored auth → deny (`lib/authorization.ts:70-72`), and a model-ON non-owner USER principal is denied before the legacy system-owner branch (`:89-94`).
- hibernate has **no** standalone manager-gate, which is correct: R10 never restricts hibernating team agents when no manager exists (the block cascade hibernates them regardless; restricting hibernate would only prevent putting agents to sleep, the safe direction).

---

## INFO-level observations (not gaps, not exploitable — recorded for completeness)

1. **Restart route skips per-agent RBAC + manager-gate when the session has no registry agent.** `app/api/sessions/[id]/restart/route.ts:87` wraps both the `authorize()` call and the manager-gate in `if (agent)`. A session name resolving to no registry agent (`getAgentBySession` → null) is restarted with only identity auth (`:80`). This cannot bypass R10 for a team agent — team agents are always in the registry, so a "sessionless" target is by definition not a team agent. Consistent with wake/hibernate, which 404 on missing agent only AFTER their gates. Owner: ai-maestro.

2. **CLAUDE.md doc drift.** The "Manager-Gated Team Governance" section says wake/hibernate auth is enforced "at `POST /api/agents/[id]/wake` — checks auth headers, validates caller is user/MANAGER/COS-of-team". The real RBAC lives in `services/agents-core-service.ts` Gate 0 → `lib/authorization.ts`; the routes only do identity auth. Documentation accuracy only — the enforcement is present and correct. Owner: ai-maestro.

3. **Gate 10/13 swallow block/unblock failures as WARN and continue the title change.** `services/element-management-service.ts:2219-2221` and `:2300-2302` log `WARN — blockAllTeams/unblockAllTeams failed` but do not fail the ChangeTitle. The startup gate (`server.mjs:1564-1566`) is the backstop that re-blocks on next boot if a runtime block was missed, so this is a soft-fail with a recovery path rather than a security hole. Owner: ai-maestro.
