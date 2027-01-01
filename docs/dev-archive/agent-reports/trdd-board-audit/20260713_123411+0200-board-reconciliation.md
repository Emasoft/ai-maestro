# TRDD Board Reconciliation — design/tasks/ (governance-rules branch)

**Audited:** 45 files listed in `/tmp/open-trdds.txt` at audit start.
**Method:** frontmatter + `## ⏵ STATE` block read for every file; every claimed
implementation commit verified with `git cat-file -t <sha>`; cross-referenced
against `git log --grep` for each TRDD id.

## ⚠ Live-editing race observed during this audit

While this audit was running, a **concurrent process** (not this audit) was
actively fixing exactly the defect this audit was hunting for. Evidence:
`git status` went from 1 modified file to 11 modified files mid-audit, then
two commits landed:

- `c58b8540` — gave the 10 legacy v1 TRDDs (no `column:` field at all) a real
  v2 frontmatter. 3 were marked `complete` (code-verified, not STATE-claimed);
  7 were marked `todo`.
- `d4498e08` — moved those 3 `complete` ones out of `design/tasks/` into
  `design/archived/`.

This is the **same root cause** this audit independently found by a different
method (STATE-claims-vs-git-verification). The numbers below reflect file
state **as read during analysis**, which for those 10 files means the
**post-fix** state (their old broken frontmatter is gone). This is noted
per-row below.

## Bucket counts

```
SHIPPED-STALE   = 17
REALLY-PENDING  = 18
BLOCKED         =  4
AWAITING-REVIEW =  6
V1-NO-COLUMN    =  0   (all 10 found were fixed mid-audit by the concurrent
                        commit above — 3 now archived/complete [counted in
                        SHIPPED-STALE below], 7 now `todo` [counted in
                        REALLY-PENDING below])
-----------------------
SUM             = 45   ✓ matches the 45-file input
```

## Full table — all 45

