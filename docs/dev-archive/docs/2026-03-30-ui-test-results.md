# UI Test Results — Teams, Groups, Agents, Titles, Plugins

**Date:** 2026-03-30
**Tester:** Claude (automated via Chrome DevTools)
**Server:** http://localhost:23000 v0.27.0
**Branch:** feature/team-governance

---

## Summary

| Metric | Value |
|--------|-------|
| Phases tested | 19 (all phases 1-19 + Groups) |
| Total steps executed | ~161 |
| Bugs found | 4 |
| Bugs fixed | 3 |
| Bugs remaining | 1 (Emasoft/ai-maestro#5) |

## Phase Results

| Phase | SSIDs | Status | Notes |
|-------|-------|--------|-------|
| 1: Team Creation | 00001-00010 | **PASS** | Created alpha-squad with 2 agents |
| 2: Title Auto-Assignment | 00011-00017 | **PASS** | ARCHITECT preserved (explicit title not downgraded) |
| 3: COS Assignment | 00018-00023 | **PASS** | genny-bot assigned COS via title dialog + password |
| 4: ORCHESTRATOR Assignment | 00024-00034 | **PASS** | alexandre assigned ORCHESTRATOR, Config tab shows locked plugin |
| 5: Remove Agent from Team | 00035-00046 | **PASS** (after fix) | Title correctly transitions to AUTONOMOUS |
| 6: Re-add + Reassign | 00047-00056 | **PASS** | MEMBER on re-join, ORCHESTRATOR re-assigned |
| 7: Duplicate COS Check | 00057-00061 | **PASS** | COS disabled with explanation text |
| 8: Duplicate ORCHESTRATOR Check | 00062-00066 | **PASS** (after fix) | ORCHESTRATOR disabled with explanation text |
| 9: Create Agent (Wizard) | 00067-00082 | **PASS** (after fix) | INTEGRATOR agent created with correct title |
| 10: Plugin Builder + Haephestos | 00097-00105 | **PARTIAL** | Plugin Builder page works. Haephestos created `code-reviewer-agent` skeleton with valid quad-match BUT plugin is incomplete: skills/ rules/ hooks/ folders empty despite 20+ elements in .agent.toml. Haephestos doesn't use PSS pipeline. Filed as #5 |
| 11: Plugin Elements (Config tab) | 00106-00115 | **PASS** | Role plugin shown locked, element counts correct |
| 12: Install Standalone Skill | 00116-00119 | **PASS** | Skill installed to .claude/skills/, Config tab count 47→48 |
| 13: Program Arguments | 00120-00124 | **PASS** | --dangerously-skip-permissions visible in args |
| 14-15: Agent Exit + Relaunch | 00125-00134 | **PASS** | /exit stops Claude, Resume Session relaunches with correct args |
| 16: Skill Registration | 00135-00137 | **PASS** | Verified via filesystem + Config tab count |
| 17: Uninstall Standalone Skill | 00138-00145 | **PASS** | Skill removed, Config tab count 48→47 |
| 18-19: Settings + Plugins Explorer | 00146-00161 | **PASS** | Filter works, Claude/Codex tabs, 1430 elements |
| Groups: Create + Subscribe | supplemental | **PASS** | Group created, subscription visible in profile |

## Bugs Found and Fixed

### Bug 1: governanceTitle not reset on team removal
- **File:** `app/api/teams/[id]/route.ts`
- **Issue:** Team PUT handler set `role: 'autonomous'` but not `governanceTitle: 'autonomous'` when removing agents. Also didn't clear `team.orchestratorId`.
- **Fix:** Set both `role` and `governanceTitle` to `'autonomous'`. Clear `orchestratorId` if removed agent was the orchestrator.
- **Commit:** `6421626d`

### Bug 2: orchestratorId never set on team by title dialog
- **File:** `components/governance/TitleAssignmentDialog.tsx`
- **Issue:** Assigning ORCHESTRATOR title only set `governanceTitle` on the agent but never set `team.orchestratorId`. This caused the duplicate title check to not work (ORCHESTRATOR always appeared available).
- **Fix:** Added `PUT /api/teams/{id}` call to set/clear `orchestratorId` when assigning/removing ORCHESTRATOR title.
- **Also fixed:** `services/teams-service.ts` — added `orchestratorId` to `UpdateTeamParams` interface.
- **Commit:** `6421626d`

### Bug 3: Wizard title overwritten by team-add auto-transition
- **File:** `components/AgentCreationWizard.tsx`
- **Issue:** Wizard Step 2 (add to team) triggered auto-title transition to MEMBER, which overwrote the wizard-selected title (e.g., INTEGRATOR). The agent was created as MEMBER instead of the selected title.
- **Fix:** Added Step 4 after team-add and plugin install that explicitly PATCHes `governanceTitle` to the wizard-selected title.
- **Commit:** `d3b744dc`

### Bug 4: Haephestos creates incomplete role-plugins (NOT FIXED — filed as #5)
- **File:** `agents/haephestos-creation-helper.md` (persona)
- **Issue:** Haephestos generates a valid `.agent.toml` listing 20+ skills, rules, etc., but never invokes the PSS pipeline (`/pss-make-plugin-from-profile`) to copy those elements into the plugin's `skills/`, `rules/`, `hooks/` folders. The resulting role-plugin is a non-functional skeleton.
- **Fix needed:** Update Haephestos persona to call `/pss-make-plugin-from-profile` after generating the `.agent.toml`.
- **Tracking:** Emasoft/ai-maestro#5

## Known Limitations (not bugs)

1. **Profile panel stale on external changes:** When team/group membership changes from sidebar, the profile panel doesn't immediately refresh. Requires switching to another agent and back.
2. **Config tab element counts show 0 for new agents:** Working directory defaults to AI Maestro project dir, not the agent persona folder. Element counts reflect the `.claude/` folder contents.
3. **Codex tab:** Shows "Work in Progress" placeholder (expected).

## Test Artifacts

- **Permanent E2E tests:** `tests/e2e/teams-groups-agents.spec.ts` (12 Playwright tests)
- **Test plan:** `docs_dev/2026-03-30-ui-test-scenario-teams-groups-agents.md`
- **Execution plan:** `docs_dev/2026-03-30-ui-test-execution-plan.md`
