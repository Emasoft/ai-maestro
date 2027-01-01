# round2-services-audit — 2026-05-06

Audit of `services/` excluding `element-management-service.ts` (round-1). Read-only.

## Headline tally

| Domain | Critical | Major | Minor |
|---|---:|---:|---:|
| sessions-service.ts | 1 | 4 | 3 |
| agents-core-service.ts | 1 | 3 | 2 |
| teams-service.ts | 0 | 3 | 2 |
| groups-service.ts | 0 | 2 | 1 |
| creation-helper-service.ts | 0 | 1 | 2 |
| send-message-service.ts | 1 | 2 | 0 |
| agents-messaging-service.ts | 0 | 2 | 1 |
| headless-router.ts (post SRV-MAJ-03 fix) | 1 | 2 | 2 |
| role-plugin-service.ts | 0 | 1 | 2 |
| plugin-storage-service.ts | 0 | 1 | 1 |
| cross-client-conversion-service.ts | 0 | 1 | 1 |
| governance-service.ts | 0 | 0 | 2 |
| agent-local-config-service.ts | 0 | 0 | 1 |
| **TOTAL** | **4** | **22** | **20** |

## Top concerns

1. **Headless-router commands path is unauthenticated end-to-end.** The post-SRV-MAJOR-03 structural credential gate (`_headlessHasCredential`) only checks credential SHAPE via regex (`/^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{10,}$/`); it never validates the token. Several mutation routes downstream then forget to call `authenticateAgent()` for the actual verification. Notable victims: `POST /api/sessions/[id]/command` (sends arbitrary text to any tmux pane), `POST /api/agents/[id]/session` (linkAgentSession), `PATCH /api/agents/[id]/session` (sendAgentSessionCommand), `DELETE /api/agents/[id]/session`. With a syntactically valid bearer string an attacker can drive any agent terminal.

2. **Service-layer auth is non-uniform.** Some functions enforce Gate 0 (wakeAgent, hibernateAgent, updateAgentById, ChangeTeam pipeline). Many do not (sendCommand, sendAgentSessionCommand, linkAgentSession, registerAgent, all of groups-service, creation-helper sendMessage and createCreationHelper, all of teams-service apart from password-gated deleteTeamById). This forces every route to remember to enforce auth — and the headless-router gap above proves the pattern fails.

3. **Sender spoofing in SendMessage.** `services/send-message-service.ts:67` accepts `input.senderAgentId` from the caller and trusts it — there is no check that the calling auth context's agentId matches. Combined with G06 fail-open (line 181-184: if the communication-graph module import throws, all messages are allowed), an authenticated agent A can hand-craft `{ from: agentB, senderAgentId: agentB.id }` and bypass R6 graph rules entirely if the import path is briefly unavailable.

4. **Caller-supplied `requestingAgentId` in teams-service.** `services/teams-service.ts` ACL functions (`getTeamById`, `updateTeamById`, `listTeamTasks`, `createTeamTask`, `updateTeamTask`, `deleteTeamTask`, `listTeamDocuments`, `createTeamDocument`, `getTeamDocument`, `updateTeamDocument`, `deleteTeamDocument`, `setKanbanConfig`) all use a `requestingAgentId` that comes from the request body or the caller — never from a verified auth context. Any caller able to reach these functions can claim to be the manager.

---

## Critical findings

### SVC2-CRIT-01: `POST /api/sessions/[id]/command` headless route has no auth — arbitrary tmux command injection
- **File**: `services/headless-router.ts:640-651` + `services/sessions-service.ts:934-967`
- **Description**: The headless-router POST handler for `/api/sessions/[id]/command` calls `sendCommand(params.id, body.command, ...)` directly. No `authenticateAgent()` call. The structural gate (`_headlessHasCredential`, line 3246-3258) only enforces presence of a credential-shaped header, not validity. `sendCommand` itself (sessions-service.ts:934) has no auth check. An attacker who sends `Cookie: aim_session=AAAAAAAAAAAAA` (16 base64 chars satisfy the regex `aim_session=[A-Za-z0-9_+/=\-]+`) or `Authorization: Bearer [REDACTED-BY-SECRET-SHIELD. Type: bearer-token. ID: bdbdbafb-03fb-4d87-b8f8-f289c0a24843]` (10+ chars satisfy the bearer regex) can issue arbitrary tmux send-keys to any session named in the path — meaning command execution inside the underlying Claude Code agent process.
- **Impact**: Local network attacker (or Tailscale peer) can drive any agent's terminal, exfiltrating data, modifying the agent's working directory, or invoking destructive tools the agent has been granted.
- **Recommendation**: Add `const auth = authenticateAgent(...)` + `if (auth.error) { sendJson(res, auth.status || 401, ...); return }` in the command POST handler. Alternatively (and additionally), promote `sendCommand` to require an `authContext` argument and validate the caller has wake/control authority over the target session via the existing `authorize(...)` system.