| id | current column | bucket | one-line evidence | proposed column |
|---|---|---|---|---|
| E1A79BE0 | ~~none (v1)~~ → **complete** | SHIPPED-STALE | Fix verified in `lib/pss-lifeline.ts` + test asserts absence; merged `4a5400a3`/`f4d23bd9`. **Already fixed+archived by concurrent commit c58b8540/d4498e08 during this audit.** | complete (done, no action) |
| D46B42E9 | ~~none~~ → **todo** | REALLY-PENDING | 415-line spec, "Not started — specs only", no implementation-commits, no `session-reconcile`-style code found for it. | todo — next: implement Phase 1 (session list + JSONL Rust reader) or split into a smaller first slice |
| 47A35BA2 | design | SHIPPED-STALE | STATE: "ALL AUTONOMOUS REMEDIATION COMPLETE"; remaining "coordinate-only" items (SF3, info-leak GETs, ReDoS) were ALSO fixed later — verified via `1bc5e822` (2026-07-01) + `f5e07bc7`/SF3 fix in TRDD-f1d89143 (`a2b34eb5`). Column never moved since 2026-06-25. | complete |
| QXRWQ232 | planned | REALLY-PENDING | No commit found tagging "QXRWQ232"; `<root>/marketplace.json` write path not yet gated on `targetClient==='codex'`. | todo — implement the bootstrap-when-absent fix described in the file's "Proposed fix" |
| RYJD3R9E | dev | REALLY-PENDING | STATE claims "EXECUTION COMPLETE 2026-07-01", but its own "remaining finalize" list is only partly done: API-CHANGES entry done (`0704eaeb`), GOVERNANCE-RULES.md security-surface note NOT found, security-registry `/auth/challenge` classification NOT found, and `governance-rules` branch is **16 commits ahead of fork, unpushed**. | dev (genuinely open) — next: finish the 2 missing doc items + push branch |
| UDFMS3UN | dev | SHIPPED-STALE | Impl verified: `tests/scenarios/scripts/lean/leantool.py` exists, part of the L6-L9 commit `c4d65da6` (2026-06-23). Column never moved. | complete |
| 1EE4A3C1 | ~~none (v1 status)~~ → **todo** | REALLY-PENDING | Only Phase 1 (sessions.json reconcile) shipped — `services/session-reconcile-service.ts` exists, tests added `541b1149`/`a7c4e654`. Phases 2-4 (`.aimaestro` mirror, export/import, chat portability) explicitly deferred per TRDD-RYJD3R9E. | todo — next: implement Phases 2-4, or split them into their own TRDD |
| TBGGUA2V | dev | REALLY-PENDING | STATE (last update 2026-06-25): all engineering P0-P7 done; only the scenario-batch run (P8, ~$1,070) and the plugin's first public publish remain, both explicitly gated on a USER decision. No update since. | dev — next: USER must decide run-full-batch / subset / skip / optimize-first (same gate as N1FYP2AW) |
| F1D89143 | backburner | SHIPPED-STALE | Merged: `a2b34eb5` (merge) + `86a35666` (fix), both verified commits, dated before 2026-07-01. Column never moved. | complete |
| OZZB3DJA | backburner | REALLY-PENDING | STATE: "DESIGN CAPTURE ONLY — NOT started... GATE (external): the janitor's own Claude is finalizing the janitor functions RIGHT NOW". Deliberately parked pending external repo work. | backburner (correctly parked) — next: wait for janitor repo finalization, then inventory+partition+implement |
| O8NCNRWO | ai_review | AWAITING-REVIEW | 3 implementation commits verified (`47676228`,`c88ffda8`,`3f47dce4`); correctly sitting in ai_review. | — (awaits USER/reviewer, no action) |
| A1019073 | ~~none (v1 status)~~ → **todo** | REALLY-PENDING | STATE: "UNBLOCKED / READY... Do NOT implement now — deferred during the active token-burn emergency; scope carefully when resourced (a half-done sandbox is a vuln)." Deliberate XL deferral, `implementation-commits: []`. | todo (correctly unstarted) — next: pick up when resourced; do NOT half-implement (security risk) |
| S7R1BNTG | dev | REALLY-PENDING | 1 commit (`00c9c25a`) lands the SPEC + ai-maestro's own half; the actual mechanism is owned by the janitor repo (external issues #84, #73), not yet shipped there. | dev — next: wait for janitor repo to implement the LOCAL-scoped-TRDD root per #84/#73 |
| B6XN2VKD | backburner | REALLY-PENDING | STATE: "Parked deliberately... NEXT ACTION: nothing until picked up." `implementation-commits: []`. | backburner (correctly parked) — next: run the deny-rule EXPERIMENT first when picked up |
| JGCEA6CQ | dev | SHIPPED-STALE | STATE: "Done." — rule file shipped + boot sweep, 14/14 tests pass, `implementation-commits: [8e61eedf, 95451222]` both verified real commits. Column never moved. | complete |
| VYQ8N4KR | dev | SHIPPED-STALE | STATE: "Done and proven live." — invariant registry + watchdog live-verified on real fleet (162/162 vitest, boot sweep 24 workdirs). `implementation-commits: [95451222]` verified. Column never moved. | complete |
| H3F2DFP7 | dev | SHIPPED-STALE | STATE: "Impl DONE" — landed in `c4d65da6`→`dee0b805`→`3e86b80e` (all 3 verified real commits). Column DELIBERATELY kept at dev pending the Phase-2 live scenario validation (same USER-gate as N1FYP2AW/TBGGUA2V) — this one is a *reasoned* park, not an oversight. | testing or human_review (not complete — explicitly gated on the same Phase-2 USER-go as N1FYP2AW) |
| JT3U4ZVM | ai_review | AWAITING-REVIEW | Just moved `dev→ai_review` today (12:05) after independent confirmation on a live agent workdir; correctly positioned. Residual: cross-repo PR #25 not this session's to merge. | — (awaits USER review) |
| DE9757LJ | dev | REALLY-PENDING | STATE: "Phases 1-3 DONE (ai-maestro side complete)" — `618f7044`/`313fd7a3` verified. NEXT ACTION explicitly waits on 2 external repos (janitor#73, orchestrator#27) before Phase 5. | dev (genuinely open, cross-repo blocked) — next: wait for janitor#73 + orch#27, then Phase 5 with USER ok |
| 979DBDAA | design | SHIPPED-STALE | Merged `8139acad`/`6ca7e738` (2026-07-01, AFTER the file's last STATE update of 2026-06-25 which still said "PLAN ONLY — NOT yet built"). Both verified real commits. | complete |
| K2WJH7RF | blocked | BLOCKED | `blocked-by: [TRDD-YEE33F3A]`; YEE33F3A itself is now at `human_review` (nearly resolved), so this should clear once the USER reviews YEE33F3A. | blocked (correct) — next: unblocks automatically once YEE33F3A completes human-review |
| E5AAE555 | ~~none~~ → **todo** | REALLY-PENDING | Full design spec present, `implementation-commits: []`, no code found for the client-availability endpoint / AgentList gate described. | todo — next: implement §4 (client-availability endpoint + hook + AgentList gate) |
| LLGW31JX | dev | SHIPPED-STALE | Same L6-L9 commit `c4d65da6` implements this (Phase A load-order rule in scenario-runner.md). Column never moved. | complete |
| C7A81642 | ~~none~~ → **complete** | SHIPPED-STALE | Shipped: role-plugin-or-hibernate wake path in `agents-core-service`, merge `02157a59`/fix `aa7b4e9d`. **Already fixed+archived by concurrent commit c58b8540/d4498e08 during this audit.** | complete (done, no action) |
| EAC02238 | ~~none~~ → **complete** | SHIPPED-STALE | Per-op ledger tests exist (aid-ledger-authority, signed-ledger, etc). **Already fixed+archived by concurrent commit c58b8540/d4498e08 during this audit.** | complete (done, no action) |
| 903B7A20 | dev | REALLY-PENDING | Large active campaign, STATE updated as recently as 2026-07-09; gate ledger explicitly lists G2/G4/G7/G10 still open, plus 2 cross-repo issues (maintainer#26, amama#24). Genuinely active, not stale. | dev (correctly open) — next: close remaining gates listed in its own gate ledger |
| 63K2WJ26 | dev | SHIPPED-STALE | Same `c4d65da6` commit implements this (scenario-step-batch skill). Column never moved (touched again 2026-07-03 but still dev). | complete |
| 8E8BE91A | ~~none~~ → **todo** | REALLY-PENDING | No implementation found; upstream-AMP-sync task, `implementation-commits: []`. | todo — next: perform the upstream sync described in the file body |
| L1OYEVSN | dev | SHIPPED-STALE | STATE: "FIXED AND PROVEN ON THE LIVE SERVER" — `lib/session-env.ts::buildAgentSessionEnv()` single-builder fix, E2E-verified, `implementation-commits: [439984f9]` verified real commit. NEXT ACTION explicitly says "none for the fix." | complete |
| A6D93B9C | blocked | BLOCKED | Partial ship verified (`e933b7d6` IRON belt landed); remaining scope (CLI-verb routing, items 1-3+5) explicitly deferred, `blocked-by: [TRDD-YEE33F3A]` — same blocker as K2WJH7RF. | blocked (correct) — next: unblocks once YEE33F3A completes human-review |
| F181A4AE | blocked | BLOCKED | Plugin PUBLISHED (v0.1.3, verified against the actual GitHub repo) but `blocked-by: [TRDD-44RGLOO8]` — the publish shipped a live governance credential, which must be rotated (via TRDD-E9BZ5P7S) before this can close. | blocked (correct) — next: complete the credential rotation chain (E9BZ5P7S → 44RGLOO8) |
| N1FYP2AW | dev | REALLY-PENDING | STATE: "USER GREENLIGHT 2026-07-02 (authorization-only — NOT executed)... DEFERRED during the active token-burn emergency." Phase-1 file changes done; Phase-2 validation run explicitly not yet performed. | dev — next: same USER-go gate as TBGGUA2V (single-scenario A/B validation, costs tokens) |
| WLWHVMKT | dev | REALLY-PENDING | Core fix LANDED + E2E-proven (`f8a1fac7`), but STATE lists 3 NEW blockers found during E2E — most seriously: registry status/session desync means **a server restart resurrects no agent at all**. NEXT ACTION explicitly says "Open a TRDD for (2)... and fix it." Not yet done. | dev (genuinely open) — next: open+fix the registry-status-desync bug (critical), then re-run the boot-restore E2E |
| 5KKO25RO | dev | SHIPPED-STALE | STATE: "Layer A is CODE-complete (fix-1..fix-3c + EHT all landed and commit-verified). column: dev is HELD deliberately: review-requirements:[human-review] is the one remaining step." | human_review (not complete — explicit human-review gate outstanding) |
| B02F376B | ~~none~~ → **todo** | REALLY-PENDING | No implementation found; per TRDD-RYJD3R9E's July-1 note "BLOCKED: needs a core API that does not exist yet" — though current frontmatter shows `blocked-by: []` (not literally BLOCKED by field), content strongly suggests it still needs that missing API. | todo (possibly effectively blocked) — next: verify whether the needed core API now exists; if not, this is really a blocked item mis-tagged |
| CNF1X3J7 | ai_review | AWAITING-REVIEW | STATE: "DEPLOYED: full suite 168 files green, built, pm2 restarted." Correctly moved to ai_review today (05:47) with "USER is the reviewer" noted explicitly. | — (awaits USER review) |
| X8R2HP9D | planned | SHIPPED-STALE | STATE: "DONE (916f7f30), both options. Awaiting human-review only." `implementation-commits: [916f7f30]` verified real commit. Column stuck at `planned` (never even reached dev/testing). | human_review |
| S4YA67F5 | dev | SHIPPED-STALE | Merged `ddcdea97`/`1f4c424f` at 2026-07-01 18:01-18:02, i.e. ~2h AFTER this file's last update (15:59) — confirms it shipped and was simply never revisited. | complete |
| 80557822 | ~~none~~ → **todo** | REALLY-PENDING | R6 comm-graph downstream sync — no implementation found, `implementation-commits: []`. | todo — next: implement the downstream sync described in the file body |
| 78J4I4QS | ai_review | AWAITING-REVIEW | STATE: "DEPLOYED + LIVE-VERIFIED" — fully implemented (`6eef63fe`,`fcd0fa5b` verified), correctly sitting in ai_review as an EHT of CNF1X3J7. | — (awaits USER review) |
| QMD7X3FB | dev | SHIPPED-STALE | STATE: "Done" — `lib/workdir-path-policy.ts` new pure-policy split, 163/163 vitest, `implementation-commits: [ce0a69ff]` verified. Column never moved. | complete |
| SCLSRS6E | blocked | BLOCKED | `blocked-by: [TRDD-D3RP7KQZ, TRDD-YEE33F3A, TRDD-K2WJH7RF]` — all 3 blockers are themselves at human_review or blocked-on-the-same-review-chain. STATE explicitly documents the flock-completion rule that keeps this at `blocked` rather than a false `complete`. | blocked (correct) — next: USER completes human-review of D3RP7KQZ + YEE33F3A; K2WJH7RF then auto-clears |
| 96ZED7BA | dev | REALLY-PENDING | STATE: 4 of 6 landed commits confirmed real; 3 of 4 target scenarios' directives fixed (009/011/022); SCEN-014 (S017/S019/S023) explicitly still pending, then all 4 scenarios must be RE-RUN to verify. | dev (genuinely open) — next: fix SCEN-014 directives, then run 009→011→022→014 |
| YEE33F3A | human_review | AWAITING-REVIEW | STATE: "everything this TRDD owns is done, column: human_review" — 10 implementation commits, all real. Correctly positioned. | — (awaits USER review) |
| D3RP7KQZ | human_review | AWAITING-REVIEW | 2 implementation commits verified real; `blocked-by: []` (its former blocker 4Q7WMPZK already resolved). Correctly positioned at human_review (STATE's "blocked" narrative is historical/stale prose, but the actual `column:` field is human_review, consistent with `blocked-by: []`). | — (awaits USER review) |

## SHIPPED-STALE — ready to close (17)

| id | proposed column |
|---|---|
| E1A79BE0 | complete — **already done** (moved to design/archived/ mid-audit) |
| C7A81642 | complete — **already done** (moved to design/archived/ mid-audit) |
| EAC02238 | complete — **already done** (moved to design/archived/ mid-audit) |
| 47A35BA2 | complete |
| UDFMS3UN | complete |
| F1D89143 | complete |
| JGCEA6CQ | complete |
| VYQ8N4KR | complete |
| 979DBDAA | complete |
| LLGW31JX | complete |
| 63K2WJ26 | complete |
| L1OYEVSN | complete |
| QMD7X3FB | complete |
| S4YA67F5 | complete |
| H3F2DFP7 | human_review or testing (deliberately gated, not a plain "complete") |
| 5KKO25RO | human_review (explicit gate outstanding) |
| X8R2HP9D | human_review (explicit gate outstanding) |

**14 of these 17 need nothing but a column edit** (E1A79BE0/C7A81642/EAC02238
already got theirs). The remaining **3** (H3F2DFP7, 5KKO25RO, X8R2HP9D)
should move to `human_review`, not `complete` — their own STATE blocks say a
human-review sign-off is the one thing left.

## REALLY-PENDING — the actual remaining work (18)

Ordered by `priority:` field (0 = highest) where present:

1. **WLWHVMKT** (0) — Open + fix the registry status/session desync bug found
   during E2E (critical: a server restart currently resurrects no agent at
   all); then re-run the boot-restore E2E for adopted workdirs.
2. **A1019073** (1) — XL security sandbox, unblocked and ready but
   deliberately deferred; pick up when resourced (a half-done sandbox is a
   vuln, so do not partially implement).
3. **DE9757LJ** (1) — Wait for 2 external repos (janitor#73, orchestrator#27)
   to land, then execute Phase 5 with explicit USER ok.
4. **S7R1BNTG** (1) — Wait for the janitor repo to implement the LOCAL-scoped
   TRDD root mechanism (issues #84/#73); ai-maestro's own half is done.
5. **TBGGUA2V** (1) — USER decision needed: run the full 27-scenario batch
   (~$1,070), a subset, skip it, or optimize the runner base first.
6. **N1FYP2AW** (1) — Same gate as above: run the single-scenario A/B
   validation (Phase 2) once authorized.
7. **80557822** (1) — Implement the R6 communication-graph downstream sync.
8. **903B7A20** (0) — Close the remaining open gates (G2/G4/G7/G10) in its own
   gate ledger; 2 cross-repo issues still open (maintainer#26, amama#24).
9. **96ZED7BA** (0) — Fix SCEN-014 directives (S017/S019/S023), then run
   scenarios 009 → 011 → 022 → 014 to verify the anti-puppeting fix holds.
10. **RYJD3R9E** (1) — Finish 2 remaining doc items (GOVERNANCE-RULES
    security-surface note, security-registry `/auth/challenge` classification)
    and push the `governance-rules` branch (16 commits ahead, unpushed).
11. **QXRWQ232** (2) — Implement the Codex marketplace-manifest bootstrap fix.
12. **B02F376B** (2) — Verify whether the core API it needs now exists; if
    not, this is effectively blocked and should be re-tagged.
13. **1EE4A3C1** (2) — Implement Phases 2-4 (workdir `.aimaestro` mirror,
    export/import, chat portability); Phase 1 already shipped.
14. **D46B42E9** (3) — Implement the JSONL session browser (huge spec, no
    code yet) or split into a smaller first slice.
15. **E5AAE555** (3) — Implement the client-availability endpoint + AgentList
    HELPERS gate for Haephestos.
16. **8E8BE91A** (3) — Perform the upstream AMP sync before the next PR
    submission.
17. **OZZB3DJA** (5) — Wait for the janitor repo's own functions to finalize
    externally, then design + implement the server-side migration.
18. **B6XN2VKD** (3) — Deliberately parked; when picked up, run the deny-rule
    EXPERIMENT first (a deny rule that doesn't deny is worse than no rule).
