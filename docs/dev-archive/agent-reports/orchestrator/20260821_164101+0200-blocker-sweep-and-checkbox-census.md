# Hub board — stale-blocker sweep + Acceptance-checkbox census

Author: ORCHESTRATOR (ai-maestro-orchestrator-agent session), on hub assignment from ai-maestro-e7.
Repo: `~/ai-maestro`, branch `governance-rules`. Corpus: `design/tasks/*.md` = **122** cards.
Method: read-only `grep`/`find` + `gh issue view --json state,title,closedAt`. **No `aimaestro-trdd.sh`
verb was invoked** (host-wide 401 stands; STAND DOWN held). Nothing was written to any card.

---

## Unit 1a — `blocked-by:` field sweep (TRDD-id blockers)

**14 cards** carry a non-empty `blocked-by:`; all 14 are at `column: blocked`. They name **20 distinct
blocker ids**.

**Result: 0 stale. 20/20 resolve to a live, non-terminal card.** None archived, none refused, none
missing.

| blocked card | blocker(s) | blocker state |
|---|---|---|
| F181A4AE | TRDD-44RGLOO8 | human_review |
| SCLSRS6E | TRDD-K2WJH7RF | human_review |
| JT3U4ZVM | 9Z2P2SDA | todo |
| 8K68E16G | F1SL03CK | proposal |
| KCRMSNL7 | H24DF6ZC, DXJZM3BW, 1GGQ4HWY, 9ZIF82HI, CHN16JXZ, 99LV0U4I | design, human_review, backburner, planned, human_review, human_review |
| 5CIL7A07 | Y8VPE3NS, U6AS2YWB, 8C1Z42GV | todo, todo, backburner |
| SPS63XHA | HW72YBZW | todo |
| GY0LJV6S | D8OYFG35 | human_review |
| T3FXA0Y0 | YU37A3M4 | todo |
| IALQ43QP | DPPYVLVH | human_review |
| BRRJK57P | GIONLYAF, LXF16IXG | human_review, proposal |
| MN0Q1IA2 | DPPYVLVH | human_review |
| 17K0SHDQ | U4N18CRY | proposal |
| IBKR7F74 | K2WJH7RF | human_review |

Note the shape: **9 of the 20 blockers sit at `human_review`** — i.e. the dominant thing holding the
blocked lane shut is not stale references, it is a queue of USER verdicts.

## Unit 1b — GitHub-issue blockers (the real stale surface)

The `blocked-by:` field only ever holds TRDD ids on this board, so the hub's own two incidents
(`janitor#167`, `janitor#283`) could not appear there. Swept the issues named in **explicit blocking
prose** ("blocked on", "waiting on", "gated on") instead.

**Result: 9 of 12 CLOSED.** 75% — matches the hub's measured ~4-in-5.

| issue | state | closed | title (truncated) |
|---|---|---|---|
| ai-maestro#55 | **CLOSED** | 2026-08-02 | script layer has no USER auth path … (janitor#77) |
| janitor#77 | **CLOSED** | 2026-08-12 | No fleet-wide arm … |
| janitor#100 | **CLOSED** | 2026-08-01 | [COORDINATION] ai-maestro absorbs the daemon's functions |
| janitor#73 | **CLOSED** | 2026-07-09 | Ship the 3 IND governance rules |
| janitor#139 | **CLOSED** | 2026-08-05 | 3-pillars spec 1.3.0 |
| janitor#167 | **CLOSED** | 2026-08-12 | AI-context poisoning |
| janitor#283 | **CLOSED** | 2026-08-20 | github-config detector flags NO_PR_REVIEW unconditionally |
| ai-maestro#46 | **CLOSED** | 2026-08-08 | AMP sessions cannot self-resolve identity |
| orch#27 | **CLOSED** | 2026-07-16 | Kanban sync uses pre-Jun-20 5-status vocabulary |
| ai-maestro#121 | OPEN | — | aimaestro-agent.sh exit status carries no information |
| ai-maestro#90 | OPEN | — | Server-side retry-wedge recovery |
| ai-maestro#76 | OPEN | — | [frozen-CLI gap][COS] 6 verbs/registry-writes |

