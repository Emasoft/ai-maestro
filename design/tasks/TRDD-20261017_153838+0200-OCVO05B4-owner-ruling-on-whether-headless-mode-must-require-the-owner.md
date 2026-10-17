---
trdd-id: OCVO05B4
title: Owner ruling on whether headless mode must require the owner sudo token
column: todo
status: tasked
created: 2026-10-17T15:38:38+0200
updated: 2026-10-17T16:27:22+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: spike
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T15:38:38+0200
---

# Owner ruling on whether headless mode must require the owner sudo token

Full mode requires the system owner to present a fresh X-Sudo-Token (re-entered governance password) on every strict route. In headless mode the in-table paths of the 18 non-delegated strict rows (11 c + 7 b; for DELETE and PATCH /api/agents/[id] only the soft and non-exec halves, the other halves are delegated) never required the owner sudo token (a pre-existing gap; the router says "Headless has no sudo"). TRDD-HGE9T6VT increment A (85d71e123) preserved that by passing the owner through its gate; it did not create it. The routes headless delegates to full-mode handlers DO require the token (tests/unit/headless-hard-delete-requires-sudo.test.ts, cemetery purge). Measure first whether a sudo token can be minted in headless mode: if a mint path already works there, option (b) is mostly wiring, not a build. Question for the owner: (a) accept that headless owners bypass sudo (headless is an API-only, host-local mode), or (b) build a headless sudo issuance path so the owner path matches full mode. TRDD-HGE9T6VT's parity test (box 6) lists the owner sudo path as a known exception pointing here. Record the owner's answer verbatim, then move this card to complete.

## Approval log

- 2026-10-17T15:38:38+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

## Owner ruling

- 2026-10-17 OWNER RULING, verbatim. First message: "headless does not need to issue a token. all tokens are in the .env.local file". Then, answering which reading applies: "decide between the two according to maximum strictness criteria. if you can ensure the identity of the executed code via the ai-maestro server without the sudo, do it. if not, then you must require some sudo password asked to the user. not asking to the user a sudo password when one is required is wrong. but if the whole headless pipeline is running in dev mode, its ok to use the .env.local one, but only if the dev mode token minted by the user is present in the .env.local (to approve ther dev mode various bypasses). security is paramount. but in dev mode you can make exceptions using the dev mode token."
- Orchestrator reading (correct it if wrong): option (a), "headless owners bypass sudo", is REJECTED. Headless must require the owner sudo token where full mode does, obtained by asking the user for the governance password; it cannot be satisfied by reading the password from .env.local. Measured 2026-10-17: headless does not serve /api/auth/sudo-password today (services/headless-router.ts:4877 says so), so the build is to serve it, with the same rate limit and the R32 rule (minted only for a USER, never an agent). Sole exception: when the whole headless pipeline runs in dev mode AND the dev-mode token the owner minted (POST /api/auth/dev-token) is present in .env.local, the .env.local password may stand in. Next: design the headless sudo path and the dev-mode exception, then lift the 18 pinned owner-without-sudo rows from the parity test.
- Design order, per the ruling's first branch (review of ffc77858c): STEP 1 is to evaluate whether the ai-maestro server can verify the identity of the executing code without sudo (for example kernel peer credentials on a local socket, or the server's own session identity for owner calls from this host); only if that cannot be made sound does STEP 2 apply: ask the user interactively for the governance password (a CLI read -s or a UI prompt; reading it from a file does not count). The dev-mode exception needs BOTH checkable conditions: the whole headless pipeline in dev mode AND the owner-minted dev token present in .env.local.
