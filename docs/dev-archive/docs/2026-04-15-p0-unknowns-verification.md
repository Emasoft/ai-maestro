# P0 "Unknowns" Verification — 2026-04-15

Manual cross-check of the 11 items the session 3 handoff marked as `NEEDS_MANUAL` against the current HEAD (`42fb9a2f` on `feature/team-governance`).

## Results

| Item | Status | Evidence |
|---|---|---|
| **WT-004#2** Haephestos pipeline smoke test | **PENDING** | `tests/integration/` directory does not exist at all. No smoke test file. |
| **WT-004#3** HELPERS sidebar group + permanent Haephestos card | **PENDING** | `components/AgentList.tsx` contains no HELPERS group, no Haephestos card rendering. Only reference is a comment at line 608 about "Advanced wizard removed". |
| **WT-005#1** Regression scenario for DeleteTeam COS revert | **PENDING** | No scenario file matching `*revert*` or `*delete-team-revert*` in `tests/scenarios/`. |
| **WT-005#2** Kanban standalone access | **FIXED** | `app/teams/[id]/page.tsx` exists as standalone kanban route. `components/teams/TeamKanbanSection.tsx` renders the board. R20 removed team meetings and moved kanban to the per-team page. |
| **WT-009#3** "Delete Agents Too" cascade checkbox | **OBSOLETE** | Current `TeamListView.tsx` has no "Delete Agents Too" text or `deleteAgents` param. The checkbox was **deliberately removed** by the 2026-04-13 UX simplification plan (see `.claude/plans/polished-sprouting-flamingo.md` ISSUE-008: "REMOVE that checkbox entirely. Default behavior: strip titles → AUTONOMOUS, hibernate all agents."). Proposal asks to ADD the checkbox — premise invalidated. |
| **WT-010#2** TitleAssignmentDialog compares against registry, not display | **PENDING** | `components/AgentProfile.tsx:1577` passes `currentTitle={governance.agentTitle}`, and `hooks/useGovernance.ts:63` computes `agentTitle` via a `useMemo` that derives from `managerId`, `team.chiefOfStaffId`, `team.orchestratorId`, and `agentStoredTitle` (the stored raw title is only a fallback). The dialog's "no change" detection therefore runs against a derived display value, not the registry's raw `governanceTitle` field. |
| **WT-010#3** R12 warning badge on team cards | **PENDING** | No file matches `useTeamComposition`, `checkComposition`, `R12.*badge`, or `compositionCheck` anywhere in `components/*.tsx`. The R12 gate exists in `services/element-management-service.ts` but is not surfaced in the UI. |
| **WT-013#2** Rewrite SCEN-013 phases 4 & 6 | **PENDING** | Phases 4 + 6 still verify `[Startup] R17:` log lines with "re-enabled count > 0" and "flagged count > 0". `server.mjs:1434-1437` explicitly comments: "R17 compliance is enforced exclusively by the AIO Change* pipelines: wakeAgent() R17 gate, createSession() R17 defense-in-depth." The only `[Startup] R17:` line in current server is `R17.17` for the user-scope guard. The scenario tests log output that no longer exists. |
| **WT-016#1** ChangeClient unit test matrix | **PENDING** | No `tests/**/ChangeClient*` file exists. `tests/integration/` directory does not exist. |
| **WT-017#3** SCEN-023 R17 exhaustive audit scenario | **PENDING** | No `SCEN-023*` file in `tests/scenarios/`. |
| **WT-021#1** Local plugin install marketplace stamp | **PENDING** | `app/api/agents/role-plugins/install/route.ts:47` correctly accepts `body.marketplaceName` and falls back to predefined/local marketplace. **BUT** `components/agent-profile/MarketplacesTab.tsx:62` only sends `{ pluginName, agentDir, scope }` — omits `marketplaceName`. The UI never stamps which marketplace the install came from, so the API always falls back to the default. |

## Summary

- **FIXED:** 1 (WT-005#2)
- **OBSOLETE:** 1 (WT-009#3)
- **PENDING:** 9 (WT-004#2, WT-004#3, WT-005#1, WT-010#2, WT-010#3, WT-013#2, WT-016#1, WT-017#3, WT-021#1)

## Cross-reference with session 3 handoff

Session 3 identified **7 verified-pending** items (collapsing to **6 PRs** via the DeleteTeam merge):

1. WT-006/7#2 + WT-009#2 — DeleteTeam standalone title filter + clear team field (1 merged PR)
2. WT-004#1 — Haephestos watchdog
3. WT-013#1 — InstallElement client dispatch
4. WT-014#1 — Wizard env race (AGENT_WORK_DIR atomic)
5. WT-017#1 — Marketplace POST via ChangePlugin
6. WT-022#1 — AID_AUTH pre-launch env

Today's verification adds **9 more PENDING items**, bringing the total pending backlog to ~15 items (~14 PRs after DeleteTeam merge). Of the 9 new pending, only **WT-021#1** is a simple 1-line UI fix (adding `marketplaceName` to the fetch body). The rest are larger:

- New tests: WT-004#2, WT-016#1
- New scenarios: WT-005#1, WT-017#3
- Scenario rewrites: WT-013#2
- UI features: WT-004#3, WT-010#3
- Structural UI fixes: WT-010#2, WT-021#1

Per the handoff's explicit direction, this session will spawn implementers ONLY for the 6 PRs from the handoff. The 9 new pending items are queued as a follow-up batch for a later session.
