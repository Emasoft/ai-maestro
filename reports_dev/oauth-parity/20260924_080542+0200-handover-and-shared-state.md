# OAuth rotation: janitor daemon ↔ ai-maestro server — handover and shared state audit

Read-only audit, 2026-09-24. Scope: whether rotation of the live Claude Code credential moves from the
janitor daemon to the server tick, and back, without breaking any Claude Code session.

Tags: **VERIFIED** means I read the code or the file on this host this session. **INFERRED** means reasoned
from verified code and not observed.
Sources: janitor code is the installed cache `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-janitor/3.5.7/scripts/`
(written `J/` below). I compared it with the maintainer's repo `~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor`
at HEAD 8a30a57b. All 10 files I rely on are byte-identical (`cmp`): daemon.py, harness_backend.py,
rotator.py, global_state.py, supervisor.py, safe_storage.py, usage_probe.py, fleet_scan.py,
janitor_integrity.py and detectors/oauth-beacon-refresh.py. **VERIFIED.**
Server code is `~/ai-maestro/` (written `S/`), branch chore/remove-marketplace-refresh-duty.

---

## SUMMARY — gaps that break seamless handover today, ranked by risk

| # | Risk | Gap | Status |
|---|---|---|---|
| 1 | CRITICAL | **The two sides share no lock, and the server never steps aside.** The janitor serialises on an `fcntl.flock` (lock files `~/.claude/janitor-control/oauth-rotator-tick.lock` and `…/global-state/oauth-rotator-tick.lock`). The server uses a separate O_EXCL lockfile, `…/global-state/oauth-rotator-server-tick.lock`, and neither side sees the other's lock. The server ticks whenever its flag file exists. It never checks whether the janitor is ticking (S/lib/oauth-rotator/server-tick.ts:199-223). The janitor decides whether to yield only from a file that must be under 90 s old. The server writes that file from the same Node event loop that runs its synchronous `security` keychain calls. So any liveness-write gap longer than 90 s makes **both** sides tick. Both then read, modify and write `state.json`. Both can refresh the same single-use refresh grant. Both can switch the live credential, with the last writer winning. This has already happened on this host: TRDD-8148P30S measured 10 takeover episodes on 09-06..09-08 while the server pid was alive. | VERIFIED (code, and the card's measurement) |
| 2 | CRITICAL (continuity) | **A server rotation never wakes a wedged pane.** Every post-switch wake is janitor code keyed on `global-state/rotation-success.ts`. The server's `switchLiveTo` never writes that file (S/lib/oauth-rotator/rotate.ts:31-70). It also stamps `live-identity.json` with the NEW identity (rotate.ts:62-69). That stamp blocks the janitor's fallback (`refresh_beacon_if_stale` records a rotation only when a re-stamp is needed AND old ≠ new; J/oauth_rotator/rotator.py:900-938). So after a server rotation no ESC reaches a retry-wedged pane and no `/janitor-resume` is typed, for any session. | VERIFIED code; "never" INFERRED from the code chain |
| 3 | HIGH | **Harness agents are hands-off to the janitor even when the server is dead.** `instance_is_server_owned` returns True for any root under `~/agents/` whenever the ai-maestro command-line tool (CLI) exists, whatever the server's liveness (J/lib/harness_backend.py:626-629). The janitor's rotation-ESC pass and resume-wake skip `server_owned` panes (J/daemon.py:2032, 2165). The server's own un-wedge fires only when the "attempt N" counter advances, which a weekly wall never does (S/lib/continuity-events-claude.ts:42-58). While the server is down (as now) no rotation un-wedges any harness agent. | VERIFIED |
| 4 | HIGH | **"Claimed" does not mean "able to rotate".** The server claims `oauth-rotator-tick` on the flag file alone (S/lib/server-liveness.ts:115). It still claims when: the tick throws on an unresolvable root (S/lib/oauth-rotator/slots.ts:240-243); `pgrep -x claude` says no; the keychain latch is set; or the tick hangs holding its lock. The chore stamp the janitor watches is written **before** any gate (server-tick.ts:219), so it keeps looking fresh. A crash loop that gets past the liveness write (S/server.mjs:2036) and dies within 90 s keeps the claim fresh forever, while the first tick (at 60 s) never fires. That means no rotation by anyone. Today's crash dies earlier (see Host state), so this is structural, not current. | VERIFIED code; outcome INFERRED |
| 5 | HIGH | **The rotation thresholds differ between the sides.** The server says its constants "are the janitor's shipped defaults, so server and any #N fallback decide identically" (S/lib/oauth-rotator/tick.ts:32-33). They are not. Server: SWITCH_AT_7D 97, SAFE_5H 90, SAFE_7D 90, scoped trip 97 and safe 95 (tick.ts:90-107). Janitor: 99, 97, 99, scoped 90 and 90 (J/oauth_rotator/rotator.py:379-381, 393-394). Right after a handover the new owner can reverse the old owner's choice. | VERIFIED values; thrash INFERRED |
| 6 | MEDIUM-HIGH | **The live credential goes stale on the janitor side.** The janitor daemon is always headless (J/daemon.py:812), so it never reads the primary item. Every tick it logs "skipping capture" and "the mirror holds a DIFFERENT credential" (rotator.log today). It works only from the session beacon, which must be under 24 h old, and from the live account's slot copy. Nobody refreshes the `-livebak` mirror after a `/login` or after Claude Code refreshes its own token. The only live→slot mirror is server-only, in RE9AVNJF commit 5aa945c1, which is not running because the server is down. So under janitor ownership (now) the slots decay again. | VERIFIED |
| 7 | MEDIUM | **state.json fields and the usage caches differ.** The server writes `refresh_dead_fp`; the janitor ignores it (0 references). The janitor writes `alt_429_streak`, `bootstrap_attempts` and `last_bootstrap_at`; the server ignores them (0 references). The usage-endpoint 429 cooldown and cache live in two unrelated stores: server `global-state/oauth-usage-cooldown.json`, janitor `usage-probe/*.json`. So each side starts cold at a handover. | VERIFIED |
| 8 | MEDIUM | **The server's chore stamp also drives the janitor's own cadence.** The server stamps `janitor-control/oauth-rotator-tick.last-run.ts` every 60 s even with its flag absent (server-tick.ts:219). The janitor schedules its own tick from the newest of the same stamps (J/daemon.py:2615-2641, J/lib/global_state.py:313-335). The natural hand-back lever is removing the server flag while the server stays up. In that state the server's no-op stamps fight the janitor's tick every minute. | VERIFIED code; timing INFERRED |
| 9 | MEDIUM | **The keychain-denied latch file is shared.** Both sides latch on `global-state/keychain-denied.latch` (S/lib/oauth-rotator/safe-storage.ts:49,135; J/oauth_rotator/safe_storage.py:116,179-181). A server-side keychain hang therefore mutes the janitor's keychain reads after a hand-back. The server does not run headless; `JANITOR_ROTATOR_HEADLESS` is absent from the pm2 environment. | VERIFIED |
| 10 | MEDIUM | **Windows with no tick at all.** Janitor to server: up to about 120 s. Server death to janitor: about 90-210 s. | INFERRED (arithmetic over VERIFIED constants) |
| 11 | LOW-MEDIUM | **Stale markers and false alarms.** Only the janitor's `_switch_blob` clears `rotation-stuck.json`. A 4-day-old "all-accounts-maxed" marker is on disk now. Only the janitor writes `tick-completed.ts`. On hand-back the janitor supervisor can run before the first janitor tick finishes and raise a false "tick-stalled" alert. | VERIFIED file; alarm INFERRED |
| 12 | LOW | **Paths that bypass both locks.** The janitor's `rotate_to.py` switches with no lock at all (it calls `cmd_switch` and `_switch_blob` directly, :176, :198) and does not check whether the server owns the chore. Account-capture paths use disjoint locks: janitor `file_slot` takes the flock, server `fileSlot` takes the O_EXCL lock. | VERIFIED |
| 13 | LOW | **Claude process detection differs.** Server: `pgrep -x claude`, which matches the process name. Janitor: argv[0] basename, or a versioned install path. They agree on this host (6 processes named `claude`). A launch by full versioned path could make the server think no Claude runs. | VERIFIED on this host; divergence INFERRED |

