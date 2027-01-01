---
scenario: SCEN-005 manager-gate-team-lifecycle
version: "2.0"
run_id: 20260427T052243Z
report: SCEN-005_2026-04-27T05-22-43Z.report.md
created_at: 2026-04-27T06:30:00Z
total_proposals: 9
p0_count: 0
p1_count: 4
p2_count: 4
p3_count: 1
---

# 11th-HOUR Improvement Proposals — SCEN-005 (Run 2)

After the scenario completed (PASS, 0 bugs), this analysis identifies improvement opportunities discovered through:
1. Drift between scenario authoring and current UI (4 issues)
2. UX friction observed during automated execution (3 issues)
3. Architectural gaps that block scenario testing (2 issues)

All proposals are PROPOSALS only — implementation requires user approval (Phase 2-3 of the autonomous protocol).

---

## P1 — High Priority

### P1-PROP-001 — Restore local task storage OR auto-link GitHub Project on team creation

**Source step:** S041 (kanban quick-add)

**Problem:**
The DeleteTeam pipeline removed local task storage. `POST /api/teams/{id}/tasks` now returns 400: "Cannot create task: team has no GitHub Project linked". This breaks SCEN-005 Phase 7 (kanban) for any team without a GitHub Project link.

The TeamCreationWizard supports linking a GitHub Project but doesn't require it. The simple sidebar form doesn't even expose the option. Most test/dev teams won't have a GitHub Project, making kanban completely inaccessible.

**Root cause:**
`services/teams-service.ts:697`:
```ts
if (!team.githubProject) {
  return { error: 'Cannot create task: team has no GitHub Project linked', status: 400 }
}
```

**Proposed fix (option A — simplest):**
Restore local task storage as a fallback when no GitHub Project is linked. Modify `services/teams-service.ts`:
```ts
if (!team.githubProject) {
  // Fall back to local task storage for teams without GitHub Project
  return await createLocalTask(teamId, taskInput)
}
// Otherwise use GitHub Project as source of truth
return await ghProject.createTask(team.githubProject, taskInput)
```

This requires reintroducing `lib/task-registry.ts` (likely deleted) for local CRUD.

**Proposed fix (option B):**
Update SCEN-005 Phase 7 to either skip kanban OR include a GitHub Project link in S027.

**Verification:**
After fix, `curl -X POST localhost:23000/api/teams/{teamId}/tasks -d '{"subject":"test","status":"backlog"}'` should return 201 even for teams without GitHub Project.

**Priority rationale:** P1 because it blocks the kanban part of SCEN-005, but the scenario passed overall (kanban skip is acceptable).

---

### P1-PROP-002 — Show agent NAME in sidebar tooltip / display alongside persona LABEL

**Source step:** S075

**Problem:**
Auto-COS agents show their persona LABEL (random robot name like "Aindrea", "Lydia") in the sidebar. The agent NAME (kebab-case identifier like "cos-scen-test-governance-team") is hidden. The Delete confirmation dialog requires the NAME, but a user looking at the sidebar can't easily find it.

This forces scenario cleanup to query the API to map persona → name, then scroll/search the sidebar.

**Root cause:**
`components/SessionList.tsx` and AgentList renders `agent.label` (persona) as primary, `agent.name` (kebab) only as secondary in expanded view. In compact (avatar grid) view, only label is visible.

**Proposed fix:**
1. Add `title="agent name: <agent.name>"` attribute on the persona name <h3> in `AgentList.tsx`
2. OR display both: `<h3>{label}<span class="text-xs">{name}</span></h3>`
3. Show agent NAME in the agent profile header at top (currently only label is shown)

**Verification:**
Hover over an avatar in compact view → tooltip shows "cos-scen-test-governance-team". Profile header shows BOTH "Lydia" and "cos-scen-test-governance-team".

**Priority rationale:** P1 — affects automation reliability (cleanup scripts), debugging clarity, and UX intuition.

---

### P1-PROP-003 — Make "Create Team" form accept zero agents (auto-COS only)

**Source step:** S025-S027

**Problem:**
The simple sidebar `Create Team` form (in `TeamListView.tsx`) requires at least 1 selected agent. The `Auto-create COS` semantic (where the server creates a fresh COS agent and sets it as chiefOfStaffId) is only available via the full wizard at `/teams` page. Two different create flows for what should be one team-creation pipeline.

