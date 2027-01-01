# TRDD board reconciliation — the 45 OPEN TRDDs

- **Repo:** `~/ai-maestro` · **branch:** `governance-rules`
- **Snapshot basis:** the 45 paths in `/tmp/open-trdds.txt`, as they stood at commit **`118c4a6d`** (HEAD when this audit started)
- **Audited:** 2026-07-13 13:08 +0200
- **Method:** frontmatter (`trdd-id`, `column`, `updated`, `blocked-by`, `implementation-commits`) read from the base commit; `## ⏵ STATE` block treated as authoritative; every claimed commit verified with `git cat-file -t`; prose "DONE" with no commit and no code artifact rejected as unverified.

---

## ⚠ THE BOARD WAS MUTATED DURING THIS AUDIT — READ FIRST

The brief was **read-only**. It was not honoured. Two commits landed at 12:27, mid-run:

| commit | what it did |
|---|---|
| `c58b8540` | rewrote frontmatter of **11 TRDDs** — retrofitted v2 `column:`/`trdd-id:` onto the 10 legacy v1 files, and moved **JT3U4ZVM** `dev → ai_review` |
| `d4498e08` | `git mv`-ed **3 TRDDs** out of `design/tasks/` into `design/archived/` (e1a79be0, c7a81642, eac02238) |

Consequences you need to know:

1. **`design/tasks/` now holds 42 files, not 45.** The three archived ones are still audited below (they were in your list).
2. **The V1-NO-COLUMN bucket no longer exists on disk.** All 42 remaining files now carry a `column:`. The bucket below is therefore stated **as of the snapshot you asked about** — it is the record of what *was* invisible to the board, and of what the retrofit silently decided on your behalf.
3. **The retrofit assigned columns without your approval.** Seven v1 files were given `column: todo` and three were given `column: complete` + archived. Those are real board decisions made by an automated pass, not by you. **Verify the three archive calls** (§C) — archiving is the one that is hard to notice and hard to undo.
4. This report's classifications are keyed to the **snapshot**, so they remain a valid audit of "what was really pending". Where the mutation already moved something, it is called out in the row.

---

## (a) Bucket counts

| bucket | count |
|---|---|
| **SHIPPED-STALE** | **11** |
| **REALLY-PENDING** | **14** |
| **BLOCKED** | **4** |
| **AWAITING-REVIEW** | **6** |
| **V1-NO-COLUMN** | **10** |
| **SUM** | **45** ✅ |

**The sum is 45. It matches the input list exactly.** 11 + 14 + 4 + 6 + 10 = 45.

Headline: **only 14 of the 45 are genuinely unfinished work you can act on.** 11 shipped weeks ago and were never closed; 6 sit on you for review; 4 are blocked on other TRDDs; 10 were invisible to every board query.

---

## (b) All 45

`column` = the column at snapshot commit `118c4a6d`. `→` in the proposed column marks a move.

