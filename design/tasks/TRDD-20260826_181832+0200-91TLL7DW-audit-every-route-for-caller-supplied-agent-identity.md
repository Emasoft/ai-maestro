---
trdd-id: 91TLL7DW
status: tasked
title: Kernel-attested identity is void on any route that takes the acting agent from a request parameter
column: blocked
scope: project
project-id: ai-maestro
repo: Emasoft/ai-maestro
created: 2026-08-26T18:18:32+0200
updated: 2026-10-17T02:15:49+0200
current-owner: ai-maestro-hub-session
created-by: ai-maestro-hub-session
assignee: ai-maestro-hub-session
task-type: security
min-approval-requirement: manager
mandate: false
approved: true
derived: false
npt: []
eht: []
blocked-by: [TRDD-HMV9YD6B]
release-via: none
priority: 1
severity: high
labels: [security, impersonation, agent-auth, api]
external-refs: [TRDD-EVO7T245, TRDD-NWTTU0AQ, TRDD-V2BLADSF, TRDD-RC33OAFQ]
approval-judge:  manager 
approval-datetime: 2026-09-05T10:21:18+0200
implementation-commits: [3bd2cdd1c, 4a9feaa0f, 647a10443, 8ee421341, 9dca9c9f4, c31a6b622, 6af8adda1, a66361588, f594218fb, 8a9c0d16a]
pre-block-column: planned
blocker-probe: sh -c 'f=$(find design -iname "*HMV9YD6B*.md" 2>/dev/null | head -1); test -f "$f" || { echo NO-CARD; exit 0; }; t=$(grep -c "^- \[[ x]\] Ruling recorded" "$f"); n=$(grep -c "^- \[ \] Ruling recorded" "$f"); [ "$t" -gt 0 ] || { echo NO-PARSE; exit 0; }; [ "$n" -gt 0 ] && echo "PENDING $n of $t" || echo RULED'
blocker-holds-if: not-match:^RULED$
---

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17