### SVC2-CRIT-02: `linkAgentSession`, `sendAgentSessionCommand`, `unlinkOrDeleteAgentSession` have no auth in service or route
- **File**: `services/agents-core-service.ts:1348-1370` (linkAgentSession), `1376-1452` (sendAgentSessionCommand), `1458-...` (unlinkOrDeleteAgentSession) + `services/headless-router.ts:887-900`
- **Description**: All three service functions accept `agentId` and a body but never check an `authContext`. Their headless route handlers (lines 887, 891, 895) likewise do NOT call `authenticateAgent`. `sendAgentSessionCommand` does `runtime.sendKeys(sessionName, command, { literal: true, enter: addNewline })` with the user-supplied `command` — same arbitrary-command-injection vector as SVC2-CRIT-01. `linkAgentSession` allows attaching an arbitrary tmux session name to an agent record (DoS and impersonation). `unlinkOrDeleteAgentSession` can kill an agent's session and even delete the agent if `deleteAgent: true` is in the query.
- **Impact**: Same as SVC2-CRIT-01 plus the ability to detach/destroy agents.
- **Recommendation**: Add `authenticateAgent` + `buildAuthContext` at the route level AND a Gate 0 inside each service function (mirror the wakeAgent / hibernateAgent pattern at agents-core-service.ts:1606-1620). Authorize against an action like `'send-command'` / `'link-session'` / `'delete-session'` using the existing `authorize()` system.

### SVC2-CRIT-03: `SendMessage` trusts caller-supplied `senderAgentId` — agent-impersonation in AMP delivery
- **File**: `services/send-message-service.ts:67-238` (notably 113-125, 172-187)
- **Description**: The function takes `input.senderAgentId` and `input.from` directly from its caller. The G04 sender resolution will trust whatever ID the caller sends. The G06 communication-graph check uses the sender's resolved title — which derives from the (caller-claimed) sender's registry record, not from a verified auth context. There is no parameter forcing the caller to provide an auth context that matches `senderAgentId`. Furthermore, G06 has fail-OPEN exception handling at line 181-184 (`} catch { ops.push('G06: WARN — Communication graph check skipped (module not available)') }`) — any throw inside `validateMessageRoute` (network blip, lazy-import failure, transient FS error) silently allows the message.
- **Impact**: An authenticated agent A can send messages "from" agent B by passing `senderAgentId: B.id`. R6 graph rules (which prevent e.g. ARCHITECT from messaging MANAGER directly) are unenforced if the lazy import throws once. Combined with `agents-messaging-service.sendMessage` (line 239-264) which forwards `agentId` from the path verbatim into `senderAgentId`, the path-parameter agentId is the only sender-identity check — and that path parameter is just a URL string, not a verified identity.
- **Recommendation**: Require `authContext: AuthContext` in `SendMessageInput`. At G04, reject if `authContext.agentId !== input.senderAgentId` AND the auth is not system-owner. Convert the G06 catch block to fail-CLOSED — if the graph module is unavailable, the message is rejected with a 503-like result so at least the failure is observable.

### SVC2-CRIT-04: `registerAgent` writes to filesystem with no auth check — registry write primitive
- **File**: `services/agents-core-service.ts:964-1065`
- **Description**: `registerAgent` accepts a body containing an arbitrary `id` and writes `~/.aimaestro/agents/<id>.json` (line 1045). It also calls `createAgent` and `linkSession`. There is no auth context parameter, no Gate 0, and the headless-router route is `POST /api/agents/register` which (per the structural gate) only verifies credential SHAPE. The `path.basename(agentId)` guard at line 1045 prevents directory traversal but does not prevent registry pollution / overwrite.
- **Impact**: An attacker who satisfies the structural gate can register thousands of fake agents, overwrite legitimate agent JSON files, and create tmux sessions under arbitrary names. Combined with SVC2-CRIT-02, the attacker can then drive those sessions.
- **Recommendation**: Add `authContext: AuthContext` to `RegisterAgentParams`, require `authContext.isSystemOwner === true` for `body.id !== undefined` paths. For session-only registration, require the caller's agentId to match the existing-by-session lookup result.

---

## Major findings