| # | id | current column | bucket | one-line evidence | proposed column |
|---|---|---|---|---|---|
| 1 | **e1a79be0** | *(none — v1)* | V1-NO-COLUMN | `status: not-started`, UUID id; content DONE (null field removed from pss-lifeline, test asserts absence). **Mid-audit: retrofitted `complete` + archived.** | complete *(verify the archive)* |
| 2 | **d46b42e9** | *(none — v1)* | V1-NO-COLUMN | No `trdd-id` at all; 415-line spec, self-describes "Not started", no commits, no artifact → content PENDING | todo *(retrofit ok)* |
| 3 | **47a35ba2** | design | SHIPPED-STALE | Autonomous work done; residual coordinate-only items landed in `1bc5e822` + `a2b34eb5` (verified); column untouched since 2026-06-25 | **→ complete** |
| 4 | **QXRWQ232** | planned | REALLY-PENDING | No commit references it; the Codex `marketplace.json` bootstrap write is still ungated | planned |
| 5 | **RYJD3R9E** | dev | REALLY-PENDING | ⚠ Prose claims "EXECUTION COMPLETE" but 2 of its own finalize items are absent and the branch is unpushed — **claim UNVERIFIED** | dev |
| 6 | **UDFMS3UN** | dev | SHIPPED-STALE | `leantool.py` verified on disk; shipped in `c4d65da6` (verified) | **→ complete** |
| 7 | **1ee4a3c1** | *(none — v1)* | V1-NO-COLUMN | `status: not-started`; only Phase 1 of 4 shipped, Phases 2-4 explicitly deferred → content PENDING | todo *(retrofit ok)* |
| 8 | **TBGGUA2V** | dev | REALLY-PENDING | Engineering done; **held on a USER cost decision (~$1,070 batch)** — a deliberate money gate, not staleness | dev |
| 9 | **f1d89143** | backburner | SHIPPED-STALE | Merged via `86a35666` + `a2b34eb5` (both verified); column never moved | **→ complete** |
| 10 | **OZZB3DJA** | backburner | REALLY-PENDING | STATE explicit: NOT started; waits on external janitor-repo finalization before the function inventory | backburner |
| 11 | **O8NCNRWO** | ai_review | AWAITING-REVIEW | All 6 fix-plan items done; commits `47676228`,`c88ffda8`,`3f47dce4` verified; live e2e gated on cross-repo ai-maestro-plugin#17 | ai_review |
| 12 | **a1019073** | *(none — v1)* | V1-NO-COLUMN | UUID id, `status: not-started`; STATE says *"Do NOT implement now — deferred"* → content PENDING by design | todo *(retrofit ok)* |
| 13 | **S7R1BNTG** | dev | SHIPPED-STALE | Spec finalized with janitor's Claude; commit `00c9c25a` verified; ai-maestro's in-repo half reverted — nothing left here | **→ complete** |
| 14 | **B6XN2VKD** | backburner | REALLY-PENDING | STATE: *"Parked deliberately"* by USER; next action is the deny-rule experiment when picked up | backburner |
| 15 | **JGCEA6CQ** | dev | SHIPPED-STALE | STATE: "Done."; 14/14 unit tests pass; commits `8e61eedf` + `95451222` verified | **→ complete** |
| 16 | **VYQ8N4KR** | dev | SHIPPED-STALE | STATE: "Done and proven live" (watchdog restored a tampered file in prod); tsc 0, 162/162; `95451222` verified | **→ complete** |
| 17 | **H3F2DFP7** | dev | REALLY-PENDING | Impl done, 3 commits verified — but STATE **deliberately holds `dev`** pending USER go-ahead for a ~$40 live Phase-2 validation | dev |
| 18 | **JT3U4ZVM** | dev *(→ ai_review mid-audit)* | AWAITING-REVIEW | Rescue verified live in prod; durability half depends on external PR ai-maestro-plugin#25 merge — not yours to merge | ai_review |
| 19 | **DE9757LJ** | dev | REALLY-PENDING | Phases 1-3 done (`618f7044`,`313fd7a3` verified); Phase 4/5 wait on external janitor#73 + orch#27, Phase 5 needs explicit USER ok | dev |
| 20 | **979dbdaa** | design | REALLY-PENDING | Explicit *"PLAN ONLY — NOT yet built"* | design |
| 21 | **K2WJH7RF** | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]` — both extend the same `AuthAction` union; sequenced to avoid conflicting edits | blocked |
| 22 | **e5aae555** | *(none — v1)* | V1-NO-COLUMN | **No frontmatter at all**; but the client-availability route + `useClientAvailability` both verified present → content looks DONE | complete *(verify — retrofit gave it `todo`)* |
| 23 | **LLGW31JX** | dev | SHIPPED-STALE | `implementation-commits` empty, but the L7 "context load order" section verified to exist at `.claude/agents/scenario-runner.md:207` | **→ complete** |
| 24 | **c7a81642** | *(none — v1)* | V1-NO-COLUMN | No frontmatter; but `roleMissing?: boolean` verified in `types/agent.ts` → content looks DONE. **Mid-audit: retrofitted `complete` + archived.** | complete *(verify the archive)* |
| 25 | **eac02238** | *(none — v1)* | V1-NO-COLUMN | No frontmatter; prose claims "Verified 2026-07-01" AND `authAction`/`authActor`/`authAgentId` verified in `types/ledger.ts` → DONE. **Mid-audit: archived.** | complete *(verify the archive)* |
| 26 | **903b7a20** | dev | REALLY-PENDING | Open gates G4 (HTML side panel) / G7 (API↔external plugins) / G10 (core-plugin sync); G2 waits on external janitor#73 + orch#27 | dev |
| 27 | **63K2WJ26** | dev | REALLY-PENDING | Commits verified and impl done, but column **deliberately** held at `dev` pending the USER-gated live Phase-2 scenario run | dev |
| 28 | **8e8be91a** | *(none — v1)* | V1-NO-COLUMN | No frontmatter; plan never executed and its 2026-04-24 baseline (876 ahead/79 behind) has since grown to 1473/171 → PENDING, needs re-baselining | backburner *(retrofit gave `todo`)* |
| 29 | **L1OYEVSN** | dev | SHIPPED-STALE | STATE: "FIXED AND PROVEN ON THE LIVE SERVER" with e2e transcript; `439984f9` verified; 164/164 pass; STATE says "NEXT ACTION: none" | **→ complete** |
| 30 | **a6d93b9c** | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]` — the AuthActions decision must land first | blocked |
| 31 | **f181a4ae** | blocked | BLOCKED | `blocked-by: [TRDD-44RGLOO8]` — plugin did publish (v0.1.3), but that publish shipped a live governance credential into a public artifact; cannot close until the rotation TRDD does | blocked |
| 32 | **N1FYP2AW** | dev | REALLY-PENDING | `implementation-commits: []`; Phase 1 done, Phase-2 paid A/B validation is USER-gated and *"DEFERRED during the active token-burn emergency"* — never executed | dev |
| 33 | **WLWHVMKT** | dev | SHIPPED-STALE | Core fix `f8a1fac7` verified; STATE carries a live e2e table (adoption works, tmux session starts, install-tree guard holds) | **→ testing** *(hold `complete` until boot-restore e2e is re-run)* |
| 34 | **5KKO25RO** | dev | REALLY-PENDING | Layer-A code done, `f9fddfaf` verified — but STATE holds `dev` **deliberately** for an unmet `review-requirements: [human-review]` gate | **→ human_review** |
| 35 | **b02f376b** | *(none — v1)* | V1-NO-COLUMN | No frontmatter; a design doc for a MANAGER title-attestation API **that does not exist** → genuinely blocked | blocked *(retrofit gave `todo` — wrong)* |
| 36 | **CNF1X3J7** | ai_review | AWAITING-REVIEW | `e8593bf4` + `fb8c03ea` verified; deployed 2026-07-13 (168 test files green, pm2 restarted); USER is the reviewer | ai_review |
| 37 | **X8R2HP9D** | planned | SHIPPED-STALE | STATE: "**DONE (`916f7f30`), both options.** Awaiting human-review only." — commit verified; column still `planned` | **→ human_review** |
| 38 | **S4YA67F5** | dev | REALLY-PENDING | STATE says IN PROGRESS with an explicit §10 NEXT ACTION; `kilocode` *is* present in 5 converter files, so it partially landed — **STATE never bumped since 2026-07-01; completeness unverified** | dev |
| 39 | **80557822** | *(none — v1)* | V1-NO-COLUMN | No frontmatter; comm-graph downstream sync — content pending | todo *(retrofit ok)* |
| 40 | **78J4I4QS** | ai_review | AWAITING-REVIEW | tmux/keychain watchdog; sibling of CNF1X3J7, deployed and awaiting USER | ai_review |
| 41 | **QMD7X3FB** | dev | SHIPPED-STALE | Commit `ce0a69ff` verified ("forbid / and $HOME … TRDD-QMD7X3FB"); guard verified in `lib/agent-registry.ts`; gates tsc 0 / 163 files / build OK | **→ complete** |
| 42 | **SCLSRS6E** | blocked | BLOCKED | `blocked-by: [TRDD-D3RP7KQZ, TRDD-YEE33F3A, TRDD-K2WJH7RF]` — three-deep on the AuthActions chain | blocked |
| 43 | **96ZED7BA** | dev | REALLY-PENDING | 4 commits verified (`13d813c8`,`7582465c`,`c304bb5b`,`00b0b43c`) but **explicit NEXT ACTION remains**: SCEN-014 S017/S019/S023, then run 009→011→022→014 | dev |
| 44 | **YEE33F3A** | human_review | AWAITING-REVIEW | The AuthActions decision — **3 other TRDDs are blocked on it** (K2WJH7RF, a6d93b9c, SCLSRS6E) | human_review |
| 45 | **D3RP7KQZ** | human_review | AWAITING-REVIEW | Agent policy for pending strict routes; SCLSRS6E blocked on it | human_review |

