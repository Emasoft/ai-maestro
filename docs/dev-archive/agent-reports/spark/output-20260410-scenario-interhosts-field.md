# Quick Fix Instructions: Add interhosts field to scenario YAML frontmatters
Generated: 2026-04-10T00:00:00Z

## Changes Made

Change 1:
- File: `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md`
- Line(s): 13 (inserted after client: claude)
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A (markdown)
- Type check: N/A (markdown)

Change 2:
- File: `tests/scenarios/SCEN-002_teams-groups-agents.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 3:
- File: `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md`
- Line(s): 15
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 4:
- File: `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md`
- Line(s): 15
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 5:
- File: `tests/scenarios/SCEN-005_manager-gate-team-lifecycle.scen.md`
- Line(s): 15
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 6:
- File: `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client: [claude, codex]` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 7:
- File: `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md`
- Line(s): 13
- Change: Added `interhosts: false` between `client: [claude, codex]` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 8:
- File: `tests/scenarios/SCEN-008_manager-gate-no-plugin-client.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client: [claude, gemini]` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 9:
- File: `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 10:
- File: `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 11:
- File: `tests/scenarios/SCEN-011_r15-written-orders-workflow.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 12:
- File: `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md`
- Line(s): 14
- Change: Added `interhosts: false` between `client:` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

Change 13:
- File: `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md`
- Line(s): 15
- Change: Added `interhosts: false` between `client: codex` and `subsystems:`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: N/A
- Type check: N/A

## Files Modified
1. `tests/scenarios/SCEN-001_title-change-lifecycle.scen.md` - added interhosts: false
2. `tests/scenarios/SCEN-002_teams-groups-agents.scen.md` - added interhosts: false
3. `tests/scenarios/SCEN-003_agent-creation-wizard.scen.md` - added interhosts: false
4. `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md` - added interhosts: false
5. `tests/scenarios/SCEN-005_manager-gate-team-lifecycle.scen.md` - added interhosts: false
6. `tests/scenarios/SCEN-006_manager-gate-codex-client.scen.md` - added interhosts: false
7. `tests/scenarios/SCEN-007_manager-gate-mixed-clients.scen.md` - added interhosts: false
8. `tests/scenarios/SCEN-008_manager-gate-no-plugin-client.scen.md` - added interhosts: false
9. `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md` - added interhosts: false
10. `tests/scenarios/SCEN-010_r12-partial-team-detection.scen.md` - added interhosts: false
11. `tests/scenarios/SCEN-011_r15-written-orders-workflow.scen.md` - added interhosts: false
12. `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md` - added interhosts: false
13. `tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md` - added interhosts: false

## Notes
- All 13 files verified via grep: exactly 1 occurrence of `interhosts: false` per file.
- Insertion position consistent: always after `client:` and before `subsystems:`.
