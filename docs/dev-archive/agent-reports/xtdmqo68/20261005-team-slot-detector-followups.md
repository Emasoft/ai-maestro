# TRDD-XTDMQO68 team-slot detector follow-ups

Files written: lib/fleet-liveness-watchdog.ts, tests/unit/team-slot-liveness.test.ts (+3 tests), tests/unit/team-slot-liveness-default-path.test.ts (new, 6 tests). lib/team-slot-liveness.ts untouched.

1. Default path tests (temp HOME set in vi.hoisted before modules load, real team-registry and agent-registry over seeded files): (a) unknown chair logged, (b) soft-deleted chair logged with reason, (c) healthy team silent, (d) missing teams file silent and no throw, plus a containment test (state dir, teams file, registry file all under the temp dir; real ~/.aimaestro/teams listing names+sizes identical before/after).
2. Failure log dedup: teamSlotState.lastFailure; logs only when the message differs from the last logged failure; cleared on a successful check and by resetTeamSlotState. Tests: same error twice logs once, success re-arms; a different message logs.
3. reason is in the dedup key and in each log entry as "(unknown)" / "(soft-deleted)". Test: unknown -> soft-deleted on the same slot logs twice.
4. loadTeams (lib/team-registry.ts:284-320): ENOENT returns []; every other error (JSON parse failure included) is RETHROWN. So a corrupt teams file does NOT yield "no findings": the leg's catch logs "[FleetTeamSlots] team-slot check failed (non-fatal): <parse error message>" (once, via the new dedup). Pinned by the test named "LIMITATION: a corrupt teams file is not read as no findings ...". Residual limitation: a file that parses but has a non-array `teams` yields [] (Array.isArray fallback) and is silently treated as empty; not changed, not tested.

Neuters (copies in /tmp/tsl2/watchdog.new; each restored via fastedit join, cmp RESTORED):
- A getAgent(id) without include-deleted: red = default-path test "(b) logs a soft-deleted chair with its reason" (only that one).
- B failure dedup removed: red = "logs a persistent identical failure once, and logs it again after a successful check re-arms it" (only that one).
- C reason dropped from key: red = "puts reason in the log line and treats unknown -> soft-deleted ... as a change" (only that one).

Checks: vitest over the 7 files matching fleet-liveness-watchdog|team-slot-liveness: 7 files, 89 tests passed. tsc --noEmit: 0 lines.
