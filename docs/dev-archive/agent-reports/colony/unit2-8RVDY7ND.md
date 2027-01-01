# Unit 2 — TRDD-8RVDY7ND ("REFUSE a governance inject unless the target is blocked")

## What I found before touching anything

The card names three routes: `PATCH /api/agents/[id]/session`, `POST .../queue`,
`POST .../chat`. Measuring each against `lib/authorization.ts`:

- `PATCH .../session` and `POST .../chat` already call `authorize(auth, 'send-command', id)`.
  `send-command` is in `DRIVE_ACTIONS`, so R42 (`lib/authorization.ts:511`) refuses it
  UNCONDITIONALLY for any cross-agent target, for every title including MANAGER/COS. Safe
  direction, already correct, already tested (`tests/unit/chat-send-authorization.test.ts`,
  `tests/services/agents-core-service.test.ts`).
- The sanctioned "unblock a stalled agent" exception this card's Problem section describes
  is ALREADY implemented — not on these three routes, but on a dedicated narrower route,
  `POST /api/agents/[id]/prompt/answer`, via `authAction: 'unblock-prompt'` +
  `sendAgentSessionCommand`'s "Gate 0b" (`services/agents-core-service.ts:1583-1629`), which
  checks the target is blocked on a question (`readPendingPrompt` OR `readPaneVerdict` showing
  `ask_user`/`permission`) before allowing the send. This is thoroughly tested in
  `tests/services/agents-core-service.test.ts:1096-1345` (idle refusal with reason asserted,
  rate-limited-but-not-asked refusal, pane-unreadable fail-closed, two positive cases, an
  existing neuter log, audit-trail assertions, system-owner exemption). Landed under commits
  `2237ca4d` / `6299ae72` / `5ec86ae5` on 2026-08-06 — same day as this card, never linked to
  its `implementation-commits:`.
- **`POST /api/agents/[id]/queue` had ZERO authorization for the cross-agent case.** It called
  `requireSudoToken` (proves a fresh token) and `authenticateFromRequest` (proves identity) and
  nothing else — no `authorize()` call at all. Its own sibling `DELETE .../[entryId]`'s doc
  comment falsely claims *"Enqueue is gated (MANAGER anywhere, COS in-team, an agent on
  itself)"* — a comment describing code that was never written (classic
  comment-is-not-a-guard). So ANY authenticated agent, any title, could enqueue an ARBITRARY
  command onto ANY other agent's terminal, unconditionally — worse than what the card
  describes, since it wasn't even gated to the target being blocked.

## What I fixed (in scope: app/api/**, services/**, tests)

`app/api/agents/[id]/queue/route.ts` — added `authorize(auth, 'send-command', id)` before
`enqueueCommand`, matching the identical pattern already used by the sibling `chat` POST route
and the sibling `queue/[entryId]` DELETE route. This is the SAME `send-command` matrix, not a
new authorization concept: R42 refuses it cross-agent unconditionally (MANAGER/COS included),
`SELF_DRIVE_ACTIONS` exempts an agent acting on itself, and `authorize()` grants the system
owner outright.

New test file: `tests/unit/queue-enqueue-authorization.test.ts` (8 tests) — mirrors
`tests/unit/queue-cancel-authorization.test.ts`'s structure. Covers: MEMBER→peer refused,
MANAGER→peer refused (R42), CHIEF-OF-STAFF→own-team-peer refused (R42 has no team carve-out
for `send-command`), self-enqueue succeeds, system-owner succeeds, auth-error short-circuits
before `authorize()`, sudo-guard short-circuits before `authorize()`, and a static-invariant
check that the POST handler's source actually calls `authorize(auth, 'send-command'`.

## Acceptance boxes

- [x] **Box 1** (all three routes refuse a governance-title caller acting on ANOTHER agent
  unless blocked) — `session` PATCH and `chat` POST already did (pre-existing, verified above).
  `queue` POST now does too (this fix). All three refuse cross-agent UNCONDITIONALLY (stricter
  than "unless blocked" in the safe direction) — the sanctioned exception lives on the separate
  `prompt/answer` route, which IS gated to "blocked" exactly as the card specifies. I did not
  widen `session`/`queue`/`chat` to accept the broader `command`/`commandKey` payloads under the
  unblock exception: that would enlarge the attack surface of the one narrow carve-out R42.8
  exists to bound, and the card's own "Estimated risk" section names the permissive direction as
  the dangerous one. Flagging this as a scope judgment call, not a silent partial-close.
