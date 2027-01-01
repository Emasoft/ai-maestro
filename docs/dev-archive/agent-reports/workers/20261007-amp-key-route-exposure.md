# AMP-key route exposure (TRDD-SHGIKNLN) — read-only investigation

Generated 2026-10-07. Repo ~/ai-maestro, branch governance-rules. Nothing was run; every claim is from reading source. INFERRED / UNDETERMINED items are marked.

## 0. Result in one paragraph

216 mutating handlers (POST/PUT/PATCH/DELETE) in 182 of 259 `app/api/**/route.ts` files (the other 77 export no mutating verb). Classification: (a) owner/sudo 69, (b) title/authorize/registry-role 71, (b-team) membership-only 10, (c) any authenticated agent 26, (c-self) any authenticated agent but own scope 23, (d) no route-level credential check 17. Total 216. The code has NO notion of credential kind after authentication: `authenticateAgent` returns `{ agentId }` for an AMP key and nothing else (agent-auth.ts:261), and the central gate `authorize()` fills the missing title from the registry (authorization.ts:390). So an AMP key is not "routing only" anywhere in the code: it carries exactly the authority of the agent it belongs to wherever a gate uses `authorize()` / `isManager()` / `isChiefOfStaff()`, and it is admitted unconditionally by every (c)/(c-self)/(d) route below. Two gates read `ctx.governanceTitle` directly and therefore treat an AMP key as untitled (more restrictive): portfolio mint (portfolio-issue-guard.ts:70) and TRDD authorship rank (app/api/trdd/create/route.ts:39).

Headline governance/config-mutating exposures for an AMP-key-only caller (class c/d; detail in section 3):

1. `POST /api/hosts/register-peer` and `POST /api/hosts/exchange-peers` — class (d): no auth call in the route or the service; add hosts to the registry and can adopt the organization name (hosts-service.ts:675-843). Only middleware.ts credential-SHAPE check stands in front.
2. `POST /api/sessions/restore`, `DELETE /api/sessions/restore` — class (c): re-spawn all persisted tmux sessions / delete persisted sessions, no authorize (sessions-service.ts:1578, 1634).
3. `POST /api/help/agent` — class (c): spawns the `_aim-assistant` agent with no authorization; and in headless mode `DELETE /api/help/agent` deletes that agent with a hard-coded system-owner context for ANY valid credential (headless-router.ts:3822-3836, owner context at 3833).
4. `POST /api/v1/governance/requests` — class (c): any agent can submit a cross-host governance request (add-to-team, assign-cos, transfer-agent, configure-agent); approval by MANAGER/COS is still required to execute (cross-host-governance-service.ts:107-160, 340-347).
5. `meetings` create/update/delete, `domains` create, `groups` create, `webhooks` create, `hosts/sync`, `agents/creation-helper/kill`, `agents/role-plugins` POST, `settings/mcp-discover` (configPath branch) — class (c), config/collab state, not message routing.
6. Every class (b) route that is gated by `authorize()` / `isManager()` is also OPEN to an AMP key whose agent holds that title (no kind check): a MANAGER or COS AMP key can create agents/teams, delete agents (soft), approve TRDDs, etc.

## 1. Credential types and what the auth object holds (lib/agent-auth.ts)

`authenticateAgent(authHeader, agentIdHeader, cookieHeader)` (agent-auth.ts:66) accepts, in order:

| Case | Credential | Lines | Returned object |
|---|---|---|---|
| 1 | session cookie `aim_session` (no Authorization, no X-Agent-Id) | 80-94 | `{}` (model OFF: legacy system owner) or `{ userId, userTitle }` (model ON) |
| 3a | `Bearer aim_tk_*` AID governance token | 131-196 | user token: `{ userId, userTitle }` (140-166); agent token: `{ agentId, governanceTitle, teamId }` from the token (192-195) |
| 3b | `Bearer mst_*` server session secret (tmux env var) | 201-232 | `{ agentId, governanceTitle, teamId }` with title/team read fresh from registry via resolveGovernanceContext (226-231) |
| 3c | anything else, parsed as AMP API key `amp_live_sk_*` / `amp_test_sk_*` (and a raw key without Bearer, amp-auth.ts:272-283) | 234-261 | `return { agentId: result.agentId }` (261) — no governanceTitle, no teamId, no field naming the credential kind |
| async | `Bearer eyJ…` IBCT JWT (authenticateFromRequestAsync only) | 297-339 | `{ agentId, governanceTitle, teamId, ibctScope, ibctMaxDepth }` (title/team from registry, 326-332) |

Quoted AMP-key branch:
```
234:    // Case 3c: Legacy AMP API key (amp_live_sk_* or amp_test_sk_*)
235:    const result = authenticateRequest(authHeader)
261:    return { agentId: result.agentId }
```
`AgentAuthResult` (agent-auth.ts:38-62) has no credential-kind field. `buildAuthContext` (agent-auth.ts:401-440) copies agentId/governanceTitle/teamId and sets `isSystemOwner = !authResult.agentId` (legacy, line 427) so any agentId-bearing result, AMP key included, is `isSystemOwner:false`; an errored result is forced false (417-418). The AMP validator returns `{ authenticated, agentId, tenantId, address }` (amp-auth.ts:546-551). A repo-wide grep for `amp_live_sk`/`credentialKind`/`isAmpKey` outside lib/amp-auth*, lib/amp-keys and lib/types/amp.ts finds nothing: no route or service can tell an AMP key from an AID token after authentication. middleware.ts:hasCredential (regex on `aim_tk_|amp_live_sk_|mst_|eyJ`) is shape-only (middleware.ts "hasCredential"), and the headless router adds a real validity check for every non-whitelisted /api path before dispatch (headless-router.ts:5078-5090) but still no kind check.

