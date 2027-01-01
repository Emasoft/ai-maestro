# Communication Rule Fixes Applied — 2026-04-03

## Summary

8 communication rule issues fixed across 4 repos (ai-maestro-plugin + 3 role-plugin repos). All commits pushed to main.

## Fixes Applied

### S5 (HIGH) — Permission matrix row in REFERENCE.md
- **File**: `ai-maestro-plugin/skills/team-governance/references/REFERENCE.md` line 197
- **Before**: `| Message any agent (AMP) | Yes | Yes | Yes | Yes |`
- **After**: `| Message via AMP | Title-restricted | Team + COS + MANAGER | Team + COS + MANAGER | Unrestricted |`
- **Added note**: "AMP messaging between agents is governed by the title-based communication graph (see below). Normal agents (ARCHITECT, INTEGRATOR, MEMBER) can only reach COS and ORCHESTRATOR."
- **Commit**: `8b30d25` on `Emasoft/ai-maestro-plugin`

### S2 (MEDIUM) — Missing ORCHESTRATOR->ORCHESTRATOR routing suggestion
- **File**: `ai-maestro-plugin/skills/agent-messaging/reference/detailed-guide.md` line 286
- **Added row**: `| ORCHESTRATOR | ORCHESTRATOR | Route through CHIEF-OF-STAFF for cross-team coordination |`
- **Commit**: `8b30d25` on `Emasoft/ai-maestro-plugin` (same commit as S5)

### R1 (HIGH) — Open team references in assistant-manager
- **File**: `ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md`
- **Changes**:
  - Line 84-89: Replaced open/closed team type table with "All teams are closed (isolated messaging with COS gateway)"
  - Line 78-80: Changed "Closed-team members" to "Team members", "Preferred communication chain" to "Communication chain (mandatory)", removed open-team exception
  - Line 299: Removed "(type: open/closed)" from response template
  - Line 367: Removed "(type: open)" from example
- **Commit**: `bde8b4f` on `Emasoft/ai-maestro-assistant-manager-agent`

### R2 (HIGH) — Missing governance titles in assistant-manager
- **File**: `ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md` lines 56-66
- **Before**: "3 governance titles" (manager, chief-of-staff, member)
- **After**: "7 governance titles" (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS) with descriptions
- **Commit**: `bde8b4f` on `Emasoft/ai-maestro-assistant-manager-agent` (same commit as R1)

### R4 (MEDIUM) — ORCHESTRATOR incorrectly blocks AMIA
- **File**: `ai-maestro-orchestrator-agent/agents/ai-maestro-orchestrator-agent-main-agent.md` line 60
- **Before**: "You do NOT communicate directly with AMAMA, AMAA, or AMIA"
- **After**: "You do NOT communicate directly with AMAMA (route through AMCOS)"
- **Rationale**: The communication graph ALLOWS ORCHESTRATOR->INTEGRATOR and ORCHESTRATOR->ARCHITECT, so blocking AMIA and AMAA was incorrect
- **Commit**: `aa3cc45` on `Emasoft/ai-maestro-orchestrator-agent`

### R5 (MEDIUM) — ARCHITECT missing self-blocked path
- **File**: `ai-maestro-architect-agent/agents/ai-maestro-architect-agent-main-agent.md` lines 149-157
- **Added row**: `| ARCHITECT | Cannot message other architects directly | Route through ORCHESTRATOR |`
- **Rationale**: The adjacency matrix shows ARCHITECT->ARCHITECT is not allowed, but the "Cannot Message" table was missing this entry
- **Commit**: `8f9c405` on `Emasoft/ai-maestro-architect-agent`

## Repos & Commits

| Repo | Commit | Message |
|------|--------|---------|
| `Emasoft/ai-maestro-plugin` | `8b30d25` | fix: correct communication rules in governance skills |
| `Emasoft/ai-maestro-assistant-manager-agent` | `bde8b4f` | fix: correct communication rules in main-agent |
| `Emasoft/ai-maestro-orchestrator-agent` | `aa3cc45` | fix: correct communication rules in main-agent |
| `Emasoft/ai-maestro-architect-agent` | `8f9c405` | fix: correct communication rules in main-agent |

All pushed to `main` branch on each repo.
