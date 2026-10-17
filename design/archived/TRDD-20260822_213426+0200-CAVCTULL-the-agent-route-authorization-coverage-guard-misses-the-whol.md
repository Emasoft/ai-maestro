---
trdd-id: CAVCTULL
status: archived
title: The agent-route authorization coverage guard misses the whole collection subtree
column: complete
created: 2026-08-22T21:34:26+0200
updated: 2026-10-17T09:11:51+0200
current-owner: main
created-by: main
task-type: security
min-approval-requirement: manager
mandate: true
mandated-by: user
approved: true
approval-judge: main
approval-datetime: 2026-08-22T21:34:26+0200
external-refs: [TRDD-F1SL03CK, TRDD-JWE3CFLV, TRDD-FRRJ80YQ]
assignee: ai-maestro-hub-session
implementation-commits: [0bd42ffb4]
---

# The agent-route authorization coverage guard misses the whole collection subtree

## Problem

`tests/unit/agent-route-authorization-coverage.test.ts` exists to catch exactly one class of
defect: **a mutating agent route that performs no authorization step.** It could not see the
worst instance of that class, for two independent reasons — and the instance it missed was
`POST /api/agents`, the route that MINTS AGENTS (TRDD-F1SL03CK).

### 1. The scan root is too narrow

    const agentScopedRoot = path.join(repoRoot, 'app', 'api', 'agents', '[id]')

It walks the agent-SCOPED subtree only. The COLLECTION subtree — `app/api/agents/*/route.ts`
outside `[id]/` — has never been under any guard. Measured 2026-08-22:

| | count |
|---|---|
| mutating collection routes outside `[id]/` | **26** |
| of those, with NO authorization step at all | **18** |

The 18 include `create-from-toml`, `create-persona`, `docker/create`, `register`,
`normalize-hosts`, `directory/sync`, `role-plugins/inject-skill`,
`role-plugins/sync-defaults`, `startup`, and 11 `creation-helper/*` routes. This card does
NOT claim all 18 are holes — several may be local-only or genuinely public. It claims that
**nobody has decided**, which is precisely what the existing test's own debt-ledger exists to
make visible.

### 2. Even with the right root, the needle would have passed it

`AUTHORIZES` counts `\bbuildAuthContext\(` as an authorization step, on the stated theory that
the call forwards the caller into a Change* pipeline "whose Gate 0 (`assertAuthorized`) calls
authorize() for it". `POST /api/agents` **already called `buildAuthContext(auth)`** before
F1SL03CK — and `CreateAgent`'s first gate is `G00f`, an **R40 foreign-user check**
(`assertForeignUserMayCall`), not an `authorize()` call. So for this route the pattern read a
context CONSTRUCTION as an authorization DECISION.

That is a proxy standing in for the thing, and it is the same shape as the bug it failed to
catch: there, authentication stood in for authorization; here, constructing an auth context
stands in for checking it. **The theory behind the pattern is sound for the pipelines that do
authorize at Gate 0 — it is unverified per-route.**

## Proposed fix

1. **Widen the scan root** to all of `app/api/agents/`, and seed the debt ledger with the 18 so
   the test passes on day one. The ledger's stated contract already fits: *"it may SHRINK as each
   is decided; it must never grow without a deliberate edit here."* Do NOT ship 18 fresh failures
   — a wall of warnings is how a linter gets routed around.
2. **Split `buildAuthContext(` out of `AUTHORIZES`** into a weaker tier, or verify per-pipeline
   that the named Gate 0 really calls `authorize()`. A route matching only on the forward-spelling
   should be listed as UNVERIFIED rather than counted as covered.
3. Decide the 18, one at a time, shrinking the ledger.

## Verification

- With the root widened and the ledger seeded, the suite is green, and `git`-adding a new
  unauthorized mutating collection route turns it RED. **Seed that route to prove it** — a green
  run over a widened root is otherwise indistinguishable from a root that still matches nothing.
- A route whose only match is `buildAuthContext(` is reported, not silently counted.
- Positive control on the count: the walker must find >= 26 mutating collection routes, so a
  mis-joined path cannot report clean by scanning nothing.

## Estimated risk

**LOW for the guard change** (a test-only edit). The RISK LIVES IN THE 18 UNDECIDED ROUTES, which
this card only makes visible — it does not change their behaviour. Whether any is a live hole is
per-route work, and each one that turns out to be should get its own card rather than being fixed
in a sweep.

## GUARD LANDED — 2026-08-22T21:47:44+0200

**⚠ CORRECTION to the Problem section above: the count is 19, not 18.** Re-derived with an exact
enumeration (both tiers separated) rather than the two-field grep the first pass used. The card,
and the commit message that filed it, both said 18. The 19th is `creation-helper/session/route.ts`.
Numbers published from a quick grep get re-derived before anyone builds on them; this one was.

