# Quick Fix Instructions: Add client field to scenario YAML frontmatter
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md`
- Line(s): 12
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A (YAML frontmatter in markdown)
- Type check: N/A

Change 2:
- File: `tests/scenarios/SCEN-002_teams-groups-agents.scen.md`
- Line(s): 13
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 3:
- File: `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
- Line(s): 14
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 4:
- File: `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md`
- Line(s): 14
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 5:
- File: `tests/scenarios/SCEN-005_manager-gate-team-lifecycle.scen.md`
- Line(s): 14
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 6:
- File: `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md`
- Line(s): 13
- Change: Inserted `client: [claude, codex]` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 7:
- File: `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md`
- Line(s): 12
- Change: Inserted `client: [claude, codex]` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 8:
- File: `tests/scenarios/SCEN-008_manager-gate-no-plugin-client.scen.md`
- Line(s): 13
- Change: Inserted `client: [claude, gemini]` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 9:
- File: `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md`
- Line(s): 13
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 10:
- File: `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md`
- Line(s): 13
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 11:
- File: `tests/scenarios/SCEN-011_r15-written-orders-workflow.scen.md`
- Line(s): 13
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 12:
- File: `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md`
- Line(s): 13
- Change: Inserted `client: claude` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 13:
- File: `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md`
- Line(s): 14
- Change: Inserted `client: codex` before `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

## Files Modified
1. `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md` - added client: claude
2. `tests/scenarios/SCEN-002_teams-groups-agents.scen.md` - added client: claude
3. `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md` - added client: claude
4. `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md` - added client: claude
5. `tests/scenarios/SCEN-005_manager-gate-team-lifecycle.scen.md` - added client: claude
6. `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md` - added client: [claude, codex]
7. `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md` - added client: [claude, codex]
8. `tests/scenarios/SCEN-008_manager-gate-no-plugin-client.scen.md` - added client: [claude, gemini]
9. `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md` - added client: claude
10. `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md` - added client: claude
11. `tests/scenarios/SCEN-011_r15-written-orders-workflow.scen.md` - added client: claude
12. `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md` - added client: claude
13. `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md` - added client: codex

## Notes
All 13 insertions verified via grep: each `client:` field appears on the line immediately before `subsystems:` in the YAML frontmatter.
