---
trdd-id: CHN16JXZ
status: tasked
title: Fleet recovery — server-internal liveness detection + ensure-resume actuation across the fleet
column: human_review
pre-block-column: null
created: 2026-07-16T20:06:24+0200
updated: 2026-10-09T21:20:48+0200
current-owner: ai-maestro
task-type: feature
scope: project
min-approval-requirement: none
mandate: true
mandated-by: self
approved: true
approval-judge: ai-maestro
approval-datetime: 2026-07-16T20:06:24+0200
relevant-rules: [16, 23, 42]
labels: [family-a, continuity, fleet-recovery, liveness, ensure-resume, npt]
external-refs: [Emasoft/ai-maestro-janitor#100, Emasoft/ai-maestro#60, Emasoft/ai-maestro#51]
parent-trdd: KCRMSNL7
derived: true
derived-kind: npt
npt: []
eht: []
blocked-by: []
implementation-commits: [c930a1cc, a7c04017, 70688c00, 3b68005c, 17206049, 0a90648b, a717fc3b, 813e0347, 33ea9743, 02de8959]
release-via: none
created-by: ai-maestro
assignee: ai-maestro-hub-session
---

# Fleet recovery — server-internal liveness detection + ensure-resume actuation across the fleet

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative) — 2026-07-22

**▶ 2026-07-22 — `blocked` → `dev`. Phase A (DETECTION) landed; unblocked, correctly.**

Verified against the janitor's own v0.60.1 daemon + ai-maestro#79: this is the ONE Family-A
chore that *structurally* transfers to the server (a frozen session's own cron is what has
stopped, so only an external watcher can recover it), and it is the janitor's #1 open ask —
*"the only real coverage gap, silent, from the first second the server runs."* The
capabilities-vs-binary handshake break (janitor ignores our `capabilities:[]` and yields on mere
liveness, TRDD-LU0C5KAR) makes this urgent. Coordination posted:
ai-maestro#79#issuecomment-5045588088 (per-chore YES/NO — janitor keeps its stopgap until each
server half lands).

**Unblocked:** [[DXJZM3BW]]'s `ensure-resume`/`status` verbs are DONE (in testing), so that
dep is satisfied. [[1GGQ4HWY]] is NOT a hard blocker for the core: a token-blocked agent is
*classified* `token_blocked` with `recoveryRecommended:false` and simply flagged — never
actuated — until the OAuth cascade is R16-live. So the token-cascade hand-off is a deferred,
gated SUB-feature, not a block on fleet recovery. `blocked-by: []`.

**Phase plan (safest-first, like 1GGQ4HWY):**
- **A ✅ DONE (`c930a1cc`, `a7c04017`)** — DETECTION, read-only, zero actuation:
  - `lib/janitor-control.ts` — read-only reader of the janitor fleet-control plane
    (`~/.claude/janitor-control/`, shared `$JANITOR_CONTROL_DIR`); `fleetActuationBlocked()`
    gate (kill-switch/pause/maintenance). NEVER writes. 9 tests.
  - `lib/fleet-liveness.ts` — pure `classifyLiveness` (active/idle_waiting/permission_waiting/
    stalled/token_blocked/offline) + `scanFleetLiveness` (injectable deps). Conservative:
    `stalled` = idle-at-prompt with no activity ≥30 min (never ordinary idle); STOP-gate empties
    `recoveryTargets`. 15 tests. + `readHookNotification` companion on `lib/session-safe-state.ts`.
- **B (1/2) ✅ DONE (`3b68005c`)** — the PURE recovery-ladder decision logic:
  `lib/fleet-recovery.ts` — `RECOVERY_LADDER` (janitor-parity 7 rungs) + `recoveryRungFor(diagnosis,
  attempt, hardEnabled)` (entry-rung by diagnosis, 1-rung/attempt escalation clamped to last, HARD
  rungs gated → null when disabled). 8 tests. No actuation yet.
- **B (2/2) ✅ DONE (`17206049`)** — the gated ACTUATION DECISION layer: `lib/fleet-recovery-actuator.ts`.
  Stateless 7-gate fail-safe dispatch for ONE stalled agent — `not_a_target → fire_flag_off →
  actuation_blocked → hard_gated|hard_not_wired → hid_present → cooldown → FIRE`. `inject` (the #60
  side-effect), `hidPresent`, `actuationBlocked`, clock ALL INJECTED (real wiring = D-full); per-agent
  attempt/cooldown PASSED IN (stateless). Hard rungs REFUSED (Phase C owns process-kill). Only
  `stalled`→`frozen`; reload rungs are a genuine plain→forced escalation. **default-OFF fire flag** is
  the master gate (checked before any I/O). 12 tests; tsc clean.
