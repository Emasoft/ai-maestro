# TRDD kanban board reconciliation — 45 "open" `design/tasks/` TRDDs

**Audited:** 2026-07-13 · **Branch:** governance-rules · **Scope:** the 45 files listed
in the input snapshot (`/tmp/open-trdds.txt`), read-only audit, no TRDD files modified.

## Bucket counts (SUM = 45 ✓)

| Bucket | Count |
|---|---|
| SHIPPED-STALE | 12 |
| REALLY-PENDING | 23 |
| BLOCKED | 4 |
| AWAITING-REVIEW | 6 |
| V1-NO-COLUMN | 0 |
| **SUM** | **45** |

**Note on V1-NO-COLUMN:** the audit brief suspected ~10 legacy v1 files with no
`column:` field. That was **not found** — all 45 files carry a `column:` frontmatter
field. Zero legacy-format files in this set.

**Note on input-list staleness:** 3 of the 45 paths given (`e1a79be0`, `c7a81642`,
`eac02238`) **no longer exist at their listed `design/tasks/` path** — they were
already `git mv`-ed to `design/archived/` with `column: complete` before this audit
started. The input snapshot itself was stale by the time it was handed off.

## Full table (all 45)

| # | id | current column | bucket | evidence | proposed column |
|---|---|---|---|---|---|
| 1 | E1A79BE0 | complete (already MOVED to `design/archived/`) | SHIPPED-STALE | Already archived; input list was stale before audit started | complete (no action needed — already correct) |
| 2 | D46B42E9 | todo | REALLY-PENDING | No STATE block, no commits, feature branch cut but no impl evidence — genuinely not started | todo (unchanged) |
| 3 | 47A35BA2 | design | REALLY-PENDING | STATE: "ALL AUTONOMOUS REMEDIATION COMPLETE"; only 2 items remain — a MANAGER note not yet sent, and 2 USER decisions (scenario-plugin repo location, governance-rules merge timing). Column `design` likely understates how far along this is, but real decisions are still outstanding — not a pure column-move | design (flag: consider `blocked`-on-USER-decision once note is sent) |
| 4 | QXRWQ232 | planned | REALLY-PENDING | No STATE block, no commits — approved (tier 2) but not started | planned (unchanged) |
| 5 | RYJD3R9E | dev | **SHIPPED-STALE** | STATE: "✅ EXECUTION COMPLETE — 2026-07-01 (all actionable TRDDs merged into governance-rules)"; tsc 0, full vitest suite pass, `next build` 0 | complete |
| 6 | UDFMS3UN | dev | **SHIPPED-STALE** | Own `implementation-commits:` empty, but commit `c4d65da6` (verified: `git cat-file -t` = commit) message explicitly states "L9 (TRDD-UDFMS3UN) lean tool wrappers: …" — shipped under a sibling commit, never recorded on this TRDD | complete (record `c4d65da6` in implementation-commits first) |
| 7 | 1EE4A3C1 | todo | REALLY-PENDING | No commits, no STATE — not started (depends on already-shipped boot-restore feature, but this TRDD's own scope is untouched) | todo (unchanged) |
| 8 | TBGGUA2V | dev | REALLY-PENDING | Explicit NEXT ACTION: reported ~$1,070 full-suite cost to USER; awaiting batch decision (a) run all 27 (b) subset (c) skip (d) optimize runner first. Gated, not stale | dev (unchanged, awaiting USER) |
| 9 | F1D89143 | backburner | REALLY-PENDING | No STATE, no commits — parked, not started | backburner (unchanged) |
| 10 | OZZB3DJA | backburner | REALLY-PENDING | STATE: "DESIGN CAPTURE ONLY — NOT started"; externally gated on janitor repo finishing its own functions first | backburner (unchanged) |
| 11 | O8NCNRWO | ai_review | AWAITING-REVIEW | Commits `[47676228, c88ffda8, 3f47dce4]` verified exist; correctly parked awaiting review | ai_review (unchanged) |
| 12 | A1019073 | todo | REALLY-PENDING | STATE explicitly: "Do NOT implement now — deferred during active token-burn emergency"; `status: not-started` (v1-style field kept alongside v2 `column:`) | todo (unchanged) |
| 13 | S7R1BNTG | dev | REALLY-PENDING | 1 commit (`00c9c25a`, verified exists) but STATE discusses ongoing spec revisions ("REVISED TWICE") — genuine iterative work, not claiming done | dev (unchanged) |
| 14 | B6XN2VKD | backburner | REALLY-PENDING | STATE: "Parked deliberately… NEXT ACTION: nothing until picked up" | backburner (unchanged) |
| 15 | JGCEA6CQ | dev | **SHIPPED-STALE** | STATE: "Done." Commits `[8e61eedf, 95451222]` verified exist; 14/14 unit tests pass per STATE | complete |
| 16 | VYQ8N4KR | dev | **SHIPPED-STALE** | STATE: "Done and proven live." Commit `95451222` verified; tsc 0, vitest 162/162, live watchdog-repair proof quoted in STATE | complete |
| 17 | H3F2DFP7 | dev | REALLY-PENDING | STATE explicitly: "Impl **DONE**… `column: dev` kept (not `complete`): live Phase-2 validation is gated on the USER scenario-run go" — deliberately held, not stale | dev (unchanged — correctly parked) |
| 18 | JT3U4ZVM | ai_review | AWAITING-REVIEW | Root cause proven+corrected (per STATE and a prior commit `070e3d14` docs note "RESOLVED — fleet unblocked"); correctly sitting at ai_review for USER sign-off | ai_review (unchanged) |
| 19 | DE9757LJ | dev | REALLY-PENDING | STATE: "Phases 1-3 DONE (ai-maestro side complete)". Commits `[618f7044, 313fd7a3]` verified. Explicit NEXT ACTION: "wait on janitor#73 … and orch#27 … THEN Phase 5, ONLY with explicit USER ok" — real work remains in later phases | dev (unchanged) |
| 20 | 979DBDAA | design | REALLY-PENDING | STATE: "Still PLAN ONLY." Two gating items: (NPT) reproduce failing env, (MANAGER) scope-check | design (unchanged) |
| 21 | K2WJH7RF | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]` | blocked (unchanged) |
| 22 | E5AAE555 | todo | REALLY-PENDING | "Status: Not started" | todo (unchanged) |
| 23 | LLGW31JX | dev | **SHIPPED-STALE** | Own `implementation-commits:` empty, but commit `c4d65da6` message explicitly states "L7 (TRDD-LLGW31JX) context load-order: …" — shipped under sibling commit, never recorded | complete (record `c4d65da6` first) |
| 24 | C7A81642 | complete (already MOVED to `design/archived/`) | SHIPPED-STALE | Already archived; input list was stale | complete (no action needed) |
| 25 | EAC02238 | complete (already MOVED to `design/archived/`) | SHIPPED-STALE | Already archived; STATE/status note: "Completed — shipped under follow-up work (c7a81642, 7123d51a); verified 2026-07-01 by reading 4 source files + 42 ledger refs + 7/7 test pass" | complete (only a trivial docs follow-up noted, non-blocking) |
| 26 | 903B7A20 | dev | REALLY-PENDING | Large multi-week epic; "G8 CLOSED" (one sub-item) but 25 pending-language hits vs 79 done-language hits — genuinely still an active multi-phase campaign | dev (unchanged) |
| 27 | 63K2WJ26 | dev | REALLY-PENDING | Same pattern as #17 (sibling L-lever TRDD): STATE "Impl DONE… `column: dev` kept… gated on the USER scenario-run go" — deliberately held | dev (unchanged — correctly parked) |
| 28 | 8E8BE91A | todo | REALLY-PENDING | "Not started — deferred until governance + jsonl-viewer work is done" | todo (unchanged) |
| 29 | L1OYEVSN | dev | **SHIPPED-STALE** | STATE: "FIXED AND PROVEN ON THE LIVE SERVER." Commit `439984f9` verified. NEXT ACTION: "none for the fix" (remaining item is a minor decision on a belt-and-braces refresh, not the core fix) | complete |
| 30 | A6D93B9C | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]` | blocked (unchanged) |
| 31 | F181A4AE | blocked | BLOCKED | `blocked-by: [TRDD-44RGLOO8]` | blocked (unchanged) |
| 32 | N1FYP2AW | dev | REALLY-PENDING | STATE: "USER GREENLIGHT … (authorization-only — NOT executed). Execution is DEFERRED during the active token-burn emergency" | dev (unchanged) |
| 33 | WLWHVMKT | dev | REALLY-PENDING | STATE claims "CORE FIX LANDED (`f8a1fac7`, verified exists) AND PROVEN END-TO-END", but TWO separate NEXT ACTION items remain unresolved: open a companion TRDD for registry/session tracking + fix it, and "Implement the policy module + rewire the 4 call sites… TDD" — real remaining work, not stale | dev (unchanged) |
| 34 | 5KKO25RO | dev | **SHIPPED-STALE (miscolumned)** | STATE: "Layer A is CODE-complete… `column: dev` is HELD deliberately: the frontmatter `review-requirements: [human-review]` gate is the one remaining step" — this is functionally AWAITING-REVIEW, sitting under the wrong column | human_review |
| 35 | B02F376B | todo | REALLY-PENDING | "Not started — awaiting AI Maestro core API support" | todo (unchanged) |
| 36 | CNF1X3J7 | ai_review | AWAITING-REVIEW | Commits `[e8593bf4, fb8c03ea]` verified. Latest STATE update: "DEPLOYED… full suite 168 files green, built, pm2 restarted… Columns → ai_review; USER is the reviewer" — correctly parked | ai_review (unchanged) |
| 37 | X8R2HP9D | planned | **SHIPPED-STALE (miscolumned)** | Column says `planned` (implying not-yet-started) but STATE: "DONE (`916f7f30`, verified exists), both options. Awaiting `human-review` only." Column was never advanced past `planned` despite the code shipping | human_review |
| 38 | S4YA67F5 | dev | REALLY-PENDING | STATE: "Status: IN PROGRESS (dev)". Explicit NEXT ACTION: implement per spec §10 order (types→emitters→…→tests→docs) | dev (unchanged) |
| 39 | 80557822 | todo | REALLY-PENDING | Stub-like body, no STATE block, no commits, no NEXT ACTION — not yet scoped/started | todo (unchanged) |
| 40 | 78J4I4QS | ai_review | AWAITING-REVIEW | Commit `6eef63fe` verified. STATE: "DEPLOYED + LIVE-VERIFIED"; NEXT ACTION explicitly marked "(done)" | ai_review (unchanged) |
| 41 | QMD7X3FB | dev | **SHIPPED-STALE** | STATE: "Done —" Commit `ce0a69ff` verified; tsc 0, vitest 163/163, `yarn build` OK | complete |
| 42 | SCLSRS6E | blocked | BLOCKED | `blocked-by: [TRDD-D3RP7KQZ, TRDD-YEE33F3A, TRDD-K2WJH7RF]`. NEXT ACTION: "none for this epic — every phase (A-G) is done and all seven derived TRDDs are terminal" — but per the flock-completion rule a parent stays `blocked` until ALL open children (#21, #44, #45) resolve. Correctly blocked, not stale | blocked (unchanged — will self-clear once #21/#44/#45 land) |
| 43 | 96ZED7BA | dev | REALLY-PENDING | Commits `[13d813c8 … ae03fd1b]` (6, all verified) landed the rules+harness fix, but explicit NEXT ACTION remains: "SCEN-014 — S017, S019, S023 … Then run 009 → 011 → 022 → 014" | dev (unchanged) |
| 44 | YEE33F3A | human_review | AWAITING-REVIEW | 10 commits verified. STATE: "everything this TRDD owns is done, `column: human_review`" — correctly parked for USER sign-off | human_review (unchanged) |
| 45 | D3RP7KQZ | human_review | AWAITING-REVIEW | 2 commits verified. STATE discusses a historical "why blocked and not complete" note referencing sibling TRDD `4Q7WMPZK`, but frontmatter `column:` is `human_review` — the STATE's "blocked" language appears to describe a since-resolved intermediate state (4Q7WMPZK now a sibling, not a blocker) rather than current status. Flagging for a closer look, but the authoritative frontmatter says `human_review` | human_review (unchanged, but re-verify the STATE/column agreement on next touch) |

## SHIPPED-STALE — ready to close (12)

| id | proposed column | notes |
|---|---|---|
| E1A79BE0 | complete | already archived — no action needed, input list was stale |
| RYJD3R9E | complete | STATE says EXECUTION COMPLETE, all gates green |
| UDFMS3UN | complete | shipped in `c4d65da6` (verified), record the SHA first |
| JGCEA6CQ | complete | STATE says "Done.", commits verified |
| VYQ8N4KR | complete | STATE says "Done and proven live.", commits verified |
| LLGW31JX | complete | shipped in `c4d65da6` (verified), record the SHA first |
| C7A81642 | complete | already archived — no action needed |
| EAC02238 | complete | already archived — minor docs follow-up only |
| L1OYEVSN | complete | STATE says fixed+proven on live server, commit verified |
| 5KKO25RO | human_review | code done, only human-review gate remains — currently miscolumned as `dev` |
| X8R2HP9D | human_review | STATE says DONE, awaiting human-review only — currently miscolumned as `planned` |
| QMD7X3FB | complete | STATE says "Done —", all gates green, commit verified |

Two flavors here worth distinguishing: **9 are genuinely `complete`-ready** (full gates
green, nothing left but the column move); **2 (5KKO25RO, X8R2HP9D) are miscolumned one
step short of complete** — they belong at `human_review`, not `dev`/`planned`; **1
(EAC02238)** already archived with a trivial residual docs task noted in its own body.

## REALLY-PENDING — the actual remaining work (23), by concrete next action

1. **47A35BA2** (audit-remediation, `design`) — send the consolidated MANAGER note (SF3 forged-bearer fix, GET role-plugins/status + governance/reachable info-leak, status-route ReDoS); get USER decisions on scenario-plugin repo location and the governance-rules merge.
2. **979DBDAA** (amp-session-identity-resolution, `design`) — still PLAN ONLY: (NPT) reproduce the exact failing env for one `amp-*` call, (MANAGER) scope-check delivery-vs-resolution, then build.
3. **QXRWQ232** (bootstrap-codex-marketplace-manifest, `planned`) — not started; implement per title (tier-2 approved).
4. **D46B42E9** (jsonl-session-browser, `todo`) — not started; large feature, branch already cut.
5. **1EE4A3C1** (portable-self-contained-agents, `todo`) — not started.
6. **E5AAE555** (haephestos-ephemeral, `todo`) — not started.
7. **8E8BE91A** (upstream-amp-sync, `todo`) — deferred until governance + jsonl-viewer work lands.
8. **B02F376B** (manager-user-scope-writes, `todo`) — not started; awaiting AI Maestro core API support.
9. **80557822** (comm-graph-downstream-sync, `todo`) — stub-like, not yet scoped.
10. **A1019073** (controlled-execution-environment, `todo`) — deliberately deferred during token-burn emergency; do not implement until resourced.
11. **F1D89143** (bearer-downstream-deep-validate, `backburner`) — not started.
12. **OZZB3DJA** (janitor-to-server-migration, `backburner`) — gated on the janitor repo finishing its own function work first.
13. **B6XN2VKD** (block-claude-exec-from-agent-shells, `backburner`) — parked; first step when picked up is the deny-rule EXPERIMENT in "Open questions".
14. **TBGGUA2V** (overnight-supervision-mandate, `dev`) — awaiting USER batch cost-decision (a/b/c/d, ~$1,070 for full 27-scenario suite).
15. **S7R1BNTG** (local-scoped-trdds, `dev`) — one commit landed, spec still being iterated (revised twice per its own note).
16. **H3F2DFP7** (symbol-scoped-source-reads, `dev`) — impl done, deliberately held pending the USER-approved Opus scenario validation run (task #59).
17. **63K2WJ26** (batch-devbrowser-steps-per-turn, `dev`) — same gate as #16 (sibling L-lever TRDD).
18. **DE9757LJ** (split-governance-rules-ind-dep, `dev`) — ai-maestro side (Phases 1-3) done; wait on janitor#73 + orch#27 (other-repo work), then Phase 5 with explicit USER ok.
19. **903B7A20** (overnight-fleet-readiness, `dev`) — large ongoing campaign; await SCEN-001 verdict, then continue the batch one runner at a time; scope the governance delta and revise scenarios.
20. **N1FYP2AW** (scenario-runner-token-architecture, `dev`) — USER authorized Phase-2 but execution deferred during the token-burn emergency; run the single-scenario A/B once lifted.
21. **WLWHVMKT** (external-workdir-adoption, `dev`) — open a companion TRDD for registry/session-tracking on CreateAgent and fix it, then re-run the boot-restore E2E; separately, implement the policy module and rewire the 4 call sites via TDD.
22. **S4YA67F5** (converter-multiclient-copilot-kilocode, `dev`) — implement per the spec's §10 order (types→emitters→shared PLATFORM_PATHS→client-capabilities→bridge sites→adapter→generator→tests→docs).
23. **96ZED7BA** (scenarios-tested-the-opposite, `dev`) — SCEN-014 steps S017/S019/S023 remain, then run scenario order 009 → 011 → 022 → 014.

## BLOCKED (4)

| id | blocked by |
|---|---|
| K2WJH7RF | TRDD-YEE33F3A |
| A6D93B9C | TRDD-YEE33F3A |
| F181A4AE | TRDD-44RGLOO8 |
| SCLSRS6E | TRDD-D3RP7KQZ, TRDD-YEE33F3A, TRDD-K2WJH7RF |

Note: YEE33F3A and D3RP7KQZ are themselves at `human_review` (AWAITING-REVIEW bucket
above) — once the USER reviews those two, K2WJH7RF and A6D93B9C should unblock
immediately, and SCLSRS6E should follow once K2WJH7RF also clears.

## AWAITING-REVIEW (6) — nothing actionable, USER's queue

O8NCNRWO, JT3U4ZVM, CNF1X3J7, 78J4I4QS (all `ai_review`); YEE33F3A, D3RP7KQZ (both
`human_review`).

## Methodology notes

- All `implementation-commits:` SHAs across all 45 files (35 distinct SHAs) plus 2
  SHAs found only in STATE prose (`f8a1fac7`, `fcd0fa5b`) were verified with
  `git cat-file -t <sha>` — **all 37 resolved to `commit`, zero fabricated/dangling
  references.**
- Two SHIPPED-STALE findings (UDFMS3UN, LLGW31JX) were **not** taken from their own
  `implementation-commits:` field (which is empty on both) — they were found by
  reading the commit message of `c4d65da6`, which explicitly names both TRDD ids as
  delivered in that commit. This is exactly the kind of stale-but-real-progress the
  audit was looking for: work landed under a sibling/bundle commit and was never
  back-recorded on the individual TRDD.
- Two TRDDs (H3F2DFP7, 63K2WJ26) explicitly document *why* they remain at `dev`
  despite their implementation being done (STATE literally says "kept (not
  `complete`)" and states the gating reason) — these are **not** board drift and were
  deliberately excluded from SHIPPED-STALE.