### Cards actually holding a dead claim — 4 hits, ranked by staleness

1. **`903b7a20`** (overnight-fleet-readiness) — body line 273 asserts *"WAITING on janitor#73 (IND
   global rules) + orch#27 (kanban script rewire)"*. **Both closed: #73 on 2026-07-09 (43 days),
   #27 on 2026-07-16 (36 days).** Longest-running dead wait on the board.
2. **`5YRLA53W`** line 138 — the census table asserts `FKGMNGJB` is *"blocked on `janitor#139` —
   **verified OPEN**, 0 comments, untouched since 2026-07-30"*. **#139 closed 2026-08-05 (16 days).**
   This one is doubly worth fixing: it is a *verification claim with a date on it*, so a later reader
   trusts it precisely because it looks checked.
3. **`KCRMSNL7`** (`column: blocked`) line 120 — *"waiting on #100"*. **janitor#100 closed 2026-08-01
   (20 days).** Its `blocked-by:` TRDD chain is independently still live, so the card stays blocked —
   but the GH rationale is dead and should stop being cited.
4. **`SCLSRS6E`** (`column: blocked`) line 288 — *"janitor#77 is therefore blocked on ai-maestro#55
   (filed)"*. **Both closed** (#55 2026-08-02, #77 2026-08-12). Same caveat: `blocked-by:
   TRDD-K2WJH7RF` is still open, so the card does not unblock on this alone.

### Explicitly NOT a hit

**`17K0SHDQ`** cites `ai-maestro#46` (closed 2026-08-08) but is **already correct**: line 83 records
W-C as *DROPPED 2026-08-20*, states #46 is CLOSED, and deliberately carries no checkbox so a dropped
item cannot gate the card forever. Re-checked 2026-08-16 and 2026-08-19 per its own log. Leave it
alone.

---

## Unit 2 — Acceptance-checkbox census

**3 of 122 cards (2.5%) contain zero checkboxes anywhere in the file.**

| column | card |
|---|---|
| planned | `TRDD-…2K08IAPV-shared-usetoast-hook.md` |
| planned | `TRDD-…Y0XEEUXN-marketplace-storage-single-source.md` |
| human_review | `TRDD-…GIONLYAF-eight-unowned-executables-on-path.md` |

Down from the last census's **55 of 124**. Feeds `TRDD-5YRLA53W` directly.

`GIONLYAF` is a live blocker (it blocks `BRRJK57P`) *and* sits at `human_review` with no box — worth
the hub's attention first of the three. Its body opens with a `🛑 STOP` note dated **2026-08-21**
saying `kanban-sync.py` IS owned and a planned step would have broken a shipped skill, so the card is
mid-correction; the missing boxes may be deliberate rather than an omission.

### Methodology correction (stated because the first number was wrong)

My first pass scoped the count to a `^##+ .*Acceptance` section and reported **10**. That was an
artifact of my own regex, not a property of the board: this corpus largely uses `## Verification`,
`## Work`, and phased `### Phase N` plans instead of a heading named "Acceptance", and all 4 cards it
flagged as "zero-box" in fact carry 7, 5, 14 and 16 boxes elsewhere in the file. Counting boxes
file-wide — which is what makes a completion gate vacuous or not — gives **3**. The 10 is withdrawn.

---

## What I did not do

- Did not edit, move, or re-column any card. Read-only throughout.
- Did not touch the 3 `dev` cards naming dead pseudo-identities (out of lane, hub-queued).
- Did not act on the disk / `alcore` signal (hub owns the escalation).
- Did not re-derive the assignment map; per hub ruling the 20260820 draft is **not** plan-of-record
  and must be re-derived from cards at write time.

## Suggested follow-ups (hub's call, not taken)

- 4 dead-claim edits above — each is a body-line correction, all four are one pass, none needs the CLI.
- The `human_review` concentration (9 of 20 blockers) is a USER-verdict queue, not a dependency
  problem; it may deserve its own card.
