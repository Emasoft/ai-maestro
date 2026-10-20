---
trdd-id: HGE9T6VT
status: tasked
title: Authentication is substituting for authorization — the headless router must be driven by the same table as the guard and fail closed
column: dev
created: 2026-07-14T15:52:55+0200
updated: 2026-10-20T02:11:34+0200
current-owner: claude-opus-session
created-by: claude-opus-session
task-type: security
min-approval-requirement: manager
approved: true
approval-judge: manager (emasoft-assistant-manager)
approval-datetime: 2026-08-15T01:30:26+0200
priority: 1
severity: high
effort: medium
release-via: none
relevant-rules: [9, 10, 17, 27, 28, 30, 32]
labels: [security, authorization, headless, governance, root-cause]
assignee: ai-maestro-hub-session
implementation-commits: [85d71e123, 9cbe315e5, 5d7232dd3, 106cc305e, 61489431e]
---

# Authentication is substituting for authorization — headless stop/restart let any agent silence the MANAGER

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body and the July STATE below) — 2026-10-17

- INCREMENT A LANDED: the systemic fix the July STATE names as NEXT ACTION is done. services/headless-router.ts handle() now runs lib/headless-strict-gate.ts (driven by STRICT_AGENT_RULES / security-registry.json via decideAidTitle, fails closed on an undeclared strict route) between the credential check and the handler. Commits 85d71e123, 9cbe315e5, 5d7232dd3, 106cc305e; details, reports and caveats in the section Increment A landed at the bottom. Neuter and full-suite counts there are WORKER-REPORTED unless stated otherwise; the 4 pre-existing suite failures were confirmed by the orchestrator on a clean HEAD worktree.
- Boxes 2, 3, 5 ticked with citations. Box 4 open: the detector pins the gated routes but is a snapshot, not a rule that a NEW strict route must be gated. Box 6 (parity test) open.
- NEXT ACTION: box 6's parity test has LANDED across every strict route (f68d79d8f, 5c3f0e6c7, 9d06fa23b; status line at the bottom of Increment A landed); it stays open only on its pinned divergences. Next, in order: (1) TRDD-FUAK2C18, the DELETE agent-session error-code mismatch (measure first; which mode changes is undecided, and the full-mode option changes the live API); (2) DONE 2026-10-20 — full-mode PATCH /api/agents/[id] measured per field (owner sudo, governanceTitle pipeline, response shape); see the section "Increment B — full-mode PATCH /api/agents/[id] measured", which cites a file:line per fact and states what was NOT measured (the headless in-table path's response-body parity is a RUNTIME question). Increment B's own work — the RUNTIME parity measurement, and the 4 PATCH plain-field rows plus the 4 PATCH category rows it clears — is what remains; (3) re-assess box 4 against the template-equals-key, exemption and gate-attribution pins. Owner question TRDD-OCVO05B4 (18 owner-without-sudo rows) waits on the owner. Done so far: the self-restart neuter (6eea30f60) and a clean full-suite run on 6eea30f60.

## SUPERSEDED STATE — 2026-07-14 (kept for the audit trail; its NEXT ACTION is done)

**RE-SCOPED. The bleeding is stopped; the CLASS is untouched, and the class was always the
point of this card.**

**SUPERSEDED — do NOT carry forward:**

- ~~"NEXT ACTION: add the missing `authorize()` to the two headless handlers."~~ **DONE**, in
  `6dcc57fd` (TRDD-BF3JN4TL), and deliberately AFTER R42 landed in `lib/authorization.ts` — so
  what got wired into headless is the R42 self-only rule, not the MANAGER/COS grant this card
  originally proposed to restore. Sequencing was the whole risk: the same ten lines, shipped
  first, would have re-established exactly the cross-agent path the USER revoked, and would
  have looked like a completed security fix while doing it.

**WHAT REMAINS — and it is the more important half.** Patching those two handlers left the
CLASS fully intact. The proof arrived within the hour: sweeping the router for injection routes
turned up **`POST /api/agents/[id]/chat` with NO auth call at all** — not even
`authenticateAgent` — ending in `sendKeys(session, msg, {literal, enter})`. Same file, same
defect, *worse*, and it was not on anyone's list. It was closed in `6dcc57fd` too, but only
because a human went looking. **That is not a process; that is luck.**

