# ARCHITECT — design + backburner lane triage

**Status: PARTIAL — BLOCKED on agent auth. Zero cards moved, zero fields written, nothing mutated.**

- Repo: `~/ai-maestro`, branch `governance-rules`, working tree clean at start and unchanged by this pass.
- Mandate: hub (`ai-maestro-e7`), ARCHITECT is single writer for `column: design` (8) and `column: backburner` (14).
- Written by: ARCHITECT session (EMASOFT-ARCHITECT-AGENT workdir), read-only pass only.

## 1. The blocker (why nothing moved)

Every `aimaestro-trdd.sh` route — **read verbs included** — returns `HTTP 401 auth_required` from this
session:

```
$ aimaestro-trdd.sh search --column design
Error: HTTP 401 — auth_required
Hint: agents authenticate with AID_AUTH (export AID_AUTH="$(aid-auth.sh)").

$ aid-auth.sh
ERROR: No authentication method available. Set AID_AUTH env var or run aid-init.
```

- `AID_AUTH` unset, `AIMAESTRO_SUDO_TOKEN` unset in this session.
- `aid-auth.sh` is on PATH but has no identity to mint from — this session was never `aid-init`-ed.
- The 401 proves the **server is up and reachable**; this is a credential gap, not an outage.

I did **not** run `aid-init` and did **not** use the human `aimaestro-governance.sh login` path: registering
a fleet identity, and authenticating as the human owner with their stored governance password, are both
outside what a peer mandate can authorize. That decision belongs to the USER.

The mandate's HARD CONSTRAINT (write through the serialized CLI, never hand-edit `design/`) is correct and
was honoured: with the CLI unusable, the correct action was to stop writing, not to bypass it.

**Unblock = give this session an agent identity** (`aid-init` for the ARCHITECT agent, or export a valid
`AID_AUTH`). Then items 3–5 below are mechanical.

## 2. What I did complete (read-only, no CLI needed)

### Derived-TRDD invariant audit — CLEAN

