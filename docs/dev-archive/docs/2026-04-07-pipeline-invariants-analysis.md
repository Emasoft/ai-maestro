# Pipeline Invariants Analysis — 2026-04-07

## Missing Post-Execution Gates by Function

### DeleteAgent
Current gates: G00-G09 (auth, validate, archive, teams, sessions, credentials, gov-requests, registry, folder)

**Missing post-gates:**
- PG01: If deleted agent was AUTONOMOUS and had message subscriptions in Groups → unsubscribe from all groups
- PG02: If the team now violates R12 (missing a required title) → log warning to team's COS (or MANAGER if COS was deleted)
- PG03: If deleted agent had pending AMP messages in relay queue → drop them
- PG04: Clear sessionSecretHash from metadata (the archive has it, but the registry entry if soft-deleted still has it)
- PG05: Cancel any pending transfers involving this agent (R8.3)
- PG06: Clear session activity state (`sessionActivity.delete(sessionName)`) to prevent stale activity data

### DeleteTeam (NOT YET an all-in-one function — still in teams-service.ts)
Current: scattered across teams-service.ts deleteTeamById
**Needs: full all-in-one DeleteTeam pipeline**

Pre-gates needed:
- G00: Auth (only system-owner or MANAGER)
- G01: Team exists
- G02: Archive team data (for recovery)

Post-gates needed:
- PG01: All agents in the team → ChangeTitle to AUTONOMOUS (strips role-plugin)
- PG02: Clear chiefOfStaffId, orchestratorId
- PG03: Cancel all pending transfers involving this team (R8.3)
- PG04: Cancel all pending governance requests for this team
- PG05: Delete team tasks, documents, repos, kanban data
- PG06: Remove team from teams.json
- PG07: Notify MANAGER of team deletion

### ChangeTitle
Current gates: G00 (auth) through G23

**Missing post-gates:**
- PG01: If new title = MANAGER and old MANAGER exists → block (singleton, already handled in pre-gate)
- PG02: If removing MANAGER title → trigger blocking cascade (R9.8) — IS THIS DONE?
- PG03: If new title requires team membership but agent is AUTONOMOUS → return error (already in pre-gate G09)
- PG04: Revoke AID governance tokens (already done in G14b)
- PG05: If title changed FROM a team singleton (COS/ORCHESTRATOR) → clear the slot in the team

### ChangeTeam (add/remove from team)
Current: has auth but missing post-gates

**Missing post-gates when REMOVING from team:**
- PG01: If agent was COS → REFUSE (R4.7 — COS cannot be removed from agentIds)
- PG02: If agent was ORCHESTRATOR → clear orchestratorId on the team
- PG03: Change agent title to AUTONOMOUS (R11.5)
- PG04: If team now violates R12 → warn COS
- PG05: Cancel pending transfers for this agent from this team

**Missing post-gates when ADDING to team:**
- PG01: Check single-team constraint (R4.1) — agent not already in another team
- PG02: Auto-assign MEMBER title (R4.4) via ChangeTitle
- PG03: Verify agent exists (R4.9)

### WakeAgent
Current: Gate 0 (auth), creates session, starts program

**Missing post-gates:**
- PG01: Check if team is blocked (R10.5) — cannot wake team agents without MANAGER
- PG02: Set MAESTRO_AUTH env var (session secret) — DONE
- PG03: Set AGENT_WORK_DIR env var — DONE
- PG04: Verify program actually started (check tmux pane command after delay)

### HibernateAgent
Current: Gate 0 (auth), kills session

**Missing post-gates:**
- PG01: Clear session activity state
- PG02: Revoke session secret (metadata.sessionSecretHash) — invalidate old MAESTRO_AUTH
- PG03: Update registry status to offline