- DONE: route inventory (2026-08-26), the 3 + 3 unbound handlers bound and tested per the earlier ticked boxes (2026-10-04, 2026-10-07; not re-verified 2026-10-17), and the coverage test now spans both server modes (f594218fb).
- MEASURED 2026-10-17 by the parent: the headless half selects 72 handlers (the test's own count); 12 are body/query readers. Verified by reading the service: group subscribe/unsubscribe (self or MANAGER) and message GET/PATCH/DELETE (messages-service denyForeignMailbox refuses every non-owner whose own id does not own the mailbox; owner = maestro/maestro-delegate under the user model). Worker-classified, not re-read: POST teams/:id/chief-of-staff (authorize('manage-team')) and POST /api/agents (an over-selection on createResult.agentId). So: no SELECTED mutating handler lacks a binding token, and five of them are verified to bind (group subscribe, unsubscribe, message GET, PATCH, DELETE).
- DONE 2026-10-17: the per-handler inventory (8a9c0d16a).
- OPEN, owner-only: rulings on the 8 NEEDS-OWNER items listed in the last acceptance box.
- NEXT ACTION: none for an agent. The per-handler inventory is done (8a9c0d16a). Only the owner's rulings on the 8 NEEDS-OWNER reads remain, tracked as TRDD-HMV9YD6B; this card is blocked on it. The probe counts HMV9YD6B's unticked 'Ruling recorded' boxes and releases only when all are ticked. When it releases: tick this card's owner-rulings box, then implement any ruling that requires code (closing a read means binding it); the card returns to planned, not complete. The worker report this card cites at reports/workers/ was archived to reports_dev/workers/; its NEEDS OWNER section is copied into HMV9YD6B.
- c31a6b622 is listed as mixed: it also changes tests/unit/trdd-doctor.test.ts, which belongs to other work.

## Problem

Kernel-attested identity is worth nothing if a route takes the ACTING agent from a request
parameter instead of from the verified credential. Then no forgery is needed — the caller
simply names someone else.

## Evidence — the foundation is currently CORRECT, which is why this is an audit not a fix

`lib/agent-auth.ts` derives `agentId` from the verified Bearer token / session, documented as
four outcomes with no parameter path. That is the right shape and it must be PINNED, because
a single future route that reads an id from the body silently undoes it.

The script layer already offers `--id UUID  Operate as this agent`, so the shape a reviewer
would have to catch is one an existing CLI flag makes look normal.

## Task

1. INVESTIGATE — enumerate every route that acts on a specific agent and record where it
   gets that agent: from `auth.agentId`, or from a path/body parameter.
2. ASSESS — for each parameter-sourced one, whether an authorization check binds the caller
   to the target.
3. SAFEGUARD — a test that fails when a route reads an agent id from a request without a
   paired authorization check.

## Acceptance

- [x] Route inventory with the identity source for each — 257 route files enumerated, 89
      reference an agent id. See the investigation section below.
- [x] Every parameter-sourced route has a named authorization check. all now closed (email-index + activity/update fixed here; teams/notify already fixed+pinned on this branch at 647a1044).
      `teams/notify` (reaches a tmux keystroke primitive, 0 authz calls), `agents/email-index`
      (no auth call at all -- NOW authenticates), `sessions/activity/update` (unverified `sessionName` -- NOW checks ownership in the SERVICE, both modes). CLOSED 2026-10-04; docs_dev/trdd-91TLL7DW-report.md.
- [x] A guard test reddens when a new route reads an agent id unchecked.
2026-10-07 re-audit (worker, own checkout /private/tmp/aim-wt/91TLL7DW): 259 route files + 254 headless entries enumerated; 3 more UNBOUND handlers found and fixed (GET agents/[id]/chat, GET agents/[id]/panel/feedback which DELETES, headless POST/DELETE agents/:id/repos); per-method ledger test tests/unit/agent-id-binding-ledger.test.ts; 9 NEEDS-OWNER read handlers listed in it. Report reports/workers/*-91TLL7DW.md
- [x] Every Next route handler and every headless entry that takes an agent or session id from the request is inventoried with the id source, the caller check, the binding and a verdict
      (generated: tests/security/agent-id-binding-inventory.snap.txt, 8a9c0d16a; 172 rows, 72 headless by the test's own count, so 100 Next; covers every handler the shared scan selects, blind spots named in tests/helpers/agent-id-binding-scan.ts; 'bound by <token>' means the token is present, not that it was judged to govern the target; unbound verdicts are the reviewed ledger reasons.)
- [x] Each handler whose fix is unambiguous is bound to the verified caller, in the service when both server modes share it
- [x] Each fixed handler has a test: agent A acting as agent B is refused with status and reason asserted and no side effect, and A acting as A succeeds
- [x] A coverage test fails when a new handler addressed by an agent id binds nothing and is not in the reviewed ledger; only GET may be ledgered; a stale ledger line fails
      (tests/unit/agent-id-binding-ledger.test.ts, commits a66361588 + f594218fb. Source-text check: 'bound' means a binding token is present, not that it governs the target. Headless now covers path-addressed handlers and body/query readers; not selected: delegating entries, destructuring from query/params/req.json, snake_case, computed keys. Neuters 2026-10-17: Next half by the parent (drop a ledger line, add a stale line, ledger a POST - each red); headless by the worker on the pre-final regex, and by the parent on the final file (drop the email-index line - red).)
- [ ] Owner rulings on the 8 items the audit left unchanged (worker report reports/workers/20261007_063549-91TLL7DW.md, section NEEDS OWNER): public agent address lists; unauthenticated GET metadata, session and skills/settings; unauthenticated GET v1 governance requests; who may change or delete a meeting; deleting a webhook with no creator and unauthenticated GET webhook; what register-peer and exchange-peers verify; whether the fleet-monitor reads full, prompt, queue and metrics stay open to every agent; and whether a MANAGER should be able to read another agent's chat transcript

## Investigation — 2026-08-26 (read-only; inventory delegated, findings verified first-hand)

**257 route files enumerated, 89 reference an agent id.** 81 of those derive the acting identity
strictly from the verified `auth`/`authContext`, or pass a parameter-selected TARGET through
`authorize()` / `gate0Auth()` / `checkTeamAccess()` / `withAuthorizedTrdd()` / an explicit
`auth.agentId !== id` self-guard. Three do not.

### The one that matters — `app/api/teams/notify/route.ts` (VERIFIED BY READING IT)

```ts
const auth = authenticateFromRequest(request)      // caller authenticated...
if (auth.error) return 401
const parsed = NotifyTeamSchema.safeParse(raw)     // agentIds[] + teamName from the BODY
const result = await notifyTeamAgents(parsed.data) // ...and `auth` is never used again
```

`grep -cE "authorize|gate0Auth|checkTeamAccess|requireTitle|auth\.agentId"` on that file: **0**.

`notifyTeamAgents` maps over the caller's `agentIds` into `notifyAgent`, and its own comment reads
*"Strip control characters to prevent command injection via tmux send-keys"* — so the path
terminates in a **tmux keystroke primitive**. It sanitizes the MESSAGE and never checks whether the
CALLER may address those agents. Every sibling route reaching the same primitive does check.

**Design consequence, and it is the important part.** This is the confused deputy of Class 4.2:
the SERVER holds the tmux socket, so the agent does not need it. **A seatbelt profile denying the
tmux socket does NOT close cross-agent keystroke injection while this route stands** — the agent
simply asks the server to do it. Any authenticated agent, of any title, in or out of the team.

Confinement and route authorization are therefore NOT alternatives; the sandbox is void on every
capability the server will exercise on request.

### The other two

- `app/api/agents/email-index/route.ts:15` (GET) — **no auth call of any kind**; `agentId` query
  param goes straight to the service. Read-only, but genuinely unauthenticated.
- `app/api/sessions/activity/update/route.ts:22,72` (POST) — `sessionName` from the body is
  authenticated but unverified against the caller; carries an inline comment accepting it as a
  known limitation. That acceptance predates the impersonation threat model on this card set and
  should be re-decided, not inherited.

## Approval log

- 2026-09-05T10:21:18+0200 — APPROVED by  manager  (min-approval-requirement: manager). APPROVED:  route-identity audit — own acceptance boxes still open . USER /goal 2026-09-05 'complete all TRDD and pending tasks'; screened 2026-09-05 (reports/triage/20260905_101808+0200-proposal-screen.md), grounding verified in-tree.
- 2026-10-17T02:02:10+0200 — NOTE: commit f594218fb's message says the selection grows 60 to 72 (measured afterwards by the test itself: 72) and 'No mutating handler is unbound' — the measured claim is narrower: no SELECTED mutating handler lacks a binding token; 4 verified by reading the service. See STATE.
- 2026-10-17T02:12:14+0200 — CORRECTION: 835b13c9b's message says 'the seven code/test commits that cite the card ... plus 647a10443'; it is 6 card-citing commits + 647a10443 = 7.