Ran a full-corpus check over **484 cards** across `tasks/ proposals/ archived/ refused/` (not just my 22 —
an orphan's parent can sit in any column, so a lane-scoped grep cannot see it):

| Invariant | Result |
|---|---|
| V1 `derived: true` ⇒ `npt: []` **and** `eht: []` (depth exactly 1, no grandchildren) | **0 violations** |
| V2 `derived: true` claimed by exactly one parent's `npt:`/`eht:` (no orphan platelets) | **0 violations** |
| V3 claiming parent matches `parent-trdd:` and list matches `derived-kind:` | **0 violations** |
| V5 every id in an `npt:`/`eht:` resolves to a real card (no dangling refs) | **0 violations** |
| V4 (reverse) a card a parent claims must itself carry `derived: true` | **3 violations, all outside my lane** |

The two invariants the mandate flagged as "violated silently" (V1, V2/V3) are in fact **clean corpus-wide**.
Reporting that as measured rather than assuming the pile was dirty.

The 3 V4 reverse-orphans — a parent claims them, but the child never declares `derived: true`:

- `D8OYFG35` (human_review) — claimed by `GY0LJV6S` npt
- `89LVZSQ0` (todo) — claimed by `8RVDY7ND` npt
- `RYFP030K` (complete/archived) — claimed by `TIV1RHMW` npt ← **the only one touching my lane**

`TIV1RHMW` is a backburner card of mine whose `npt: [RYFP030K]` points at a card that is `complete` and
archived. The prerequisite is **satisfied**, so this does not block promotion; it is a labelling gap on the
child (missing `derived: true`/`derived-kind: npt`/`parent-trdd: TIV1RHMW`), and the child is terminal +
archived, so per the frozen-terminal rule it should be left alone rather than back-edited. The other two
are in the ORCHESTRATOR's and COS's lanes — flagged here, not touched.

### Field-gap table — the 8 `design` cards

Which ARCHITECT-owned fields each card still needs before `design → dispatch` (pure grep, no bodies read):

| id | task-type | release-via | test-requirements | audit-requirements | impacts |
|---|---|---|---|---|---|
| 979DBDAA | yes | yes | yes | **MISSING** | yes |
| 47A35BA2 | yes | yes | yes | **MISSING** | yes |
| D0SI66XM | yes | **MISSING** | **MISSING** | **MISSING** | **MISSING** |
| CQD0EP6R | yes | yes | **MISSING** | **MISSING** | **MISSING** |
| 5CIL7A07 | yes | **MISSING** | **MISSING** | **MISSING** | **MISSING** |
| H24DF6ZC | yes | yes | **MISSING** | **MISSING** | **MISSING** |
| U9UNWXMV | yes | yes | **MISSING** | **MISSING** | **MISSING** |
| B7G2R0SX | yes | **MISSING** | **MISSING** | **MISSING** | **MISSING** |

`979DBDAA` and `47A35BA2` are one field from dispatch-ready. `5CIL7A07` already carries a full derived set
(`npt: [6HEF0XLS, X8801GT4]`, `eht: [Y8VPE3NS, U6AS2YWB, 9DYUI97S, 8C1Z42GV]`) — all four EHTs verified
correctly claimed by V2/V3 above.

### Backburner inventory — 14 cards

Read out, not yet triaged (triage decisions need the bodies + a write path):

`F1D89143` security · `N1FYP2AW` refactor · `OZZB3DJA` refactor · `B6XN2VKD` security · `7FTV9MTY` feature ·
`8C1Z42GV` feature (derived eht of `5CIL7A07`) · `PL2QGW18` feature · `1GGQ4HWY` security (derived npt of
`KCRMSNL7`) · `ZUAFN6PB` audit · `ZKQ38TSG` feature · `9HVPW12Z` security · `TIV1RHMW` refactor ·
`35VKIGTC` security · `EZ4B12B9` feature.

Note `8C1Z42GV` and `1GGQ4HWY` are **derived** cards resting in backburner. A derived card's job is to gate
its parent's `complete`; leaving it deferred silently defers the parent's terminal transition too. Those two
need their reason written against the parent's timeline, not judged standalone.

## 3. What remains (mechanical once auth exists)

1. Read the 8 design bodies; set the missing fields above; split 1→N / group N→1 where a card is not atomic.
2. `promote <id> --column dispatch` for each design card that is genuinely designed.
3. Triage the 14 backburner: `promote --column todo`, or write the deferral reason in-card.
4. Bump `updated:` from `date +%Y-%m-%dT%H:%M:%S%z` on every touched card (the CLI does not do it for you).

## 4. Not done, deliberately

- **No hand-edits to `design/`** — the mandate forbids it and the serialization exists for a reason
  (ORCHESTRATOR, COS and INTEGRATOR are writing this same repo concurrently).
- **No `aid-init`, no governance login** — USER-gated, not peer-grantable.
- **No manufactured platelets.** Item 4 of the mandate is respected by construction here: I filed zero
  derived TRDDs, and the one hygiene finding in my lane is recorded above as a verified non-effect rather
  than converted into a card.

## 5. Platelet graph — the fourth check, and the corrected verdict

The hub's correction added a sub-check my first pass did not run: not just "does a derived card carry
`npt`/`eht`", but **"does any card's `parent-trdd:` point AT a derived card"** — a grandchild, which would
make the completion gate undecidable.

Ran it over the same 484 cards (97 of which are `derived: true`): **0 violations.**

Final platelet-graph verdict, all four checks, corpus-wide:

| check | violations |
|---|---|
| V1 derived card carries a non-empty `npt:`/`eht:` | 0 |
| V1b any `parent-trdd:` points at a `derived: true` card (grandchild) | 0 |
| V2/V3 claimed by exactly one parent, `derived-kind:`/`parent-trdd:` agree | 0 |
| V5 dangling `npt:`/`eht:` reference | 0 |
| V4 (reverse) parent claims a card that lacks `derived: true` | 3 |

**The hypothesis that the board's structural damage lives in the platelet graph is refuted.** The graph is
clean. The damage is elsewhere — see §7.

## 6. The 8 `design` cards — disposition, ready to apply

Read each card's `## ⏵ STATE` block (authoritative on resume). Dispositions below; the field-writes from §2
are a precondition for every one of them.

| id | disposition | why |
|---|---|---|
| **U9UNWXMV** | ~~DISPATCH~~ → **stay `design`, USER-gated** — **I got this one wrong; corrected in §10** | Phase 1a/1b landed and Phase 2 was POSTED (not held, as I first wrote). Its real wait — janitor#103 — is SATISFIED, but the next step is explicitly "own TRDDs… On the USER's word". |
| **5CIL7A07** | **DISPATCH** | **Its STATE block is stale.** It says "NEXT ACTION: execute NPT 6HEF0XLS, then X8801GT4" — both are `complete`/archived (verified). The NPT gate is already satisfied; the card has been parked behind prerequisites that finished. |
| **D0SI66XM** | stay `design` — **work is mine** | STATE's NEXT ACTION is a design decision (per allowlist key: does the client read it from the environment → `envVars`, or only from its config file → needs path research), codex + gemini first. Also: the card's own **title is wrong** — `kimi` is not in `SUPPORTED_CLIENTS`, so enforcing settings for it would enforce nothing. |
| **CQD0EP6R** | stay `design` — **work is mine** | NEXT ACTION is "decide the split", then rewrite the phase files so no runner step waits. The decision is the design work; it is not yet made. |
| **979DBDAA** | stay `design` — **USER-gated** | Design complete and post-audit corrected (the `set -e` regression + wrong env key are fixed in-card). BUILD is gated on the USER's explicit go **and** the `governance-rules` merge decision. Dispatching it would put a card in an assignee's queue that cannot legally start. |
| **B7G2R0SX** | stay `design` — **prereq-gated** | NEXT is to RUN SCEN-031, which has real GitHub side effects. Two prereqs unresolved in-card: no `Emasoft` template repo exists, and `AIM_GOVERNANCE_PASSWORD` is unset in the shell. Needs the USER. |
| **47A35BA2** | **terminal decision needed — not mine** | Card asserts ALL autonomous remediation complete across 4 waves, 6 SHAs listed. Residue is coordinate-only: SF3 forged-bearer, the un-authed GET info-leak, the status-route `new RegExp` ReDoS, plus 2 USER decisions. Nothing here is dispatchable; it needs a close-or-split call from MANAGER/USER. |
| **H24DF6ZC** | **FALSE PARK — terminal decision needed** | **USER signed off 2026-07-16** ("the hard gate is CLEARED", all four of D1-D4). Its deliverable — the signed OAuth design — exists. Its own NEXT ACTION points at its *parent*, not at itself. It has held `column: design` for ~5 weeks after its work finished. |

Net: **2 dispatchable** (U9UNWXMV, 5CIL7A07), **2 need a design decision from me** (D0SI66XM, CQD0EP6R),
**2 USER-gated** (979DBDAA, B7G2R0SX), **2 need a terminal decision outside my lane** (47A35BA2, H24DF6ZC).

## 7. Where the damage actually is — parked cards holding a parent hostage

Not the platelet graph (clean) — the **column placement of derived cards whose parent is waiting on them.**

**`KCRMSNL7`** ("Absorb the janitor daemon continuity family (Family A)") is `column: blocked` with
`blocked-by:` naming **10** cards. Its `npt:` carries 23; 13 are already `complete`. Of the 10 live blockers:

- **2 are in my lane** — `H24DF6ZC` (`design`, signed off and done in fact) and `1GGQ4HWY` (`backburner`).
- **7 are in `human_review`** (COS's lane): DXJZM3BW, CHN16JXZ, JBFM8XR0, 5II83KK4, 4QOWVSLU, 99LV0U4I, 9FW92242.
- **1 is `blocked`** (INT's lane): 9ZIF82HI.

**Stating this precisely rather than dramatically: clearing my two does NOT unblock KCRMSNL7.** The dominant
mass is the 7 sitting in `human_review`. My two are necessary, not sufficient — and `H24DF6ZC` is the cheap
one, because its work is *already done* and only its column says otherwise.

The other parent-gating case: **`8C1Z42GV`** rests in `backburner` as an EHT of `5CIL7A07`. A parent cannot
reach `complete` until every EHT is terminal, so as soon as 5CIL7A07 dispatches and builds, this parked EHT
becomes the thing standing between it and `complete`. It should move with its parent, not be judged alone.

**`1GGQ4HWY`** (backburner, NPT of blocked `KCRMSNL7`) is the clearest false park in my lane: an NPT must
finish *before* its parent can reach `dev`, so parking it is not a resting state — it is a hold on the
parent, recorded nowhere on the parent except as one id among ten in `blocked-by:`.

## 8. The 14 `backburner` cards — disposition, ready to apply

Per-card briefs (what each proposes, its evidence-cited state, its real blocker, staleness, atomicity)
are in the companion file `20260820_192348+0200-backburner-briefs.md`. Dispositions below are mine; every
load-bearing claim I acted on was re-verified first-hand against the files, not taken from the brief.

**PROMOTE to `todo` (6)**

| id | why | verified |
|---|---|---|
| **9HVPW12Z** | MANAGER-approved and never started; the fix pattern already ships in-tree (`aimaestro-teams.sh:122`). A route still password-gated after R32 superseded that is a live security gap, not a deferred idea. | `approved: true`, `approval-judge: manager`, `approval-datetime: 2026-08-15T01:30:26+0200` |
| **ZKQ38TSG** | MANAGER-approved, LOW risk, additive field, design question already resolved in-card. Answers a cross-repo ask that has gone unanswered for 7 days. | same approval triple |
| **ZUAFN6PB** | Approved, `effort: small`, and the classifier it needs to copy exists. | `tests/governance/no-handles-in-postable-bodies.test.ts` present on disk |
| **TIV1RHMW** | Its stated blocker is gone: NPT `RYFP030K` is `complete` in `design/archived/`. **Split before dev** — 4 separable parts and the card rates itself HIGH risk (it edits the file governing every agent's permissions and hooks). | RYFP030K terminal (my own V4 pass) |
| **7FTV9MTY** | Overriding the card's own "deliberately NOT `todo`": its precondition is *reading production logs it already writes*. A one-grep precondition is a first `todo` step, not grounds to park. Recording the override rather than silently re-columning it. | l.109 "deliberately NOT `todo`" |
| **1GGQ4HWY** | **Split 1→2, do not promote whole.** Phases A-D/E/G are shipped and the rotator is LIVE (`lib/oauth-rotator/` exists; the USER created `~/.aimaestro/oauth-rotator-tick.enabled`). Only Phase F (REAUTH browser tier) is open. Leaving a live, mostly-finished NPT at `backburner` misreports both the work done and its parent's gate. | l.54 "THE ROTATOR IS LIVE"; `lib/oauth-rotator` present |

**STAY deferred (8), each with the reason written**

- **F1D89143** — security-sensitive auth-surface change, explicitly queued behind the tier-2 security proposals by its own approval note.
- **OZZB3DJA** — external gate; its STATE (2026-07-01) says the janitor's own Claude is finalizing "RIGHT NOW", **7 weeks stale**. Re-verify that gate before any promotion; the deferral is sound, its stated reason may no longer be.
- **B6XN2VKD** — the card insists an untested deny rule is worse than no rule; the gating experiment has not been run.
- **8C1Z42GV** — **genuinely blocked, not parked**: the captured client frames it needs do not exist anywhere in the repo, and acquiring them is the whole task. Correcting my §7 framing: this is a real block. It still means `5CIL7A07` cannot reach `complete` after building, so the two must be sequenced together.
- **PL2QGW18** — explicit, still-current USER priority ("make ai-maestro work perfectly with claude code; the other clients can wait").
- **N1FYP2AW** — gated on lifting a token-burn emergency this card does not control; Phase 1 done, Phase 2 is a paid validation run.
- **35VKIGTC** — the card measured its own precondition and it FAILED (session-scoped scan only; 100% false-positive rate on this repo). Its verdict is "DO NOT BUILD THE GATE". Building would ship false confidence.
- **EZ4B12B9** — MANAGER declined the build 2026-08-15. **Flagging for a terminal call**: a declined-but-kept measurement record is closer to `archived` than to `backburner`; not my lane to move it.

Net backburner: **6 promote** (one of which is a split, one an explicit override), **8 stay deferred**,
**0 untriaged**. Two need a decision outside my lane: `EZ4B12B9` (archive?) and the `1GGQ4HWY` split.

## 9. The two design decisions that were mine to make — MADE

§6 left two cards needing a decision from me before they can move. Both decisions are below, taken
read-only against the code. Neither needs a credential; both are ready to be written into their cards.

### D0SI66XM — the multi-client runtime-env enforcer

**Decision: the card's premise is empty as written. Re-scope it; do not build a 5-client enforcer.**

The card's NEXT ACTION was: per key in the QZL828OD allowlist, decide whether the target client reads it
from the environment (→ `envVars`) or only from its config file (→ needs path research). I read the
allowlist — `lib/claude-settings-enforcer.ts:41-55` — and the question dissolves, because **every key in
it is Claude-Code-specific**:

```
ENABLE_BACKGROUND_TASKS  ENABLE_TOOL_SEARCH  CLAUDE_CODE_FORK_SUBAGENT
CLAUDE_AUTO_BACKGROUND_TASKS  CLAUDE_CODE_RETRY_WATCHDOG  CLAUDE_AFK_COUNTDOWN_MS
CLAUDE_AFK_TIMEOUT_MS  CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS      + askUserQuestionTimeout (top-level)
```

Six carry the `CLAUDE_`/`CLAUDE_CODE_` prefix; the other two are Claude Code feature flags; the top-level
key is part of Claude's own `settings.json` schema. Verified by grep across `lib/` and `src/`: **no
non-Claude file references any of the nine.** So codex, gemini, opencode and kiro read *none* of these
keys — from the environment or from a config file. There is no per-key decision to take, because the
intersection of "the allowlist" and "what another client reads" is the empty set.

This generalizes the kimi finding rather than sitting beside it. The card already noted that enforcing
settings for kimi would enforce nothing because kimi is not launchable. The same is true one level up: a
multi-client enforcer over this allowlist would enforce nothing for *any* non-Claude client. **It is a
gate over an empty set.**

What is actually real on this card, and what should replace it:

1. **The bug it found is fixed** — `resolveRestartBin` had drifted from the client authority; commit
   `26ed75dc` ("fix(restart): resolveRestartBin had drifted from the client authority (TRDD-D0SI66XM)")
   is present. That was the card's genuine yield.
2. **The mechanism question is answered, for when a real cross-client toggle appears**: use
   `ClientCliCommands.envVars` (`lib/client-capabilities.ts:126`), which we own because we build the
   launch command — no per-client config path discovery, no TOML/JSON/YAML writer per client, no
   merge-without-clobber, no user-scope carve-out. The per-client slots already exist (claude carries
   `CLAUDE_CODE_NO_FLICKER`; gemini's comment shows `GEMINI_SYSTEM_MD` is already injected dynamically at
   launch). Finding 3's config-path research is **not needed** and should not be commissioned.
3. **Therefore**: re-scope the card to record (a) the allowlist is Claude-only today, (b) `envVars` is the
   sanctioned mechanism the day a shared toggle exists, (c) kimi/aider/copilot/kilocode are out of scope —
   or supersede it outright. Per the mandate's item 4, this is a **verified non-effect: recorded, not
   filed as new work.** No derived TRDD is warranted.

### CQD0EP6R — the runner/orchestrator split

**Decision: ADOPT the card's proposed split verbatim — with one addition, because the fix as written
re-opens the hole its own root-cause section identifies.**

Adopted as specified: no step inside a runner may say "wait for the fleet"; phase files split by ACTIVITY
so each runner invocation is a bounded UI burst whose precondition is already true when it spawns; the
orchestrator owns the clock and gates the spawns; a stale runner heartbeat is a HARD failure of the
runner, never of the fleet.

**The addition.** The card's root cause is that *a subagent that ends its turn is indistinguishable from
a subagent that finished* — that is precisely why waiting inside a runner is unstable. But its point 3
then says an unmet-precondition runner "returns immediately with `BLOCKED: <precondition>`". A returned
*message* is exactly the signal the root cause just proved is ambiguous: BLOCKED, DONE and DIED all
arrive at the harness as "the turn ended". So point 3 as written re-creates the failure mode one layer
up — the orchestrator would have to infer the difference from prose.

So: **a runner's outcome must be a durable side effect, not its final message** — a non-zero exit
code, or a status file the orchestrator stats — with `BLOCKED`, `PASS`, `FAIL` distinguishable without
reading the transcript. That is a one-line contract change and it is what makes the rest of the split
safe. With it, the card is a dispatchable implementation task (rewrite the phase files to the contract).

## 10. Correction — `U9UNWXMV` is not dispatchable, and neither stated reason was right

I recommended DISPATCH. The hub held it. **We were both wrong, for different reasons, and the card is a
third instance of the pattern this pass keeps finding.**

**My error.** I wrote that the residue was "delivery: the held cross-repo janitor proposal draft". The
draft is not held — it was **POSTED on 2026-07-21** as `Emasoft/ai-maestro-janitor#103` (l.104-106). I
read the "Phase 2 DRAFT authored + HELD" line (l.97) and stopped one bullet short of the line that
supersedes it. In an append-grown STATE block, stopping early is the whole failure mode.

**The hub's error.** It held the card on l.31-32 — "No rule edits have been made — they are gated on the
USER's explicit go AND on confirming the one open assumption (A1)". That sentence is the *opening framing*
of the STATE block and is superseded three times inside the same block: **A1 is DISSOLVED** (l.62-63),
**"USER GAVE THE GO (2026-07-18): implement"** (l.79), **Phase 2 POSTED "(2026-07-21, USER go)"** (l.104),
and the Approval log records the go with Phase 1a/1b already landed under it (l.201). Both gates it cites
are recorded as met further down. Notably, l.32 is also the stale `column: design` prose the hub's own
tooling refused as ambiguous — the same stale sentence caused both problems.

**What is actually true.** The card's NEXT ACTION (l.108-110) is: *"WAIT for janitor#103 to be
co-ratified + shipped in a plugin release — THEN Phase 3/4 EHTs unblock."* Verified two independent ways:

- `Emasoft/ai-maestro-janitor#103` is **CLOSED, 2026-08-12**.
- The delta is live in the installed rule on this host — `~/.claude/rules/trdd-design-tasks.md:131-134`
  carries the `## Cross-project scope discriminators` section with `project-id:` / `host-id:` / `repo:`
  and the `scope: user` tier.

**So the wait condition was satisfied 8 days ago and the card never noticed** — the same defect as
`5CIL7A07`, which sat ~4 weeks behind two NPTs that had already completed. Two of eight design cards were
parked behind finished prerequisites. That, not the platelet graph, is this board's actual failure mode:
**nothing re-checks a card's wait condition after the thing it waits on completes.**

**Correct disposition: stay `design`.** Not because a gate is unmet, but because what comes next is
*"Phase 3/4 — derived EHTs (CLI `--project`/`--repo`; frontmatter schema in `lib/trdd-store.ts`;
routing-lint) — own TRDDs, gated on #103 SHIPPING. **On the USER's word**"* (l.111-112). #103 has now
shipped, so the only live gate is the USER's word to file those EHTs — a current, explicit gate, not a
stale one. There is nothing to hand a worker: the next act is ARCH filing derived TRDDs, and it needs the
USER. `eht: []` with the children described in prose is therefore correct, not a hygiene gap — they were
deliberately not filed until #103 shipped.

Two things to carry when it does move: `impacts: [config-schema]` (hub confirmed), and the card's own
standing rule at l.120-121 — when the Phase-3 CLI flags land, ping `ai-maestro-plugin#31` with the exact
help-block text, because the core plugin owns the skills that drive those flags.

---

`[PARTIAL] 0 dispatched by me, 0 promoted, 0 deferred — blocked on AID_AUTH; every disposition below is written and ready to apply in one pass. 1 move applied by the hub's subagent (5CIL7A07 → dispatch). Platelet graph CLEAN on all 4 checks (484 cards, 97 derived); 3 V4 reverse-orphans (1 in lane, terminal, leave). design(8): 2 dispatch, 2 mine, 2 USER-gated, 2 terminal-decision. backburner(14): 6 promote (1 split, 1 override), 8 deferred with reasons, 0 untriaged.`
