# Shuffle flag (TRDD-A50RC5G8) and DeleteTeam G03 undo trace (TRDD-XTDMQO68)

## Part 1 — DONE
- Edited tests/integration/agent-soft-delete-restore-roundtrip.test.ts line 134-135: comment + `{ shuffle: false }` on the top-level describe. `git diff --stat`: 1 file, 2 insertions, 1 deletion.
- Neuter (BEFORE edit, `--sequence.shuffle`, 3 runs): 6 failed/1 passed, 5 failed/2 passed, 5 failed/2 passed (exit 1 each).
- AFTER edit: plain 7/7 passed; shuffled x3: 7/7, 7/7, 7/7 passed.
- `tsc --noEmit`: rc 0, 0 lines.
- Ledger ~/.aimaestro/agents/registry.ledger.json: count of 33333333-... = 4 before and after; last "seq" 21428 before and after (unchanged).

## Part 2 — DeleteTeam G03 undo (read-only; nothing changed)
Pipeline: services/element-management-service.ts, DeleteTeam at :8655. G03 `run` = dismantleTeamAgents (:8807); G03 `undo` = restoreTeamAgents (~:8960-9040); G04 undo restores the row via saveTeams from `teamSnapshot`. Runner: lib/gate-transaction.ts.

Calls the undo makes (VERIFIED, lines read):
1. `loadTeams()` / `updateTeam(teamId, {agentIds:[...+agent], chiefOfStaffId?, orchestratorId?})` (only when `rec.removedFromAgentIds` and agent not already in row).
2. `ChangeTitle(rec.agentId, rec.previousTitle, {authContext})` (only if previousTitle set).
3. `updateAgent(rec.agentId, {team: previousTeamField})`.

Where a 404 can come from (VERIFIED):
- lib/team-registry.ts:61, `assertNewSlotHolderIsLiveAgent`: throws `TeamValidationException("<label> agent not found", 404)` when `getAgent(newId)` is falsy (getAgent excludes soft-deleted agents, per its docstring :52-54). Called from `updateTeam` at :~422-423 for chiefOfStaffId/orchestratorId when the new id differs from the row's current one. In the undo, G03 had nulled that slot, so restoring a COS/orchestrator hits this check.
- `updateTeam` returns `null` (no throw, no 404) if the team row is gone (:~403); the undo ignores the return value, so it would log "re-added" falsely. INFERRED harmless-but-misleading; not a 404.
- ChangeTitle on a missing agent returns an error result ("not found"-style) -> `stranded` (INFERRED on wording; the stranded branch is VERIFIED).

When it fires during a rollback:
- Path A, G04 fails after G03 ran (return-false / throw-after-delete): runner unwinds LIFO, G04 undo first. It `saveTeams([...teams, teamSnapshot])`, which restores agentIds and COS/orch ids WITHOUT validation; then G03 undo sees `t.agentIds.includes(agent)` and SKIPS the updateTeam. So no 404 here (VERIFIED by reading both undos; INFERRED for the throw-after-delete order, same code path). If the G04 `return-false` case happens the row was never deleted, so the row still has the stripped state and the G03 undo calls updateTeam -> 404 only if the COS/orch agent is no longer live.
- Path B, a per-agent revert fails inside G03 (row holds stripped membership): G03 undo calls updateTeam with the COS slot -> 404 fires iff that agent was soft-deleted/removed between G03's strip and the rollback (a concurrent DeleteAgent). G03 itself never deletes agents (hibernate only), so within the pipeline the agent stays live. => Reachable ONLY via a concurrent soft-delete race. INFERRED for the race feasibility (no lock spans DeleteTeam and DeleteAgent; not verified by test).
- Other validateTeamMutation failures (non-404 codes) are not in scope.

Runner treatment of an undo throw (VERIFIED): gate-transaction.ts:166-172 catches the undo error, pushes `{id,error}` to `unrevertable`, continues unwinding; :183-186 sets `rolledBack:false` and returns `invalidStateMessage` ("...INVALID STATE..."). restoreTeamAgents itself collects errors in `stranded` and throws once at its end, so a 404 becomes an INVALID STATE report naming the agent. That is the honest outcome for a genuinely unrestorable COS.

Tests (VERIFIED): tests/governance/r3-r9-team-governance.test.ts :1219 ("G03 aborted delete puts team back") and the G04 return-false case ~:1290+ drive the undo, but both seed teams with only agentIds, NO chiefOfStaffId/orchestratorId, so the 404 branch (COS restore with a non-live agent) is not driven by any test. No test asserts the INVALID STATE wording for restoreTeamAgents.

Verdict: the 404 can fire inside a rollback only when the COS/orchestrator agent stops being live during the window (concurrent soft-delete), and the result is a correct INVALID STATE report rather than a wrong success. Not unreachable; not a bug in the sense of a wrong answer. If the box wants it closed: smallest option is a test (COS slot, agent soft-deleted before rollback -> expects INVALID STATE naming the agent). Alternative code change if a clean rollback is desired even then: write the roster back via loadTeams/saveTeams (as the G04 undo does) instead of updateTeam, which skips the live-agent validation; not applied.