### SVC2-MAJ-01: `sessions-service.createSession` has no authContext — relies on every route remembering to gate
- **File**: `services/sessions-service.ts:522-846`
- **Description**: Creates tmux sessions, registers agents, generates AID session secrets (line 720), and writes to the agent registry, all without any `authContext` argument. The R17 defense-in-depth path at line 616-640 calls `InstallElement` with `buildSystemAuthContext('sessions-service-r17-defense')` — meaning whatever caller reaches `createSession` has effectively elevated to system-owner for plugin operations. The `BLOCKED_TREE` / `BLOCKED_EXACT` filesystem guards (line 590-604) are good defenses against malicious workingDirectory, but they do not guard against the broader registry-write authority. The CSRF/auth surface depends entirely on the calling route — and `services/headless-router.ts` does not consistently apply authenticateAgent to the agents-create route's siblings.
- **Impact**: If any route forgets the auth check, or a future route exposes `createSession` without auth, an attacker gets a write primitive on the registry plus a tmux session under arbitrary name and forward-shell access via the agent's working dir.
- **Recommendation**: Add a mandatory `authContext: AuthContext` parameter and a Gate 0 at function entry. Treat the R17 self-elevation as a privilege boundary that requires the caller to have already shown authority over the target agent.

### SVC2-MAJ-02: `sessions-service.sendCommand` has no auth check
- **File**: `services/sessions-service.ts:934-967`
- **Description**: Sends the literal command bytes to a named tmux session. The `requireIdle` check (line 955) is anti-flood, not anti-auth. No Gate 0.
- **Impact**: Headless route `/api/sessions/[id]/command` invokes this without auth (SVC2-CRIT-01). Even if route auth is fixed, the service itself remains a free primitive that future callers may misuse.
- **Recommendation**: Require an `authContext` argument; reject without `authorize(... 'send-command' ...)` succeeding.

### SVC2-MAJ-03: `programArgs` sanitization regex permits shell-meaningful characters
- **File**: `services/sessions-service.ts:819` (`programArgs.replace(/[^a-zA-Z0-9\s\-_.=/:,~@]/g, '').trim()`) and `services/agents-core-service.ts:188` (same regex in `sanitizeArgs`)
- **Description**: The allowed character set includes `~`, `@`, `:`, `=`, `,` and `/`. This was previously fine because the resulting string is passed to `tmux sendKeys` literally with no shell evaluation — but the surrounding code at `wakeAgent:1865` builds a single-string `unset CLAUDECODE; ${fullCommand}` and pipes it through `sendKeys` which writes literal text into the running shell. Embedded `:`/`=` are harmless; embedded `~/<path>` is harmless. But the strict-mode fail-fast principle suggests the allowlist should be tighter (no `,` if not needed, no leading `~`). The bigger issue is that `programArgs` can have whitespace including newlines (`\s` matches `\n`), so a malicious agent record (set by an attacker via `updateAgentById` with insufficient auth) could embed `\n` and inject a second shell command that runs after `unset CLAUDECODE; claude\n<malicious>` reaches the shell.
- **Impact**: Newline injection into shell command construction at wakeAgent:1865.
- **Recommendation**: Replace `\s` with explicit single-space, drop characters not strictly required, and forbid newline/`\r`/`\t` explicitly.

### SVC2-MAJ-04: `discoverLocalSessions` builds tmux command with template literal — relies on registry trust
- **File**: `services/agents-core-service.ts:280` (`tmux list-panes -t "${tmuxSessionName}" -F "#{pane_current_command}" 2>/dev/null`)
- **Description**: The `tmuxSessionName` flows from `getPaneCommand(tmuxSessionName)` which is called for sessions discovered via runtime listing. Session names should match `^[a-zA-Z0-9_@.-]+$` per CLAUDE.md, but there is no enforcement at this call site. If a malicious tmux session existed locally with a name containing `"; rm -rf /; "`, the unquoted interpolation would be exploitable. tmux session creation API (sessions-service.ts:529, 886, agents-core-service.ts) does enforce the regex, but `restoreSessions` (sessions-service.ts:1010+) uses persisted-session names without re-validating, so a corrupted persistence file would leak to this path.
- **Impact**: Defense-in-depth gap; not directly exploitable today.
- **Recommendation**: Use `execFile` (no shell) like the rest of the file does (lines 324, 352). Also validate session-name regex in `restoreSessions`.

### SVC2-MAJ-05: `agents-core-service.updateAgentById` swallows Change* failures
- **File**: `services/agents-core-service.ts:780-857` (ChangeTitle, ChangeName, ChangeFolder, ChangeAvatar, ChangeCLIArgs blocks)
- **Description**: Each Change* call is wrapped in `try/catch { console.warn(...) }`. The swallowed failure is logged to console but the PATCH still returns 200 OK with a stale agent record (the simple-fields path already succeeded). Only `ChangeClient` failures are promoted (per BUG-003 fix at line 891-911). The asymmetry means a failed `ChangeTitle` (e.g. R9.13 role-plugin missing rejection) becomes invisible to the UI, the UI shows the title was applied, but the registry rejects.
- **Impact**: Same root cause as the BUG-003 incident the comment mentions: silent failures cascade into UI/registry desync that takes hours to debug.
- **Recommendation**: Replace each `try/catch console.warn` with `if (!result.success) return { error, status }` like the ChangeClient block. Or aggregate failures into the `warnings` side-channel and surface them in the response body.

