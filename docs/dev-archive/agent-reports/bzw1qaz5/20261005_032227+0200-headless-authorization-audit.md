# Headless router authorization audit (card TRDD-BZW1QAZ5)

Read-only audit of `services/headless-router.ts` (4793 lines) against its full-mode twins under `app/api/` and the service layer. Nothing in the repository was modified. Confidence markers: unmarked = read in source this session; INFERRED = not traced to the end.

## 1. Coverage

- Route entries: **254**. Counted two ways: (a) `grep -c "^  { method: '"` = 254; (b) `grep -c "pattern: /"` = 254; (c) the route table spans L743 (`const routes: Route[] = [`) to L4505 (`]`) and I read every line of it in file order, L740-L4530, then the gates at L4530-L4793. (A bare `grep -c "method: '"` gives 286 because delegateNextRoute calls and `new Request(..., { method: 'POST' })` repeat the string; those are not routes.) By method: GET 104, POST 97, DELETE 31, PATCH 14, PUT 8.
- Mutating handlers (POST/PUT/PATCH/DELETE): **150** (97+8+14+31). All 150 are in the table of section 4; a script confirmed the table keys equal the enumerated line numbers (150 = 150, no missing, no extra). Their verdicts: WEAKER 34, UNGATED 23, NOT ESTABLISHED 3, GATED-IN-SERVICE 51, GATED-EQUAL 39.
- GET handlers returning private data were checked by comparing the 104 GETs with their full-mode twins (script `twin.py` over `app/api/**/route.ts`, then reading the differing ones); the ones that matter are in section 2b. Not every one of the 104 GET handlers was read for payload sensitivity; the ones I did not assess are plain config/host/list reads.
- I did not stop early: coverage is complete in file order. Delegated handlers (`delegateNextRoute` and the hand-rolled variants) are judged by the twin's gate tokens (`requireAuth`, `enforceSystemOwner`, `authorize(` ...); I did not open every delegated route's full body (stated per row).
- How the gates compose (all L4530-L4793): global structural gate `_headlessHasCredential` (a regex on the header shape: `Bearer (aim_tk_|amp_live_sk_|mst_|eyJ)...{24,}` or an `aim_session=` cookie), then after `matchRoute` the semantic gate `_headlessCredentialIsValid` -> `authenticateFromRequestAsync` (real verification, fail closed). Both prove AUTHENTICATION only. Whitelist (`HEADLESS_AUTH_WHITELIST` L4551-4569) bypasses both: auth login/logout/session, v1 health/info/register, capabilities, v1 auth challenge, statusline ingest.

### Cross-cutting differences (apply to many rows, so stated once)

1. **No write-block / kill-switch in headless.** Full-mode `requireAuth`/`enforceAuth`/`enforceSystemOwner` start with `checkWriteBlock` (lib/route-auth.ts:25-41: `isLockedDown()` -> 503, `isReadOnlyMode()` -> 503) and record failures for the kill switch. `grep -n "isReadOnlyMode\|isLockedDown\|recordAuthFailure" services/headless-router.ts` = 0 hits, and handlers call `authenticateAgent` directly. So every non-delegated mutating handler keeps working in tamper read-only mode and under lockdown, and failed credentials never feed the kill switch. (Delegated handlers inherit it from the twin.)
2. **No sudo layer.** Strict routes in full mode need a fresh `X-Sudo-Token` for the human path (`security-registry.json`: 52 strict entries) and the coarse agent rule table `STRICT_AGENT_RULES` (lib/sudo-guard.ts:366-). Headless has none, by documented design: the session cookie is the user factor. Consequence: a stolen human session cookie suffices for strict operations in headless (e.g. 3239 DELETE team still needs the password in body; 4056/4083 cemetery revive/purge need nothing more). Agent paths are covered row by row.
3. **Hand-built contexts that read `!auth.agentId` as system owner (INFERRED relevance: only when the user-authority model flag is ON; default OFF per agent-auth.ts:324-337).** `buildAuthContext` (agent-auth.ts:373-412) makes a non-maestro user `isSystemOwner=false`, but L3252 builds `isSystemOwner: !auth.agentId` by hand, L4059/L4086 test `if (auth.agentId) 403`, and `updateAgentById(id, body, auth.agentId)` (L1913) passes `undefined` which the service reads as system owner. Several services also rebuild `authResult` without `userId` before calling `authorize` (sessions-service.ts:841-845, agents-core-service.ts:1505-1509), which re-opens the M1 hole that `gate0Auth` closed (element-management-service.ts:126-140).
4. **Services shared by both modes carry the same gap in both**; where a row says 'parity' the full-mode route is exactly as weak.

## 2. WEAKER / UNGATED findings, most dangerous first

Each request below is a description, not a runnable exploit. 'Member' = an authenticated agent with its own valid token and governance title MEMBER (or any non-MANAGER/non-COS title). Tokens are never written here.

### W1. POST /api/agents/:id/config/deploy (L1550) — any agent writes hooks, MCP servers or launch args into ANY agent. WEAKER, HIGH
- Handler: `if (!auth.agentId) 401` (L1558-1561) then `deployConfigToAgent(params.id, body.configuration ?? body, auth.agentId)` (L1564). No `authorize`. Twin: `authorize(auth,'modify-agent',id)` (app/api/agents/[id]/config/deploy/route.ts:30).
- Service `deployConfigToAgent` (agents-config-deploy-service.ts:39-110): grep for `isManager|authorize|govern|isChiefOfStaff` finds only a comment (L5); `deployedBy` is only logged.
- `deployUpdateSettings` (L322-356) merges caller-supplied `hooks`/`mcpServers` into `<victim workdir>/.claude/settings.json`; `deployUpdateProgramArgs` (L413-434) calls `updateAgentById(agentId,{programArgs})` with no requester, which the service treats as system owner (agents-core-service.ts:741 `if (requestingAgentId)` is skipped).
- Request: `POST /api/agents/<victimId>/config/deploy`, `Authorization: Bearer <member's own token>`, body `{"operation":"update-hooks","hooks":{...}}` (or `"update-mcp"`, or `"update-program-args"` with `programArgs`). Effect: the victim's Claude Code reads the injected hook/MCP command at its next start or hook event, i.e. command execution in the victim's context and permission level, from a MEMBER. Hook execution at the victim is INFERRED from how Claude Code consumes settings.json; the write itself is read in source.

