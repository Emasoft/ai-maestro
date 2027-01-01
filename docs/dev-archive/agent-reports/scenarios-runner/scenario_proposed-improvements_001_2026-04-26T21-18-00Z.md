---
scenario: SCEN-001 Title Change Lifecycle
run_id: 20260426T184411Z
report: reports/scenarios-runner/SCEN-001_2026-04-26T21-18-00Z.report.md
total_proposals: 8
priorities: P0=2 P1=3 P2=2 P3=1
---

# SCEN-001 — 11th-HOUR Proposed Improvements

This is the primary deliverable of SCEN-001. Each proposal is concrete, with file paths, line ranges, current code (or behavior), proposed change, verification, and priority.

DO NOT IMPLEMENT WITHOUT USER APPROVAL — these are prioritized for the user to review and selectively approve via the consolidated proposals workflow.

---

## P0 PROPOSALS

### P0-PROP-001: ChangeTitle pipeline allows transition to AUTONOMOUS while agent is in a team — leaves registry/team drift (BUG-002)

**Problem:** Clicking AUTONOMOUS while agent is MEMBER of a team passes all 31 ChangeTitle gates and reports SUCCESS. Result: `agent.governanceTitle = 'autonomous'`, `agent.team = null`, but `team.agentIds` still contains the agent's ID. This is a registry/team integrity violation. R3 says AUTONOMOUS title must be standalone (no team). Either (a) the transition should be REJECTED with a clear error ("agent is in team — leave team first"), OR (b) the pipeline should ATOMICALLY remove the agent from `team.agentIds` AND uninstall the team-only role-plugin during the transition.

**Root cause analysis:**
- `services/element-management-service.ts` ChangeTitle pipeline runs 31 gates.
- Gate 0 / Gate 1 / Gate 5-10 (team-membership invariants) likely don't cover the team→standalone case explicitly.
- The Gate that *should* fire is "if newTitle ∈ {AUTONOMOUS, MANAGER, MAINTAINER} AND agent is currently in a team, REJECT or AUTOMATICALLY-LEAVE-TEAM-FIRST".
- The actual log shows `architect → autonomous (31 gates, restart=true)` and HTTP 200 — so the pipeline thinks it succeeded.

**Concrete fix (option A — REJECT, recommended):**
In `services/element-management-service.ts` `ChangeTitle()`, find the gate that validates `newTitle` against current team membership. Add a guard:

```typescript
// Gate X: standalone-title-requires-no-team
if (['autonomous', 'manager', 'maintainer'].includes(desiredTitle.toLowerCase())) {
  const currentTeamId = await getAgentTeamId(agentId);
  if (currentTeamId) {
    return {
      ok: false,
      error: `Cannot change title to ${desiredTitle.toUpperCase()} while agent is in team "${currentTeamId}". Leave the team first via Profile → Team → Reassign → No team.`
    };
  }
}
```

**Concrete fix (option B — ATOMIC LEAVE-TEAM):**
In the same pipeline, when target title is standalone, ALSO remove the agent from `team.agentIds` in the same transaction. This requires updating both `agentRegistry.update()` and `teamRegistry.removeAgent()` atomically. Higher risk but better UX.

**Files:**
- `services/element-management-service.ts` (the ChangeTitle function)
- Add unit test in `tests/element-management-service.test.ts` covering: agent-in-team → ChangeTitle to AUTONOMOUS → expect rejection (option A) or expect agent removed from team.agentIds (option B).

**Verification:**
1. Create test agent → add to team (agent becomes MEMBER) → ChangeTitle to AUTONOMOUS via PATCH /api/agents/:id with body `{governanceTitle: 'autonomous'}`.
2. With option A: expect 400 + clear error message; team.agentIds still contains agent; agent.governanceTitle still member.
3. With option B: expect 200; team.agentIds no longer contains agent; agent.governanceTitle = autonomous; agent.team = null.

**Priority rationale:** P0 — registry integrity is foundational. Leaving inconsistent state can corrupt subsequent governance decisions and break cleanup flows.

---

### P0-PROP-002: SCEN-001 cannot run cleanly when no MANAGER exists on host (AUTHORING-001 inline fix needed)

**Problem:** SCEN-001's S017 says "click Create Team" but the Create Team button is DISABLED unless a MANAGER is assigned (R9.8). The scenario's prerequisite line "At least 1 existing team with available slots" is no longer adequate — what's actually needed is "at least 1 MANAGER on host". The scenario as written cannot complete on a host that lacks MANAGER (a clean-room).