Scenario S027 says "Leave the COS selection empty (auto-generate), click Create/Submit" — but the sidebar form has no COS dropdown and won't allow zero agents. Forced switch to full wizard.

**Root cause:**
`components/sidebar/TeamListView.tsx:367`:
```ts
if (!name.trim() || selectedIds.size === 0) return
```

**Proposed fix:**
1. Allow zero `selectedIds` in sidebar form. Form passes `agentIds: []` to API.
2. The `services/teams-service.ts:223` already auto-creates a COS when no `chiefOfStaffId` is provided. The sidebar form just needs to omit `chiefOfStaffId` and accept empty `agentIds`.
3. UI nicety: when no agents selected, show "An auto-COS agent will be created. You can add members later." message above submit.

**Verification:**
Sidebar form with name="t" and zero selected → submit succeeds, team created with auto-COS as the only member.

**Priority rationale:** P1 — UI inconsistency between two flows confuses users and makes scenario authoring brittle.

---

### P1-PROP-004 — Add "Delete Agents Too" checkbox to DeleteTeam dialog

**Source step:** S071

**Problem:**
SCEN-005 S071 expects "Delete Agents Too" to be selectable to fully clean up team + members. Current UI only has "Delete Team" with Keep-Agents semantics. To delete agents AFTER deleting the team requires manual click-through-each-agent in the sidebar.

For scenario cleanup, this means O(N) agent-delete clicks per team — slow and error-prone.

**Root cause:**
`components/teams/DeleteTeamDialog.tsx` (or equivalent — TBD by codebase grep) does not include a checkbox option.

**Proposed fix:**
Add an `<input type="checkbox" id="alsoDeleteAgents">` next to the password field in the second dialog. When checked, the API receives `deleteAgents: true` flag. The DeleteTeam pipeline then triggers DeleteAgent for each team member after the team is removed.

Server-side: extend the existing DeleteTeam pipeline (8 gates) with an optional 9th gate "DeleteTeamAgents" that runs only when flag is set.

**Verification:**
Check the box → click Delete Team → password → verify team AND all members deleted via single transaction.

**Priority rationale:** P1 — frequently needed for scenario cleanup, slows down automation, requires multi-step manual cleanup otherwise.

---

## P2 — Medium Priority

### P2-PROP-005 — Update SCEN-005 S047 assertion (AUTONOMOUS has mandatory plugin)

**Source step:** S047

**Problem:**
SCEN-005 S047 says: "Verify no role-plugin installed. Goal: Plugin removed when title reverted to AUTONOMOUS (R11.3)". 

Current architecture (R9.13) requires AUTONOMOUS agents have `ai-maestro-autonomous-agent` plugin installed. So the assertion "no role-plugin" is outdated — the SWAP happens (programmer → autonomous) but plugin is NOT removed.

**Root cause:**
Scenario authored before R9.13 mandated AUTONOMOUS plugin.

**Proposed fix:**
Update SCEN-005 S047:
- **Goal:** Plugin SWAPPED to `ai-maestro-autonomous-agent` when title reverted to AUTONOMOUS (R9.13).
- **Verify:** `settings.local.json` shows `ai-maestro-autonomous-agent`:true and `ai-maestro-programmer-agent` is NOT present.

**Priority rationale:** P2 — scenario passes anyway (no functional regression), but assertion text is misleading.

---

### P2-PROP-006 — Add "Recover Last Used MANAGER" hint when assigning standalone titles

**Source step:** S008/S019/S051

**Problem:**
The Title Assignment Dialog correctly disables MANAGER when one already exists ("scen-test-manager already holds this title"). But there's no UX path to "transfer manager" or "force-replace" without first navigating to the existing manager and demoting them. This was awkward during scenario S063-S065.

**Root cause:**
UI doesn't surface the singleton-replace path. Users must:
1. Note who has MANAGER
2. Navigate to that agent's profile
3. Open title dialog
4. Demote them
5. Navigate back to target agent
6. Open title dialog
7. Promote them

7 clicks for a singleton swap.

**Proposed fix:**
On the disabled MANAGER card, add: "Currently held by `<managerName>`. [Transfer here]". Clicking [Transfer here] opens a confirmation: "Demote <managerName> and promote <thisAgent>?". On approve + password, runs both ChangeTitle ops atomically.

