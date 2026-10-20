---
trdd-id: 1XK1DGKH
title: A signed-in non-owner user is granted agent-session access because the service's Gate 0 drops the userId authorize() needs
column: planned
status: tasked
created: 2026-10-20T06:33:13+0200
updated: 2026-10-20T06:33:13+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-20T06:33:13+0200
---

# A signed-in non-owner user is granted agent-session access because the service's Gate 0 drops the userId authorize() needs

A signed-in non-owner user can unlink an agent's session in FULL mode, because the service's Gate 0 drops the identity authorize() needs to refuse them.

MEASURED 2026-10-20 with a throwaway vitest probe driving the real route module under the
model-ON authority semantics (the probe lived outside the committed suite, so the
MEASUREMENTS below are the durable record):

  caller            full mode                          headless
  non-owner user    200 (session unlinked)             200 (session unlinked)

Both modes ALLOW. The headless central gate refused this caller BEFORE the TRDD-FUAK2C18 deferral; the deferral made headless MATCH full mode, which is what that card wanted. But full mode's permissiveness is the real defect and it is PRE-EXISTING — it is not introduced by, nor specific to, the headless deferral.

ROOT CAUSE, IN CODE. The service's Gate 0 (services/agents-core-service.ts:1891-1897) builds the identity it hands authorize() from only three fields:

  const authResult = { agentId, governanceTitle, teamId }

authorize() needs a FOURTH field to refuse an ordinary signed-in user: the model-ON branch (lib/authorization.ts:378) tests `auth.userId && auth.userTitle !== 'maestro' && auth.userTitle !== 'maestro-delegate'` and refuses. userId and userTitle are DROPPED, so that branch never fires from this call site. Control then falls to the next branch (lib/authorization.ts:386): `if (!auth.agentId) return { allowed: true }`. A signed-in user has no agentId, so the call is ALLOWED.

The comment at lib/authorization.ts:365-380 says this exact hazard ("a userId-bearing principal whose title is NOT maestro/maestro-delegate is the active-non-owner user and MUST be denied here"). The service's Gate 0 is a call site that cannot express it.

WHY IT IS DORMANT TODAY. `userAuthorityModelEnabled` is off in this installation, so a signed-in web session resolves to `{}` (no userId) and takes the legacy system-owner path — byte-equivalent to pre-model behaviour. The hole opens when the flag is switched on.

SCOPE — WIDER THAN ONE ROUTE. Gate 0 in that service is the authorization for every operation it performs, so every authorize() call site in the service that rebuilds the identity by hand is affected, not only delete-session. The fix must be at the ROOT: carry userId and userTitle into the authResult, so the model-ON branch can fire. A per-route patch would leave the other call sites exposed.

DORMANT-BUT-LIVE IS NOT THE SAME AS SAFE. The flag is one config flip away, and the model's whole purpose is to restrict non-maestro users.

## Approval log

- 2026-10-20T06:33:13+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent. The objective floor for `services/` is tier none (lib/trdd-watchdog.ts:225), so no approval is required.

## Problem

The service's Gate 0 drops `userId`/`userTitle` from the identity it passes to `authorize()`, so under the model-ON authority semantics a signed-in non-owner user is granted access to agent-session operations. Full mode and headless mode agree on that grant, so no parity test catches it.

## Root cause

services/agents-core-service.ts:1891-1897 — the `authResult` literal carries only `{agentId, governanceTitle, teamId}`. `lib/authorization.ts:378` refuses a non-maestro user only when `auth.userId` is present, and `lib/authorization.ts:386` grants any caller without an `agentId`. A dropped `userId` therefore converts a refusal into an allow.

## Proposed fix

In `services/agents-core-service.ts`, the Gate 0 `authResult` literal must carry `userId` and `userTitle` from `authContext` (both are fields of AuthContext — lib/agent-auth.ts:434-435), so `authorize()`'s model-ON branch can fire. Audit every other `authorize()` call site in the repo that builds an identity by hand the same way, and fix them the same way. Do NOT patch one route: the hazard is the dropped field, and a per-route fix leaves the other call sites exposed.

TYPE COMPATIBILITY — VERIFIED, so the fix is a TWO-LINE change and needs no type widening. The literal's declared type is `import('@/lib/agent-auth').AgentAuthResult`, and that interface ALREADY declares both fields as optional: `userId?: string` (lib/agent-auth.ts:45) and `userTitle?: UserTitle` (lib/agent-auth.ts:47). `buildAuthContext` populates both (lib/agent-auth.ts:434-435), so `authContext.userId` and `authContext.userTitle` are simply assignable. This was the one premise the fix depended on and it was previously unverified; it is now checked against the declaration.

BEHAVIOUR TO ENUMERATE BEFORE THE FIX LANDS. Populating `userId` changes what `authorize()` sees for EVERY call in that service, not only the model-ON user case: the branch refuses when `auth.userId` is set and `auth.userTitle` is neither 'maestro' nor 'maestro-delegate'. A model-ON MAESTRO caller stays allowed (it is exempted by title), and an agent caller is unaffected (it has no userId). The caller classes that flip are the ones carrying a `userId` with a title outside {maestro, maestro-delegate} — enumerate them from the model's own title vocabulary before the change lands, because the risk cannot be sized from the two names the branch names.

## Verification

A test that drives the route with the model ON and a signed-in non-owner user, asserting a 403 in BOTH modes, before and after the fix. A neuter that removes `userId` from the `authResult` literal must redden it — without that, the test cannot distinguish a fixed gate from one that never consulted the identity. The parity suite must stay green (both modes agree on the refusal), and the full suite's pre-existing failure set must be unchanged.

## Estimated risk

MEDIUM. `authorize()`'s user branch has never fired from this call site, so fixing it can turn a currently-allowed operation into a refusal for signed-in non-owner users under model-ON. That is the intent of the model, but it is a behaviour change on a path the dashboard's own users may use once the flag is on. The blast radius is every authorize() call site in the service, not one route. Low dependency risk: `AuthContext` already carries both fields.
