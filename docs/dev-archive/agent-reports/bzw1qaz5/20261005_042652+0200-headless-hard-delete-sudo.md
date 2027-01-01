# Headless hard agent delete requires sudo (TRDD-A50RC5G8 / TRDD-BZW1QAZ5)

## Full-mode facts (twin app/api/agents/[id]/route.ts DELETE, lib/sudo-guard.ts)
Route is "strict" (twin :167 requireSudoToken('DELETE','/api/agents/[id]')); hard parsed :176-177 (true|1|yes, case-insensitive, first value).
- (a) owner hard: sudo-guard.ts owner path demands a one-shot X-Sudo-Token (403 sudo_required without), then DeleteAgent (twin :183).
- (b) owner soft: the same - full mode makes no soft/hard distinction at the route; any owner delete needs a token. Headless soft stays token-free by instruction (unchanged).
- (c) agent MANAGER soft: guard agent branch requireAidTitle (delete-agent, no sudo), DeleteAgent ok (soft).
- (d) agent hard: passes title gate, then element-management-service.ts:9300 refuses ("reserved to the user", twin maps to 403 :199).

## Headless before
Handler (headless-router.ts ~2081): hard only when query.hard === 'true'; no sudo; owner hard went straight to DeleteAgent. Agent hard refused by DeleteAgent (403). Soft: DeleteAgent soft.

## Change
services/headless-router.ts: 16 added lines at the top of the DELETE /api/agents/:id entry; any `hard` query value in true|1|yes (twin's reading, all values) -> delegateNextRoute to the twin with params {id}. Soft untouched. Only additions in the diff. Why-comment cites ruling and TRDD-A50RC5G8. Delegation was possible (twin answers JSON on every branch).

## Tests
New tests/unit/headless-hard-delete-requires-sudo.test.ts, 6 tests, all green. Deviation: test 3 (MANAGER hard) cannot assert "DeleteAgent not called" - in full mode the refusal is INSIDE DeleteAgent, so that test passes the call through to the real DeleteAgent and asserts 403 + "reserved to the user" and hard:true/isSystemOwner:false in the call. Extra test: hard=YES spelling.
Neuter (orig lines joined back): 2 red - owner hard without token, hard=YES; the other 4 green (test 3 green too: DeleteAgent refuses agents either way). Restored; shasum 9cb594b4... identical to post-change; pre-change was dad0eced....
tsc --noEmit: 0 lines.

## Related files
Run: headless-router-auth-mirror, queue-cancel-authorization, headless-delegated-strict-routes, portfolio-no-sudo, headless-core-plugin-uninstall-guard, headless-strict-route-authz-coverage, queue-enqueue-authorization, email-address-authorization, agent-route-authorization-coverage, wake-hibernate-authcontext-required, headless-weaker-handlers-authorization, dangerous-primitive-authorization: 245/247 pass.
RED (not edited, passes on the original router): tests/unit/headless-strict-route-authz-coverage.test.ts
 - "pins the exact set of strict routes served headless with NEITHER an authz call NOR delegation" (:315): expected list still contains 'DELETE_/api/agents/[id]'; it is now detected as delegated.
 - "reports the DELEGATED routes ..." (:355): expected list lacks 'DELETE_/api/agents/[id] -> app/api/agents/[id]/route [requireSudoToken]'.
Both are the pinned inventory; they need the entry moved from "unguarded" to "delegated" (someone owning that file).

## Addendum (orchestrator review findings)
1. Where the hard flag lives: QUERY STRING in both - headless handler read `query.hard` (headless-router.ts ~2081 original), twin reads `request.nextUrl.searchParams.get('hard')` (route.ts:176). Neither reads a body, and delegation is called without withBody, so no body is consumed or lost: no body-drain trap; delegation stands. New tests (13 total, all green): owner hard=true|1|yes|TRUE without token -> 403 sudo_required, DeleteAgent never called, in particular never with hard=false; MANAGER hard=true|1|yes -> 403 "reserved to the user", no DeleteAgent call with hard=false.
2. BEFORE the change, MANAGER asking hard: hard=true reached DeleteAgent as hard:true and the service refused (403); but hard=1 or hard=yes (twin counts them hard) reached DeleteAgent as hard:false, i.e. SILENTLY DOWNGRADED TO SOFT and succeeded. Proven: with the router change neutered, the MANAGER hard=1 and hard=yes tests go red (8 red total). Now all refused.
3. Soft-unchanged tests do not pass deleteFolder.
4. security-registry.json classifies the whole DELETE /api/agents/[id] route strict, so in full mode the owner's SOFT delete also needs sudo. This change deliberately leaves headless owner soft delete sudo-free (soft-kill is the recoverable form): a choice awaiting the user, not a neutral default.
5. The new test's harness was copied from the UNCOMMITTED working-tree version of tests/unit/headless-delegated-strict-routes.test.ts; a red in cemetery tests is not mine. Router restored after neuter, shasum 9cb594b4... as before.