Measured, both subtrees, mutating routes only:

| subtree | STRONG (`authorize`/`requireSudoToken`/`canIssue`) | FORWARD-ONLY (`buildAuthContext`) | NONE |
|---|---|---|---|
| `[id]/` | 21 | 10 | **0** (its ledger is empty and stays so) |
| collection | 5 | 2 | **19** |

**A SEPARATE root and ledger, not one widened walk.** The `[id]` ledger is EMPTY, and that
emptiness is hard-won — eight entries closed, every one worse than the ledger's own "several are
probably fine". Folding 19 collection entries into it would destroy that signal.

**The forward-only tier is now PINNED at 12** (10 + 2) rather than counted as covered. It does not
fail the suite — verifying an entry means reading its pipeline's Gate 0, one at a time — but it
cannot grow silently, and it is named UNVERIFIED instead of passing as authorized.

**The proof that matters, because a widened root that still matches nothing looks identical to a
clean one:** seeding an unauthorized collection route makes the suite RED and NAMES the route
(`zz-probe-unauthorized/route.ts`, 2 tests red). The probe was then moved to `scripts_dev/probes/`
rather than deleted (RULE 0), and the app tree verified clean. A positive control also asserts the
walker reaches ≥26 collection routes and contains `route.ts` by name, so a mis-joined path fails
loudly instead of reporting clean.

## Acceptance

- [x] scan root widened to the collection subtree, as a parallel block that leaves the `[id]`
      ledger provably empty
- [x] the 19 seeded as a debt ledger rather than shipped as 19 failures — a wall of red is how a
      linter gets routed around
- [x] `buildAuthContext(` split into a FORWARD-ONLY tier, pinned at 12 and named unverified
- [x] positive control: the walker reaches ≥26 routes and names `route.ts`; a broken root fails
- [x] the widened guard PROVEN to fire on a seeded unauthorized route, not merely observed green
- [x] `POST /api/agents` pinned BY NAME to `authorize(auth, 'create-agent')` — the one route whose
      missing authorization was a live hole should regress loudly, not as a ledger diff
- [x] the 19 decided one at a time, shrinking the ledger (each its own card if it turns out real)
      **2026-08-28 pass: 15 → 11.** Per-route grep of the 15 then in the ledger (`authorize|requireSudoToken|enforceSystemOwner|canIssue|buildAuthContext|authenticateAgent` × mutating methods):
      - DECIDED COVERED (4): `directory/sync`, `normalize-hosts`, `role-plugins/sync-defaults`, `startup` — all call `enforceSystemOwner(` (`lib/route-auth.ts:161`, 403 unless `isSystemOwner`), a real authorization the needle could not see. Added `\benforceSystemOwner\(` to AUTHORIZES + STRONG; removed the 4 from `COLLECTION_UNREVIEWED`. Neuter: dropping the needle reds exactly `every mutating collection route either authorizes or is a declared debt` + `the collection ledger contains no route that has since been fixed` (2 red / 10 green); 12/12 restored. `[id]` unaffected (0 uses).
      - DECIDED STAYS, reason written in the ledger (1): `health` — `enforceAuth(` only (authenticated ≠ authorized); mutates nothing (SSRF-guarded probe). Low risk, but not the invariant.
      - DEFERRED TO ITS OWNER (10 → 4): every `creation-helper/*` route — one policy decision, TRDD-DQVPODKW's open follow-up (Haephestos credential first, then `enforceSystemOwner` on the wizard-only helpers). **2026-09-04: DQVPODKW landed `enforceSystemOwner` on 6 of the 10** (`cleanup`, `clear-banner`, `ensure-persona`, `file-picker`, `heartbeat`, `raw-materials`) — real holes, not needle artefacts (unauthorized agents could wipe/reset/respawn/browse the owner's Haephestos tree). Removed from `COLLECTION_UNREVIEWED`; ledger 11 → 5. The remaining 4 stay, scoped by a caller census of `agents/haephestos-creation-helper.md`: `element-descriptions` and `publish-plugin` are the two routes the persona actually curls (still undecided, agent-callable); `kill` and `session` are the other two still open. `health` also stays (unchanged, see above).
      Box stays open until the remaining 4 (`element-descriptions`, `publish-plugin`, `kill`, `session`) are decided; nothing else on this card is undecided.
- [x] the 12 forward-only routes verified against their pipelines' Gate 0 — **all 12 done**, see
      the section below. 1 was a live hole (TRDD-JWE3CFLV, fixed), 11 are covered, and the sweep
      turned up one latent finding one layer down (TRDD-FRRJ80YQ)

## 1 of the 12 forward-only routes VERIFIED — and it was a hole (TRDD-JWE3CFLV)

