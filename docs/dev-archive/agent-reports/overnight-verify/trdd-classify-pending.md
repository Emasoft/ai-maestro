# TRDD classification — pending (NOT-STARTED + no-status) verification

**Repo:** ~/ai-maestro · **Branch:** governance-rules · **Mode:** read-only audit
**Scope:** every `design/tasks/` TRDD marked NOT-STARTED (YAML `status: not-started`) or carrying no v2 frontmatter status. 18 TRDDs classified; each verified by reading the cited code, not a bare grep.

**Totals:** 18 findings — 9 gap, 3 partial, 6 compliant (DONE-but-unmarked). Severity: 2 HIGH, 4 MEDIUM, 5 LOW, 7 INFO. Owner: 15 ai-maestro, 3 both. **Hot (gap|partial AND HIGH+): 2** — TRDD-9e1e4b29, TRDD-a1019073.

Two TRDDs are already marked (skipped): `1657a5f4` (completed), `d77a7d6e` (superseded), and `903b7a20` (column: dev) is the active campaign, not pending.

---

## Priority-ordered list (security + governance first)

### HOT / genuinely open

**1. TRDD-9e1e4b29 — session-cookie token validation · GAP · HIGH · ai-maestro**
Auth-bypass is STILL OPEN even though the fix was written. `services/sessions-browser-service.ts:184` `hasValidSession()` (real validator, calls `lib/session-auth.ts:152` `validateSession`) exists and is even imported into `search/route.ts:5` — but **0 routes call it**. All 9 Next routes + 8 headless routes (`headless-router.ts:3203-3432`) still gate on presence-only `hasSessionCookie` (`:151-164`). A reachable client (localhost/Tailscale) sending `Cookie: aim_session=anything` reads every agent's full transcript + context/token economics. `status:not-started` is technically right (wiring undone) but misleading (helper built; import is dead code). **Needs:** wire `hasValidSession` at all 17 gates, delete the orphan import, add a non-mocked login→200/forged→401 test; land with #5df6f7da; MANAGER/USER approval (security).

**2. TRDD-a1019073 — controlled-execution-environment · GAP · HIGH · ai-maestro**
Genuinely not-started security architecture (separate UID per agent, dedicated immutable toolchain, no shared `/tmp`, supply-chain controls). Confirmed absent: `grep sandbox-exec/seteuid/dedicated-uid` over lib/services/server.mjs = empty. HIGH = eventual impact (the user called this the most important feature), but it is **explicitly DEFERRED future-work** — the functional boot-restore bridge (`services/boot-restore-service.ts`) already shipped; this is NOT an overnight fix. **Needs:** promote through design column (ARCHITECT); empirical findings F1–F7 already scope it; likely Tier-3 (USER) approval.

### Governance / correctness

**3. TRDD-c7a81642 — role-plugin-or-hibernate (P0) · PARTIAL · MEDIUM · ai-maestro**
Marked `Not started` but mostly DONE. SHIPPED: `roleMissing` flag + PG04 auto-hibernate (`element-management-service.ts:1166-1187`, emits `hibernate_role_missing` ledger op); wake-route 409 `role_plugin_required` (`wake/route.ts:40-51`); R9.13 409 rejection (`agents-core-service.ts:1947`). MISSING: the **boot-time startup scan** — `server.mjs` has no role-plugin sweep (only the MANAGER block at :1552), and `role_plugin_missing_at_boot` exists nowhere. A role-less agent (converter/marketplace failure) stays wake-able across a restart → R9.13 hole. **Needs:** startup sweep that hibernates role-less agents at boot + ledger op; then re-mark v2 with residual scope only.

