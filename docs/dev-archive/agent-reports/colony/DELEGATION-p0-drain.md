# Delegation plan — P0 drain (the queue the fleet-recovery campaign missed)

Units: 4

## Why this ledger exists

The fleet-recovery campaign (`DELEGATION-fleet-recovery.md`) drained the **ask queue** (70→38)
and the **proposal queue** (56→17) and then reported complete. It never looked at
`design/tasks/`. That column holds **46 unblocked `todo` cards, 9 of them P0**, and four of those
P0s carry `min-approval-requirement: none` — authorized, unblocked, and untouched for weeks.

Declaring a campaign done with a full queue one column over is the exact failure the owner opened
the session by naming. This ledger is the correction.

## Triage of the nine unblocked P0s

| card | floor | verdict |
|---|---|---|
| `X4RK1NUW` | `none` | **MINE** — unit 1 |
| `8RVDY7ND` | `none` | **MINE** — unit 2 |
| `96ZED7BA` | `none` | **MINE** — unit 3 |
| `5YRLA53W` | `none` | **MINE** — unit 4 (coordinator-held) |
| `0GCIMQ9F` · `0N792LL5` · `CVQJNW3A` · `WLWHVMKT` | `user` | correctly parked — owner floor, already in the owner batch |

## Units

| # | Unit | Files (mine) | Worker | Acceptance | Status |
|---|------|--------------|--------|------------|--------|
| 1 | `X4RK1NUW` — server absorbed `oauth-rotator-tick` but is not actually running it | `lib/oauth-rotator/**`, `server.mjs`, `services/auto-update-service.ts`, its own card | lean-worker | every `- [ ]` box on the card is `- [x]` with evidence, or the card says why not | **verified** (4/5; box 4 needs a 48h window — and see the deployment gap below) |
| 2 | `8RVDY7ND` — server must REFUSE a governance inject unless the target is blocked | `app/api/**` inject route, `services/**` inject path, its own card | lean-worker | same | **verified** (6/6, neuter run by me) |
| 3 | `96ZED7BA` — the scenario suite was testing the opposite of what matters | `tests/scenarios/**`, its own card | lean-worker | same | **verified** (4/5; box 5 out of scope by my instruction) |
| 4 | `5YRLA53W` — the board is not draining and the completion gate is vacuous | `design/tasks/*5YRLA53W*.md`, `design/tasks/*8GBIQMEP*.md` | **coordinator (me)** | its 2 remaining boxes resolved (closed, or open with a TRUE blocker named) | **verified** |

**File ownership is disjoint by construction:** unit 1 owns the rotator, unit 2 the inject route,
unit 3 the scenario tree, unit 4 the board tooling. No two workers touch a file. Unit 4 is held by
the coordinator precisely because it ranges board-wide and would collide with everything.

## Standing constraints handed to every worker

- **Node 22 is an ABI constraint** — run tests as `bash scripts/with-node.sh yarn test`. This shell
  is v26.5.0 against `engines <26`; a bare `npx vitest` bypasses the gate and fails as a product bug.
- **Never edit with `sed`/`perl -i`/a script.** Edit tool only. Reading with `sed -n` is fine.
- **Never `git add -A`/`.`** — stage by name.
- **Do not push. Do not open a PR.** Commit locally; the owner rules on delivery.
- **Write the report file EARLY and append to it.** A worker that dies without checkpointing loses
  everything, and a stalled worker is indistinguishable from one that found nothing.
- **"NOT VERIFIED" and "VERIFIED ABSENT" are different tokens.** Never collapse them.

## Open check against unit 2 (recorded BEFORE its report arrives, so its report cannot set the bar)

At **2026-08-21T23:0x**, while unit 2 was still running, the editor surfaced a type error in a
file inside unit 2's scope:

```
queue-enqueue-authorization.test.ts:138
  Argument of type 'NextResponse<{ error: string; }>' is not assignable to parameter of type 'null'. [2345]
```

I did **not** touch the file — unit 2 owns it, and two writers on one file is exactly what this
ledger's disjoint-ownership rule exists to prevent. Its brief already tells it to run
`npx tsc --noEmit`.