### SVC2-MAJ-06: `agents-messaging-service.sendMessage` trusts agentId from path; no auth match check
- **File**: `services/agents-messaging-service.ts:239-264` and `forwardMessage:339-364`
- **Description**: The `agentId` parameter (the URL `/api/agents/:id/messages`) becomes both `from` (line 248) and `senderAgentId` (line 254). There is no proof that the calling auth context corresponds to this agentId. The `skipGraphCheck: false` (line 257) is correct, but the graph check uses the spoofed sender's registry title.
- **Impact**: Sender-impersonation as in SVC2-CRIT-03; the path-id is the only identity signal.
- **Recommendation**: Take `authContext` and verify `authContext.agentId === agentId` before delegating to `SendMessage`. Fast-fail on mismatch with HTTP 403.

### SVC2-MAJ-07: `groups-service` has no auth on any mutation
- **File**: `services/groups-service.ts:56-194` (createNewGroup, updateGroupById, deleteGroupById, subscribeAgent, unsubscribeAgent)
- **Description**: None of the mutation functions accept an authContext or perform any role check. Compared to teams-service which at least uses `requestingAgentId` (insufficient but present), groups-service has nothing.
- **Impact**: Any caller passing the structural credential gate can create / delete / modify any group and silently subscribe arbitrary agents — those agents will then receive broadcast notifications via `notifyAgent` in `notifyGroupSubscribers`.
- **Recommendation**: Add `authContext: AuthContext` to every mutation function. A minimum invariant: only the creator agentId or system-owner can update/delete a group. Group creation should be allowed for any authenticated agent or system-owner.

### SVC2-MAJ-08: `groups-service.notifyGroupSubscribers` allows any caller to broadcast notifications
- **File**: `services/groups-service.ts:214-...`
- **Description**: Sends `notifyAgent` to every subscriber of a group. No auth, no rate limit, no sender identity check. The `message` parameter is interpolated into the notification subject — and `notifyAgent` ultimately goes through tmux send-keys for the push notification. Combined with subscribers being attacker-controllable (SVC2-MAJ-07), the attacker can push arbitrary text to any agent's tmux pane via the official "team meeting starting" notification UI surface.
- **Impact**: Notification spoofing + amplification.
- **Recommendation**: Same as SVC2-MAJ-07 (add auth). Additionally rate-limit per-caller.

### SVC2-MAJ-09: `creation-helper-service.sendMessage` writes to a privileged tmux session with no auth in service
- **File**: `services/creation-helper-service.ts:734-774`
- **Description**: The function writes user-controlled text via `runtime.sendKeys(SESSION_NAME, sanitized, { literal: true, enter: true })` to a long-running Haephestos session that has elevated permissions (`--permission-mode acceptEdits` per createCreationHelper:602). The auth check exists only in the route handler (`app/api/agents/creation-helper/chat/route.ts:14-17`). If a different caller (e.g. a future internal service) invokes this directly, no auth is enforced. `sanitizeInput` (line 223-228) is good for control chars but does NOT prevent injection of CLI commands into the slash-prompt-aware Claude session — e.g. a message starting with `/init` or `/exit` will be interpreted as a Claude Code slash command.
- **Impact**: If the route auth is ever bypassed (AUTH-CRIT-01 from round 1 is exactly this kind of bypass), the attacker drives a session that is allowed to edit files — including AI Maestro source code.
- **Recommendation**: Add `authContext` parameter + `if (!authContext?.isSystemOwner) reject`. Sanitize input to prevent leading-`/` slash-command injection. Consider running the creation helper in `bypassPermissions: false` mode by default and prompting for elevation per-action.

### SVC2-MAJ-10: `teams-service.deleteTeamById` is marked @deprecated but kept callable; password check covers manager-spoofing
- **File**: `services/teams-service.ts:492-589`
- **Description**: The function is marked deprecated (line 488 doc) but still exported. It does enforce a governance password when present, with rate-limiting (line 519-528). The `requestingAgentId` parameter, however, comes from the body and is used only when no password is provided to satisfy the "Agent identity required" branch (line 533). Combined with the password-bypass `team.type === 'closed' && team.chiefOfStaffId && !requestingAgentId && !password` check, an attacker who has neither password nor agent identity simply omits both fields and gets the `requestingAgentId === undefined` branch which evaluates to "system owner allowed" — but only if `team.chiefOfStaffId` is null. For closed teams without a COS this is a delete-without-password vector.
- **Impact**: Closed teams that were transiently created without COS (rare but possible during the 2026-04-30 SCEN-005.03 race) can be deleted without password.
- **Recommendation**: Remove `@deprecated` callers and delete the function (the comment claims callers have migrated). Or tighten: when `passwordHash` is set, password is mandatory regardless of team shape.