Meta-findings:
- The memory page `S/.claude/project/memory/server-oauth-token-continuity-design.md:60-62` says "the server takes the SAME lock". Line 55 names a slot mirror `Claude Code-rotator-slot-mirror`. Both are wrong: the server uses a distinct lock (S/lib/oauth-rotator/tick-lock.ts:12-17), and the service is `Claude Code-rotator-slot-backup` (S/lib/oauth-rotator/slots.ts:48). **VERIFIED.**
- tick-lock.ts:5-10 records a USER decision (2026-07-17): the server uses an internal lock because "Node.js has no fcntl.flock" and a shared lock "needs a native addon". That premise does not hold on macOS. `/usr/bin/lockf` exists here, and its man page says it uses "BSD-style locking … as described in flock(2)". That is the same primitive as the janitor's `fcntl.flock` (J/lib/global_state.py:1355). **VERIFIED** on the host. That the two interoperate is **INFERRED** from the man page; untested. The decision is the USER's, so this is flagged for a re-ruling, not decided here.

---

## Host state at audit time (2026-09-24 ~07:55-08:05)

- **Server:** crash-looping. pm2 shows `ai-maestro` in "waiting restart" with restart_time 6014 and exit_code 1. pm2-error.log shows `[SECURITY] FATAL: a dev-mode login token is present … on a production build` about every 15.5 s from 07:38 to 07:55. **VERIFIED.** It dies **before** the liveness write: `~/.aimaestro/server-liveness.json` has ts 1789116871 (2026-09-11 10:54), 1,112,460 s old. **VERIFIED.** Its capability list still names `marketplace-refresh`, so it came from an older build. The last `[oauth-rotator]` lines in pm2-out.log are from 2026-09-11. **VERIFIED.**
- **The janitor owns the tick.** `janitor-control/oauth-rotator-tick.last-run.ts` is dated 07:56, `oauth-rotator/tick-completed.ts` and `state.json` 07:54, and rotator.log has a decision every ~60 s. **VERIFIED.** daemon.log and daemon.log.1 hold no yield or resume transitions, so the janitor has not yielded in the retained window. **VERIFIED.**
- **Both opt-ins are present:** `~/.aimaestro/oauth-rotator-tick.enabled` (2026-07-29) and the janitor's `oauth-rotator/opt-in.flag` (2026-07-15). The server's repair leg is off: its flag was renamed `oauth-reauth-repair.enabled.DISABLED-20260807-…`. **VERIFIED.**
- **`global-state/rotation-success.ts` = 1790227018 (07:16:58).** It matches rotator.log line 477, "beacon: live account changed emanuele.sabetta → ipazia.emasoft", so a session-context identity change wrote it. **VERIFIED.**
- **Janitor tick duration** from daemon.log(.1), `task 'oauth-rotator-tick' done in Ns`, n=2048: p50 2 s, p90 3 s, p99 16 s, max 200 s. The task time includes the post-tick ESC pass; the rotator subprocess itself is capped at 120 s (J/daemon.py:813-816). **VERIFIED.**

