# Open Teams Feature Research — origin/main Analysis

**Date**: March 30, 2026  
**Branch**: origin/main  
**Research Focus**: Understanding open teams before governance simplification (2026-03-27)

---

## Executive Summary

**Open teams** were a team membership model that allowed unrestricted messaging between agents. They were introduced in commit 99e11279 (Feb 20, 2026) as part of the Agent Messaging Policy (AMP) feature set, alongside **closed teams** which implemented isolated messaging through a chief-of-staff gateway.

On **March 27, 2026**, open teams were removed during the governance simplification. All teams were converted to the **closed** model (isolated messaging with ACL). The `TeamType` was narrowed from `'open' | 'closed'` to a single `'closed'` value.

---

## What Open Teams Were

### Type Definition
```typescript
// origin/main (pre-simplification)
export type TeamType = 'open' | 'closed'
```

### Team Structure
```typescript
export interface Team {
  id: string
  name: string
  description?: string
  agentIds: string[]
  instructions?: string
  type?: TeamType         // 'open' (default) or 'closed'
  chiefOfStaffId?: string // Only required for 'closed' teams
  createdAt: string
  updatedAt: string
  lastMeetingAt?: string
  lastActivityAt?: string
}
```

### Key Characteristics

1. **Default team mode**: Open teams were the default for backward compatibility
   - Created via `createTeam()` without specifying `type` field
   - Existing teams defaulted to `type: 'open'`

2. **Messaging model**: No restrictions
   - Any agent could message any other agent in the team
   - No chief-of-staff role requirement
   - No message routing or filtering

3. **Chief-of-Staff**: Not used in open teams
   - `chiefOfStaffId` field was optional/unused
   - Required **only** for closed teams

4. **Governance**: Simple, flat structure
   - No isolated sub-teams
   - External agents could message team members directly

---

## Features That Supported Open Teams

### 1. **Team Registry** (`lib/team-registry.ts`)
- `createTeam(data)` — created team with default `type: undefined` → `'open'` at runtime
- No special logic for open vs closed teams in persistence layer
- Same CRUD operations applied to both types

### 2. **API Routes** (`app/api/teams/route.ts`)
- Standard REST endpoints for team CRUD
- No type-specific validation or routing
- Passed all fields through to services layer

### 3. **Teams Service** (`services/teams-service.ts`)
- `createNewTeam()` — accepted team creation params without type field
- `updateTeamById()` — allowed updates to any team field
- No type-checking or restrictions based on team type

### 4. **Meeting System** (`lib/meeting-registry.ts`, `types/team.ts`)
- Meetings could be created for any team (open or closed)
- `Meeting` interface linked to team via `teamId`
- Meeting functionality was agnostic to team type

### 5. **Team Meeting UI** (`app/team-meeting/page.tsx`, `components/team-meeting/`)
- `MeetingLobby` — displayed active/recent meetings without type distinction
- `MeetingRoom` — hosted meeting regardless of team type
- Sidebar modes (grid/list) applied equally to open and closed teams

### 6. **Agent Roles** (Added same commit as team types: `types/agent.ts`)
```typescript
export type AgentRole = 'manager' | 'chief-of-staff' | 'member'
```
- Roles were defined but **chief-of-staff was only meaningful for closed teams**
- Manager: unrestricted messaging
- Member: default, restricted in closed teams only
- Chief-of-Staff: gateway role for closed teams (unused in open teams)

---

## Code Files Implementing Open Teams

### Types & Interfaces
- **`types/team.ts`** — TeamType enum, Team interface (includes `type?` field)
- **`types/agent.ts`** — AgentRole enum (manager, chief-of-staff, member)
- **`types/session.ts`** — no team-specific types; session management was team-agnostic

### Persistence Layer
- **`lib/team-registry.ts`** — CRUD operations for teams (no type-specific logic)
  - `loadTeams()`, `saveTeams()`, `createTeam()`, `updateTeam()`, `deleteTeam()`
  - Storage: `~/.aimaestro/teams/teams.json`

### API Layer
- **`app/api/teams/route.ts`** — GET/POST for teams
- **`app/api/teams/[id]/route.ts`** — GET/PUT/DELETE for individual teams
- **`app/api/teams/[id]/tasks`, `/documents`** — team-scoped resources
- **`services/teams-service.ts`** — business logic for team CRUD and resource management

### Meeting & UI Layer
- **`lib/meeting-registry.ts`** — Meeting CRUD (team-agnostic)
- **`app/team-meeting/page.tsx`** — Meeting page entry point
- **`components/team-meeting/MeetingLobby.tsx`** — Active/recent meetings display
- **`components/team-meeting/MeetingRoom.tsx`** — Active meeting war room
- **`components/sidebar/`** — Team and meeting sidebar integration

