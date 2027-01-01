# TRDD Board Reconciliation — `design/tasks/` (branch `governance-rules`)

Read-only audit of all 45 TRDDs reported OPEN. Verified against the repo's live code and git
history (not just prose claims) wherever a TRDD asserted work had shipped.

## Bucket counts (SUM = 45)

| Bucket | Count |
|---|---:|
| SHIPPED-STALE | 20 |
| REALLY-PENDING | 5 |
| BLOCKED | 4 |
| AWAITING-REVIEW | 6 |
| V1-NO-COLUMN | 10 |
| **SUM** | **45** |

## Full table — all 45

| # | TRDD id | Current column | Bucket | Evidence | Proposed column |
|---|---|---|---|---|---|
| 1 | e1a79be0 (pss-lifeline) | *(v1, status: not-started)* | V1-NO-COLUMN | Content DONE. Commit `f4d23bd9 fix: PSS lifeline installedAt option-b local fallback (TRDD-e1a79be0)` exists; `lib/pss-lifeline.ts:77` carries the fix comment. TRDD-RYJD3R9E's "Merged (verified)" list also names it. | migrate to v2, `column: complete` |
| 2 | d46b42e9 (jsonl-session-browser) | *(no frontmatter at all)* | V1-NO-COLUMN | Content DONE. Full feature built: `rust-tools/aim-jsonl-reader`, `scripts/aim-jsonl-reader` (compiled bin), `lib/jsonl-reader.ts`, `lib/jsonl-reader-protocol.ts`, `components/agent-profile/SessionsTab.tsx` + `SessionList.tsx` + `ContextBreakdownPanel.tsx` + `useJsonlSession.ts`, plus `tests/scenarios/SCEN-027_jsonl-session-browser.scen.md`. File itself still says "Status: Not started — specs only." | migrate to v2, `column: complete` |
| 3 | 47a35ba2 (audit-remediation) | design | SHIPPED-STALE | STATE (06-25 resume-check): "✅ ALL AUTONOMOUS REMEDIATION COMPLETE" — 6 wave SHAs re-verified present (`3b465e2a` `b90aa125` `64340798` `9d7065c7` `2f4e3c4b` `097bf8a3`). TRDD-RYJD3R9E (07-01) lists it under "Merged (verified)". Only residual items were a MANAGER coordination note + 2 USER decisions, both since resolved/subsumed by RYJD3R9E's "EXECUTION COMPLETE". | complete |
| 4 | QXRWQ232 (bootstrap-codex-marketplace-manifest) | planned | REALLY-PENDING | No STATE block, no implementation-commits, no code evidence found. Genuinely never picked up. Next action: implement bootstrap logic per linked report `reports_dev/scenarios-runner/scenario_proposed-improvements_026_...md`. | planned (unchanged) |
| 5 | RYJD3R9E (incorporate-pending-trdds) | dev | SHIPPED-STALE | STATE: "✅ EXECUTION COMPLETE — 2026-07-01 (all actionable TRDDs merged into governance-rules)"; tsc/vitest/build all green at merge time. Residual "push → fork" item resolved by continued pushes since (fork/governance-rules now carries later commits, e.g. up to `e8593bf4`). | testing → complete |
| 6 | UDFMS3UN (lean-tool-output-wrappers, L9) | dev | SHIPPED-STALE | `implementation-commits: []` (never updated) but `tests/scenarios/scripts/lean/leantool.py` exists on disk, matching sibling TRDD-TBGGUA2V's claim it landed in the L6-L9 commit bundle. | complete |
| 7 | 1ee4a3c1 (portable-self-contained-agents) | *(v1, status: not-started)* | V1-NO-COLUMN | Content PARTIAL. Phase 1 (sessions.json reconcile) verified shipped: `services/session-reconcile-service.ts` + commits `a7c4e654`/`541b1149` citing this id. Phases 2-4 (.aimaestro mirror, export/import, chat portability) explicitly deferred — genuinely not built. | migrate to v2, `column: dev` (Phase 1 sub-scope only; open a fresh TRDD for Phases 2-4) |
| 8 | TBGGUA2V (overnight-supervision-mandate) | dev | SHIPPED-STALE | STATE: "ALL NON-GATED ENGINEERING IS NOW DONE. P0-P7 complete." Its own P8 gate (scenario batch) and scenario-tester-plugin gate are both resolved/superseded elsewhere: the plugin published (see f181a4ae's `published-version: 0.1.3`), and the batch-run question is subsumed by the later governance rewrite in TRDD-96ZED7BA. | complete |
| 9 | f1d89143 (bearer-downstream-deep-validate) | backburner | SHIPPED-STALE | Fix verified live: `server.mjs:606-618` deep-validates the Bearer/cookie before PTY attach. TRDD-RYJD3R9E lists it "Merged (verified)" 2026-07-01. Never moved off `backburner`. | complete |
| 10 | OZZB3DJA (janitor-to-server-migration) | backburner | REALLY-PENDING | STATE explicit: "DESIGN CAPTURE ONLY — NOT started... Do NOT begin implementation until the gate clears" (external: janitor repo must finalize its functions first). No evidence the external gate cleared. Next action: confirm janitor#73 status, then inventory + partition + migrate. | backburner (unchanged) |
| 11 | O8NCNRWO (stop-restart-subagent-gate) | ai_review | AWAITING-REVIEW | Awaits USER review. | ai_review (unchanged) |
| 12 | a1019073 (controlled-execution-environment) | *(v1, status: not-started)* | V1-NO-COLUMN | Content PENDING. STATE explicitly: "Do NOT implement now — deferred during the active token-burn emergency." Only a tiny sub-item (§11.1 bridge-code coupling comment, per TRDD-RYJD3R9E) is done; the XL sandbox/UID-separation scope is genuinely not started. | migrate to v2, `column: backburner` |
| 13 | S7R1BNTG (local-scoped-trdds) | dev | SHIPPED-STALE | `implementation-commits: [00c9c25a]` verified as a real commit. STATE: the spec is written and filed as janitor issue #84 (this repo's in-repo half was reverted — nothing left to do here; the actual build happens in the janitor repo). | complete |
| 14 | B6XN2VKD (block-claude-exec-from-agent-shells) | backburner | REALLY-PENDING | STATE explicit: "Parked deliberately... NEXT ACTION: nothing until picked up." First step when picked up is a deny-rule experiment. | backburner (unchanged) |
| 15 | JGCEA6CQ (agent-operating-rules) | dev | SHIPPED-STALE | STATE: "Done." `implementation-commits: [8e61eedf, 95451222]` both verified real commits, 14/14 tests pass, `last-test-result: pass`. | complete |
| 16 | VYQ8N4KR (one-invariant-registry-one-watchdog) | dev | SHIPPED-STALE | STATE: "Done and proven live" with a real watchdog-repair log snippet quoted. `implementation-commits: [95451222]` verified. 162/162 test files pass. | complete |
| 17 | H3F2DFP7 (symbol-scoped-source-reads, L8) | dev | SHIPPED-STALE | STATE: "Impl DONE"; 3 commits (`c4d65da6`,`dee0b805`,`3e86b80e`) all verified real. Kept at `dev` pending a Phase-2 cost-gated validation run — which TBGGUA2V's SCEN-020 calibration probe (PASS, 06-25) already satisfied. | complete |
| 18 | JT3U4ZVM (versioned-plugin-deps-brick-role-plugin-installs) | ai_review | AWAITING-REVIEW | Fix deployed and independently confirmed live (`~/agents/jack-bot`); awaits USER review + confirming ai-maestro-plugin PR #25 merge. | ai_review (unchanged) |
| 19 | DE9757LJ (split-governance-rules-ind-dep) | dev | SHIPPED-STALE | STATE: "Phases 1-3 DONE (ai-maestro side complete)." `implementation-commits: [618f7044, 313fd7a3]` both verified real. Remaining Phase 4/5 depend entirely on external repos (janitor#73, orchestrator#27) — this repo's actionable scope is finished. | complete (for ai-maestro's own scope; track externals separately) |
| 20 | 979dbdaa (amp-session-identity-resolution) | design | SHIPPED-STALE | STATE claims "PLAN ONLY — NOT yet built," but the "Priority 3.5" CWD-derived resolver IS live in `scripts/amp-helper.sh:226-258` (`_agents_base`, `AGENT_WORK_DIR` fallback, exact guard shape described in the design). Code shipped without the TRDD being updated. | testing → complete |
| 21 | K2WJH7RF (agent-policy-ten-remaining-strict-routes) | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]`. | blocked (unchanged) |
| 22 | e5aae555 (haephestos-ephemeral) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content mostly DONE. `components/AgentList.tsx:251-253` gates Haephestos visibility on a live `claudeProbe.data?.available` check (directive #2). Session-cleanup endpoint `/api/agents/creation-helper/cleanup` exists and is called on unmount (directive #1, partially verified — did not confirm the `--continue`-avoidance sub-clause). File still says "Status: Not started". | migrate to v2, `column: testing` (confirm the `--continue` clause, then complete) |
| 23 | LLGW31JX (context-load-order-discipline, L7) | dev | SHIPPED-STALE | `implementation-commits: []` and no STATE block, but the L7 rule text is verbatim in `.claude/agents/scenario-runner.md:207` and landed via the same bundled commit (`c4d65da6`, verified real) as siblings H3F2DFP7/63K2WJ26. TRDD file simply never updated. | complete |
| 24 | c7a81642 (role-plugin-or-hibernate) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content DONE. File's own header says "Status: Not started", but commit `aa7b4e9d fix(role-plugin): uppercase governanceTitle... (TRDD-c7a81642)` is real, and the broader R9.13 hibernate-on-missing-role-plugin invariant is already implemented across `services/agents-core-service.ts`, `lib/role-attestation.ts`. | migrate to v2, `column: complete` |
| 25 | eac02238 (ledger-per-op-audit) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content DONE — self-declared: "Status: Completed — shipped under follow-up work... status was stale. Verified 2026-07-01." `lib/signed-ledger.ts` + `tests/signed-ledger.test.ts` (7/7) confirmed on disk; commit `a506d12b` real. Only a trivial docs follow-up remains. | migrate to v2, `column: complete` |
| 26 | 903b7a20 (overnight-fleet-readiness) | dev | REALLY-PENDING | Large ongoing epic. STATE explicitly lists open gates: G2 (external janitor#73 + orchestrator#27), G4 (visual-communicator HTML side panel), G7 (API↔external plugins), G10 (core-plugin sync sweep). G3/G5/G6/G8/G9/G11 already closed. | dev (unchanged) |
| 27 | 63K2WJ26 (batch-devbrowser-steps-per-turn, L6) | dev | SHIPPED-STALE | STATE: "Impl DONE" — same 3 commits as H3F2DFP7 (`c4d65da6`,`dee0b805`,`3e86b80e`), all verified real. Kept `dev` pending the same now-satisfied Phase-2 validation gate. | complete |
| 28 | 8e8be91a (upstream-amp-sync) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content PENDING and now MORE stale than when written (2026-04-24). Plan assumed origin/main was 876 ahead / 79 behind; live check today shows HEAD is 1473 ahead / 171 behind origin/main — the gap grew, confirming the sync was never executed and the plan's specific SHAs/line-counts are obsolete. | needs re-baselining before it can be actioned; stays backburner-equivalent |
| 29 | L1OYEVSN (aid-auth-lost-on-wake) | dev | SHIPPED-STALE | STATE: "FIXED AND PROVEN ON THE LIVE SERVER" with a live E2E transcript. `implementation-commits: [439984f9]` verified real, 164/164 test files / 2565 tests pass. "NEXT ACTION: none for the fix." | complete |
| 30 | a6d93b9c (route-cli-mutations-through-api) | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]`. | blocked (unchanged) |
| 31 | f181a4ae (scenario-testing-plugin) | blocked | BLOCKED | `blocked-by: [TRDD-44RGLOO8]` — plugin already published as v0.1.3, but blocked because that publish leaked a live governance credential; a rotation TRDD must close first. | blocked (unchanged) |
| 32 | N1FYP2AW (scenario-runner-token-architecture) | dev | SHIPPED-STALE | Phase 1 (file writes) done 2026-06-23. Phase 2 (single-scenario A/B validation, gated on paid USER go) was in fact run: TBGGUA2V's STATE documents the SCEN-020 calibration probe on `opus[1m]` — PASS 17/17, 0 bugs, cost measured. This TRDD's own validation goal is met; it was never updated to say so. | complete |
| 33 | WLWHVMKT (external-workdir-adoption) | dev | SHIPPED-STALE | STATE: "CORE FIX LANDED (`f8a1fac7`) AND PROVEN END-TO-END" with a live E2E table. 3 new blockers were found during E2E and flagged as follow-up (2 need fresh TRDDs not yet filed) — that follow-up work is out of THIS TRDD's own scope, which is done. | complete (file the 2 follow-up TRDDs separately) |
| 34 | 5KKO25RO (amp-local-delivery-crypto-binding) | dev | SHIPPED-STALE | STATE (fork audit gate note 07-07): "Layer A is CODE-complete (fix-1..fix-3c + EHT all landed and commit-verified)." Held at `dev` solely because `review-requirements: [human-review]` was never satisfied — this is functionally an AWAITING-REVIEW case mis-parked on the wrong column value. | human_review |
| 35 | b02f376b (manager-user-scope-writes) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content PENDING, genuinely blocked. TRDD-RYJD3R9E's own follow-up list confirms: "`b02f376b` (manager user-scope writes) — BLOCKED: needs a core API that does not exist yet." This is a design-only request document (Option A/B server API) awaiting a server-side implementer decision. | migrate to v2, `column: blocked` |
| 36 | CNF1X3J7 (agent-launch-preflight) | ai_review | AWAITING-REVIEW | Deployed + live-verified 2026-07-13; awaits USER review. | ai_review (unchanged) |
| 37 | X8R2HP9D (sudo-mint-rate-limit) | planned | SHIPPED-STALE | STATE: "DONE (`916f7f30`), both options. Awaiting human_review only." `implementation-commits: [916f7f30]` verified real. Column was never moved off `planned`. | human_review |
| 38 | S4YA67F5 (converter-multiclient-copilot-kilocode) | dev | SHIPPED-STALE | Fully shipped: `lib/converter/emitters/github-copilot.ts` + `kilocode.ts` exist, `ClientType` includes both. Commits `1f4c424f` (feat), `ddcdea97` (merge), `8ea85dd3` (docs) all real and cite this TRDD id. | complete |
| 39 | 80557822 (comm-graph-downstream-sync) | *(v1, no frontmatter)* | V1-NO-COLUMN | Content PENDING. Cross-repo doc-sync task (8 role-plugin repos + ai-maestro-plugin) for the 2026-04-22 R6 tightening. No evidence of execution, and it is now further stale — `docs/GOVERNANCE-RULES.md` in this repo has since moved to a v3 (2026-05-04) tightening this TRDD doesn't even know about. | needs a full re-scope against the current graph before it can be actioned |
| 40 | 78J4I4QS (tmux-server-keychain-watchdog) | ai_review | AWAITING-REVIEW | Deployed + live-verified 2026-07-13 (3+ silent sweeps observed); awaits USER review. | ai_review (unchanged) |
| 41 | QMD7X3FB (forbid-root-and-home-workdirs) | dev | SHIPPED-STALE | STATE: "Done —" with root-cause narrative. `implementation-commits: [ce0a69ff]` verified real, 163/163 test files pass. | complete |
| 42 | SCLSRS6E (janitor-control-monitor-api) | blocked | BLOCKED | `blocked-by: [TRDD-D3RP7KQZ, TRDD-YEE33F3A, TRDD-K2WJH7RF]` — epic explicitly demoted from `complete` back to `blocked` under the "a parent is complete only when its whole flock is" rule. | blocked (unchanged) |
| 43 | 96ZED7BA (scenarios-tested-the-opposite) | dev | REALLY-PENDING | STATE: 4 rule/harness commits landed + 3 scenario files fixed, but explicit "NEXT ACTION: SCEN-014 — S017, S019, S023 (see §4). Then run 009 → 011 → 022 → 014" — verification runs and one more scenario file's fixes are still outstanding. | dev (unchanged) |
| 44 | YEE33F3A (authactions-for-the-five-remaining-unauthorized-routes) | human_review | AWAITING-REVIEW | All 5 routes fixed; `review-requirements: [human-review]` is the sole remaining gate plus one escalated Tier-2 policy question for MANAGER/USER. | human_review (unchanged) |
| 45 | D3RP7KQZ (agent-policy-for-pending-strict-routes) | human_review | AWAITING-REVIEW | Decided + shipped (self-drive/self-configure split, commits `4e507bfd`/`11cd98a6` verified real); awaits USER review of the decision. | human_review (unchanged) |

## SHIPPED-STALE — ready to close (20)

Column moves proposed (mostly → `complete`; two → `human_review` because their only gap is a
missed review-column transition):

| id | → proposed column |
|---|---|
| 47a35ba2 | complete |
| RYJD3R9E | complete |
| UDFMS3UN | complete |
| TBGGUA2V | complete |
| f1d89143 | complete |
| S7R1BNTG | complete |
| JGCEA6CQ | complete |
| VYQ8N4KR | complete |
| H3F2DFP7 | complete |
| DE9757LJ | complete |
| 979dbdaa | complete |
| LLGW31JX | complete |
| 63K2WJ26 | complete |
| L1OYEVSN | complete |
| N1FYP2AW | complete |
| WLWHVMKT | complete |
| QMD7X3FB | complete |
| S4YA67F5 | complete |
| **5KKO25RO** | **human_review** |
| **X8R2HP9D** | **human_review** |

Plus 4 of the 10 V1-NO-COLUMN files are ALSO effectively shipped and should be migrated to v2
format with `column: complete` in the same pass: [REDACTED], d46b42e9, c7a81642, eac02238**.
(Kept in the V1-NO-COLUMN bucket above rather than double-counted here, per the audit's bucket
rules — but they belong in this "ready to close" set operationally.)

## REALLY-PENDING — the actual remaining work (5, by priority)

1. **96ZED7BA** — Fix SCEN-014 steps S017/S019/S023 (remove the answer-key/un-stall language
   the USER's correction forbids), then run scenarios 009 → 011 → 022 → 014 to verify the fix
   holds end-to-end. Highest priority: this is the governance fix for the scenario suite itself.
2. **903b7a20** — Close the remaining fleet-readiness gates: G4 (visual-communicator HTML side
   panel), G7 (API↔external-plugins parity), G10 (core-plugin sync sweep); G2 is externally
   gated (janitor#73 + orchestrator#27).
3. **OZZB3DJA** — Deliberately parked; next action is to confirm the janitor repo's own
   function-finalization gate has cleared, then inventory + partition + migrate.
4. **B6XN2VKD** — Deliberately parked; first step when picked up is the deny-rule experiment
   (does a `claude` exec-deny in `settings.local.json` actually deny?).
5. **QXRWQ232** — Small (effort: S) scenario-improvement proposal, never picked up; implement
   the Codex marketplace-manifest bootstrap per its linked report.

Additionally, two V1-NO-COLUMN files carry genuinely unstarted/blocked scope worth flagging
alongside these: **a1019073** (XL security sandbox, deliberately deferred) and **b02f376b**
(blocked on a core API that doesn't exist yet) and **80557822**/**8e8be91a** (both stale
cross-repo plans that need re-scoping before they can be actioned at all).