**Concrete fix:** Edit `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md`:
1. Add a NEW step S017-pre BEFORE S017:
   ```
   #### S017-pre: Create scen001-manager AUTONOMOUS+MANAGER agent
   - **Action:** Click Create new agent → Create Agent → select Claude Code → enter `scen001-manager` → No team → MANAGER → Auto-create folder → Continue → Create Agent! → Let's Go!
   - **Goal:** A standalone MANAGER exists on host so subsequent team creation is allowed.
   - **Creates:** Agent `scen001-manager` with title=manager, plugin ai-maestro-assistant-manager-agent.
   - **Verify:** `GET /api/agents` shows agent with governanceTitle=manager.
   ```
2. Update S017 to reference the new MANAGER (rephrase "creates a team" to assume MANAGER exists, since it now does).
3. Add S035c to the cleanup phase: "Delete scen001-manager via Profile → Advanced → Danger Zone → Delete Agent → check folder → password → sudo".
4. Update `data_produced` frontmatter to list `scen001-manager` agent (temporary, created and deleted).
5. Update `prerequisites` to remove "At least 1 existing team with available slots" and replace with "Host has no MANAGER assigned (scenario will create one)".

**Verification:** Re-run SCEN-001 from a fresh state. Setup and Phase 0-7 should all pass without manual intervention.

**Priority rationale:** P0 — without this, SCEN-001 is BROKEN on any host without a MANAGER. The inline workaround I applied this run got me through cleanup, but every future SCEN-001 run will hit this wall.

---

## P1 PROPOSALS

### P1-PROP-001: Help panel auto-opens covering Sign-In button (ISSUE-001)

**Problem:** AI Maestro's help panel slides open at viewport-right on every cold dashboard load. The close button is positioned at `right: 0; transform: translateX(420px)` with `position: fixed; z-index: 50`. With viewport ≤ 1700px wide, the close button can sit AT or BEYOND the viewport's right edge (x=2296 in my run with 1920×1080 viewport), making it impossible for Playwright to click via normal `locator.click()`.

**Concrete fix:**
- Investigate `components/HelpPanel.tsx` (or wherever the help panel lives) and either:
  - (a) Don't auto-open on cold dashboard load — only show on first-ever-visit or via explicit user action.
  - (b) Constrain the close-button position to always be inside the viewport: `style={{ right: max(0, calc(100vw - 28px - 16px)) }}`.
- Add a smoke check: `expect(closeBtn.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)`.

**Verification:** Reload dashboard cold. Confirm either (a) help panel is closed by default, or (b) close button is visible at viewport-right edge.

**Priority rationale:** P1 — affects every UI scenario that runs on a fresh page. Worked around via dispatchEvent but should be fixed properly.

---

### P1-PROP-002: TitleAssignmentDialog overlay click-outside dismissal interferes with click events (ISSUE-002)

**Problem:** The dialog at `components/governance/TitleAssignmentDialog.impl.tsx:669` has an outer overlay div with `onClick={handleClose}` and an inner `motion.div` with `onClick={(e) => e.stopPropagation()}`. The `stopPropagation` doesn't always work for synthetic events created via `dispatchEvent({bubbles:true})` from JS (the event reaches the React handler in a different order than a real user click). This causes flaky behavior in automation: the overlay dismissal fires even when clicking the inner Confirm/Cancel/title-card buttons, silently aborting the user's action.

**Concrete fix:** In `TitleAssignmentDialog.impl.tsx:669`, replace overlay-onClick dismissal with explicit X button + ESC key. Specifically:

```tsx
// BEFORE (line 669)
<div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={handleClose}>
  <motion.div ... onClick={(e) => e.stopPropagation()}>

// AFTER
<div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
  {/* No onClick here — dismiss only via the X button (line 692) or ESC */}
  <motion.div ...>
```

Add `useEffect` to listen for ESC key and call `handleClose`. This pattern is already used in many other AI Maestro dialogs.

**Verification:** Re-run S015-S025 of SCEN-001 with the original Playwright `dispatchEvent` clicks. They should now work without needing `force:true`.

**Priority rationale:** P1 — affects any automation that uses synthetic mouse events on this dialog. Real users aren't affected (their clicks have proper event ordering), but Playwright force-clicks are a fragile workaround.

---

### P1-PROP-003: Sidebar agent-card click should immediately update Profile panel state (ISSUE-003)

**Problem:** Clicking a sidebar agent card sometimes doesn't refresh the right-side Profile panel until the user separately clicks the "Profile" button. This is a UX/automation reliability issue. Multiple SCEN-001 step transitions required redundant clicks.

**Concrete fix:** In `app/page.tsx` (or wherever `activeAgentId` is propagated to `AgentProfile`), ensure `AgentProfile` has a `useEffect` keyed on `activeAgentId` that re-fetches `/api/agents/:id` and `/api/agents/:id/local-config` immediately on selection change. The Profile panel should also visibly indicate "loading" during the fetch.

