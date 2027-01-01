# TRDD-41M8XTVK investigation (read-only)

All line numbers READ this session unless marked INFERRED.

## Q1 remote lever
- middleware.ts:93-100 (hasCredential): cookie passes if `/(^|;\s*)aim_session=[A-Za-z0-9_+/=\-]+/` matches, so `Cookie: aim_session=garbage` passes. Bearer passes if `^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{10,}$`, so `aim_tk_`+30 chars passes (middleware.ts:101-104). The file header says it is structural only (middleware.ts:1-25). Whitelisted paths need no credential at all, but those handlers do not call recordAuthFailure.
- Cookie path: lib/agent-auth.ts authenticateAgent Case 1 (authHeader and X-Agent-Id null): extractSessionFromCookie (session-auth.ts:271) -> validateSessionWithUser invalid -> falls through to a 401 ("Authentication required", or "first_run_required" when no password is set; both are errors, both counted).
- Bearer path: Case 3a, validateGovernanceToken returns null -> `Invalid or expired governance token` 401 (agent-auth.ts, Case 3a).
- Counter line reached = whichever helper the route uses: requireAuth route-auth.ts:88, requireAuthAsync :116, enforceAuth :145, enforceSystemOwner :167 (enforceMaestro :197 delegates to it), requireUser :230. An owner-gated route (enforceSystemOwner/enforceMaestro, e.g. GET /api/settings/security/status) hits :167. The bogus-credential request never reaches the owner check, it is rejected at the authentication step.
- Counter is GLOBAL, one per process: `state` in kill-switch.ts, stored on globalThis.__aiMaestroKillSwitch. No per-source key, not even per-endpoint. Threshold 20 (security-config.ts:116), lockout 30 min.
- Yes: any peer that can open a TCP connection can send 20 such requests (no sleep needed, no rate limit on these routes was seen in route-auth.ts) and lock the system. Only a successful auth call in between would reset it.
- Who can reach the port: server.mjs:1635-1658. Default bind is 127.0.0.1 (no filter). If Tailscale is detected and HOSTNAME is local, bind is `::` with `server.on('connection')` destroying any socket where `isAllowedSource` is false. isAllowedSource (lib/tailscale-detect.mjs:37-47) admits only 127.0.0.1, ::1 (and ::ffff: forms), the Tailscale CGNAT v4 range and the Tailscale ULA v6. So the lever is available to any local process and any device on the tailnet, NOT the open internet/LAN. "Unauthenticated" there means "no valid credential", not "arbitrary stranger". (isAllowedSource ranges: regex constants not re-read here, INFERRED from the names TAILSCALE_CGNAT_V4 / TAILSCALE_ULA_V6.)

## Q2 expired cookie
Cookie `aim_session=<once valid>` -> middleware passes (structural) -> route helper -> authenticateAgent Case 1 -> session-auth.ts:160-174 validateSession: record found but `Date.now() > expires_at` -> sessions.delete, return false -> validateSessionWithUser (:192) returns {valid:false} -> agent-auth falls to the generic 401 -> the helper's recordAuthFailure (:88/:116/:145/:167/:230 by route). Sessions also vanish on server restart (in-memory map, session-auth.ts comment in LoginGate.tsx:120-124), same path. Each expired-cookie poll therefore counts as an attack.

## Q3 lockdown effect
isLockedDown (kill-switch.ts:109-121): true while lockdownUntil in future; when expired it clears lockdown and the file but KEEPS consecutiveFailures (>= 20). Consequence (INFERRED from code, not run): the first auth failure after expiry calls recordAuthFailure with counter already >= 20 and re-locks immediately for another 30 min, unless a success happened first.
Callers:
- route-auth.ts:46 checkWriteBlock, applied in requireAuth, requireAuthAsync, enforceAuth, enforceSystemOwner, requireUser. Only for methods NOT GET/HEAD/OPTIONS. Answer: HTTP 503 `{error:'kill_switch_active', message:'System is in emergency lockdown ...'}`. It runs BEFORE authentication, so valid agent bearer writes and valid owner writes through these helpers are blocked too. Routes that call authenticateFromRequest directly (about 140 of 259 route.ts files do not import route-auth; grep count 118 import it) are NOT blocked by the kill switch.
- GETs are not blocked anywhere in route-auth, and still increment the counter on failure.
- Login: app/api/auth/login/route.ts:37, webauthn/authenticate/route.ts:73, dev-token/route.ts:98,184,213, sudo-password/route.ts:72, headless-router.ts:4366: 503 `{error:'System is in emergency lockdown. Try again later.'}`. So the owner cannot log in or get a new sudo token or dev token during lockdown.
- WebSocket terminal: no kill-switch reference in server.mjs (grep found only fleet-stop "kill-switch" which is the janitor flag, unrelated). Not blocked.
- Middleware: no lockdown check.
- Ending: time (lockoutDurationMinutes 30, security-config.ts:117) or manual reset. Manual reset is POST /api/settings/security/status action reset-kill-switch, which calls enforceSystemOwner (status/route.ts), whose checkWriteBlock refuses POST with 503 while locked. So the documented manual reset is UNREACHABLE during lockdown (INFERRED by reading both files; not exercised). Bug in itself.
- Persistence: persistLockdown (kill-switch.ts:62-77) writes lockdownUntil and activatedCount to `<stateDir>/kill-switch-lockdown.json`; loadPersistedState (:35-48) restores it at module load if still in the future. The failure counter is NOT persisted (resets to 0 on restart), the lockdown is. A pm2 restart does not end a lockdown.