### Messaging (Type-Dependent)
- **`services/messages-service.ts`** — Message CRUD
- **`lib/message-send.ts`** — Message dispatch logic
  - **NOTE**: No special routing logic for open vs closed teams found in origin/main
  - This suggests the AMP "closed team" message routing was planned but not yet implemented

---

## What Happened: Open Teams Removal

### Timeline
- **Feb 20, 2026** (commit 99e11279): Team types and agent roles introduced
- **March 27, 2026**: Governance simplification — open teams removed
- **March 30, 2026**: This analysis

### Changes Made

#### 1. Type Narrowing (`types/team.ts`)
```typescript
// Before (origin/main):
export type TeamType = 'open' | 'closed'

// After (current HEAD):
export type TeamType = 'closed'  // Always 'closed', kept for backward compat
```

#### 2. Team Interface Updates
```typescript
// Before:
type?: TeamType
chiefOfStaffId?: string

// After:
type: TeamType              // Always set to 'closed', no longer optional
chiefOfStaffId?: string | null
orchestratorId?: string | null  // New: for kanban management
kanbanConfig?: KanbanColumnConfig[]
githubProject?: GitHubProjectLink
agentHostMap?: Record<string, string>
```

#### 3. Agent Roles Expanded
```typescript
// Before:
export type AgentRole = 'manager' | 'chief-of-staff' | 'member'

// After:
export type AgentRole = 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous'
```

#### 4. Default Values Changed
```typescript
// Before:
role?: AgentRole  // Default: 'member'

// After:
role?: AgentRole  // Default: 'autonomous' (new)
```

---

## Governance Model Evolution

### Open Teams (Before)
- **Messaging**: No restrictions, backward compatible
- **Team structure**: Flat, members equal
- **Chief-of-Staff**: Optional, not used
- **External messaging**: Direct agent-to-agent

### Closed Teams (Now - All Teams)
- **Messaging**: Isolated via chief-of-staff gateway
- **Team structure**: Hierarchical (manager → COS → members)
- **Chief-of-Staff**: **Required** for all teams
- **External messaging**: Routed through chief-of-staff
- **Orchestrator role**: New, manages kanban board
- **ACL enforcement**: Agents restricted by team membership

---

## Backward Compatibility

### Handling Serialized Data
- Teams loaded from disk may still have `type: 'open'` in their JSON
- Current code treats this as equivalent to `'closed'`
- The `TeamType` type alias `= 'closed'` allows TypeScript to accept any string value at runtime
- **Note**: This is not perfectly type-safe; a migration to normalize stored data would be cleaner

### API & Migration Path
- No evidence of a migration script in origin/main
- Likely handled by:
  1. Loading teams with `type: 'open'`
  2. Treating them as `'closed'` at runtime
  3. Naturally normalizing to `'closed'` on next save

---

## Implementation Gaps in origin/main

The following were NOT found in origin/main, suggesting incomplete implementation:

1. **Message routing logic for closed teams**
   - `lib/message-send.ts` and `services/messages-service.ts` don't show routing through chief-of-staff
   - The "foundation for AMP routing policy" mentioned in commit 99e11279 was not yet implemented

2. **UI for selecting team type**
   - No team creation/editing UI that exposes `type` field to users
   - Teams created via API only

3. **Chief-of-Staff assignment UI**
   - No way to assign or manage `chiefOfStaffId` through the UI

4. **Role enforcement in meetings**
   - Meeting system doesn't check `teamType` or `agentRole` to enforce restrictions

---

## Files Changed Summary

### Current HEAD vs origin/main
- `types/team.ts` — TeamType narrowed, new kanban/GitHub fields added
- `types/agent.ts` — AgentRole expanded, new fields (governanceTitle, agentHostMap)
- No changes needed to:
  - `lib/team-registry.ts` — still works as-is (type difference handled at runtime)
  - `lib/meeting-registry.ts` — no type-specific logic
  - `services/teams-service.ts` — no type-specific logic
  - `app/api/teams/**` — still works as-is

---

## Conclusion

**Open teams** were a backward-compatible messaging mode introduced for AMP but removed 35 days later during governance consolidation. They represented a simple, unrestricted team membership model with no chief-of-staff requirement. The feature was incomplete (message routing not implemented) and was replaced by a mandatory **closed team** model where all messaging is routed through a chief-of-staff for governance and ACL enforcement.

The removal involved:
1. **Type narrowing**: `TeamType = 'open' | 'closed'` → `'closed'`
2. **Required field**: `chiefOfStaffId` became a required contract (though still optional in type for backward compat)
3. **Enhanced governance**: New orchestrator, architect, integrator roles added
4. **Enhanced team tracking**: Multi-host support (agentHostMap), kanban config, GitHub Projects integration

The codebase handles the transition gracefully, treating any serialized `'open'` teams as `'closed'` at runtime.