**4. TRDD-b02f376b — manager user-scope writes · GAP · MEDIUM · both**
Core deliverable not-started. The directory-guard.cjs hook (in **ai-maestro-plugin** repo) sandboxes every agent to its workdir, breaking MANAGER user-scope (`~/.claude/...`) installs. Needs an env-spoof-proof server capability to verify the caller's title via AID. The AID→title primitive partly exists here (`lib/agent-auth.ts:157,179`; `lib/sudo-guard.ts:393-444` `aid_title_forbidden`), but the hook-facing verification + the hook change are not wired. **Owner=both:** ai-maestro adds a CLI-script-layer title-verify call (per Plugin Abstraction Principle — not a raw `/api`); plugin-fleet edits the hook (coordinate via GitHub, never edit that repo from here).

**5. TRDD-3339cc45 — context-parser-resilience · GAP · MEDIUM · ai-maestro**
The silent-drop regression class is RE-ARMED. `local-context-breakdown.ts:1016-1027` null-guard hard-requires `skills`/`freeSpace` (+4 others) non-null; only `autocompactBuffer` was made resilient by the prior P0 fix. If a future Claude Code drops the "Skills" or "Free space" line, every recorded `/context` snapshot silently drops again — exactly as TRDD-1657a5f4 just fixed for "Autocompact buffer". **Needs:** default per-bucket fields to 0, keep snapshot when total + ≥1 bucket parse, add a "Skills-line-removed → still produces snapshot" regression test, guard the recorded-vs-heuristic Δ against 0-defaulted buckets.

### Larger deferred features

**6. TRDD-1ee4a3c1 — portable self-contained agents · GAP · MEDIUM · ai-maestro**
Largely not-started. Per-agent `<workdir>/.aimaestro/` mirror, `sessions.json` reconcile-from-registry, orphan/revivable-list persistence, export-including-workdir — all ABSENT (dedicated greps empty). Only boot-restore + one `existsSync` path check (`boot-restore-service.ts:96`) shipped. `sessions.json` is overcomplete (86 stale vs 8 active) — the reconcile gap is real. Phase-by-phase design work, not overnight.

### Low / hygiene

**7. TRDD-e1a79be0 — pss installedAtIso always null · GAP · LOW · both**
`pss-lifeline.ts:278-287` reads `installed_at`/`observed_at`, which the PSS as-of schema does not emit (the code comment at :283 admits it) → `installedAtIso` always null; the "installed when" lifeline silently shows nothing. Partly blocked on upstream PSS#10. **Needs:** derive a real timestamp from an emitted field, or drop the field; add a test (valid ISO OR absent, never silently null). Coordinate PSS#10 via GitHub.

**8. TRDD-5df6f7da — dedupe confineToProjectsStore · PARTIAL · LOW · ai-maestro**
Helper extracted to `sessions-browser-service.ts:205` and `search/route.ts` migrated, but `range/route.ts:33` + `context-breakdown/route.ts:36` STILL hold verbatim local copies. The service comment "all import THIS one definition" overstates it — 3 copies remain. **Needs:** import the shared helper in the two remaining routes, delete the locals; land with #9e1e4b29 (same files).

**9. TRDD-4c31cabd — pin-wrapper keyboard a11y · GAP · LOW · ai-maestro**
`ChatTranscript.tsx:~911-919` pin wrapper `<div onClick aria-label>` has no `role="button"`, no `tabIndex`, no `onKeyDown` — mouse-only. **Needs:** add `role/tabIndex/onKeyDown` (Enter/Space, preventDefault Space) + focus-visible ring; keep it a div (no nested `<button>`).

**10. TRDD-1d4ea74e — pkg-manager migration · GAP · LOW · ai-maestro**
Still Yarn Classic (`yarn.lock`, no `pnpm-lock.yaml`/`.yarnrc.yml`, no `packageManager` field). Pure supply-chain hygiene, no security/governance impact, not a governance-PR blocker.

### Process / downstream

**11. TRDD-8e8be91a — upstream AMP sync · GAP · INFO · ai-maestro**
Release-process git task (no app-code feature to verify). Replays 9 upstream commits / resolves 8-file drift before the upstream PR. Deferred by design. **Stale-plan risk:** baseline is 2026-04-24 (876 ahead / 79 behind); the branch has moved to R1–R40 governance since — re-baseline the commit list before executing.