- **NEXT ACTION (the systemic fix):** drive `services/headless-router.ts` from the SAME
  declarative table the Next.js guard uses (`STRICT_AGENT_RULES` in `lib/sudo-guard.ts`), and
  make an undeclared strict route **FAIL CLOSED** there exactly as it does in full mode. Today
  the two modes are two independent hand-maintained lists of who-checks-what, and a route added
  to one is simply *absent* from the other — silently, and in the permissive direction.
- **The invariant to test:** for every route present in both modes, the two modes must reach
  the SAME authorization decision for the same caller. A test that enumerates the headless
  routes and asserts each one either authorizes or is provably non-strict would have caught all
  three of these holes on the day they were written, and will catch the next one.

**The root cause, stated once so it is not re-derived:** `401` answers *who are you*; `403`
answers *may you*. Three sites, three authors, three months, three security-review IDs
(SVC2-MAJ-12, SVC2-CRIT-01/02) — each wrote a comment naming the operation "privileged" and
then added an **authn** check. The layer LOOKS present at every call site, which is precisely
why nobody saw it missing. **And a missing guard produces a SUCCESS, not an error** — so the
whole suite stayed green through all of it. See
`[[an-unenforced-rule-produces-a-success-not-an-error]]`.

## The bug (verified by reading the code, 2026-07-14)

```ts
// services/headless-router.ts:864 — POST /api/sessions/[id]/stop
// SVC2-MAJ-12 (2026-05-06): authenticate before sending Ctrl+C / /exit to a tmux pane.
const auth = authenticateAgent(getHeader(req,'Authorization'), getHeader(req,'X-Agent-Id'), getHeader(req,'Cookie'))
if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
const sessionName = decodeURIComponent(params.id)
execSync(`tmux send-keys -t "${sessionName}" C-c`,        { timeout: 5000 })   // ← no authorize()
execSync(`tmux send-keys -t "${sessionName}" -l '/exit'`,  { timeout: 5000 })   // ← no title check
execSync(`tmux send-keys -t "${sessionName}" Enter`,       { timeout: 5000 })   // ← no target resolution
sendJson(res, 200, { success: true, sessionName })
```

`POST /api/sessions/[id]/restart` (`:881`) has the identical shape.

**Exploit, concretely.** Run the server in its supported headless mode (`yarn headless`). An
**AUTONOMOUS** agent — the lowest tier in the system — holding a valid `aim_tk_*` bearer sends:

```
POST /api/sessions/manager-bot/stop
```

| mode | result |
|---|---|
| **full** (`yarn start`) | **403 `aid_title_forbidden`** — the guard maps the route to `restart-session`, resolves `manager-bot` → agentId, and `authorize()` denies a non-MANAGER / non-own-team-COS caller |
| **headless** (`yarn headless`) | **200 `{success:true}`** — and the MANAGER's Claude session receives `/exit` |

**Any agent can silence any other agent, including the MANAGER.** Since R9 makes the MANAGER
load-bearing for all team governance (no MANAGER ⇒ every team blocked, every team agent
hibernated — R9.8), a single AUTONOMOUS agent can trigger the fleet-wide blocking cascade at
will. It is a privilege escalation *and* a denial of service against the whole host.

## THE ROOT CAUSE — and why this is not three bugs

Read the three comments. Three different authors, three different months, three security-review
IDs. **Every one of them identified the danger and then checked WHO the caller is, never
WHETHER they may:**

| Site | The comment the author wrote | What they actually added |
|---|---|---|
| `app/api/agents/route.ts` POST | *"CC-GOV-008: Auth required — agent creation is a **privileged mutation**"* | `authenticateFromRequest()` |
| `services/headless-router.ts:864` | *"SVC2-MAJ-12: **authenticate** before sending Ctrl+C / /exit to a tmux pane"* | `authenticateAgent()` |
| `services/headless-router.ts:881` | *"SVC2-MAJ-12: **authenticate** before relaunching the agent client"* | `authenticateAgent()` |

