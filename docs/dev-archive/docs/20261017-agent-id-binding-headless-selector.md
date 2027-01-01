# TRDD-91TLL7DW headless selector widening (test file only)

File: tests/unit/agent-id-binding-ledger.test.ts. Final: 6/6 pass, tsc 0 lines, eslint --quiet 0 lines, git diff --stat = only that file.

Selector HEADLESS_READS_AGENT_PARAM = READS_AGENT_PARAM + any `<ident>.agentId` (excluding `...uth.agentId`, the verified caller), body/query `.agent`, `.get('agent'|'agentId')`, `['agentId']`, destructuring from body/readJsonBody. Counts (my scan, comments not stripped): path-addressed 60 -> selected 72. Size assert raised 40 -> 65.

Selected beyond path-addressed (12), each with the reading line (router line numbers):
- UNBOUND GET email-index (1247 query.agentId), GET governance/reachable (2700), GET governance/transfers (2724), GET v1/governance/requests (2916), GET agents/role-plugins/status (4047 searchParams.get) -> ledgered as twins (v1/requests keeps NEEDS-OWNER).
- bound POST groups/:id/subscribe (3705 body?.agentId, buildAuthContext), POST unsubscribe (3711, same).
- bound POST agents (1362 createResult.agentId, buildAuthContext at 1355 - a false-positive selection, harmless).
- bound GET/PATCH/DELETE messages (2558/2589/2602 `auth.agentId || query.agent`; verified identity overrides query, PATCH/DELETE... GET/PATCH carry authContext; bound via a buildAuthContext/auth token) - no mutating unbound entry found.
- bound POST teams/:id/chief-of-staff (3407 destructure `{ agentId } = body`, authorize('manage-team')).
No mutating unbound entry selected; nothing needed stopping.

Twin check (headless vs Next): 
- email-index: queryEmailIndex({addressQuery, agentIdQuery, federated, isFederatedSubQuery}) both. Same.
- governance/reachable: getReachableAgents(agentId||null) both. Same.
- governance/transfers GET: headless listTransferRequests({teamId,agentId,status}); Next filters inline (no service call) with the same three filters AND UUID/status validation the headless one lacks. Same filter semantics, not same function; validation gap only (no binding impact).
- v1/governance/requests GET: listCrossHostRequests({status,type,hostId,agentId}) both; Next also validates agentId UUID / hostId format, headless does not (validation only).
- role-plugins/status: both filter loadAgents() by ?agentId=, same logic (headless inlined copy).
Verdicts copied accordingly.

Neuters (all restored via fastedit undo):
(a) drop email-index headless ledger line -> RED "no headless handler addressed by an agent is unbound unless it is in the reviewed ledger"
(b) drop metrics twin line -> same test RED
(c) add stale ledger line -> same test RED
(d) selector made never-matching (`.join('|') && 'a^'`) -> RED: headless "the scan sees both outcomes - a green run is not an empty run" AND the ledger test.

Header: added WHAT-PINS note for body/query selection and the blind-spot note (delegateNextRoute/forwardAuthHeaders count as bound, not inspected).
Note: selector comment inside unstripped router text not an issue (test strips comments).
