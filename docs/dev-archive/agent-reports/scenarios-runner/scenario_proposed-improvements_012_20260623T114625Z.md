# SCEN-012 — 11th-HOUR Proposed Improvements

**Based on report:** `reports/scenarios-runner/SCEN-012_20260623T114625Z.report.md`
**Run:** 2026-06-23T11:24Z (RUN_ID 20260623T112412Z)
**Verdict:** PASS (33 PASS, 1 PARTIAL-by-design, 0 FAIL, 0 app bugs, 0 source edits)
**Governance:** v4.0.2
**Scope:** R17 core-plugin enforcement (CreateAgent install, Config "core" label, G08 gate,
no-startup-audit, wake-gate, R17-TRUST, corePluginMissing flag).

These proposals are NOT implemented (Phase 1 of the autonomous protocol). They await user
approval. Priorities: P0 (block/correctness), P1 (real gap), P2 (robustness/UX), P3 (polish/doc).

---

## P1-PROP-001 — Make R17 self-healing reachable from the "New Session" path (the UI gap)

**Problem.** The R17 wake-gate (`agents-core-service.ts:1895-1978`) — the ONLY enforcement
path that reinstalls a missing/disabled core plugin — fires exclusively inside `wakeAgent`, and
only when `runtime.sessionExists(sessionName)` is false (it returns early "already running"
otherwise, line 1857). But the dashboard's "New Session" button (`handleNewSession`,
`components/AgentProfile.tsx:809`) does NOT call `wakeAgent`: it injects a `claude` command into
the **existing tmux pane**. So a user who manually disables/removes the core plugin (or it gets
corrupted) and then clicks "New Session" launches a Claude instance with **no ai-maestro-plugin
hooks** — AI Maestro is blind, and R17 never self-heals. Observed live in S029: offline agent
with a stale tmux session showed only "New Session"/"Resume Session", no Wake/Hibernate, so the
wake-gate was unreachable end-to-end.

**Root cause.** Two independent session-launch surfaces with asymmetric R17 coverage:
- `wakeAgent` (creates a NEW tmux session) — has the R17 gate.
- `createSession` (sessions-service.ts:682-716) — has R17 defense-in-depth (unconditional).
- "New Session" terminal-injection — has NEITHER; it reuses the live pane.

**Concrete fix.** In `components/AgentProfile.tsx` `handleNewSession`, before injecting the
`claude` launch command into the pane, run the same client-aware R17 check the wake-gate uses,
and call `InstallElement` if the core plugin is missing/disabled. The cleanest factoring is to
extract the R17 presence-check + reinstall block from `wakeAgent` (1923-1977) into an exported
helper `ensureCorePluginInstalled(agentId, workingDirectory, clientType, authContext)` in
`services/agents-core-service.ts`, and call it from (a) the wake-gate, (b) createSession
defense-in-depth, and (c) a thin API route that `handleNewSession` hits before injecting the
command (`POST /api/agents/[id]/ensure-core` → returns 200 once the plugin is present).

- Files: `services/agents-core-service.ts` (extract helper ~1923-1977), `services/sessions-service.ts:682-716` (call the helper instead of inline), `components/AgentProfile.tsx:~809` (await the ensure-core route before terminal injection), new `app/api/agents/[id]/ensure-core/route.ts`.
- **Verification:** disable the core plugin in settings.local.json → click "New Session" → assert the relaunched Claude has the plugin re-enabled (settings.local.json `ai-maestro-plugin: true`) AND its hooks fire (a `[hook]` state update reaches `/api/sessions/activity`).

**Priority rationale: P1.** It is a genuine enforcement hole in the most common recovery path,
not just a test inconvenience. The whole point of R17 is "an agent without the core plugin cannot
exist in a functional state" — but the most-clicked relaunch button bypasses the guarantee.

---

## P1-PROP-002 — Render a "Wake" button (and reconcile) when registry says offline but tmux lingers