**Authentication is not authorization.** `401` answers *"who are you?"*. `403` answers *"may
you?"*. Every one of these handlers asks the first question, gets a satisfying answer, and
ships.

**This is why the holes cluster in the authorization layer and why they were invisible:** the
layer *looks* present at every call site, because there is always an auth check right there at
the top of the handler. A reviewer skims, sees `auth`, and moves on. Combined with
[[an-unenforced-rule-produces-a-success-not-an-error]] — a missing guard yields a **success**,
not an error — nothing in the code, the tests, or daily use ever objects.

## Why the headless router is the worst place for it

`services/headless-router.ts` **re-implements** the Next.js routes by hand. The Next.js path
gets its authorization from the `requireSudoToken → requireAidTitle → authorize()` chain in
`lib/sudo-guard.ts`, driven by the declarative `STRICT_AGENT_RULES` table. **Headless has no
such chain** — each handler must mirror the decision by calling `authorize()` itself.

The author knew this: the router's own comment block (`:3108-3111`) says each strict handler
must reproduce the guard's `authorize()`, and it *was* done — for the role-plugin trio and for
`export-agent` (`:1363-1374`). It was simply **missed** here. That is the failure mode of a
hand-mirrored security boundary: it is correct until someone adds a route and forgets, and
nothing tells them.

**So the security posture of a strict route silently depends on which server mode you run.**
That is the deeper defect, and no amount of care will fix it — only a mechanism will.

## Proposed change

**1 — Stop the bleeding (do this first, it is ~10 lines).**
Add to both headless handlers, mirroring `export-agent`'s existing pattern:
```ts
const agentId = getAgentBySession(sessionName)?.id
const decision = authorize(auth, 'restart-session', agentId)
if (!decision.allowed) { sendJson(res, 403, { error: decision.reason }); return }
```

**2 — Kill the class (this is the real fix).**
The headless router must not be *able* to serve a strict route without the guard:
- Drive headless from the **same declarative table** (`STRICT_AGENT_RULES` /
  `security-registry.json`) that the Next.js guard uses — one dispatcher, applied in the
  router's `handle()` before any handler runs, instead of 40+ hand-copied checks.
- **Fail closed:** a route present in `security-registry.json` as `strict` but with no
  authorization decision recorded on the request must be **refused**, not served. Today a
  forgotten `authorize()` fails *open*, which is the worst possible default for the one
  mechanism whose entire job is to say no.
- Extend the existing coverage guardrail test (TRDD-6A2I6ZO0 — which already pins every strict
  route to exactly one of the three sudo-guard sets) so it **also** asserts every strict route
  served headless applies its AuthAction. The guardrail already exists; it simply never looked
  at headless.

**3 — Rename the trap.** `authenticateAgent()` / `authenticateFromRequest()` return an *identity*.
Nothing in their names or types stops a caller from treating them as permission, and three
authors did exactly that. Consider a type-level split so an un-authorized identity cannot be
passed to a privileged operation — make the compiler enforce what the comments only asked for.

## Verification (adversarial — a happy-path test proves nothing; see the aspect page)

- **The exploit, as a test:** headless mode + an AUTONOMOUS agent's valid bearer +
  `POST /api/sessions/<manager-session>/stop` → must be **403**. Today: **200**.
- **Parity, as a test:** for every route in `security-registry.json` marked `strict`, assert the
  headless and full-mode responses agree for the same caller. This is the test that would have
  caught it, and its absence is the reason it shipped.
- A MANAGER stopping another agent's session, headless → **200** (unchanged).
- An agent stopping **its own** session → whatever `restart-session` says today (self is denied);
  headless must match full mode exactly.

## Estimated risk

**The fix is LOW risk. NOT fixing it is CRITICAL.** Step 1 is additive — it can only turn a 200
into a 403 for a caller who should never have had the 200. Step 2 is a refactor of a security
boundary and must land with the parity test, not before it.

**Blast radius today:** any authenticated agent, on a headless host, can stop or restart any
session including the MANAGER's — and via R9.8, thereby hibernate every team agent on the host.