- **C ✅ DONE (`33ea9743` + `02de8959`, 2026-08-19)** — HARD rungs `relaunch → force_restart → resurrect` behind default-OFF `AIM_FLEET_HARD_RECOVERY` +
  per-instance cooldown + crash-loop-page-once (mirrors janitor `FLEET_HARD_RESTART_ENABLED`).
- **D-lite ✅ DONE (`70688c00`)** — READ-ONLY WATCHDOG wiring: `lib/fleet-liveness-watchdog.ts`
  (`defaultFleetScanDeps` wires registry + `getAgentSessionStatus` + `readHookNotification`;
  `runFleetLivenessTick` scans + LOGS stalled/token-blocked, never throws; `startFleetLivenessWatchdog`
  setInterval/unref/env-interval/0-disables). Started at boot in `server.mjs` after server-liveness.
  Detection RUNS now (the guardian's eyes) — no actuation. 6 tests.
- **D-full ✅ DONE (`0a90648b` keys, `a717fc3b` wiring)** — the watchdog now FIRES the gentle actuator on
  `recoveryTargets`, behind the default-OFF `AIM_FLEET_RECOVERY_FIRE`. `lib/fleet-recovery-runner.ts`:
  threads per-agent state across ticks (prune-on-recover, advance-on-fire), wires the REAL deps —
  `inject`=`enqueueCommand` on the server-owned queue (the authenticated #60 path: persists, drains at
  the next safe idle prompt, never a raw keystroke; 409-dedup is a 2nd flood-guard), `hidPresent`=user-
  presence (defer while the user types), `hardEnabled`=false. 9 runner + 4 watchdog tests. Full suite
  3224/0, tsc + next lint clean. Still `listAgents()`==server registry today; add the `server_owned`
  filter when cross-host/#N sessions enter scope so we never touch the janitor's.
- **Deferred:** token-blocked healing hand-off to [[1GGQ4HWY]]'s cascade, live only after R16.

**Recovery-ladder parity spec** (mirror the janitor's `RECOVERY_LADDER`, from the audit report
`reports/janitor-daemon-audit/20260722_140531+0200-family-a-coverage.md` §2.4):
`esc_nudge → rearm → reload → update → relaunch → force_restart → resurrect`; entry map
`cron_dead→rearm / version_mismatch→reload / dead→relaunch / frozen→full-ladder`; HARD rungs
gated + cooldown + crash-loop-page-once + HID-presence defer; never touch `server_owned`(theirs
is us now)/`unarmed`.

**GENTLE RECOVERY (A + B + D) IS COMPLETE and dark-shipped** (default-OFF `AIM_FLEET_RECOVERY_FIRE`):
detection runs live at boot; the gentle ladder (`esc_nudge → rearm → reload → update`) actuates via the
authenticated queue when armed. Phase C is the only remaining rung set and is OPTIONAL for the core
coverage gap — gentle recovery handles a frozen agent; hard is only for a truly-dead process.

**⚠ PHASE C SAFETY PREREQUISITE (found 2026-07-22 — do NOT skip; it changes the design):** the hard rungs
KILL + relaunch a process. The classifier TODAY only produces `stalled`→`frozen`, and a `frozen` agent is
ALIVE (idle at its own prompt). **Firing a hard rung on a frozen agent DESTROYS a live session's in-flight
work** — strictly worse than leaving it frozen. So:
  1. Hard rungs are correct ONLY for a genuinely **`dead`** process (registry expects a session but tmux
     says it is gone) — NOT for `frozen`. The current `frozen`→(gentle ×4)→`hard_gated`→"human needed"
     terminal is the CORRECT, safe behaviour and must stay: never escalate a live frozen agent to a kill.
  2. Phase C therefore needs a **`dead` liveness class FIRST**. ⚠ VERIFIED 2026-07-22: `hasSession` is
     NOT the discriminator — `getAgentSessionStatus` sets it UNCONDITIONALLY `true` for any NAMED agent
     (`services/agents-core-service.ts:1426`), so `hasSession && !exists` fires for EVERY hibernated agent
     (they are named + have no tmux session). The reliable crashed-vs-hibernated signal is the
     PERSISTED-SESSION record (`lib/session-persistence.ts`): `persistSession` on wake, `unpersistSession`
     on hibernate. So **`dead` = `loadPersistedSessions().some(s => s.agentId === id)` AND `!exists`**
     (registry still expects it running, tmux says it's gone); a hibernated agent is UNpersisted, so it
     never trips this. Add an `isPersisted(agentId)` dep to the scanner and a new `dead` class to
     `classifyLiveness` gated on it.
     ⚠ SECOND NUANCE (found same session): `sessions.json` is OVERCOMPLETE right after a server restart
     (persisted agents are absent until boot-restore re-creates them). So `dead` MUST be DEBOUNCED — flag
     only after N consecutive scans / a grace period past boot — else a restart mass-flags every persisted
     agent as dead and resurrects them all at once.
  3. Only a `dead` target maps to the hard entry rung (`recoveryRungFor('dead',0,…)==='relaunch'`);
     `relaunch` (`claude --continue`, transcript-preserving) is safe on a dead session (no live work to
     lose). `force_restart`/`resurrect` (external kill) escalate only if `relaunch` fails.

**PHASE C STEP (a) ✅ DONE (`813e0347`)** — the `dead` class, DETECTION-ONLY: `classifyLiveness` splits
`!exists` into `dead` (PERSISTED ⇒ crashed) vs `offline` (not persisted ⇒ hibernated) via the VERIFIED
`isPersisted` signal (absent dep ⇒ offline, so existing callers unchanged); the watchdog LOGS dead agents;
`recoveryRecommended:false` so NOTHING is actuated. `FleetScanDeps.isPersisted` is wired from
`loadPersistedSessions()` once per tick. 6 tests. ⚠ `dead` is classified IMMEDIATELY — the
boot-overcomplete DEBOUNCE belongs to step (c)'s ACTUATION, not detection (a report is harmless; a
resurrection at boot is not).

**PHASE C STEP (b) ✅ DECISION LAYER DONE (`33ea9743`, 2026-08-19)** — `lib/fleet-hard-recovery.ts`:
stateless gated actuator mirroring the gentle one; effects INJECTED (`relaunch`, best-effort
`killRemnant`); the SHARED `checkEntryGates`/`checkInjectionGates` reused (never copied,
X8801GT4); `fireEnabled` = the HARD flag (constant `HARD_RECOVERY_FLAG='AIM_FLEET_HARD_RECOVERY'`
exported for step (c)'s wiring). Gate order: dead-only → flag/STOP → boot_grace (10 min default)
→ debounce (`consecutiveDeadScans >= 3`, runner-counted) → crash_loop (attempt ≥ 3, DOMINATES
hid/cooldown so the terminal is never masked) → HID/cooldown (30 min hard default) → FIRE.
Ladder via `recoveryRungFor('dead',…)`: relaunch = wake only; force_restart/resurrect = teardown
then wake (in the server's context resurrect IS force_restart — the server already is the
external supervisor the janitor's resurrect spawns). 15 tests, tsc clean. THREE NEUTERS, each
exactly 1 red, cleanly attributed: n1 delete the dead-only guard → the safety-invariant sweep;
n2 swap teardown/wake order → the ordering test (order-claim neuter — end state identical);
n3 demote crash_loop below the injection gates → the dominance test.

**NEXT ACTION:** Phase C step (c) — the REAL wiring: (1) `defaultHardDeps()` — `relaunch` =
`wakeAgent(agentId, {sessionIndex, startProgram:true, authContext:{isSystemOwner:true},
continueConversation:true})` (the exact boot-restore relaunch shape, services/boot-restore-service.ts:181);
`killRemnant` = best-effort tmux-session teardown; flag read from `process.env[HARD_RECOVERY_FLAG]`;
`msSinceBoot` from a module-load stamp in the WIRING (not the pure module). (2) Runner: count
consecutive dead scans per agent (reset on any non-dead scan), flip `dead` into the hard path
when the flag is on, page-ONCE on `crash_loop` (dedupe like escalationNeeded). (3) Keep
`recoveryRecommended:false` semantics for the GENTLE path untouched — `actuateRecovery` still
refuses hard rungs (regression box). The two Phase-C acceptance boxes stay OPEN until this
wiring lands (each fuses the actuator half, now done, with the wiring half). **Phase C stays
OPTIONAL** — gentle recovery (A/B/D) already closes the core gap.

## Problem / Goal

An agent can go idle mid-task (rate-limit turn-death, a stalled tool, a dropped notification) and
never resume on its own. The server must DETECT that and actuate a resume — for the WHOLE fleet,
because cross-agent liveness is inherently the server's responsibility (an agent cannot and must
not drive another, R42). This is the actuation half of `ensure-resume`.

## Scope (server-internal — reuses existing actuation, adds no cross-agent script)

- **Liveness detection:** a server-internal scan over the registered fleet using the existing
  5-state safe-state model (`lib/session-safe-state.ts`) + hook activity stream to classify each
  agent (active / idle-waiting / stalled / token-blocked).
- **Actuation:** for a stalled agent at a safe idle prompt, resume it by reusing
  `aimaestro-session.sh slash|queue` (the server owns the queue; a hibernated agent is enqueued,
  not blocked on). NO new cross-agent verb — [[DXJZM3BW]]'s `ensure-resume <self>` is the ONLY
  new surface, and it is self-scoped; the fleet-wide actuation is server-internal.
- **Token-blocked agents** are handed to [[1GGQ4HWY]]'s cascade first (resume is pointless until
  the credential heals), then resumed.

## Open issues this NPT must honor

- **ai-maestro#60** — authenticated daemon→agent command injection for freeze-recovery (signed):
  the actuation path must be the authenticated injection, not an unauth keystroke.
- **ai-maestro#51** — active idle-agent wake mechanism: this NPT is where that wake lands.

## Reuse (do not reinvent)

- Actuation substrate = the existing stop/restart safe-state poll + `session.sh queue/slash`.
- Liveness = the existing hook activity stream + `lib/session-safe-state.ts`; do NOT add a
  second polling channel (WebSocket-only per the project's no-polling rule where it applies).

## Verification

- A deliberately-stalled test agent at a safe idle prompt is detected and resumed via the
  authenticated path (#60); a token-blocked agent is healed by [[1GGQ4HWY]] first, then resumed.
- No cross-agent script surface added (only [[DXJZM3BW]]'s self-scoped `ensure-resume`).
- `tsc` clean; liveness/actuation unit tests green.

## Acceptance

- [x] Phase C step (b): `lib/fleet-hard-recovery.ts` exists, gated behind its default-off
      `AIM_FLEET_HARD_RECOVERY` flag (exported constant), reusing the stop/restart substrate —
      relaunch = `wakeAgent(continueConversation:true, isSystemOwner)` (the boot-restore shape),
      escalation rungs add best-effort remnant teardown (33ea9743 decision layer, 02de8959 wiring).
- [x] Phase C step (b): per-instance cooldown + crash-loop (paged ONCE per dead episode by the
      runner) + HID defer + `fleetActuationBlocked()` all wired — via the gentle actuator's OWN
      shared gates, reused not copied (X8801GT4).
- [x] Phase C step (c) — SHIPPED IN A BETTER SHAPE than this box's letter: `dead` stays
      `recoveryRecommended:false` in the CLASSIFIER (the gentle path never sees it) and the hard
      runner drives the dead set SEPARATELY, gated on the SX593MDG wall-clock dead-since tracker
      (`deadPart.hardRecoverable`) + the boot-restore in-flight stamp — the two REAL single-owner
      signals, instead of the scan-count debounce this box guessed at authoring time. Intent
      (dead agents hard-recovered behind the flag, boot-overcomplete debounced) fully met.
- [x] `actuateRecovery` still refuses hard rungs on the gentle path — whole fleet-recovery
      family 63/63 including its hard_gated/hard_not_wired pins; gentle runner untouched.
- [ ] A deliberately-dead test agent (persisted, tmux gone) is relaunched via the authenticated
      path with no loss of a live frozen agent's work. **USER-GATED**: needs
      `AIM_FLEET_HARD_RECOVERY=1` armed on the live server — all codeable work is done; this is
      the arming decision surfaced in the session summaries.
- [x] `tsc` clean; hard-recovery tests green (19 + 3 watchdog-leg); full suite triaged 2026-08-19:
      zero failures attributable to this card (the 18 reds were pre-existing bashisms/env/flakes,
      fixed or attributed under 25a16355 / d55f0c84 / b967bffc).

## Neuter runs (Phase C, 2026-08-19 — fix committed FIRST each time)

- n1 delete the dead-only guard → EXACTLY the safety-invariant sweep red (14 green).
- n2 swap teardown/wake order → EXACTLY the ordering test red (order-claim neuter; end state
  identical either way, so only the order assertion could see it).
- n3 demote crash_loop below the injection gates → EXACTLY the dominance test red.
- n4 drop the page-once flag write → EXACTLY the page-once runner test red.
- n5 watchdog hands ALL dead ids as confirmed (debounce bypass at the call site) → EXACTLY
  the armed watchdog-leg test red (gotConfirmed pin).

## Approval log

- 2026-07-16T20:06:24+0200 — Tier-0 self-mandate (derived NPT of [[KCRMSNL7]], server-internal
  in-scope dev; reuses existing actuation). Authored directly as `planned`.
2026-10-09T18:59:58+0200 — LIVE CHECK OF THE LAST OPEN BOX (dead-agent relaunch), result: ACTUATION PROVEN, RELAUNCH REFUSED — box stays OPEN. Fixture scen-dead-relaunch-check (id b3897fd9) created 17:28:50 via the authenticated API, session launched 17:29:33, tmux session killed (persisted record kept = the dead shape). Server log (logs/pm2-error.log, the watchdog writes via console.warn): 17:32:31 '[FleetLiveness] 1 dead (within boot window — debouncing, NOT a recovery target)'; 17:37:48 '1 dead (crashed past boot window)'; 17:38:57 'HARD recovery FIRED scen-dead-relaunch-check: relaunch (wake issue: Refused to launch ... the tmux pane cannot read the login keychain (keychain_probe_timeout). Recreate the tmux server from a keychain-unlocked shell — restarting the agent will not help.)'. No relaunch followed through 18:57 (FleetContinuity logged 'can't find pane' every 5 min). Clause 2 (no loss of a live agent's work): 0 'HARD recovery FIRED frank' lines; frank's tmux session survived. So the detection, debounce, boot-window gate and hard-rung firing are live-verified; the RELAUNCH itself is blocked by an environment precondition — the running tmux server (created 2026-10-05 21:45, holding 'default' and 'frank') cannot read the login keychain, and the wake path correctly refuses rather than launching an agent that would come up 'Not logged in'. Curing it means recreating the tmux server from a keychain-unlocked shell, which kills the live 'frank' and 'default' sessions — a USER action. The box can be re-run once that is done. Cleanup: fixture hard-deleted via the DeleteAgent pipeline (DELETE ?hard=true&deleteFolder=true, 200); verified absent from registry, sessions.json, ~/agents, tmux, cemetery and transcripts. The first live-check worker died mid-run on a provider credit error (balance below request) after creating the dead shape; this session finished the check from the server log.
2026-10-09T19:01:59+0200 — CORRECTION to the line above (review fork: must-fix). Its keychain diagnosis was stated as fact on ONE event and is now CONTRADICTED; the 'recreate the tmux server' cure is WITHDRAWN — do NOT act on it, it would kill frank and default for nothing. Evidence: (1) a probe run inside the EXISTING tmux server (tmux run-shell 'security find-generic-password -s "Claude Code-credentials"', attributes only, no secret read) exits 0 — that server can see the item now. (2) the refusal reason was keychain_probe_timeout, NOT keychain_unreadable: lib/agent-runtime.ts:629-670 sends the probe into the fresh pane and polls 8 s (KEYCHAIN_PREFLIGHT_TIMEOUT_MS=8000) for a READY or BLIND marker; timeout means NEITHER appeared, which a slow pane start explains as well as keychain blindness. Yet services/agents-core-service.ts:2548-2561 and services/sessions-service.ts:1226 word both reasons as 'cannot read the login keychain ... recreate the tmux server' — a refusal message that names a destructive cure for a cause its own reason code did not establish (candidate defect, unfixed here). (3) the post-17:38:57 SILENCE is explained by the same code: on refusal, wake runs unpersistSession, so the agent left the persisted set and stopped matching the dead class — by design (no doomed resurrect), not a stalled watchdog; inferred from the code, the sessions.json state after 17:38:57 was not captured. Downgrades: clause 2 was NOT exercised in its stated shape — no FROZEN agent existed; frank was healthy and only shown untouched (0 hard-recovery lines naming it, session survived; no before/after transcript compare). 'The wake path correctly refuses' is inferred from the message, not tested. Residue re-checked: AMP dir for b3897fd9 absent (0), no plugin records naming the fixture, cemetery (archives named by agent) holds none. Open findings, not fixed: the aim_delete_agent UI helper failed with 'no sudo modal visible' on a strict route; FleetContinuity kept capture-pane'ing the dead agent every 5 min for 80 min (no dead-class filter). Next step for this box: re-run the live check; if it refuses again, capture whether the pane printed anything within 8 s.
2026-10-09T19:03:05+0200 — CORRECTION to the line above (second review fork, must-fix, wording): 'CONTRADICTED' is RETRACTED, replaced by NOT CONFIRMED. The in-server probe I ran read ATTRIBUTES only; the wake probe (lib/agent-keychain-probe.ts:40) reads the SECRET (find-generic-password ... -w), which the ACL and partition list guard (the janitor#82 class) — so an attribute exit-0 does not discriminate. New evidence: the server's own TmuxServerKeychainWatchdog (lib/tmux-server-keychain-watchdog.ts, session aim-kc-watchdog) logged keychain_probe_timeout at 12:22, 16:02, 17:37, 17:42 and 18:42 today — the condition RECURS; it is not a one-off. Every one is a TIMEOUT, never a BLIND marker. Three candidate causes, none verified, equal standing: (a) the pane shell starts too slowly and swallows the probe keystrokes; (b) the secret read stalls on an unanswered ACL prompt in a headless pane; (c) the probe script is missing or fails before printing a marker. The cure stays WITHDRAWN, on the sufficient ground that an unconfirmed cause does not justify killing live sessions. Consequence to know: on refusal, wake runs unpersistSession, so hard recovery never retries after a probe timeout — a transient timeout strands the agent until a human wakes it. Residue claim narrowed: 'no plugin records' means only that installed_plugins.json names nothing and the workdir (holding the local-scope records) is gone; AID tokens were not checked. 2026-10-09 ~19:02 — at the USER's direction, frank was HIBERNATED (POST /api/agents/<id>/hibernate, 200; reversible via wake) to stop it consuming tokens; it was not woken by this session (its tmux session predated it, 2026-10-05). The two side findings (aim_delete_agent sudo-modal failure; FleetContinuity not filtering dead agents) remain UNTRACKED — disclosed to the user, no TRDD minted.
2026-10-09T19:04:30+0200 — CORRECTION to the line above (third review fork, must-fix wording + owed checks). (1) 'at the USER's direction' is too strong: the user asked whether the session had woken the agents and whether it needed them, and judged that they consume tokens uselessly; the session did not need frank and hibernated it WITHOUT a confirm. (2) 'five times' was a floor read off a capped tail: the true count is 32 TmuxServerKeychainWatchdog keychain_probe_timeout lines today, 0 lines of any other reason. (3) Owed checks run. Turn not cut: frank's transcript ends on a complete assistant turn at 18:51:51, about 11 min before the hibernate. Cause of frank's token use: NOT the server's fleet recovery (its last actions on frank were 03:45-04:00, 'stalled ... gentle ladder exhausted; hard_gated', none after). It was the JANITOR HEARTBEAT CRON inside frank's own Claude session: 65 [janitor-heartbeat] user turns in its transcript today at a 15-min cadence, each a full billed turn re-reading frank's context. Consequence beyond this card: the janitor's arm state is machine-global, so every ai-maestro agent session re-arms its own heartbeat at SessionStart and burns a turn per fire while otherwise idle; waking frank will restart it. A cross-project finding (janitor x ai-maestro agents), recorded here as UNTRACKED.
2026-10-09T21:20:48+0200 — FINAL MECHANICAL FIX (fourth review fork: chain STOPS here; anything further needs new evidence). (1) The 65 count is now VERIFIED as heartbeat-only: classifying frank's 2026-10-09 user-type entries by content prefix gives 65 of 65 starting with [janitor-heartbeat], 0 other. (2) 'Not the server's fleet recovery' is scoped to AFTER 04:00; the gentle ladder ran before 03:45 and its earlier nudges were not counted. (3) 'Each a full billed turn re-reading frank's context' is INFERRED from how prompt caching works, not measured; no usage entries were read. (4) 'Every ai-maestro agent session re-arms its heartbeat at SessionStart' is downgraded to OBSERVED ON FRANK ONLY: frank's session received heartbeat fires; the mechanism and whether it applies fleet-wide were not established. Handed to the USER as open questions: keep frank hibernated or wake it; should agent sessions run the janitor heartbeat at all (a janitor x ai-maestro design question); re-run this box once the keychain-timeout cause is identified; file cards for the two side findings, or leave them untracked.