## Q4 pollers (target route uses a recording helper)
Recording routes: requireAuth/enforceAuth/enforceSystemOwner/enforceMaestro/requireUser. Routes using only authenticateFromRequest (chat, agents, messages, teams, tasks, documents, meetings, governance/transfers, ledger-health) do NOT count failures and are excluded.
| file:line | route (helper) | interval | stops on 401/403? |
|---|---|---|---|
| components/AgentSubconsciousIndicator.tsx:53,69 | GET /api/agents/{id}/subconscious (requireAuth) | 30 s, one per mounted indicator | No (!ok throws, interval continues) |
| components/SubconsciousStatus.tsx:34,51 | GET /api/subconscious (requireAuth) | 30 s | No |
| components/RotatorTickNotBeatingBanner.tsx:34,45 | GET /api/oauth-rotator/status (enforceMaestro) | 30 s | No (`if(!ok) return`) |
| components/RotatorReauthBanner.tsx:43,62 | same | 30 s | No |
| components/TmuxKeychainAlarmBanner.tsx:27,37 | GET /api/system/tmux-keychain-alarm (enforceMaestro) | 30 s | No |
| components/settings/SecuritySection.tsx:393,406 | GET /api/settings/security/status (enforceSystemOwner) | 30 s while the section is mounted | No |
| hooks/useAgentLocalConfig.ts:22,56 | GET /api/agents/{id}/local-config (requireAuth, route :23) | 4 s | No (sets error, continues) |
| components/AgentCreationHelper.tsx:224,221 | GET /api/agents/creation-helper/session (enforceSystemOwner) | 1 s, until ready or 30 s timeout | No (`!ok return`) |
| components/AgentCreationHelper.tsx:295-297, 383-385 | GET .../creation-helper/response (enforceSystemOwner) | 0.8 s | YES (clears interval, TRDD-8J8J174D) |
| components/TomlPreviewPanel.tsx:561-564,578 | GET .../creation-helper/toml-preview (enforceSystemOwner) | 5 s | YES |
| components/HaephestosEmbeddedView.tsx:135-136 | POST .../creation-helper/heartbeat (enforceSystemOwner) | 15 s | YES |
| components/HaephestosEmbeddedView.tsx:214-216 | GET .../toml-preview | 5 s | YES |
Not recording (checked): MobileChatView/ChatView (chat), useAgents (/api/agents), MessageCenter/AgentList/page.tsx/zoom (/api/messages), MeetingListView/MeetingRoom (/api/meetings, /api/teams), useTasks, useDocuments, useMeetingMessages, GroupSubscriptionSection GET (/api/groups GET has no helper, only POST uses enforceAuth), DiagnosticsSection (ledger-health), useSessionActivity (/api/sessions/activity no helper), useJsonlSession, LoginGate (/api/auth/session whitelisted, no counting). NOT exhaustively checked: useGovernance (:144-178) targets, useRestartQueue (POST restart), companion/TerminalContext, lib/*.ts client code; INFERRED not significant.
Mitigating: LoginGate.tsx:123-141 polls /api/auth/session every 30 s and flips to the login screen on non-ok, unmounting the above. So after a session expiry, in the worst case (up to 30 s before detection) a single tab with all pollers mounted produces roughly 7 (local-config at 4 s) + 5-6 (30 s pollers) + creation-helper polls, i.e. close to or above 20 only with several tabs/agents (INFERRED arithmetic, not measured). Server restart (sessions map lost) hits every open tab at once, so N tabs multiplies it. The 30 s pollers that never stop on 401 are the persistent risk if a tab survives on a page that is not behind LoginGate (INFERRED).

## Q5 do agents reset the counter?
recordAuthSuccess callers: the five route-auth helpers on success (route-auth.ts:97,125,151,173,236), login/route.ts:90, webauthn/authenticate:124, dev-token:172, sudo-password:184. Only routes importing route-auth (118 of 259 route.ts files) reset it. No agent heartbeat route was found (grep "heartbeat" in app/api: only creation-helper heartbeat and toml-preview, which are owner-only). The core AMP agent routes checked (app/api/v1/route, agents/messages by name list) did not show route-auth imports: app/api/v1 files importing route-auth are only mesh/chat, mesh/chat/history, mesh/humans. Agent chat/messages/teams/tasks routes use authenticateFromRequest directly (no reset). So agent bearer traffic does not continuously reset the counter unless it hits one of the 118 helper routes. The owner's own valid dashboard polling on helper routes (the table above, when logged in) is the real continuous reset, and a burst of 20 bogus requests in milliseconds beats it. Agents running do not protect the system. (Not measured by a live request trace; the v1 route list is INFERRED from grep and ls.)

## Unverified / not run
No server was started, no request issued. Everything above is from reading code.
