# Metadata clear keeps system keys + role-plugins shadow (TRDD-BZW1QAZ5)

## TASK 1 - DONE
Proof before fix (tests/unit/metadata-clear-keeps-system-keys.test.ts, registry = stateful fake with MF-001 semantics, ledger doubled via vi.mock('@/lib/ledger-emit')): seeded {note, sessionSecretHash, amp.fingerprint}; full mode ChangeMetadata(clear) left {}; API-only DELETE through the real router left {} (handler called updateAgentById(id,{metadata:{}})). Clear on only-system-keys also left {}. Setup copied from tests/services/element-management-service.ChangeMetadata.test.ts (SYS_AUTH) and tests/unit/headless-agent-mutations-authorization.test.ts (drive/run). Caveat: the 3-4 pre-fix runs executed before the ledger double was added, so real emitAgentOp may have appended entries to the developer ledger then; later runs are doubled.
Hunks:
- services/element-management-service.ts: const SYSTEM_OWNED_METADATA_KEYS = ['sessionSecretHash','amp'] as const (why-comment names both writers) before ChangeMetadata docblock; clear mode skips those keys; plus skipWrite (clear with nothing to null and non-empty metadata writes nothing, because an empty payload is MF-001 replace-all and would wipe the spared keys when they are the only keys). Merge/explicit updates unchanged.
- services/headless-router.ts DELETE metadata handler: auth + modify-agent lines untouched; comment updated; updateAgentById replaced by ChangeMetadata(id, {}, ctx, {mode:'clear'}) with the PATCH sibling's success:false -> 404/403/400 mapping and the same 200 {success:true}.
Parity (full-mode route DELETE called with NextRequest vs API-only DELETE via router), same status in both: system owner 200; agent clearing its own 400; MANAGER clearing another 200; ordinary agent clearing another 400; nonexistent id 404 both. ChangeMetadata gate 0 uses the same authorize() fields as the handler, so it agrees (never refuses what the handler admitted; no double-refusal difference). No caller admitted that was refused before (handler gates unchanged; ChangeMetadata can only add refusals). One residual difference: a soft-deleted agent is now 404 (ChangeMetadata getAgent excludes deleted) where updateAgentById gave 410; same as the full-mode route.
Merge { sessionSecretHash: null } still nulls it in both modes (PATCH via real router and via route) and ChangeMetadata directly.
Tests: new file 13 tests; tests/unit/headless-agent-mutations-authorization.test.ts DELETE block now asserts changeMetadata called with (TARGET,{},ctx,{mode:'clear'}) / not called on refusals, plus a success:false status-map test (22 tests).
Neuters: (1) remove protected-key skip -> red: "clear removes the user key and keeps ...", "clear on ... ONLY keys are system-owned", "DELETE removes the user key and keeps ...", parity "system owner" and "a MANAGER clearing another agent" (5). (2) API-only DELETE back to updateAgentById -> red: "DELETE removes the user key and keeps ..." (1; parity cases compare only the full-mode state, so they stay green - a possible strengthening).

## TASK 2 - DONE
No generic POST /api/agents/:id exists, so POST role-plugins is not shadowed and was not moved.
Proof before fix: owner GET /api/agents/role-plugins reached the generic getAgentById (listRolePlugins 0 calls; seen again in neuter 3); owner DELETE ?name= never reached deleteRolePlugin (0 calls); generic DeleteAgent is inferred from the code, not observed.
Fix: GET and DELETE role-plugins entries moved byte-identical (diffed) above the "Agent CRUD" generic block with a why-comment. Tests added to tests/unit/headless-weaker-handlers-authorization.test.ts (GET and DELETE order-pin, 124 tests). Neuter 3 (GET entry moved back) -> red "GET: the system owner reaches listRolePlugins once and getAgentById is not called".

## Final router diff hunks (git diff -U0)
-1986,3 +1986,3 comment (TASK 1); -2000,5 +2000,8 and -2005 +2009 handler body (TASK 1); +2172,47 moved entries with comment (TASK 2); -3814,6 and -3828,37 removed originals (TASK 2). Nothing else.

## Checks
New file 13/13; weaker-handlers 124/124; mutations 22/22; all ChangeMetadata files 7 files 84 tests pass; headless subset 56 files 874 tests pass (stderr noise from other files' mocks is pre-existing); tsc --noEmit 0 lines. No inventory test failed. No timeouts.
