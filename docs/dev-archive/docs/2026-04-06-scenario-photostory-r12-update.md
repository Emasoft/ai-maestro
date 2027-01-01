# Scenario Files Update: PHOTOSTORY Rule 10 + R12 Minimum Team Composition

**Date:** 2026-04-06
**Task:** Add screenshot filenames to all scenario steps (Rule 10 PHOTOSTORY) and update SCEN-009 for R12 minimum team composition.

## Summary of Changes

### Rule 10 (PHOTOSTORY) — Screenshot filenames added to ALL steps

Every `**Verify:**` field in all 9 scenario files now includes a screenshot filename in the format `Screenshot: SCEN-NNN/SNNN-description.png`.

| File | Steps Updated |
|------|--------------|
| SCEN-001 | 33 steps |
| SCEN-002 | 54 steps |
| SCEN-003 | 40 steps |
| SCEN-004 | 34 steps (also fixed duplicate Goal/Creates/Modifies block in S022) |
| SCEN-005 | 73 steps (63 added by script, 10 already had them) |
| SCEN-006 | 69 steps (59 added by script, 10 already had them) |
| SCEN-007 | 84 steps (72 added by script, 12 already had them) |
| SCEN-008 | 65 steps (53 added by script, 12 already had them) |
| SCEN-009 | 41 steps |

### R12 Minimum Team Composition — SCEN-009 updated

1. **Frontmatter `data_produced`**: Changed from "2-4 team member agents" to "5+ team member agents (COS + ARCHITECT + ORCHESTRATOR + INTEGRATOR + MEMBER minimum)"

2. **S014 task instruction**: Now requests a full 5-agent team with all required titles (ARCHITECT, ORCHESTRATOR, INTEGRATOR, 2 MEMBERs) instead of just 2 agents.

3. **Phase 4 header**: Renamed to "Verify MANAGER Created Full 5-Agent Team (R12 Minimum Composition)"

4. **Phase 4 verification steps**: Replaced generic "check for first/second agent" with specific title checks:
   - S021: Verify ARCHITECT exists in team
   - S022: Verify ORCHESTRATOR exists in team
   - S023: Verify INTEGRATOR exists in team
   - S024: Verify at least one MEMBER exists
   - S025: Verify agentIds count >= 5 (full R12 composition)
   - S025b: Verify all working directories under ~/agents/
   - S026: Screenshot of full team composition showing all 5 titles

### Files Modified
- `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md`
- `tests/scenarios/SCEN-002_teams-groups-agents.scen.md`
- `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
- `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md`
- `tests/scenarios/SCEN-005_manager-gate-team-lifecycle.scen.md`
- `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md`
- `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md`
- `tests/scenarios/SCEN-008_manager-gate-no-plugin-client.scen.md`
- `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md`

### No files created or deleted
### Scenario rules file NOT modified (as instructed)
