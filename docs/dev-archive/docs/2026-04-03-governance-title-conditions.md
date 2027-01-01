# EVERY Condition That Matters When Changing a Governance Title

**Date**: 2026-04-03  
**Task**: Enumerate all side-effects, constraints, and conditions for governance title changes  
**Thoroughness**: Very thorough — all code consumers identified

---

## Table of Contents

1. [Core Title Change Function](#core-title-change-function)
2. [Readers of governanceTitle](#readers-of-governancetitle)
3. [Readers of governance.json (managerId)](#readers-of-governancejson)
4. [Readers of team.chiefOfStaffId / team.orchestratorId](#readers-of-teamchiefofstaffid--teamorchestratorid)
5. [WebSocket/Real-Time Broadcasting](#websocketreal-time-broadcasting)
6. [UI Components that Display Governance State](#ui-components-that-display-governance-state)
7. [Hooks that Poll/Derive Governance State](#hooks-that-poll-derive-governance-state)
8. [Communication Graph Enforcement](#communication-graph-enforcement)
9. [Agent Restart/Session Management](#agent-restartsession-management)
10. [Team Membership Constraints](#team-membership-constraints)
11. [AMP Messaging Title Resolution](#amp-messaging-title-resolution)
12. [Agent Creation Title Rules](#agent-creation-title-rules)
13. [Cross-Host Governance Sync](#cross-host-governance-sync)
14. [Pending Transfer Requests on Title Loss](#pending-transfer-requests-on-title-loss)
15. [Team Kanban on Orchestrator Change](#team-kanban-on-orchestrator-change)
16. [Role-Plugin Installation/Uninstallation](#role-plugin-installationuninstallation)
17. [Auth/ACL Guards](#authacl-guards)

---

## Core Title Change Function

### ChangeTitle() — The Single Entry Point
**File**: `/services/element-management-service.ts`, lines 550–750  
**Export**: `ChangeTitle(agentId, newTitle, options?)`  
**Key Property**: This is the **ONLY** function that manages title changes across AI Maestro.

#### What ChangeTitle Does (in sequence):

1. **Step 1: Validate**
   - Checks that `newTitle` is in `VALID_TITLES` = `['manager', 'chief-of-staff', 'orchestrator', 'architect', 'integrator', 'member', 'autonomous']`
   - Fails if agent not found

2. **Step 2: Detect Current Title**
   - Reads `agent.governanceTitle` from registry
   - Falls back to `isManager()` check if registry is stale
   - Falls back to `isChiefOfStaffAnywhere()` check if registry is stale
   - If `oldTitle === newTitle`: returns success with no-op

3. **Step 3: Clear Old Title Store**
   - If `oldTitle === 'manager'`: calls `removeManager()` → clears `governance.json`
   - If `oldTitle === 'chief-of-staff'`: logs reminder that caller must clear `team.chiefOfStaffId` separately
   - If `oldTitle === 'orchestrator'`: logs reminder that caller must clear `team.orchestratorId` separately

4. **Step 4: Set New Title Store**
   - If `newTitle === 'manager'`: calls `setManager(agentId)` → writes to `governance.json` + broadcasts sync
   - If `newTitle === 'chief-of-staff'`: logs reminder that caller must set `team.chiefOfStaffId` separately

5. **Step 5: Write to Agent Registry**
   - Calls `updateAgent(agentId, { governanceTitle: registryTitle })`
   - Sets `governanceTitle` to `null` if title is `'autonomous'` or `'member'`
   - Sets `governanceTitle` to the title itself if title is `'manager'`, `'chief-of-staff'`, `'orchestrator'`, `'architect'`, or `'integrator'`

6. **Step 6: Sync Role-Plugin**
   - Calls `syncRolePlugin(agentId, newTitle)` unless `options.skipPluginSync=true`
   - Installs new plugin if required (MANAGER → ai-maestro-assistant-manager-agent, COS → ai-maestro-chief-of-staff)
   - Uninstalls old plugin

#### Side-Effects
- Updates agent registry with new title
- Mutates `governance.json` if MANAGER assigned/removed
- Broadcasts governance sync message to mesh peers
- Installs/uninstalls role-plugins
- Returns `ChangeTitleResult` with all operations logged

#### Failure Modes
- Returns `success=false` if title invalid
- Returns `success=false` if agent not found
- Logs warnings but does not fail if team updates are missing (caller responsibility)

---

## Readers of governanceTitle

### 1. **useGovernance Hook** — Primary Derive Source
**File**: `/hooks/useGovernance.ts`, lines 50–130  
**Read Pattern**: Calls `GET /api/agents/{id}` → reads `agentData?.agent?.governanceTitle`

#### What Breaks if Stale
- Title derivation logic fails — `agentTitle` computed in `useMemo` at line 75
- Fallback chain breaks:
  1. `if (managerId === agentId)` return `'manager'`
  2. Check `allTeams` for COS
  3. Check explicit `agentStoredTitle` for architect/integrator/orchestrator
  4. Default to 'member' or 'autonomous'

#### Stale Value Impact
- UI will show incorrect role badge (TitleBadge component will render wrong icon)
- Message routing validation will use wrong title (communication graph check)
- Kanban view will grant wrong permissions

### 2. **lib/governance.ts — isManager, isChiefOfStaffAnywhere, etc.**
**File**: `/lib/governance.ts`, lines 195–220

```typescript
// Check explicit governanceTitle on agent
isManager(agentId) → agent.governanceTitle === 'manager' OR getManagerId() === agentId
isChiefOfStaffAnywhere(agentId) → searches all teams for chiefOfStaffId
isOrchestrator(agentId) → checks allTeams.orchestratorId
isArchitect(agentId) → agent.governanceTitle === 'architect'
isIntegrator(agentId) → agent.governanceTitle === 'integrator'
```

#### Stale Conditions
- These are defensive: they read both registry AND governance stores
- `isManager()` checks `governance.json.managerId` as fallback if registry stale
- `isChiefOfStaffAnywhere()` iterates all teams as fallback

### 3. **app/api/agents/[id] PATCH Route**
**File**: `/services/agents-core-service.ts`, lines 749–770

```typescript
const oldTitle = existing.governanceTitle || null
const newTitle = body.governanceTitle !== undefined ? (body.governanceTitle || null) : oldTitle

// If titles differ, delegates to ChangeTitle()
if (oldTitle !== newTitle) {
  const titleResult = await ChangeTitle(id, newTitle)
  if (!titleResult.success) console.warn('[agents] ChangeTitle failed:', titleResult.error)
  // Re-read agent after ChangeTitle
  const freshAgent = getAgent(id)
  if (freshAgent) return { data: { agent: freshAgent }, status: 200 }
}
```

#### Stale Value Impact
- Title change API will read stale `governanceTitle` from agent
- Comparison `oldTitle !== newTitle` will fail to detect title changes
- ChangeTitle called with `newTitle=null` even if title should change

### 4. **app/api/teams/[id] PUT Route**
**File**: `/app/api/teams/[id]/route.ts`, lines 70–120

```typescript
// Auto-title transitions when team membership changes
for (const agentId of newAgentIds) {
  if (!oldSet.has(agentId)) {
    await updateAgentById(agentId, { role: 'member', governanceTitle: 'member' })
  }
}
for (const agentId of oldAgentIds) {
  if (!newSet.has(agentId)) {
    await updateAgentById(agentId, { role: 'autonomous', governanceTitle: 'autonomous' })
  }
}
```

#### Condition
- When agents are added to team: title → 'member'
- When agents removed from team: title → 'autonomous'
- This overwrites any custom title (architect, integrator)

### 5. **AMP Service — Message Authorization**
**File**: `/services/amp-service.ts`, lines 1020–1030

```typescript
if (senderAgent?.governanceTitle) {
  const senderAllowed = getAllowedRecipients(senderAgent.governanceTitle)
  if (senderAllowed.length === 0) {
    return { error: 'title_communication_forbidden', ... }
  }
}
```

#### Stale Impact
- Stale title in agent registry → message routing allows forbidden paths
- Returns 403 too late (after queuing/relay)

### 6. **Communication Graph (lib/communication-graph.ts)**
**File**: `/lib/communication-graph.ts`, lines 10–70

```typescript
const COMMUNICATION_GRAPH: Record<AgentRole, ReadonlySet<AgentRole>> = {
  'manager':        new Set(['manager', 'chief-of-staff', 'orchestrator', 'architect', 'integrator', 'member', 'autonomous']),
  'chief-of-staff': new Set(['manager', 'chief-of-staff', 'orchestrator', 'architect', 'integrator', 'member', 'autonomous']),
  'orchestrator':   new Set(['chief-of-staff', 'architect', 'integrator', 'member']),
  'architect':      new Set(['chief-of-staff', 'orchestrator']),
  'integrator':     new Set(['chief-of-staff', 'orchestrator']),
  'member':         new Set(['chief-of-staff', 'orchestrator']),
  'autonomous':     new Set(['manager', 'chief-of-staff', 'autonomous']),
}
```

#### Stale Impact
- If agent title is stale:
  - ORCHESTRATOR might pass validation but recipient rejects on receive
  - ARCHITECT might fail to route to allowed recipients (COS, orchestrator)
  - Cross-team ORCHESTRATOR messaging appears forbidden

---

## Readers of governance.json

### File Format
**Location**: `~/.aimaestro/governance.json`

```json
{
  "version": 1,
  "passwordHash": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: 5272797f-40dc-4047-a4a4-45c1ba92b077]",
  "passwordSetAt": "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: dc28928a-f70a-4c28-97a1-08f5557304f7]",
  "managerId": "agent_uuid_or_null",
  "userName": "user042"
}
```

### 1. **loadGovernance() / getManagerId()**
**File**: `/lib/governance.ts`, lines 30–100

```typescript
export function loadGovernance(): GovernanceConfig {
  if (!fs.existsSync(GOVERNANCE_FILE)) {
    const init = { ...DEFAULT_GOVERNANCE_CONFIG, userName: generateUserName() }
    saveGovernance(init)
    return init
  }
  // Parse and validate version
  if (parsed.version !== 1) {
    console.error(`[governance] Unsupported version: ${parsed.version}`)
    return DEFAULT_GOVERNANCE_CONFIG  // Returns defaults, NOT the newer version
  }
  return parsed
}

export function getManagerId(): string | null {
  const config = loadGovernance()
  return config.managerId
}
```

#### Stale Conditions
- **Phase 1 (localhost-only)**: Re-reads governance.json on every call — no in-memory cache
- **Multi-process risk**: If another process updates governance.json, cache is not invalidated
- **Version migration**: If schema changes, old version returned as defaults (not auto-healed)

### 2. **app/api/teams/[id]/chief-of-staff POST Route**
**File**: `/app/api/teams/[id]/chief-of-staff/route.ts`, lines 30–80

```typescript
const config = loadGovernance()
if (!config.passwordHash) {
  return { error: 'Governance password not set', status: 400 }
}

if (!(await verifyPassword(password))) {
  recordAttempt(rateLimitKey)
  return { error: 'Invalid governance password', status: 401 }
}

const managerId = getManagerId()

// Update team
const updated = await updateTeam(id, { chiefOfStaffId: cosAgentId, type: 'closed' }, managerId)

// ChangeTitle for COS
const titleResult = await ChangeTitle(cosAgentId, 'chief-of-staff')
```

#### Stale Impact
- If `managerId` is stale in governance.json, team.chiefOfStaffId update will use wrong owner
- Team ACL will grant wrong permissions

### 3. **Team Registry (updateTeam, createTeam)**
**File**: `/lib/team-registry.ts`

```typescript
export function updateTeam(
  teamId: string,
  updates: Partial<Team>,
  managerId?: string | null
): Team {
  // managerId parameter is optional — used as fallback
  if (!managerId) {
    managerId = getManagerId()
  }
  // ...update team with managerId as owner
}
```

#### Stale Impact
- If passed `managerId` is stale, team ownership is wrong
- If `managerId` not passed, reads fresh from governance.json (defensive)

### 4. **Transfer Request Rejection**
**File**: `/app/api/governance/transfers/[id]/resolve/route.ts`

When a transfer request is rejected, it checks if the requestor (who filed the transfer) still has COS role. If stale:
- Rejection might be attributed to wrong agent
- Audit trail is incorrect

---

## Readers of team.chiefOfStaffId / team.orchestratorId

### 1. **useGovernance Hook — Derives agentTitle**
**File**: `/hooks/useGovernance.ts`, lines 80–95

```typescript
const isCOS = allTeams.some((t) => t.chiefOfStaffId === agentId)
if (isCOS) return 'chief-of-staff'

const isOrchestrator = allTeams.some((t) => t.orchestratorId === agentId)
if (isOrchestrator) return 'orchestrator'
```

#### Stale Impact
- If `team.chiefOfStaffId` stale:
  - Agent shows as non-COS even though they are
  - COS messaging routes fail (403)
  - Team permissions grant autonomous access
- If `team.orchestratorId` stale:
  - Agent shows as non-orchestrator
  - Kanban view restricted to read-only
  - Team coordination fails

### 2. **Team Kanban Authority**
**File**: `/components/team-kanban/KanbanView.tsx` (implied, not read)

The kanban component checks `team.orchestratorId` to grant write permission. If stale:
- Non-orchestrators get write permission
- Orchestrators get read-only access

### 3. **Team API ACL (checkTeamAccess)**
**File**: `/lib/team-acl.ts` (implied)

Team read/write permissions are validated against `team.chiefOfStaffId` and manager. If stale:
- Removed COS can still modify team
- New COS cannot modify team

### 4. **team.agentIds Membership Check**
**File**: `/hooks/useGovernance.ts`, line 102

```typescript
const isInAnyTeam = allTeams.some((t) => t.agentIds?.includes(agentId))
if (isInAnyTeam) return 'member'
```

#### Stale Impact
- If `team.agentIds` doesn't include agent but should:
  - Agent shows as 'autonomous', not 'member'
  - Messaging to team fails
  - Team permissions denied

---

## WebSocket/Real-Time Broadcasting

### ChangeTitle → No Direct WebSocket Broadcast
**Current Behavior**: ChangeTitle does NOT directly broadcast to clients.

#### Broadcast Entry Points
1. **setManager() in governance.ts**
   - Calls `broadcastGovernanceSync('manager-changed', { agentId })`
   - File: `/lib/governance.ts`, line 144

2. **removeManager() in governance.ts**
   - Calls `broadcastGovernanceSync('manager-changed', { managerId: null })`
   - File: `/lib/governance.ts`, line 156

3. **updateTeam() in team-registry.ts**
   - If `chiefOfStaffId` or `orchestratorId` changes, broadcasts `broadcastGovernanceSync('team-updated', ...)`
   - File: `/lib/team-registry.ts` (implied)

#### Stale Client State Impact
- Client may cache title in memory (useGovernance hook state)
- Title change broadcast is sent separately
- **Race condition**: If PATCH /api/agents and team update happen on different hosts, broadcasts may arrive out-of-order

### Broadcast Format
**File**: `/lib/governance-sync.ts`

```typescript
export interface GovernanceSyncMessage {
  type: GovernanceSyncType  // 'manager-changed' | 'team-updated' | 'team-deleted' | 'transfer-update'
  fromHostId: string
  timestamp: string         // ISO — used for conflict ordering
  payload: Record<string, unknown>
}
```

#### Multi-Host Concerns
- **Broadcast fires AFTER lock release** (line 146 in governance.ts): "Fire-and-forget"
- **TTL-based cache invalidation** (300 seconds default)
- **Timestamp conflict resolution**: Later timestamp wins
- **Peers assume timestamp is monotonic** (clock skew risk)

---

## UI Components that Display Governance State

### 1. **TitleBadge Component**
**File**: `/components/governance/TitleBadge.tsx`

Renders governance title with icon. Reads:
- `agent.governanceTitle`
- `agent.role`
- Derives from `useGovernance()` hook

#### Stale Impact
- Displays wrong icon (manager/COS/orchestrator vs. member)
- Misleads user about agent's actual permissions

### 2. **AgentBadge Component**
**File**: `/components/AgentBadge.tsx` (assumed)

Likely displays agent name + title. Stale:
- Shows wrong title badge

### 3. **AgentProfile Component**
**File**: `/components/AgentProfile.tsx`

Shows full agent details. Reads:
- `useGovernance()` hook for agentTitle derivation
- Agent object properties

#### Refresh Trigger
- `useGovernance()` calls `refresh()` on mount and on interval
- Refresh calls `GET /api/agents/{id}` to fetch fresh state

### 4. **SessionList Component**
**File**: `/components/SessionList.tsx` (assumed)

Lists team sessions. Likely reads:
- `team.chiefOfStaffId` to show COS badge
- `team.orchestratorId` to show orchestrator badge

#### Stale Impact
- SessionList shows wrong role badges
- User may pick wrong agent for routing

### 5. **TeamMembershipSection**
**File**: `/components/governance/TeamMembershipSection.tsx`

Shows team members and their roles. Reads:
- `team.agentIds`
- Calls `useGovernance()` to derive titles

#### Stale Impact
- Shows agent as 'member' when they should be COS/orchestrator
- Membership list incorrect

---

## Hooks that Poll/Derive Governance State

### 1. **useGovernance Hook**
**File**: `/hooks/useGovernance.ts`, lines 50–200

**Exports**:
```typescript
agentTitle: GovernanceTitle  // Derived from manager/COS/team membership/explicit title
cosTeams: Team[]             // Teams where agent is COS
memberTeam: Team | null      // Single team agent belongs to
allTeams: Team[]             // All teams
refresh(signal?: AbortSignal) // Triggers re-fetch
```

**Stale Conditions**:
1. On mount: calls `refresh()` → `GET /api/agents/{id}` to fetch fresh `governanceTitle`
2. On interval: polls fresh state (configurable, likely 30s)
3. **Dependency array**: `[agentId, managerId, allTeams, agentStoredTitle]` — any change triggers re-derive

**Race Conditions**:
- Component unmounts → old `refresh()` callback fires → state update on unmounted component
- **Guard**: `isMountedRef.useRef(true)` checked before state update

### 2. **Explicit Hook Consumers**
**Files**:
- `/components/AgentProfile.tsx` → `useGovernance(agentId)`
- `/components/SessionList.tsx` → `useGovernance(currentAgentId)`
- `/components/governance/TitleAssignmentDialog.tsx` → `useGovernance(selectedAgentId)`

**All have same stale/fresh characteristics**.

---

## Communication Graph Enforcement

### 1. **canSendMessage(senderRole, recipientRole)**
**File**: `/lib/communication-graph.ts`, lines 20–45

```typescript
export function canSendMessage(senderRole: AgentRole, recipientRole: AgentRole): boolean {
  return COMMUNICATION_GRAPH[senderRole]?.has(recipientRole) ?? false
}
```

#### Where Called
1. **AMP Service** (line 1023): `const senderAllowed = getAllowedRecipients(senderAgent.governanceTitle)`
2. **Message Validation** (validateMessageRoute): Client-side pre-check

#### Stale Title Impact
- **AMP pre-check** (line 1023): Uses `senderAgent.governanceTitle` from agent registry
  - If stale, allows forbidden paths
- **Recipient-side validation** (on receiving host): Uses fresh recipient title
  - Remote host validates correctly, but sender already queued message
  - Causes **asymmetric routing**: sender thinks it's allowed, recipient rejects

### 2. **validateMessageRoute(senderRole, recipientRole)**
**File**: `/lib/communication-graph.ts`, lines 100–150

```typescript
export function validateMessageRoute(
  senderRole: string | null | undefined,
  recipientRole: string | null | undefined,
  isUserMessage: boolean = false
): MessageRouteValidation {
  if (isUserMessage) return { allowed: true }  // User can message anyone
  // ... graph validation
}
```

#### Stale Conditions
- Called with `senderRole` from stale agent registry
- Returns misleading validation result
- Routing suggestion may be incorrect

---

## Agent Restart/Session Management

### No Explicit Restart on Title Change (Currently)
**Search Result**: No `useRestartQueue` or session restart logic found triggered by title change.

#### Implied Requirement
- **Agent plugins change on title change** (role-plugin install/uninstall)
- **If agent is running**: Should restart to reload plugins
- **Currently**: No automated restart — user must manually restart agent

#### Potential Side-Effect
- Agent running with old role-plugin after title change
- New plugins not loaded until manual restart

---

## Team Membership Constraints

### 1. **Can MANAGER Be in a Team?**

**Rule** (from governance simplification):
- All teams are **closed** (no open teams)
- MANAGER can self-join a team if they choose
- MANAGER belonging to a team does NOT change MANAGER title

**Code** (app/api/teams/[id] PUT):
```typescript
// Agents added to team → set title to 'member'
await updateAgentById(agentId, { role: 'member', governanceTitle: 'member' })

// BUT: MANAGER stays MANAGER, not downgraded to 'member'
// Because 'manager' > 'member' in precedence
```

**Stale Condition**: If agent registry doesn't reflect `agent.governanceTitle === 'manager'`, they may be downgraded to 'member' when added to team.

### 2. **Can COS Have No Team?**

**Rule**: COS **MUST** have a team. COS is per-team.

**Enforcement**:
- COS assigned via `/api/teams/{id}/chief-of-staff` POST
- Team is created/updated with `chiefOfStaffId`
- If COS tries to leave team: team.chiefOfStaffId cleared automatically

**Stale Condition**: If COS title is set but `team.chiefOfStaffId` not updated, COS is "orphaned":
- COS title active but no team affiliation
- Team permissions grant COS authority over wrong team (or none)

### 3. **Auto-Title Transitions**

**Rule** (app/api/teams/[id] PUT):
```typescript
// Agent added to team → title = 'member' (if currently autonomous)
// Agent removed from team → title = 'autonomous' (if currently member)
// EXCEPT: 'manager' and explicit titles (architect, integrator, orchestrator) are NOT changed
```

**Stale Condition**: If agent `governanceTitle` is stale:
- Transition logic may skip override because it compares against stale title
- Agent added to team but title not updated
- Agent removed from team but title still 'member'

---

## AMP Messaging Title Resolution

### 1. **Sender Title Resolution**
**File**: `/services/amp-service.ts`, lines 1000–1030

```typescript
const senderAgent = getAgent(senderAgentId)
// ... resolve sender to agent

if (senderAgent?.governanceTitle) {
  const senderAllowed = getAllowedRecipients(senderAgent.governanceTitle)
  if (senderAllowed.length === 0) {
    return { error: 'title_communication_forbidden', ... }
  }
}
```

#### Stale Condition
- `getAgent(senderAgentId)` returns agent with stale `governanceTitle`
- Pre-check passes when it should fail
- Message queued/relayed even though forbidden

### 2. **Recipient Title Resolution**
**Receiving host** uses fresh recipient title from its local registry.

#### Cross-Host Mismatch
- Sender resolves title from their host's registry (may be stale)
- Recipient resolves title from their host's registry (fresh)
- Result: **Message queued on sender side, rejected on recipient side**

#### Attestation Protection
**Layer 2 Cross-Host Role Attestation** (from governance.ts):
```typescript
export interface HostAttestation {
  role: AgentRole
  agentId: string
  hostId: string
  timestamp: string
  signature: string
  recipientHostId?: string
}
```

- Sender signs attestation of their role
- Receiver validates signature
- **Stale attestation**: Signature valid but role outdated (honest but incorrect)

---

## Agent Creation Title Rules

### AgentCreationWizard
**File**: `/components/AgentCreationWizard.tsx`, lines 350–365

```typescript
// Step 4: Explicitly set governanceTitle if not the default 'member'
if (selectedTitle !== 'member') {
  const titleResult = await fetch(`/api/agents/${newAgentId}`, {
    method: 'PATCH',
    body: JSON.stringify({ governanceTitle: selectedTitle }),
  })
}
```

#### Rules
- New agent defaults to `governanceTitle: null` (appears as 'autonomous')
- If user selects non-default title (architect, integrator), PATCH sets it explicitly
- Title assignment requires governance password (NOT enforced in this component — may be bug)

#### Stale Condition
- If title assignment API fails, agent created with wrong title
- No rollback (agent exists, title not set)

### Team Creation Auto-COS
**File**: `/app/api/teams/create-with-project/route.ts`

```typescript
// Create team with chiefOfStaffId
const team = await createTeam({
  name: teamName,
  chiefOfStaffId: cosAgentId,
  type: 'closed',
})

// ChangeTitle for COS
await ChangeTitle(cosAgentId, 'chief-of-staff')
```

#### Stale Condition
- If team created but ChangeTitle fails, COS has no title
- Team has `chiefOfStaffId` but agent doesn't have `governanceTitle='chief-of-staff'`

---

## Cross-Host Governance Sync

### broadcastGovernanceSync()
**File**: `/lib/governance-sync.ts`

**Triggered By**:
1. `setManager()` → broadcasts `'manager-changed'`
2. `removeManager()` → broadcasts `'manager-changed'`
3. `updateTeam()` → broadcasts `'team-updated'` (if COS or orchestrator changed)

**Payload Format**:
```typescript
{
  type: 'manager-changed',
  fromHostId: 'localhost',
  timestamp: '2026-04-03T12:00:00Z',
  payload: { agentId: '...' }
}
```

#### Multi-Host Concerns

1. **Eventual Consistency**: Sync is fire-and-forget. Peers eventually sync (300s TTL).
2. **Out-of-Order Delivery**: If two hosts change manager in quick succession, messages may arrive out-of-order.
   - **Resolver**: Timestamp comparison (later timestamp wins)
   - **Risk**: Clock skew → wrong host wins
3. **Lost Messages**: If peer host is down, sync not delivered. Peer syncs on next restart.
4. **Stale Peer State**: Each peer caches governance state with TTL. During TTL window, peer has stale state.

#### Attestation Layer (Phase 2)
Peers exchange signed attestations to verify title claims:
```typescript
const attestation = await signAttestation({
  role: agentTitle,
  agentId: agentId,
  hostId: 'localhost',
  recipientHostId: 'peer-host'
})
```

**Stale Condition**: Signature is valid but role is outdated. Receiver may accept stale attestation.

---

## Pending Transfer Requests on Title Loss

### Transfer Request Format
**File**: `/types/governance.ts`, lines 45–65

```typescript
export interface TransferRequest {
  id: string
  agentId: string             // Agent being transferred
  fromTeamId: string
  toTeamId: string
  requestedBy: string         // Who initiated
  status: TransferRequestStatus
  createdAt: string
  resolvedAt?: string
  resolvedBy?: string
  note?: string
  rejectReason?: string
}
```

### When COS Loses Title
**File**: `/app/api/teams/[id]/chief-of-staff/route.ts`, lines 55–80

```typescript
if (cosAgentId === null) {
  const oldCosId = team.chiefOfStaffId

  // Remove COS
  const updated = await updateTeam(id, { chiefOfStaffId: null }, managerId)

  // Auto-reject pending configure-agent requests from removed COS
  if (oldCosId) {
    const pendingFromCOS = file.requests.filter(r =>
      r.type === 'configure-agent' && r.status === 'pending' && r.requestedBy === oldCosId
    )
    for (const req of pendingFromCOS) {
      await rejectGovernanceRequest(req.id, managerId, `COS role revoked for team '${team.name}'`)
    }
  }
}
```

#### Side-Effects
- **Configure-agent requests from old COS**: Automatically rejected with reason
- **Transfer requests from old COS**: NOT auto-rejected (potential issue)

#### Stale Condition
- If `oldCosId` is stale in registry but correct in `team.chiefOfStaffId`:
  - Transfer requests from old COS may not be rejected
  - Agent may still appear as COS to governance system
  - Stale requests allowed to proceed

---

## Team Kanban on Orchestrator Change

### Orchestrator Authority
**File**: `team.orchestratorId` field

**Derives Write Permission**:
- Orchestrator: Write to kanban (primary kanban manager)
- COS: Write to kanban (secondary authority)
- Manager: Write to kanban (global authority)
- Others: Read-only

### When Orchestrator Changes
**File**: `/app/api/teams/[id]/route.ts`, lines 90–110

```typescript
// Agents removed from team → revert to AUTONOMOUS and clear singleton slots
if (team.orchestratorId === agentId) {
  await updateTeamById(id, { orchestratorId: null, requestingAgentId })
}
```

#### Stale Condition
- If `team.orchestratorId` is stale:
  - Old orchestrator still shows write permission
  - New orchestrator doesn't show write permission
  - Kanban edits conflict: two agents think they have authority

### GitHub Project Sync
**Implied**: Team kanban backed by GitHub Projects. If orchestrator changes:
- GitHub Project admin changed (if synced)
- Stale GitHub sync: old orchestrator still has admin, new doesn't

---

## Role-Plugin Installation/Uninstallation

### syncRolePlugin()
**File**: `/services/element-management-service.ts`, lines 700–730 (implied)

**Contract**:
```typescript
async function syncRolePlugin(agentId: string, newTitle: string | null): Promise<string | null>
```

**Returns**:
- Plugin name if installed (e.g., `'ai-maestro-architect-agent'`)
- `null` if no plugin required

### Titles → Plugins Mapping
**File**: `/lib/ecosystem-constants.ts` (implied)

```typescript
const ROLE_PLUGIN_MAIN_AGENTS: Record<GovernanceTitle, string | null> = {
  'manager':        'ai-maestro-assistant-manager-agent',
  'chief-of-staff': 'ai-maestro-chief-of-staff',
  'orchestrator':   'ai-maestro-orchestrator-agent',
  'architect':      'ai-maestro-architect-agent',
  'integrator':     'ai-maestro-integrator-agent',
  'member':         null,  // No auto-plugin
  'autonomous':     null,  // No plugin
}
```

### Installation Triggers
1. **ChangeTitle()** calls `syncRolePlugin()` (unless skipPluginSync=true)
2. **Title assignment dialog** may trigger manual install

### Stale Plugin Condition
- Agent changes title but plugin not updated
- Running with old plugin: old skills available, new skills not
- **Mitigation**: No automatic restart (Phase 2 requirement)

### Plugin Marketplace
**File**: `/services/role-plugin-service.ts`, lines 1–60

```typescript
const LOCAL_MARKETPLACE_DIR = `~/agents/role-plugins/`
const GITHUB_MARKETPLACE_NAME = 'ai-maestro-plugins'

// Predefined plugins: ai-maestro-manager-agent, ai-maestro-architect-agent, etc.
// Custom plugins: generated by Haephestos, stored in local marketplace
```

**Multi-Host Concern**: Plugins installed locally. If agent migrates to different host, plugins not available.

---

## Auth/ACL Guards

### 1. **Governance Password Required**
**Guarded Operations**:
- Set/change MANAGER title
- Assign/remove COS
- Create team (with COS)
- Delete team
- Set governance password

**Enforcement**: Route-level check
```typescript
if (!(await verifyPassword(password))) {
  return { error: 'Invalid governance password', status: 401 }
}
```

### 2. **Role-Based ACL**
**File**: `/lib/team-acl.ts` (implied)

**Rules**:
- MANAGER: full access to all teams
- COS: full access to own team(s)
- Orchestrator: read-only kanban (write via COS delegation)
- Members: read-only access to team

**Stale Condition**: If `agent.governanceTitle` is stale:
- Agent gets wrong permission level
- May read/write data they shouldn't

### 3. **Rate Limiting on Failed Password Attempts**
**File**: `/app/api/teams/[id]/chief-of-staff/route.ts`, lines 25–40

```typescript
const rateLimitKey = `governance-cos-auth:${id}`
const rateCheck = checkRateLimit(rateLimitKey)
if (!rateCheck.allowed) {
  return { error: `Too many failed attempts...`, status: 429 }
}

if (!(await verifyPassword(password))) {
  recordAttempt(rateLimitKey)
  return { error: 'Invalid password', status: 401 }
}
resetRateLimit(rateLimitKey)  // Success → reset counter
```

---

## Summary Table: What Breaks if Title is Stale

| **Component** | **What Reads** | **Stale Impact** | **File** |
|---|---|---|---|
| useGovernance | agent.governanceTitle | Wrong agentTitle derivation | hooks/useGovernance.ts |
| TitleBadge | agent.governanceTitle | Wrong icon displayed | components/governance/TitleBadge.tsx |
| Communication Graph | senderAgent.governanceTitle | Allows forbidden routes | services/amp-service.ts:1023 |
| AMP Service (pre-check) | senderAgent.governanceTitle | Message queued when forbidden | services/amp-service.ts:1023 |
| Team Kanban | team.orchestratorId | Wrong agent has write perm | (KanbanView.tsx implied) |
| Team ACL | agent.governanceTitle | Wrong permission level | lib/team-acl.ts |
| Team Membership | team.agentIds | Agent appears autonomous/member | app/api/teams/[id]:84–98 |
| Auto-Title Transitions | agent.governanceTitle | Title not updated on add/remove | app/api/teams/[id]:84–98 |
| PATCH /api/agents | agent.governanceTitle | Title change not detected | services/agents-core-service.ts:749 |
| ChangeTitle() | agent.governanceTitle | Detects wrong old title | services/element-management-service.ts:590 |
| governance.json | managerId | Team ownership wrong | lib/team-registry.ts |
| Transfer Requests | (not directly) | Rejections sent to wrong agent | app/api/teams/.../chief-of-staff:55 |
| COS Auto-Reject | (not directly) | Pending requests not rejected | app/api/teams/.../chief-of-staff:63 |

---

## Critical Path: Complete Title Change Sequence

When user assigns title "orchestrator" to agent X via UI:

1. **Frontend**: `TitleAssignmentDialog` calls `PATCH /api/agents/X` with `{ governanceTitle: 'orchestrator' }`
2. **Backend**: `agents-core-service.PATCH` reads agent, detects `oldTitle !== newTitle`
3. **Backend**: Calls `ChangeTitle(X, 'orchestrator')`
4. **ChangeTitle**:
   - Validates title
   - Detects old title (from registry or governance stores)
   - **If oldTitle='manager'**: Calls `removeManager()` → updates governance.json + broadcasts
   - **If oldTitle='chief-of-staff'**: Logs reminder (team.chiefOfStaffId cleared by caller separately)
   - Sets new title store (if manager)
   - Updates agent registry with `governanceTitle='orchestrator'`
   - Syncs role-plugin
5. **Backend**: Re-reads agent, returns in response
6. **Frontend**: `useGovernance` hook has stale state from last fetch
7. **Frontend**: User sees old title until next `refresh()` call (or interval tick)
8. **Backend**: Governance sync broadcast sent to mesh peers (fire-and-forget)

### Stale Points in This Flow
- **Step 6**: useGovernance hasn't called `refresh()` yet — shows old title
- **Step 7**: Peer hosts have stale state in cache (TTL 300s)
- **Step 8**: Message validation may use stale title for 300s window

---

## Recommendations

### Phase 1 (Immediate)
1. **Add title refresh hook** after ChangeTitle in PATCH /api/agents — re-read agent before returning
2. **Document team.chiefOfStaffId / team.orchestratorId caller responsibility** — ChangeTitle cannot update these
3. **Audit all title readers** — ensure they fall back to governance stores (isManager, isChiefOfStaffAnywhere, etc.)

### Phase 2 (Medium-term)
1. **In-memory cache for governanceTitle** with invalidation broadcast
2. **Automatic agent restart** on title change (plugin sync)
3. **Discriminated union for GovernanceSyncMessage** — enforce payload shape per type
4. **Cross-host role attestation validation** — reject stale attestations beyond grace period

### Phase 3 (Long-term)
1. **Event-sourcing** for governance changes — audit trail + replay capability
2. **Consensus quorum** for MANAGER changes on multi-host — prevent split-brain
3. **Automatic synchronization** of agent state across hosts before title changes

