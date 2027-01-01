# Quick Fix Instructions: Add device field to scenario YAML frontmatters
Generated: 2026-04-10

## Changes Made

Change 1-13: Added `device: desktop` line after `interhosts:` and before `subsystems:` in all 13 scenario files.

| # | File | Line | Fix Applied | Review | Lint | Type |
|---|------|------|-------------|--------|------|------|
| 1 | SCEN-001_title-change-lifecycle.scen.md | 14 | FIXED | PASS | N/A | N/A |
| 2 | SCEN-002_teams-groups-agents.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 3 | SCEN-003_agent-creation-wizard.scen.md | 16 | FIXED | PASS | N/A | N/A |
| 4 | SCEN-004_haephestos-plugin-creation.scen.md | 16 | FIXED | PASS | N/A | N/A |
| 5 | SCEN-005_manager-gate-team-lifecycle.scen.md | 16 | FIXED | PASS | N/A | N/A |
| 6 | SCEN-006_manager-gate-codex-client.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 7 | SCEN-007_manager-gate-mixed-clients.scen.md | 14 | FIXED | PASS | N/A | N/A |
| 8 | SCEN-008_manager-gate-no-plugin-client.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 9 | SCEN-009_manager-driven-team-creation.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 10 | SCEN-010_r12-partial-team-detection.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 11 | SCEN-011_r15-written-orders-workflow.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 12 | SCEN-012_r17-core-plugin-enforcement.scen.md | 15 | FIXED | PASS | N/A | N/A |
| 13 | SCEN-013_r17-core-plugin-codex.scen.md | 16 | FIXED | PASS | N/A | N/A |

## Files Modified
1-13. `tests/scenarios/SCEN-001` through `SCEN-013` -- inserted `device: desktop` after `interhosts:` line

## Notes
- Markdown files; lint/type check not applicable.
- Verified via grep: all 13 files contain the new field. No duplicates.