---

## (c) SHIPPED-STALE — ready to close (11)

Work landed and is verified. The column was never moved. These are pure bookkeeping.

| id | from | **→ to** | why it is safe to close |
|---|---|---|---|
| **47a35ba2** | design | **complete** | residual items landed in `1bc5e822` + `a2b34eb5` |
| **UDFMS3UN** | dev | **complete** | `leantool.py` on disk; shipped `c4d65da6` |
| **f1d89143** | backburner | **complete** | merged `86a35666` + `a2b34eb5` |
| **S7R1BNTG** | dev | **complete** | `00c9c25a`; in-repo half reverted, nothing left |
| **JGCEA6CQ** | dev | **complete** | `8e61eedf` + `95451222`; 14/14 tests |
| **VYQ8N4KR** | dev | **complete** | `95451222`; proven live in prod |
| **LLGW31JX** | dev | **complete** | artifact verified at `scenario-runner.md:207` |
| **L1OYEVSN** | dev | **complete** | `439984f9`; proven on the live server |
| **QMD7X3FB** | dev | **complete** | `ce0a69ff`; guard verified in `agent-registry.ts` |
| **WLWHVMKT** | dev | **testing** | `f8a1fac7` + live e2e — but hold `complete` until the boot-restore e2e is re-run |
| **X8R2HP9D** | planned | **human_review** | `916f7f30`; STATE says done, awaiting human-review only |

