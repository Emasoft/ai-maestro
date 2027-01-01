# Cross-host membership checks (TRDD-XTDMQO68)

## Findings at HEAD (read + proven by test before the change)
- The service saves through loadTeams/saveTeams only (no validation); validateTeamMutation (R4.1) and assertNewSlotHolderIsLiveAgent run only inside createTeam/updateTeam, which this path cannot call.
- add-to-team and transfer-agent: OPEN. Pre-fix, 6 new refusal tests were red for both types: unknown id, soft-deleted id, agent already in another team. Positive controls and MANAGER-exempt were green.
- remove-from-team: only the chair guard (R4.7); removal cannot create a dangling or duplicate member, so no change.
- assign-cos already had live-agent + not-MANAGER checks (A50RC5G8); unchanged.
- Lock note (A50RC5G8 line 102): handlers run inside the non-reentrant 'teams' lock, so updateTeam cannot be called. Checks are inline via a sync helper using the already-imported getAgent/getManagerId; no lock taken, no new import, no change in lib/team-registry.ts.

## Change (services/cross-host-governance-service.ts, +25)
- Helper membershipRefusal(): not live (getAgent excludes soft-deleted) -> refuse; MANAGER exempt; else member of another team (excluding the landing team and, for a transfer, the source team) -> refuse. Existing refuse() style and notification path used.
- add-to-team: checked only when the agent would be newly added, before push. transfer-agent: checked before the source removal (no mutation on refusal).
- Reasons: "Cannot execute <type>: agent '<id>' is not a live agent" / "... is already in team '<id>'; remove it from that team first".

## Tests (tests/cross-host-governance.test.ts)
- New describe.each over both types: positive control, unknown id, soft-deleted, other-team (R4.1), MANAGER exempt (10 tests).
- Existing happy-path tests now stub a live agent (6 places), since the checks need one.
- Results: cross-host-governance 85/85; all 13 files mentioning cross-host: 355/355; tsc: 0 lines.
- Neuters (restored, git diff --stat shows only my 2 files): live-agent check off -> red: not-in-registry and soft-deleted, both types (4); R4.1 check off -> red: other-team, both types (2).

## Caveat for the orchestrator
A cross-host add/transfer of an agent that lives only on the peer host (not in this host's registry) is now refused, per the assignment's live-agent rule. If remote-only members are meant to be legal, that needs a ruling.

## Follow-up (slot-only holder; liveness skipped)
Proven red first (service unchanged): orchestrator-only and chair-only other-team cases for both types (4 red: the agent was seated in a second team); transfer to a destination already listing a soft-deleted id (1 red: reported success). Pin for a live agent listed in BOTH source and destination was green before and after (ends in the destination only, no duplicate).
Fix: the other-team test is now the getTeamsForAgent three-condition test (agentIds, chiefOfStaffId, orchestratorId), landing/leaving exclusions and MANAGER exemption kept. Helper gained `alreadyInLanding`: the live-agent half always runs, the one-team half is skipped when the destination already lists the agent; transfer-agent now always calls the helper. add-to-team untouched (its call is still inside the not-already-a-member guard, so an already-listed dangling id there remains a success no-op; not in this assignment).
Checks: cross-host-governance 91/91; 13 cross-host files 361/361; tsc 0 lines.
Neuters (restored; git diff --stat shows only my 2 files): slot test reduced to agentIds -> red: orchestrator-only and chair-only, both types (4); liveness gated by alreadyInLanding -> red: "transfer-agent refuses a destination that already lists a soft-deleted id" (1).

## The three pre-existing transfer-agent cases edited for 50b24a09c (FIXTURE only, no assertion changed)
1. positive control: `-` ...[src, dest])  `+` ...[src, dest], { id: 'agent-g1' })   (4th arg of runExec: live agent, was default null)
2. same-host positive control: `-` ...[src, dest], null,  `+` ...[src, dest], { id: 'agent-g1' },
3. 'unknown source team still adds the agent to the destination': added `{ id: 'agent-g1' }` as the 4th runExec argument after [dest].
Why: the new live-agent check needs getAgent to return the agent; the expectations (status 200, team contents, no markExecutionRefused) are unchanged. The same fixture-only pattern applied to 3 other happy-path tests (a mockGetAgent.mockReturnValue line added) and the notify-test helper.
