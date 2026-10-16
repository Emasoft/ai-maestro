---
trdd-id: 41M8XTVK
title: The kill switch counts expired sessions and idle pollers as attacks
column: todo
status: tasked
created: 2026-10-16T21:38:53+0200
updated: 2026-10-16T21:39:59+0200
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

- [ ] The three open questions above answered with file:line
- [ ] A decided counting rule, tested: an expired session polling does not reach lockdown; a brute-force of the password still does
- [ ] Neuter recorded
- [ ] Measured, not assumed: a bogus cookie-shaped header against an owner-gated route from a non-owner — does it reach a handler and increment the counter? (the remote-lever question)
- [ ] Lockdown status code read; decided whether a lockdown 403 may permanently stop the four pollers 70297fe44 changed, or they must resume
- [ ] Sweep: every dashboard poller of an owner-gated route listed with file:line
- [ ] The expired-cookie path read end to end: which branch of authenticateFromRequest it takes and which recordAuthFailure line it reaches (route-auth.ts:167 assumed, not read)

## Approval log

- 2026-10-16T21:38:53+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-16T21:39:59+0200 — column → todo by main-agent@ai-maestro. possible remote denial-of-service lever; not a deferral
