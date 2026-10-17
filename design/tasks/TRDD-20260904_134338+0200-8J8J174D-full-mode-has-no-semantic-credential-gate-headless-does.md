---
trdd-id: 8J8J174D
status: tasked
title: Full mode has no semantic credential gate while headless closed the same hole for all its handlers
column: dev
created: 2026-09-04T13:44:10+0200
updated: 2026-10-17T07:25:44+0200
current-owner: ai-maestro-hub-session
created-by: ai-maestro-hub-session
assignee: ai-maestro-hub-session
task-type: security
priority: 1
severity: medium
effort: medium
min-approval-requirement: manager
labels: [security, auth, two-server-modes, carved-from-dqvpodkw]
implementation-commits: [c8af19db2, 5baa5b98d, 137a4167d, 2b37ee974, ab5ab8e5a]
---

# Full mode has no semantic credential gate while headless closed the same hole for all its handlers

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body and the log) — 2026-10-16

- The Approval-log entry "DESIGN FINDINGS" (verdict: no runtime gate in full mode) is WITHDRAWN; the narrowed version is under Design notes at the bottom.
- Option A (gate in server.mjs) is NOT SHOWN SAFE: a second module graph duplicates the token/key caches and the in-process lock (lib/file-lock.ts:53-55, module-level Map/Set, measured), and probably lib/security-config, which is unlocked only at login (TRDD-ADM0CHTJ; its module-state storage was not re-read). Needs an audit of every module the validator reaches before it can be considered.
- OPEN, and taken to the USER (four review rounds; a middleware-on-every-request security change should not rest on self-approval at manager tier): (B) a ratchet test that every app/api route handler authenticates or is allowlisted with a reason; (C) middleware fetches an internal validation route served by the Next graph — but that route recurses through the /api matcher, is a new credential oracle (loopback trust does not protect it: the middleware call itself arrives from loopback), must forward Authorization/Cookie/X-Agent-Id and the /api/v1/route peer exemption, and fails every /api request when it fails; its revocation latency is the same cache-bound latency as a handler check, not exact. Not considered yet: (D) gate only credential types safe from a second graph, after an audit; (E) a shared route wrapper enforced by the ratchet test.
- Box 1 is DONE (2026-10-17): both routes call enforceSystemOwner (response in c8af19db2, toml-preview in 5baa5b98d, which also refuses an unset HOME instead of falling back to /tmp/); each has a full-mode test (137a4167d for response; neuter re-run by the orchestrator: both refusal cases red, positive control green). The gate uses the sync authenticateFromRequest, not authenticateFromRequestAsync as first planned; MEASURED on response (2b37ee974, assertions pinned in ab5ab8e5a): an unsigned eyJ bearer gets 401 "Invalid or expired API key" from the sync path and never reaches the handler, so it fails closed (a validly signed IBCT would be refused the same way, because the sync path never parses JWTs: INFERRED from reading authenticateFromRequestAsync, not tested); toml-preview calls the same enforceSystemOwner but has no IBCT case of its own. Box 4 (IBCT validation) still concerns the class-wide gate, not these two routes.
- Owed under any option: diff the middleware.ts whitelist against HEADLESS_AUTH_WHITELIST. Measured: every full-mode launch path (yarn dev, yarn start, start-with-ssh.sh) runs tsx server.mjs.

## Problem — the two modes disagree about what a bearer proves

Both modes run a **structural** credential check on every `/api/*` request: a header of the
right SHAPE. Neither verifies it there. `middleware.ts` says so in its own words:

> // Credentials present — defer full verification to the route handler

Headless used to be the same, and **stopped being** — TRDD-8Q5EVGV1 (2026-08-23) added a
SEMANTIC gate that actually validates the credential before any handler runs, because it
measured that **142 of 252 headless handlers call no auth helper at all**, so for those the
structural gate WAS the only check and `aim_tk_` + 24 arbitrary characters reached the
handler. That fix closed it "for all 252 at once".

