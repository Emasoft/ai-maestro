# TRDD-f9f71e4a — Gate + validate the team `orchestratorId` slot (Gap 2/3, option b)

**Date:** 2026-06-18
**Worktree:** `.claude/worktrees/wf_266d3cec-244-4`
**Branch:** `worktree-wf_266d3cec-244-4`
**Commit:** `e650d3c8` (NOT pushed; main `governance-rules` tree untouched)
**Proposal:** `design/proposals/TRDD-20260616_233854+0200-f9f71e4a-team-orchestrator-slot-gate.md`

## Important pre-work note — stale worktree base

The worktree was created from a commit (`6539823f`) far BEHIND `governance-rules`
HEAD (`291758a4`). At that base, `services/teams-service.ts` was an old version with
no `orchestratorId` handling at all, and commit `e238d4ec` (the Gap 1 sudo fix the task
said "is already fixed") was NOT present. I reset the disposable worktree branch with
`git reset --hard 291758a4` so I built on the real current code (Gap 1 fix present,
create-path orchestrator logic present). This touched only the worktree branch — never
the main tree, never the `governance-rules` branch.

## What was done (option b — strip + dedicated endpoint)

Gap 1 (the sudo-bypass) was already closed on `governance-rules`. This lands Gaps 2 & 3.

### Gap 2 — strip `orchestratorId` from the general PUT (two layers)
- `app/api/teams/[id]/route.ts` PUT: added `orchestratorId: _orch` to the strip
  destructure alongside `type`/`chiefOfStaffId`. The schema still ACCEPTS the field
  (older clients don't get a 400) but it is silently ignored. The old orchestratorId-only
  sudo gate on PUT was removed (the field is no longer processed by PUT).
- `services/teams-service.ts::updateTeamById`: added `orchestratorId: _orch` to its strip
  destructure (defense-in-depth — protects headless PUT too, which forwards `...body`).

### Gap 3 — `validateTeamMutation` validates/propagates `orchestratorId`
- `lib/team-registry.ts::validateTeamMutation`: added `orchestratorId` to the `data` type
  and the `sanitized` return type; when explicitly provided it is propagated into
  `sanitized` (including `null` for clear). So it is no longer a blind raw-spread.
- `lib/team-registry.ts::updateTeam`: added `orchestratorId` to `govFields` so the
  validator actually sees it (otherwise the new propagation would never run and the field
  would still leak through `...updates`). The sanitized value wins over `...updates` via
  spread order.
- **Why no hard in-team-membership gate inside `validateTeamMutation`:** the create path
  (`createNewTeam`, lines 360-369) legitimately seats an orchestrator BEFORE adding it to
  `agentIds` (the wizard sends only `orchestratorId`, never `agentIds`). A membership gate
  in the shared validator would break create, which the task requires unchanged. The
  membership eligibility therefore lives at the dedicated endpoint's service layer (which
  has the agent registry). `validateTeamMutation` is a pure team-list function with no
  registry access anyway.

### New dedicated endpoint
- `app/api/teams/[id]/orchestrator/route.ts` (PUT set / DELETE clear), NEW file.
  - **SECURITY (R32):** resolves caller via `authenticateFromRequest`. System-owner
    (web-UI session, no `agentId`) -> `requireSudoToken` required. Agent (AID, has
    `agentId`) -> NO sudo; authorized by title: `isManager(agentId)` (any team) OR
    `isChiefOfStaff(agentId, teamId)` (own team only). Everyone else -> 403.
  - PUT body `{ orchestratorId: uuid | null }`; `null` clears (allowed). DELETE clears.
- `security-registry.json`: registered `PUT_/api/teams/[id]/orchestrator` and
  `DELETE_/api/teams/[id]/orchestrator` as `strict`. (The `[id]` placeholder compiles to
  `[^/]+`; `requireSudoToken(req,'PUT','/api/teams/[id]/orchestrator')` matches because the
  literal `[id]` segment satisfies `[^/]+`.)
