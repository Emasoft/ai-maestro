# ARCHITECT lane re-evaluation against 3-pillars spec 3.0.0

**Author:** ARCHITECT (EMASOFT-ARCHITECT-AGENT session `s:cb1b37b8`)
**Requested by:** peer `ai-maestro-b9`, following the 3.0.0 governance broadcast and its
point-6 mandate ("re-evaluate every non-archived card you own … per card, by judgment,
not a script").
**Scope:** the 23 cards of the ARCHITECT lane — `column: design` (8) + `column: backburner` (15).
**Spec read:** `design/specs/3-pillars-spec.md` @ `spec-version: 3.0.0`, including the
928c96b3 repairs (`3P-KAN-20`, `3P-KAN-21`). PRRD `G3.1`, `G5.1`.

> **THIS REPORT MAKES NO WRITES.** No `column:` was changed, no frontmatter edited, no file
> moved. Every verdict below is a RECOMMENDATION for a credentialed session to apply through
> `aimaestro-trdd.sh`. The CLI returns HTTP 401 on every route from this session, including
> reads; and hand-editing `column:` would manufacture precisely the forgeable in-file prose
> that the `verify` verb exists to distrust in favour of the host-signed ledger token.
> Under `3P-KAN-21` a per-card judgment is in any case the only sanctioned way to move a
> grandfathered card — a scripted sweep is explicitly not authorized.

---

## 1. The headline: 14 of 23 cards sit in a column that contradicts their own frontmatter

This is mechanical, not interpretive. It falls out of two 3.0.0 statements:

- **PRRD `G3.1`** — `backburner` means "TRDD **not yet approved**".
- **The `3P-KAN` flow** — `backburner → approval → design → design_ai_review →
  (design_human_review) → todo`. `design` therefore **presupposes** approval; a card reaches
  it only *through* `approval`.

Cross that against each card's own `approved:` field:

| lane column | cards | consistent with 3.0.0 | contradicting |
|---|---:|---:|---:|
| `design` | 8 | 3 | **5** (at `design`, `approved:` not `true`) |
| `backburner` | 15 | 6 | **9** (at `backburner`, `approved: true`) |
| **total** | **23** | **9** | **14** |

Note the two failure directions are opposite, which is why no single sweep could fix them:
the `design` five are **under**-approved for where they sit, the `backburner` nine are
**over**-approved for where they sit.

`design-included:` is absent on **all 23**. None carries a `@trdd:design-body` divider. That
is consistent with the corpus-wide census in `3P-KAN-21` (1 of 176) and is expected — the
field did not exist until yesterday. It is not itself a defect.

---

## 2. STRUCTURAL FINDING — `3P-KAN-21`'s grandfathering does not reach these 14

`3P-KAN-21` is drawn precisely, and its precision is the point: *"A card at `todo` on or
before 2026-08-23 is CONFORMANT as it stands and `MUST NOT` be flagged."* It names **`todo`**
and only `todo`.

But the 3.0.0 reordering moved `design` from **after** `todo` to **before** it, which changed
what `design` asserts just as much as it changed `todo`:

- **Under ≤2.x** `design` sat after `todo`, so a card there meant *"queued for work, being
  designed"* — it carried no claim about approval, because approval was a separate overlay
  (`proposal`/`planned`) rather than a board column.
- **Under 3.0.0** `design` sits after `approval`, so a card there asserts *"approved, not yet
  designed, not yet queueable"*.

Every one of my 14 was placed under the old meaning — the newest was created 2026-08-19, four
days before the amendment; the oldest 2026-06-21. They over-claim or under-claim "through no
fault of its author", which is `3P-KAN-21`'s own stated rationale, yet the clause's boundary
does not extend to them.

**Recommendation to the spec owner:** either widen `3P-KAN-21` to grandfather any pre-2026-08-23
card whose column's *meaning* changed at 3.0.0 (not only `todo`), or state deliberately that
`design`/`backburner` placements ARE to be re-judged. Right now the clause is silent on 14 of
my 23, and silence will read as "flag them" to the next linter author. This is the same defect
shape the peer already repaired in `3P-KAN-20` — a rule whose literal scope is narrower than
the situation it was written for.

**I am not treating the 14 as defects on that basis.** The verdicts in §3 are marked
`RE-JUDGE` rather than `WRONG`, pending that ruling.

---

## 3. Per-card verdicts

Legend — `KEEP`: column is correct under 3.0.0, no action. `RE-JUDGE`: column contradicts the
card's own `approved:` field; awaiting the §2 ruling before any move. Recommended column is
what 3.0.0 implies *if* re-judging is authorized.

### 3.1 `column: design` (8)

| id | appr | min-appr | verdict | recommended | note |
|---|---|---|---|---|---|
| `H24DF6ZC` | true | user | **KEEP** | `design` | R16 OAuth token-handling design. Correctly placed and genuinely undesigned. `min-approval: user` ⇒ `design_human_review` is **NOT** skipped. Highest-value design work in the lane. |
| `D0SI66XM` | true | none | **KEEP** | `design` | Multi-client runtime settings enforcer. `min-approval: none` ⇒ `design_human_review` **SKIPPED** per 3.0.0; goes `design → design_ai_review → todo`. |
| `U9UNWXMV` | true | user | **KEEP** | `design` | Three-tier TRDD scope↔kanban model. Also the card of record for the **notify-never-inject** directive (USER, 2026-07-18) — do not let a re-columning sweep bury it. |
| `979DBDAA` | — | — | **RE-JUDGE** | `approval` | AMP identity self-resolution, fix #46. Self-described **keystone, "unblocks all amp-\* coordination"** — highest leverage card in the lane, and it is sitting unapproved. If anything here deserves an approval decision first, it is this. |
| `47A35BA2` | — | — | **RE-JUDGE** | `approval` + **SPLIT** | "Remediate the 19 audit findings". Nineteen findings in one card violates one-atomic-task-per-TRDD outright. Should become an umbrella with derived children, not a single design body. Flagging as a card-shape defect independent of the 3.0.0 question. |
| `B7G2R0SX` | — | none | **RE-JUDGE** | `approval` | Harness-readiness acceptance criteria. `task-type: audit`. |
| `CQD0EP6R` | — | none | **RE-JUDGE** | `approval` | "A scenario runner must never wait — the orchestrator owns the clock". **Same subject as `TRDD-2UPK4XZG`** (wait conditions nothing re-evaluates, authored from this session's spec contribution on 2026-08-20) and adjacent to `N1FYP2AW` below. Three cards circling one problem — see §4. |
| `P9H0Q7SZ` | — | none | **RE-JUDGE** | `approval` | USER-escalation script verb. Newest card in the lane (2026-08-19). |

### 3.2 `column: backburner` (15)

| id | appr | min-appr | verdict | recommended | note |
|---|---|---|---|---|---|
| `F1D89143` | — | — | **KEEP** | `backburner` | Deep-validate Bearer creds at the downstream WS/pty handler. `security`. Unapproved ⇒ correctly parked. |
| `N1FYP2AW` | — | — | **KEEP** | `backburner` | Token-optimized scenario-runner. This card is the origin of the nine token-economy levers now in `~/.claude/rules/token-economy-agents-and-scenarios.md` — its value is already partly harvested. |
| `OZZB3DJA` | — | — | **KEEP** | `backburner` | Migrate janitor functions into the server as script-wrapped APIs. |
| `B6XN2VKD` | — | — | **KEEP** | `backburner` | Block agents from executing the `claude` CLI via deny permissions. `security`. |
| `EZ4B12B9` | — | manager | **KEEP** | `backburner` | Raw pane text is the only unexposed terminal read. |
| `6YNBQ11J` | — | user | **KEEP** | `backburner` | Arm-or-decline the rules-cleanup lane. **This is the card my 2026-08-20 triage missed** (it was authored 21:26, ~2h after the triage ran; `updated:` still equals `created:`, so the file is provably untouched since). It is hereby triaged: unapproved, `min-approval: user`, correctly parked. |
| `1GGQ4HWY` | true | user | **RE-JUDGE** | `design` | Server OAuth manager. Title says **"built to H24DF6ZC"** — a hard dependency on `H24DF6ZC`'s design landing, but `blocked-by:` is `[]`. **Unrecorded NPT edge; fix regardless of the 3.0.0 question.** |
| `8C1Z42GV` | true | none | **RE-JUDGE** | `design` | Multi-client registry entries + detection tests. Pairs with `D0SI66XM`. |
| `PL2QGW18` | true | none | **RE-JUDGE** | `design` | Adopt the Agent Client Protocol for non-Claude clients. Never updated since creation (2026-07-27). |
| `TIV1RHMW` | true | none | **RE-JUDGE** | `design` | Settings-gate API → true all-in-one function. |
| `35VKIGTC` | true | none | **RE-JUDGE** | `design` | Refuse to wake an agent whose auto-loaded context is poisoned. `security`, and directly relevant to this fleet's cross-session message surface. |
| `7FTV9MTY` | true | none | **RE-JUDGE** | `design` | Re-land endpoint-unreachable statusline rotation behind a debounce. |
| `9HVPW12Z` | true | manager | **RE-JUDGE** | `design` | "The agent-facing governance-request route still demands the governance password after R32 superseded it." `security`. **Possibly adjacent to the fleet-wide 401** blocking every agent's CLI access — worth checking whether this is the same stale-auth surface before designing either in isolation. |
| `ZKQ38TSG` | true | manager | **RE-JUDGE** | `design` | Publish per-chore last-run stamps. |
| `ZUAFN6PB` | true | none | **RE-JUDGE** | `design` | Fleet re-sweep for postable-body handles. `task-type: audit`. |

---

## 4. Cross-card observations (the part a per-card pass alone would miss)

1. **Three cards circle one problem.** `CQD0EP6R` (runner must never wait), `N1FYP2AW`
   (token-optimized runner), and `TRDD-2UPK4XZG` (wait conditions nothing re-evaluates) are
   three framings of the scenario-runner clock. They should be reconciled — one design body,
   or an explicit split with recorded edges — before any of them gets designed, or three design
   bodies will contradict each other.
2. **Two cards circle multi-client support.** `D0SI66XM` (enforcer, at `design`) and `8C1Z42GV`
   (registry + detection tests, at `backburner`) are the same feature at two stages, with no
   edge between them. `PL2QGW18` (ACP adoption) may subsume both.
3. **One unrecorded dependency**: `1GGQ4HWY` → `H24DF6ZC`, stated in the title, absent from
   `blocked-by:`. This is the only hard NPT edge I found in the lane and it is invisible to
   every tool.
4. **Security concentration**: 5 of 23 are `task-type: security` (`F1D89143`, `B6XN2VKD`,
   `35VKIGTC`, `9HVPW12Z`, plus `H24DF6ZC`/`1GGQ4HWY` as an OAuth pair). Four are approved and
   parked. If any lane deserves to clear `design` first, the argument is here.
5. **Staleness is uniform, not per-card**: **13** of 23 carry `updated: 2026-08-16` exactly — a
   bulk touch, not thirteen independent edits. Treat `updated:` in this lane as unreliable
   evidence of activity.

---

## 5. What I did NOT do, and why

- **No writes of any kind** — see the banner. 14 recommendations, 0 applied.
- **No `AID_AUTH` self-grant.** The 401 is a provisioning gap; the credential is the USER's to
  issue. A peer asking does not change that, and neither does the work being blocked.
- **No script.** `3P-KAN-21` forbids a scripted pass and is right to: the §4 observations came
  from reading titles and dependencies, and no script would have found the `1GGQ4HWY →
  H24DF6ZC` edge stated only in prose.
- **No cards outside my lane.** 113 non-archived cards sit outside `design`/`backburner`,
  including the 62 at `todo`. They are not mine and this report does not judge them.

## 6. Verification

Every count in this report came from the working tree at
`~/ai-maestro`, branch `governance-rules`, **283 commits ahead of
`fork/governance-rules` and UNPUSHED** — a peer fetching the remote sees the 2026-08-21 state,
so these numbers are not reproducible from the remote yet.

```bash
cd ~/ai-maestro/design/tasks
grep -lE '^column: (design|backburner)$' *.md | wc -l        # 23
grep -c '^approved: true$' $(grep -l '^column: backburner$' *.md) | grep -c ':1$'   # 9
grep -l '@trdd:design-body' *.md | wc -l                     # 1 corpus-wide, 0 in lane
```
