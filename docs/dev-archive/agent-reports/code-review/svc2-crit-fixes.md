# SVC2-CRIT-* fixes — service-layer auth gaps

**Date**: 2026-05-06
**Scope**: 4 critical + 4 major auth gaps from `reports/code-review/round2-services-audit.md`
**Excluded** (in-flight by other agents): `services/teams-service.ts`, `lib/team-acl.ts`, `services/element-management-service.ts`

## Summary

| Finding | File | Status |
|---|---|---|
| SVC2-CRIT-01 | sessions-service.sendCommand + headless route + Next route | FIXED |
| SVC2-CRIT-02 | agents-core-service.linkAgentSession / sendAgentSessionCommand / unlinkOrDeleteAgentSession + routes | FIXED |
| SVC2-CRIT-03 | send-message-service: senderAgentId trust + G06/G07 fail-OPEN | FIXED |
| SVC2-CRIT-04 | agents-core-service.registerAgent + routes | FIXED |
| SVC2-MAJ-06 (bundled) | agents-messaging-service.sendMessage no auth match | FIXED |
| SVC2-MAJ-09 (bundled) | creation-helper-service.sendMessage no service auth | FIXED |
| SVC2-MAJ-19 (bundled) | send-message-service G06 fail-OPEN | FIXED |
| SVC2-MAJ-20 (bundled) | send-message-service G07 fail-OPEN | FIXED |

## SVC2-CRIT-01 — sendCommand auth gap

**Files modified**:
- `lib/authorization.ts` — added `'link-session'`, `'delete-session'`, `'register-agent'` to `AuthAction` union; added a `register-agent` special-case (only system-owner).
- `services/sessions-service.ts` — promoted `sendCommand` signature so `options.authContext` is mandatory; added Gate 0 that resolves the target agent via `getAgentBySession(sessionName)` then runs `authorize(authResult, 'send-command', targetAgent.id)`.
- `services/headless-router.ts` — POST `/api/sessions/[id]/command` now calls `authenticateAgent` + forwards `buildAuthContext(auth)`.
- `app/api/sessions/[id]/command/route.ts` — already authenticated; now passes `authContext: buildAuthContext(auth)` into the service call.

**Diff summary**: ~50 lines of net-add across 4 files. The service rejects with 401 on missing auth context and 403 on `authorize()` denial. Orphan sessions (no agent linked) are 404 for non-system callers.

## SVC2-CRIT-02 — link / send-command / unlink agent-session

**Files modified**:
- `services/agents-core-service.ts` — added required `authContext: AuthContext` param to `linkAgentSession`, `sendAgentSessionCommand`, `unlinkOrDeleteAgentSession`; each performs Gate 0 against the appropriate `AuthAction` (`link-session`, `send-command`, `delete-session` / `delete-agent` for the deleteAgent branch).
- `services/headless-router.ts` — POST/PATCH/DELETE `/api/agents/[id]/session` routes now authenticate and forward AuthContext.
- `app/api/agents/[id]/session/route.ts` — switched POST/PATCH from `enforceAuth` to `requireAuth`; DELETE retains the existing sudo-token branch for `?deleteAgent=true` (already correct after API2-CRIT-02) and now also passes AuthContext into `unlinkOrDeleteAgentSession` for the session-only branch.

## SVC2-CRIT-03 — sender spoofing in SendMessage

**Files modified**:
- `services/send-message-service.ts` —
  - `SendMessageInput.authContext` is now mandatory.
  - New gate `G04.AUTH`: rejects with `'forbidden_no_auth_context'` (401-equivalent) if no context, and with `'forbidden_sender_mismatch'` (403-equivalent) when an authenticated agent's `agentId` doesn't match the resolved `senderAgentId`. System-owner and pure user/system origins skip the match check.
  - **G06 fail-OPEN → fail-CLOSED**: catch block now sets `result.error = 'graph_check_unavailable'` and returns instead of pushing a WARN and continuing. `console.error` logs the underlying error for ops.
  - **G07 fail-OPEN → fail-CLOSED**: identical pattern — `team_isolation_check_unavailable` on import failure.
- `services/agents-messaging-service.ts` — `sendMessage(agentId, body, authContext)` requires `authContext`; rejects on agentId mismatch with `forbidden_sender_mismatch` (defense-in-depth above the deeper G04.AUTH).
- `services/messages-service.ts` — `SendMessageParams.authContext` mandatory; forwarded to `SendMessage`.
- `services/config-notification-service.ts` — uses `buildSystemAuthContext('config-notification')` since these are server-internal notifications.

**Routes updated**: `app/api/messages/route.ts` and `app/api/agents/[id]/messages/route.ts` (via `requireAuth`); `services/headless-router.ts` POST `/api/agents/[id]/messages` and POST `/api/messages`.