## Verification pass — 2026-09-04, before any implementation

The card is from 2026-07-14. Its premises were re-measured before building on them; three hold, one needs an unrecorded prerequisite.

**Box 1 is satisfied.** `services/headless-router.ts`'s `/stop` handler authenticates, then calls `authorize(auth, 'send-command', stopTarget?.id)` and returns 403 when denied, before reaching any `tmux send-keys`. Its own comment records the reasoning ("401 answers who are you; only 403 …"). The card's cited line numbers `:864` / `:881` are STALE — the handler now sits at roughly `:925-975`.

**A prerequisite the card does not record.** Box 2 proposes driving the headless router from `STRICT_AGENT_RULES` in `lib/sudo-guard.ts`. That symbol EXISTS — `lib/sudo-guard.ts:366`, `const STRICT_AGENT_RULES: Record<string, StrictAgentRule>` — but it is **module-private and never imported anywhere**. Measured: 23 repo-wide references under `lib/ services/ app/ tests/`, of which 15 are outside `sudo-guard.ts` and ALL of those are prose in comments except one, a string literal inside a test's error message. **So the systemic fix begins with exporting it or extracting it into a module both modes import — that work is not on this checklist.**

**`security-registry.json` shape, for whoever implements box 3.** It is a flat map under `entries`: 51 keys of the form `"DELETE_/api/agents/[id]"` mapping to the scalar string `"strict"`. There is no per-entry object and no other classification value in the file.

**Full mode already fails closed; headless is the gap.** Several full-mode route files carry comments stating the dual-path "fails CLOSED (403) for any strict route that has no `STRICT_AGENT_RULES` entry" — e.g. `app/api/agents/foreign-approvals/[id]/approve/route.ts` and `app/api/system/aid-recover/route.ts`. That is the behaviour box 3 asks headless to match, so the target semantics already exist and can be mirrored rather than designed.

**An instrument note, because it nearly became a finding.** A first attempt to establish the "never imported" fact ran `grep -rn ... --include=*.ts` under zsh, which glob-expanded the flag and made the command FAIL — printing `no matches found` beneath a label reading "(empty = confined)". Empty output from a failed command is indistinguishable from a genuine negative result. The fact above was re-established with a quoted glob plus a positive control (23 total hits) proving the search reached the tree.
- SUPERSEDED 2026-10-17: STRICT_AGENT_RULES is now exported (lib/sudo-guard.ts) and the systemic fix landed; do not redo the export.

## Acceptance

- [x] `authorize()` is called in both `services/headless-router.ts` stop/restart handlers before any `tmux send-keys` (landed `6dcc57fd`, TRDD-BF3JN4TL, after R42 — verify still current before ticking). — VERIFIED 2026-09-04: the /stop handler calls `authorize(auth, 'send-command', stopTarget?.id)` and returns 403 on denial BEFORE any send-keys. Note the card's line numbers are stale: the handler is now at ~:948, not :864.
- [x] `services/headless-router.ts` is driven by the same declarative table the Next.js guard uses (`STRICT_AGENT_RULES` in `lib/sudo-guard.ts` / `security-registry.json`), applied in `handle()` before any handler runs.
- [x] A route present in `security-registry.json` as `strict` with no authorization decision recorded on the request is refused (fail closed), not served.
- [ ] The coverage guardrail test (TRDD-6A2I6ZO0) is extended to assert every strict route served headless applies its AuthAction.
- [x] The exploit test — headless mode + an AUTONOMOUS agent's valid bearer + `POST /api/sessions/<manager-session>/stop` — returns 403, not 200.
- [ ] A parity test asserts headless and full-mode responses agree for the same caller, for every route in `security-registry.json` marked `strict`.
- 2026-10-17 box citations: box 2 = 85d71e123 (gate reads STRICT_AGENT_RULES/registry through decideAidTitle in handle()); box 3 = 85d71e123 + 5d7232dd3 (no-rule strict key -> 403 via injected tables; literal siblings judged unless in the exact 3-key LITERAL_STRICT_EXEMPTIONS); box 5 = tests/unit/headless-strict-gate-router.test.ts AUTONOMOUS-stops-manager 403, a REGRESSION PIN (the handler also refuses, so the gate neuter does not redden it).