---

## 1. OWNERSHIP

### 1.1 How the janitor decides (J/daemon.py main loop)
1. The janitor reads the liveness file once per loop (`harness_backend.server_liveness_probe()`, J/daemon.py:3446). The path is `$HOME/.aimaestro/server-liveness.json` (J/lib/harness_backend.py:325-333). The result is "alive" only if the file parses AND `now - ts <= 90` (:304, :364-403). **VERIFIED**
2. If the server claims **every** chore in `GLOBAL_CHORES`, the daemon exits ("server-owns-host", :3447-3449) and uninstalls its OS keepalive (:3543-3556). That cannot happen today: the server does not claim `session-liveness`, `rules-cleanup`, `gh-notify-inbox`, `integrity-repin` or `oauth-recovery`. **VERIFIED** (S/lib/janitor-chore-stamp.ts:85-101; J/lib/harness_backend.py:100-137)
3. Per chore: yield iff `runs_chores_from(probe)` (server alive, or an env override) AND the name appears in `claimed_chores_from(probe)` (:3473-3475, :2836-2850). `claimed_chores_from` honours an exact chore-name token in `capabilities` (J/lib/harness_backend.py:187-216). An absent or stale file means the janitor keeps the chore. **VERIFIED**
4. A yielded task is skipped at dispatch (J/daemon.py:2958-2959) and left out of the sleep computation (:2982-3000). An in-flight rotator subprocess is **not** killed on yield; it runs to completion. **VERIFIED**
5. The loop sleeps until the next due task, capped at `_LOOP_CEILING_SEC = 60` (:300). Other 60 s chores the server does not claim (`fleet-stop`, `gh-notify-inbox`) keep the loop waking at least every ~60 s. **VERIFIED**
6. The janitor's tick body is `task_oauth_rotator_tick` (:781-833). It no-ops unless `oauth-rotator/opt-in.flag` exists (J/oauth_rotator/supervisor.py:89-97). It sets `JANITOR_ROTATOR_HEADLESS=1` (:812) and runs `rotator.py tick --only-if-claude-running` as a subprocess with a 120 s timeout. The subprocess takes the flock itself (J/oauth_rotator/rotator.py:3141-3144); a loser **skips**. **VERIFIED**

### 1.2 What the server writes and how it decides
- The server never reads any janitor signal before ticking. `runOneTick` gates only on its flag file, on `pgrep -x claude`, and on its own lock (S/lib/oauth-rotator/server-tick.ts:199-223). **VERIFIED**
- The server publishes its claim in `server-liveness.json` every 30 s. The first write happens immediately at start (S/lib/server-liveness.ts:239-258), via an atomic temporary-file-and-rename (:209-214). `capabilities` includes `oauth-rotator-tick` and `oauth-rotator-supervisor` iff the flag file exists (:115). `absorbed_chores` lists them unconditionally (:207, via `activeAbsorbedChores()`). The janitor reads **only** `capabilities` (J/lib/harness_backend.py:197). **VERIFIED**
- Every beat stamps `~/.claude/janitor-control/oauth-rotator-tick.last-run.ts` (epoch seconds) **before** the gates (server-tick.ts:219; S/lib/janitor-chore-stamp.ts:177-189). **VERIFIED**
- Start order in S/server.mjs: tick timer :2004-2010, supervisor :2019-2025, liveness :2034-2040. `setInterval(60 s)` means the first tick fires 60 s after the timer starts (server-tick.ts:320-327). The liveness claim appears within seconds of the timer starting. **VERIFIED**

