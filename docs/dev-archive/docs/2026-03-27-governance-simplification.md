# Governance Simplification — Design Decision

**Date:** 2026-03-27
**Status:** APPROVED by user

## Team Membership Rules

1. **One team at a time.** An agent belongs to exactly 0 or 1 team. No multi-team membership.
2. **Move/reassign** — agent can be moved from one team to another (leaves old, joins new).
3. **Teamless** — agents can exist without any team.

## Title Rules

### MANAGER
- Singleton — only one MANAGER exists across all teams.
- Usually teamless (oversees all teams from above).
- CAN join/leave any team at will (self-service, no approval needed).
- Can only be in ONE team at a time (same rule as everyone else).
- **Assigning MANAGER title requires USER + password.**
- Claude-only (requires role-plugin).

### CHIEF-OF-STAFF (COS)
- One per team. Every closed team has exactly one COS.
- **COS MUST have a team.** A COS without a team is invalid.
- COS cannot leave their team (they ARE the team leader).
- COS can only be reassigned by the USER.
- Claude-only (requires role-plugin).

### MEMBER
- Default title for all agents.
- Can be in 0 or 1 team.
- Can be any client type (Claude, Codex, Gemini, Aider).

## Team Lifecycle

### Creating a Team (USER-only, password required)
1. User provides: team name, description, GitHub project link.
2. System creates the team in `teams.json`.
3. System automatically creates a new COS agent for the team.
   - COS agent gets `ai-maestro-chief-of-staff` role-plugin auto-installed.
   - COS agent is assigned to the team immediately.
   - **Single password prompt** — covers both team creation and COS creation.
4. COS then creates other agents as needed (based on project requirements from MANAGER).

### Deleting a Team (USER-only, password required)
1. COS is unassigned (becomes MEMBER, role-plugin removed).
2. All agents in the team become teamless.
3. Team entry removed from `teams.json`.
4. GitHub project/kanban are NOT deleted (external).

## What Changes from Current Code

| Current | New |
|---------|-----|
| `agentIds: string[]` on team (multi-agent) | Same, but each agent can only appear in ONE team's agentIds |
| Open teams exist | **Removed** — all teams are closed |
| `team.type` field | **Constrained** to `'closed'` only — kept for backward compat with serialized data |
| Agent can be in multiple teams | **Removed** — max 1 team |
| COS can exist without team | **Removed** — COS must have a team |
| Team creation separate from COS creation | **Merged** — one action, one password |
| `memberTeams` (plural) in governance | **Renamed** to `memberTeam` (singular, nullable) |

## Files Affected

- `types/team.ts` — remove `type` field, enforce single-team
- `lib/team-registry.ts` — remove open team logic, add single-team validation
- `services/teams-service.ts` — merge team+COS creation, remove open team paths
- `components/governance/TeamMembershipSection.tsx` — single team display, no multi-team join
- `lib/governance.ts` — validate one-team-per-agent
- `hooks/useGovernance.ts` — update team membership API
- `types/agent.ts` — `team` field is already singular (no change needed)
