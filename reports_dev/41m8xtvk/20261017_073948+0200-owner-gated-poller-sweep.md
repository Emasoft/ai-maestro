# TRDD-41M8XTVK sweep: dashboard pollers of counting (kill-switch) routes

Counting helpers (lib/route-auth.ts call recordAuthFailure): requireAuth :88, requireAuthAsync :116, enforceAuth :145, enforceSystemOwner :167 (enforceMaestro :197 is an alias), requireUser :230. Other recordAuthFailure callers are only login/dev-token/sudo-password/webauthn-authenticate routes (not polled). Routes using only authenticateFromRequest (lib/agent-auth) do NOT count.

Coverage: grep for setInterval|refreshInterval|setTimeout over components hooks contexts app lib (excluding app/api) = 326 lines; 253 outside lib/ (client side), 73 in lib/ (all server-side beat/watchdog timers, no fetch to dashboard routes; rejected). No SWR/EventSource in the client tree. 64 client files have a timer AND a fetch; each was read for its URL.

## Counting pollers (15)

| poller file:line | interval | URL | route file | counting helper | stops on 401/403 |
|---|---|---|---|---|---|
| components/AgentSubconsciousIndicator.tsx:69 (fetch :53) | 30 s | /api/agents/{id}/subconscious | app/api/agents/[id]/subconscious/route.ts | requireAuth | NO (throws, keeps interval) |
| components/SubconsciousStatus.tsx:51 (fetch :34) | 30 s | /api/subconscious | app/api/subconscious/route.ts | requireAuth | NO |
| components/RotatorTickNotBeatingBanner.tsx:45 (fetch :34) | 30 s | /api/oauth-rotator/status | app/api/oauth-rotator/status/route.ts | enforceMaestro | NO (:35 returns silently) |
| components/RotatorReauthBanner.tsx:62 (fetch :43) | 30 s | /api/oauth-rotator/status | same | enforceMaestro | NO (:52 returns silently) |
| components/TmuxKeychainAlarmBanner.tsx:37 (fetch :27) | 30 s | /api/system/tmux-keychain-alarm | app/api/system/tmux-keychain-alarm/route.ts | enforceMaestro | NO |
| components/settings/SecuritySection.tsx:406 (fetch :393) | 30 s | /api/settings/security/status | app/api/settings/security/status/route.ts GET | enforceSystemOwner (:11) | NO |
| hooks/useAgentLocalConfig.ts:56 (fetch :22; interval const :6) | 4 s | /api/agents/{id}/local-config | app/api/agents/[id]/local-config/route.ts | requireAuth | NO (:25 sets error, keeps polling) |
| components/AgentCreationHelper.tsx:221 (fetch :224) | 1 s (STATUS_POLL_INTERVAL :54) | /api/agents/creation-helper/session GET | app/api/agents/creation-helper/session/route.ts GET :59-61 | enforceSystemOwner | NO (:225 returns on !ok); bounded only by 30 s STARTUP_TIMEOUT_MS (:57) |
| components/AgentCreationHelper.tsx:292 (fetch :295) | 800 ms | /api/agents/creation-helper/response | .../response/route.ts :15 | enforceSystemOwner | YES :297 |
| components/AgentCreationHelper.tsx:380 (fetch :383) | 800 ms | same | same | enforceSystemOwner | YES :385 |
| components/HaephestosEmbeddedView.tsx:157 (fetch :135) | 15 s (+backoff retries :151) | /api/agents/creation-helper/heartbeat POST | .../heartbeat/route.ts :24 | enforceSystemOwner | YES :136 |
| components/HaephestosEmbeddedView.tsx:237 (fetch :214) | 5 s | /api/agents/creation-helper/toml-preview | .../toml-preview/route.ts :23 | enforceSystemOwner | YES :216 |
| components/TomlPreviewPanel.tsx:578 (fetch :561) | 5 s | same | same | enforceSystemOwner | YES :564 |
| hooks/useTranscriptExport.ts:159 (fetch :169; interval const :9) | 1 s, max 5 min (:14) | /api/export/jobs/{jobId} | app/api/export/jobs/[jobId]/route.ts GET :21 | enforceAuth | YES, via any !response.ok (:171-175); also bounded 5 min |
| components/plugin-builder/BuildAction.tsx:194/198 (fetch :137) | 3 s recursive setTimeout | /api/plugin-builder/builds/{id} | app/api/plugin-builder/builds/[id]/route.ts GET :39 | enforceAuth | NO immediate stop; stops after 5 consecutive failures (:158,:168,:182). 5 < 20 per run but the counter resets per build, so a stale tab cannot loop forever; still not stop-on-401 |

Stop-on-401/403: 6 yes (rows 9-14, incl. the four from 70297fe44: AgentCreationHelper x2, HaephestosEmbeddedView toml-preview, TomlPreviewPanel; heartbeat and export-jobs stop by earlier code). NOT stopping: 9 (rows 1-8 and BuildAction).

## Discrepancy vs the "already found" list
- LoginGate.tsx:126 (/api/auth/session, 30 s): file:line holds, but app/api/auth/session/route.ts uses lib/session-auth only (no counting helper, never calls recordAuthFailure). It is NOT a kill-switch poller. It does stop: !res.ok sets status 'login' (:132-134), whose effect cleanup clears the interval.
- AgentCreationHelper is imported by no other component (grep): dead code for now.

## Rejected candidates (with reason)
- useGovernance.ts:241 (10 s): URLs /api/governance (no auth call), /api/teams (authenticateFromRequest), /api/governance/transfers (authenticateFromRequest), /api/v1/governance/requests GET (none), /api/agents/{id} (authenticateFromRequest). No counting helper.
- useRestartQueue.ts:188 (1 s, only while queue non-empty): POSTs /api/sessions/{n}/restart, which uses authenticateFromRequest + requireSudoToken (no counting helper). It retries each second on non-ok (:178 only console.error), so worth noting if the restart route ever gains enforceAuth.
- TerminalContext.tsx:99: local idle-state timer, no fetch.
- useAgents.ts:342 (/api/agents, authenticateFromRequest), useSessionActivity.ts:91 (/api/sessions/activity, none), usePaneStatus.ts:67/97 (pane-status, authenticateFromRequest), useHosts (/api/hosts GET ungated, POST gated), useTasks/useDocuments/MeetingListView/MeetingRoom/useMeetingMessages/MessageCenter/MobileMessageCenter/AgentList/app/page.tsx:443/app/zoom (teams, meetings, messages: authenticateFromRequest or none), GroupSubscriptionSection (/api/groups GET ungated; enforceAuth only on POST), ChatView/MobileChatView/HelpPanel (/api/agents/{id}/chat GET uses authenticateFromRequest, enforceAuth only mentioned in a comment), useJsonlSession live tail (sessions-browser routes use no helper), DiagnosticsSection:98 (ledger-health uses authenticateFromRequest), TomlPreview/Haephestos non-poll fetches, app/companion (200 ms local state timer + chat POST), VersionChecker (external URL, one-shot), TerminalView (local timers), ImportAgentDialog/ExportAgentDialog/TransferAgentDialog/DelightfulTransferAnimation/FirstAgentWizard/PasswordDialog/MobileKeyToolbar/GlobalTouchScrollbars (animation/UI timers).
- All 73 lib/ timers: server-side heartbeats/sweeps (janitor-*, fleet-*, oauth-rotator ticks, etc.), no client fetch.
- Verified route classification by reading each route's handler for the GET/POST method actually polled (e.g. settings/security/status GET :11, groups GET :18 ungated).