**The check:** if unit 2 returns claiming a clean type-check while this error still stands, the
report is false and the unit is not verified. Writing the expectation down first is the point —
a bar set after reading the report is a bar the report has already cleared. (This is the same
failure as unit 6 in the previous campaign, which reported two GitHub rulings that had never been
posted and which I relayed onward as fact.)

## Integration pass (coordinator — units passing individually is not the same as passing together)

- `npx tsc --noEmit` → **exit 0, 0 errors**.
- `bash scripts/with-node.sh yarn test` → **exit 1, ONE failure**:
  `tests/governance/specs-in-sync.test.ts` — `DRIFT: design/specs/aimaestro-scripts-spec.md`.
  **Attributed before fixing, and it was MY debt, not a worker's.** Earlier today the issue-#149
  fix corrected `scripts/aimaestro-trdd.sh`'s header (the local owner is NOT exempt from strict
  routes); `design/specs/` is GENERATED from those headers and I never regenerated it. Fixed with
  `yarn specs:gen` — the generator owns that file, so this is the sanctioned write, not a
  hand-edit of a generated artifact. Commit `5eacd8c7`.
  **Nothing in `tsc` or lint can see this class of gap** — a source edit whose artifact is
  generated is unfinished until the artifact is regenerated in the same change, and only the sync
  test catches it.
- Re-run: `yarn test` → **exit 0, 0 failed tests**.
- `yarn trdd:doctor` → exit 1 (findings = the pre-existing baseline), **`ZONE-MISMATCH 0`**,
  **`GRAPH-BLOCKED 0`**, **ERROR ×1** (unchanged).
- Scope check: `git status --short` clean; no unit wrote outside its declared file set.

## After verification — the drain itself (verifying a unit is not the same as closing its card)

All four units were verified and **all four cards were still sitting in `todo`**. Verification and
drainage are different acts, and stopping at the first is how the WORK columns fill with finished
work.

