---
scenario: SCEN-008 — Manager Gate Team Lifecycle (No-Plugin Client)
report_ref: reports/scenarios-runner/SCEN-008_2026-04-30T04-36-17Z.report.md
generated_at: 2026-04-30T04:36:17Z
total_proposals: 5
priorities:
  P0: 1
  P1: 2
  P2: 2
  P3: 1
---

# 11th-HOUR Analysis — SCEN-008 Proposals

This file lists post-run improvement proposals for the user to review and approve. **No implementation in this run** — these wait for explicit user approval.

The Rule-4 in-run fix (BUG-001 in DeleteTeam) is **already committed** as `047f2f33` and is NOT a proposal — it is a landed bug fix. The proposals below are about additional issues found during the run that were NOT fixed in-place.

---

## P0 Proposals (highest priority)

### P0-PROP-001: Add a UI "Leave team" / "No team" option for non-COS team agents

**Problem:** SCEN-008 step S018 (and SCEN-007 P0-PROP-001) called for a Gemini member agent to leave its team via the UI. But the dashboard has NO "Leave team" button anywhere. The only adjacent control is "Reassign" on the agent profile, which lists the existing teams but does NOT include "No team" / "(none)" / "Standalone" as an option. Result: the only way to detach an agent from its team is to delete the team entirely (cascade revert via DeleteTeam Keep Agents path), which is way too coarse.

This blocks several legitimate workflows:
- Demote a MEMBER to AUTONOMOUS without disbanding the team
- Move an INTEGRATOR off team A and onto no team while reassigning later
- Test-cleanup a single test member without taking down the whole team

The Title Assignment Dialog says "AUTONOMOUS — Only available to standalone agents. Remove this agent from its team first." but provides no actual UI for the prerequisite ("Remove this agent from its team first").

**Root cause:** UI gap in the agent profile panel. The corresponding API exists (`PATCH /api/agents/<id>` with `{ team: "" }` triggers `ChangeTeam` pipeline that auto-transitions title to AUTONOMOUS per R11.5), but no button calls it.

**Proposed fix:**

In `components/agent-profile/OverviewTab.tsx` (or wherever the team/Reassign controls render), when the agent is currently in a team:
1. Add a "Leave team" button next to the existing "Reassign" button.
2. On click, open a confirmation dialog: "Remove `<persona-name>` from team `<team-name>`? Agent will become AUTONOMOUS and hibernate."
3. Submit governance password (sudo modal).
4. Call `PATCH /api/agents/<id>` with `{ team: "" }`.

Alternatively, add "(none)" / "No team (Autonomous)" as the first option in the existing Reassign dropdown.

**Verification:** After applying, run `dev-browser <<EOF ... EOF` to verify a MEMBER agent can transition to AUTONOMOUS via UI without team deletion. Update SCEN-007 and SCEN-008 to use the new path.

**Files involved:**
- `components/agent-profile/OverviewTab.tsx` (UI)
- `services/element-management-service.ts::ChangeTeam()` (already exists)
- `services/element-management-service.ts::ChangeTitle()` (R11.5 transition logic — already exists)

**Priority rationale:** P0 because **two consecutive scenarios (SCEN-007 and SCEN-008) cannot complete a documented user flow** because of this gap. The API supports the transition; only the UI is missing. Low implementation cost, high value.

---

## P1 Proposals (next priority)

### P1-PROP-001: Pre-test baseline validation — detect and warn about orphan teams/agents

**Problem:** STATE-WIPE faithfully restores the pre-test backup byte-for-byte. If the pre-test state contains data corruption from prior failed runs (e.g., an orphan team with `agentIds` pointing at deleted agents — exactly what BUG-001 was caused by), the corruption persists across runs. The runner cannot distinguish "expected pre-existing state" from "drift that should be cleaned".

