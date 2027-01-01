# Headless DELETE /api/agents/:id/metadata (TRDD-BZW1QAZ5)

## Step 1 - verified weaker
Headless (before): no authentication, no authorization: `updateAgentById(params.id, { metadata: {} })`.
Twin (app/api/agents/[id]/metadata/route.ts DELETE): uuid check 400; `authenticateFromRequest` error -> `auth.status || 401`; `ChangeMetadata(id, {}, buildAuthContext(auth), { mode: 'clear' })`; map 404 (/not found/), 403 (/forbidden|authoris|authoriz/), else 400; success `{ success: true }`.
ChangeMetadata gate 0 = gate0Auth('modify-agent'): system owner short-circuits allowed, else authorize(ctx fields, 'modify-agent', id). No sudo token in the twin.

## Coordinator addendum answers
1. Twin DELETE removes ALL metadata: clear mode nulls every existing key (element-management-service.ts ChangeMetadata, mode === 'clear').
2. System-owned keys under agent.metadata: `amp.fingerprint` (lib/agent-auth.ts:559, ledger-startup.ts:149, foreign-approval-service.ts:294, amp-service.ts:627, element-management-service.ts:10192, agents-transfer-service.ts:699), `amp.address/tenant/registeredAt/registeredVia/delivery` (agent-registry.ts, amp-service.ts), `sessionSecretHash` (agent-auth.ts:470, session-secret.ts).
3. ChangeMetadata does NOT protect system keys in clear mode. The headless handler today ALSO wipes everything (updateAgent with {} = replace-all, MF-001, agent-registry.ts:781). So the two modes agree on the effect.
Per the instruction I kept the deletion unchanged (updateAgentById(id, {metadata: {}})) and added only authentication + the twin's modify-agent decision in front (system owner short-circuit, else authorize() with the same context fields as gate0Auth, twin status map). It does not call ChangeMetadata, so no ledger op `change_metadata` is emitted in headless (difference, open finding).
Refusal wording / status: self -> "No agent can modify itself via the AI Maestro API" (400, no forbidden/authoris word); MEMBER on another agent -> "... cannot modify-agent ..." (400); non-owner user model ON -> "... not authorized to modify-agent via the AI Maestro API" (403). Mapping not changed; tests assert the actual statuses with comments.

## Callers
grep of scripts, components, app, hooks: only the twin route and the router. No caller sends or lacks credentials (none exist).

## Authorization changes
- unauthenticated -> 401 (was: wiped)
- agent clearing itself, MEMBER on another agent -> 400 (was: wiped); non-owner user (model ON) -> 403
- owner, MANAGER, owning COS: still allowed.
## Payload/behaviour changes
- none for allowed callers (response `{success:true}`, same deletion). Not mirrored: uuid check 400 (non-UUID id gets the service 404 as before), ledger op, ChangeMetadata G04 agent-not-found 404 ordering (updateAgentById answers).

## Open findings
1. Both modes wipe system-owned keys (amp.fingerprint, sessionSecretHash) on DELETE; consider a protected-key set in ChangeMetadata clear mode.
2. Headless DELETE skips ChangeMetadata, so no ledger op, and authorization is a re-statement of gate0Auth (could drift); a shared exported helper would remove the copy.
3. The authorization rule means an agent can never clear its own metadata (twin same).

## Tests
Added 6 DELETE cases to tests/unit/headless-agent-mutations-authorization.test.ts (20 total, pass). Ledger: removed the DELETE metadata UNGUARDED_LEDGER entry (1 line).
Neuter (original handler restored, cmp-proven, then restored and cmp-proven): 4 red - bad credentials 401, MEMBER another agent, agent itself, non-owner user 403. (Owner/MANAGER cases pass under the original handler by nature.)
Check: 54 files / 810 tests pass; tsc 0 lines.