| card | landed at | why |
|---|---|---|
| `8RVDY7ND` | **`complete`, archived** (`54bb81a8`) | 6/6 boxes, `release-via: none`. Its `npt: [89LVZSQ0]` edge was dropped **on measurement**: the "child" was created 13 min BEFORE the parent, declared no `derived:`/`parent-trdd:`, and after `LT5N2JA4` was corrected this card was its last holder corpus-wide. Not converted to `blocked-by:` either — the card waits on nothing. |
| `5YRLA53W` | `blocked` (`1f676175`) | genuinely gated on `8GBIQMEP`; now says so |
| `X4RK1NUW` | `todo` + `review-after: 2026-08-24` (`70c35ece`) | its 48h soak cannot BEGIN until the owner restarts (decision #38), so `todo` alone was a lie |
| `96ZED7BA` | `todo`, untouched | **deliberately not parked** — its open box is a live suite run someone can genuinely pull tomorrow, and the card names its own closer. Parking it would hide available work. |

Board: `todo` **46 → 44**, `blocked` 15 → 16. `ZONE-MISMATCH 0` / `GRAPH-BLOCKED 0` after every move.

**Next pull, and why I did not take it:** `8GBIQMEP` is now the highest-value unblocked card (P0,
`min-approval-requirement: none`, and closing it releases a P0). But it is a corpus-level schema
question with a real fork — a repo-local field consumed only by our own linter is floor `none` and
mine; changing the shared TRDD `blocked-by:` semantics is a governance change needing janitor
coordination and a higher floor. **Its declared floor may be under-classified**, which is a D4
watchdog matter, not something to improvise past at 23:15.

## Gate report

**4 units, 4 verified.** Not one accepted on its own report: unit 1's GitHub comment read off
GitHub, its runtime claim read off the live status file; unit 2's neuter run by me; unit 3's ticks
spot-checked against the source with a positive control; unit 4 was mine and checked against the
linter. Three boxes remain open across the four cards and **every one is honestly open** — a 48h
soak window, a live browser re-run I forbade, and a corpus-level vocabulary gap now tracked as a
named blocker.

## Evidence

_(coordinator verification is appended here as each unit returns — a ledger with rows marked
`verified` and nothing under this heading is a failed ledger)_

- **2026-08-21T23:05 — UNIT 2 VERIFIED, and it cleared the bar recorded BEFORE it reported.**
  Commit `97891655`. Report: `reports/colony/unit2-8RVDY7ND.md`.
  - The pre-registered check: `npx tsc --noEmit` → **exit 0, 0 error lines, 0
    `queue-enqueue-authorization` hits**. The error I logged while it was still running is gone.
  - Card reads **0 open / 6 done**, matching its `[DONE] 6/6`. Tree clean.
  - **I ran the neuter myself** rather than accept its claim, because a test that passes with its
    guard removed pins nothing. `if (!authz.allowed)` → `if (false)` in
    `app/api/agents/[id]/queue/route.ts`: **3 of 8 tests reddened**; restored via
    `git checkout --` (safe *only* because the tree was committed first) → **8/8 green**.
    Non-vacuous.
  - **The finding is real and it is a security hole, not hygiene:** the queue POST called neither
    `authorize()` nor any cross-agent check, so ANY authenticated agent — any title, any target
    state — could enqueue an arbitrary command into ANY other agent's live terminal. Worse than
    the R42.8 unblock exception (which at least demands the target be blocked), and the DELETE
    sibling's own doc comment already claimed *"Enqueue is gated"* — **a comment asserting a guard
    that did not exist.** Fixed with the same `send-command` matrix every sibling drive route uses.
  - Process note: the repo ships `scripts/dev/neuter`, which refuses to run unless the file is
    committed first — exactly the failure mode it guards. I hand-rolled the neuter and got the
    ordering right by luck; use the tool next time.
- **2026-08-21T23:05 — UNIT 1 VERIFIED (4/5), AND THE COORDINATOR PASS FOUND WHAT THE UNIT COULD
  NOT SEE.** Commit `1a4b8cdf`. Report: `reports/colony/unit1-X4RK1NUW.md`.
  - Card reads 1 open / 4 done, matching `[PARTIAL] 4/5`; the open box needs a real 48h window, so
    it is honestly open.
  - Box 5 asserts an **external side effect**, which is precisely where a worker lied to me earlier
    today — so I read GitHub, not the report: `gh issue view 95` → last comment
    **2026-08-21T21:01:58Z**, correct self-identification byline, no `@`. Real. (It says "3/5"
    because it was posted mid-run, before the 4th box closed — a snapshot, not a false claim.)
  - Box 1 verified at **runtime**: `~/.aimaestro/oauth-rotator-tick-status.json` mtime **34 s old**.
    Positive control — `stat` on a file I knew was fresh — confirms the instrument sees movement.
    **My first attempt returned nothing and that was MY bug, not the data:** `find … -o … -print0`
    binds `-print0` to the last `-o` branch only, so the stat pipeline got an empty list. A zero
    from a broken needle is not a result.
  - Its added test: `bash scripts/with-node.sh yarn vitest run tests/unit/oauth-rotator-server-tick.test.ts`
    → **29 passed, exit 0**.
  - **⛔ THE GAP, recorded on the card:** box 2's fix is **committed and not running**. Fix authored
    23:02:38; `pm2` instance started 18:29:22 local (4½ h earlier, `restarts=27`); `server.mjs`
    runtime-imports `server-tick.ts` (so a plain `pm2 restart` deploys it — and no restart means
    the old code still executes); the 23:03:01 verdict still reads `"reason":"refresh-dead"`. The
    card titled *"absorbed but not actually run"* now contains a fix that is absorbed and not
    running. **I did not restart** — it drops PTY for every live agent session, so it is the
    owner's call, not a verification side effect.
- **2026-08-21T23:0x — UNIT 3 VERIFIED against the source files, NOT against its report.** The
  worker returned `[PARTIAL] 4/5`; the card independently reads 4 `- [x]` / 1 `- [ ]`, matching.
  Report: `reports/colony/unit3-96ZED7BA.md`. Commit `a05e6d4a`.
  - Spot-checked ONE tick rather than trusting the tally. Claim: the rescinded nudge language
    survives only inside the blockquote that rescinds it. Measured with a SINGLE-token needle
    (a multi-word needle misses hand-wrapped prose that breaks mid-phrase):
    `grep -n 'manager of the test' tests/scenarios/SCENARIOS_TESTS_RULES.md` → **exactly one hit,
    line 1505**, and reading its context puts it inside *"**This section previously said the
    opposite.** … It is rescinded."* under the heading *"Brief the MANAGER — then stop talking"*.
    **Positive control** (a zero or a one is not a result until the instrument is shown to see
    something known-present): `grep -c 'Rule 0'` → **10**. So the single hit is a real single hit.
  - Second spot-check, and the interesting one: `/amp-inbox` still appears **4×** in SCEN-014,
    which looks like a failed tick and is not. Lines 16-17 and 229 NARRATE the old failure
    (*"said 'if idle, type /amp-inbox to check' — so a fleet that could not orchestrate…"*) and
    262-263 are the CORRECTED instruction (*"**never type `/amp-inbox` into the agent to unstick
    it.**"*). **USE vs MENTION** — a token-keyed check cannot tell a file forbidding a pattern
    from a file performing it, and here the file forbids it.
  - `.claude/rules/SCENARIOS_TESTS_RULES.md` is a **symlink** (`ls -la` → `lrwxr-xr-x`) into
    `tests/`, so a repo-wide grep counts this text twice; the checks above were scoped to `tests/`
    on purpose.
  - The remaining open box is the live 009→011→022→014 re-run. It is open **because I forbade it**
    (the suite drives a real browser, creates real agents under `~/agents/`, and can create public
    repos). Out-of-scope-by-instruction, recorded as such on the card — not a shortfall.
- **2026-08-21T22:57 — UNIT 4 VERIFIED (coordinator-held, so this is my own work checked against
  the tool, not a self-report).** Commit `1f676175`.
  - Box 2 closed **on measurement**: `gh issue view` → `#102 CLOSED 2026-08-21T19:59:40Z` (closed
    with a citation by the ask-queue pass — the "human's call" the box reserved, taken through the
    sanctioned route) and `#95 OPEN`, but no longer stale: it is the tracking issue for
    `X4RK1NUW`, which is unit 1 of this ledger, in flight. Premise *both open, both stale* is
    false in both halves.
  - Box 1 **NOT** closed — and that is the correct outcome. The vocabulary gap is real and open.
    What was wrong was the **column**: the card sat in `todo` with `blocked-by: []` for 19 days,
    gated on `8GBIQMEP`, naming nothing — while its own open box demands that every card sitting
    still name a TRUE blocker. Fixed by obeying itself: `column: blocked`,
    `pre-block-column: todo`, `blocked-by: [8GBIQMEP]`.
  - `8GBIQMEP` raised `priority: 1 → 0` (it now gates a P0) and the edge wired both ways — it had
    cited `5YRLA53W` as parent context with nothing pointing back.
  - Tool check: `bash scripts/with-node.sh yarn trdd:doctor` → **exit 1** (findings, the
    pre-existing baseline: `ERROR BODY-STATE-CLAIM ×1`, unchanged), **`ZONE-MISMATCH 0`**,
    **`GRAPH-BLOCKED 0`** (so the new blocker edge resolves to a genuinely open card), and
    `grep -c -e 5YRLA53W -e 8GBIQMEP` over the report → **0**: neither edited card is itself a
    finding. Exit 1 is read as *findings*, never as *could-not-run* — that is `2`.
- **2026-08-21T22:5x** — gate + triage re-derived first-hand, not inherited from the summary:
  `grep '^column:' design/tasks/*.md | sort | uniq -c` → 46 `todo`; the unblocked-P0 loop returned
  9 cards; per-card `grep -m1 '^min-approval-requirement:'` split them 4 `none` / 4 `user` (+1
  legacy-named). The 4 `none` cards are units 1-4.
