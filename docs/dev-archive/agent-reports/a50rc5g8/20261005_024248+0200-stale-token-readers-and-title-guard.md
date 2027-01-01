# TRDD-A50RC5G8 — stale-token readers and the change-title target guard

## 1. ChangeTitle: can a chief-of-staff caller set a team member's NEW title? (read only, nothing changed)

Chain: authorize('change-title') [lib/authorization.ts, COS branch: cosSupervision ok + target-title deny-list] -> ChangeTitle Gate 0 (gate0Auth passes ONLY the action and target id to authorize; newTitle is never seen by authorize) -> G0b IBCT scope -> G1 VALID_TITLES -> G7/G8/G9. No gate compares newTitle with the caller's title, so every stop below comes from the team/singleton gates, not from a caller-vs-title rule.

| new title | verdict | gate |
|---|---|---|
| manager | VERIFIED-STOPPED for a target listed in a team's agentIds | G9 STANDALONE branch, services/element-management-service.ts:2811 (`STANDALONE_TITLES` = manager, autonomous, maintainer, assistant, line 2401): "R3: MANAGER is a standalone title and cannot be assigned while the agent is in a team". Also G7 (line 2701) if a manager already exists. Relies on the team registry invariant that orchestratorId must be in agentIds (lib/team-registry.ts:78), so a supervised target is always in agentIds. |
| assistant | VERIFIED-STOPPED, same gate | assistant is in VALID_TITLES (so G1 passes) and in STANDALONE_TITLES; same R3 refusal at line 2811 for any in-team agent |
| chief-of-staff | VERIFIED-STOPPED when the target's FIRST team in agentIds order is the chaired team | G8, lines 2745-2758: `memberTeamG8 = allTeamsG8.find(t => t.agentIds.includes(agentId))`, refused with "Only one Chief-of-Staff is allowed per team" because chiefOfStaffId (the caller) !== target. NOT ESTABLISHED for a target that belongs to two teams where the first match is a team with no chair: find() returns the first team only, and I did not establish that an agent cannot sit in two teams. |
| orchestrator | VERIFIED-REACHABLE | G8 (same lines) refuses only when the team already has a different orchestratorId; with the slot empty a COS may make any supervised member the team ORCHESTRATOR. Probably intended, but nothing stops it. |

## 2. Item 1 — ORCHESTRATOR TRDD edit (lib/authorization.ts, `edit` verb)

Read (HEAD): `const orchTeamId = auth.teamId ?? lookupTeamIdForAgent(auth.agentId)` then equality with `lookupTeamIdForAgent(trdd.assigneeAgentId)`. Matches the description.
Fixture check: the baseline table has no ORCHESTRATOR caller column and its manage-trdd row is the context-missing denial in every cell; tests/unit/manage-trdd-authorization.test.ts has one orchestrator case (no teams, denied). No cell flips, so the FULL fix applies: the rule IS bound to `orchestratorId`.
Changed: new helper `orchestratorOverAssignee(orchId, assigneeId)` next to cosSupervision: ok when SOME team has `orchestratorId === caller` AND contains the assignee. Membership notion kept: the one `lookupTeamIdForAgent` implies (agentIds, or chiefOfStaffId, or orchestratorId of that team); all teams searched; auth.teamId not consulted; a throwing read -> new reason "Team registry could not be read; refusing to edit the TRDD (TRDD-A50RC5G8)" (console.warn). Existing denial string kept.
Verdicts differing from HEAD: an orchestrator-titled agent that is not the registry orchestratorId of the assignee's team (token team only, or merely a team member) is now denied; an orchestrator whose token names another team but who the registry names is now allowed; unreadable registry now has its own reason (before, it silently denied through null).
Tests (tests/authorization.test.ts, 5): registry orchestrator allowed; token says team but registry names another orchestrator -> denied; token names another team but registry names caller -> allowed; registry orchestrator vs assignee of another team -> denied (control); throwing read -> unreadable reason + warn asserted.
Neuter (reintroduce `auth.teamId ??` with lookupTeamIdForAgent): 3 red — "token names the assignee's team but registry does not name the caller -> DENIED", "token naming another team ... ALLOWED", "team store read that throws -> unreadable reason". The other two (registry orchestrator allowed; other-team assignee denied) are regression pins that pass either way. manage-trdd-authorization.test.ts stayed green under the neuter.

## 3. Item 2 — portfolio mint guard (lib/portfolio-issue-guard.ts)

