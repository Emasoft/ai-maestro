# TRDD-C3CHP8L2 compensation order test
Added 2 tests to tests/unit/create-team-compensation.test.ts (plus passthrough spies for deleteTeam and deleteAgent in the mocks; temp HOME/state redirect unchanged).
- Code order in catch (teams-service.ts ~635-665): deleteAgent(COS) -> rm COS workdir -> deleteTeam; reverse of creation. Compensation failures are appended as INVALID STATE after the original message (original stays first). No finding.
- Final run: 5/5 pass, tsc 0 lines, eslint --quiet clean.
- Neuter 1 (deleteTeam moved first): red = "undoes in reverse creation order..." only.
- Neuter 2 (catch returns compensation error): red = "returns the original error first even when a compensation itself throws" only.
- Restored; git diff --stat services/ empty.
Raw outputs: vitest*.txt neuter*.txt tsc.txt eslint.txt in this dir.