## SVC2-CRIT-04 — registerAgent registry write primitive

**Files modified**:
- `services/agents-core-service.ts` — `RegisterAgentParams.authContext` now mandatory. Gate 0 logic:
  - If `body.id` is supplied → only system-owner allowed (uses the new `'register-agent'` AuthAction which always denies non-system callers).
  - If only `body.sessionName` is supplied → either system-owner OR caller's `agentId` matches an existing agent registered for that session. Creating a brand-new agent from a session name is reserved for system-owner.
- `services/headless-router.ts` — POST `/api/agents/register` now calls `authenticateAgent` + `buildAuthContext` and forwards.
- `app/api/agents/register/route.ts` — switched from `enforceAuth` to `requireAuth` and forwards AuthContext.
- `app/api/v1/register/route.ts` is **untouched** — that's the bootstrap endpoint that mints credentials and uses `registerAgent` from `amp-service` (a different function), per the spec.

## SVC2-MAJ-06 — agents-messaging-service.sendMessage

Covered together with SVC2-CRIT-03 above. Added `agentId === authContext.agentId` check at service entry (defense in depth), plus the deeper G04.AUTH gate inside `SendMessage`.

## SVC2-MAJ-09 — creation-helper-service.sendMessage

`services/creation-helper-service.ts` — `sendMessage(text, authContext)` now requires `authContext.isSystemOwner === true`; non-owner callers get 403 immediately. Covers the case where any future internal caller might bypass the route layer (route at `app/api/agents/creation-helper/chat/route.ts` already authenticated, but the service had no defense). Headless-router POST `/api/agents/creation-helper/chat` now also authenticates and forwards.

## SVC2-MAJ-19 — send-message G06 fail-OPEN

Fail-CLOSED conversion described above (`graph_check_unavailable`). Verified that any throw inside `validateMessageRoute` now causes the message to be rejected, with the original error logged via `console.error` for observability.

## SVC2-MAJ-20 — send-message G07 fail-OPEN

Fail-CLOSED conversion described above (`team_isolation_check_unavailable`). Same pattern as G06.

## Authorization library

Added three new actions to `lib/authorization.ts::AuthAction`:
- `'link-session'` — handled by the universal "no agent can modify itself" + general rules (system-owner / MANAGER / COS-of-target).
- `'delete-session'` — same hierarchy.
- `'register-agent'` — special-case, **only system-owner** is permitted (registerAgent is the bootstrap primitive).

## Files modified

### Source files (10)
1. `lib/authorization.ts`
2. `services/sessions-service.ts`
3. `services/agents-core-service.ts`
4. `services/send-message-service.ts`
5. `services/agents-messaging-service.ts`
6. `services/messages-service.ts`
7. `services/config-notification-service.ts`
8. `services/creation-helper-service.ts`
9. `services/headless-router.ts`
10. `app/api/sessions/[id]/command/route.ts`
11. `app/api/agents/[id]/session/route.ts`
12. `app/api/agents/[id]/messages/route.ts`
13. `app/api/messages/route.ts`
14. `app/api/agents/creation-helper/chat/route.ts`
15. `app/api/agents/register/route.ts`

### Test files updated (3)
1. `tests/services/sessions-service.test.ts` — added `SYSTEM_OWNER_CTX` constant and threaded it through all `sendCommand` calls (8 tests).
2. `tests/services/agents-core-service.test.ts` — added `SYSTEM_OWNER_CTX` constant and threaded it through `registerAgent`, `sendAgentSessionCommand`, `linkAgentSession`, `unlinkOrDeleteAgentSession` (≈25 tests).
3. `tests/services/creation-helper-service.test.ts` — added `SYSTEM_OWNER_CTX` constant and threaded it through `sendMessage` (5 tests).

## tsc result

```
$ npx tsc --noEmit
(no output, exit code 0)
```

**0 errors**.

## Test result

```
$ yarn test --run
Test Files  58 passed (58)
      Tests  1242 passed | 2 skipped (1244)
```

**1242 passing, 0 failing.**

## Notes

- `lib/team-acl.ts`, `services/teams-service.ts`, `services/element-management-service.ts` were left untouched as instructed.
- Internal system callers that flow into `SendMessage` (e.g. config-notification-service for governance request outcomes) now use `buildSystemAuthContext('reason')` — auditable and consistent with the wake/hibernate pattern.
- The `/api/v1/register` mesh-bootstrap route is intentionally **not** gated — it is the credential-mint endpoint and uses `amp-service.registerAgent`, a separate function.
- Both fail-OPEN catch blocks now log via `console.error` for ops visibility while returning 503-style errors to the caller.
- Agent-impersonation is now blocked at TWO layers: the route layer (`agents-messaging-service.sendMessage` agentId match) AND the SendMessage AIO (G04.AUTH). Defense-in-depth.
