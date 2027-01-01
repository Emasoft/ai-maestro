# TRDD-XTDMQO68: notify the source host when an execution is refused here

Change: services/cross-host-governance-service.ts adds `notifySourceOfExecutionRefusal(request, reason)`, called in both refusal branches of `performRequestExecution` (the `!outcome.executed` branch and the catch). It reuses `notifyRemoteHostOfRejection`, fire-and-forget with `.catch` logging (host id and error message only, no secret). Skips same-host requests and unknown hosts; the whole body is in try/catch so it can never change the returned outcome. No protocol, registry or status change.

Rejector id passed: the local target-side approver recorded on the request (`approvals.targetManager.agentId`, else `targetCOS`). Why: this host is the target; that agent's approval triggered the refused execution; the remote route requires a UUID rejectorAgentId and only stores it next to the reason. If none is recorded, it logs and skips instead of inventing one. Reason sent: `Execution refused: <reason>` (same text as the local record). Open point for the orchestrator: the id is an approver, not a rejector, in the strict sense; the reason text disambiguates.

Tests: 4 new `it()` in tests/cross-host-governance.test.ts (describe "refused execution notifies the source host"). File: 74/74 pass.
Neuter (original service restored, cmp proved equal to /tmp/xhn/service.orig.ts): 2 red, 72 pass:
- a refused execution of a request from another host notifies that host once with the refusal reason
- a notification that fails does not change the outcome returned to the caller
The same-host and successful-execution cases stay green under the neuter, as expected (they assert absence; pinned by the guard branches only if the notify were unconditional, not checked by a separate neuter). Fixed version restored, cmp equals /tmp/xhn/service.fixed.ts, 74/74 again.
tsc --noEmit: 21 lines, all in tests/unit/team-slot-liveness.test.ts (pre-existing, not touched); 0 lines mention cross-host-governance.

## Follow-up: generic reason for the throw branch, and the absence neuters

Change: the catch branch now calls `notifySourceOfExecutionRefusal(request, 'execution failed on the target host')`; the local log and the locally recorded reason still use msg. Why-comment added. The refusal branch is unchanged.
New test (5th `it`): "an execution that throws sends the peer a generic reason, not the exception message" (loadTeams throws a message with a marker; asserts the caller and the local record keep the marker, the peer's body has the generic reason and not the marker).
Saved fixed copy: /tmp/xhn/service.fixed2.ts (cmp-equal after every restore).

Neuters (each restored and cmp-proved):
- pass msg again: 1 red, "an execution that throws sends the peer a generic reason, not the exception message".
- notify on a successful execution: 1 red, "a successful execution of a request from another host does not notify the source as rejected".
- remove the same-host early return: FIRST RUN STAYED GREEN (75/75). Cause: the same-host fixture recorded no targetManager/targetCOS approval, so the helper skipped on "no local approver" before reaching fetch; the test was vacuous. Fixed the fixture (same-host approvals now also carry targetManager) so only the early return prevents the call. Re-run of the neuter: 1 red, "a refused execution of a same-host request does not notify anyone". Restored.

Final: tests/cross-host-governance.test.ts 75/75 pass. tsc --noEmit: no line outside tests/unit/team-slot-liveness.test.ts.
