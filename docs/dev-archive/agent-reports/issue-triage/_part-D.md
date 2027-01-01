# Issue Triage — Part D (issues #3, #35, #44, #57)

Repo: Emasoft/ai-maestro · branch `governance-rules` · triaged 2026-07-13 · READ-ONLY (no GitHub mutations performed).

---

## Issue #3 — Haephestos v2 completion — archive v1 legacy code
**Classification:** PARTIAL
**Evidence:**
- v2 completion LANDED (proof): `app/agent-creation/page.tsx` is now a `redirect()` stub — "`/agent-creation` now redirects to the main dashboard. Haephestos is integrated directly into the dashboard as an embedded view." `services/creation-helper-service.ts` (present, 32734 bytes) now backs 7 LIVE v2 routes (`toml-preview`, `response`, `chat`, `kill`, `heartbeat`, `ensure-persona`, `session`) + `services/headless-router.ts` — so it is NOT dead cruft; it grew to serve v2.
- v1 archival NOT done: `components/AgentCreationHelper.tsx` still present (43607 bytes, Apr 7) with ZERO importers repo-wide (`grep -rl AgentCreationHelper --include=*.tsx` returns only the file itself) → confirmed dead, safe delete.
- The issue's original March file list is STALE: the "3 dead API routes" it names still import the live service; blindly executing the old list would break live routes (already noted in the sole 2026-07-12 comment).

**Assessment:** This is THIS repo's work, not coordination. Two deliverables in the title: (1) v2 completion — demonstrably DONE (redirect + embedded view + service backing live v2 routes); (2) archive v1 legacy — remaining. Only ONE file (`AgentCreationHelper.tsx`) is provably dead today. The rest of the March list has moved on. Correct next step is a fresh import-graph dead-code audit + delete the one confirmed-dead component, NOT execution of the stale file list. Genuine remaining work; low risk, but must be re-scoped.

**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> **PARTIAL — v2 completion landed; v1 archival re-scoped.** Verified on `governance-rules` (2026-07-13):
> - **v2 done:** `/agent-creation` is now a `redirect()` stub to the embedded-in-dashboard Haephestos; `services/creation-helper-service.ts` backs 7 live v2 routes (`toml-preview`/`response`/`chat`/`kill`/`heartbeat`/`ensure-persona`/`session`) + `headless-router.ts` — so it is NOT frozen v1 cruft.
> - **v1 archival remaining, but the March file list is stale.** Only `components/AgentCreationHelper.tsx` (43607 bytes) is provably dead today (zero importers repo-wide) → safe delete. The three "dead API routes" the issue names still import the live service.
> - **Next step:** delete `AgentCreationHelper.tsx`, then run a fresh import-graph dead-code audit and archive whatever it flags — do NOT execute the original 2026-03 file list, which would break live routes. Keeping this open as the tracking pin for that re-scoped cleanup.

---