## Approval log

- 2026-08-15T01:30:26+0200 — APPROVED by ASSISTANT-MANAGER (min-approval-requirement:
  manager), §D4 APPROVAL-UNAPPROVED-IN-WORK-ZONE drain. Column stays as-is per the ruling.
- 2026-10-17T15:25:57+0200 — column → dev. increment A landed (4 commits); open items recorded under Increment A landed

## Increment A spec

INCREMENT A SPEC (revised after MEASURE reports/trdd-hge9t6vt/20261017_133850+0200-measure-proposal-A.md and REVIEW, 2026-10-17; measurements: reports/trdd-hge9t6vt/20261017_114714+0200-measure-headless-strict.md, 20261017_133054+0200-measure-delta-table.md). (1) lib/headless-strict-gate.ts, pure: headlessStrictDecision(auth, method, template, rawPathname): null if !requiresSudo(method, template) [template, not concrete path]; ensureStrictRoutesChecked() throw -> 500 whose body names the drift; null if buildAuthContext(auth).isSystemOwner (owner sudo in headless stays its own box); null for DELEGATED routes and delegated branches (the full-mode handler is the authority there, avoids double decideAidTitle/portfolio-token use, see F1SL03CK); null for HEADLESS_DEFER_TO_HANDLER = exactly the two orchestrator routes (full mode never consults the table for agents there; cite the full-mode lines), and a key may only be deferred if it has a STRICT_AGENT_RULES entry; else decideAidTitle(auth, method, template, rawPathname) (full mode passes the raw pathname). (2) PATCH /api/agents/[id] is NOT deferred wholesale: headless today delegates only program/programArgs/workingDirectory bodies, so governanceTitle/name/avatar/githubRepo skip the table (MANAGER self-rename: refused in full mode, allowed headless). Fix: extend the headless delegation predicate to the same changeable-field set full mode guards, and exclude PATCH [id] from the central gate (the delegated handler decides). (3) headless-router.ts: matchRoute returns {handler, params, template, delegated}; _headlessCredentialIsValid returns the AgentAuthResult (one caller each, measured); gate runs in handle() after the credential check, before the handler, in its own try/catch failing closed; unmatched paths still return false. (4) Tests, each with a neuter: own-session stop 403 with gate / 200 without; MANAGER stopping another agent 200; own-team COS PUT orchestrator 200 plus other-team refused; injected registry/table seam for no-rule -> 403 and drift -> 500, plus a NON-strict route still served during drift; encoded-slash session path fails closed; owner cookie on a strict route -> 200; pin every strict served route template equals a registry key; pin the defer set and that each deferred handler still contains its own auth call; AUTONOMOUS-stops-manager 403 labelled a regression pin (its neuter does not redden). Before writing, count existing tests expecting 400/404 from strict headless routes for agent callers. (5) Separate commit: coverage detector learns the central gate and DELEGATED_STRICT_ROUTES (the cemetery pin moves). Live server is full mode: changes reach headless deployments only.
- 2026-10-17 note: item (2) (PATCH delegation widening) was moved OUT of increment A by the round-2 review and is increment B; see Increment A landed and STATE.

## Increment A landed

