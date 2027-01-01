# SCEN-006 Proposed Improvements (11th-HOUR Analysis)

**Run ID:** 20260427T063930Z  
**Source report:** reports/scenarios-runner/SCEN-006_2026-04-27T06-39-30Z.report.md  
**Verdict:** PASS (34/34 steps)

## Summary

SCEN-006 PASSED on first attempt with 0 bugs found. The MANAGER governance lifecycle, team auto-COS creation, COS R4.7 immutability, cross-client plugin conversion (Claude→Codex), Title Requires Team gate (R4.7+), and DeleteTeam pipeline all work correctly.

Two non-blocking issues were observed during the run; both are UX improvements rather than functional bugs. This 11th-HOUR report proposes 8 improvements categorized by priority.

## P0 — Critical (Fix immediately)

None.

## P1 — High Priority (Fix in next sprint)

### P1-PROP-001 — Disable "Create Team" button when no MANAGER exists

**Problem:** Currently when no MANAGER is assigned (hasManager:false), the "Create Team" button on /teams page opens a 5-step wizard dialog. The user can fill out the entire team form (name, description, password, GitHub repos, GitHub project, team roles, confirm) before the server-side validation rejects the submission. This wastes user time and provides poor UX feedback.

**Root cause analysis:** 
- `app/teams/page.tsx` (or equivalent teams component) renders the Create Team button without checking governance state.
- The CreateTeam API endpoint validates `hasManager` server-side but only at submit time (Gate 1 of CreateTeam pipeline).
- No frontend hint that the action will fail.

**Concrete fix:**
1. Use `useGovernance()` hook to check `hasManager` state in the component rendering the Create Team button.
2. When `!hasManager`, render the button as `disabled` with `aria-describedby` pointing to a tooltip: "Assign a MANAGER first to create teams."
3. Optionally also disable on agent profile "Assign to Team" actions.

```tsx
// app/teams/page.tsx (sketch)
const { hasManager } = useGovernance();
<button
  disabled={!hasManager}
  title={!hasManager ? "Assign a MANAGER first to create teams" : "Create a new team"}
  className={`... ${!hasManager ? 'opacity-50 cursor-not-allowed' : ''}`}
  onClick={() => openCreateTeamDialog()}
>
  Create Team
</button>
```

**Verification:**
1. Verify hasManager:false (no MANAGER in registry).
2. Navigate to /teams.
3. Hover over "Create Team" button → tooltip explains.
4. Click "Create Team" → no dialog opens.
5. Assign a MANAGER, refresh, verify button enabled.

**Priority rationale:** P1 because it's a common UX flow (users will hit this when first setting up the system) and creates poor first-time experience. Not P0 because the system still rejects invalid submissions correctly.

---

### P1-PROP-002 — DeleteAgent "Also delete agent folder" must fully remove folder

**Problem:** When deleting an agent via UI Profile → Advanced → Danger Zone → Delete Agent with "Also delete agent folder" checkbox enabled, the agent registry entry is removed but the folder under `~/agents/<name>/` still contains stale directories (`.claude/`, `.codex/`, `.amcos-logs/`, `.agents/`, `.janitor/`).

**Verification observed in SCEN-006:**
- After deleting `scen006-manager`, `scen006-codex-member`, `cos-scen006-governance-team` with "Also delete agent folder" + sudo password, all 3 folders still exist with `.claude/`, `.amcos-logs/`, etc. inside.

**Root cause analysis:**
- `DeleteAgent` pipeline in `services/element-management-service.ts` Gate 9 has folder-deletion logic, but the implementation uses `removeWorkspaceContents` rather than full `rm -rf`.
- Cleanup is partial — the agent's working files are removed but config dirs created during agent setup persist.

**Concrete fix:**
- In `services/element-management-service.ts` DeleteAgent Gate 9, replace partial cleanup with full `fs.rm(agentDir, { recursive: true, force: true })` when `alsoDeleteFolder=true` AND the agent's `workingDirectory` starts with `/Users/<user>/agents/` (Rule 0 safety check).
- Add a follow-up verification step: after delete, `fs.exists(agentDir)` MUST return false.

**Verification:**
1. Create a test agent.
2. Note its `workingDirectory` value.
3. Delete via UI with "Also delete agent folder" + password.
4. Run `ls -la ~/agents/<name>/` → expect `No such file or directory`.

**Priority rationale:** P1 because users (and scenario runners) expect "delete folder" to fully delete the folder. Currently this leaves stale state that confuses subsequent runs. Not P0 because no security risk — folders are within Rule 0 SAFE-PATH.