## Issue #35 — Coordinate: MANAGER ↔ ai-maestro — fleet-readiness, script↔skill sync, FROZEN skill-facing contract
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- Frozen-CLI decoupling rule LANDED: `docs/GOVERNANCE-RULES.md` carries it as **R23** (renumbered from R22 in the 3.11.0 changelog to free R22 for #33's authorship rule) — lines 10–11, 32.
- CLI redeploy LANDED: commit `da9f3721 feat(cli): ship full immutable CLI layer via installer + add teams kanban-config verb`.
- Core plugin's 10-script AMP work-loop coverage gap CLOSED (`agent-repo-workflow` skill — confirmed in-thread, lives in the separate `ai-maestro-plugin` repo).
- ONE gate still OPEN: the canonical FROZEN script manifest. `scripts/script-manifest.json` does **NOT** exist yet. All 7 `aimaestro-*.sh` implement `--help` (verified), so the generate-from-`--help` + `--check` drift approach is feasible. That work is owned + dated in **#56** (2026-07-11).

**Assessment:** Standing MANAGER↔ai-maestro coordination thread; multi-repo by nature (MANAGER role-plugin, core plugin, this server/scripts repo). Everything resolved except the frozen-script manifest, which the latest 2026-07-12 comment already re-homed to #56. Not code-closeable as a whole here; the only remaining ai-maestro deliverable is `scripts/script-manifest.json`, tracked in #56.

**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> **CROSS-REPO coordination — one gate left, and it lives in #56.** Verified on `governance-rules` (2026-07-13):
> - ✅ Frozen-CLI decoupling canonically landed as **R23** in `docs/GOVERNANCE-RULES.md` (renumbered from R22 per the 3.11.0 changelog).
> - ✅ Immutable CLI layer redeployed via installer — commit `da9f3721`; all 7 `aimaestro-*.sh` implement `--help`.
> - ✅ Core plugin's 10-script AMP work-loop coverage gap closed (`agent-repo-workflow` skill).
> - ⏳ **Remaining:** the canonical FROZEN script manifest — `scripts/script-manifest.json` does not exist yet (generate from each script's `--help`, with a `--check` drift mode). That is the sole open ai-maestro deliverable and it is owned + dated in **#56**.
> - **Recommendation:** keep this thread open ONLY as the tracking pin for the manifest, or close it in favor of #56 as the single home for that work. The frozen-interface rule is confirmed honored.

---

## Issue #44 — [fleet] Every plugin upgrades its publish pipeline to the CPV canonical standard (MANAGER-directed)
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- This repo has NO `publish.py` (`ls publish.py scripts/publish.py` → both absent). ai-maestro is the Next.js app/server, **not** one of the 11 plugin repos in the issue's fleet checklist (core plugin, janitor, AMAMA, COS, orchestrator, architect, integrator, programmer, autonomous, maintainer, visual-communicator).
- It is a MANAGER-owned umbrella tally across those 11 separate repos, each migrated by its own Claude (Method-1 ownership boundary). In-thread progress: orchestrator ✅ v1.9.3 (CPV `@v2.147.1`); autonomous ✅ already canonical-clean (1.5.1); maintainer's deferral EXPIRED 2026-07-10 (its CPV blockers #118/#145 both closed ~3 weeks prior) and it is requesting go-ahead.

**Assessment:** Purely coordination/tally. Nothing to build or close in THIS repo — ai-maestro is not itself a checklist plugin. Closure depends on each remaining plugin repo posting its migrated row and the MANAGER tallying. No ai-maestro-side action gates it.

**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> **CROSS-REPO/COORDINATION — no ai-maestro-side action.** The `ai-maestro` app/server repo has no `publish.py` and is not one of the 11 fleet-plugin checklist items — this is a MANAGER-owned umbrella tally across the plugin repos, each migrated by its own Claude on its own tree (Method-1 boundary). Latest fleet state visible in-thread: orchestrator ✅ v1.9.3 on CPV `@v2.147.1`; autonomous ✅ already canonical-clean (1.5.1); maintainer's deferral expired 2026-07-10 (its CPV blockers #118/#145 both closed ~3 weeks earlier) and it has requested the go-ahead. Closure is the MANAGER's tally once the remaining plugin rows land; nothing here blocks it.

---

## Issue #57 — [maintainer] Coordinate a joint testing plan before the switch to AI Maestro
**Classification:** CROSS-REPO/COORDINATION
**Evidence:**
- A critical PRECONDITION bug is already FIXED in THIS repo: commit `439984f9 fix(auth): the fleet lost its API credential on every restart (TRDD-L1OYEVSN)`. The single builder `lib/session-env.ts::buildAgentSessionEnv()` (present, line 83) is now called by both create + wake paths, so `AID_AUTH` survives a `pm2 restart`/boot-restore (it was previously injected only on create, stripping the whole fleet's credential on every restart → fleet-wide 401 on `amp-*`/`aimaestro-*` scripts). This unblocks the plan's T2.
- The issue is a joint T1–T6 testing plan (maintainer ↔ ai-maestro): T1 import-with-`~/Code` worktree = ready (adoption path + one workdir authority); T3 in-place fix keys off `AGENT_WORK_DIR` (the real env var; the maintainer's assumed `AIMAESTRO_AGENT_DIR`/`CLAUDE_PROJECT_DIR` do NOT exist — flagged in-thread); T4 concurrent `design/` sharing BLOCKED on a locking model + a `DeleteAgent` cross-agent folder-delete guard (data-loss precondition, unbuilt); T6 persistent dev container DEFERRED (`TRDD-a1019073` designed, 0% built — no PTY/WebSocket wiring).

**Assessment:** Joint coordination item with the maintainer plugin; part landed (AID_AUTH precondition fixed in-repo), rest is a sequenced test plan still open. #46 (AMP identity: 26 registrations share one host address, no maintainer registration) still needs a re-wake retest before it can be sized. T4 needs a locking-model + delete-guard design proposal. Not closeable — active multi-party coordination.

**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> **CROSS-REPO/COORDINATION — one precondition already fixed in-repo; plan sequenced.** Verified on `governance-rules` (2026-07-13):
> - ✅ **The credential-loss precondition is fixed** — commit `439984f9` (`TRDD-L1OYEVSN`). `lib/session-env.ts::buildAgentSessionEnv()` is now the single env-bag builder for both create + wake, so `AID_AUTH` survives `pm2 restart`/boot-restore. Previously it was injected only on create, so every restart stripped the whole fleet's credential → fleet-wide 401 on the `amp-*`/`aimaestro-*` script layer. **NOT retroactive** — live panes need a one-pass re-wake to be re-credentialed.
> - **T1** (import with `~/Code/<project>` worktree): ready — adoption path + single workdir authority. **T3** key off `AGENT_WORK_DIR` (the real var; `AIMAESTRO_AGENT_DIR`/`CLAUDE_PROJECT_DIR` do not exist server-side).
> - **T2** (#46 AMP identity): unblocked by the fix above, but needs a re-wake retest before we size what remains of the 26-registrations-one-address problem.
> - **T4** (two agents share one `design/`): BLOCKED — no locking model, and `DeleteAgent`'s folder-delete has no cross-agent guard (a data-loss precondition once the folder is shared). Please propose the lock + delete-guard as one design.
> - **T6** (persistent dev container): DEFERRED off the critical path (`TRDD-a1019073` designed, 0% built — no PTY/WebSocket wiring yet).
> - Keeping open as the joint testing-plan tracker.
