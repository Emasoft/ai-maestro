# TRDD-V2BLADSF — group creation subscriber-list injection

## Root cause
`services/groups-service.ts` states its own policy in `subscribeAgent`'s docstring ("No agent can
silently subscribe other agents to broadcasts") but two writers did not implement it:
`createNewGroup` and `updateGroupById` passed `subscriberIds` through to
`lib/group-registry.ts` verbatim (`subscriberIds: data.subscriberIds ?? []`). An authenticated
agent could name every agent on the host, then broadcast to all of them — `notifyGroupSubscribers`
admits any CURRENT subscriber, and `lib/notification-service.ts` types the payload into a live
tmux pane with `enter: true`. Every target is a Claude Code session, so the text is submitted to
that agent's model as a turn. Control-character stripping holds and is irrelevant: prose is the
payload. Separately, the broadcast was attributed to the hardcoded string `'AI Maestro'`, so the
target could not distinguish an agent's text from an operator's.

## Fix (service layer, both doors, one helper)
`services/groups-service.ts`:
- New `checkSubscriberListAuth(subscriberIds, authContext)`, the predicate lifted verbatim from
  `subscribeAgent`: system owner → allowed; MANAGER (`isManager`) → allowed; otherwise every id in
  the list must be the caller's own. A foreign id → 403 naming the id.
- Called from `createNewGroup` (first door) and `updateGroupById` (second door), so the two cannot
  drift. Guard is in the SERVICE because `services/headless-router.ts` calls these directly, so a
  route-level guard would protect one of two server modes.
- `notifyGroupSubscribers` now passes the REAL sender as `fromName`; `'AI Maestro'` is kept only
  for the system owner.

Fix 2 (R6 graph gate on notify) was NOT taken — it changes behaviour for legitimately-built
operator groups and fix 1 closes the same vector at its root. Rationale recorded in the card.

## Latent defect found and fixed (not in the card)
All four `isManager` sites used `require('@/lib/governance')` — a bare `@` specifier vitest does
not resolve, so it THREW instead of evaluating. `checkGroupMutationAuth`, `subscribeAgent` and
`unsubscribeAgent` were therefore unreachable under test. Replaced with a static
`import { isManager } from '@/lib/governance'` (matching `services/teams-service.ts`; no cycle —
`lib/governance.ts` imports team-registry + agent-registry only).

## Tests — `tests/unit/group-creation-injection.test.ts` (new, 6 tests, all green)
Real `groups.json` + agent registry in a temp state dir; `notifyAgent` mocked as the data sink
(the real one shells out to tmux); `isManager` mocked as the policy branch.

| test | asserts |
|---|---|
| POSITIVE CONTROL self-only create | 201; only the caller persisted (non-vacuity) |
| REFUSES create naming another agent | 403, reason matches /only name themselves/ AND names the foreign id, nothing persisted |
| REFUSES update widening the list | 403, same reason, persisted list unchanged |
| POSITIVE CONTROL MANAGER + system owner | both may name anyone (the operator UI needs this) |
| NO delivery on the refusal path | after both refusals, a broadcast reaches only the attacker, never the victim |
| attributes to the REAL sender | agent call → its own name; system-owner call → 'AI Maestro' |

### Neuter record (observed, run separately)
- A: delete BOTH `checkSubscriberListAuth` call sites → 3 red, exactly the refusal/delivery tests.
- B: restore `fromName: 'AI Maestro'` → 1 red, the attribution test only.

## Verification
- `vitest run tests/unit/group-creation-injection.test.ts` → 6/6
- Neighbouring suites: `r1-groups-are-lightweight` 5/5 · `groups-cli` 19/19 ·
  `all-in-one-single-path` 3/3 · `agent-route-authorization-coverage` 12/12 (ledger did NOT move,
  as the card predicted)
- `npx tsc --noEmit` → clean; `eslint` on both touched files → clean
- Card lint: no findings on V2BLADSF

## Files touched
- services/groups-service.ts
- tests/unit/group-creation-injection.test.ts (new)
- design/tasks/TRDD-20260826_134851+0200-V2BLADSF-*.md (ruling + boxes)

No commit — orchestrator commits.