### 1.3 (a) Server boots (janitor → server)
- T0: the timer starts. T0+ε: the liveness file carries the claim.
- The janitor yields on its next loop, at most 60 s later. The server's first tick runs at T0+60 s, if `pgrep -x claude` succeeds and the lock is free.
- **No-tick gap:** from the janitor's last tick start to T0+60 s. At worst the janitor ran ~60 s before T0 and yields before its next due tick, so **up to ~120 s**; typically 60-90 s. **INFERRED** (arithmetic over VERIFIED constants)
- **Both-tick overlap:** possible only if the janitor's subprocess, started before it saw the claim, is still running at T0+60 s. That needs a rotator subprocess longer than ~60 s. The measured p99 is 16 s and the cap is 120 s. Rare but possible, and no lock stops it. **INFERRED**

### 1.4 (b) Server dies or crash-loops (server → janitor)
- **Clean death after at least one beat:** the file goes stale 60-90 s after the last write (30 s beat, 90 s window). The janitor resumes on its next loop, ≤60 s later. The tick is due at once, because its schedule reads the server's stamp, which is now more than 60 s old. The gap from the server's last tick (up to 60 s before death) to the janitor's first is **~90-210 s**. **INFERRED**
- **Today's crash loop** dies before server.mjs:2036 (the security FATAL), so it never writes liveness. The janitor keeps ownership with **no gap**. **VERIFIED** (file 13 days stale, FATAL in pm2-error.log)
- **The dangerous variant:** a crash loop that dies after writing liveness and before 60 s. Liveness is re-freshed on every boot, the claim never goes stale, the janitor yields forever, and the server's tick never fires. **INFERRED**; nothing in either codebase guards it.
- **Frozen but alive:** `runSecurity` blocks the event loop synchronously in `spawnSync` for up to its timeout per call (S/lib/oauth-rotator/safe-storage.ts:289-345). The code records a measured 24,837 ms freeze (:318-319). A freeze over 90 s makes the file stale. The janitor then takes over **while the server's `runTick` is still mid-flight**, and the server resumes when the loop unfreezes. That gives a both-tick window. **VERIFIED** mechanism; the specific attribution of the 8148P30S gaps to this is **INFERRED**. That card itself lists main-thread stall as a candidate.
- **Server tick hung inside an `await`:** the event loop is free, so liveness stays fresh and the janitor keeps yielding. The server's lock blocks new ticks (`withTickLock` returns null). Nobody rotates until the lock is reclaimed after 5 min by mtime, **even though the holder pid is alive** (S/lib/server-lockfile.ts:61). A second server tick in the same process can then overlap the first. **VERIFIED** code; outcome INFERRED.

### 1.5 (c) Both think they own it — what each writes (the HXZ8B0IS/OUAQARPL window)
The server always thinks it owns the chore while its flag exists. The janitor thinks it owns it whenever its probe says not alive or not claimed. Triggers:
- a liveness gap over 90 s (measured: 91.4 s and 98.7 s in 8148P30S)
- a "read-error" or "malformed" probe
- a wall-clock jump
- the janitor env overrides `JANITOR_AIMAESTRO_SERVER_CHORES` / `…_SERVER_STATE`
- a HOME mismatch between the two processes

**VERIFIED** (J/lib/harness_backend.py:173-184, 364-403).

| Writer during overlap | Janitor tick (subprocess, holds the flock) | Server tick (holds the O_EXCL lock) |
|---|---|---|
| state.json (plain read-modify-write, no compare-and-swap) | keepalive meta, `live_*` from beacon, `live_429_streak`, `alt_429_streak`, switch fields (J/oauth_rotator/rotator.py:1074-1101, 1647-1663, 2377-2445) | keepalive meta incl. `refresh_dead_fp`; reconcile `live_*` / `last_reconcile_at`; switch fields (S/lib/oauth-rotator/slots.ts:197-245; tick.ts:766-815, 869-1003; rotate.ts:55-61) |
| Slot keychain items (`-rotator-slot`, `-slot-backup`) | keepalive refresh of alternates | keepalive refresh of alternates, plus the live→slot mirror on drift (tick.ts:796-807) |
| Live credential `Claude Code-credentials` plus `-livebak` | on switch (rotator.py:958-1007) | on switch (S/lib/oauth-rotator/live.ts:184-212) |
| `live-identity.json` | on switch (rotator.py:1664-1678); the headless beacon write is a no-op | on switch (rotate.ts:62-69) |
| `global-state/rotation-success.ts` | on switch (rotator.py:1657) | **never** |
| `rotation-stuck.json`, `tick-completed.ts`, rotator.log decisions | yes | no. The server logs decisions to pm2-out; only alerts go to rotator.log (S/lib/oauth-rotator/alert-delivery.ts:221-228) |
| `oauth-rotator-tick-status.json`, `active-alerts.json`, `oauth-usage-cooldown.json` | no | yes (tick-status.ts:117; alert-delivery.ts:41; usage-cooldown.ts:85) |
| `global-state/keychain-denied.latch` | yes (shared path) | yes (shared path) |

