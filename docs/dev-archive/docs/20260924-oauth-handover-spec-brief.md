# Brief: oauth-rotation-and-chore-handover spec (for the spec-writing worker)

Target file: ~/ai-maestro/design/specs/oauth-rotation-and-chore-handover-spec.md
Status: normative. Maintainers: ai-maestro (server) AND ai-maestro-janitor (daemon). Any change needs both.
Evidence reports (cite by path, do not copy): reports/oauth-parity/20260924_080053+0200-decision-logic-parity.md,
reports/oauth-parity/20260924_080542+0200-handover-and-shared-state.md.

## Owner rulings (verbatim, relayed by the janitor's Claude on 2026-09-24)
- "you must check that the rotation will actually happen in time, just before the api/time-limit error appear. otherwise continuity is broken. you must ensure rotate is executed without broken continuity of the agents jobs across all claude code, in or outside of the ai-maestro harness."
- "the ai-maestro server is responsibility of the ai-maestro claude. you must help him to make the janitor work seamlessly in and outside of the harness, passing down the rotation task (and all janitor daemon tasks) to the ai-maestro server when it is online. but only collaborating together you can ensure that the janitor works in every case, within or without the ai-maestro harness."
- setup-token (1-year) keys do not work: never import or rotate onto them (janitor TRDD-PWIAEW40).
Pending owner decisions (record as OPEN, do not decide): M1 replacing the server's internal lock (overturns the 2026-07-17 ruling recorded in lib/oauth-rotator/tick-lock.ts:5-10); SWITCH==SAFE hysteresis (keep 97/99 unless the owner changes it, on both sides at once).

## Ownership
- While the server is online and ABLE (see M3) it owns the oauth-rotator tick AND every janitor GLOBAL_CHORE it claims (janitor scripts/lib/harness_backend.py:109). The janitor daemon runs a chore only while no valid server lease exists for it.

## Protocol clauses (agreed with the janitor's Claude)
- M1 One kernel lock: every tick, credential write, slot write and state.json mutation on either side takes the janitor's existing flock files (both eras: ~/.claude/janitor-control/oauth-rotator-tick.lock and <DATA>/global-state/oauth-rotator-tick.lock), non-blocking, skip if held. Server via /usr/bin/lockf -k -s -t 0 (flock(2)); janitor keeps fcntl.flock. Interop MEASURED 2026-09-24 both directions (python holder -> lockf rc 75; lockf holder -> python BlockingIOError). janitor rotate_to.py must take it too. OPEN: owner re-ruling.
- M2 One ownership lease PER CHORE, <DATA>/oauth-rotator/owner-lease.json (map chore -> {owner, pid, epoch, lease_until ~= now+150 s}). Read and renewed only under the M1 lock, only by a COMPLETED run, never by a liveness write. Non-owner stands down while unexpired; takes over the moment it lapses.
- M3 Server claims a chore only when able: flag present, a run completed within ~2 beats, rotator root resolves, latch open. The janitor-control chore stamp moves inside the gate, after completion. First claim only after the first completed run (closes the crash-loop blackout).
- M4 Whoever switches writes <DATA>/global-state/rotation-success.ts (epoch seconds, temp+rename, janitor format global_state.py:1054-1073), clears rotation-stuck.json, stamps the beacon, refreshes -livebak.
- M5 Pane wake after a switch: server wakes harness agents (rotation-success epoch + retry-wedge signature at pane tail, NOT attempt-counter advance). Janitor wakes non-harness sessions; its instance_is_server_owned requires a LIVE server lease.
- M6 ONE threshold table: <DATA>/oauth-rotator/rotation-policy.json read at the start of EVERY tick by both sides; missing/corrupt -> built-in defaults = the agreed set. Values: SWITCH_AT_5H 97, SWITCH_AT_7D 99, SAFE_5H 97, SAFE_7D 99, MIN_DWELL_S 60, LIVE_429_DEBOUNCE 2, ALT_429_DEBOUNCE 2, EXPIRY_GRACE_H 0.5, KEEPALIVE_AHEAD_H 6, SCOPED_SWITCH_AT 90, SCOPED_ACCOUNT_HEADROOM 90, ROTATE_HORIZON_MIN 15, LEARNED_CAP_MARGIN 5, EFFECTIVE_FLOOR_PCT 50. Any change is the owner's, one edit.
- M7 One state schema: janitor honours slots[e].refresh_dead_fp; server passes through alt_429_streak / bootstrap_* and uses alt_429_streak for its own alternate debounce; usage_samples / learned_caps shared (burn gate). Usage-cooldown store: OPEN (janitor picks the format after reading both); until then neither side changes its store.
- M8 Live->slot mirror: ONLY the current lease owner mirrors or writes slots. Writes only when fp differs AND expiresAt is newer. Also runs AT THE SWITCH: read live -> file into the OUTGOING slot -> write new live (absorbs ai-maestro TRDD-VXFI1BR5). Reconcile drift also refreshes -livebak and the beacon, after M4.
- M9 Keychain latches split by item CLASS: primary live reads have their OWN latch (a denial OR a timeout stops primary reads for the cooldown, falls back to the mirror, logged once, never mutes slots); the existing shared latch (<DATA>/global-state/keychain-denied.latch) stays for slot items, all writes and every other security call. Both in global-state, same format and cooldown on both sides. Both sides read the primary item (janitor measured rc=0, no dialog, 2026-09-24; the HEADLESS skip becomes stale policy).