`[id]/remove-element/route.ts` was the first of the 12 taken through the verification this card's
last open box asks for. Its comment states the forward theory verbatim — *"The Change\* pipelines
run their own Gate 0 authorization on the resolved authContext"* — and it forwards into SIX
pipelines. Measured by attributing every `gate0Auth` call site in
`services/element-management-service.ts` to its enclosing exported function:

| forwarded pipeline | authorizes at Gate 0? |
|---|---|
| `ChangeSkill` | yes — `gate0Auth` at 6020 |
| `ChangeMCP` | yes — `gate0Auth` at 6404 |
| `ChangeAgentDef` · `ChangeCommand` · `ChangeRule` · `ChangeOutputStyle` | **NO** — all four are one-line delegators to `changeSimpleElement`, which had **zero** authorization needles in its whole 150-line body |

So the theory held for 2 of 6 and failed for 4, and the failure was a live hole: any authenticated
agent of any title could delete another agent's rules, commands, agent-definitions and
output-styles. Fixed and pinned under **TRDD-JWE3CFLV** (`6d66db22`).

**The count stays 12 and neither box is ticked.** The fix landed in the SERVICE, so the route still
carries no STRONG needle of its own and remains forward-only — correctly. What changed is that ONE
of the twelve is now VERIFIED. **11 remain**, and the first one checked was a defect, so the
remaining eleven should not be assumed clean.

## ALL 12 FORWARD-ONLY ROUTES VERIFIED — 2026-08-22T22:20+0200

| route | forwards into | verdict |
|---|---|---|
| `[id]/remove-element` | `ChangeSkill`✓ `ChangeMCP`✓ + `ChangeAgentDef`/`Command`/`Rule`/`OutputStyle` | **WAS A HOLE** → TRDD-JWE3CFLV |
| `[id]/local-plugins` | `ChangePlugin` — `gate0Auth` @4632 | COVERED |
| `[id]/metadata` | `ChangeMetadata` — `gate0Auth` @7574 | COVERED |
| `[id]/continuity/ensure-resume` | `wakeAgent` @2145 **+** a route-level R42 self-only check | COVERED (doubly) |
| `[id]/hibernate` | `hibernateAgent` — `authorize('hibernate-agent')` @2590 | COVERED |
| `[id]/wake` | `wakeAgent` — `authorize('wake-agent')` @2145 | COVERED |
| `register` | `registerAgent` — `authorize('register-agent')` @1074 | COVERED |
| `[id]/element-inventory` | ledger — target compared against caller | SELF-SCOPED-OK |
| `[id]/messages` | `sendMessage` — `401` if no context @315, `forbidden_sender_mismatch` @318 | AUTHORIZED-ELSEWHERE |
| `[id]/messages/[messageId]` | same service, mailbox owned by path `[id]` | SELF-SCOPED-OK |
| `[id]/metrics` | `denyForeignMetrics` compares caller vs path id | SELF-SCOPED-OK |
| `creation-helper/chat` | no `[id]` param; `isSystemOwner` gate | SELF-SCOPED-OK |

**Score: 1 hole in 12.** The forward-only tier was worth pinning: the theory it encodes held for 11
and failed for 1, and the 1 was the removal path for another agent's `.claude/rules/`.

Nine of the twelve were measured by two sub-agents, each given a positive control so a broken
needle could not report clean. **Every verdict acted on was re-checked first-hand** — which is how
the second finding surfaced: a worker correctly reported the four `agents-core-service` routes
COVERED (true, and the question I asked), and reading REACHABILITY rather than PRESENCE showed
`wakeAgent`/`hibernateAgent` gate on `if (authContext)`, so an omitted context SKIPS the check.
Not reachable today — all ~18 callers pass one — but it is the shape `element-management-service`
abolished, with a comment still advertising it. Filed as **TRDD-FRRJ80YQ**.

One instrument note, because it cost a reconciliation: my own count of authorization calls in
`agents-core-service.ts` read **7** and the worker's read **6**. The worker was right — line 1493
is a COMMENT (`// callers must satisfy authorize('link-session', agentId).`). Use-vs-mention, in my
grep, on the same night I recorded that trap twice.

Reports (gitignored): `reports/cavctull-forward-only/20260822_2216*`, `…_2217*`.

## Approval log

- 2026-08-22T21:47:44+0200 — Guard landed by main. Ledger seeded, not enforced-from-empty; the two
  open boxes are per-route review work and are deliberately NOT swept.