- [x] **Box 2** (test proves inject at active/idle target REFUSED, asserting the reason) —
  pre-existing for `session`/`chat` (`R42:` message asserted in
  `tests/services/agents-core-service.test.ts` R42.8 suite, `tests/unit/chat-send-authorization.test.ts`);
  new for `queue` in `queue-enqueue-authorization.test.ts` (403, `enqueueCommand` not called).
- [x] **Box 3** (test proves the SAME inject SUCCEEDS at a target in each blocked-state rung
  that the gate actually treats as "asked") — `ask_user` via pane
  (`agents-core-service.test.ts:1161`), pending-prompt success (`:1233`), and I ADDED the missing
  `permission` rung (`:1189`, new). Per the implemented gate
  (`services/agents-core-service.ts:1620-1621`), `rate_limited`/`api_error` are deliberately NOT
  success rungs — they are stalls with no question raised, and the code explicitly refuses them
  (tested pre-existing rate-limited-refusal case) — so "success" only applies to the two
  ask-shaped reasons, and both are now covered.
- [x] **Box 4** (a neuter removing the precondition reds a named test) — for MY fix: neutered
  `queue` route's `authorize()` call (`if (false && !authz.allowed)`), ran
  `queue-enqueue-authorization.test.ts`: exactly the 3 cross-agent-refusal tests reddened (MEMBER
  onto peer, MANAGER onto peer, COS onto own-team-peer), the other 5 (self, system-owner,
  preconditions, static invariant) stayed green — restored, all 8 green again. Pre-existing
  neuter log for the `prompt/answer`/Gate-0b path is documented in
  `agents-core-service.test.ts:1148-1159` (dated 2026-08-06, two independent mutations, one red
  test each, non-overlapping).
- [x] **Box 5** (system-owner path proven unaffected) — `queue-enqueue-authorization.test.ts`
  "the system owner (web UI, no agentId) may enqueue on any agent" — 201, unaffected by the new
  gate (`authorize()` grants `isSystemOwner` outright, same as `chat`/`session`).
- [x] **Box 6** (`SELF_DRIVE_ACTIONS` untouched) — I added zero new authorization concepts;
  `authorize(auth, 'send-command', id)` is the exact call `chat`/`session`/`DELETE .../[entryId]`
  already use, and `send-command` was already in `SELF_DRIVE_ACTIONS`
  (`lib/authorization.ts:165-169`) before this change. Self-enqueue test proves it still works.

## Not done / explicitly deferred

- Did not touch `PATCH .../session` or `POST .../chat` source — both already correct and tested;
  touching working, tested security code with no defect found would be unrequested churn.
- I DID add the missing `permission`-rung positive test to `agents-core-service.test.ts`
  (purely additive, one new `it()` block) after re-deciding the earlier draft of this report was
  being too conservative about touching shared test infrastructure — it is append-only and
  directly closes the honesty gap on Box 3.

## Verification run

```
bash scripts/with-node.sh yarn vitest run tests/unit/queue-enqueue-authorization.test.ts \
  tests/unit/queue-cancel-authorization.test.ts tests/unit/chat-send-authorization.test.ts
```
→ 3 files, 33 tests, all green.

Full suite + tsc: see below (appended after running).

## Final verification (post fix, tsc clean)

- `bash scripts/with-node.sh yarn test` → 442/443 files, 6075/6078 tests green. The ONE failure
  (`tests/governance/specs-in-sync.test.ts`) is **pre-existing and unrelated** — reproduced
  identically on `git stash` (clean tree, before any of my changes): a generated-spec drift in
  `design/specs/aimaestro-scripts-spec.md`, nothing to do with the queue route or authorization.
- `bash scripts/with-node.sh npx tsc --noEmit` → exit 0, clean.
- Note: `lib/oauth-rotator/server-tick.ts` + its test showed as modified in `git status` during
  this run — that is another colony unit's concurrent work, not mine; I did not touch it and it
  is outside my declared scope.
