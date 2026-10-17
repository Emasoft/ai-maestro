---
trdd-id: 41M8XTVK
title: The kill switch counts expired sessions and idle pollers as attacks
column: todo
status: tasked
created: 2026-10-16T21:38:53+0200
updated: 2026-10-17T07:44:15+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: manager
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-16T21:38:53+0200
priority: 1
relevant: [TRDD-8J8J174D]
---

# The kill switch counts expired sessions and idle pollers as attacks

## Problem

lib/route-auth.ts calls recordAuthFailure() at five sites (lines 88, 116, 145, 167, 230); lib/kill-switch.ts:95-109 locks the whole system after maxConsecutiveAuthFailures (default 20, lib/security-config.ts:116) consecutive failures, and recordAuthSuccess resets the shared counter. So an expired-but-once-valid session cookie, or any unauthenticated request reaching an owner-gated handler, counts as an attack. Found while making toml-preview owner-only (TRDD-8J8J174D, 5baa5b98d): its 5 s pollers would have accumulated toward lockdown from a tab left open past session expiry; 70297fe44 stops those pollers on 401/403, which treats the symptom in four clients only.

## Not yet established (read before designing)

- Whether any OTHER dashboard poller hits an owner-gated route (the creation-helper sweep was the only one done).
- Whether a cookie-shaped header with a bogus value passes middleware.ts's presence-only check and reaches a handler; if so, ~20 requests from anyone who can reach the port may lock the system (a remote denial-of-service lever).
- What a lockdown blocks (isLockedDown callers) and what status it answers (a 403 would also permanently stop the new pollers until reload).

## Options

Do not count a session cookie that once was valid but expired; count per source instead of globally; count only password and bearer-token failures, not cookie absence.

## Acceptance

- [x] The three open questions above answered with file:line
- [ ] A decided counting rule, tested: an expired session polling does not reach lockdown; a brute-force of the password still does
- [ ] Neuter recorded
- [x] Measured, not assumed: a bogus cookie-shaped header against an owner-gated route from a non-owner — does it reach a handler and increment the counter? (the remote-lever question)
- [x] Lockdown status code read; decided whether a lockdown 403 may permanently stop the four pollers 70297fe44 changed, or they must resume
- [x] Sweep: every dashboard poller of an owner-gated route listed with file:line
- [x] The expired-cookie path read end to end: which branch of authenticateFromRequest it takes and which recordAuthFailure line it reaches (route-auth.ts:167 assumed, not read)

## Approval log

- 2026-10-16T21:38:53+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-16T21:39:59+0200 — column → todo by main-agent@ai-maestro. possible remote denial-of-service lever; not a deferral

## Findings