Consequences, **INFERRED** from the verified write sets:
- **Lost updates:** whichever side loaded before the other saved overwrites the other's changes. The temporary-file-and-rename plus sidecars prevent torn files, not lost updates.
- **Double refresh of one alternate:** the refresh grant is single-use and rotating (tick.ts:933-940), so the loser gets `invalid_grant`. The server then brands `refresh_dead_fp` on the old fingerprint and raises `refresh_failures`. Repeated collisions can reach the "reauth-needed" alarm while the slot actually holds a fresh token written by the winner.
- **Double switch within the 60 s dwell:** `MIN_DWELL_S` reads the shared `last_switch_at`, but only helps if one save lands before the other load. With different thresholds (gap 5) the two sides can pick different targets. The last `writeLiveBlob` wins, and state.json or the beacon may name the other target: the F1 wrong-identity incident class.
- **`live_429_streak`:** incremented by both sides, which halves the 2-tick debounce.

---

## 2. SHARED STATE (paths as resolved on this host)

Where the roots resolve on this host (**VERIFIED**):
- `DATA` = `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins`.
- **Rotator root** = `DATA/oauth-rotator`. Both sides resolve it: S/lib/oauth-rotator/slots.ts:92-146 and J/oauth_rotator/rotator.py:133-165. The canonical `state.json` exists.
- **Global-state** = `DATA/global-state`. The migration marker `migrated-from-legacy.ts` exists (dated Jul 8), so the server's ladder (S/lib/oauth-rotator/global-state.ts:83-97) and the janitor's (J/lib/global_state.py:116-136) agree even though `~/.claude/janitor-global-state` still exists.
- **Control dir** = `~/.claude/janitor-control` (S/lib/janitor-control.ts:65-69; J/lib/global_state.py:159-175).

| Item | Janitor | Server | Notes |
|---|---|---|---|
| `~/.aimaestro/server-liveness.json` | R | W every 30 s | the only ownership signal |
| `~/.aimaestro/oauth-rotator-tick.enabled` | — | R | server opt-in |
| `DATA/oauth-rotator/opt-in.flag` | R (tick gate) | R (supervisor gate, S/lib/oauth-rotator/supervisor.ts:282) | janitor opt-in; the server **tick** ignores it |
| `~/.claude/janitor-control/oauth-rotator-tick.last-run.ts` | R/W (cadence) | W every beat, ungated | see gap 8 |
| `~/.claude/janitor-control/oauth-rotator-supervisor.last-run.ts` | R/W | W (S/lib/oauth-rotator/server-supervisor.ts:88) | |
| `~/.claude/janitor-control/oauth-rotator-tick.lock` and `DATA/global-state/oauth-rotator-tick.lock` | flock(2), both eras (J/lib/global_state.py:1382-1413, 1605-1640) | — | invisible to the server |
| `DATA/global-state/oauth-rotator-server-tick.lock` | — | O_EXCL + pid + 5 min mtime reclaim (S/lib/oauth-rotator/tick-lock.ts:31-35; S/lib/server-lockfile.ts:52-65, 102) | invisible to the janitor |
| `DATA/global-state/keychain-denied.latch` | R/W | R/W | shared circuit breaker (gap 9) |
| `DATA/global-state/rotation-success.ts` | W (switch or beacon change), R (ESC/wake passes) | — | gap 2 |
| `DATA/global-state/oauth-usage-cooldown.json` | — | R/W | the janitor's equivalent is `DATA/usage-probe/*.json` (J/lib/usage_probe.py:137-161) |
| `DATA/oauth-rotator/state.json` + `.bak` + `.sha256` | R/W | R/W | integrity format compatible (S/lib/oauth-rotator/integrity.ts:20-21 vs J/lib/janitor_integrity.py:30-31) |
| `DATA/oauth-rotator/live-identity.json` | R/W | R, W on switch | |
| `DATA/oauth-rotator/rotator.log` | W (all decisions) | W (alert ONSET/CLEARED only) | server decisions go to pm2-out.log |
| `DATA/oauth-rotator/rotation-stuck.json`, `tick-completed.ts` | W | — | |
| `DATA/oauth-rotator/active-alerts.json` | — | R/W | |
| `~/.aimaestro/oauth-rotator-tick-status.json` | — | W | |
| Keychain `Claude Code-credentials` (primary live) | `-w` read skipped when headless; W on switch | `-w` read attempted (not headless); W on switch | gap 6 / item 4 |
| Keychain `Claude Code-credentials-livebak` | R/W | R/W | written only on a switch by either side |
| Keychain `Claude Code-rotator-slot`, `…-slot-backup` | R/W | R/W | same service names (J/oauth_rotator/rotator.py:85,90; S/lib/oauth-rotator/slots.ts:47-48) |
| `<project>/.janitor/state/rate-limited.flag`, rotation-ESC dedupe, wake coverage | W | — | pane-wake bookkeeping |

**state.json fields in which the two sides disagree** (grep counts over code, **VERIFIED**):