## 2. What an agent with NO governance title may do

`authorize(auth, action, targetAgentId?, trdd?)` (authorization.ts:342):
- errored auth -> deny (358); non-owner user principal -> deny; `!auth.agentId` -> allow (system owner) (385-387).
- title = `auth.governanceTitle || lookupGovernanceTitle(auth.agentId)` (390). For an AMP key governanceTitle is undefined, so the title is the registry title: `isManager` -> manager, `isChiefOfStaffAnywhere` -> chief-of-staff, else `agent.governanceTitle || 'autonomous'` (lookupGovernanceTitle, authorization.ts:993-1011). An untitled agent is therefore `autonomous`.
- Branches by action: change-title, delete-agent, manage-team, create-agent, register-agent, export-agent are MANAGER/COS-only or owner-only (authorization.ts:397-605; delete-agent self-ban at 453-455); `manage-trdd` (607-760) lets an untitled agent act as the card ASSIGNEE (edit, 627-631), as OWNER/author (archive, 750-754), approve/refuse only a tier-`none` card it did not author (654-693, requiredRung 0 = callerRung 0).
- R42 (authorization.ts:766-790, test at 781): `send-command` / `restart-session` on another agent denied for every title; on SELF allowed (`targetAgentId !== auth.agentId` test).
- Universal self rule (880-893): `if (targetAgentId && targetAgentId === auth.agentId) { if (SELF_DRIVE_ACTIONS.has(action)) return allowed; return denied "No agent can modify itself via the AI Maestro API" }`. SELF_DRIVE_ACTIONS = send-command, hibernate-agent, unblock-prompt (177-181). So an untitled agent may drive/hibernate/answer-prompt on ITSELF only.
- Matrix tail `decideFromPolicy` (authorization.ts:911-992, called at 907): MANAGER by policy row; COS own team only; "All other titles -> denied" (977-989). Hence an untitled agent is refused modify-agent, manage-skills, wake-agent, view-agent, delete-session, create-session, link-session, manage-group on any other agent.
- `decideAidTitle` (sudo-guard.ts:755-870): owner-only strict routes -> deny every agent (765); unmapped strict route -> deny (793); `deferToRoute` (manage-trdd) -> admit to the route (817-819); else `authorize(auth, rule.action, targetAgentId)` at 842 and portfolio hook. `requireSudoToken` sends every agent (isSystemOwner false) to `requireAidTitle` (sudo-guard.ts:90-91); it is a no-op on non-strict routes (requiresSudo false), so a route only has a title gate if it is strict AND its handler calls requireSudoToken.
- Not covered by `authorize()` at all: portfolio mint reads `ctx.governanceTitle` only (portfolio-issue-guard.ts:70), so an AMP key (no title) is refused even for a MANAGER; TRDD create reads `ctx.governanceTitle` (trdd/create/route.ts:39) so an AMP key is rank `none`.

## 3. Route table (216 mutating handlers, sorted: (d) then (c) then (c-self) governance/config first)

Columns: class; route file under app/api; verb; handler start line (read); auth helper calls found inside the handler span (mechanical extraction from the file, then read for the cited routes); gate/basis; what state it changes; kind (G governance/agent/team/config, R message-routing, N telemetry/artefact/no persistent state). `Basis` for (a)/(b) rows relied on the auth call being present in the handler span; the specific lines I opened are quoted in section 4/5.