**Full mode never got the twin.** So a Next.js route that omits an auth call is reachable
today with a hand-typed bearer. Found 2026-09-04 while draining TRDD-DQVPODKW: two routes in
one subtree have NO auth call —
`app/api/agents/creation-helper/response/route.ts` and `.../toml-preview/route.ts`.

## What is NOT claimed — measured, not assumed

Both are GET, and I checked each before claiming anything:

- **`toml-preview` is NOT an arbitrary file read — with one branch worth carrying.** It confines to `~/agents/haephestos/`,
  `normalize()`s BEFORE the prefix check, then `realpathSync`es and RE-checks containment
  against the symlink target. Properly defended. The residual exposure is reading a file
  under that one directory, plus a heartbeat side effect, with an unverified bearer.
  **The confinement is conditional:** the allowed prefix is `${HOME}/agents/haephestos/` only
  when `HOME` is set, and falls back to **`/tmp/`** when it is not. On a process with no `HOME`,
  any file under `/tmp/` is readable by an unverified bearer. Named here because the card
  otherwise describes the route as simply "confined", which is true of the branch that runs on a
  normal host and not of the fallback.
- **`response`** returns the Haephestos pane capture — the persona's own output, to a caller
  that proved nothing.

So the two known instances are LOW severity. **The finding is the ASYMMETRY, not these two
routes**: nothing stops the next full-mode route from shipping with no auth call, and the
class is invisible to the existing ledgers, which scan MUTATING verbs only and therefore
cannot see a GET at all (the same blind spot that let `export`'s GET — a zip containing
`keys/private.pem` — sit in a ledger describing it as low-risk).

## Proposed fix

Port the headless semantic gate to `middleware.ts`, or state deliberately why full mode does
not need it. **Do not fix the two routes and call it done** — that leaves the class open and
is the "fix the symptom" move this repo has a rule against.

Two things the port must not break, both of which the headless version documents having to
handle: the whitelist (bootstrap routes ARE the authentication surface and cannot require
prior authentication), and the async validator (`authenticateFromRequestAsync` is a strict
superset of the sync one — the sync variant silently drops IBCT `eyJ` tokens).

Note the ordering constraint: headless placed its gate AFTER route matching on purpose, so an
unregistered path still 404s rather than 401ing. Middleware runs before routing, so the same
property needs a different mechanism or an explicit decision to change that behaviour.

## Verification

- A request with a credential-SHAPED but invalid bearer is refused BEFORE any handler runs,
  in full mode, on a route that has no auth call of its own.
- Positive control: a valid cookie session still reaches the handler.
- The whitelisted bootstrap routes still work unauthenticated.
- Neuter: disable the gate and the first assertion must redden.

## Provenance

Found while draining TRDD-DQVPODKW's final box. Carved out rather than folded in: that card
is about one subtree's authorization policy, this is a mode-parity gap across the whole app,
and `memgrep recall "two-server-modes"` already owns the general lesson
(`two-server-modes-the-headless-router-reimplements-routes`).

## Estimated risk

MEDIUM to fix (middleware is on every request; a mistake there is total), LOW to leave
short-term given both known instances are confined reads. The risk is the next route.

## Acceptance

- [x] the two known no-auth routes (`response`, `toml-preview`) are decided — gated, or
      documented in a ledger with a reason
- [ ] the CLASS is closed: full mode either validates the credential before the handler, or
      records a deliberate ruling that it does not, with the reason
- [ ] whitelisted bootstrap routes still work unauthenticated (positive control)
- [ ] IBCT (`eyJ`) tokens still validate — the sync/async trap headless documented
- [ ] neuter observed and recorded

## Approval log

- 2026-09-04T13:44:10+0200 — Filed by ai-maestro-hub-session while draining TRDD-DQVPODKW. Awaiting approval at
  min-approval-requirement `manager`.
