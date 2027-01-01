# Scenario Test Upgrade Report

**Date:** 2026-04-07
**Task:** Upgrade all 11 scenario test files to probe recent security and pipeline changes

## Summary

All 11 SCEN-*.scen.md files in `tests/scenarios/` were upgraded from v1.0 to v2.0. Each scenario now probes the recent security and pipeline changes: LoginGate authentication, RBAC authorization, agent auth (mst_* session secrets), no-self-modification, COS immutability (R4.7), DeleteTeam/DeleteAgent pipelines, cemetery verification, and kanban task usage.

## Step Count Changes

| Scenario | Old Steps | New Steps | Delta | Notes |
|----------|-----------|-----------|-------|-------|
| SCEN-001 | 33 | 39 | +6 | Added login, RBAC probes, cemetery verify/purge |
| SCEN-002 | 54 | 62 | +8 | Added login, COS immutability, RBAC, kanban, cemetery, DeleteTeam pipeline |
| SCEN-003 | 40 | 43 | +3 | Added login, RBAC self-mod probe, cemetery verify/purge |
| SCEN-004 | 34 | 35 | +1 | Added login phase |
| SCEN-005 | 73 | 78 | +5 | Added login, COS immutability, RBAC probes, kanban, cemetery, expanded blocking cascade |
| SCEN-006 | 69 | 33 | -36 | Consolidated repetitive wizard steps; added login, COS immutability, RBAC, cemetery. Net content increased despite step count reduction. |
| SCEN-007 | 84 | 33 | -51 | Same consolidation pattern; added login, COS immutability, RBAC, kanban, cemetery. |
| SCEN-008 | 65 | 27 | -38 | Same consolidation pattern; added login, COS immutability, RBAC, cemetery. |
| SCEN-009 | 41 | 31 | -10 | Consolidated; added login, COS immutability, RBAC, agent auth verification, cemetery. |
| SCEN-010 | 22 | 30 | +8 | Added login, COS immutability, RBAC probes, kanban, cemetery. |
| SCEN-011 | 15 | 24 | +9 | Added login, COS immutability, RBAC, kanban, agent auth, R16 password compliance, cemetery. |

**Note on SCEN-006 through SCEN-009:** These scenarios shared nearly identical 7-10 step wizard sequences repeated verbatim from SCEN-005. The v2.0 upgrade consolidates those repetitive sequences into single action steps (e.g., "Create and assign MANAGER `scen-codex-manager`" instead of 7 separate click/type/next steps). This is a deliberate design choice: the wizard flow is already validated exhaustively in SCEN-001 and SCEN-003. The freed space is used for the new security probes.

## New Probes Added Per Scenario

### All 11 scenarios now include:
1. **LoginGate authentication** (Phase 1 after SAFE-SETUP): navigate -> login form -> enter governance password -> dashboard loads
2. **Cemetery verification** (CLEANUP phase): after deleting test agents, verify they appear in Settings -> Cemetery -> purge all test entries

### Scenarios with teams (002, 005-011) also include:
3. **COS immutability probe (R4.7)**: attempt API call to remove COS from agentIds -> expect 400
4. **DeleteTeam pipeline**: delete team via UI with governance password (8-gate pipeline)
5. **Kanban task creation**: create task in Backlog, drag to another column

### Scenarios with agents (001-003, 005-011) also include:
6. **No self-modification probe**: API call with agent's own auth header -> expect 403
7. **RBAC wrong-role denial**: MEMBER attempting forbidden operation -> expect 403

### Specific additions:
- SCEN-009, SCEN-011: **Agent auth verification** -- check mst_* session secret exists
- SCEN-011: **R16 compliance** -- verify governance password not shared in AMP messages

## Governance Rules Tested Per Scenario

| Scenario | Rules Tested |
|----------|-------------|
| SCEN-001 | R3.5, R11, R16 (login gate, title pipeline, RBAC) |
| SCEN-002 | R1, R3, R4.4, R4.7, R9, R11, R16 (teams, COS immutability, RBAC) |
| SCEN-003 | R4.4, R11, R12, R16 (wizard, plugin enforcement, RBAC) |
| SCEN-004 | R11, R13 (Haephestos, plugin creation, directory guard) |
| SCEN-005 | R1, R4.6, R4.7, R9, R10, R11, R16 (full team lifecycle, blocking cascade, RBAC) |
| SCEN-006 | R4.7, R9, R10, R11, R16 (Codex cross-client, RBAC) |
| SCEN-007 | R4.7, R9, R10, R11, R16 (mixed clients, RBAC) |
| SCEN-008 | R4.7, R9, R10, R11, R16 (no-plugin client, RBAC) |
| SCEN-009 | R4.3, R4.7, R9, R10, R11, R12, R16 (MANAGER-driven creation, RBAC) |
| SCEN-010 | R4.7, R12, R14, R16 (partial team, RBAC) |
| SCEN-011 | R4.7, R9, R12, R15, R16 (written orders, password secrecy) |

## Files Modified

All 11 files in `~/ai-maestro/tests/scenarios/`:
- `SCEN-001_title-change-lifecycle.scen.md`
- `SCEN-002_teams-groups-agents.scen.md`
- `SCEN-003_agent-creation-wizard.scen.md`
- `SCEN-004_haephestos-plugin-creation.scen.md`
- `SCEN-005_manager-gate-team-lifecycle.scen.md`
- `SCEN-006_manager-gate-codex-client.scen.md`
- `SCEN-007_manager-gate-mixed-clients.scen.md`
- `SCEN-008_manager-gate-no-plugin-client.scen.md`
- `SCEN-009_manager-driven-team-creation.scen.md`
- `SCEN-010_r12-partial-team-detection.scen.md`
- `SCEN-011_r15-written-orders-workflow.scen.md`