Read: chief-of-staff branch decided `isAgentInTeam(subject, ctx.teamId)`; matches.
Changed: `chairsTeamContaining(ctx.agentId, subject)` — ok when some team has chiefOfStaffId === caller and agentIds contains the subject; ctx.teamId is no longer read; missing ctx.agentId -> "CHIEF-OF-STAFF has no agent identity — cannot empower a member."; unreadable registry -> "Team registry could not be read; refusing to mint (TRDD-A50RC5G8)." Existing string "A CHIEF-OF-STAFF may only empower members of its OWN team." kept.
DEVIATION from the brief: I did NOT export a helper from lib/authorization.ts and import it. Reason: the guard deliberately reaches the team registry through a lazy require() that tests redirect to a CJS stub (tests/unit/__portfolio_stubs__/team-registry.cjs and tests/services/portfolio-create-agent-authz.test.ts); authorization.ts imports team-registry with a static ESM import, which that stub cannot intercept, so reusing it would have read the real teams file in both suites. No import cycle exists (none of governance/agent-registry/team-registry imports the guard or authorization back). The logic is therefore a 1-line duplicate of cosSupervision's chair test; say if you want it unified.
Verdicts differing from HEAD: a COS-titled agent whose token teamId equals the member's team but which is not its chiefOfStaffId is now denied; a registry chair with a wrong token teamId is now allowed; a COS with no agentId is denied.
Tests (tests/unit/portfolio-issue-guard.test.ts): registry chair allowed; COS-titled non-chair with matching ctx.teamId denied (exact reason); wrong ctx.teamId but registry chair allowed; the existing "no team" case became "chairs no team" and the `cos()` helper now carries agentId; the stub-team fixture now has chiefOfStaffId. NOT covered: the unreadable-registry branch of the guard (the shared .cjs stub has no throw switch and it is outside my file set).
Neuter (decide from ctx.teamId again): 3 red — "DENIED when the COS chairs no team", "token teamId names the member's team but not its chair -> DENIED", "wrong token teamId does not stop the registry chair". tests/services/portfolio-create-agent-authz.test.ts stayed green with the new guard.

## 4. Item 3 — change-title target-title guard

Read: after cosSupervision 'ok' the COS branch returned allowed for ANY listed target (matches). Amended per coordinator: deny only `manager` and `assistant`; `chief-of-staff` is not listed (a non-chair holding that title confers no authority).
Changed: after 'ok', getAgent(target): absent -> "Chief-of-Staff cannot change the title of <id>: target agent is not in the registry (TRDD-A50RC5G8)"; throw -> "…an agent whose record could not be read (TRDD-A50RC5G8)" (console.error); title trimmed+lowercased; manager/assistant -> "Chief-of-Staff cannot change the title of a MANAGER or an ASSISTANT (TRDD-A50RC5G8)". Untitled, member, architect, orchestrator, integrator, autonomous, chief-of-staff stay allowed. Comment justifies manager by the authority ladder and assistant by the unblock-prompt precedent (`targetTitle === 'assistant'`, lib/authorization.ts:846).
Consequence outside the new tests: the existing test "CHIEF-OF-STAFF changing a title for a member of their OWN team is ALLOWED" (tests/authorization.test.ts:161) had no registry default and so would be denied by the fail-closed lookup; I added `mockGetAgent.mockImplementation(... governanceTitle: 'member')` to it. The literal baseline table was NOT touched and all its cells pass (its test already sets the default).
Tests (6): manager denied, assistant denied (exact reason); chief-of-staff-titled non-chair target allowed (control); member allowed; untitled allowed; absent from registry denied (exact reason). Not covered: the throwing getAgent branch.
Neuter (replace the deny condition with `false`): 2 red (manager, assistant). The other four are pins that pass either way.

## 5. Checks
- tsc --noEmit: 0 lines (run at the end, after the other worker's edits).
- vitest: tests/authorization.test.ts, tests/unit/portfolio-issue-guard.test.ts, tests/services/portfolio-create-agent-authz.test.ts, tests/unit/manage-trdd-authorization.test.ts, tests/unit/cos-reassign-authorization.test.ts, tests/governance/r42-8-unblock-prompt-authority.test.ts: 6 files, 223 passed, 0 failed.
- eslint --quiet on the four edited files: exit 0, no output.
- fastedit was used only for the new helper (--after cosSupervision); the in-function edits and test edits used the Edit tool because fastedit cannot target a span inside a symbol.
- Restores after each neuter were byte-exact (hashes compared with the post-edit snapshot).

## 6. shasum (final)
cf5adb1164edc969d7080b67e714729fb4e89765  lib/authorization.ts
45cefe07e775bfb795959f02c8947fed71e3c634  lib/portfolio-issue-guard.ts
3a2c21116c4c48e9ce7255f016c72da243ad3624  tests/authorization.test.ts
8815c5d8c722a11812114714882ba80d6a84ceba  tests/unit/portfolio-issue-guard.test.ts