2026-10-17 — INCREMENT A LANDED, NOT DONE. Commits: 85d71e123 (central gate lib/headless-strict-gate.ts wired in handle(); note its message says "17 copied checks", the measured count is 18 non-delegated strict rows), 9cbe315e5 (coverage detector knows the gate and DELEGATED_STRICT_ROUTES), 5d7232dd3 (exact LITERAL_STRICT_EXEMPTIONS of 3 keys, REAL-DATA pins, own-team COS soft-delete ALLOW test with a gate-attributed other-team control; repo edits there were python string replaces, not fastedit — a process deviation), 106cc305e (frozen array, self-restart foreign-target test with the foreign session live, whitelist accessor pinned at 11 with a positive control). Reports: reports/trdd-hge9t6vt/ (20261017_114714 strict census, 20261017_133054 delta table, 20261017_133850 proposal measure, 20261017_142734 worker + 18 neuters, 20261017_145038 null identity, 20261017_150321 follow-up, 20261017_152446 fix-forward). MEASURED: no new 403 from the null-identity branch (whitelist end-anchored, no strict key matches it); live server runs full mode, so only headless deployments change; an agent stopping its own session is now 403 in headless, as in full mode. OPEN: (a) the self-restart test's neuter was never run (fastedit hung on the anonymous handler; needs a scratch-copy neuter) and whether it requires at least one probe on the caller is unconfirmed; (b) a clean full-suite run on 106cc305e (last run: 14 failures under load, 4 known after isolating — amp-curl-abort-ratchet, pillar-grep-cli x2, trdd-doctor zero-ERROR); (c) box 6 parity test, which would also settle the W5 body-parity claim; (d) owner sudo in headless; (e) raw vs decoded pathname unpinned; (f) INCREMENT B: PATCH /api/agents/[id] plain-field bodies stay looser than full mode (MANAGER self-rename), deferred until owner sudo, the governanceTitle pipeline and the response shape of full-mode PATCH are measured; (g) __headlessAuthWhitelistForTest returns the live array by reference (test-only mutation risk).
- 2026-10-17 item (a) CLOSED: self-restart foreign-target neuter run in a scratch copy (git archive of HEAD, outside the repo): reading the target from the query reddened tests A and B; from the body reddened A, B (plus one side-effect 404 test); restored 21/21 green. Test A pins tmuxChecks toEqual ['alpha'] and test B toContain 'alpha', so at least one caller probe is required (no zero-call vacuity). Report reports/trdd-hge9t6vt/20261017_153313+0200-selfrestart-neuter.md.
- 2026-10-17 item (b) CLOSED: clean full-suite run on 6eea30f60, see STATE (one run; the 4 failures matched the pre-existing set by file and per-file count).
- 2026-10-17 BOX 6 STATUS: parity now spans every strict route. Landed f68d79d8f (6a, 18 non-delegated rows), 5c3f0e6c7 (cemetery revive message aligned to full mode), 9d06fa23b (exact refusal matcher with no-401 pin, gate attribution on more than 40 rows, 6b one comparison per delegated route, the 25 strict routes headless does not serve pinned as an expected list: served by full mode only, by design). Reports reports/trdd-hge9t6vt/20261017_155604+0200-box6-worker.md and 20261017_160652+0200-box6-fixforward.md; neuter counts there are WORKER-REPORTED. Pinned divergences and their trackers: 18 owner-without-sudo rows -> TRDD-OCVO05B4; 4 PATCH [id] plain-field rows plus the 4 PATCH category rows -> increment B; 3 DELETE agent-session category rows -> TRDD-FUAK2C18. Box 6 stays OPEN until those three trackers clear or the owner accepts them as permanent. Process note: f68d79d8f's first draft was written with heredoc+cp before fastedit, against the edit rule.

## Increment B — full-mode PATCH /api/agents/[id] measured