- 2026-08-22T21:34:26+0200 — MANDATE issued by main (min-approval-requirement: manager). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-08-28T23:31:46+0200 — ledger 15 → 11 by hub-claude; the 4 removed were owner-gated all along (needle blind to `enforceSystemOwner`). Remaining: `health` (decided, stays) + 10 creation-helper (DQVPODKW).
- 2026-08-28T23:32:50+0200 — review-fork settle: `isSystemOwner` PRODUCER read (`lib/agent-auth.ts:382-386`): `!authResult.agentId` (model off) or `!agentId && userTitle ∈ {maestro, maestro-delegate}` (model on) — an agent-token principal always carries `agentId`, so the flag is FALSE for every agent under both branches; `enforceSystemOwner` is human-only, not `enforceAuth` renamed. Placement: in all 4 routes the call is the FIRST statement of the only mutating export (`#114: System-owner only — blocks agent tokens`). `[id]` dir verified present (41 routes, 14 `authorize(` as positive control, 0 `enforceSystemOwner(`).
- 2026-08-28T23:33:42+0200 — settle 2: `authenticateAgent` (`lib/agent-auth.ts:60-243`) yields `agentId: undefined` with no error ONLY from a VALID dashboard session cookie (`validateSessionWithUser`; the bare `return {}` is a valid session lacking `userId`). No loopback / remote-IP / internal-header principal exists, so a local agent can satisfy `enforceSystemOwner` only by presenting the owner's login cookie — the human principal itself. `userAuthorityModelEnabled` defaults false, so "system owner" = any valid dashboard session; agent tokens (Bearer / X-Agent-Id / IBCT) always set `agentId`.
- 2026-08-28T23:34:18+0200 — CORRECTION to settle 2 (brace-balanced enumeration of all 19 `return {` sites in `authenticateAgent`, 3 lack both `agentId` and `error`): lines 85/88 = valid dashboard session cookie; line 155 = a Bearer token whose AID record is a USER identity (`{userId, userTitle: aidRecord.user_title}`, the R35/R40 host-approved-user path). So agentId-less principals are HUMAN identities (cookie or user-AID token), not only the cookie. Verdict unchanged: no agent identity reaches `isSystemOwner`; a user-identity token is the human's own credential.
- 2026-08-28T23:34:39+0200 — settle 3: `authenticateFromRequestAsync` (IBCT, agent-auth.ts:268-312) returns only `error` or `{agentId, …}`, else delegates to the sync `authenticateAgent` enumerated above. Instrument note: my first per-route grep for `enforceSystemOwner(request)` false-negatived on `sync-defaults` (it passes `req`); the test's needle `\benforceSystemOwner\(` is argument-agnostic, so the shipped guard was never affected.
- 2026-08-28T23:35:31+0200 — settle 4 (the mint): the ONLY writer of `subject_type: 'user'` is `lib/aid-token.ts::issueUserGovernanceToken` (:425-460) and it has ZERO callers in `app/`, `lib/`, `services/` (hits only in two archived TRDDs); no `app/api/**/route.ts` mentions `subject_type`, so no request body can choose it. Line 155 is unreachable today. The `isSystemOwner ← !agentId ← human-only` chain is closed at the mint: nothing mints a user-AID, and agents cannot ask for one.
- 2026-08-28T23:36:26+0200 — settle 4 widened (review): `subject_type|subjectType|issueUserGovernanceToken` over every `.ts/.tsx/.mjs/.js/.sh/.py` in the whole tree (scripts/, server.mjs, the ledger store included; comments, tests, type declarations and the `'agent'` literal excluded) → 6 hits: 4 inside the dead function (aid-token.ts:40,420,425,439,460) and the one READ at agent-auth.ts:136. No passthrough writer, no CLI minter, no re-export. Mint dead on every axis.
- 2026-10-17T09:11:50+0200 — LAST BOX CLOSED by main-agent@ai-maestro: the collection ledger is down to one entry, and every route of the original 19 is decided. Final two this session: (1) creation-helper/kill was a real, low-severity hole (any authenticated agent could kill the owner's Haephestos wizard session); fixed IN PLACE in 0bd42ffb4 (enforceSystemOwner), not on its own card, because it is the same one-line pattern as the six siblings DQVPODKW fixed in place; its only callers are the owner dashboard (app/page.tsx:146 beacon, :455 fetch); the owner's path is unchanged (both helpers authenticate the same identity), and the Haephestos heartbeat watchdog is the backstop if a beacon ever fails; that the beacon reaches the route today is inferred from the Beacon spec, not measured. Test tests/unit/creation-helper-kill-system-owner.test.ts, neuter rerun by main-agent (MEMBER and MANAGER red, restored byte-exact). (2) health is DECIDED authenticated-only (SSRF-guarded outbound probe, mutates nothing; decision recorded in the route by DQVPODKW) and stays in COLLECTION_UNREVIEWED BY DESIGN, because that test's invariant pins caller authorization; a later change could move it to an explicit accepted list.
- 2026-10-17T09:11:51+0200 — COMPLETE by main-agent@ai-maestro. archived as complete (from column todo).
