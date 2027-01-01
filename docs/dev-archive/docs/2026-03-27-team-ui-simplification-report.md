# Team UI Simplification — Open Team Removal Report

**Date:** 2026-03-27
**Status:** DONE — build passes

## Changes Made

### 1. `hooks/useGovernance.ts`
- Renamed `memberTeams: Team[]` to `memberTeam: Team | null` in `GovernanceState` interface
- Changed derivation from `allTeams.filter()` (array) to `allTeams.find() ?? null` (single nullable)
- Removed `t.type === 'closed'` checks in `agentTitle` and `cosTeams` derivations (all teams are implicitly closed)
- Removed outdated `team.type` comments
- Updated return value from `memberTeams` to `memberTeam`

### 2. `components/governance/TeamMembershipSection.tsx` (full rewrite)
- Changed prop from `memberTeams: Team[]` to `memberTeam: Team | null`
- Single team display: shows team name or "No team" (no list)
- Button changed from "Join Team" to "Assign to Team" (or "Reassign" if already in a team)
- COS gets a "locked" indicator instead of Leave button (COS must have a team)
- Removed all `team.type` checks and Lock/Unlock icons for open/closed distinction
- Simplified transfer logic (no open-team special cases)

### 3. `components/governance/TitleAssignmentDialog.tsx`
- Removed `t.type === 'closed'` filter on COS team selection — now shows all teams
- Changed COS description from "Leads closed team(s)" to "Leads a team"
- Changed empty state from "No closed teams exist" to "No teams exist"
- Renamed `closedTeams` variable to `availableTeams`

### 4. `components/AgentProfile.tsx` + `components/zoom/AgentProfileTab.tsx`
- Updated prop from `memberTeams={governance.memberTeams}` to `memberTeam={governance.memberTeam}`

### 5. `components/teams/TeamOverviewSection.tsx`
- Removed Open/Closed type badge (Lock/Unlock icons + colored badges)
- Simplified COS info section — removed `team.type === 'closed'` guard
- Removed unused `Lock`, `Unlock` imports

### 6. `components/AgentList.tsx`
- Removed `.filter(t => t.type === 'closed')` — all teams used for grouping
- Removed `type: string` from teams state type

### 7. `app/teams/page.tsx`
- Added description and GitHub project URL fields to Create Team dialog
- Widened dialog from `max-w-sm` to `max-w-md`
- New state: `newTeamDescription`, `newTeamGithubUrl`
- Sends `description` and `githubProjectUrl` in POST body

### 8. Backend fixes (required for build to pass)
- `app/api/teams/[id]/chief-of-staff/route.ts` — removed `type: 'open'` downgrade on COS removal
- `services/headless-router.ts` — same fix as above
- `services/cross-host-governance-service.ts` — removed open-team membership revocation logic
- `tests/test-utils/fixtures.ts` — changed `makeTeam()` default from `'open'` to `'closed'`

### NOT changed (out of scope — backend simplification)
- `types/team.ts` `TeamType` — already changed to `'closed'` only (prior commit on branch)
- `services/teams-service.ts` — still has `type` validation; harmless since only `'closed'` is valid
- `lib/team-registry.ts` — has dead `type !== 'closed'` branches; harmless
- `hooks/useTasks.ts` — already uses API endpoints, no `task-registry` import
- `components/team-meeting/*` — no `team.type` references found
