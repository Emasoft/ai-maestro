# SCEN-006 Issues Handoff

**Date**: 2026-04-08
**Source**: SCEN-006 scenario test (Manager Gate Codex Client)
**Reports**: `tests/scenarios/reports/SCEN-006_20260408T183000.report.md`, `tests/scenarios/reports/scenario_proposed-improvements_006_20260408T183000.md`

---

## ISSUE-001: Agent auth via AID, not user password (P0 — SECURITY)

**Problem**: The MANAGER agent tried to authenticate to the wake API using the user's governance password. This is dangerous — agents must NEVER have access to user credentials.

**Root cause**: The AI Maestro API currently only supports user auth (LoginGate cookies). There's no agent-level authentication path. The AID (Agent Identity) system exists for inter-agent messaging but is not used for API auth.

**Solution**:
1. The server spawns agents and knows their identity (AID cryptographic keys, governance title, team). It should automatically authenticate agents by their AID token.
2. Add agent auth header: `Authorization: AID <token>` — the server validates the Ed25519 signature and resolves the agent's title/privileges.
3. API endpoints must check agent privileges based on governance title:
   - MANAGER: wake, hibernate, create agents, create teams (NEW), delete agents, delete teams
   - CHIEF-OF-STAFF: wake/hibernate agents in own team only
   - Other titles: no agent management privileges
4. **NEW GOVERNANCE RULE**: MANAGER can create teams (currently blocked). Update `docs/GOVERNANCE-RULES.md`.
5. Agents must NEVER have access to user password or user cookies. The server must reject any attempt by an agent process to use user auth tokens.
6. Agent auth should be automatic — the server injects the AID token into the agent's environment when spawning the tmux session.

**Files to modify**:
- `lib/agent-auth.ts` — Add AID-based auth resolution
- `server.mjs` — Inject `AIMAESTRO_AID_TOKEN` env var when spawning agent sessions
- `app/api/agents/[id]/wake/route.ts` — Accept AID auth
- `app/api/agents/[id]/hibernate/route.ts` — Accept AID auth
- `app/api/teams/route.ts` — Allow MANAGER to create teams
- `scripts/agent-wake.sh` — Use AID token instead of password
- `docs/GOVERNANCE-RULES.md` — Add R16: MANAGER can create teams

---

## ISSUE-002: Delete agent only from profile panel danger zone (P0 — UX)

**Problem**: Multiple delete paths exist (sidebar context menu, profile panel danger zone). The sidebar "Delete agent" button doesn't work for offline agents because the profile panel doesn't load.

**Solution**:
1. **Remove** the sidebar context menu "Delete agent" button entirely
2. The ONLY path to delete an agent: select agent card → profile panel loads → Advanced tab → Danger Zone → Delete Agent button → DeleteAgentDialog
3. The profile panel MUST load regardless of agent state (online, hibernated, offline, exited)
4. Selecting an agent card in the sidebar must ALWAYS navigate to the agent page and show the profile panel

**Files to modify**:
- `components/AgentList.tsx` — Remove "Delete agent" from sidebar context menu
- `app/page.tsx` — Ensure profile panel renders for all agent states
- `components/AgentProfilePanel.tsx` (or equivalent) — Decouple from terminal/WebSocket state

---

## ISSUE-003: Make delete API all-in-one (P0 — RELIABILITY)

**Problem**: The delete API doesn't reliably handle all cleanup steps. Agent folders persist after deletion.

**Solution**: Use the `make-all-in-one` approach. The delete pipeline must handle ALL of these in order:
1. If agent has a team title, strip it (→ AUTONOMOUS)
2. If agent has a tmux session, send `/exit` and wait for graceful shutdown
3. If tmux session doesn't stop within 10s, force-kill it
4. Uninstall all locally-scoped plugins
5. Remove agent from registry
6. Archive to cemetery
7. If "delete folder" checked: remove `~/agents/<name>/` directory
8. If any step fails, log the failure but continue with remaining steps
9. Return a detailed result showing what succeeded and what failed

**Files to modify**:
- `app/api/agents/[id]/route.ts` (DELETE handler)
- `services/element-management-service.ts` — `DeleteAgent()` pipeline
- `lib/agent-registry.ts` — Ensure cleanup is thorough

---

## ISSUE-004: MANAGER manages team lifecycle (P1 — GOVERNANCE)

