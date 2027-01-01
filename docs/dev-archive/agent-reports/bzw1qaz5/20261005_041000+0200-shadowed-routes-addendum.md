# Addendum - orchestrator findings 1-4 (still BLOCKED on edits; analysis only)

Item 1, security-registry.json (only role-plugins entries match; no creation-helper entries at all):
- line 68 `"DELETE_/api/agents/role-plugins": "strict"` -> DELETE role-plugins MUST NOT be moved. Stays shadowed. OPEN. (Twin gates with requireSudoToken; headless has no sudo layer.)
- GET role-plugins, GET/POST/DELETE creation-helper/session, POST creation-helper/chat: not strict in the registry. Twins use only authentication (authenticateFromRequest / enforceAuth), so they may move once headless authenticates the caller. The earlier plan to move DELETE role-plugins is withdrawn; 5 of 6 are movable.

Today's behaviour of the generic handler when id = `creation-helper` / `role-plugins` (what moving would change):
- GET creation-helper/session -> GET :id/session -> getAgentSessionStatus('creation-helper'): 404 'Agent not found' (unless an agent is literally named that id).
- POST creation-helper/session -> POST :id/session: authenticateAgent (401 if none), then linkAgentSession('creation-helper', body, ctx): gate 0 authorization then not-found/link path; never creates the helper.
- DELETE creation-helper/session -> DELETE :id/session: authenticateAgent, then unlinkOrDeleteAgentSession('creation-helper', ...): authorization + 404 for an unknown id; never kills the helper.
- POST creation-helper/chat -> POST :id/chat: handler with R42 auth, then sendChatMessage('creation-helper', ...): 400 if message empty, else 404 'Agent not found'.
- GET role-plugins -> GET :id -> getAgentById('role-plugins'): 404 'Agent not found', unauthenticated (no auth call).
- DELETE role-plugins -> DELETE :id (authenticateAgent, then DeleteAgent('role-plugins', ...)): left as is.
(Read from agents-core-service.ts / agents-chat-service.ts signatures; not executed.)

Items 2-4: not performed - no edits were made, so no matcher re-run, no router-dispatch test, no tsc/Task B result. When a writer is available: test must go through the real router dispatch (matchRoute selection in services/headless-router.ts), Task B only adds isUserAuthorityModelEnabled to the existing static './governance' import, and on red tests outside the write set revert Task B and list the names.
