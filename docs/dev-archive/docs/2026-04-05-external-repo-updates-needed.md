# External Repository Updates Needed

**Date:** 2026-04-05
**Context:** Governance rules v2.0 implemented in ai-maestro main repo. These changes must be reflected in external repos.

---

## 1. ai-maestro-plugin (Emasoft/ai-maestro-plugin)

### skills/team-governance/SKILL.md — MAJOR UPDATE NEEDED

Current version is outdated (still references "open/closed" teams, missing all v2.0 rules).

**Changes required:**

1. Replace "open/closed" terminology:
   - "closed teams" → "teams"
   - "open teams" → "groups" (separate API: `/api/groups`)
   - Remove `type` parameter from team creation examples

2. Add **Manager Requirement** section:
   - Teams require MANAGER to exist before creation
   - Without MANAGER: all teams blocked, team agents hibernated
   - Error: "Teams require an existing MANAGER first"

3. Add **Auto-COS Creation** section:
   - When creating team without `chiefOfStaffId`, a COS agent is auto-created
   - The COS candidate must be an AUTONOMOUS agent (not already in a team)

4. Add **Title-Plugin Binding** section:
   - Every title has a default role-plugin (including MEMBER → programmer)
   - Joining team → auto MEMBER + programmer plugin
   - Leaving team → auto AUTONOMOUS + plugin stripped

5. Add **Agent Lifecycle Governance** section:
   - Wake/hibernate: only user, MANAGER (any agent), or COS (own team)
   - Team agents cannot wake without MANAGER on host

6. Add **Communication Graph** reference:
   - Include adjacency matrix or link to docs_dev/2026-04-03-communication-graph.md
   - 3-layer enforcement model

7. Update **Error codes**:
   - 400: "Teams require an existing MANAGER first"
   - 400: "Team operations are blocked: no MANAGER exists"
   - 400: "Title X requires team membership"
   - 403: "Only the MANAGER or the team's CHIEF-OF-STAFF can wake agents"
   - 403: "Cannot wake team agent: no MANAGER exists"

### skills/agent-messaging/SKILL.md — MINOR UPDATE

- Update communication graph if not already matching the adjacency matrix in CLAUDE.md

---

## 2. Role-Plugin Repos (6 repos)

Each role-plugin's `agents/<name>-main-agent.md` needs the governance rules for its title.

### Emasoft/ai-maestro-assistant-manager-agent
- Add: "You are the ONLY agent that can wake/hibernate ANY agent"
- Add: "Without you, all teams are blocked and team agents hibernated"
- Add: "You can create teams (COS auto-created if not specified)"
- Add: "You can message all titles (full graph access)"

### Emasoft/ai-maestro-chief-of-staff
- Add: "You can wake/hibernate agents in YOUR team only"
- Add: "You are auto-created when a team is created without a COS"
- Add: "Your COS title is immutable — it can only be removed by deleting the team"
- Add: "You can message all titles (full graph access)"

### Emasoft/ai-maestro-orchestrator-agent
- Add: "You CANNOT wake or hibernate agents"
- Add: "You can message: COS, ARCHITECT, INTEGRATOR, MEMBER"
- Add: "You CANNOT message: MANAGER, AUTONOMOUS"
- Existing: communication rules should match the graph

### Emasoft/ai-maestro-architect-agent
- Add: "You CANNOT wake or hibernate agents"
- Add: "You can message: COS, ORCHESTRATOR only"
- Existing: verify matches graph

### Emasoft/ai-maestro-integrator-agent
- Add: "You CANNOT wake or hibernate agents"
- Add: "You can message: COS, ORCHESTRATOR only"
- Existing: verify matches graph

### Emasoft/ai-maestro-programmer-agent
- Add: "You CANNOT wake or hibernate agents"
- Add: "You can message: COS, ORCHESTRATOR only"
- Add: "Your MEMBER title is auto-assigned when you join a team"
- Add: "Leaving a team reverts you to AUTONOMOUS and removes this plugin"

---

## 3. Priority Order

1. **team-governance skill** — highest priority (agents discover governance rules from this)
2. **MANAGER main-agent.md** — critical (MANAGER needs to know about team blocking)
3. **COS main-agent.md** — critical (COS needs wake/hibernate scope)
4. **Other 4 agent .md files** — medium (messaging restrictions)

---

## 4. Existing Scenario Updates Needed

### SCEN-001 (Title Change Lifecycle)
- S022: When reverting to MEMBER, now expects `ai-maestro-programmer-agent` installed (not "No Role Plugin")
- S023: Config tab should show programmer plugin (not empty)

### SCEN-002 (Teams Groups Agents)
- Add step: verify auto-COS creation when team created without COS
- Add step: verify team blocked without MANAGER

### SCEN-003 (Agent Creation Wizard)
- Step 4: MANAGER option should be grayed out with explanation when already assigned

### SCEN-005 (NEW — Manager Gate Team Lifecycle)
- Being created by agent — covers all R9/R10/R11 rules
