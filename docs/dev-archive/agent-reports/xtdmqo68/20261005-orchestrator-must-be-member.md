# TRDD-XTDMQO68 box: orchestratorId must be a team member in updateTeam. DEFERRED, nothing written

No project file was changed. All reads at HEAD (498fd000e).

## Callers that pass orchestratorId to updateTeam

| Caller | Value | In resulting agentIds? | Verdict |
|---|---|---|---|
| services/teams-service.ts:494 (createNewTeam, "Set orchestrator if provided"; reached from app/api/teams/create-with-project/route.ts:80) | params.orchestratorId | NO. The team is created with `agentIds || []` (route passes no agentIds), then only the COS is appended (teams-service.ts ~:455). Nothing adds params.orchestratorId to agentIds before or in this call. | CONFLICT |
| services/teams-service.ts:852 setTeamOrchestrator | id | Yes, route checks `team.agentIds.includes` at :843 first | ok |
| teams-service.ts:866, :875 | null | n/a | ok |
| element-management-service.ts:3358 (G12 clear) | null | n/a | ok |
| element-management-service.ts:3383 (G12 undo) | agentId that held the slot | Yes unless the agent left agentIds between run and undo | ok in practice, same-agent restore |
| element-management-service.ts:3497 (G13b set) | agentId | Yes, picked via `find(t => t.agentIds.includes(agentId))` | ok |
| element-management-service.ts:3527 (G13b undo) | `priorValue` = previous orchestratorId | NOT guaranteed. The slot can hold an id outside agentIds (teams-service.ts:974 and element-management-service.ts:8773 both handle "orchestratorId not in agentIds"), and an undo restoring it would be refused | CONFLICT (secondary) |
| element-management-service.ts:7124 (G04b clear) / :7130 (undo) | null / agentId | undo restores agent removed from agentIds in the same pipeline? G04b undo runs after later removal gates unwind; not proven member | unproven |
| element-management-service.ts:8880-8885 (G03 pre-revert) | null together with agentIds minus agent | n/a | ok |
| element-management-service.ts:9017 (G03 undo) | rec.agentId, in the SAME update as agentIds + agent | Yes (resulting agentIds) | ok with "resulting agentIds" semantics |

## Exact conflicting case

POST /api/teams/create-with-project with an orchestratorId: createNewTeam calls `updateTeam(team.id, { orchestratorId })` on a team whose agentIds is just `[cosId]`. A membership check in updateTeam would throw there; the caller's catch (teams-service.ts ~:497) only does console.warn, so the orchestrator slot would silently stay empty and ChangeTitle to orchestrator would be skipped. That breaks the create-with-orchestrator flow without any error to the user.

## Options for the orchestrator to decide

1. Add the orchestrator to agentIds in the same updateTeam call at teams-service.ts:494 (`agentIds: [...team.agentIds, orchestratorId]`), which also needs the single-team-membership check to pass for that agent, then add the registry check. Touches services/teams-service.ts (outside my allowed files) and changes create behaviour (the agent becomes a member).
2. Keep the registry as is and enforce membership at the callers that need it (already done at the route).
3. G13b undo with a stale priorValue also needs a decision (carve-out: restoring the previous value never checked, like the same-id carve-out).

Neither the neuter nor tests were run since no check was implemented.