| Field | Written by | Other side |
|---|---|---|
| `slots[e].refresh_dead_fp` | server (tick.ts:883-886, 911, 924, 973) | janitor: 0 references. After hand-back it retries known-dead grants every tick; a janitor success never deletes the field, which is harmless because the ban is keyed to a fingerprint. |
| `slots[e].alt_429_streak` | janitor (rotator.py:2210-2232) | server: 0 references; the alternate-429 debounce state is lost at handover |
| `slots[e].bootstrap_attempts`, `last_bootstrap_at` | janitor (:2724-2763) | server: 0 references (the server has no bootstrap leg, tick.ts:1527-1529) |
| `slots[e].via` | server (`live-mirror`, fileSlot) | janitor `cmd_capture` writes meta without `via` (rotator.py:1583-1587); the server type declares it required (S/lib/oauth-rotator/slots.ts:61-66) |
| rotation thresholds (not state, but decision inputs) | — | gap 5 |

**The locks:** the janitor's `fcntl.flock` (non-blocking skip, dual-era, J/lib/global_state.py:1343-1413) and the server's O_EXCL lockfile (non-blocking skip, with a waiting variant for capture, S/lib/oauth-rotator/tick-lock.ts:45-72) exclude only their own side. tick-lock.ts:12-17 says so explicitly: "Cross-process safety against the #N fallback is the delegation/presence model, NOT this lock". The presence model is the 90 s liveness window, which fails open toward both sides ticking under an event-loop stall. **VERIFIED**

---

## 3. POST-SWITCH CONTINUITY (un-wedging frozen sessions)

### What the janitor does (**VERIFIED**)
1. `_switch_blob` writes `rotation-success.ts`, clears `rotation-stuck.json` and stamps the beacon (J/oauth_rotator/rotator.py:1657, 1662, 1664-1678).
2. **From the 60 s tick task**, if a rotation succeeded within 600 s, it runs `_rotation_esc_pass` (J/daemon.py:824-833; window :1980). This pass is yielded whenever the server owns the tick.
3. **From `session-liveness`**, an unclaimed chore that keeps running while the server lives (every 120 s, J/lib/harness_backend.py:114): `_rotation_esc_pass` (J/daemon.py:1385; 2000-2109) finds panes whose tail shows the retry-wedge signature. It skips `unarmed`, `server_owned` and `dead` panes and panes awaiting the user (:2032-2035). It writes `rate-limited.flag` **before** the ESC (:2066) so the session's dispatch emits the resume after the ESC ends the turn, then sends ESC through the pane actuator (:2076-2083), one per pane per rotation.
4. `_resume_wake_pass` (:1972, 2112-2230): for `healthy` rate-limited panes it types `/janitor-resume` (a soft enqueue). It is off by default unless a rotation succeeded within 600 s (:2154-2157).
5. `refresh_beacon_if_stale` records a rotation when a session context sees the live identity change (J/oauth_rotator/rotator.py:917-938). It is run by the per-session `oauth-beacon-refresh` detector every 300 s (J/dispatch.py:295-304) and by SessionStart (J/hooks/on-session-start.py:933).

### What the server does (**VERIFIED**)
- `switchLiveTo` merges `claudeAiOauth`, writes the live item and `-livebak`, updates state.json and stamps `live-identity.json` (rotate.ts:31-70).
- `writeTickStatus` records `nextAction: 'rotating'`, and alerts go out (server-tick.ts:227-272). That is all.
- Separately, the fleet-liveness watchdog's continuity leg runs every 5 min for **registered harness agents only**. It fires on a retry-wedge only if the attempt number **advances** between polls (S/lib/fleet-liveness-watchdog.ts:454-491; S/lib/continuity-events-claude.ts:42-58). It has no link to a rotation. Non-agent janitor-armed sessions are "detect-only, no actuation lane" (S/lib/fleet-liveness-watchdog.ts:290). Actuation is armed on this host (`AIM_FLEET_RECOVERY_FIRE=1` in pm2's environment).

### What the server does NOT do that the janitor does
- write `rotation-success.ts`, so the janitor's session-liveness ESC pass never fires after a server rotation (gap 2). Worse, the server's own beacon stamp makes the janitor's beacon-change fallback miss it: the credential's `mdat` ≤ the beacon's ts, so `beacon_needs_restamp` returns False (J/oauth_rotator/rotator.py:865-884, 901-902), and even a re-stamp would see old == new. **INFERRED** from **VERIFIED** code. The janitor's own comment (rotator.py:923-928) records that on 2026-08-12 a server rotation left `rotation-success.ts` absent.
- clear `rotation-stuck.json`
- stamp `tick-completed.ts`
- any rotation-triggered ESC or `/janitor-resume`, for agents or non-agents
- `_repair_integrity` (restore the primary from `-livebak`), `cmd_capture` and the seeded-slot bootstrap. These are out of scope by design (tick.ts:1527-1529).

**Net effect:** after a server rotation, non-harness panes wedged on "Retrying in … attempt 1/N" stay wedged until the generic stall recovery (frozen or cron-dead rungs) catches them. Harness agents stay wedged unless the attempt counter advances. Around a janitor rotation while the server is down, harness agents are skipped (gap 3). **INFERRED**