**Files:**
- `components/AgentProfile.tsx` — add `useEffect` on `agentId` change.
- `hooks/useAgents.ts` — verify the active-agent state is single-sourced.

**Verification:** Click a sidebar agent card → expect Profile panel to update within ~500ms with the new agent's data, without needing to click Profile button.

**Priority rationale:** P1 — affects user experience and automation reliability. Root cause likely in state-flow design.

---

## P2 PROPOSALS

### P2-PROP-001: Add a regression test for BUG-002 to tests/element-management-service.test.ts

**Problem:** BUG-002 (P0-PROP-001) shipped to production undetected because there's no test exercising the team→standalone title transition.

**Concrete fix:** Add the following test in `tests/element-management-service.test.ts`:

```typescript
describe('ChangeTitle — team-to-standalone transitions', () => {
  it('should reject ChangeTitle to AUTONOMOUS when agent is in a team', async () => {
    const agent = await createAgent({ name: 'test-bug002', governanceTitle: 'member' });
    const team = await createTeam({ name: 'test-team-bug002', agentIds: [agent.id] });
    const result = await ChangeTitle(agent.id, 'autonomous');
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/in team/i);
    // Cleanup
    await deleteTeam(team.id);
    await deleteAgent(agent.id, { alsoDeleteFolder: true });
  });
  it('should reject ChangeTitle to MANAGER when agent is in a team', async () => { /* similar */ });
  it('should reject ChangeTitle to MAINTAINER when agent is in a team', async () => { /* similar */ });
});
```

**Verification:** Run `yarn test`. Tests should fail until P0-PROP-001 is implemented; pass after.

**Priority rationale:** P2 — gates the P0 fix. Necessary but not user-facing.

---

### P2-PROP-002: Add Rule 0 verification step to scenario-setup.sh

**Problem:** scenario-runner has to enumerate all 20+ pre-existing user agents and verify none are touched. This is currently ad-hoc Rule 0 enforcement in the runner's brain, not in code.

**Concrete fix:** Modify `tests/scenarios/scripts/scenario-setup.sh` to add a Phase 0.5: list all agents and snapshot the registry. Modify `scenario-restore.sh` to compare post-cleanup registry against pre-cleanup snapshot and EMIT a clear list of any pre-existing agent that was modified or deleted (which is a Rule 0 violation by definition).

**Files:**
- `tests/scenarios/scripts/scenario-setup.sh` — add `cp ~/.aimaestro/agents/registry.json $BACKUP_DIR/registry-baseline.json` (already done implicitly via rewipe-list, but add explicit `BASELINE` marker file).
- `tests/scenarios/scripts/scenario-restore.sh` — add post-restore diff: emit `RULE-0-CHECK: <agent-name> WAS MODIFIED` for any pre-existing agent that doesn't byte-match.

**Verification:** Run any scenario, check the restore output for `RULE-0-CHECK` lines.

**Priority rationale:** P2 — defense-in-depth for Rule 0 compliance.

---

## P3 PROPOSALS

### P3-PROP-001: Document the dev-browser locator click vs JS dispatchEvent gotcha for future scenarios

**Problem:** This run learned (the hard way) that Playwright's `locator.click({force:true})` works where `dispatchEvent` doesn't, especially for React dialogs with click-outside dismiss patterns. This isn't documented anywhere visible to scenario authors.

**Concrete fix:** Add a section to `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` (the docstring section at top) describing:
- When to use `page.evaluate(() => { btn.dispatchEvent(...) })` (works for most static buttons)
- When to use `page.locator('selector').click({force:true})` (works for elements outside viewport, elements behind overlays, elements with React click-outside-dismiss patterns)
- When to use `page.click()` (works only if element is visible AND inside viewport AND no overlay intercepts pointer)

Also add a helper function `aim_force_click(selector)` that wraps the locator-click pattern.

**Files:**
- `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` — docstring + new helper.

**Verification:** Future scenarios can copy-paste `aim_force_click('button:has-text("Delete Forever")')` instead of reimplementing dispatchEvent.

**Priority rationale:** P3 — quality-of-life. Saves future scenarios time but doesn't fix any production bug.

---

## Summary

| Priority | Count | Total |
|----------|-------|-------|
| P0 | 2 | governance-pipeline drift + scenario-author-bug fix |
| P1 | 3 | UX dialog issues + sidebar reactivity |
| P2 | 2 | regression test + scenario-runner safety net |
| P3 | 1 | doc/helper improvement |
| **Total** | **8** | |

The two P0 items must be approved before SCEN-001 can be considered fully passing. P1 items are quality-of-life for automation. P2/P3 are nice-to-haves.

End of 11th-HOUR analysis.
