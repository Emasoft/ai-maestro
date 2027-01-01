# TRDD-91TLL7DW — parameter-sourced agent identity audit: implementation report

Card: `design/tasks/TRDD-20260826_181832+0200-91TLL7DW-audit-every-route-for-caller-supplied-agent-identity.md`

## Outcome

Boxes 2 and 3 closed. Box 1 was already ticked (route inventory).

## State at start (verified by reading HEAD, not assumed)

- `teams/notify` was ALREADY fixed and pinned on this branch — commits `3bd2cdd1c`
  (route-level, superseded) and `647a10443` (authz moved INTO the service so the
  headless router is covered too), plus `tests/unit/api-teams-notify-authz.test.ts`.
  Nothing to do. The route file already carried the SELF-DOCUMENTING fix comment.
- `agents/email-index` — confirmed still had **zero** auth calls of any kind.
- `sessions/activity/update` — confirmed still authentication-only, with the stale
  API2-MIN-10 "known limitation" comment still in place.

## Changes

### 1. `app/api/agents/email-index/route.ts` (+16)
Added `authenticateFromRequest` at the top of `GET` (the route previously had NO
auth call at all). The remote mesh caller (`fetchRemoteEmailIndex` in
`services/agents-messaging-service.ts`) already sends its host credential, because
`middleware.ts` rejects every uncredentialed `/api/*` request — so no working caller
breaks. Root cause of the two extra rounds of churn: fastedit's model refused the
whole-`GET` replacement on a 36-line file; resolved with `fastedit create --force`
from a hand-assembled file (no `sed -i`, no heredoc redirect).

### 2. `services/sessions-service.ts` — `broadcastActivityUpdate` (+32 -1)
Added optional `requestingAgentId?: string` and an ownership check at the TOP of the
function (before `broadcastStatusUpdate`): when a `requestingAgentId` is present,
`sessionName` must resolve via `getAgentBySession` to THAT agent id, else 403. The
check lives in the SERVICE (the teams/notify pattern) because `headless-router.ts`
calls this function directly, so a route-only guard protects one of two modes.

WHY the old perf objection was wrong (recorded in the code comment): the route's
API2-MIN-10 comment rejected this on "hook-frequency perf grounds", but
`loadAgents()` in `lib/agent-registry.ts` is mtime-cached — one `stat()` plus an
in-memory find. And the comment UNDERSTATED the stakes: `notificationType ===
'idle_prompt'` calls `drainCommandQueueForSession` (a command-injection primitive),
so a forged broadcast was never "a misleading UI badge".

### 3. `app/api/sessions/activity/update/route.ts` (+44 -20 net)
- `enforceAuth` retained; added `requireAuth` to obtain the VERIFIED `auth.agentId`
  + `auth.context`; passes `auth.agentId` into `broadcastActivityUpdate`.
- Replaced the stale API2-MIN-10 "known limitation" comment with the closed-state
  comment naming the service as the enforcement point.

### 4. `services/headless-router.ts` (+26)
- `POST /api/sessions/activity/update`: resolve the verified caller via
  `authenticateFromRequestAsync` (the SAME helper the global semantic gate uses, so
  no token is spuriously rejected), fail-closed on `error`, pass `agentId` to the
  service.
- `GET /api/agents/email-index`: added the same authentication the Next route now has.

### 5. Guard test (box 3) — `tests/unit/agent-param-authorization.test.ts` (NEW)
Source-text scan over `app/api/**/route.ts`: any route reading an agent id from
`body`/`query`/`params` (or `agentIdQuery`) must carry an identity gate. Ledger is
EMPTY (the class is closed) and may only shrink. Positive controls: the walker must
see >100 route files and, separately, >5 id-reading routes; the needle must still
match `trdd/kanban`. (First drafted with an authorization-only needle, which
flagged `governance/reachable` — a route that legitimately authenticates and gates a
read; corrected to the identity-gate repertoire.)

### 6. Ledgers / tests updated
- `tests/unit/headless-handler-auth-ledger.test.ts`: removed the two now-guarded
  entries (`POST /api/sessions/activity/update`, `GET /api/agents/email-index`);
  added `authenticateFromRequestAsync(` to the recognized needle list (with a
  why-comment: it falls through to `authenticateFromRequest` for non-IBCT tokens).
- `tests/services/sessions-service.test.ts`: 4 new `broadcastActivityUpdate`
  ownership tests (happy-path non-vacuity control, refusal of a non-owner, refusal of
  an unresolvable sessionName, system-owner exemption).
- `tests/unit/headless-router-auth-mirror.test.ts`: 2 headless-twin auth tests.
- `tests/unit/agent-route-authorization-coverage.test.ts`: faithful ledger note that
  activity/update stays authn-only in the route ON PURPOSE (the receiver enforces).

## Verification

- `npx tsc --noEmit` — **0 errors** (was 4 mid-session from a SIBLING agent's
  uncommitted `governance-service.ts`/`communication-graph.ts`/`types/user.ts` edits;
  cleared; none of my files ever produced an error).
- Affected test set (8 files, 169 tests): **all pass** —
  agent-param-authorization, headless-handler-auth-ledger,
  agent-route-authorization-coverage, dangerous-primitive-authorization,
  headless-router-auth-mirror, api-teams-notify-authz, sessions-service,
  sessions-restore-get-auth.
- Full `tests/unit` + `tests/services` (409 files, 5448 tests): 5 failed files —
  `change-title-window`, `element-management-service.ChangeClient`,
  `pillar-grep-cli`, `trdd-corpus-invariants`, `trdd-doctor`. NONE touches my files;
  all trace to a sibling agent's in-flight edits (missing `loadAgentsLoud`/`open`
  mock exports) and `design/` corpus drift.

### Neuter runs (both OBSERVED)

- **Guard test**: removed the auth block from `email-index` → guard test reddens
  EXACTLY `agents/email-index/route.ts` (1 red / 2 green). Restored, `diff -q`
  confirmed byte-identical.
- **Service ownership check**: `if (requestingAgentId)` → `if (false)` → exactly 2
  red (the non-owner refusal + the unresolvable refusal); the happy-path and
  system-owner controls stayed GREEN, proving non-vacuity. Restored, byte-identical.

## Card boxes

- [x] Route inventory with the identity source for each — pre-existing.
- [x] Every parameter-sourced route has a named authorization check — teams/notify
      was already fixed+pinned on this branch; email-index now authenticates;
      activity/update now enforces ownership in the SERVICE (both modes).
- [x] A guard test reddens when a new route reads an agent id unchecked.

## Files

| file | change |
|---|---|
| app/api/agents/email-index/route.ts | +auth |
| app/api/sessions/activity/update/route.ts | +requireAuth identity handoff, comment |
| services/sessions-service.ts | +ownership check in broadcastActivityUpdate |
| services/headless-router.ts | +both handlers mirror the Next guards |
| tests/unit/agent-param-authorization.test.ts | NEW guard (box 3) |
| tests/services/sessions-service.test.ts | +4 ownership tests |
| tests/unit/headless-router-auth-mirror.test.ts | +2 headless-twin tests |
| tests/unit/headless-handler-auth-ledger.test.ts | −2 entries, +needle |
| tests/unit/agent-route-authorization-coverage.test.ts | +ledger note |

No commit (orchestrator commits).