### SVC2-MAJ-11: `teams-service` ACL relies on caller-supplied `requestingAgentId`
- **File**: `services/teams-service.ts:350-1154` (multiple functions)
- **Description**: Almost every team operation takes a `requestingAgentId` as either an argument or a body field. This value is never cross-validated against an auth context. `checkTeamAccess` at line 363/396/505/690/etc. is only as strong as the trustworthiness of `requestingAgentId`.
- **Impact**: Combined with SRV-CRIT-02 (X-Forwarded-From bypass) or any future header-spoofing surface, an attacker spoofs `requestingAgentId` to claim manager-level authority and reads/writes any closed team.
- **Recommendation**: Replace the per-function `requestingAgentId` parameter with `authContext: AuthContext`. Derive the agent identity from authContext only. Reject if the body still contains a `requestingAgentId` that mismatches the verified identity.

### SVC2-MAJ-12: `headless-router` mutation routes call services without authenticateAgent
- **File**: `services/headless-router.ts:884-900` (sessions sub-routes), 631-651 (sessions/[id]/command), 822-823 (normalize-hosts)
- **Description**: Several POST/PATCH/DELETE handlers do not call `authenticateAgent` even though they mutate state. The structural gate at line 3274-3284 is not a substitute for token verification — it's a "401 if no header at all" check, with the regex at line 3250 trivially satisfiable by any 10+ character string starting with one of the known prefixes. Compare with the wake/hibernate routes (884-913) which DO authenticate properly.
- **Impact**: SVC2-CRIT-01, SVC2-CRIT-02 are concrete instances; this is the underlying pattern.
- **Recommendation**: Add a defensive linter or grep-able invariant: every mutation handler must contain `authenticateAgent(`. Even a project-scoped grep can catch new violations.