---

## 4. LIVE-CREDENTIAL ACCESS (F1)

- **Janitor daemon:** always headless (J/daemon.py:812), so `_primary_secret_read_permitted()` is False (J/oauth_rotator/rotator.py:562-577) and the primary `-w` read is skipped (:580-591). `read_live_blob_with_source` returns `mirror` (:751-768). **VERIFIED**, and seen every tick in rotator.log today (100 lines in the current log, 224 in `.1`). The F1 path:
  - `cmd_capture` skips, so the daemon never mirrors live into a slot (:1547-1555).
  - `_repair_integrity` refuses to restore from the mirror.
  - `cmd_auto` takes the identity from the beacon (under 24 h old). When the mirror disagrees, it probes the live account through **its slot copy**, a refreshed copy if expired. Today's line reads "the mirror holds a DIFFERENT credential; probing the live account via its slot token".
  - With no fresh beacon it stays put, and the identity is "UNKNOWABLE".
- **Server:** `JANITOR_ROTATOR_HEADLESS` is not in pm2's environment (**VERIFIED**), so it attempts `security find-generic-password -w` with a 10 s timeout (S/lib/oauth-rotator/live.ts:76-94). pm2-out.log shows 113 "reconciled live account" lines, a path reached only when the source is `primary` (tick.ts:1025-1030), against 1 "UNREADABLE". So in practice the server **can** read the primary. **VERIFIED** (log counts plus branch logic). When it cannot (latched, timed out or denied), the flow is: read falls back to the mirror → `resolveUntrustedLive`, the same beacon logic (tick.ts:821-862) → no live→slot mirror → stays put when no fresh beacon exists.

**Implications for the live→slot mirror:**
- Only the server mirrors, and only when it reads the primary: RE9AVNJF, tick.ts:796-807, commit 5aa945c1 (2026-09-09).
- That code has never run. Server rotator activity stops 2026-09-11 and the server is down now. Note that server.mjs:2005 imports `./lib/oauth-rotator/server-tick.ts` from **source**, so a restart would load it without `yarn build`. `.next/BUILD_ID` dates 2026-09-05. **VERIFIED** import path; that the tsx runtime makes a rebuild unnecessary is **INFERRED**. The RE9AVNJF card's `.next` grep recipe therefore checks the wrong artifact.
- Under janitor ownership (now) nothing mirrors live into a slot, so every account left live for hours comes back with a dead slot. This is the RE9AVNJF failure, reintroduced by the hand-back. **INFERRED**
- `-livebak` is refreshed only on a switch (either side). A user `/login` or Claude Code's own refresh leaves it stale, so the headless janitor's F1 identity depends entirely on the beacon. Either side reconciling cannot fix `-livebak`, because the server's reconcile never calls `liveBackupWrite` (tick.ts:766-815). **VERIFIED**
- The shared latch (gap 9): a server `-w` hang that trips 3 consecutive timeouts latches the machine-wide file. The janitor's slot reads are then suppressed until the 600 s half-open probe (S/lib/oauth-rotator/safe-storage.ts:292-304; J shares the path). **VERIFIED** paths; the cross-effect is **INFERRED**.

---

## 5. A seamless handover protocol, and what is missing today

### Preconditions both sides must satisfy (each is a MISSING item today)
- **M1 — one kernel lock for every credential or state.json mutation.** Server ticks, `fileSlot` and reauth must take the janitor's existing flock (both era files), non-blocking with skip. Proposed mechanism: `/usr/bin/lockf -k -s -t 0 <file> <holder>` (flock(2) per its man page), with the server running its tick while a child holds both locks. Linux: `flock(1)`. This overturns the 2026-07-17 USER ruling recorded in tick-lock.ts:5-10, so **it needs a USER decision**. Janitor side: `rotate_to.py` must take the lock too (gap 12). Once the lock is shared, a both-think-they-own window collapses into serialised ticks. Each tick re-loads state.json at start (tick.ts:1018; rotator.py `cmd_auto`), so `MIN_DWELL_S` on the shared `last_switch_at` blocks a double switch.
- **M2 — an ownership lease written under the M1 lock.** Proposed: `DATA/oauth-rotator/owner-lease.json {owner, pid, epoch, lease_until}`, renewed at the start of each owning tick (for example `lease_until = now + 150 s`). Each tick first reads it under the lock and **stands down** if the other side holds an unexpired lease. This gives the server the stand-down path it lacks (server-tick.ts:199-223) and stops ownership resting only on liveness freshness.
- **M3 — claim only when able.** The server publishes `oauth-rotator-tick` in `capabilities` only when:
  - the flag is present, AND
  - a `runTick` **completed** within ~2 beats, AND
  - `rotatorRoot()` resolves, AND
  - the latch is not closed.

  The chore stamp moves inside the flag gate, and ideally after completion, so it stops feeding the janitor's cadence (gap 8) and stops masking a hung tick (gap 4). This is a server-only change. Write the first liveness claim only after the first completed tick, which closes the crash-loop blackout.