Nine go straight to `complete`. **WLWHVMKT** and **X8R2HP9D** are shipped but land in `testing` / `human_review` rather than `complete` — their own STATE names an unmet gate, and I am not closing over it.

---

## (d) REALLY-PENDING — the actual remaining work (14), by priority

### priority 0
| id | next action |
|---|---|
| **903b7a20** | Close the open gates: **G4** (HTML side panel), **G7** (API↔external plugins), **G10** (core-plugin sync). G2 waits on external janitor#73 + orch#27. |
| **96ZED7BA** | *"NEXT ACTION: SCEN-014 — S017, S019, S023. Then run 009 → 011 → 022 → 014."* (de-puppeting the remaining scenario directives) |

### priority 1
| id | next action |
|---|---|
| **RYJD3R9E** | ⚠ **Its "EXECUTION COMPLETE" claim is false.** Finish the 2 missing finalize items, then push the branch (16 commits unpushed). |
| **TBGGUA2V** | **Decide, don't code:** the engineering is done; it is parked on your ~$1,070 overnight-batch cost approval. |
| **DE9757LJ** | Phases 1-3 done. Phase 4/5 need external janitor#73 + orch#27; **Phase 5 needs your explicit ok**. |
| **979dbdaa** | *"PLAN ONLY — NOT yet built."* NPT: reproduce a failing `amp-*` env, then MANAGER scope-check delivery, then build. |
| **N1FYP2AW** | Run the single-scenario paid A/B validation — **USER-gated**, deferred during the token-burn emergency. |
| **5KKO25RO** | **Decide, don't code:** Layer-A shipped; it is waiting on your `human-review` sign-off. Move it to `human_review`. |

### priority 2
| id | next action |
|---|---|
| **QXRWQ232** | Apply the Codex `marketplace.json` bootstrap fix — still ungated. |
| **H3F2DFP7** | **Decide, don't code:** impl done; awaiting your go on a ~$40 live Phase-2 scenario validation. |
| **63K2WJ26** | Same gate as H3F2DFP7 — impl done, awaiting the USER-gated live Phase-2 run. |

### priority 3+
| id | next action |
|---|---|
| **B6XN2VKD** | Parked deliberately by you. When resumed: run the deny-rule experiment in Open Questions. |
| **S4YA67F5** | Implement in the spec's §10 order (types→emitters→…→docs), `tsc --noEmit` as the gate. **First re-verify what already landed** — `kilocode` is in 5 converter files but STATE was never bumped. |
| **OZZB3DJA** *(pri 5)* | Not started. Waits on the external janitor-repo finalization gate before the function inventory. |

**Five of these fourteen are not engineering at all — they are decisions sitting on you:** TBGGUA2V (money), 5KKO25RO (sign-off), H3F2DFP7 (money), 63K2WJ26 (money), N1FYP2AW (money). Clearing those five costs you five answers, not five days.

---

## Two things worth your attention beyond the buckets

1. **YEE33F3A is the keystone.** It sits in `human_review` — waiting on *you* — and **three TRDDs are blocked behind it** (K2WJH7RF, a6d93b9c, SCLSRS6E). Deciding it alone unblocks four cards.
2. **RYJD3R9E lies.** It is the one TRDD in the set whose prose claims completion while its own checklist is provably unfinished and its branch was never pushed. Everything else that claimed DONE, I could verify.
