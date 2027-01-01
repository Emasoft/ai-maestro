# Minimalist Plan: AID-Based Governance Enforcement

**Goal:** Allow AID to enforce title/team restrictions on sensitive API commands, using what already exists, with minimal new code.

**Principle:** Read-only/UI endpoints stay open. Only mutating governance-sensitive endpoints require authentication.

---

## What Already Exists (and works)

| Component | Status | Location |
|-----------|--------|----------|
| Ed25519 keypair generation | Working | `aid-init.sh`, `aid-helper.sh` |
| AMP API key generation + validation | Working | `lib/amp-auth.ts` |
| Agent registration → API key provisioning | Working | `POST /api/v1/register` → `amp-service.ts` |
| Auth header validation | Working | `lib/agent-auth.ts` → `authenticateAgent()` |
| Agent → agentId resolution | Working | `authenticateAgent()` returns `agentId` from Bearer token |
| Governance role lookup | Working | `lib/governance.ts` → `isManager()`, `isChiefOfStaff()`, `getManagerId()` |
| Agent record with title | Working | `lib/agent-registry.ts` → `getAgent(id).governanceTitle` |
| Team membership lookup | Working | `lib/team-registry.ts` → `getTeam(id).agentIds` |

**All the pieces exist. They just aren't wired together in one place.**

---

## The Plan: 3 Changes

### Change 1: Centralized Authorization Helper (~50 lines)

**New file:** `lib/authorization.ts`

```typescript
import { getAgent } from '@/lib/agent-registry'
import { getManagerId, isChiefOfStaffAnywhere } from '@/lib/governance'
import { loadTeams } from '@/lib/team-registry'

export type AuthAction = 'modify-agent' | 'delete-agent' | 'create-team' | 'delete-team' 
  | 'modify-team' | 'send-command' | 'manage-skills' | 'manage-plugins'

export interface AuthorizationResult {
  allowed: boolean
  reason?: string
}

/**
 * Determine if an authenticated agent (or system-owner) is authorized
 * for a specific action on a target resource.
 *
 * Rules:
 * - System-owner (no agentId) → allowed for everything
 * - MANAGER → allowed for everything
 * - COS → allowed for agents in their own team
 * - Others → allowed for self only (read own config)
 */
export function authorize(
  callerAgentId: string | undefined,
  action: AuthAction,
  targetAgentId?: string,
  targetTeamId?: string,
): AuthorizationResult {
  // System-owner (web UI) → always allowed
  if (!callerAgentId) return { allowed: true }

  // MANAGER → always allowed
  if (callerAgentId === getManagerId()) return { allowed: true }

  // COS → allowed for own team agents
  const teams = loadTeams()
  const cosTeam = teams.find(t => t.chiefOfStaffId === callerAgentId)
  if (cosTeam && targetAgentId) {
    if (cosTeam.agentIds?.includes(targetAgentId)) return { allowed: true }
    return { allowed: false, reason: `COS can only ${action} agents in own team` }
  }

  // Self-modification (agent modifying its own config) — limited actions
  if (targetAgentId === callerAgentId) {
    const selfActions: AuthAction[] = ['manage-skills', 'manage-plugins']
    if (selfActions.includes(action)) return { allowed: true }
  }

  return { allowed: false, reason: `${action} requires MANAGER or own-team COS authority` }
}
```

### Change 2: Add Auth to Unprotected Sensitive Endpoints

Add `authenticateAgent()` + `authorize()` to these HIGH-risk endpoints only:

| Endpoint | Action | Why |
|----------|--------|-----|
| `PATCH /api/agents/[id]` | `modify-agent` | Can change title, plugin, name, folder — governance-critical |
| `DELETE /api/agents/[id]` | `delete-agent` | Permanently destroys agent |
| `POST /api/sessions/[id]/command` | `send-command` | Can execute arbitrary commands in agent's tmux |
| `POST /api/sessions/[id]/restart` | `modify-agent` | Already has partial auth — needs the authorize() call |

**NOT changed** (stay open):
- `GET` endpoints (read-only, needed for UI rendering)
- `POST /api/agents` (CreateAgent — system-owner action via wizard)
- `GET /api/teams`, `GET /api/agents` (list views)
- `GET /api/sessions` (auto-discovery)
- `GET /api/governance` (dashboard status)
- All settings/config read endpoints

### Change 3: Auto-Provision AMP API Key on Agent Creation

In `CreateAgent` pipeline (element-management-service.ts), add after G09:

```
G10: Auto-register agent with AMP provider
  → Call createApiKey(agent.id, 'default', `${name}@default.local`)
  → Store the key in ~/.agent-messaging/agents/<name>/api-key
  → Agent's scripts can auto-detect and use it
  → No manual amp-register.sh needed
```

This means every agent gets an API key at birth. When the agent makes API calls (via its skills/scripts), it can include `Authorization: Bearer <key>` and be properly identified.

---

## What This Does NOT Do (deferred to Phase 2)

1. **AID-to-AMP bridge** — Ed25519 proof → AMP key exchange. Not needed yet because auto-provisioning gives keys at creation time.
2. **Scope-based permissions** — AMP keys stay all-or-nothing. Title-based RBAC is sufficient.
3. **Remove SF-058 bypass** — System-owner (no headers) still gets full access. This is correct for localhost web UI.
4. **Mobile/remote auth** — No login system. Tailscale IP filter remains the access control for remote.
5. **Directory guard hook** — Separate from AID. Will be implemented in ai-maestro-plugin.

---

## Endpoint Classification

### Tier 1: Governance-Protected (require auth + RBAC)
- `PATCH /api/agents/[id]` — modify agent config
- `DELETE /api/agents/[id]` — delete agent
- `POST /api/sessions/[id]/command` — send tmux command
- `POST /api/sessions/[id]/restart` — restart agent session
- `POST /api/agents/[id]/wake` — wake agent (ALREADY PROTECTED)
- `POST /api/agents/[id]/hibernate` — hibernate agent (ALREADY PROTECTED)
- `POST /api/teams` — create team (ALREADY PROTECTED)
- `DELETE /api/teams/[id]` — delete team
- `POST /api/teams/[id]/chief-of-staff` — assign COS
- `POST /api/governance/transfers/[id]/resolve` — approve transfer (ALREADY PROTECTED)

### Tier 2: Open (no auth needed)
- All GET endpoints (UI rendering, navigation, status)
- `POST /api/agents` (CreateAgent — wizard action, system-owner)
- `POST /api/v1/register` (AMP registration — open by design)
- `GET /api/sessions` (auto-discovery)
- All settings/config pages
- Health/status endpoints

---

## Implementation Order

```
1. Create lib/authorization.ts (50 lines, zero risk)
2. Add auth to PATCH/DELETE /api/agents/[id] (10 lines per endpoint)
3. Add auth to POST /api/sessions/[id]/command (10 lines)
4. Add G10 auto-key-provisioning to CreateAgent (20 lines)
5. Test: create agent → verify API key generated → verify PATCH requires auth
```

Total: ~100 lines of new code. All existing tests continue to work because system-owner access (no headers) is unchanged.