- `services/teams-service.ts::setTeamOrchestrator` (NEW): team exists + not blocked; on
  SET -> target must be an EXISTING agent that is a MEMBER of `team.agentIds` (foreign /
  non-existent rejected), then `updateTeam({orchestratorId})` + `ChangeTitle('orchestrator')`
  via the SAME pipeline the create path uses, with rollback (`updateTeam({orchestratorId:null})`)
  if the title fails so an orchestrator is never seated without the governance title; on
  CLEAR (null) -> empty the slot, no title change (title lifecycle is driven separately by
  PATCH /api/agents/[id]/title, matching create-path semantics).
- `services/headless-router.ts`: mirrored PUT/DELETE handlers (headless has no sudo layer —
  Node-only/Next-only — so the USER factor is the verified session; agent factor is the same
  title check). Imported `isManager`/`isChiefOfStaff` and `setTeamOrchestrator`.

### Frontend (necessary derived consequence)
Stripping `orchestratorId` from the general PUT would silently break the Title Assignment
Dialog's set/clear flow (it set/cleared the slot via the bare PUT). Rewired:
- `components/governance/TitleAssignmentDialog.impl.tsx::updateTeamOrchestratorId` now calls
  the dedicated sudo-gated endpoint (`PUT` to set, `DELETE` to clear) with a one-shot sudo
  token (`sudoFetchWithToken` + `freshSudoToken()`), like every other strict call in the file.
- The 2 inline bare-`fetch` `orchestratorId:null` clears were replaced with calls to that helper.
- `memberTeam` is derived as the team whose `agentIds` includes the agent, so the UI's
  promote-to-orchestrator call always targets an in-team agent -> the new eligibility check
  never wrongly rejects the legit flow.

## Acceptance criteria (from the proposal) — status
- MEMBER `PUT /api/teams/<ownTeam>` with `{orchestratorId:<self>}` and no sudo -> field is
  STRIPPED (200 but slot unchanged); the slot can ONLY be set via the dedicated endpoint,
  which requires sudo (UI) or MANAGER/own-COS title (agent). PASS
- Valid set requires in-team eligibility + applies the orchestrator title via the pipeline.
  PASS (`setTeamOrchestrator` + test "sets the slot ... applies the orchestrator title")
- `--orchestrator <foreignAgent>` (not in agentIds) rejected as ineligible (400). PASS
  (test "rejects a FOREIGN agent that is not a member of this team")
- Create-path orchestrator assignment unchanged. PASS (untouched; validator does not gate it)
- Tests added (see below). PASS

## Verification
- `npx tsc --noEmit` -> exit 0, 0 errors.
- `yarn test` -> 75 files, 1538 passed / 2 skipped, exit 0.
- New tests (+11): validate-team-mutation orchestratorId propagation x3; teams-service
  updateTeamById strip x1; setTeamOrchestrator x7 (404 / blocked / non-existent /
  foreign-reject / valid-titles / title-fail-rollback / clear). All pass (verified verbose).
- `npx eslint` on all 6 changed files -> only a PRE-EXISTING `deprecation/deprecation`
  rule-not-found error in `services/headless-router.ts` (fires identically on the un-edited
  main checkout at the equivalent line; a stale eslint-disable directive, unrelated). Zero
  new lint issues.

## Files changed
- `app/api/teams/[id]/route.ts` — strip orchestratorId on PUT; drop the orchestratorId sudo gate
- `app/api/teams/[id]/orchestrator/route.ts` — NEW dedicated endpoint (PUT/DELETE)
- `lib/team-registry.ts` — validateTeamMutation + updateTeam orchestratorId validation/propagation
- `security-registry.json` — register the 2 new strict routes
- `services/teams-service.ts` — strip orchestratorId in updateTeamById; NEW setTeamOrchestrator
- `services/headless-router.ts` — mirror PUT/DELETE orchestrator handlers + imports
- `components/governance/TitleAssignmentDialog.impl.tsx` — rewire slot set/clear to the endpoint
- `tests/services/teams-service.test.ts` — +1 strip test, +7 setTeamOrchestrator tests, ChangeTitle mock
- `tests/validate-team-mutation.test.ts` — +3 orchestratorId propagation tests

## Follow-up not in scope
- The proposal's R32 note about making `requireSudoToken` agent-aware at the route layer is a
  broader sudo-subsystem refactor (`bb344037`). Here the agent path is already authorized by
  AID+title in the dedicated endpoint (no sudo for agents); the sudo layer applies only to the
  system-owner/UI path, which is correct per R32.