## Decision-logic clauses (both sides identical)
- D1 is_active:false scoped entries still count as model-in-use evidence (janitor token_burn.py:[REDACTED]).
- D2 Scoped target veto = janitor token_burn.scoped_rotation_veto with bars SAFE_5H/SAFE_7D per base window; candidate DEMOTED, never dropped (janitor TRDD-QE390SJA).
- D3 Scoped rotate-away trigger = model_fallback_verdict(scoped_high=SCOPED_SWITCH_AT, account_headroom=SCOPED_ACCOUNT_HEADROOM); the /model fallback detector uses the same gate (rotate first, /model only when no scoped-clear alternate).
- D4 429 policy: reset headers (Retry-After, anthropic-ratelimit-*-reset) decide WHEN to re-probe only, never WHAT the 429 means; every usage-probe 429 counts toward LIVE_429_DEBOUNCE / ALT_429_DEBOUNCE. Revisit jointly only if a real quota-wall 429's headers are captured.
- D5 Burn gate (janitor burn_gate.py): projected_near within ROTATE_HORIZON_MIN, learned effective cap max(EFFECTIVE_FLOOR_PCT, cap-LEARNED_CAP_MARGIN), alternate walls-soon filter, burn-only stop.
- D6 setup-token live slot (no refresh token): a live 403 means stay put (janitor is_setup_token_slot); kept until no importer exists on either side.
- D7 Immediate tick (same lock, dwell, decision code) on: (a) a fresh statusline/usage snapshot for the live account at/over a switch or scoped threshold; (b) a live rate-limit wedge ("Retrying in ... attempt N/M", detected by shape; janitor scripts/lib/session_liveness.py:36-49 writes rate-limited.flag).
- D8 Every decision line goes to the shared <DATA>/oauth-rotator/rotator.log with the side tag.

## Known defects recorded (owner side in brackets)
- janitor #10 expiring live token read as network-down -> blind degraded rotate [janitor]; janitor #22 cmd_capture pins new fp onto old email when /roles fails [janitor]; both confirmed by the janitor's audit.
- Fallback-mode limit: while the server is down the daemon's slots decay unless it mirrors (M8 once it reads the primary).

## Format
Follow design/specs/baseline-github-rulesets-spec.md for frontmatter and clause-ID style; pick a new clause-family prefix (e.g. ORH-). Every clause: id, text, rationale (one line), implementer side(s), status (AGREED / OPEN). Add a "Cross-repo implementation map" table: clause -> ai-maestro file(s) / janitor file(s).