**Problem.** After a server restart, the agent showed `sessions:0, status:offline` in the
registry while a tmux session still existed for one cycle. The Profile panel then offered no
"Wake"/"Hibernate" — only "New Session" (which doesn't go through `wakeAgent`). This is the
catch-22 the scenario's own S029 note documents: "Hibernate UI button is conditional on isOnline
— when sessions[] is empty in registry, neither button appears."

**Root cause.** The lifecycle buttons key off the registry `isOnline`/`sessions[]` derived state,
which can diverge from actual tmux state after a restart. There's no "offline but
revivable-via-wakeAgent" affordance.

**Concrete fix.** Two parts:
1. In `AgentProfile.tsx`, when an agent is offline (`sessions.length === 0`), render a "Wake"
   button that calls `POST /api/agents/[id]/wake` (the path that DOES run the R17 gate),
   instead of only "New Session".
2. On server startup (`server.mjs`) and/or on the agents poll, reconcile registry session state
   against `tmux list-sessions`: if a tmux session exists for an agent the registry marks
   offline, either flip it to online or kill the orphan pane so the next wake creates a fresh,
   R17-gated session. (The existing "[AgentStartup] Filtered N stale agent dirs" pass is a
   natural home for this reconciliation.)

- Files: `components/AgentProfile.tsx`, `server.mjs` (startup reconcile), possibly `services/agents-core-service.ts` (a `reconcileSessionState` helper).
- **Verification:** restart the server with an offline agent that has a stale tmux pane → assert the UI shows a "Wake" button → click it → assert `wakeAgent` ran (the R17 gate log line appears if the plugin was missing).

**Priority rationale: P1.** Without a UI "Wake", the canonical R17 enforcement is simply not
testable or usable from the dashboard for offline agents — a real coverage and recoverability gap.

---

## P2-PROP-003 — Cemetery TTL + a batch-purge tool to end cross-run pollution

**Problem.** The cemetery accumulated 20 archives, ALL from prior scenario runs months ago
(2026-04-14: scen14-poet, scen14-manager, scen022-autobot, a stale scen012-r17-test, ...). Since
the default DeleteAgentDialog uses hard-delete (no cemetery entry), these orphans are never
created by current runs and never auto-purged. They (a) grow disk unbounded, (b) make cleanup
verification ambiguous (S032's "scen012 in cemetery" was a TRUE match against a 2-month-old
archive, not this run), and (c) leak state across unrelated scenarios.

**Root cause.** No retention policy on `~/.aimaestro/cemetery/*.zip`; soft-delete archives are
created but only ever removed by a manual UI Purge.

**Concrete fix.**
1. Add a cemetery TTL (e.g. 30 days, configurable) — a startup/periodic sweep that purges
   archives older than the TTL. The ai-maestro-janitor heartbeat is a natural host, or a
   small `lib/cemetery-registry.ts` sweep on server startup.
2. Add `DELETE /api/agents/cemetery?olderThan=<days>` (strict route) and a "Purge all older
   than N days" button in the Cemetery settings tab.
3. (Scenario hygiene) The shared scenario-restore could optionally purge cemetery archives
   matching the scenario's own `scen<NNN>-` prefix on cleanup.

- Files: `lib/cemetery-*.ts` (or wherever cemetery archive listing lives), `app/api/agents/cemetery/route.ts`, `components/settings/CemeteryTab.tsx` (or equivalent), optionally `tests/scenarios/scripts/scenario-restore.sh`.
- **Verification:** create an archive with an `archivedAt` older than the TTL → run the sweep → assert it's gone; assert a fresh archive survives.

**Priority rationale: P2.** Operational/disk hygiene + test-determinism; not a correctness defect,
but it directly degraded cleanup-verification clarity this run and will keep doing so.

---

## P2-PROP-004 — Document (and optionally activate) R17-TRUST for the default launch mode

**Problem.** `handleTrustAutoAccept` (agents-core-service.ts:1756) waits for and accepts Claude's
directory-trust prompt — but agents launch with `claude --dangerously-skip-permissions`, which
suppresses that prompt. So the handler is a no-op in the default path; no `[R17-TRUST]` log line
is ever emitted (S025). The R17.22-R17.23 feature only does work for clients launched WITHOUT the
skip flag.

**Root cause.** The launch flag pre-empts the prompt the auto-accept handler is designed for.

**Concrete fix (pick one):**
- (a) Documentation: in `docs/GOVERNANCE-RULES.md` R17.22-R17.23 and the SCEN-012 spec, state
  explicitly that auto-accept is only exercised for non-`--dangerously-skip-permissions`
  launches, and that with the skip flag the trust prompt is bypassed entirely (so a missing
  `[R17-TRUST]` line is EXPECTED, not a failure). Update S025 to assert "agent reached usable
  state without manual intervention" as the primary check.
- (b) If a future client/launch mode drops the skip flag, keep the handler; consider emitting a
  one-time `[R17-TRUST] skip-permissions in effect — trust prompt suppressed, auto-accept idle`
  debug line so the dormancy is observable in logs.

- Files: `docs/GOVERNANCE-RULES.md`, `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md` (S025), optionally `services/agents-core-service.ts:2095-2099` (debug log).
- **Verification:** grep logs after agent creation → confirm the documented behavior (no auto-accept line under skip mode); doc reads correctly.

**Priority rationale: P2.** A latent maintenance trap (someone will "fix" the missing log line as
a bug). Cheap to clarify; prevents wasted future debugging.

---

## P2-PROP-005 — Reconcile tmux vs registry session state on startup

**Problem.** A `pm2 restart` killed the server PTY (Claude exited, code 1) while the underlying
tmux session survived for a cycle, and the registry flipped to `sessions:0, status:offline`. The
result is a divergent state: tmux-pane-exists but registry-offline. The next `wakeAgent` would
short-circuit on `runtime.sessionExists` (line 1857) and never reach the R17 gate, even though no
Claude is running in that pane.

**Root cause.** No startup reconciliation between live tmux sessions and the registry's
`sessions[]`/`status` after the server is bounced.

**Concrete fix.** On startup (`server.mjs`, alongside "[AgentStartup] Filtered N stale agent
dirs"), for each registry agent: query `tmux has-session`; if a session exists but the pane is at
a shell prompt (Claude not running), either (i) mark the registry online + let the pane be reused,
or (ii) kill the orphan pane so the next wake creates a fresh, R17-gated session. Prefer (ii) for
the R17 guarantee — a fresh session re-runs the gate.

- Files: `server.mjs` (startup), `services/agents-core-service.ts` (a `reconcileTmux` helper),
  reuse `runtime.sessionExists` / `tmux capture-pane` to detect "shell vs Claude".
- **Verification:** restart with a known divergent agent → assert the registry/tmux agree after
  reconciliation, and a subsequent wake reaches the R17 gate.

**Priority rationale: P2.** Closely tied to P1-PROP-002; it removes the underlying state-divergence
that makes the wake-gate unreachable. Robustness, not correctness.

---

## P3-PROP-006 — Refresh SCEN-012 spec to v4.0.2 / current UI (authoring drift)

**Problem.** The SCEN-012 .scen.md carries several pre-R9.13 / pre-architecture-change details:
- S007: says click the "+" — actual launcher is the "Create Agent" TEXT button (revealed by the
  "+" toggle).
- S014: says "Continue (no role plugin for AUTONOMOUS)" — wizard now REQUIRES a role-plugin;
  select `ai-maestro-autonomous-agent`.
- S018: expects "Skills 12" — actual "Skills 25" (core + role-plugin). "Plugins 1" is still right.
- Stale source line refs: S023/S027 `server.mjs:1529-1534` (actual ~1575-1680 for the registered
  log + R17.17 guard); S029 `agents-core-service.ts:1700-1740` (actual wake-gate 1895-1978,
  `if(!hasPlugin)`@1935); handleTrustAutoAccept at 1756.
- Frontmatter `required_tools:` still lists `mcp__chrome-devtools__*` (deprecated per Rule 8);
  should be `browser_stack: dev-browser`.

**Concrete fix.** Update the .scen.md: fix S007/S014/S018 wording, refresh the source line refs in
S023/S027/S029, and replace the `required_tools:` chrome-devtools list with `browser_stack: dev-browser`.
Add a frontmatter note that the AUTONOMOUS agent now carries the `ai-maestro-autonomous-agent`
role-plugin (data_produced).

- Files: `tests/scenarios/SCEN-012_r17-core-plugin-enforcement.scen.md`.
- **Verification:** re-run SCEN-012 against the refreshed spec → fewer "adapted" steps; line refs
  resolve to the cited code.

**Priority rationale: P3.** Documentation/test-spec accuracy. The run already self-corrected; the
fix prevents future "adapted" noise and stale-line confusion.

---

## P3-PROP-007 — Selective / merge STATE-WIPE restore to avoid reverting live real-agent metadata

**Problem.** `scenario-restore.sh` unconditionally `cp -p`s the backup registry.json over the live
one, reverting `lastActive`/`launchCount`/`sessions` on the user's REAL agents (jack-bot,
alexandre, genny-bot, ecos-chief-of-staff-one) that changed only because of the test's pm2
restarts. The reverted fields are non-load-bearing (re-derived on next poll), but it is a backward
mutation of live user state, in mild tension with Rule 2 (0-IMPACT) and Rule 3's own guidance
("do NOT restore registry.json — the UI deletions already cleaned those").

**Concrete fix (pick one):**
- (a) Make registry.json restore a MERGE rather than overwrite: restore ONLY the entries the
  scenario created/deleted (by `scen<NNN>-` prefix), leaving real agents' live metadata intact.
- (b) Skip registry.json in the restore manifest entirely when the UI delete already removed the
  test agent (the canonical Rule 3 stance), restoring only governance/teams/groups.
- (c) Keep the overwrite but, before restoring, diff and warn if any non-test agent would be
  modified, and let the runner opt out.

- Files: `tests/scenarios/scripts/scenario-restore.sh` (merge logic), possibly `scenario-setup.sh`
  (record which agents are test-owned), and the rewipe-list semantics in SCENARIOS_TESTS_RULES.md.
- **Verification:** run a scenario that restarts the server → assert real agents' `lastActive`/
  `sessions` are NOT reverted by the restore, while the test agent is fully gone.

**Priority rationale: P3.** Correctness-of-cleanup polish. Negligible functional harm today (fields
re-sync), but it's a quiet Rule-2 violation that should be tightened.

---

## P3-PROP-008 — Add a dedicated scenario for the R17 wake-gate live reinstall (hibernate→wake)

**Problem.** SCEN-012 verifies the wake-gate exists (read-only) but cannot exercise it live from
the UI (S029 PARTIAL). The most important R17 behavior — "remove the plugin, wake the agent, it
reinstalls" (the scenario's own description) — is never actually run.

**Concrete fix.** Author SCEN-0NN "R17 wake-gate live reinstall": create an AUTONOMOUS agent,
**Hibernate it via the UI** (which kills tmux), remove the core plugin from settings.local.json,
then **Wake it via the UI** (`POST /api/agents/[id]/wake`) — assert the R17 gate fires
(`[Wake] R17: ai-maestro-plugin installed` log line) and settings.local.json regains the core
plugin. This depends on P1-PROP-002 (a UI "Wake" button for offline agents) to be fully UI-driven;
until then it can drive wake via a UI path that reaches `wakeAgent` (e.g. the agent-online toggle
when one exists).

- Files: new `tests/scenarios/SCEN-0NN_r17-wake-gate-live-reinstall.scen.md`, `tests/scenarios/NEXT_SCEN_NUMBER`, setup/cleanup wrappers.
- **Verification:** the new scenario passes end-to-end, exercising agents-core-service.ts:1935-1972.

**Priority rationale: P3.** Test-coverage improvement that closes the one gap SCEN-012 cannot cover;
best done after P1-PROP-002 lands so the path is genuinely UI-reachable.

---

## Summary table

| ID | Pri | Area | One-line |
|----|-----|------|----------|
| P1-PROP-001 | P1 | R17 enforcement | "New Session" bypasses R17 — extract `ensureCorePluginInstalled` and call it before terminal injection |
| P1-PROP-002 | P1 | lifecycle UI | render a "Wake" button + reconcile when registry offline but tmux lingers |
| P2-PROP-003 | P2 | cemetery | TTL + batch-purge to end cross-run archive pollution |
| P2-PROP-004 | P2 | R17-TRUST | document/observe that auto-accept is dormant under --dangerously-skip-permissions |
| P2-PROP-005 | P2 | startup | reconcile tmux vs registry session state on restart |
| P3-PROP-006 | P3 | scenario spec | refresh SCEN-012 wording + line refs + browser_stack to v4.0.2 |
| P3-PROP-007 | P3 | state-wipe | selective/merge registry restore to avoid reverting real-agent metadata |
| P3-PROP-008 | P3 | test coverage | new scenario for the live wake-gate reinstall (hibernate→wake) |