### W2. PATCH /api/agents/:id/session (L1333) — `authAction` taken from the request body re-opens R42 (MANAGER/COS inject keystrokes into another agent). WEAKER, HIGH
- Handler passes the raw JSON body: `sendAgentSessionCommand(params.id, body, buildAuthContext(auth))` (L1339). The service destructures `authAction = 'send-command'` from that body (agents-core-service.ts:1553) and calls `authorize(authResult, authAction, agentId)` (:1573). The type `'send-command' | 'unblock-prompt'` (:183) is compile-time only; the JSON value is unchecked at runtime.
- Twin builds the parameters explicitly (`{command, requireIdle, addNewline}`, app/api/agents/[id]/session/route.ts:115-119); only `prompt/answer` passes `authAction:'unblock-prompt'` (route.ts:104). So the field is unreachable from a full-mode client.
- In `authorize`, `send-command` on another agent is denied for every title (authorization.ts DRIVE_ACTIONS), but `view-agent`, `wake-agent`, `modify-agent`, `manage-skills` are matrix grants with `manager:true` (and `cosOwnTeam:true`) (authorization.ts ACTION_POLICY_ROWS), and `unblock-prompt` is allowed to MANAGER/own-team COS. Only the literal `'unblock-prompt'` triggers the pending-prompt precondition (:1610); any other string skips it.
- Request: MANAGER (or COS over the victim's team) sends `PATCH /api/agents/<otherAgentId>/session` with body `{"command":"<text>","authAction":"view-agent"}`; requireIdle defaults true. Effect: `runtime.sendKeys(session, command, {literal:true, enter:true})` (agents-core-service.ts:1663, after `sessionExists`) types the text into the other agent's pane and presses Enter — exactly the act R42 revokes (authorization.ts:230 comment). Reachable by MANAGER/COS only (a MEMBER is denied by every matrix row for a non-self target).

### W3. POST /api/agents (L1271) — any authenticated agent creates an agent and, with `createSession:true`, spawns its process. WEAKER, HIGH
- Handler: authenticate, then `CreateAgent({... createSession, program, programArgs, workingDirectory ...})` (L1287). CreateAgent has no `gate0Auth('create-agent')`: the only `gate0Auth` calls are listed at element-management-service.ts L531..9290 and none is create-agent; `'create-agent'` appears in that function only as a ledger label (L11276). Its R28 check `matchPortfolioToken` returns `{ok:true}` because `OPERATIONS_REQUIRING_TOKEN` is empty (lib/portfolio-check.ts:34-45, 306-308).
- Twin: `requireSudoToken` + `authorize(auth,'create-agent')` = MANAGER/COS only (app/api/agents/route.ts).
- With `createSession:true`, G09 calls `createSession({...})` WITHOUT authContext (element-management-service.ts:11103-11111), which falls back to a system-owner context (sessions-service.ts:827-836), and the default args for claude are `--dangerously-skip-permissions` (L11111).
- Request: `POST /api/agents` with a member's token, body `{"name":"x","createSession":true,"workingDirectory":"~/agents/x"}`. Effect: a new registered agent plus a running tmux session. Limits that still apply: max agents per host and minimum interval (G01c, element-management-service.ts:10281-10296), workdir path policy.

### W4. GET /api/agents/cemetery and /cemetery/download (L4035, L4098) — any agent lists and downloads deleted agents' archives (they contain AMP keys). WEAKER, HIGH
- Handler: authenticate only; download streams `statePath('cemetery', file)` (L4098-4116). Twin: `if (auth.agentId) 403 'Only the system owner can access cemetery archives'` (app/api/agents/cemetery/download/route.ts:21-22; cemetery/route.ts:49-50).
- Archive content: DeleteAgent G01c writes the cemetery zip with `exportAgentZip` (element-management-service.ts:9432-9433), and `exportAgentZip` adds `archive.directory(keysDir,'keys')` (agents-transfer-service.ts:482-486). That `keys/` holds the agent's signing key `private.pem` per lib/authorization.ts export-agent comment (not independently opened).
- Request: `GET /api/agents/cemetery` (names), then `GET /api/agents/cemetery/download?file=<name>-export-....zip` with a member's token. Effect: the zip of a deleted agent including its Ed25519 private key; impersonation of that identity if the key is still trusted (INFERRED).

### W5. POST /api/agents/import (L1226) — any agent imports an arbitrary agent archive. WEAKER, HIGH
- Handler: parses multipart and calls `importAgent(file, options)` (L1237), no auth call at all in the body. Service `importAgent` (agents-transfer-service.ts:592-) has no authorization (grep of the file shows none). Twin: `enforceAuth` + `requireSudoToken`, and the route is in `SYSTEM_OWNER_ONLY_STRICT` (lib/sudo-guard.ts:232-), i.e. no agent at all.
- Request: multipart `POST /api/agents/import` with a member's token and a crafted zip. Effect: creates agent records, writes keys (`keysImported`, service L989-996) and registry data chosen by the caller. A foreign (other-host) export is diverted to the approval queue by R34, a native-looking one is not (importAgent doc comment L596-603) — the exact boundary was not traced.

### W6. POST /api/governance/trust and DELETE /api/governance/trust/:hostId (L2644, L2648) — password-only. WEAKER, HIGH
- Handler: no auth call; `addTrust(body)` / `removeTrust(hostId, body.password)` (L2646, L2650). The service checks only `verifyPassword(password)` (governance-service.ts:601-625, 627-650). Twin: `enforceSystemOwner` plus the password.
- Same class as the chief-of-staff handler fixed today (L2990): the password alone is not an identity. The file's own comment at L2250-2255 says the shipped agent CLI requires agents to hold the governance password (quoted; I did not verify the CLI).
- Request: `POST /api/governance/trust` with any agent's token and `{"hostId":..., "managerId":..., "managerName":..., "password":"<governance password>"}`. Effect: a foreign host's manager is added to the trusted-manager list (host-scoped manager authority). DELETE removes one.

### W7. Other agent-callable mutations with NO check where the twin requires MANAGER/COS or system owner. WEAKER, MEDIUM
- POST /api/agents/docker/create (L1221): twin `authorize(auth,'create-agent')`. Request: member token, `{"name":"x", ...}`; effect: docker container + agent. 
- POST /api/agents/create-persona (L3752) and /create-from-toml (L3770): twin `authorize(auth,'create-agent')`. Request: member token, `{"personaName":"x","tomlContent":"..."}`; effect: persona/plugin tree written (createPersona -> generatePluginFromToml).
- POST /api/agents/:id/transfer (L1686): twin enforceAuth + sudo (STRICT 'change-title'). Service `transferAgent` has no authz and first does an UNAUTHENTICATED self-fetch of `/api/agents/<id>/export` (agents-transfer-service.ts:1203), which the global gate will 401 in headless (INFERRED), so the practical effect is probably nil today; the missing gate is real.
- POST/PUT/DELETE /api/hosts, /api/hosts/:id (L1966-1974): twin enforceSystemOwner. Request: member token `POST /api/hosts {...}` adds/edits/removes a peer host record.
- POST /api/organization (L753), /api/agents/startup (L1188), /api/agents/directory/sync (L1250), /api/agents/normalize-hosts (L1257): twins all enforceSystemOwner. Handlers L755/L1189/L1251/L1259-1261 call the service directly.
- POST/PATCH/DELETE agent AMP and email address routes (L1715-1746): twin `authorize(auth,'modify-agent',id)`. Request: member token `POST /api/agents/<victimId>/amp/addresses {...}`; effect: rewrite another agent's messaging addresses (mail routing).
- PATCH/DELETE /api/agents/:id/metadata (L1811, L1822): twin ChangeMetadata -> gate0Auth('modify-agent') (element-management-service.ts:7850). Headless calls `updateAgentById(id,{metadata})` with no requester, so Layer-5 is skipped. Request: member token, `PATCH /api/agents/<victimId>/metadata {...}`; DELETE clears all metadata.
- POST /api/webhooks/:id/test (L3339), PATCH/DELETE /api/domains/:id (L3366, L3370), POST /api/agents/creation-helper/raw-materials (L3451): twins enforceSystemOwner.
- POST /api/auth/login (L3991): see W8.

### W8. POST /api/auth/login (L3991) — unlimited password guessing in headless. WEAKER, MEDIUM
- Handler (L3991-4007) verifies the password and issues a session cookie; no rate limit and no kill-switch check. Twin: per-IP and global `checkAndRecordAttempt` plus `isLockedDown()` (app/api/auth/login/route.ts:26-45). In headless the only `checkAndRecordAttempt` calls are in the chief-of-staff handler (L3035) — it is not in the whitelist-exempt path.
- Request: an unauthenticated caller repeats `POST /api/auth/login {"password":"<guess>"}`. Effect: bounded only by hashing cost; success yields the human-owner session cookie. (Whether `verifyPassword` itself throttles was not read.)

### W9. GET /api/agents/:id/messages (L1782) — any agent reads any agent's mailbox. WEAKER (read), MEDIUM-HIGH
- Handler: `listAgentMessages(params.id, {...})` with no authContext (L1784). `denyForeignMailbox` returns null when `!authContext` (agents-messaging-service.ts:92). Twin passes `auth.context` after `requireAuth` (app/api/agents/[id]/messages/route.ts:18-37), so it is own-mailbox-only.
- Request: `GET /api/agents/<victimId>/messages?box=inbox` (or `box=sent`) with a member's token. Effect: the victim's messages.

### W10. PUT/PATCH/POST/DELETE /api/agents/:id/skills* and skills/settings (L1518, L1534, L1539, L1544, L1550 shares W1). WEAKER, LOW
- Service-level governance only: `checkConfigGovernance` allows MANAGER anywhere and a COS of any closed team that contains the target (agents-skills-service.ts:57-72), including itself; twin `authorize(auth,'manage-skills',id)` bans self-reconfiguration (authorization.ts: 'No agent can modify itself via the AI Maestro API'). Request: MANAGER or COS sends `PATCH /api/agents/<ownId>/skills {...}`; effect: self-reconfiguration the full-mode rule forbids. A MEMBER is denied.

### U. UNGATED handlers that are at parity with full mode (authentication only in both) — 23 rows, listed in the table
These cannot be called less safe than the twin, but they are not authorization: any authenticated agent can call them. Highest-impact ones, each with a representative request:
- DELETE /api/export/jobs/:jobId (L790), POST/DELETE /api/sessions/restore (L841, L852): any agent deletes export jobs / persisted-session records, or respawns persisted tmux sessions (`runtime.createSession(session.id, session.workingDirectory)`).
- POST/DELETE /api/agents/:id/repos (L1605, L1609): **no full-mode twin exists** (app route exports GET only); any agent rewrites any agent's repository list (`updateRepos(params.id, body)`).
- POST /api/hosts/register-peer, /exchange-peers, /hosts/sync (L1955, L1959, L1952): any agent registers a peer host record; INFERRED consequence: governance-sync (L2357) trusts hosts from that list.
- POST /api/v1/federation/deliver (L2126): signature verified against the body-supplied `sender_public_key` (amp-service.ts:1992-2012), so it proves possession of a self-chosen key; any authenticated caller can inject a message with an arbitrary `envelope.from` subject to the recipient-title graph check.
- PATCH/DELETE/POST /api/meetings (L2224-2234), POST /api/domains (L3376), POST/DELETE /api/help/agent (L3405, L3408 — the DELETE runs DeleteAgent with `{isSystemOwner:true}` on `_aim-assistant`), POST/DELETE creation-helper session (L3434, L3437), POST /api/agents/role-plugins (L3493), POST /api/conversations/parse (L782, reads any transcript under ~/.claude/projects), plugin-builder build/scan-repo (L3807, L3817), POST /api/agents/health (L1191, SSRF-filtered), POST /api/v1/register (L1991, anonymous bootstrap).
Request shape for all: the caller's own valid token, no special body.

### 2b. GET handlers returning another agent's data (non-mutating; ranked)

| line | route | verdict | note |
|---|---|---|---|

| 1782 | GET /api/agents/:id/messages | WEAKER | see W9 |
| 4035 | GET /api/agents/cemetery | WEAKER | twin system-owner only (cemetery/route.ts:49) |
| 4098 | GET /api/agents/cemetery/download | WEAKER | see W4 |
| 3471 | GET /api/agents/creation-helper/raw-materials | WEAKER (low) | twin enforceSystemOwner (raw-materials/route.ts); returns the helper's raw-materials-state.json |
| 1457 | GET /api/agents/:id/chat | UNGATED (parity) | chat messages of any agent; the twin GET has no auth call either (app/api/agents/[id]/chat/route.ts, no gate tokens) |
| 1712,1722,1731,1741,1802,1515,1322 | GET agent amp/email addresses, metadata, skills/settings, session status | UNGATED (parity) | twins carry no gate tokens |
| 1898 | GET /api/agents/:id | UNGATED (parity) | authenticateFromRequest only in both |
| 2641,2518 | GET /api/governance/trust, GET /api/v1/governance/requests | UNGATED (parity) | twins carry no gate tokens |
| 1367,1492,1523,1579,1594 | local-config, metrics, skills, subconscious, repos GET | GATED-EQUAL | own-id check for agents (e.g. L1375-1377) |
| 4120-4290 | sessions-browser GETs | GATED-EQUAL | cookie session only (hasValidSession, sessions-browser-service.ts:173); ledger lists them unguarded |
| 3832,3869,3904,3921,3957 | settings marketplaces/global-plugins/global-elements/element-content/host-tools GET | UNGATED (parity, INFERRED) | delegated as `mod.GET()` with no request object (L3835 etc.) so the twin cannot authenticate; element-content passes a header-less NextRequest with a caller-named `path` (L3921-3930): twin gate not read |

## 3. NOT ESTABLISHED

| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 2086 | POST /^/api/v1/auth/challenge$/ | NOT ESTABLISHED | delegates to app/api/v1/auth/challenge/route (anonymous bootstrap); route internals not read | same handler |
| 2113 | POST /^/api/v1/auth/token$/ | NOT ESTABLISHED | delegates to app/api/v1/auth/token/route (AID proof-of-possession); route internals not read | same handler |
| 4435 | POST /^/api/statusline/ingest$/ | NOT ESTABLISHED | delegateNextRoute; twin gate is isConsolePeer on `x-aim-peer`, but forwardAuthHeaders omits x-aim-peer (loop L577: authorization,cookie,x-agent-id,x-sudo-token) despite its docstring L563-570 — effect on isConsolePeer not traced | isConsolePeer |

What I could not trace: the internals of `app/api/v1/auth/challenge|token` (anonymous AID bootstrap routes), and whether `isConsolePeer` fails closed when `x-aim-peer` is not forwarded (statusline ingest). Also not traced to the end: `registerAMPAgent` beyond ~L80 (row 1991 is classed UNGATED parity), `portfolio` mint guard inside the delegated Next handler, and the `ChangeX` pipelines other than ChangeMetadata/ChangeTitle/DeleteAgent/DeleteTeam gates.

## 4. Full table (all 150 mutating handlers, file order within verdict)

### WEAKER (34)
| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 753 | POST /^/api/organization$/ | WEAKER | none: `sendServiceResult(res, setOrganizationName(body))` L755 | enforceSystemOwner (app/api/organization/route.ts:25) |
| 1188 | POST /^/api/agents/startup$/ | WEAKER | none: `initializeStartup()` L1189 | enforceSystemOwner (app/api/agents/startup/route.ts:13) |
| 1221 | POST /^/api/agents/docker/create$/ | WEAKER | none: `createDockerAgent(body)` L1223; service has no authz | authorize(auth,'create-agent') (app/api/agents/docker/create/route.ts:35) = MANAGER/COS |
| 1226 | POST /^/api/agents/import$/ | WEAKER | none: `importAgent(file, options)` L1237; service has no authz | enforceAuth + requireSudoToken; route in SYSTEM_OWNER_ONLY_STRICT (lib/sudo-guard.ts:220-232) |
| 1250 | POST /^/api/agents/directory/sync$/ | WEAKER | none: `syncDirectory()` L1251 | enforceSystemOwner (directory/sync/route.ts:16) |
| 1257 | POST /^/api/agents/normalize-hosts$/ | WEAKER | authenticateAgent only only (L1259-1261) | enforceSystemOwner (normalize-hosts/route.ts:33) |
| 1271 | POST /^/api/agents$/ | WEAKER | authenticateAgent only; CreateAgent has NO gate0Auth('create-agent') and matchPortfolioToken is a no-op (OPERATIONS_REQUIRING_TOKEN empty, portfolio-check.ts:34-45) | requireSudoToken + `authorize(auth,'create-agent')` (agents/route.ts) = MANAGER/COS |
| 1333 | PATCH /^/api/agents/([^/]+)/session$/ | WEAKER | raw `body` passed to sendAgentSessionCommand (L1339): `authAction` read from body (agents-core-service.ts:1553) and fed to `authorize(authResult, authAction, agentId)` :1573 | route builds params explicitly {command,requireIdle,addNewline}; requireSudoToken for arbitrary commands |
| 1518 | PUT /^/api/agents/([^/]+)/skills/settings$/ | WEAKER | updateSkills-family governance only: MANAGER anywhere (incl. itself) / COS of a closed team containing target (incl. itself) — agents-skills-service.ts:57-72; MINOR: no self-reconfigure ban | `authorize(auth,'manage-skills',agentId)` = self banned |
| 1534 | PATCH /^/api/agents/([^/]+)/skills$/ | WEAKER | same as 1518 (updateSkills, agents-skills-service.ts:108) | `authorize(auth,'manage-skills',id)` |
| 1539 | POST /^/api/agents/([^/]+)/skills$/ | WEAKER | same as 1518 (addSkill :184) | same |
| 1544 | DELETE /^/api/agents/([^/]+)/skills$/ | WEAKER | same as 1518 (removeSkill :231) | same |
| 1550 | POST /^/api/agents/([^/]+)/config/deploy$/ | WEAKER | `if (!auth.agentId) 401` then deployConfigToAgent(id, config, auth.agentId) L1564 — NO authorize; `deployedBy` is only logged | `authorize(auth,'modify-agent',id)` (config/deploy/route.ts:30) |
| 1686 | POST /^/api/agents/([^/]+)/transfer$/ | WEAKER | none: `transferAgent(params.id, body)` L1688; service has no authz | enforceAuth + requireSudoToken (STRICT 'change-title' target) |
| 1715 | PATCH /^/api/agents/([^/]+)/amp/addresses/([^/]+)$/ | WEAKER | none: updateAMPAddressOnAgent L1717 | `authorize(auth,'modify-agent',id)` |
| 1719 | DELETE /^/api/agents/([^/]+)/amp/addresses/([^/]+)$/ | WEAKER | none: removeAMPAddressFromAgent L1720 | same |
| 1725 | POST /^/api/agents/([^/]+)/amp/addresses$/ | WEAKER | none: addAMPAddressToAgent L1727 | same |
| 1734 | PATCH /^/api/agents/([^/]+)/email/addresses/([^/]+)$/ | WEAKER | none: updateEmailAddressOnAgent L1736 | same |
| 1738 | DELETE /^/api/agents/([^/]+)/email/addresses/([^/]+)$/ | WEAKER | none: removeEmailAddressFromAgent L1739 | same |
| 1744 | POST /^/api/agents/([^/]+)/email/addresses$/ | WEAKER | none: addEmailAddressToAgent L1746 | same |
| 1811 | PATCH /^/api/agents/([^/]+)/metadata$/ | WEAKER | `updateAgentById(params.id,{metadata})` L1815 with no requestingAgentId/authContext -> Layer-5 check skipped (agents-core-service.ts:741) and downstream ctx = system owner | ChangeMetadata(…,buildAuthContext(auth)) -> gate0Auth('modify-agent') element-management-service.ts:7850 |
| 1822 | DELETE /^/api/agents/([^/]+)/metadata$/ | WEAKER | `updateAgentById(params.id,{metadata:{}})` L1823 same defect (clears all metadata) | same |
| 1966 | POST /^/api/hosts$/ | WEAKER | none: `addNewHost(body)` L1968 | enforceSystemOwner (hosts/route.ts) |
| 1970 | PUT /^/api/hosts/([^/]+)$/ | WEAKER | none: updateExistingHost L1972 | enforceSystemOwner (hosts/[id]/route.ts) |
| 1974 | DELETE /^/api/hosts/([^/]+)$/ | WEAKER | none: deleteExistingHost L1975 | enforceSystemOwner |
| 2644 | POST /^/api/governance/trust$/ | WEAKER | none beyond service password check: `addTrust(body)` L2646 (governance-service.ts:601-625: password-only) — an agent holding the governance password can add a trusted manager host | enforceSystemOwner + password (governance/trust/route.ts) |
| 2648 | DELETE /^/api/governance/trust/([^/]+)$/ | WEAKER | `removeTrust(hostId, body.password)` L2650: password-only | enforceSystemOwner + password |
| 3339 | POST /^/api/webhooks/([^/]+)/test$/ | WEAKER | none: `testWebhookById(params.id)` L3340 | enforceSystemOwner (webhooks/[id]/test/route.ts) |
| 3366 | PATCH /^/api/domains/([^/]+)$/ | WEAKER | none: `updateDomainById` L3368 | enforceSystemOwner (domains/[id]/route.ts) |
| 3370 | DELETE /^/api/domains/([^/]+)$/ | WEAKER | none: `deleteDomainById` L3371 | enforceSystemOwner |
| 3451 | POST /^/api/agents/creation-helper/raw-materials$/ | WEAKER | none; fixed-path write ~/agents/haephestos/raw-materials-state.json L3467 | enforceSystemOwner (raw-materials/route.ts) |
| 3752 | POST /^/api/agents/create-persona$/ | WEAKER | none: createPersona({…}) L3758 — writes a persona/plugin tree | `authorize(auth,'create-agent')` (create-persona/route.ts) |
| 3770 | POST /^/api/agents/create-from-toml$/ | WEAKER | none: createPersona({…}) L3775 | `authorize(auth,'create-agent')` (create-from-toml/route.ts) |
| 3991 | POST /^/api/auth/login$/ | WEAKER | anonymous (whitelisted). Handler verifies the password only (L3999) — no per-IP/global rate limit, no isLockedDown/kill-switch; the only checkAndRecordAttempt uses in the file are L3035 (chief-of-staff) | per-IP + global rate limit + isLockedDown (app/api/auth/login/route.ts:26-45) |

### UNGATED (23)
| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 782 | POST /^/api/conversations/parse$/ | UNGATED | delegateNextRoute -> requireAuth (authn only); reads a caller-named conversation file | same handler (parity) |
| 790 | DELETE /^/api/export/jobs/([^/]+)$/ | UNGATED | none in handler; global gate = authn only | enforceAuth (authn only; parity) |
| 841 | POST /^/api/sessions/restore$/ | UNGATED | authenticateAgent only; restoreSessions(body) has no authContext (sessions-service.ts:1581) | enforceAuth (parity) |
| 852 | DELETE /^/api/sessions/restore$/ | UNGATED | authenticateAgent only; deletePersistedSession(id) no authz (sessions-service.ts:1637) | enforceAuth (parity) |
| 1191 | POST /^/api/agents/health$/ | UNGATED | authenticateAgent only (global gate); proxyHealthCheck has a private-IP SSRF filter (agents-core-service.ts:2842+) | enforceAuth (parity) |
| 1605 | POST /^/api/agents/([^/]+)/repos$/ | UNGATED | none: `updateRepos(params.id, body)` L1607 | NO twin: app/api/agents/[id]/repos/route.ts exports GET only |
| 1609 | DELETE /^/api/agents/([^/]+)/repos$/ | UNGATED | none: `removeRepo(params.id, url)` L1610 | NO twin (GET only) |
| 1952 | POST /^/api/hosts/sync$/ | UNGATED | authenticateAgent only (global gate); triggerMeshSync no authz | authenticateFromRequest (authn only; parity) |
| 1955 | POST /^/api/hosts/register-peer$/ | UNGATED | none; registerPeer(body) adds a peer host record (hosts-service.ts:675) | no auth in twin either (parity; mesh bootstrap) |
| 1959 | POST /^/api/hosts/exchange-peers$/ | UNGATED | none; exchangePeers(body) | no auth in twin (parity) |
| 1991 | POST /^/api/v1/register$/ | UNGATED | whitelisted anonymous bootstrap; registerAMPAgent(body, authHeader) — body of registration read only to ~L80 | whitelisted in middleware (parity) |
| 2126 | POST /^/api/v1/federation/deliver$/ | UNGATED | none in handler; deliverFederated verifies a signature against the body-supplied `sender_public_key` (amp-service.ts:1992-2012) — self-asserted key; INFERRED: proves possession of a key, not identity | no auth in twin (parity) |
| 2224 | PATCH /^/api/meetings/([^/]+)$/ | UNGATED | none in handler; updateExistingMeeting no authz (messages-service.ts:653) | authenticateFromRequest only (parity) |
| 2228 | DELETE /^/api/meetings/([^/]+)$/ | UNGATED | none; deleteExistingMeeting no authz (:691) | authn only (parity) |
| 2234 | POST /^/api/meetings$/ | UNGATED | none; createNewMeeting no authz (:591) | authn only (parity) |
| 3376 | POST /^/api/domains$/ | UNGATED | none in handler; global gate authn only | authenticateFromRequest only (parity) |
| 3405 | POST /^/api/help/agent$/ | UNGATED | none: `createAssistantAgent()` L3406 | authenticateFromRequest only (parity) |
| 3408 | DELETE /^/api/help/agent$/ | UNGATED | none; calls DeleteAgent(_aim-assistant, {isSystemOwner:true}) L3414 | authenticateFromRequest only (parity; twin DELETE body not fully read) |
| 3434 | POST /^/api/agents/creation-helper/session$/ | UNGATED | none: `createCreationHelper()` L3435 (spawns the helper session) | authenticateFromRequest only (parity) |
| 3437 | DELETE /^/api/agents/creation-helper/session$/ | UNGATED | none: `deleteCreationHelper()` L3438 | authn only (parity) |
| 3493 | POST /^/api/agents/role-plugins$/ | UNGATED | none: generatePluginFromToml(body.tomlContent) writes a plugin dir | enforceAuth only (parity) |
| 3807 | POST /^/api/plugin-builder/build$/ | UNGATED | delegateNextRoute -> enforceAuth (authn only) | same handler (parity) |
| 3817 | POST /^/api/plugin-builder/scan-repo$/ | UNGATED | delegateNextRoute -> enforceAuth (authn only; URL SSRF check lives in twin) | same handler (parity) |

### NOT ESTABLISHED (3)
| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 2086 | POST /^/api/v1/auth/challenge$/ | NOT ESTABLISHED | delegates to app/api/v1/auth/challenge/route (anonymous bootstrap); route internals not read | same handler |
| 2113 | POST /^/api/v1/auth/token$/ | NOT ESTABLISHED | delegates to app/api/v1/auth/token/route (AID proof-of-possession); route internals not read | same handler |
| 4435 | POST /^/api/statusline/ingest$/ | NOT ESTABLISHED | delegateNextRoute; twin gate is isConsolePeer on `x-aim-peer`, but forwardAuthHeaders omits x-aim-peer (loop L577: authorization,cookie,x-agent-id,x-sudo-token) despite its docstring L563-570 — effect on isConsolePeer not traced | isConsolePeer |

### GATED-IN-SERVICE (51)
| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 819 | POST /^/api/sessions/create$/ | GATED-IN-SERVICE | authenticateAgent only; createSession(…authContext) -> `authorize(authResult,'create-session',agentId)` sessions-service.ts:845 | enforceAuth + same service |
| 868 | POST /^/api/sessions/activity/update$/ | GATED-IN-SERVICE | authenticateFromRequestAsync -> broadcastActivityUpdate(…,hlAuth.agentId): session must resolve to caller (sessions-service.ts:776-783) | requireAuth + same service |
| 890 | DELETE /^/api/sessions/([^/]+)$/ | GATED-IN-SERVICE | deleteSession(id, buildAuthContext(auth)) -> `authorize(…,'delete-session',agent.id)` sessions-service.ts:1277 | requireSudoToken (STRICT 'delete-session') + same service |
| 905 | POST /^/api/sessions/([^/]+)/command$/ | GATED-IN-SERVICE | sendCommand -> `authorize(authResult,'send-command',targetAgent.id)` sessions-service.ts:1400 (R42 self-only) | authorize(auth,'send-command') same |
| 1195 | POST /^/api/agents/register$/ | GATED-IN-SERVICE | registerAgent(…authContext) -> `authorize(authResult,'register-agent')` agents-core-service.ts:1079 (system owner only for explicit id) | requireAuth + same service |
| 1325 | POST /^/api/agents/([^/]+)/session$/ | GATED-IN-SERVICE | linkAgentSession(…ctx) -> authorize 'link-session' agents-core-service.ts:1509 | requireAuth + same service |
| 1341 | DELETE /^/api/agents/([^/]+)/session$/ | GATED-IN-SERVICE | unlinkOrDeleteAgentSession(…ctx) -> authorize 'delete-session'/'delete-agent' agents-core-service.ts:1881 | enforceAuth + requireSudoToken + same service |
| 1353 | POST /^/api/agents/([^/]+)/wake$/ | GATED-IN-SERVICE | wakeAgent(…authContext) -> authorize 'wake-agent' agents-core-service.ts:2158 | authenticateFromRequest + same service |
| 1359 | POST /^/api/agents/([^/]+)/hibernate$/ | GATED-IN-SERVICE | hibernateAgent -> authorize 'hibernate-agent' agents-core-service.ts:2645 | same |
| 1765 | PATCH /^/api/agents/([^/]+)/messages/([^/]+)$/ | GATED-IN-SERVICE | updateAgentMessage(…ctx) -> denyForeignMailbox agents-messaging-service.ts:380 (own mailbox only) | requireAuth + same service |
| 1771 | POST /^/api/agents/([^/]+)/messages/([^/]+)$/ | GATED-IN-SERVICE | forwardAgentMessage -> denyForeignMailbox :444 | same |
| 1777 | DELETE /^/api/agents/([^/]+)/messages/([^/]+)$/ | GATED-IN-SERVICE | deleteAgentMessage -> denyForeignMailbox :413 | same |
| 1792 | POST /^/api/agents/([^/]+)/messages$/ | GATED-IN-SERVICE | sendAgentMessage: `authContext.agentId !== agentId -> forbidden_sender_mismatch` agents-messaging-service.ts:318-319 | same |
| 1901 | PATCH /^/api/agents/([^/]+)$/ | GATED-IN-SERVICE | updateAgentById(id,body,auth.agentId) L1913: MANAGER / ANY chief-of-staff / owning COS only (agents-core-service.ts:741-756); Change* pipelines run their own gate0Auth | simple fields identical (same service); changeable fields add requireSudoToken->authorize('modify-agent') |
| 1917 | DELETE /^/api/agents/([^/]+)$/ | GATED-IN-SERVICE | DeleteAgent(…authContext) -> gate0Auth('delete-agent') element-management-service.ts:9290 | requireSudoToken + same pipeline |
| 1996 | POST /^/api/v1/route$/ | GATED-IN-SERVICE | routeMessage: authenticateRequest / verified attestation (amp-service.ts:752-775) | same service |
| 2015 | PATCH /^/api/v1/agents/me$/ | GATED-IN-SERVICE | updateAgentSelf(authHeader) -> authenticateRequest amp-service.ts:1695 (self only) | same |
| 2019 | DELETE /^/api/v1/agents/me$/ | GATED-IN-SERVICE | authenticateRequest then DeleteAgent(own id): authorize 'delete-agent' denies self (authorization.ts:'No agent can delete itself via API') | same |
| 2049 | POST /^/api/v1/messages/([^/]+)/read$/ | GATED-IN-SERVICE | sendReadReceipt: authenticateRequest amp-service.ts:1529 | same |
| 2068 | DELETE /^/api/v1/messages/pending$/ | GATED-IN-SERVICE | acknowledgePendingMessage: authenticateRequest :1456 | same |
| 2072 | POST /^/api/v1/messages/pending$/ | GATED-IN-SERVICE | batchAcknowledgeMessages: authenticateRequest :1492 | same |
| 2077 | DELETE /^/api/v1/auth/revoke-key$/ | GATED-IN-SERVICE | revokeKey: amp-service.ts:1828-1856 (401 paths; I did not read every line) | same |
| 2080 | POST /^/api/v1/auth/rotate-key$/ | GATED-IN-SERVICE | rotateKey: amp-service.ts:1857-1885 (authenticateRequest inside; line not individually confirmed) | same |
| 2083 | POST /^/api/v1/auth/rotate-keys$/ | GATED-IN-SERVICE | rotateKeypair: authenticateRequest amp-service.ts:1887 | same |
| 2147 | POST /^/api/messages/forward$/ | GATED-IN-SERVICE | body.fromSession forced to auth.agentId L2152; forwardGlobalMessage -> denyForeignMailbox messages-service.ts:425 | authenticateFromRequest + same service |
| 2184 | POST /^/api/messages$/ | GATED-IN-SERVICE | sendGlobalMessage({…authContext}) -> SendMessage G04.AUTH | same |
| 2192 | PATCH /^/api/messages$/ | GATED-IN-SERVICE | agent param overridden by auth.agentId L2198; updateGlobalMessage -> denyForeignMailbox messages-service.ts:335 | same |
| 2205 | DELETE /^/api/messages$/ | GATED-IN-SERVICE | agent param overridden L2210; removeMessage -> denyForeignMailbox messages-service.ts:379 | same |
| 2310 | POST /^/api/governance/transfers/([^/]+)/resolve$/ | GATED-IN-SERVICE | resolvedBy = auth.agentId (L2327); resolveTransferReq: only source COS or MANAGER (governance-service.ts:481-486) | authenticateFromRequest + same service |
| 2336 | POST /^/api/governance/transfers$/ | GATED-IN-SERVICE | requestedBy = auth.agentId (L2348); createTransferReq: MANAGER/COS only (governance-service.ts:387) | same |
| 2449 | POST /^/api/v1/governance/requests$/ | GATED-IN-SERVICE | three branches: host signature / AID (requester forced to auth.agentId) / password path `submitCrossHostRequest(body)` where requestedBy comes from the BODY and the governance password is the only proof (cross-host-governance-service.ts:85-100) | same branches in twin (route.ts:104-118) — parity |
| 2527 | POST /^/api/v1/governance/requests/([^/]+)/approve$/ | GATED-IN-SERVICE | approver = auth.agentId only (L2559-2565); approveCrossHostRequest checks authority class | authenticateFromRequest + same service |
| 2569 | POST /^/api/v1/governance/requests/([^/]+)/reject$/ | GATED-IN-SERVICE | host signature, or rejector = auth.agentId only (L2615-2630) | same |
| 2661 | POST /^/api/teams/notify$/ | GATED-IN-SERVICE | requestingAgentId = auth.agentId; notifyTeamAgents -> checkTeamAccess teams-service.ts:1587 | authenticateFromRequest + same service |
| 2698 | PUT /^/api/teams/([^/]+)/tasks/([^/]+)$/ | GATED-IN-SERVICE | updateTeamTask -> checkTeamAccess (teams-service.ts:1244) + status-move rules | same service; twin adds authorize('manage-team') only to compute requesterIsManagerOrOwner (tasks/[taskId]/route.ts:140) |
| 2764 | DELETE /^/api/teams/([^/]+)/tasks/([^/]+)$/ | GATED-IN-SERVICE | deleteTeamTask -> checkTeamAccess :1348 | same |
| 2800 | POST /^/api/teams/([^/]+)/tasks$/ | GATED-IN-SERVICE | createTeamTask -> checkTeamAccess :1159 | same |
| 2879 | PUT /^/api/teams/([^/]+)/kanban-config$/ | GATED-IN-SERVICE | setKanbanConfig -> checkTeamAccess + manager/orchestrator/COS (teams-service.ts:1689-1706) | same |
| 2931 | PUT /^/api/teams/([^/]+)/documents/([^/]+)$/ | GATED-IN-SERVICE | updateTeamDocument -> checkTeamAccess :1492 | same |
| 2946 | DELETE /^/api/teams/([^/]+)/documents/([^/]+)$/ | GATED-IN-SERVICE | deleteTeamDocument -> checkTeamAccess :1533 | same |
| 2974 | POST /^/api/teams/([^/]+)/documents$/ | GATED-IN-SERVICE | createTeamDocument -> checkTeamAccess :1418 | same |
| 3239 | DELETE /^/api/teams/([^/]+)$/ | GATED-IN-SERVICE | DeleteTeam(authContext hand-built `{agentId,isSystemOwner:!auth.agentId,…}` L3252) -> gate0Auth('manage-team') element-management-service.ts:8648 + password | requireSudoToken + same pipeline |
| 3262 | POST /^/api/teams$/ | GATED-IN-SERVICE | createNewTeam: a MANAGER must exist and requestingAgentId must equal it (teams-service.ts:316-326) | requireSudoToken + same service |
| 3290 | POST /^/api/groups/([^/]+)/notify$/ | GATED-IN-SERVICE | notifyGroupSubscribers(…ctx): checkGroupMutationAuth manager/subscriber (groups-service.ts:50-66) | enforceAuth + same service |
| 3300 | POST /^/api/groups/([^/]+)/subscribe$/ | GATED-IN-SERVICE | subscribeAgent(…ctx) groups-service ACL | same |
| 3306 | POST /^/api/groups/([^/]+)/unsubscribe$/ | GATED-IN-SERVICE | unsubscribeAgent(…ctx) | same |
| 3315 | PUT /^/api/groups/([^/]+)$/ | GATED-IN-SERVICE | updateGroupById(…ctx) | same |
| 3321 | DELETE /^/api/groups/([^/]+)$/ | GATED-IN-SERVICE | deleteGroupById(…ctx) | same |
| 3329 | POST /^/api/groups$/ | GATED-IN-SERVICE | createNewGroup(…ctx) | same |
| 3345 | DELETE /^/api/webhooks/([^/]+)$/ | GATED-IN-SERVICE | deleteWebhookById(id, auth.agentId): creator-only (webhooks-service.ts:179) | authenticateFromRequest + same service |
| 3440 | POST /^/api/agents/creation-helper/chat$/ | GATED-IN-SERVICE | sendMessage(…ctx): `!authContext.isSystemOwner -> 403` creation-helper-service.ts:876 | same |

### GATED-EQUAL (39)
| line | route | verdict | gate in handler / service | full-mode twin and its gate |
|---|---|---|---|---|
| 923 | PATCH /^/api/sessions/([^/]+)/rename$/ | GATED-EQUAL | `if (!buildAuthContext(auth).isSystemOwner) 403` L934 | enforceSystemOwner |
| 945 | POST /^/api/sessions/([^/]+)/stop$/ | GATED-EQUAL | `authorize(auth,'send-command',stopTarget?.id)` L968 | requireSudoToken + authorize send-command |
| 1003 | POST /^/api/sessions/me/restart$/ | GATED-EQUAL | self-only by construction (target = auth.agentId's own session) L1003-1013 | authenticateFromRequest, same shape |
| 1076 | POST /^/api/sessions/me/user-input$/ | GATED-EQUAL | delegateNextRoute (authenticateFromRequest in twin) | same handler |
| 1089 | POST /^/api/sessions/([^/]+)/restart$/ | GATED-EQUAL | `authorize(auth,'restart-session',agent?.id)` L1108 | requireSudoToken + authorize restart-session |
| 1382 | POST /^/api/agents/([^/]+)/remove-element$/ | GATED-EQUAL | manual delegation of app route with forwardAuthHeaders (L1387-1396); twin: requireAuth + Change* gate0 | same handler |
| 1404 | POST /^/api/agents/([^/]+)/install-skills$/ | GATED-EQUAL | `authorize(auth,'manage-skills',params.id)` L1423 | `authorize(auth,'manage-skills',id)` |
| 1465 | POST /^/api/agents/([^/]+)/chat$/ | GATED-EQUAL | `authorize(auth,'send-command',params.id)` L1481 | `authorize(auth,'send-command',agentId)` |
| 1500 | PATCH /^/api/agents/([^/]+)/metrics$/ | GATED-EQUAL | agent callers: own id only (L1503-1506); updateMetrics(…ctx) | requireAuth (headless is stricter) |
| 1665 | POST /^/api/agents/([^/]+)/export$/ | GATED-EQUAL | `authorize(auth,'export-agent',params.id)` L1678 (system owner only) | same |
| 1881 | POST /^/api/agents/([^/]+)/portfolio$/ | GATED-EQUAL | delegateNextRoute (portfolio mint guard lives in the Next handler; not opened) | same handler |
| 1891 | DELETE /^/api/agents/([^/]+)/portfolio$/ | GATED-EQUAL | delegateNextRoute | same handler |
| 2245 | POST /^/api/governance/manager$/ | GATED-EQUAL | delegated to app route -> enforceSystemOwner (L2248-2271) | enforceSystemOwner |
| 2275 | POST /^/api/governance/password$/ | GATED-EQUAL | delegated to app route -> enforceSystemOwner + requireSudoToken | same |
| 2357 | POST /^/api/v1/governance/sync$/ | GATED-EQUAL | in-handler Ed25519 host signature + 5-min freshness (L2371-2399). INFERRED: the global credential gate would 401 a peer that sends only host headers, so peers cannot reach it in headless | signature check in twin |
| 2990 | POST /^/api/teams/([^/]+)/chief-of-staff$/ | GATED-EQUAL | `authorize(auth,'manage-team')` L3008 + self-assign ban + password for human owner (fixed 2026-10-05, TRDD-A50RC5G8) | `authorize(auth,'manage-team')` (chief-of-staff/route.ts) |
| 3145 | PUT /^/api/teams/([^/]+)/orchestrator$/ | GATED-EQUAL | agent path: `isManager(auth.agentId) \|\| isChiefOfStaff(auth.agentId, teamId)` L3167; HUMAN path has no sudo token in headless (documented) | same predicate; twin adds requireSudoToken for the human path (orchestrator/route.ts) |
| 3173 | DELETE /^/api/teams/([^/]+)/orchestrator$/ | GATED-EQUAL | same predicate L3188 | same |
| 3208 | PUT /^/api/teams/([^/]+)$/ | GATED-EQUAL | delegateNextRoute to app/api/teams/[id]/route PUT (requireSudoToken->authorize 'manage-team') | same handler |
| 3353 | POST /^/api/webhooks$/ | GATED-EQUAL | authenticateAgent + createNewWebhook(body, auth.agentId) | same |
| 3501 | DELETE /^/api/agents/role-plugins$/ | GATED-EQUAL | `authorize(auth,'manage-skills')` L3517 (MANAGER only, no target) | enforceAuth + requireSudoToken (STRICT 'manage-skills') |
| 3538 | POST /^/api/agents/role-plugins/install$/ | GATED-EQUAL | `authorize(auth,'manage-skills')` L3554 | same |
| 3574 | DELETE /^/api/agents/role-plugins/install$/ | GATED-EQUAL | `authorize(auth,'manage-skills')` L3589 + R17.14 core-plugin check | same |
| 3619 | POST /^/api/agents/role-plugins/sync-defaults$/ | GATED-EQUAL | `buildAuthContext(auth).isSystemOwner` required L3641 | enforceSystemOwner |
| 3822 | POST /^/api/plugin-builder/push$/ | GATED-EQUAL | delegateNextRoute -> enforceSystemOwner | same handler |
| 3845 | POST /^/api/settings/marketplaces$/ | GATED-EQUAL | delegated WITHOUT credentials (fakeReq built with Content-Type only L3850-3853) so the twin's enforceSystemOwner always 401s — over-strict, dead route in headless (functional defect, not a hole) | enforceSystemOwner + requireSudoToken |
| 3881 | POST /^/api/settings/global-plugins$/ | GATED-EQUAL | same defect as 3845 (L3888-3891): always 401 | enforceSystemOwner |
| 3950 | POST /^/api/settings/mcp-discover$/ | GATED-EQUAL | delegateNextRoute (credentials forwarded) -> enforceAuth+enforceSystemOwner | same handler |
| 3968 | POST /^/api/settings/host-tools$/ | GATED-EQUAL | same defect as 3845: always 401 | enforceSystemOwner |
| 4009 | POST /^/api/auth/logout$/ | GATED-EQUAL | invalidates the caller's own cookie token only | same |
| 4056 | POST /^/api/agents/cemetery$/ | GATED-EQUAL | `if (auth.agentId) 403` L4059 (human only; no sudo token) | authenticateFromRequest + same check + requireSudoToken |
| 4083 | DELETE /^/api/agents/cemetery$/ | GATED-EQUAL | `if (auth.agentId) 403` L4086 (no sudo token) | same |
| 4137 | POST /^/api/sessions-browser/sessions/([^/]+)/range$/ | GATED-EQUAL | `hasValidSession(cookie)` L4138 — browser session cookie only; `?path=` confined by confineToProjectsStore | hasValidSession |
| 4191 | POST /^/api/sessions-browser/sessions/([^/]+)/search$/ | GATED-EQUAL | same, L4192 | same |
| 4464 | POST /^/api/trdd/([^/]+)/approve$/ | GATED-EQUAL | delegateNextRoute -> requireSudoToken + authorize('manage-trdd', tier) | same handler |
| 4469 | POST /^/api/trdd/([^/]+)/refuse$/ | GATED-EQUAL | delegated | same handler |
| 4474 | POST /^/api/trdd/([^/]+)/promote$/ | GATED-EQUAL | delegated | same handler |
| 4479 | POST /^/api/trdd/([^/]+)/archive$/ | GATED-EQUAL | delegated | same handler |
| 4500 | PATCH /^/api/trdd/([^/]+)$/ | GATED-EQUAL | delegated | same handler |

## 5. The ledger test: what it asserts and what it cannot see

File: tests/unit/headless-handler-auth-ledger.test.ts. Detection logic (quoted):

```ts
const AUTH_NEEDLES = ['authenticateAgent(','delegateNextRoute','enforceAuth(','enforceSystemOwner(','authenticateFromRequestAsync(','authorize(','checkTeamAccess(','routeMessage(']
const isComment = (l: string) => /^\s*(\/\/|\*|\/\*)/.test(l)
const stripComments = (lines: string[]): string => lines.filter(l => !isComment(l)).map(l => l.replace(/\/\/.*$/, '')).join('\n')
...
const m = src[i].match(/^ {2}\{ method: '([A-Z]+)', pattern: (\/.*?\/),/)
...
const body = stripComments(src.slice(e.at, stop))
return { key: `${m[1]} ${m[2]}`, guarded: AUTH_NEEDLES.some(n => body.includes(n)) }
```

Assertions: (1) enumerator finds more than 200 handlers; (2) three spot controls (sessions/restore guarded, api/config unguarded, element-content unguarded); (3) `UNGUARDED_LEDGER` has no entry missing from the actual unguarded set ("only shrinks"); (4) no stale entries; (5) `routeMessage` still contains `authenticateRequest(` and `verifyRoleAttestation(`.

I replicated the enumerator in Python over the current file: 254 entries, 118 guarded, 136 unguarded; for the 150 mutating handlers, 86 are 'guarded' and 64 'unguarded'. Measured gaps:
- **Presence, not authorization.** A string match of one of 8 needles anywhere in the handler slice. Of my 34 WEAKER mutating rows, 8 are counted GUARDED by the test: L1257 normalize-hosts, L1271 POST /api/agents, L1333 PATCH session, L1518/L1534/L1539/L1544 skills, L1550 config/deploy — all call `authenticateAgent(` and then do no authorization (or authorization from the body). The test's own header concedes this (lines 18-22), but the figure 'guarded' invites the misreading.
- **Needle in the wrong place.** `authenticateAgent(` appears in branches that do not protect the sink: e.g. L2449 submits via the password path with identity from the body; the slice is the whole handler, so any branch counts.
- **Unguarded-but-actually-gated false negatives (18 mutating rows).** Handlers that gate through a path the needles do not know: manual delegation with `forwardAuthHeaders` (L1382, L2245, L2275), `hasValidSession` cookie checks (L4137, L4191), service-authenticated AMP handlers taking `authHeader` (L2015-2083), in-handler host-signature verification (L2357), credential-less delegations that always 401 (L3845, L3881, L3968), logout (L4009). Not a hole, but the ledger cannot distinguish them from L1605 (truly ungated).
- **Delegation counted as a guard.** `delegateNextRoute` is a needle, so L782, L3807, L3817 count as guarded though the twin is authentication-only.
- **Cannot see**: whether an auth result is acted on (header lines 24-29 say so), per-method twin comparison (it never opens `app/api/**`, so 'twin requires system owner, headless has authn only' — 26 of my WEAKER rows are in the unguarded set but 8 are not), parameter-sourced identity inside a guarded handler (W2), services that do not authorize (W1 passes through a service that has no check), the global gate, `!auth.agentId` proxies, and the missing write-block/sudo layers.
- **Ledger-vs-gate drift risk**: the `'routeMessage('` needle is a business call, not a refusal primitive (the test pins that routeMessage still authenticates; nothing pins the other 7).

## 6. Method notes and what is unverified

- Verified by reading: every handler body in file order; the global gates; `authorize` and its matrix (lib/authorization.ts); `buildAuthContext`; the service gates quoted per row; twin gate tokens by script (`twin.py`: maps each route regex to `app/api/**/route.ts` and lists gate tokens in the method function, comments stripped) and, for the rows that matter, by reading the twin.
- Script caveat: `twin.py` reports tokens present anywhere in a method function; I read the twin where a verdict depended on it (organization, startup, import, docker/create, config/deploy, cemetery, metadata, messages, login, orchestrator, meetings, trust).
- Not run: no test suite, no server. Nothing was executed against a live process, so every 'effect' sentence is derived from code reading.
- Unverified claims flagged INFERRED in the text: hook/MCP execution by the victim (W1), private.pem inside the cemetery archive (W4), foreign-vs-native import boundary (W5), whether `verifyPassword` throttles (W8), consequences of rogue peer registration.
- Out of scope and untouched: fixing any finding.