**Verification:**
With agent A as MANAGER, click MANAGER on agent B → "Transfer here" → password → both ops run.

**Priority rationale:** P2 — UX improvement, not blocking.

---

### P2-PROP-007 — Sidebar `+` button popover renders off-viewport on left

**Source step:** S013/S033

**Problem:**
The "Create new agent" `+` button's dropdown menu (with "Create Agent" item) renders at `right: 0` of the parent button. Since the button is at the left edge of the sidebar, the menu's actual x-coordinate is `-17px` — off-viewport-left.

Headless Playwright clicks fail with "intercepts pointer events" until the menu closes. Force-click works but is unreliable.

**Root cause:**
`components/AgentList.tsx:652`:
```tsx
<div className="absolute right-0 top-full mt-1 w-52 ...">
```
`right-0` aligns to the trigger's right edge. With trigger at sidebar left, the popover spills off-screen.

**Proposed fix:**
Change to `left-0` (aligns to trigger's left edge), OR use a measured-position dropdown that auto-flips to the visible side.

**Verification:**
Inspect popover rect after clicking `+` → x should be >= 0.

**Priority rationale:** P2 — automation friction; visible bug only at headless 1920x1080 with sidebar on left edge.

---

### P2-PROP-008 — Bulk-delete agents via Settings → Agent Management

**Source step:** Cleanup phase (S073-S075)

**Problem:**
Deleting 4 test agents took ~4 round trips per agent (sidebar click → Profile tab → Advanced tab → Danger Zone → Delete Agent → checkbox → name input → Delete Forever → password modal → Confirm). Total: ~12 clicks/keypresses per agent. For 4 agents: ~48 interactions.

For scenario cleanup, this is the slowest part of the run.

**Proposed fix:**
Add a Settings → Agent Management page with bulk-select + bulk-delete. Similar to the cemetery page but for live agents. Filter by name prefix (`scen-test-*`), select all, single password prompt, atomic delete.

**Verification:**
Settings → Agents → filter "scen-test-" → 4 results → check all → Delete Selected → password → all 4 gone.

**Priority rationale:** P2 — significantly speeds up scenario cleanup, also useful for general user cleanup.

---

## P3 — Low Priority

### P3-PROP-009 — Persona name uniqueness conflict resolution UX

**Source step:** S034 (peripheral observation)

**Problem:**
The Auto-COS agent gets a random persona name (Aindrea, Lydia, etc.) from a pool of 50 robot names. With many active teams, name collisions become possible. Currently there's no fallback or numbering.

**Root cause:**
`services/teams-service.ts:229` picks a random index 1-50 without uniqueness check.

**Proposed fix:**
On collision, append `-2`, `-3`, etc. (e.g., `Aindrea-2`). Or display a "Persona name in use" warning at team creation if name happens to collide.

**Priority rationale:** P3 — rare issue, safe failure (non-unique label is OK as long as `agent.id` is unique), low-impact.

---

## Summary of Proposals by Affected Layer

| Layer | Proposals | Count |
|-------|-----------|-------|
| API / Backend | P1-PROP-001 (restore local tasks), P1-PROP-004 (DeleteTeam flag) | 2 |
| Frontend / UX | P1-PROP-002, P1-PROP-003, P2-PROP-006, P2-PROP-007, P2-PROP-008, P3-PROP-009 | 6 |
| Scenario authoring | P2-PROP-005 (update S047) | 1 |

## Implementation Recommendations

If user approves a subset for Phase 3 implementation:
- **P1-PROP-001** is the simplest (restore local task storage as fallback) and has highest test-coverage value
- **P1-PROP-002** is a 1-line tooltip change with high UX payoff
- **P1-PROP-003** unblocks UI consistency
- **P1-PROP-004** has highest cleanup-velocity payoff but requires DeleteTeam pipeline modification (1 new gate)
- **P2-PROP-005** is a scenario-only edit (no code change needed)
- **P2-PROP-007** is a 1-character CSS class change

Recommended Phase 3 batch: P1-PROP-001, P1-PROP-002, P1-PROP-003, P2-PROP-005, P2-PROP-007 (low-risk, high-value)