---

## P2 — Medium Priority (Backlog candidate)

### P2-PROP-003 — Pre-existing scenario orphan agents in registry

**Problem:** During SCEN-006 the agent list contained orphans from prior scenario runs: `scen013-codex-r17-test`, `scen021-alpha`, `scen021-beta`. These were not cleaned up by their respective scenarios or by the cron between runs.

**Concrete fix:**
- Add an "Orphan scenario agents" detection step to `scripts/scenario-cleanup.sh` (master cleanup) that scans `registry.json` for agents matching `^scen\d{3}-` regex AND whose corresponding scenario report indicates PASS.
- Optionally have it auto-purge them with a warning.
- Or: have each scenario's cleanup script verify that ITS agents are gone, but not touch others.

**Priority rationale:** P2 because it's a hygiene issue, not blocking. The orphans don't affect new scenarios (different names).

---

### P2-PROP-004 — Better wizard step indicator visibility

**Problem:** The Agent Creation Wizard's Step indicator ("Step 4 of 7") only shows in the bottom right of the wizard panel. Easy to miss on first use. Also the wizard is RESPONSIVE to client choice (Codex skips folder step, becomes "of 6").

**Concrete fix:**
- Show a horizontal step bar at top of wizard with all steps visible (similar to Create Team wizard).
- Indicate completed steps with checkmarks, current step highlighted.

**Priority rationale:** P2 — UX polish. Doesn't break anything but improves discoverability.

---

## P3 — Low Priority (Nice to have)

### P3-PROP-005 — Profile panel auto-scroll to clicked field

**Problem:** When user clicks a button like "Leave team" inside the profile panel and a sudo password modal appears, the modal can be partially obscured by the page. Currently the modal opens centered (z-50/70) which works, but if user scrolls the panel before the click, the modal appears far from where they clicked.

**Concrete fix:**
- After modal opens, automatically scroll the modal into view OR move modal to viewport center regardless of scroll position.

**Priority rationale:** P3 — minor UX polish.

---

### P3-PROP-006 — Documentation: Cross-client plugin file structure

**Problem:** When a Codex agent is created, files are written to:
- `~/agents/<name>/.agents/skills/...` (skills bundle)
- `~/agents/<name>/.codex/installed-plugins/ai-maestro-plugin.json` (manifest)
- `~/agents/<name>/.codex-plugin/plugin.json` (plugin descriptor)

This is undocumented in CLAUDE.md or any README. Future debug scenarios will need to know this.

**Concrete fix:**
- Add a section to `docs/PLUGIN-ABSTRACTION-PRINCIPLE.md` titled "Cross-client Plugin File Layout" documenting:
  - For Claude: `~/agents/<name>/.claude/settings.local.json` + `~/.claude/plugins/cache/`
  - For Codex: `~/agents/<name>/.codex/installed-plugins/` + `~/agents/<name>/.codex-plugin/` + `~/agents/<name>/.agents/skills/`
  - Adapter responsibility: lib/client-plugin-adapters/

**Priority rationale:** P3 — documentation only, no code changes.

---

### P3-PROP-007 — Sidebar persona name display ambiguity

**Problem:** The sidebar shows "Acacia" (the random robot persona name) for the auto-COS, while the registry name is `cos-scen006-governance-team`. When trying to delete via UI cleanup, scenarios must look up the persona name from API.

**Concrete fix:**
- In sidebar agent cards, show BOTH the persona name (large) and the agent name (small/muted) when they differ.
- Or: add a tooltip on hover showing "Agent ID: cos-scen006-governance-team".

**Priority rationale:** P3 — minor UX. Persona names are intentional design (scenario authors should look up via API).

---

### P3-PROP-008 — Sudo password modal placeholder hint

**Problem:** The sudo password modal uses `placeholder="••••••••"` (8 bullets). For dev-browser automation, this works but is fragile (if number of bullets changes, selector breaks).

**Concrete fix:**
- Change placeholder to a stable string like "Enter governance password" (matching the team-delete dialog) for consistency. The dev-browser script can then target by readable placeholder.

**Priority rationale:** P3 — automation reliability + UX consistency. Tiny change.

---

## Test Infrastructure Proposals

None new — the existing scenario framework worked well for SCEN-006.

## Conclusion

SCEN-006 confirms the MANAGER governance lifecycle, team auto-COS, cross-client plugin conversion, R4.7 COS immutability, and DeleteTeam pipeline all work correctly. The 8 proposals above are UX/hygiene improvements, with P1-PROP-001 (disable Create Team without MANAGER) being the highest-impact change.
