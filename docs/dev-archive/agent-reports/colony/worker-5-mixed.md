# worker-5 — Acceptance box additions, mixed lines 35-43

## TRDD-70BMNPMZ (planned) — scen031-assert-gh-delete-repo-scope-precondition
4 boxes added. No flags.

## TRDD-FY6I2MO2 (planned) — wizard-completion-modal-stale-overlay
5 boxes added. No flags.

## TRDD-U49TYPNI (planned) — avatar-grid-sidebar-delete-click-unreliable
5 boxes added. No flags.

## TRDD-a1019073 (todo) — controlled-execution-environment
6 boxes added (derived from §9 Milestones M-A/M-A2/M-D2/M-E/M-F, the directory-guard cross-repo item, §11.1 bridge comment). No flags — deliberately unscheduled future-work design doc, prose does not contradict `column: todo`.

## TRDD-1ee4a3c1 (todo) — portable-self-contained-agents
6 boxes added (derived from §4 Phased plan, items 1-9 across Phases 1-3). No flags.

## TRDD-WLWHVMKT (todo) — external-workdir-adoption
6 boxes added (core-fix E2E re-confirm + the 3 STATE-named follow-up blockers + scenario-fixture rule change). FLAG: `implementation-commits: []` is empty in frontmatter despite the STATE block naming a landed core fix at `f8a1fac7` — verified via `git show f8a1fac7` (commit exists, matches the described fix). The field should list it.

## TRDD-96ZED7BA (todo) — scenarios-tested-the-opposite
5 boxes added (SCEN-014 S017/S019/S023/S018/S020-027 remaining work from §4, plus a corpus-wide re-check). No flags — `implementation-commits` already lists 6 landed SHAs, consistent with STATE's partial-completion claim.

## TRDD-9MZQ4T7E (todo) — script-layer-maestro-password-gate
6 boxes added derived from Proposed fix / Verification. No flags.

## TRDD-CHN16JXZ (todo) — fleet-recovery-liveness-ensure-resume
6 boxes added (Phase C step (b)/(c) hard-recovery actuator, debounce, regression check). FLAG: `column: todo` in frontmatter contradicts the STATE block, which explicitly records `blocked → dev` on 2026-07-22 and lists 8 implementation-commits (all verified present via `git cat-file -e`) with an active NEXT ACTION for Phase C. The card looks like it should be `column: dev`, not `todo`.

## Summary
9 cards, 49 boxes added, 2 flags (both column/implementation-commits vs STATE-block discrepancies — not fixed, per instructions to flag-not-fix).
