# G11 chair-clear fails closed (TRDD-XTDMQO68)

## Change
services/element-management-service.ts, ChangeTitle gate G11, first half: the catch around the chair-slot clear now throws
`G11: failed to clear chiefOfStaffId — <underlying message>` (was an ops WARN). Why-comment at the throw. Diff is 5 insertions, 1 deletion; no other line changed.

## Ledger ordering (read, not changed)
`led` is assigned to ctx.g11 before the loop; each team id is pushed to `led.clearedCosTeamIds` immediately AFTER its `updateTeam` returns. Real updateTeam (lib/team-registry.ts ~400-452) does validate, then saveTeams as its last throwing step (the mesh broadcast is fire-and-forget), so it cannot throw after writing; a throw means that team was not cleared. Ordering left as is. Undo re-sets chiefOfStaffId=agentId on each recorded team. Test 2 proves it (3 updateTeam calls: clear t1, failed clear t2, restore t1).

## Second half (out of scope, untouched)
Pending-request auto-reject catch ("skipped (registry unavailable)") still swallows. If it fails (or the load fails), pending configure-agent requests from the demoted ex-COS stay `pending`; a manager can still approve them later. Per-request ledger means a partial failure mid-loop leaves earlier requests rejected and later ones pending, with only a generic skip line.

## Would an ex-chair left in the slot be granted chair authority today?
PARTLY. Title-gated readers deny: lib/authorization.ts:390 (title = token title || registry title, new title after retitle; G14b also revokes tokens) gates change-title (~409) and delete-agent (~461) branches on title === 'chief-of-staff'; lib/portfolio-issue-guard.ts:~70 gates mint on title === 'chief-of-staff' before chairsTeamContaining (:113).
Slot-only readers grant: lib/team-acl.ts:92 (team access), services/agents-core-service.ts:750 (isOwningCOS may update an agent in its team), lib/governance.ts:399/410 (isChiefOfStaffAnywhere), lib/message-filter.ts:36,100,154,163, agent-auth.ts:577. So severity was moderate: no change-title/delete/mint via the guarded paths, but agent-update, team-ACL and COS message routing stayed available to the demoted agent.

## Tests
New: tests/unit/title-change-chair-clear-fails-closed.test.ts (4 it). Fixture note: the chair is placed in the slot only, not agentIds, because G08b refuses to demote a COS who is also a member of the team it chairs. Test 4 uses a COS-titled agent chairing no team (G11 runs, zero updateTeam calls).
Run: 16 files / 181 tests passed (new file, revocation test, all ChangeTitle-referencing tests). tsc --noEmit: 0 lines.

## Neuter
Restored the swallowing WARN catch: red = "a failing chair clear fails the change, names G11..." and "a failure on the second chaired team restores..."; positive control and no-chair test stay green (as expected, they never hit the failure). Fix restored with fastedit join from saved parts; cmp against /tmp/g11/service.fixed.ts exact; pre-change original at /tmp/g11/service.orig.ts.

## ADDENDUM: does fail-closed block a legitimate demotion? (coordinator's three checks)
VERDICT: none of the three blocks a demotion. Fix kept, no DEFERRED.

(1) No manager. G11 calls updateTeam(id, {chiefOfStaffId:null}, getManagerId()) so managerId is null. lib/team-registry.ts updateTeam (~400): `managerId ?? null` -> validateTeamMutation; the MANAGER-as-chair bar (~151) fires only on a truthy new chiefOfStaffId; resolveSlotBarredId (:71) returns null/early; assertNewSlotHolderIsLiveAgent (:57) returns on a falsy newId. Proven over the REAL registry on a temp HOME (tests/unit/title-change-chair-clear-real-registry.test.ts): the clear SUCCEEDS and persists, also for a slot-only chair and for a stale ghost chair id.
(2) Chairless team. validateTeamMutation derives effectiveCOS from data (~170); every chair rule (:151 manager bar, :162 already-chair-elsewhere, :172 membership auto-add, :180 R4.7 removal guard) is conditional on a truthy chair or on data.agentIds, none refuses null. The header comment's R1.3/R1.4 "every team must have a COS" is not enforced in this function. Real-registry test 2: team left with chair null, agentIds untouched.
(3) Lock. withLock/acquireLock (lib/file-lock.ts:62-110,192) is a non-reentrant Set+queue; updateTeam takes 'teams' (:406). Holders of 'teams' in the repo: team-registry internals, group-registry:84, cross-host-governance-service.ts:532, teams-service.ts:597 (frozen flag only), governance-service.ts:473 and transfers/[id]/resolve route:72 (transfer resolution). None of these calls ChangeTitle inside the lock, except that cross-host:532 wraps DeleteAgent (line ~136 of that callback): DeleteAgent reaches ChangeTitle only for a MANAGER target (:9511, G10 path, not G11; and DeleteAgent's own G04/updateTeam calls would block there regardless of my change). So G11 is never reached with 'teams' held.
ChangeTitle call sites in element-management-service.ts (retitle-away-from-COS possible? / lock held by caller?):
 1493, 1500 PG04 repair: re-applies the CURRENT title -> G11 skipped / no.
 7095 ChangeTeam undo restoring titleBefore: possible / no lock.
 7151 ChangeTeam leave -> autonomous: possible, but 7109 clears the chair slot first, so G11 finds no chaired team / no lock.
 7311 ChangeTeam join -> effectiveRole: possible / no lock.
 8907 DeleteTeam -> autonomous: possible; G03 (:8881-8890) clears the chair first when the agent is in agentIds; if the chair is slot-only, G11 clears it / no lock.
 9031 DeleteTeam undo (restores previousTitle, often TO COS): not away / no lock.
 9511 DeleteAgent manager demote: MANAGER target, G10 not G11 / no lock held by DeleteAgent itself (held only when entered via cross-host:532, pre-existing).
 9527 DeleteAgent undo -> manager: not away / same.
 10898, 10917, 10982 CreateAgent: new agent, not a COS / no lock.
External callers (read): app/api/teams/[id]/chief-of-staff/route.ts:152 and headless-router:3288 clear the slot first (guard !isChiefOfStaffAnywhere); teams-service 485/738/986 not under the lock. Not exhaustively traced for every outside caller.
Rollback safety: undo's updateTeam is the same call shape as the forward clear plus chiefOfStaffId=agentId; the new-chair checks (manager bar, already-chair-elsewhere, live agent) can refuse a restore only if state changed in between; that was already true before and surfaces as the existing R51.5 "rollback incomplete" throw.

loadTeams() throwing inside G11 (corrupt teams file): now inside the try, so it throws G11 and rolls back (before: WARN, success). Effectively unreachable: G08 (:2747-2752) does an unguarded loadTeams whenever oldTitle is chief-of-staff, so the pipeline already fails there on a corrupt file. Not traced what the caller sees from that G08 throw.
G10 (old MANAGER): different shape. Its catch (:3149-3151) records g10CascadeFailed (blockAllTeams failure, not a chair clear) and the terminal check at :4706 withholds success, so it is not a silent swallow; removeManager itself (:3129ish) is outside the try. Read only.

Tests: 3 files, new real-registry file 5 tests; full run 17 files pass (see below).