In SCEN-008 the orphan `scen8-noplugin-team` (different team-id from this run's test team) had been sitting in `~/.aimaestro/teams/teams.json` since 2026-04-22T04:55 (per `updatedAt`), with two agentIds whose agents were never reverted. The orphan was un-deletable until BUG-001's fix landed. After the run, STATE-WIPE restored the same orphan back to the registry — operator now has to manually delete it again to reach a truly clean state.

**Root cause:** No baseline-validation hook in `scenario-setup.sh`. The script only does file backups; it doesn't inspect contents.

**Proposed fix:**

Add `tests/scenarios/scripts/baseline-validate.sh` (sourced by `scenario-setup.sh` after the backup phase) that:
1. Loads the just-backed-up `teams.json` and `registry.json`.
2. For each team, checks that every `agentIds[i]` (and `chiefOfStaffId`, `orchestratorId`) exists in the registry as a non-deleted agent.
3. If any orphan reference is found, prints `WARN baseline-orphan team=<name> id=<id> orphan_agent_id=<short-uuid>` to stderr.
4. Optionally exits 1 if `--strict-baseline` is passed.

Bonus: add a `--reset-baseline` flag to `setup-SCEN-NNN.sh` that runs the UI-based cleanup of detected orphans before backing up. (This must be UI-driven per Rule 6.)

**Verification:** Run setup-SCEN-008.sh against a registry containing an orphan team — expect the warning. Run with `--reset-baseline` — expect the orphan to be cleaned via UI before backup.

**Files involved:**
- `tests/scenarios/scripts/baseline-validate.sh` (new)
- `tests/scenarios/scripts/scenario-setup.sh` (call new script)

**Priority rationale:** P1 because data corruption silently persists across runs is a real correctness issue, and the workaround (manual cleanup) requires the BUG-001 fix to be in place. Low risk, additive only.

---

### P1-PROP-002: Reconcile DeleteTeam dialog UX — restore "Delete Agents Too" checkbox

**Problem:** `services/element-management-service.ts::DeleteTeam` accepts `options.deleteAgents = true|false` and the cascade path is fully implemented (G07 calls `DeleteAgent(agentId, { hard: true, deleteFolder: true })` per agent). But the actual UI Delete Team dialog **only exposes the Keep Agents path**. The dialog has no checkbox or radio to choose "Delete Agents Too".

This contradicts:
- The scenario file `SCEN-008.scen.md` line 234: "Delete team with 'Delete Agents Too'"
- MEMORY from SCEN-007 Run 4: "DeleteTeam dialog has both options visible (Run 4): 'Delete member agents too' checkbox UNCHECKED = Keep Agents path"
- MEMORY from SCEN-005 Run 2: "DeleteTeam dialog has no 'Delete Agents Too' checkbox — only Keep-Agents semantics"

The MEMORY entries are inconsistent — suggesting the UI was added then removed, or the implementation diverged from spec. Operators wanting to nuke a test team + its agents currently have to delete each agent separately AFTER the team is gone (and individual delete works fine).

**Root cause:** UI regression OR scenario authoring drift. Need to grep `components/sidebar/TeamListView.tsx` (or wherever the dialog lives) and reconcile.

**Proposed fix:**

Either:
- **Option A (restore the UI)**: Add the "Also delete member agents" checkbox to the DeleteTeam dialog. When checked, call `POST /api/teams/<id>?deleteAgents=true` (or whatever the API contract is). Pre-tick the checkbox if all agents in the team are scenario-prefixed (`scen-*` / `scen<n>-*` / `cos-scen-*`) — UX hint that the operator probably wants cascade.
- **Option B (drop from spec)**: If cascade-delete is intentionally hidden because most operators want Keep Agents, remove the spec mention and update MEMORY/scenarios. Document the rationale.

Pick A — the API supports it and operators DO want it (every scenario cleanup wants both paths).

**Verification:** Run SCEN-008 with `Delete Agents Too` selected. Verify Gemini agent + COS are deleted in one click instead of three.

**Files involved:**
- `components/sidebar/TeamListView.tsx` (or wherever the dialog renders)
- `app/api/teams/[id]/route.ts` (DELETE handler — should already support `deleteAgents` query param)
- `services/element-management-service.ts::DeleteTeam()` (already supports `options.deleteAgents`)

**Priority rationale:** P1 because the API/pipeline supports it and the test scenarios document it, but the UI doesn't expose it. UX gap. Medium implementation cost.

---

## P2 Proposals (nice to have)

### P2-PROP-001: Wizard plugin-step copy should respect client capabilities

**Problem:** When picking a governance title in the Agent Creation Wizard (step 4 for Claude, step 4 for Gemini), each title card shows the subtitle "auto-assigns plugin" — even for clients that don't support plugins (Gemini, OpenCode). The wizard correctly handles this in subsequent steps (Gemini wizard skips the plugin step, summary shows "Role Plugin: None"), but the title-step copy is misleading.

**Root cause:** `components/AgentCreationWizard.tsx` step-4 component renders a static "auto-assigns plugin" string per card without consulting `client.capabilities.plugins`.

**Proposed fix:**

In the title-card render, conditionally render the "auto-assigns plugin" hint:
```tsx
{clientSupportsPlugins(selectedClient) && <span className="text-xs text-gray-500">auto-assigns plugin</span>}
```
When the client is no-plugin (Gemini, OpenCode), substitute with "no plugin support" or omit the line entirely.

**Verification:** Run wizard with Gemini client — verify "auto-assigns plugin" no longer appears.

**Files involved:**
- `components/AgentCreationWizard.tsx`
- `lib/client-capabilities.ts` (if exists, or create one)

**Priority rationale:** P2 — copy bug, doesn't block any flow.

---

### P2-PROP-002: Wizard step count should reflect actual steps for the chosen client

**Problem:** Wizard step counter shows "Step X of N" where N varies by client AND by selections within the wizard. For Gemini in SCEN-008:
- Initial display: "Step 2 of 6"
- After picking team: "Step 4 of 5" (jumped from 6 to 5 because plugin step is skipped)
- Final: "Step 5 of 5"

The N changes mid-wizard, which is confusing. Operators don't know whether they're 2/3 or 1/3 done.

**Proposed fix:**

Compute total steps once based on the wizard's deterministic skip rules (client capabilities, title-driven plugin logic, folder auto-create). Display the same N throughout the wizard. If a step is conditionally skipped, don't increment the displayed total mid-flow.

**Verification:** Run wizard for each client (Claude, Codex, Gemini, OpenCode). Verify step count is monotonic ("Step k of N" with N constant).

**Files involved:**
- `components/AgentCreationWizard.tsx` (step counter logic)

**Priority rationale:** P2 — UX polish, doesn't block any flow.

---

## P3 Proposals (low priority)

### P3-PROP-001: Profile panel should auto-refresh on active-agent change

**Problem:** Clicking a different agent in the sidebar selects that agent in the terminal area, but the right-side Profile panel doesn't follow. Operator has to either (a) close + reopen the Profile panel, or (b) re-click the Profile button. After several clicks, the panel gets out of sync (showed scen8-gemini-member while terminal showed alexandre's session because of v0.3.0 tab-architecture stickiness).