**Problem**: Auto-COS is created hibernated. The MANAGER must decide when to wake agents.

**Solution**: Don't auto-wake. Instead, improve the MANAGER's persona so it proactively handles team setup:
- When user asks "create a team for project X", MANAGER should:
  1. Create the team (NEW: allowed by updated governance rules from ISSUE-001)
  2. Wake the COS
  3. Brief the COS with project requirements
  4. Optionally create and wake additional team members

**Files to modify**:
- `agents/ai-maestro-assistant-manager-agent` repo → `agents/ai-maestro-assistant-manager-agent-main-agent.md`
- Add team lifecycle instructions to the MANAGER persona

---

## ISSUE-005: Zoom view stays online-only (NO CHANGE)

By design. Zoom shows active agents at a glance. Showing hundreds of hibernated agents would clutter the page.

---

## ISSUE-006: Profile panel must work for ALL agent states (P0 — UX)

**Problem**: Profile panel only loads for agents with active terminal sessions. Offline/hibernated agents can't be managed.

**Solution**:
1. Profile panel loads from registry data, NOT from terminal/WebSocket state
2. Selecting ANY agent card (online, hibernated, offline) shows the full profile panel
3. Changes while hibernated are RECOMMENDED (safer — no active work to disrupt)
4. All-In-One functions must handle graceful degradation for changes to active agents:
   - Plugin removal: agent uses cached version until next restart
   - Title strip: defer privilege removal, warn agent to finish current task
   - Team removal: hibernate agent first, then strip title
   - MCP/LSP removal: graceful disconnect, not crash

**Files to modify**:
- `app/page.tsx` — Render profile panel for all agent states
- `components/AgentProfilePanel.tsx` — Decouple from terminal
- `services/element-management-service.ts` — Graceful transitions in Change* functions

---

## ISSUE-007: Wizard mentions wake but leaves agent hibernated (P3 — UX)

**Problem**: Codex agent wizard completion page shows generic "launch manually" steps.

**Solution**: For team agents, show: "Your agent is registered in the team. The MANAGER or you can wake it from the dashboard." Leave it hibernated. The wake button is already visible in the empty terminal view.

**Files to modify**:
- `components/AgentCreationWizard.tsx` — Differentiate completion text for team agents

---

## ISSUE-008: Team delete defaults to strip + hibernate only (P1 — GOVERNANCE)

**Problem**: Delete Team dialog has "Also delete all agents" checkbox which is a dangerous shortcut.

**Solution**:
1. **REMOVE** the "Also delete all agents in this team" checkbox from Delete Team dialog
2. **REMOVE** any bulk-delete code path
3. Default team delete behavior: strip all titles → AUTONOMOUS, hibernate all agents
4. Only the MANAGER can delete agents after team deletion, and it must do so step by step:
   - Delete team (auto-strips titles, auto-hibernates)
   - Delete each agent individually via the All-In-One delete API (same as Danger Zone button)
5. The user can also delete agents individually from Profile → Danger Zone
6. **Single source of truth**: The All-In-One delete function is the ONLY way to delete an agent in the entire codebase. No shortcuts, no bulk delete, no alternative paths.

**Files to modify**:
- `components/sidebar/TeamListView.tsx` — Remove checkboxes from Delete Team dialog
- `services/governance-service.ts` — Remove bulk-delete code, keep strip-titles + hibernate
- `app/api/teams/[id]/route.ts` — DELETE handler only strips titles + hibernates
- MANAGER main-agent.md — Add step-by-step team teardown instructions

---

## Implementation Priority

1. **ISSUE-006** (P0): Profile panel for all agent states — unblocks everything else
2. **ISSUE-002** (P0): Single delete path via profile panel danger zone
3. **ISSUE-003** (P0): All-in-one delete pipeline
4. **ISSUE-001** (P0): AID-based agent auth — security critical
5. **ISSUE-008** (P1): Team delete simplification
6. **ISSUE-004** (P1): MANAGER persona improvements
7. **ISSUE-007** (P3): Wizard text update

ISSUE-005 requires no changes.

---

## Related Commits

- `dfcf7b9b` — Renamed SCEN-006 agent names
- `56cb4144` — Rewrote SCEN-006 to comply with Rule 6
- `575e9714` — Added How-To section to scenario rules
- `61149b10` — Clarified terminal interaction in How-To
- `002c99e0` — Expanded teams by default + brighter tabs