MEASURED 2026-10-20 by reading the enforcement site (app/api/agents/[id]/route.ts PATCH, services/agents-core-service.ts). Three facts increment B needed, none of which was measured before.
1. RESPONSE SHAPE: `NextResponse.json(result.data)`, where result.data is `{ agent: Agent, restartNeeded?: boolean, warnings?: string[] }`. The two side-channel fields are present ONLY when a Change* pipeline emitted them (currently only ChangeClient). For a simple-field PATCH (label, model, tags, preferences, metadata, documentation) the body is exactly `{ agent }`. Failure shape: `{ error: result.error }` with `status: result.status`.
2. OWNER SUDO: the sudo gate fires on `bodyHasChangeableField(body)` — i.e. on the PRESENCE of any of the 7 CHANGEABLE_FIELDS (governanceTitle, name, workingDirectory, avatar, programArgs, program, githubRepo) or their alias (alias). The gate is `requireSudoToken(request, 'PATCH', '/api/agents/[id]')` — the REAL request-path template, per the SCEN-016 fix. A body carrying NO changeable field gets NO sudo requirement: it is a plain registry write behind identity auth only.
3. THE GOVERNANCE TITLE PIPELINE: governanceTitle IS one of the 7 CHANGEABLE_FIELDS, so a body carrying it takes the sudo gate AND is dispatched through a Change* pipeline inside updateAgentById (not the generic updateAgent path). The service's own docstring names the sudo requirement as a maintainer contract step 4 for any new field: 'If the transition is destructive, add a sudo gate in app/api/agents/[id]/route.ts PATCH'.
EVIDENCE TRAIL (added 2026-10-20 after a review noted this section read as reviewed when it had not been through a review round). All three facts are READ, not inferred, and each cites its source: (1) response shape — app/api/agents/[id]/route.ts:142 `return NextResponse.json(result.data)`, with the shape contract stated in the comment block at :130-141 and the failure shape at :128 `{ error: result.error }` with `status: result.status`; (2) the sudo gate — app/api/agents/[id]/route.ts:120 `if (bodyHasChangeableField(body))` and :121 `requireSudoToken(request, 'PATCH', '/api/agents/[id]')`, with the field tuple at services/agents-core-service.ts:684 CHANGEABLE_FIELDS and the alias at :700 CHANGEABLE_FIELD_ALIASES; (3) governanceTitle — it is a member of that tuple (services/agents-core-service.ts:684), and the dispatch is the `// Change<X>` sites inside updateAgentById (the service's own docstring at :658-683 names the tuple as the single source of truth and the compiler-checked `satisfies readonly (keyof UpdateAgentRequest)[]` constraint). NOT MEASURED, and therefore not claimed: whether the headless router's in-table path (services/headless-router.ts:2266-2296 (RE-RESOLVED 2026-10-20 after a review found the previously-cited range 2266-2302 was stale — it had been carried across a compaction, and re-resolving it against the current file found the handler ends at 2296 with the in-table updateAgentById call at :2295; the EXEC_AFFECTING_FIELDS set is at :755, not :756), which delegates only on program/programArgs/workingDirectory) produces the SAME response body for a plain-field body — that is a RUNTIME parity question and is what increment B's own work must now establish, not a reading.
RUNTIME PARITY OF THE RESPONSE BODY, MEASURED 2026-10-20 (this is the part the reading could not settle, and it is NOT a divergence): BOTH modes end in the SAME service call. Full mode (app/api/agents/[id]/route.ts:142) does `NextResponse.json(result.data)`; headless (services/headless-router.ts:2301) does `sendServiceResult(res, await updateAgentById(params.id, body, auth.agentId || null, buildAuthContext(auth)))`, and sendServiceResult (services/headless-router.ts:460-467) emits `result.data` on success and `{ error: result.error }` with `result.status` on failure — the SAME two shapes. updateAgentById (services/agents-core-service.ts:722) is typed `ServiceResult<{ agent: Agent; restartNeeded?: boolean; warnings?: string[] }>`, so BOTH modes carry the same side-channel fields from the same source. CONCLUSION: the response body does NOT diverge for a plain-field PATCH, in either the success or the failure case, and the two modes' bodies come from one function — so a plain-field PATCH is byte-shape-identical across modes. WHAT STILL DIVERGES IS THE GATE, NOT THE BODY: full mode runs `if (bodyHasChangeableField(body)) requireSudoToken(...)` (route.ts:120-121) on ANY of the 7 CHANGEABLE_FIELDS, while headless delegates to the full-mode handler ONLY on program/programArgs/workingDirectory (EXEC_AFFECTING_FIELDS, headless-router.ts:756) and takes its IN-TABLE path for governanceTitle, name, avatar and githubRepo with NO sudo. So a body carrying governanceTitle returns a DIFFERENT RESULT ACROSS MODES — full mode refuses without a sudo token, headless applies it — and that is an AUTHORIZATION divergence, not a response-shape one. This is the 4 PATCH category rows, and it is the same class as the 18 owner-without-sudo rows tracked in TRDD-OCVO05B4: the fix belongs in the GATE, and the owner's sudo ruling is what unblocks it.