2026-10-16 — FINDINGS, read from code only (no server started, no request sent). Worker report reports/41m8xtvk/20261016_215447+0200-killswitch-investigation.md (gitignored); the items marked VERIFIED were re-read by main-agent.
- REMOTE LEVER (code path, not exercised): middleware.ts:93-104 passes any `aim_session=<anything>` cookie and any `Bearer aim_tk_`+10 chars; the route helper then fails authentication and calls recordAuthFailure (route-auth.ts:88/116/145/167/230 by helper). The counter is ONE global per process (globalThis.__aiMaestroKillSwitch), no per-source key. So ~20 such requests lock the system. Who can send them: any local process and any tailnet device (server.mjs:1635-1658, isAllowedSource), not the open LAN or internet.
- WHAT A LOCKDOWN BLOCKS: every non-GET through route-auth helpers answers 503 kill_switch_active BEFORE authentication, so valid owner and agent writes on those routes are refused too (VERIFIED lib/route-auth.ts:42-50); login, webauthn, dev-token and sudo-password refuse with 503; routes that call authenticateFromRequest directly (about half of app/api) and the WebSocket terminal are NOT blocked; GETs are not blocked but still count failures. Lasts 30 min and is persisted to kill-switch-lockdown.json, so a restart does not end it.
- THE MANUAL RESET IS UNREACHABLE during lockdown (VERIFIED): POST /api/settings/security/status action reset-kill-switch runs enforceSystemOwner, whose checkWriteBlock answers 503 first (status/route.ts:50-60). The owner also cannot log in. Only waiting 30 min ends it.
- RE-LOCK LOOP (VERIFIED lib/kill-switch.ts:118-127): on expiry the counter is deliberately kept at >= 20, so the next failure — e.g. one stale poll — re-locks for another 30 min unless a successful helper-authenticated call happens first.
- EXPIRED COOKIE: session-auth.ts validateSession deletes the expired record and returns false; authenticateAgent Case 1 returns 401; the helper counts it. A server restart empties the session map, so every open tab's next helper poll counts at once.
- POLLERS still counting and not stopping on 401/403 (30 s unless noted): AgentSubconsciousIndicator (per indicator), SubconsciousStatus, RotatorTickNotBeatingBanner, RotatorReauthBanner, TmuxKeychainAlarmBanner, SecuritySection, useAgentLocalConfig (4 s), AgentCreationHelper session (1 s, up to 30 s). LoginGate polls /api/auth/session every 30 s and swaps to the login screen on failure, which bounds a single tab. Sweep not exhaustive (useGovernance, useRestartQueue, TerminalContext, lib client code unchecked).
- RESETS: recordAuthSuccess is called only by the five route-auth helpers and four auth routes; agent AMP traffic mostly uses authenticateFromRequest directly, so running agents do not keep the counter at zero.
- 2026-10-17T07:40:50+0200 — REMOTE LEVER MEASURED in-process (scratch test scripts_dev/41m8xtvk/bogus-cookie.test.ts, gitignored; temp HOME, real ~/.aimaestro untouched, nothing sent to the live server; rerun by main-agent, same output). MEASURED: middleware passes Cookie aim_session=bogus123 (no cookie: 401); the owner-gated GET /api/agents/creation-helper/response answers 401 and adds 1 to the global counter per request; lockdown at the 20th failure under the DEFAULT threshold; each further failure during lockdown re-arms it (activatedCount 1 to 7 over calls 20-26), so one request at a time keeps the system locked indefinitely; duration about 30 min (lockdownUntil minus lastFailureAt = 1,800,016 ms); during lockdown GET answers 401 and a non-GET through enforceSystemOwner answers 503 kill_switch_active; the lockdown is persisted to the state dir. INFERRED, not exercised: who can reach it (server.mjs isAllowedSource was bypassed; code says local processes and tailnet), the live host's configured threshold (encrypted security config not read), and that server.mjs and the Next routes share one counter in production (one process). The scratch test's own pass asserts only the HOME redirect, so it is not evidence; its logged lines are.
- 2026-10-17T07:40:50+0200 — POLLER SWEEP (worker report reports/41m8xtvk/20261017_073948+0200-owner-gated-poller-sweep.md, gitignored; 3 rows spot-checked by main-agent). Counting helpers: requireAuth, requireAuthAsync, enforceAuth, enforceSystemOwner (enforceMaestro alias), requireUser. 15 counting pollers; 9 do NOT stop on 401/403: AgentSubconsciousIndicator.tsx:69 (30 s), SubconsciousStatus.tsx:51 (30 s), RotatorTickNotBeatingBanner.tsx:45 (30 s), RotatorReauthBanner.tsx:62 (30 s), TmuxKeychainAlarmBanner.tsx:37 (30 s), settings/SecuritySection.tsx:406 (30 s), hooks/useAgentLocalConfig.ts:56 (4 s), AgentCreationHelper.tsx:221 (1 s, bounded 30 s, component currently unused), plugin-builder/BuildAction.tsx:194 (3 s, stops after 5 failures). The 6 others stop. CORRECTION to the 2026-10-16 list: LoginGate's /api/auth/session uses no counting helper, so it cannot trip the switch; useGovernance, useRestartQueue and TerminalContext are not counting pollers (useRestartQueue retries a non-counting restart route every 1 s, worth watching if that route gains enforceAuth).
- 2026-10-17T07:44:15+0200 — DESIGN CHECKS (read-only measure fork + adversarial review; nothing written). (1) Every credential the five route-auth helpers accept is 256-bit random or a signed JWT: aim_session (lib/session-auth.ts:121, SESSION_TOKEN_BYTES=32 :34), aim_tk_ (lib/aid-token.ts:372/:423, 32 bytes :77), mst_ (lib/session-secret.ts:40), amp_live_sk_/amp_test_sk_ (lib/amp-auth.ts:147, KEY_LENGTH=32 :25), IBCT via requireAuthAsync only; X-Agent-Id alone and no credential both 401; the dev token never reaches a helper. No helper checks a password or sudo. So helper failures are not a brute-force signal. (2) The four auth routes count on their own: login :85/:97, dev-token :135/:156/:172, sudo-password :195/:184, webauthn :146/:124. (3) No test asserts that a helper counts, and no dedicated kill-switch test exists. (4) Headless login (services/headless-router.ts ~:4366-4375) never calls recordAuthFailure: in headless mode a password brute-force is rate-limited, not locked. (5) Review findings the design must absorb: removing only the failure counts leaves helper SUCCESSES resetting the shared counter, so an open tab clears password failures every 30 s and a password brute-force runs unchecked; the change also does NOT close the remote lockout (20 wrong passwords to login still lock, and it was not measured whether login counts while already locked); and token scanning would leave no trace unless a non-locking signal replaces the count. REVISED DESIGN awaiting the owner: helpers neither count failures nor reset the counter (only the four auth routes do both); each helper failure feeds a non-locking counter shown on the security status endpoint; tests: 25 bogus cookies never lock, a helper success between password failures does not reset, 20 wrong passwords still lock (positive control, full mode), neuter recorded. Frontmatter says min-approval-requirement manager while the mandate line says none; left for the owner to settle.