### SVC2-MAJ-13: `headless-router` _headlessHasCredential gate accepts any well-formed bearer/cookie regardless of validity
- **File**: `services/headless-router.ts:3246-3258`
- **Description**: The regex `/^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{10,}$/` accepts any 10+-character payload with the right prefix — no actual signature/token check. The cookie regex `aim_session=[A-Za-z0-9_+/=\-]+` is even looser (1+ characters). The comment at line 3230-3234 acknowledges this is "structural" defense-in-depth — but its limit is misleading because individual route handlers below treat the gate's pass as "credentials present and valid", not "credentials present in some form".
- **Impact**: The gate creates a false sense of security in route handlers that subsequently forget to call authenticateAgent.
- **Recommendation**: Inline-validate in the gate: parse the bearer token / cookie and check it matches a known live token before passing through. Or, more simply, refactor every mutation route to call authenticateAgent unconditionally and rely on the per-route check, then drop the structural gate (it's protecting only the unauthenticated read-only routes that arguably should not be reachable anyway).

### SVC2-MAJ-14: `role-plugin-service.migrateDefaultPluginSettings` shells out via `execSync`
- **File**: `services/role-plugin-service.ts:988-1000`
- **Description**: Two `execSync` calls with literal command strings. Inputs are constants, no user data flows in. Not directly exploitable. However, the file uses `execFileAsync` everywhere else, so the pattern is inconsistent and a future maintainer might pass user data into these calls.
- **Impact**: None today; potential foot-gun.
- **Recommendation**: Replace with `execFileAsync('claude', ['plugin', 'marketplace', 'remove', '23blocks-OS/ai-maestro-plugins'], ...)`.

### SVC2-MAJ-15: `plugin-storage-service.removeConvertedPlugin` accepts pluginName with no validation
- **File**: `services/plugin-storage-service.ts:413-447`
- **Description**: `pluginName` flows into `path.join(...)` repeatedly. If a caller passes `../../../etc`, the joined paths could traverse outside the role-plugins / custom-plugins containers. Each `existsSync(...)` check before `rm` provides some protection — the path must resolve to an existing directory. But an attacker who can plant a directory at e.g. `~/agents/role-plugins/marketplace-codex/../../../tmp/foo` and then call `removeConvertedPlugin('../../../tmp/foo')` could cause directories outside the marketplace tree to be deleted.
- **Impact**: Defense-in-depth gap; not directly exploitable unless an attacker already has filesystem write authority.
- **Recommendation**: Validate `pluginName` against `/^[a-zA-Z0-9_-]+$/` at function entry; resolve the join target to absolute path and assert it's under the expected container before `rm`.

### SVC2-MAJ-16: `cross-client-conversion-service.convertElements` accepts arbitrary source paths
- **File**: `services/cross-client-conversion-service.ts:26-66`
- **Description**: The `source` parameter can be a GitHub URL or a local path (`resolveHomePath(source)` at line 47). If the caller passes an arbitrary local path the converter will read from there. Combined with `targetClient` and a `projectDir` of the attacker's choosing, this becomes an arbitrary file copy primitive.
- **Impact**: With insufficient auth at the route layer, an attacker can copy contents of any readable directory into a target dir they control. The route SHOULD gate this behind manager auth.
- **Recommendation**: Add `authContext` and require `isSystemOwner` for non-GitHub-URL sources, OR restrict local source to paths under the marketplaces/cache.

### SVC2-MAJ-17: `agents-core-service.sendAgentSessionCommand` requireIdle is bypassable per-request
- **File**: `services/agents-core-service.ts:1391`
- **Description**: `requireIdle` defaults to true but the caller can pass `requireIdle: false` in the body to bypass the idle gate. The idle gate is the only flood/concurrency protection. Combined with SVC2-CRIT-02, an attacker can flood a session with rapid-fire commands.
- **Impact**: Activity-flood / DoS on a target agent.
- **Recommendation**: Remove the body-controllable `requireIdle` flag; make it always-on except when called from authenticated server-internal paths.

### SVC2-MAJ-18: `agents-messaging-service.addAMPAddressToAgent` permits any caller to claim AMP addresses
- **File**: `services/agents-messaging-service.ts:389-433`
- **Description**: Adds an AMP address to an agent's record. No auth context, no proof the caller controls the target agentId. With registration-grade write access (passing the structural gate), an attacker can hijack AMP addressing for any agent.
- **Impact**: Email/AMP-address spoofing of legitimate agents.
- **Recommendation**: Add `authContext` parameter, require `authContext.agentId === agentId || authContext.isSystemOwner`.

### SVC2-MAJ-19: `send-message-service` G06 graph check is fail-OPEN on lazy-import error
- **File**: `services/send-message-service.ts:181-184`
- **Description**: `try { ... validateMessageRoute ... } catch { ops.push('G06: WARN ...') }` — any throw (Module not found, transient FS error, TypeError from a refactor) silently allows the message past the R6 graph check. R6 is the documented governance gate for which titles can message which.
- **Impact**: Refactor that breaks the import chain → silent governance bypass on every agent-to-agent message until production catches the bug.
- **Recommendation**: Change to fail-CLOSED: `result.error = 'Communication graph check failed (module unavailable)'; return result`.

### SVC2-MAJ-20: `send-message-service` G07 team isolation is fail-OPEN identically
- **File**: `services/send-message-service.ts:202-204`
- **Description**: Same pattern as MAJ-19 — `try { ... checkMessageAllowed ... } catch { ops.push('G07: WARN ...') }`. The closed-team isolation gate silently passes when the import path fails.
- **Impact**: Cross-team message leakage if message-filter module imports break.
- **Recommendation**: Fail-CLOSED.

### SVC2-MAJ-21: `creation-helper-service.createCreationHelper` runs claude with `acceptEdits` permission mode
- **File**: `services/creation-helper-service.ts:602`
- **Description**: `--permission-mode ${PERMISSION_MODE}` where `PERMISSION_MODE = 'acceptEdits'` (constant, line not shown but inferable). This means Claude inside the helper session bypasses per-tool prompts and silently accepts every Edit/Write. With SVC2-MAJ-09 enabling un-authenticated control of that session (if the route auth is ever bypassed), the attacker can edit any file Claude has access to.
- **Impact**: Combined with SVC2-MAJ-09, an authentication bypass gives the attacker an interactive elevated-edit session.
- **Recommendation**: Default to `default` permission mode. Require explicit user-side confirmation (sudo-mode style) before launching Haephestos with elevated permissions.

### SVC2-MAJ-22: `agents-core-service.linkAgentSession` accepts arbitrary sessionName
- **File**: `services/agents-core-service.ts:1348-1370`
- **Description**: Calls `linkSession(agentId, sessionName, workingDirectory || process.cwd())`. No regex/format validation on `sessionName`. Tmux validates implicitly when the agent next interacts, but the registry record can be polluted with arbitrary strings (newlines, shell metachars) that may break downstream code that templates the name into commands.
- **Impact**: Registry pollution. Combined with SVC2-MAJ-04, possible later command injection.
- **Recommendation**: Validate `sessionName` against `^[a-zA-Z0-9_@.-]+$` at function entry.

---

## Minor findings

### SVC2-MIN-01: `governance-service.setManagerRole` builds systemOwnerAuthContext at every call
- **File**: `services/governance-service.ts:91, 119, 273, 559, etc.`
- **Description**: Many callers construct `{ isSystemOwner: true as const }` inline. Should use a shared constant or `buildSystemAuthContext('reason')` helper for consistency and traceability.
- **Recommendation**: Standardize on `buildSystemAuthContext('governance-set-manager')` from `@/lib/agent-auth`.

### SVC2-MIN-02: `governance-service.getReachableAgents` cache eviction is O(n) on every miss
- **File**: `services/governance-service.ts:233-240`
- **Description**: After every cache miss the for-loop iterates the entire map to evict expired entries. For large maps this is O(n) per query. The 1000-entry size cap prevents unbounded growth but the eviction cost remains.
- **Recommendation**: Switch to a TTL-based LRU or evict only when size exceeds threshold.

### SVC2-MIN-03: `sessions-service.fetchLocalSessions` uses execAsync (shell) for docker ps
- **File**: `services/sessions-service.ts:280`
- **Description**: Inputs are constant; no shell-injection risk. But the file uses `execFile` elsewhere; this asymmetry is a foot-gun for future maintainers.
- **Recommendation**: Convert to `execFileAsync('docker', ['ps', '--filter', 'name=aim-', ...])`.

### SVC2-MIN-04: `sessions-service.deletePersistedSession` returns 500 even on missing session
- **File**: `services/sessions-service.ts:1054-1063`
- **Description**: `unpersistSession` returns false in two cases: ENOENT (no such session) and IO error. The handler maps both to `error: 'Failed to delete session', status: 500` — should be 404 for ENOENT.
- **Recommendation**: Distinguish in `unpersistSession` between not-found and IO failure.

### SVC2-MIN-05: `sessions-service.cachedSessions` cross-request mutability
- **File**: `services/sessions-service.ts:80-84`
- **Description**: `cachedSessions: Session[] | null` is module-global. If one request mutates the returned array (unintentional but possible in TypeScript), the next request sees the mutation. The Session interface has fields like `status` that are exposed — mutation would corrupt subsequent reads.
- **Recommendation**: Either return a deep clone from the cache, or use `Object.freeze` on each cached entry.

### SVC2-MIN-06: `agents-core-service.registerAgent` falls back to `process.cwd()` for workingDirectory
- **File**: `services/agents-core-service.ts:987, 1006, 1020`
- **Description**: Three different `process.cwd()` fallbacks. CLAUDE.md explicitly warns: "NEVER fall back to process.cwd() — that would put agents in the AI Maestro source folder." `sessions-service.createSession` carefully avoids this; `registerAgent` does it three times.
- **Recommendation**: Use `path.join(os.homedir(), 'agents', agentName)` like createSession does.

### SVC2-MIN-07: `agents-core-service.updateAgentById` ChangeClient warnings is hard-coded empty
- **File**: `services/agents-core-service.ts:903`
- **Description**: `sideChannel.warnings = []` is a placeholder for a future P0.2 follow-up. Documented in the comment, but the placeholder may stay around forever.
- **Recommendation**: Remove the placeholder until ChangeResult actually carries a warnings array.

### SVC2-MIN-08: `teams-service.createNewTeam` auto-COS folder creation has no rollback
- **File**: `services/teams-service.ts:235-258`
- **Description**: If `mkdir(cosWorkDir, ...)` succeeds but `createCosAgent` fails, the empty directory is left behind in `~/agents/cos-<teamslug>/`. No cleanup.
- **Recommendation**: Wrap in try/catch with rmdir-on-failure, or use a defer pattern.

### SVC2-MIN-09: `teams-service.notifyTeamAgents` does not rate-limit
- **File**: `services/teams-service.ts:1041-1086`
- **Description**: Sends `notifyAgent` to every agentId in parallel. With dozens of agentIds, this floods the notification channel.
- **Recommendation**: Cap fan-out or rate-limit per-caller.

### SVC2-MIN-10: `groups-service.notifyGroupSubscribers` lacks notification ID dedup
- **File**: `services/groups-service.ts:214+`
- **Description**: Like teams-service, no per-call rate limiting and no notification dedup.
- **Recommendation**: Same as SVC2-MIN-09.

### SVC2-MIN-11: `creation-helper-service.captureResponse` polls without backoff
- **File**: `services/creation-helper-service.ts:782+`
- **Description**: The doc says "no internal polling — UI polls". Fine for the service. But the route handler will be called once per UI poll interval. No rate-limit on the endpoint.
- **Recommendation**: Document the expected poll interval and rate-limit the route.

### SVC2-MIN-12: `creation-helper-service.sanitizeInput` does not prevent slash-command injection
- **File**: `services/creation-helper-service.ts:223-228`
- **Description**: Strips control chars and bidi, but `/init`, `/exit`, `/permissions` etc. are still passed through as the first chars — Claude Code interprets them as slash commands.
- **Recommendation**: Strip leading `/` characters from sanitized text, or prefix all messages with a non-slash character like `>`.

### SVC2-MIN-13: `headless-router._headlessHasCredential` regex permits `aim_session=` empty cookie
- **File**: `services/headless-router.ts:3248`
- **Description**: The regex requires `+` (1 or more chars after `=`) so it does NOT match empty values. But consider `aim_session=---` — three dashes pass the regex, and the cookie body is meaningless. Same applies to bearer tokens of length exactly 10.
- **Recommendation**: Tighten regex or replace with semantic validation.

### SVC2-MIN-14: `role-plugin-service` constants computed at module load
- **File**: `services/role-plugin-service.ts:62-73`
- **Description**: `HOME = homedir()` and derived paths are captured at module-load time. If `HOME` ever changes between module load and call (rare but possible in tests), the captured paths are stale.
- **Recommendation**: Compute lazily inside the functions that need the path.

### SVC2-MIN-15: `role-plugin-service` skill content embedded in source as multi-kilobyte template literals
- **File**: `services/role-plugin-service.ts:88+ (AIM_GOVERNANCE_RULES_SKILL)`
- **Description**: Maintainability — every change to governance rules requires editing source code.
- **Recommendation**: Move to `lib/templates/aim-governance-rules.skill.md` and `await readFile` it on demand.

### SVC2-MIN-16: `plugin-storage-service.findSourcePluginDir` uses alphabetical sort for "latest version"
- **File**: `services/plugin-storage-service.ts:486-487`
- **Description**: `versionDirs.sort((a, b) => b.name.localeCompare(a.name))` is wrong for semver — `0.10.0` sorts before `0.9.0`. Comment says "Pick latest (alphabetically last for semver)" but the result is alphabetic, not semver-correct.
- **Recommendation**: Use the `semver` package (already imported by other services).

### SVC2-MIN-17: `cross-client-conversion-service.convertElements` does not clean tempDir on early throw
- **File**: `services/cross-client-conversion-service.ts:50-65`
- **Description**: `try { ... } finally { if (tempDir) await cleanupTempDir(tempDir) }` is correct on success, but if the `convert(...)` call throws, the `finally` runs the cleanup. Looks correct on inspection — confirming this is fine.
- **Recommendation**: No action; this minor was a false alarm under closer reading. (Kept here for the auditor record per the rule's no-speculate clause.)

### SVC2-MIN-18: `agent-local-config-service` reads userGlobalSettings without redaction
- **File**: `services/agent-local-config-service.ts:90`
- **Description**: Returns the raw JSON of `~/.claude/settings.json` to the caller. The file may contain auth tokens, API keys, or other sensitive values.
- **Recommendation**: Filter known-sensitive keys (`apiKey`, `token`, `password`, `secret`, etc.) before returning.

### SVC2-MIN-19: `agents-messaging-service.federatedEmailLookup` uses 5s timeout per host without cap on host count
- **File**: `services/agents-messaging-service.ts:107+`
- **Description**: Iterates all known hosts in parallel. Number of hosts is operator-controlled (good) but log accumulates per host.
- **Recommendation**: Cap concurrency at e.g. 10 and short-circuit on first match for single-address lookups.

### SVC2-MIN-20: `headless-router` whitelist regexes don't include trailing $ on bare paths
- **File**: `services/headless-router.ts:3236-3243`
- **Description**: `/^\/api\/auth\/login(\/|$)/` permits `/api/auth/login/anything` to pass the structural gate. Combined with how Next.js dispatches sub-paths, an attacker who registers `/api/auth/login/extra` (impossible without code change, but Spring-style) would get the bypass. Defense-in-depth concern only.
- **Recommendation**: Use `(\/?)$/` to disallow path suffixes.

---

## Investigation incomplete

- **`amp-service.ts` lines 850-1280**: did not audit beyond signature verification. Routing path may have additional gaps; needs deeper read.
- **`agents-core-service.ts:2107-2200`** (`getStartupInfo`, `proxyHealthCheck`): not audited in detail.
- **Per-route auth in headless-router for `groups`, `teams/[id]/tasks`, `teams/[id]/documents`**: spot-checked, but not exhaustively. The path `/api/groups/*` may not call `authenticateAgent` at all (would amplify SVC2-MAJ-07/08 from a service-layer gap into a fully reachable bug). Needs route-level grep.
- **`role-plugin-service.ensureMarketplace` / `installPluginLocally`**: auth boundary not traced — these may be invoked from element-management-service.ts (round 1) with verified authContext, or directly from the route layer without it.
- **`creation-helper-service.heartbeatCreationHelper` / `getCreationHelperStatus`**: confirmation that read-only operations don't leak privileged state was not done.