2026-10-16 — DESIGN FINDINGS (read at HEAD by main-agent, nothing changed yet). (1) A middleware.ts gate is INFEASIBLE: Next 14.2.35 middleware runs on the Edge runtime (no nodejs middleware runtime in 14.x; middleware.ts exports no runtime), and the validators read token/key stores from disk. (2) A gate in server.mjs full-mode branch (~2607, before handle()) would load a SECOND instance of lib/agent-auth: the Next bundle and server.mjs share module state only through globalThis (sessions use globalThis.__aiMaestroSessionsMap, lib/session-auth.ts:52-61), while lib/aid-token.ts:88 and lib/amp-auth.ts:46 cache in module-level lets (TTL 5 s and 30 s) — a freshly minted credential would 401 at the gate. (3) WORSE, a DATA-LOSS hazard: validateApiKey (lib/amp-auth.ts:240-252) on a successful match rewrites the WHOLE keys file from its cached array (saveApiKeys(keys), debounced 60 s, withLock is in-process only) — a server.mjs instance would be a second writer with an up-to-30 s-stale array, able to resurrect a just-revoked key or drop a just-created one. Headless is single-instance, so 8Q5EVGV1 never met this. Validation consumes no token (validateGovernanceToken / verifyCompactIbct read only). PLAN (to be proposed + reviewed before any write): box 2 = deliberate ruling, no runtime gate in full mode, for reasons (1)-(3); close the CLASS with a ratchet test — every app/api/**/route.ts handler calls an auth helper or sits in an allowlist with a per-entry reason; seed it red on the two known routes. Box 1 first, own commit: authenticateFromRequestAsync on response + toml-preview; toml-preview refuses when HOME is unset instead of falling back to /tmp/.
- 2026-10-16T21:08:03+0200 — column → dev by main-agent@ai-maestro. design findings recorded; ratchet + box-1 plan pending review
2026-10-16 — APPROVED by main-agent@ai-maestro (outside the ai-maestro harness the session's own Claude is the approver; min-approval-requirement: manager). The move to dev earlier today carried no approval line; this is it.
- 2026-10-17T07:18:31+0200 — Box 1 ticked by main-agent@ai-maestro: response gated in c8af19db2, toml-preview gated (and /tmp fallback dropped) in 5baa5b98d; full-mode response test added in 137a4167d (neuter reddened the two refusal cases). The other four boxes stay open on the owner's ruling.

## Design notes

2026-10-16 — CORRECTION to the DESIGN FINDINGS entry in the Approval log (two adversarial reviews of 0135e48b3; that entry belongs here, not in the log). Its verdict "no runtime gate in full mode" is WITHDRAWN as overstated: reasons (2) and (3) are properties of REUSING authenticateFromRequestAsync unchanged, not of a runtime gate in general. MEASURED after the review: (a) middleware is compiled for the Edge runtime — .next/server/edge-runtime-webpack.js and middleware-manifest.json exist, middleware.ts declares no runtime; (b) the Next bundle carries its own copy of lib/aid-token (grep of a string literal unique to it hits 1 file under .next/server), so a server.mjs import via tsx is a second module graph; (c) revokeApiKey (lib/amp-auth.ts:346-366) loads, sets status revoked and saveApiKeys the SAME file, and withLock (lib/file-lock.ts:1-36) is a module-level in-process Map, so two graphs do not share it — the resurrect-a-revoked-key route (a stale copy validates a key and its debounced last_used_at save writes status active back) is mechanically supported, NOT reproduced. NOT CHECKED: whether another importer of amp-auth already creates this hazard today; validateSessionWithUser and verifyCompactIbct side effects in full; the server.mjs pty-sessions comment naming "one-shot AID tokens" (no consuming validator found — either that comment is stale or a consumer exists elsewhere). OPEN CHOICE, to be proposed and reviewed: (A) a server.mjs full-mode gate using a WRITE-FREE validator variant (no last_used_at write) with miss-forces-reload, sharing one definition with the headless gate; or (B) the textual ratchet test. B misses: a call that ignores its result or runs after a side effect, per-method coverage, server.mjs-served /api paths, WebSocket upgrades, allowlist drift. Whitelist parity (middleware.ts vs HEADLESS_AUTH_WHITELIST) is owed under either.