- **M4 — post-switch parity at the one chokepoint.** The server's `switchLiveTo` writes `DATA/global-state/rotation-success.ts` (epoch seconds, temporary file plus rename, the janitor's format, J/lib/global_state.py:1054-1073) and clears `rotation-stuck.json`. The janitor's session-liveness ESC and wake passes then cover non-harness sessions after a server rotation within ≤120 s. Server-only change.
- **M5 — harness agents are covered in both directions.**
  - Server: a rotation-triggered ESC for its agents, keyed on the `rotation-success` epoch plus the retry-wedge signature at the pane tail, **not** on attempt advance. This mirrors J/daemon.py:2000-2109.
  - Janitor: `instance_is_server_owned` must return False when the probe says the server is not alive. This is a cross-repo issue for the janitor; never edit it from here.
- **M6 — one threshold table** read by both sides: SWITCH_AT, SAFE, scoped, 429 debounce. Which values are right is an owner/maintainer decision.
- **M7 — one state schema.**
  - The janitor honours the `refresh_dead_fp` gate.
  - The server preserves `alt_429_streak` and the bootstrap fields untouched: it does already, because it only mutates what it knows. **INFERRED** from the read-modify-write of the whole object.
  - One usage-cooldown store: one path, one format.
- **M8 — live freshness for the headless side.** Whenever the server's reconcile detects drift from a readable primary, it also refreshes `-livebak` and the beacon. A hand-back then leaves the janitor a current mirror and identity. M4 must land first, so a stamped beacon cannot hide a rotation.

### Janitor → server (server boots, or the owner arms the flag)
1. The server boots and starts the timer but **does not claim yet** (M3).
2. First beat: take the M1 flock with a non-blocking skip. If the janitor's subprocess holds it, skip and retry next beat.
3. Under the lock, read the M2 lease. If the janitor's lease is unexpired, the server waits: it does not act and does not claim. The janitor stops renewing once it sees a claim, but the claim is withheld until the lease expires. To break that deadlock, the server publishes a separate "intent" field, or simply waits one lease period after first acquiring the lock. That costs ≤150 s, versus today's up to ~120 s gap.
4. When the lease is free or expired: write lease = server, run `runTick`, release the lock, then publish the claim (M3).
5. The janitor sees the claim on its next loop and yields. If its next tick races, it takes the flock, reads lease = server, and stands down. No double tick is possible.

### Server → janitor, planned (the owner removes the flag)
1. The server's next beat takes the flock and writes lease = none, releasing it explicitly. The claim drops at the next liveness write (≤30 s). Stamping stops (M3).
2. The janitor's next loop resumes the chore. Its stamp is no longer refreshed by the server, so the tick is due at once. It takes the flock, reads lease = none, writes lease = janitor and runs. Gap ≤ ~60 s.

### Server → janitor, unplanned (crash, freeze, hang)
1. The server stops renewing. The janitor keeps yielding while the claim is fresh (≤90 s), and after that it may attempt the tick.
2. Janitor tick: flock. If a frozen server is mid-tick holding the lock, the janitor skips, so the two cannot overlap. Otherwise it reads the lease. If the lease has expired, it takes ownership. If the lease is unexpired but liveness is stale, it waits ≤ one lease period.
3. A revived server takes the flock, sees lease = janitor unexpired, and stands down until that lease lapses. The janitor stops renewing once it sees a fresh claim, so the server wins within one lease period.

### After every switch, by either side
Write `rotation-success.ts`, clear `rotation-stuck.json`, stamp the beacon and write `-livebak`. The janitor's `session-liveness` wakes non-harness panes. The server wakes harness agents (M5). A janitor-side `server_owned` exclusion applies only while the server is alive.

### Missing today (checklist)
- [ ] shared lock across implementations (M1): **absent**; needs a USER re-ruling on tick-lock.ts:5-10
- [ ] ownership lease and server stand-down (M2): **absent**
- [ ] claim-when-able, stamp inside the gate, first claim after the first completed tick (M3): **absent**
- [ ] server writes `rotation-success.ts` and clears `rotation-stuck.json` (M4): **absent**
- [ ] rotation-triggered ESC for harness agents on the server, and `server_owned` requiring a live server on the janitor (M5): **absent**
- [ ] one threshold table (M6): **absent**; the server's comment claiming parity is false
- [ ] schema and cooldown convergence (M7): **absent**
- [ ] `-livebak` and beacon refresh on reconcile (M8): **absent**
- [x] atomic, integrity-checked state.json on both sides: present and format-compatible
- [x] per-chore claim protocol with transition logging (probe reason, ts and age on each transition, janitor TRDD-HXZ8B0IS): present
- [ ] the server's late-beat instrument (aa961973) and live→slot mirror (5aa945c1): committed, **not running** (the server is down)

Out of scope but blocking all server-side items: the crash loop is the security FATAL "dev-mode login token present on a production build" (pm2-error.log). It is the owner's to resolve by revoking the token (`DELETE /api/auth/dev-token`). It is not addressed here.