| Class | Route | Verb | Line | Auth calls in handler | Gate / basis | Kind |
|---|---|---|---|---|---|---|
| D | governance/password/invalidate | POST | 51 | isConsolePeer | own gate: console peer + OS-delivered one-shot code (whitelisted) | G |
| D | governance/password/reset | POST | 115 | isConsolePeer | own gate: console peer + OS-delivered one-shot code (whitelisted) | G |
| D | hosts/exchange-peers | POST | 9 | none | NO route-level auth; adds host to hosts registry, may adopt organization (registerPeer service reads no credential) | G |
| D | hosts/register-peer | POST | 9 | none | NO route-level auth; adds host to hosts registry, may adopt organization (registerPeer service reads no credential) | G |
| D | v1/governance/sync | POST | 23 | none | host-signature verified in route (no agent credential) | G |
| D | v1/auth/challenge | POST | 39 | none | AMP bootstrap / proof-of-possession exchange | R |
| D | v1/auth/ibct | POST | 17 | none | AMP bootstrap / proof-of-possession exchange | R |
| D | v1/auth/token | POST | 22 | none | AMP bootstrap / proof-of-possession exchange | R |
| D | v1/federation/deliver | POST | 20 | none | AMP message routing; own auth in service (AMP key / provider header) | R |
| D | v1/register | POST | 39 | none | AMP bootstrap / proof-of-possession exchange | R |
| D | v1/route | POST | 14 | none | AMP message routing; own auth in service (AMP key / provider header) | R |
| D | auth/login | POST | 25 | none | credential-exchange / bootstrap endpoints by design (whitelisted in middleware.ts) | N |
| D | auth/logout | POST | 14 | validateSession | credential-exchange / bootstrap endpoints by design (whitelisted in middleware.ts) | N |
| D | auth/setup-init | POST | 67 | none | credential-exchange / bootstrap endpoints by design (whitelisted in middleware.ts) | N |
| D | auth/setup-verify | POST | 43 | none | credential-exchange / bootstrap endpoints by design (whitelisted in middleware.ts) | N |
| D | auth/webauthn/authenticate | POST | 70 | none | credential-exchange / bootstrap endpoints by design (whitelisted in middleware.ts) | N |
| D | statusline/ingest | POST | 59 | isConsolePeer | own gate: console peer only (whitelisted) | N |
| C | agents/creation-helper/kill | POST | 21 | enforceAuth | kills the _aim-creation-helper tmux session + deleteCreationHelper() cleanup | G |
| C | agents/role-plugins | POST | 75 | enforceAuth | generates a role-plugin directory from TOML (writes files); enforceAuth only | G |
| C | domains | POST | 30 | authenticateFromRequest | creates an email domain record | G |
| C | help/agent | POST | 24 | authenticateFromRequest | creates/spawns _aim-assistant agent; authenticateFromRequest only | G |
| C | hosts/sync | POST | 13 | authenticateFromRequest | triggers mesh sync with peers (hosts registry) | G |
| C | meetings/[id] | DELETE | 66 | authenticateFromRequest | create/update/delete meeting records (agentIds, teamId) | G |
| C | meetings/[id] | PATCH | 35 | authenticateFromRequest | create/update/delete meeting records (agentIds, teamId) | G |
| C | meetings | POST | 30 | authenticateFromRequest | create/update/delete meeting records (agentIds, teamId) | G |
| C | sessions/restore | DELETE | 86 | enforceAuth | POST: re-spawns persisted tmux sessions (all or one); DELETE: deletes a persisted session | G |
| C | sessions/restore | POST | 48 | enforceAuth | POST: re-spawns persisted tmux sessions (all or one); DELETE: deletes a persisted session | G |
| C | settings/mcp-discover | POST | 62 | enforceAuth, enforceSystemOwner | configPath branch open to any authenticated agent; serverConfig branch enforceSystemOwner | G |
| C | v1/governance/requests | POST | 39 | authenticateFromRequest | submit cross-host governance request (add-to-team, assign-cos, transfer-agent, configure-agent): creates pending record + sends to peer; needs MANAGER/COS approval to execute | G |
| C | webhooks | POST | 32 | authenticateFromRequest | create webhook (createdBy = caller) | G |
| C | groups | POST | 33 | enforceAuth, authenticateFromRequest | creates a group | R |
| C | messages/forward | POST | 6 | authenticateFromRequest | forwards a message, sender forced to caller | R |
| C | messages | POST | 65 | authenticateFromRequest | sendMessage; from forced to caller, R6 comm-graph check in service | R |
| C | v1/mesh/chat | POST | 73 | authenticateFromRequest | mesh chat message send, senderName pinned to agent name | R |
| C | vpn-chat/block | DELETE | 68 | enforceAuth | edit host-wide mesh-chat blocklist | R |
| C | vpn-chat/block | POST | 36 | enforceAuth | edit host-wide mesh-chat blocklist | R |
| C | agents/health | POST | 11 | enforceAuth | outbound HTTP probe of caller-supplied URL (private ranges refused); no persistent state | N |
| C | conversations/parse | POST | 23 | requireAuth, enforceAuth | parses a transcript (POST used for read); ownership decided in service | N |
| C | export/jobs/[jobId] | DELETE | 47 | enforceAuth | cancels/deletes any export job | N |
| C | janitor/status-archive/generate | POST | 33 | authenticateFromRequest | writes a janitor status archive file | N |
| C | plugin-builder/build | POST | 131 | enforceAuth | builds plugin artefact / clones+scans a repo | N |
| C | plugin-builder/scan-repo | POST | 13 | enforceAuth | builds plugin artefact / clones+scans a repo | N |
| C | teams/[id]/repos | POST | 52 | authenticateFromRequest | validate-only stub returns 501, no state change | N |
| CS | agents/register | POST | 17 | requireAuth | links own session name + workingDirectory to own record (registerAgent session-only path) | G |
| CS | sessions/me/restart | POST | 48 | authenticateFromRequest | restarts caller own tmux session | G |
| CS | trdd/create | POST | 26 | requireAuth | creates a TRDD card in caller own corpus; rank forced to none for AMP key (reads ctx.governanceTitle) | G |
| CS | v1/agents/me | PATCH | 41 | none | updateAgentSelf: writes own label unguarded; metadata merge goes through ChangeMetadata Gate 0 which refuses self | G |
| CS | webhooks/[id] | DELETE | 32 | authenticateFromRequest | DELETE only a webhook the caller created | G |
| CS | agents/[id]/messages/[messageId] | DELETE | 128 | requireAuth | own mailbox send/ack/delete/forward (denyForeignMailbox) | R |
| CS | agents/[id]/messages/[messageId] | PATCH | 88 | requireAuth | own mailbox send/ack/delete/forward (denyForeignMailbox) | R |
| CS | agents/[id]/messages/[messageId] | POST | 164 | requireAuth | own mailbox send/ack/delete/forward (denyForeignMailbox) | R |
| CS | agents/[id]/messages | POST | 53 | requireAuth | own mailbox send/ack/delete/forward (denyForeignMailbox) | R |
| CS | groups/[id]/subscribe | POST | 14 | enforceAuth, authenticateFromRequest | subscribe/unsubscribe self (or MANAGER for others) | R |
| CS | groups/[id]/unsubscribe | POST | 14 | enforceAuth, authenticateFromRequest | subscribe/unsubscribe self (or MANAGER for others) | R |
| CS | messages | DELETE | 138 | authenticateFromRequest | own mailbox only (denyForeignMailbox in messages-service) | R |
| CS | messages | PATCH | 103 | authenticateFromRequest | own mailbox only (denyForeignMailbox in messages-service) | R |
| CS | v1/auth/revoke-key | DELETE | 13 | none | AMP key self-management | R |
| CS | v1/auth/rotate-key | POST | 13 | none | AMP key self-management | R |
| CS | v1/auth/rotate-keys | POST | 12 | none | AMP key self-management | R |
| CS | v1/messages/[id]/read | POST | 12 | none | AMP read receipt / pending-ack of own mailbox | R |
| CS | v1/messages/pending | DELETE | 58 | none | AMP read receipt / pending-ack of own mailbox | R |
| CS | v1/messages/pending | POST | 71 | none | AMP read receipt / pending-ack of own mailbox | R |
| CS | agents/[id]/element-inventory | POST | 155 | enforceAuth, requireAuth | appends to own element-inventory ledger (denyBadIdOrForeignLedger) | N |
| CS | agents/[id]/metrics | PATCH | 63 | enforceAuth, requireAuth | updates own metrics counters | N |
| CS | sessions/activity/update | POST | 12 | enforceAuth, requireAuth | own session activity broadcast; idle_prompt drains own command queue (TRDD-91TLL7DW) | N |
| CS | sessions/me/user-input | POST | 42 | authenticateFromRequest | records own last-user-input timestamp | N |
| BT | teams/[id]/documents/[docId] | DELETE | 76 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/[id]/documents/[docId] | PUT | 38 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/[id]/documents | POST | 38 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/[id]/tasks/[taskId] | DELETE | 199 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/[id]/tasks/[taskId] | PUT | 90 | authenticateFromRequest, checkTeamAccess, authorize( | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/[id]/tasks | POST | 126 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | teams/notify | POST | 15 | authenticateFromRequest | checkTeamAccess: team member / COS / ORCH / MANAGER (any title if member) | G |
| BT | groups/[id]/notify | POST | 14 | enforceAuth, authenticateFromRequest | group subscriber / MANAGER (checkGroupMutationAuth) | R |
| BT | groups/[id] | DELETE | 82 | enforceAuth, authenticateFromRequest | group subscriber / MANAGER (checkGroupMutationAuth) | R |
| BT | groups/[id] | PUT | 38 | enforceAuth, authenticateFromRequest | group subscriber / MANAGER (checkGroupMutationAuth) | R |
| B | agents/[id]/amp-init | POST | 36 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/amp/addresses/[address] | DELETE | 96 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/amp/addresses/[address] | PATCH | 51 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/amp/addresses | POST | 38 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/chat | POST | 84 | authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/config/deploy | POST | 17 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/continuity/compact | POST | 33 | requireAuth, requireSudoToken | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/continuity/ensure-resume | POST | 19 | requireAuth | route: owner or self; wakeAgent then authorize(wake-agent) refuses self; live agent returns already-live (no change) | G |
| B | agents/[id]/email/addresses/[address] | DELETE | 102 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/email/addresses/[address] | PATCH | 51 | enforceAuth, authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/email/addresses | POST | 39 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/ensure-core | POST | 74 | requireSudoToken, authenticateFromRequest | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/hibernate | POST | 11 | authenticateFromRequest | Gate 0 authorize(hibernate-agent|wake-agent): MANAGER / own-team COS (untitled agent may only hibernate ITSELF - self-drive) | G |
| B | agents/[id]/install-skills | POST | 20 | enforceAuth, authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/local-plugins | POST | 29 | requireAuth | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/metadata | DELETE | 83 | authenticateFromRequest | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/metadata | PATCH | 40 | authenticateFromRequest | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/panel | POST | 24 | requireSudoToken, authenticateFromRequest | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/portfolio | DELETE | 351 | authenticateFromRequest | owner or the issuing agent (issuer must have passed canIssue) | G |
| B | agents/[id]/portfolio | POST | 105 | authenticateFromRequest | canIssue reads ctx.governanceTitle only: AMP key has none -> refused even for a MANAGER | G |
| B | agents/[id]/prompt/answer | POST | 19 | requireSudoToken, authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/queue/[entryId] | DELETE | 37 | authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/queue | POST | 36 | requireSudoToken, authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | agents/[id]/remove-element | POST | 28 | requireAuth | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id] | DELETE | 154 | requireSudoToken, authenticateFromRequest | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id] | PATCH | 43 | authenticateFromRequest, requireSudoToken | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/session | DELETE | 175 | enforceAuth, requireSudoToken, authenticateFromRequest | strict delete-session / DeleteAgent: MANAGER / own-team COS (soft only) | G |
| B | agents/[id]/session | PATCH | 51 | requireAuth, requireSudoToken | strict send-command: untitled agent only on itself | G |
| B | agents/[id]/session | POST | 18 | requireAuth | link-session Gate 0: MANAGER / own-team COS | G |
| B | agents/[id]/skills | DELETE | 127 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/skills | PATCH | 51 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/skills | POST | 89 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/skills/settings | PUT | 41 | authenticateFromRequest, authorize( | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/transfer | POST | 16 | requireAuth, requireSudoToken | authorize(modify-agent/manage-skills/change-title/delete-agent/link-session) or canIssue: MANAGER / own-team COS; untitled and self refused | G |
| B | agents/[id]/wake | POST | 15 | authenticateFromRequest | Gate 0 authorize(hibernate-agent|wake-agent): MANAGER / own-team COS (untitled agent may only hibernate ITSELF - self-drive) | G |
| B | agents/create-from-toml | POST | 17 | enforceAuth, authenticateFromRequest, requireAuth, authorize( | authorize(create-agent): MANAGER or COS only | G |
| B | agents/create-persona | POST | 22 | enforceAuth, authenticateFromRequest, requireAuth, authorize( | authorize(create-agent): MANAGER or COS only | G |
| B | agents/docker/create | POST | 17 | enforceAuth, authenticateFromRequest, requireAuth, authorize( | authorize(create-agent): MANAGER or COS only | G |
| B | agents/role-plugins/inject-skill | POST | 16 | enforceAuth, authorize(, authenticateFromRequest, requireAuth | authorize(manage-skills) with no target: MANAGER only | G |
| B | agents/role-plugins/install | DELETE | 98 | requireSudoToken, requireAuth | authorize(manage-skills) with no target: MANAGER only | G |
| B | agents/role-plugins/install | POST | 18 | requireSudoToken, requireAuth | authorize(manage-skills) with no target: MANAGER only | G |
| B | agents/role-plugins | DELETE | 107 | enforceAuth, requireSudoToken | authorize(manage-skills)+strict: MANAGER only | G |
| B | agents | POST | 60 | authenticateFromRequest, requireAidTitle, requireSudoToken, authorize( | authorize(create-agent): MANAGER or COS only | G |
| B | governance/transfers/[id]/resolve | POST | 16 | authenticateFromRequest | isManager / isChiefOfStaffAnywhere / source-team COS read from registry | G |
| B | governance/transfers | POST | 60 | authenticateFromRequest | isManager / isChiefOfStaffAnywhere / source-team COS read from registry | G |
| B | help/agent | DELETE | 49 | authenticateFromRequest | DeleteAgent Gate 0 authorize(delete-agent) with caller context (Next); headless twin is C (see section 5) | G |
| B | sessions/[id]/command | POST | 24 | authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | sessions/[id]/kill | POST | 14 | requireSudoToken, authenticateFromRequest | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | sessions/[id]/restart | POST | 38 | requireSudoToken, authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | sessions/[id] | DELETE | 22 | requireAuth, requireSudoToken | strict delete-session: MANAGER / own-team COS | G |
| B | sessions/[id]/stop | POST | 35 | requireSudoToken, authenticateFromRequest, authorize( | authorize(send-command / unblock-prompt / restart-session / delete-session): cross-agent drive refused for every title (R42); untitled agent may act only on its OWN session (self-drive) | G |
| B | sessions/create | POST | 22 | enforceAuth, authenticateFromRequest | createSession Gate 0 authorize(create-session): MANAGER / own-team COS | G |
| B | teams/[id]/chief-of-staff | POST | 25 | enforceAuth, authenticateFromRequest, authorize( | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams/[id]/kanban-config | PUT | 54 | authenticateFromRequest, checkTeamAccess | checkTeamAccess + isManager/isOrchestrator/isChiefOfStaff(team) | G |
| B | teams/[id]/kanban/items/[itemId] | DELETE | 115 | authenticateFromRequest, checkTeamAccess | checkTeamAccess + isManager/isOrchestrator/isChiefOfStaff(team) | G |
| B | teams/[id]/kanban/items/[itemId] | PATCH | 15 | authenticateFromRequest, checkTeamAccess | checkTeamAccess + isManager/isOrchestrator/isChiefOfStaff(team) | G |
| B | teams/[id]/kanban/items | POST | 57 | authenticateFromRequest, checkTeamAccess | checkTeamAccess + isManager/isOrchestrator/isChiefOfStaff(team) | G |
| B | teams/[id]/orchestrator | DELETE | 117 | none | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams/[id]/orchestrator | PUT | 80 | none | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams/[id] | DELETE | 211 | requireSudoToken, authenticateFromRequest, authorize( | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams/[id] | PUT | 76 | authenticateFromRequest, requireSudoToken, authorize(, checkTeamAccess | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams/create-with-project | POST | 34 | enforceAuth, requireAuth, authorize(, requireSudoToken | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | teams | POST | 57 | authenticateFromRequest, requireSudoToken, authorize( | authorize(manage-team) / isManager / isChiefOfStaff(team) + sudo for owner | G |
| B | trdd/[id]/approve | POST | 27 | requireSudoToken, authenticateFromRequest | strict route; withAuthorizedTrdd -> authorize(manage-trdd): assignee/author/ORCH/COS/MANAGER by verb and tier | G |
| B | trdd/[id]/archive | POST | 20 | requireSudoToken, authenticateFromRequest, authorize( | strict route; withAuthorizedTrdd -> authorize(manage-trdd): assignee/author/ORCH/COS/MANAGER by verb and tier | G |
| B | trdd/[id]/promote | POST | 18 | requireSudoToken, authenticateFromRequest | strict route; withAuthorizedTrdd -> authorize(manage-trdd): assignee/author/ORCH/COS/MANAGER by verb and tier | G |
| B | trdd/[id]/refuse | POST | 22 | requireSudoToken, authenticateFromRequest | strict route; withAuthorizedTrdd -> authorize(manage-trdd): assignee/author/ORCH/COS/MANAGER by verb and tier | G |
| B | trdd/[id] | PATCH | 42 | requireSudoToken, authenticateFromRequest | strict route; withAuthorizedTrdd -> authorize(manage-trdd): assignee/author/ORCH/COS/MANAGER by verb and tier | G |
| B | v1/agents/me | DELETE | 76 | requireSudoToken, authorize( | DeleteAgent Gate 0: self-delete ban always refuses (route comment claiming it permits hard self-deregister is stale) | G |
| B | v1/governance/requests/[id]/approve | POST | 12 | authenticateFromRequest | approveCrossHostRequest/reject: isManager or isChiefOfStaffAnywhere (registry), or host-signed | G |
| B | v1/governance/requests/[id]/reject | POST | 18 | authenticateFromRequest | approveCrossHostRequest/reject: isManager or isChiefOfStaffAnywhere (registry), or host-signed | G |
| A | agents/[id]/export | POST | 77 | authenticateFromRequest, authorize( | authorize(export-agent) denies every agent | G |
| A | agents/cemetery | DELETE | 274 | requireSudoToken, authenticateFromRequest | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/cemetery | POST | 149 | requireSudoToken, authenticateFromRequest | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/chat | POST | 13 | authenticateFromRequest | forwards to creation-helper session; service refuses non-owner | G |
| A | agents/creation-helper/cleanup | POST | 23 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/clear-banner | POST | 16 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/element-descriptions | POST | 59 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/ensure-persona | POST | 94 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/file-picker | POST | 28 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/heartbeat | POST | 15 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/publish-plugin | POST | 31 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/raw-materials | POST | 28 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/session | DELETE | 39 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/creation-helper/session | POST | 19 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/directory/sync | POST | 14 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/foreign-approvals/[id]/approve | POST | 31 | enforceMaestro, requireSudoToken | MAESTRO + sudo token | G |
| A | agents/foreign-approvals/[id]/reject | POST | 22 | enforceMaestro, requireSudoToken | MAESTRO + sudo token | G |
| A | agents/import | POST | 16 | enforceAuth, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/normalize-hosts | POST | 31 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/role-plugins/sync-defaults | POST | 20 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | agents/startup | POST | 11 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | auth/dev-token | DELETE | 212 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | auth/dev-token | PATCH | 183 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | auth/dev-token | POST | 97 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | auth/sudo-password | POST | 70 | authenticateFromRequest | mints sudo token; refuses any agent (isSystemOwner gate) | G |
| A | auth/webauthn/credentials | DELETE | 99 | enforceSystemOwner, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | auth/webauthn/register | POST | 136 | enforceSystemOwner, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | domains/[id] | DELETE | 63 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | domains/[id] | PATCH | 34 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | github/auth | POST | 20 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | github/projects | POST | 46 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | github/repos | POST | 20 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/email/autodetect | POST | 15 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/email/configure | POST | 39 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/email | DELETE | 29 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/email/verify | POST | 15 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/maestro-delegate | DELETE | 129 | enforceMaestro, requireSudoToken | MAESTRO + sudo token | G |
| A | governance/maestro-delegate | POST | 65 | enforceMaestro, requireSudoToken | MAESTRO + sudo token | G |
| A | governance/manager | POST | 12 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/password | POST | 26 | enforceSystemOwner, authenticateFromRequest, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/recovery-optout | POST | 20 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/trust/[hostId] | DELETE | 18 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/trust | POST | 36 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | governance/user | PATCH | 16 | authenticateFromRequest | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | hosts/[id] | DELETE | 48 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | hosts/[id] | PUT | 15 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | hosts | POST | 26 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | oauth-rotator/reauth/complete | POST | 40 | none | console peer + MAESTRO + sudo (guardReauthRoute) | G |
| A | oauth-rotator/reauth/start | POST | 25 | none | console peer + MAESTRO + sudo (guardReauthRoute) | G |
| A | organization | POST | 23 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | plugin-builder/push | POST | 14 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | sessions-browser/sessions/[sid]/range | POST | 32 | none | cookie-session only; read-only (POST used for reads) | G |
| A | sessions-browser/sessions/[sid]/search | POST | 36 | none | cookie-session only; read-only (POST used for reads) | G |
| A | sessions/[id]/rename | PATCH | 21 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/agent-plugin-whitelist | PATCH | 36 | enforceSystemOwner, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/auto-update | PATCH | 56 | requireSudoToken, requireAuth | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/auto-update/run | POST | 26 | requireSudoToken, requireAuth | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/edit | POST | 98 | isConsolePeer, enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/global-elements/convert-skill | POST | 22 | enforceAuth, enforceSystemOwner, authorize(, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/global-elements/install-skill | POST | 20 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/global-plugins | POST | 204 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/host-tools | POST | 314 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/marketplaces | POST | 706 | enforceSystemOwner, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/security | PATCH | 71 | enforceSystemOwner, requireSudoToken | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | settings/security/status | POST | 49 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | system/aid-recover | POST | 38 | enforceMaestro, requireSudoToken | MAESTRO + sudo token | G |
| A | teams/[id]/batch-create-agents | POST | 26 | authenticateFromRequest | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | v1/mesh/humans | POST | 42 | authenticateFromRequest | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |
| A | webhooks/[id]/test | POST | 9 | enforceSystemOwner | owner-only (enforceSystemOwner / owner check / strict owner-only) | G |

Counts by class (handlers / route files): A: 69 / 62; B: 71 / 58; BT: 10 / 7; C: 26 / 23; CS: 23 / 19; D: 17 / 17

## 4. Class (c) and (d): what state changes, and is it message-routing or governance

One line each. G = governance/agent/team/config; R = plausibly AMP message routing; N = no durable governance state.

| Class | Route | State changed | Kind |
|---|---|---|---|
| D | hosts/register-peer POST | adds a peer host to hosts.json and may adopt the organization name (hosts-service.ts registerPeer 675-896: no auth check; `adoptOrganization` at 749; `addHostAsync(newHost)` at 843) | G (mesh membership + org identity) |
| D | hosts/exchange-peers POST | exchangePeers (hosts-service.ts:897-1060) contains no auth check in its first 40 lines (grep for auth/verify/sign: none); it calls `adoptOrganization` (936) and `addHostAsync` (1051), so it adds hosts and may adopt the organization like register-peer | G |
| D | auth/login, logout, setup-init, setup-verify, webauthn/authenticate | credential-exchange / first-run bootstrap; whitelisted in middleware.ts WHITELIST and headless-router.ts:4866-4890 by design | N (authentication surface) |
| D | governance/password/invalidate, governance/password/reset | own gate: console-local peer + OS-delivered one-shot code; whitelisted in middleware.ts | G (governance password) but not credential-gated by design |
| D | statusline/ingest | console-peer only; accepts data, confers no capability (middleware.ts comment) | N |
| D | v1/register, v1/auth/challenge, v1/auth/ibct, v1/auth/token | AMP registration / proof-of-possession token exchange | R |
| D | v1/route, v1/federation/deliver | AMP routing; provider/agent auth inside the service (deliverFederated checks X-AMP-Provider; routeMessage takes the Authorization header) | R |
| D | v1/governance/sync | verifies host signature in the route (lines 52-82) instead of an agent credential | G (cross-host governance sync) but host-signed |
| C | sessions/restore POST/DELETE | POST re-creates tmux sessions for every persisted session or one (restoreSessions, sessions-service.ts:1578-1630: no authorize); DELETE removes a persisted session row (deletePersistedSession:1634-1649, read in full: no auth) | G (agent session lifecycle) |
| C | help/agent POST | createAssistantAgent() with no authContext (help-service.ts:96) spawns/ensures the `_aim-assistant` agent + tmux session | G (agent creation) |
| C | v1/governance/requests POST | creates a pending cross-host governance request and sends it to the target host; requestedByRole may be any non-manager/COS role (cross-host-governance-service.ts:113-117, IMPLEMENTED_TYPES 131); MANAGER/COS approval needed to execute (approve gate 340-347) | G (pending, approval-gated) |
| C | meetings POST / meetings/[id] PATCH,DELETE | create/modify/delete meeting records incl. agentIds, teamId, status (messages-service.ts:591-700, no authorization) | G (team collaboration state) |
| C | domains POST | creates an email-domain record (domains-service.ts:52, no authorization) | G (config) |
| C | groups POST | creates a broadcast group; the creator-named subscriberIds list is ACL-checked (groups-service.ts:176-200); later PUT/DELETE/notify need subscriber/MANAGER | R (broadcast address lists); policy row `manage-group` is UNRULED (authorization.ts ACTION_POLICY) |
| C | webhooks POST | creates an outbound webhook with createdBy = caller | G (config) |
| C | hosts/sync POST | triggerMeshSync() against peers, no args | G (hosts registry) |
| C | agents/creation-helper/kill POST | kills tmux `_aim-creation-helper` and runs deleteCreationHelper() | G (kills an agent session) |
| C | agents/role-plugins POST | generatePluginFromToml writes a role-plugin directory | G (plugin artefact) |
| C | settings/mcp-discover POST (configPath branch) | runs mcp discovery subprocess against a config under ~/.claude/plugins (route lines 71-130, 195); only the serverConfig branch is owner-only (line 147) | G (executes a configured MCP server command for discovery) — path-confined |
| C | plugin-builder/build, scan-repo | builds plugin artefact / clones + scans a repo | N (artefact) |
| C | janitor/status-archive/generate | generateNow() writes a status archive file | N |
| C | export/jobs/[jobId] DELETE | deletes ANY export job (deleteExportJob(jobId), config-service.ts:803) | N |
| C | vpn-chat/block POST/DELETE | edits the host-wide mesh-chat blocklist | R (inbound filter for human mesh chat) |
| C | messages POST, messages/forward POST, v1/mesh/chat POST | send/forward; sender pinned to caller; R6 comm-graph check in sendMessage (messages-service.ts:293) | R |
| C | agents/health POST | outbound probe of a caller-supplied URL; private/internal ranges refused; no persistent state | N |
| C | conversations/parse POST | POST used to READ a transcript; ownership decided in service (no state change) | N |
| C | teams/[id]/repos POST | validate-only stub, returns 501, writes nothing | N |
| CS | agents/register POST | links own session name + caller-supplied workingDirectory into own record (agents-core-service.ts:1088-1100, linkSession agent-registry.ts:1193-1233) | G (own record) |
| CS | v1/agents/me PATCH | writes own `label` with no authorization (amp-service.ts:1721); metadata merge is refused by ChangeMetadata Gate 0 (self modify-agent denied) after the label is already written | G (own record) |
| CS | trdd/create POST | creates a TRDD card in caller own corpus (resolveDesignDir ignores a requested agentId for agents, trdd-design-dir.ts:29-38) | G (own design/ corpus) |
| CS | sessions/me/restart POST | restarts caller own tmux session; only extra gate: team agent needs a MANAGER on host (route 94-100) | G (own session lifecycle) |
| CS | sessions/activity/update, sessions/me/user-input | own-session status / last-user-input; idle_prompt drains own command queue | N |
| CS | agents/[id]/metrics PATCH, agents/[id]/element-inventory POST | own counters / own inventory ledger | N |
| CS | agents/[id]/messages*, messages PATCH/DELETE, v1/messages/*, v1/auth/*-key(s) | own mailbox, own AMP key lifecycle | R |
| CS | groups/[id]/subscribe, unsubscribe | self (or MANAGER for others) | R |
| CS | webhooks/[id] DELETE | only a webhook the caller created | G (own config) |

## 5. Headless router (services/headless-router.ts, MAESTRO_MODE=headless)

Dispatch: `handle()` rejects non-whitelisted `/api/*` without a credential shape (5039-5048, whitelist const at 4866) and, after route match, without a VALID credential (`_headlessCredentialIsValid`, call at 5079); then calls the matched handler. 150 mutating route entries (extracted mechanically, /tmp listing); most delegate to the Next route (`delegateNextRoute` 639, `forwardAuthHeaders` 582 forwards Authorization/Cookie/X-Agent-Id/X-Sudo-Token) or call `authenticateAgent` + a service with Gate 0. Hard-coded `isSystemOwner: true` appears at only three sites (grep): 3489 and 3523 (inside chief-of-staff POST after its own `authorize(manage-team)` gate, same as the Next route) and **3833**.

Headless handlers that do their own auth and fall in class (c)/(d), or are weaker than the Next twin:

| Entry (line) | Headless behaviour | Class | vs Next route |
|---|---|---|---|
| DELETE /api/help/agent (3822-3836) | no auth call; `DeleteAgent(assistant.id, { authContext: { isSystemOwner: true } })` at 3833 — any VALID credential, AMP key included, deletes the `_aim-assistant` agent as system owner | (c), escalation | WEAKER: Next route uses `buildAuthContext(auth)` so Gate 0 `authorize(delete-agent)` applies (help/agent/route.ts:61-63). `_aim-assistant` and the owner context are what I read; whether `_aim-assistant` has the ASSISTANT title (G01b) not checked |
| POST /api/help/agent (3819) | `createAssistantAgent()` no auth | (c) | same as Next |
| POST /api/hosts/register-peer (2336), /exchange-peers (2340), /sync (2333) | no auth call in the entry | (d)/(d)/(c) | same as Next |
| POST /api/domains (3790), meetings POST/PATCH/DELETE (2614-2624), DELETE /api/export/jobs/[jobId] (818), POST /api/agents/health (1223), POST /api/agents/role-plugins (3896) | no auth call beyond the global valid-credential gate | (c) | same as Next |
| POST/DELETE /api/sessions/restore (869, 880) | `authenticateAgent` only | (c) | same as Next |
| groups / webhooks (3692-3764) | `authenticateAgent` + service ACL | (c)/(b-team)/(c-self) | same as Next |
| v1/* AMP entries (2384-2536), PATCH/DELETE /api/v1/agents/me (2408, 2412) | AMP key in service; DELETE uses `{ agentId, isSystemOwner:false }` + hard:true -> refused by Gate 0 | (d)/(c-self) | same as Next |
| POST /api/settings/marketplaces (4220), /global-plugins (4256), /host-tools (4343) | build a `NextRequest` with ONLY `Content-Type` (no Authorization/Cookie) and call the Next handler | (a) but unreachable | The delegated `enforceSystemOwner` sees no credential and answers 401 for everyone (agent-auth.ts Case 1, lines 80-122) — fails closed, a functional bug not an exposure |

Every other mutating headless entry I extracted either delegates, is owner-gated (`enforceSystemOwner`/`isSystemOwner`), or calls the same `authorize()`/service Gate 0 as its Next twin (`authenticateAgent`/`authorize(` present in the entry span). I did not open each of ~120 such entries line by line; the extraction shows the auth call, not its ordering.

## 6. UNDETERMINED / INFERRED / not examined

- UNDETERMINED: none for classification; every row got a class. Caveats are in the next two bullets.
- INFERRED: class (a) rows rest on the auth helper appearing in the handler span (mechanical); I read the helper definitions (route-auth.ts enforceSystemOwner:161-182, requireSudoToken sudo-guard.ts:63-140) and spot-read ~60 handlers, not every (a) handler line by line.
- INFERRED: class (b) rows for services (`ChangeSkill/ChangePlugin/ChangeMetadata/...`) rely on `gate0Auth` (element-management-service.ts:107-145) being called first; I read gate0Auth and the Gate 0 of ChangeMetadata, ChangePlugin, DeleteAgent, wakeAgent, hibernateAgent, linkAgentSession, createSession, sendCommand; the other Change* pipelines were not each opened (14 manage-skills and 6 modify-agent gate0Auth call sites counted by grep).
- Not examined: the 77 route files with no mutating export; GET handlers with side effects; `server.mjs` WebSocket/HTTP code outside Next; any route reachable only through `export { x as POST }` (grep found none).
- Stale comment, not an exposure: app/api/v1/agents/me/route.ts:76-83 says DeleteAgent Gate 0 permits an AMP agent to hard self-deregister; the code refuses (gate0Auth -> authorize(delete-agent) self-ban at authorization.ts:453-456, and agent callers may not hard-delete, element-management-service.ts:9338-9344, message at 9341).

## 7. Two structural points for the card

1. Credential kind is not part of the auth object, so "AMP key = routing only" cannot be enforced by any single route fix; the minimal structural change is a kind field on `AgentAuthResult` (set at agent-auth.ts:261 and the aim_tk_/mst_ branches) consumed in `authorize()` and `requireAuth` helpers, plus a per-route decision for classes (c)/(d).
2. Title is resolved inconsistently for the same AMP key: `authorize()` looks the title up (full MANAGER power), while `canIssue`, TRDD-create rank, `matchPortfolioToken` and `requirePortfolioToken` read `auth.governanceTitle` only (AMP key = untitled). Any kind-aware fix must pick one rule.