**12. TRDD-80557822 — comm-graph downstream sync · PARTIAL · LOW · both**
In-repo v2 graph DONE (`communication-graph.ts:8,17,31,70,81` — HUMAN node, `reply-only` edges, `inReplyToMessageId`). Remaining = republish the 8 role-plugin repos + personas (owner=plugin-fleet). Markdown "In progress" is accurate. Nothing to change in ai-maestro.

---

## DONE-but-unmarked (FLAG — fix status, no code work)

All six are fully implemented (verified at file:line) but slip through status greps because they use markdown-bold `**Status:**` instead of v2 frontmatter `column:`/`status:`. **None are a real gap.** Migrate each to v2 frontmatter `column: complete`.

| TRDD | Marked | Verified state (evidence) |
|---|---|---|
| **eac02238** ledger-per-op | `**Status:** Not started` (**STALE/WRONG**) | `types/ledger.ts:18` LedgerOp taxonomy; `tryEmitLedgerOp` wired into ~15 Change* call-sites; its dependents (c7a81642, 7123d51a) already emit these ops |
| **e5aae555** haephestos-ephemeral | `**Status:** Not started` (**STALE/WRONG**) | no `--continue` in launch cmd (`creation-helper-service.ts:611-618`); cleanup wipes workdir+cache; left-panel hides Haephestos when claude absent (`AgentList.tsx:231-246`) |
| **d46b42e9** jsonl-session-browser | `**Status:** Not started — specs only` (**STALE/WRONG**) | full Rust reader `rust-tools/aim-jsonl-reader/`; `lib/jsonl-reader.ts`; `app/api/sessions-browser/*`; `ChatTranscript.tsx`. Successor TRDD-1657a5f4 (completed) built ON it. Residual bugs already have own TRDDs (#3,#7,#8,#9 above) |
| **70a521d9** remove-rag-memory | `**Status:** DONE Phases 0-8` | cozo/@huggingface/onnxruntime deps GONE from package.json; remaining hits are comments/unrelated PSS cozo |
| **7123d51a** self-change-tracker | `**Status:** Implemented 2026-04-20` | `lib/system-tracker.ts` (marketplaces + client-version tracker, ledger-wired); per-agent scanner shipped task #250 |
| **ef0c6c0a** r21-aio-audit | `**Status:** Done` | body "Migration progress" 10/10 items resolved w/ commit SHAs; line 136 "All TRDD migration items complete". One future follow-up (`ChangePluginsBulk` AIO) noted — separate task |

---

## Cross-cutting notes

- **The sessions-browser subsystem is the richest cluster of residual work.** The browser itself is DONE (d46b42e9), but its pre-merge review (TRDD-1657a5f4) spun off 5 small follow-ups, of which the security one (**9e1e4b29**) is the only HIGH and is genuinely unwired. #5df6f7da + #9e1e4b29 touch the same route files → do them in one pass.
- **Comment drift is a recurring trap here.** Two TRDDs (9e1e4b29, 5df6f7da) have code comments claiming the fix landed ("Supersedes…", "SINGLE SOURCE OF TRUTH…") while the routes were not migrated. Grepping for the TRDD id in comments would falsely report DONE — every claim in this report was verified by reading the route gates, not the helper comments.
- **Status-marking debt:** 6 of 18 are DONE-but-unmarked because they predate v2 frontmatter. A one-time migration sweep (markdown `**Status:**` → YAML `column:`) would make `grep "^column:"` trustworthy and stop these from re-appearing in every "pending" audit. eac02238 is the worst offender (says "Not started" while fully shipped and depended-upon).
- **owner=both items (3)** all need a GitHub-coordinated change in another repo (ai-maestro-plugin for b02f376b; the 8 role-plugin repos for 80557822; perfect-skill-suggester for e1a79be0) — none may be fixed by editing those repos from here.
