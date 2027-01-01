# TRDD-XTDMQO68 team-slot liveness detector

Added `lib/team-slot-liveness.ts` (pure `findDanglingTeamSlots(teams, lookup)`; findings carry teamId, teamName, slot, danglingId, reason unknown|soft-deleted; lookup should be `getAgent(id, true)`) and `tests/unit/team-slot-liveness.test.ts` (7 tests, one per branch + no-mutation).

## Watchdog wiring: NOT left in place
I wired it (opts.findTeamSlots, module-level last-key dedup with resetTeamSlotState, own try, log `[FleetTeamSlots]`, default `findDanglingTeamSlots(loadTeams(), id => getAgent(id, true))`) and it worked in 2 extra tests, but it broke existing `tests/unit/fleet-liveness-watchdog.test.ts` "logs stalled + token-blocked agents with the detect-only note" (`expect(logs).toHaveLength(1)` got 2): the default reads the LIVE teams file, which has the 2 dangling chairs. Fixing needs `findTeamSlots: () => []` in that test, outside my write scope. I reverted the watchdog byte-identical (cmp against /tmp/tsl/wd.orig.ts) and removed the 2 watchdog tests.
Where to wire: `lib/fleet-liveness-watchdog.ts`, a new try-block immediately before the "Terminal-continuity leg" comment in `runFleetLivenessTick`, an `opts.findTeamSlots?: () => TeamSlotFinding[]` option, and a `teamSlotState = { lastKey }` + reset fn near `resetContinuityStore`; key = sorted `team/slot/id/reason` joined, log only when key changes. The full diff is reproducible from the description; also add `findTeamSlots: () => []` to the stalled/token-blocked test (and any other test asserting exact log counts).

## Verification
- vitest: team-slot-liveness + fleet-liveness-watchdog + fleet-continuity-tick + externalized-compaction-not-automatic + fleet-askuser-autoanswer + fleet-model-fallback-leg: 6 files passed, 73 tests passed (before trimming the 2 watchdog tests); final own file: 1 file, 7 tests passed.
- Neuter (function returns []): 4 red: "reports a chair id absent from the registry as unknown", "reports a dangling orchestrator", "reports a soft-deleted holder as soft-deleted", "reports two findings when both slots dangle". The 3 other tests (null slots, healthy, no-mutation) pass under neuter by nature (they assert absence).
- Restored; cmp against /tmp/tsl/tsl.orig.ts identical.
- `tsc --noEmit`: 0 lines (after fixing a fixture type in the test).
- Not run: eslint.
- Note: `fastedit` was missing from PATH in the shell mid-task; I added ~/.local/bin to PATH.

## Follow-up: wired, with tests (supersedes "NOT left in place" above)
- `lib/fleet-liveness-watchdog.ts`: `opts.findTeamSlots` (default `findDanglingTeamSlots(loadTeams(), id => getAgent(id, true))`, read-only), own try/catch placed before the continuity leg, `teamSlotState.lastKey` dedup on the sorted `teamId/slot/danglingId` set, `resetTeamSlotState()` for tests. Log: `[FleetTeamSlots] REPORT ONLY, nothing was modified: N team slot(s) ... team <id> <slot>=<danglingId>`; no team name or agent field. A set emptying after a non-empty one logs ONE line ("no team slot names a non-live agent any more (previous finding(s) resolved)"), then nothing while it stays empty; a clean fleet from the start logs nothing.
- Live-file dependence: before this change every tick call in the 3 test files (fleet-liveness-watchdog, fleet-model-fallback-leg, fleet-askuser-autoanswer; ~31 `runFleetLivenessTick` references) would have reached the default and read this machine's teams file; exactly 1 test (stalled + token-blocked, exact log count) went red from it. Fixed in the shared helpers: `NO_CONTINUITY` in fleet-liveness-watchdog.test.ts and the `tick` helper in the other two now carry `findTeamSlots: () => []`.
- New tests in team-slot-liveness.test.ts (14 total, 7 pure + 7 watchdog): logged once with REPORT ONLY/no name; unchanged not re-logged; changed re-logged; emptied logs one resolved line then nothing; clean fleet silent; throwing detector -> one error line, snapshot returned, nudge and continuity legs still log; teams not mutated.
- Neuter A (dedup removed, `if (true || ...)`): red = "does not re-log an unchanged finding set on the next tick" (1 test). Restored, cmp identical.
- Neuter B (try/catch removed): red = "a throwing detector logs one error line and the other legs still complete" (1 test). Restored, cmp identical.
- Final: 6 files, 80 tests passed (team-slot-liveness, fleet-liveness-watchdog, fleet-continuity-tick, externalized-compaction-not-automatic, fleet-askuser-autoanswer, fleet-model-fallback-leg). tsc --noEmit: 0 lines. eslint not run.