**Root cause:** Profile panel state is decoupled from active-agent state. When `activeSessionId` changes, the panel doesn't auto-rerender for the new agent.

**Proposed fix:**

In the Profile panel component, subscribe to the active-session context. On change, refresh the panel content if it's open. If it's closed, leave it closed (don't auto-open — that would be aggressive).

**Verification:** Click agent A → open Profile (shows A). Click agent B in sidebar → Profile auto-updates to show B. Without re-clicking the Profile button.

**Files involved:**
- `components/AgentProfilePanel.tsx` (or equivalent — the right-side profile panel)
- `hooks/useActiveSession.ts` or similar

**Priority rationale:** P3 — annoying but workaround exists (close + reopen). UX polish.

---

## Summary

| Priority | Count | Total |
|----------|-------|-------|
| P0       | 1     | 1     |
| P1       | 2     | 3     |
| P2       | 2     | 5     |
| P3       | 1     | 6     |

**Bug fix already committed in this run:**
- `047f2f33` — `fix(scen-008): DeleteTeam skip orphan agentIds in revert/cascade loops` (BUG-001)

**Recommended next batch:** Implement P0-PROP-001 first (it unblocks SCEN-007 + SCEN-008 and any future scenario that needs leave-team), then P1-PROP-001 and P1-PROP-002.
