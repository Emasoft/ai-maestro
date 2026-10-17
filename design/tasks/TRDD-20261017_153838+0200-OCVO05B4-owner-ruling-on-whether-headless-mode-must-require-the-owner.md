---
trdd-id: OCVO05B4
title: Owner ruling on whether headless mode must require the owner sudo token
column: todo
status: tasked
created: 2026-10-17T15:38:38+0200
updated: 2026-10-17T16:28:57+0200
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
- Design order, per the ruling's first branch (reviews of ffc77858c and e742ca1e7). STEP 1: decide whether the ai-maestro server can verify the identity of the EXECUTING CODE (which program is making the request), not just the caller's account. UID-based peer credentials alone are INSUFFICIENT: agents run under the owner's own UID today (agent isolation is not enforced), so a UID check passes for any agent and would be a bypass dressed as a check. Candidates: resolve the peer PID to its executable and arguments and match a pinned, owner-controlled set of trusted owner tooling (hash or code signature); an attestation key agents cannot read, which a shared UID rules out until the dedicated-UID/sandbox work lands. Step 1 ends in a RECORDED verdict on this card (sound or not sound, with evidence) before any step-2 build. STEP 2 (if not sound): ask the user interactively for the governance password (CLI read -s or UI prompt; reading it from a file does not count). DEV-MODE EXCEPTION: needs BOTH conditions, each defined concretely in code before use: (1) the whole headless pipeline in dev mode, to be pinned to named env values (for example MAESTRO_MODE=headless with NODE_ENV=development) so a stray variable in production cannot qualify; (2) the owner-minted dev token present in .env.local AND verified by the server (signature, expiry, bound to this host), never mere file presence. Note: POST /api/auth/dev-token is not served headless, so the token is minted in full mode.
- Corrections to the design-order line (review of 5165f76f1): (a) matching the executable proves WHICH program ran, not WHO started it: under the shared UID an agent can run the trusted owner tool itself, and PID reuse, check-then-act races and same-UID code injection (debugger attach, library injection, unless hardened runtime) also defeat it; step 1's verdict must answer whether code identity is enough when agents can invoke that code, and the likely answer under a shared UID is no, which means step 2. (b) 'a shared UID rules out an attestation key' is too broad: file- or UID-readable keys are ruled out, but a macOS Keychain item whose access list names one code-signed binary, or a Secure Enclave key with an access-control policy, binds access to code identity and is a candidate to evaluate (a non-matching caller gets an OS prompt, which is effectively step 2). (c) First verify that the existing /api/auth/dev-token format provides signature, expiry and host binding; extend it if not.
