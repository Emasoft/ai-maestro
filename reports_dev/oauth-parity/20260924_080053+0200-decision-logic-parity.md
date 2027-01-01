# OAuth rotation: parity of the decision logic (janitor vs server)

- Janitor, the reference: `ai-maestro-janitor` 3.5.7. The plugin cache copy and the repo checkout `~/Code/AI-MAESTRO-JANITOR/ai-maestro-janitor` (HEAD `4f6bac61`) are byte-identical for `rotator.py`, `burn_gate.py`, `cascade.py`, `token_burn.py`, `usage_probe.py` and `detectors/model-fallback.py` (checked with `cmp`). So the line numbers below hold for both.
- Server: `ai-maestro`, branch `chore/remove-marketplace-refresh-duty` @ `08e9e96dc`, files under `lib/oauth-rotator/`.
- Paths are shortened. `J:` = `scripts/` in the janitor. `S:` = `lib/oauth-rotator/` in ai-maestro.
- Confidence markers:
  - **VERIFIED** means I read both code sites.
  - **INFERRED** means the claim rests on reasoning about runtime conditions I could not observe, such as HTTP headers or keychain ACL state. The code sites behind an INFERRED claim were still read.
- The audit was read-only. No secret, keychain value or `.env*` file was read. The only process inspection was one `ps -eo comm/ucomm` snapshot plus `pgrep -x claude`.

---

## 1. Summary: every DIFFERENT / MISSING / SERVER-ONLY item, ranked by risk to continuity

Risk scale:
- **H**: can leave a session walled, or rotate onto a useless account.
- **M**: degrades time-to-rotate, or loses a spare account.
- **L**: logging, configuration, or an edge case.

| # | Risk | Item | Status | Input where the two decide differently | Evidence |
|---|---|---|---|---|---|
| 1 | H | Model-in-use evidence for the scoped veto | DIFFERENT | **Input:** live 5h=98%; live Fable window 52% with `is_active:false`. Alternate A: 5h 40 / 7d 50 / Fable 100. Alternate B: 5h 10 / 7d 20 / Fable 30. **Janitor:** in_use={fable}, so A is demoted (100 ≥ 99). It switches to **B**. **Server:** `modelsInUse` drops `isActive===false`, so in_use={}. Nothing is vetoed, and drain-first picks **A**, which is walled on Fable. | VERIFIED. J `lib/token_burn.py:133-157` (`is_active` ignored on purpose) vs S `tick.ts:575-583` (`l.isActive === false` withdraws the evidence) |
| 2 | H | Alternate-probe 429 debounce (`ALT_429_DEBOUNCE`=2, per-slot `alt_429_streak`) | MISSING | **Input:** live is exhausted, and the only fresh alternate returns one header-less 429 on its probe. **Janitor:** streak 1 < 2. The alternate is kept as `degraded`, and it rotates (the fix for the 2026-07-18 deadlock). **Server:** `st2===429`, so the alternate is dropped outright. Nothing is left, and the verdict is `stuck: all-maxed`. | VERIFIED. J `rotator.py:2206-2221, 2230-2233` vs S `tick.ts:1254-1262` |
| 3 | H | Meaning of a live 429 carrying `Retry-After` or `anthropic-ratelimit-*-reset` | DIFFERENT | **Input:** live `/usage` returns 429 with a reset header. **Janitor:** every 429 is a 429. The cooldown then replays 429 at no cost, streak reaches 2 on the next tick, and it rotates. **Server:** `classify429` returns `throttle_429`. The probe serves the cached 200 (up to 10 min old) and then status 0 until the server-named reset time or the backoff ends (capped at 2 h). It never rotates on that signal. It stays on a walled account if the endpoint really does attach reset headers to a quota 429. | Code VERIFIED: J `lib/usage_probe.py:560-565, 617-620` vs S `usage-cooldown.ts:217-224`, `network.ts:334-337, 361-378`, `tick.ts:1177-1193`. **INFERRED**: whether real quota 429s carry those headers. |
| 4 | H | Thresholds for rotating onto an account (`SAFE_5H`/`SAFE_7D`) and away (`SWITCH_AT_7D`) | DIFFERENT (known) | **Target side, input:** live 5h=99. The only alternate has 5h=5, 7d=92. Janitor: safe (92 < 99), so it rotates. Server: `isSafeAlternate` fails (92 ≥ 90) and `isAccountWindowSafe` fails too. The alternate is dropped (not even degraded), and the verdict is `all-maxed`. **Away side, input:** live 7d=98. Server rotates (98 ≥ 97). Janitor stays (98 < 99). | VERIFIED. J `rotator.py:378-381, 1758-1768` vs S `tick.ts:90-94, 515-558` |
| 5 | H | Burn gate: projection to the wall, learned effective cap, alternate "walls soon" filter, and the stop on a projection alone | MISSING | **Projection:** live 5h readings 60→72→84 over 4 min (3 %/min) project a wall in ~5 min, inside the 15-min horizon. Janitor rotates at 84%. Server waits until ≥97%, and the next turn may hit the wall first. **Learned cap:** an account whose confirmed 429s landed at 61%. Janitor's bar becomes max(50, 61−5)=56%. Server never learns it. **Walls-soon:** an alternate below the safe line but burning toward its wall. Janitor drops it; server picks it. | VERIFIED. J `oauth_rotator/burn_gate.py:41-59, 138-156, 189-234`; `rotator.py:2004-2010, 2022-2037, 2243-2258, 2297-2304` vs S: no burn module anywhere in `lib/oauth-rotator/` |
| 6 | H | No pane wake after a **server** rotation (the rotation-success breadcrumb) | MISSING | After the server rotates, panes that hit the wall under the old credential stay at the rate-limit screen. `switchLiveTo` never calls `record_rotation_success`. The janitor's fallback (`refresh_beacon_if_stale`) cannot see the change either: the server pre-stamps `live-identity.json` with the NEW identity, so `primary_mtime > beacon.ts` is false and the old and new emails never differ. | Code VERIFIED: S `rotate.ts:31-70` (beacon written after the live write) vs J `rotator.py:1657, 884, 917-938`; the only producers are listed in J `lib/global_state.py:1054` and `rotator.py:936/1657`. **INFERRED**: the timing argument (keychain mdat has 1 s resolution, and the beacon ts is written later). |
| 7 | M | Model-scoped rotate-away trigger | DIFFERENT | **Input A:** live 5h 40 / 7d 60 / Fable 93. Janitor: `model_fallback_verdict` fires (93 ≥ 90, account ≤ 90), so it rotates onto an alternate with Fable headroom. Server: `isNearLimit` needs 97 and `isScopedOnlyWall` needs 97, so "within limits" until 97. **Input B:** live 5h 94 / 7d 50 / Fable 98. Server: `isNearLimit` scoped disjunct fires at 97 with no headroom gate, so it rotates on the generic path (scopedOnly and degraded are allowed). Janitor: account max 94 > 90, so the verdict is None, 94 < 97, "within limits", and it stays. | VERIFIED. J `rotator.py:393-394, 2038-2057`; `token_burn.py:[REDACTED]` vs S `tick.ts:98, 515-521, 624-631, 1150-1169`; `model-fallback.ts:169-174` |
| 8 | M | Setup-token slot tolerance (`is_setup_token_slot`) | MISSING | **Input:** live credential is a `claude setup-token` key (no refresh token). `/usage` returns 403. Janitor: stays put. Server: 403 means near, so it rotates away every tick once the 60 s dwell passes, destroying the prompt cache continuously. | VERIFIED. J `rotator.py:1730-1755, 2058-2094` vs S `tick.ts:1171-1173` (grep found no setup-token handling in any S decision file) |
| 9 | M | Model-fallback (the `/model` switch) policy | DIFFERENT | **Input:** Fable at 97%, account 5h 40 / 7d 60, and a sibling with Fable 20%. **Janitor detector:** does nothing. The verdict requires a true 100% (`require_active=True`), and the sibling-headroom check says "rotate first". **Server sweep:** switches every Fable agent to `/model opus` (97 ≥ 97, no sibling check). The owner ruled that rotation comes before any model change. The server's `account < 90` is strict where the janitor's is `≤ 90`. An unknown account window makes the server refuse, while the janitor only needs one computable window. | VERIFIED. J `detectors/model-fallback.py:58-59, 172-194`; `token_burn.py:[REDACTED], 458-486` vs S `model-fallback.ts:207-228`; `lib/fleet-liveness-watchdog.ts:344-383` |
| 10 | M | Live expiring or expired with no fresh cache (janitor-side defect) | DIFFERENT | **Input:** live token expires in under 30 s, or is already expired, and the probe cache is stale. Janitor: the probe returns 0 (`EXPIRING_TOKEN`), so `network_up=False`. It does a blind "degraded" rotate onto the alternate with the most runway, with **no usage probing**, and can land on a maxed account. Server: fetches anyway, gets 401, `networkUp` stays true, and selection is usage-confirmed. | VERIFIED. J `lib/usage_probe.py:567-571`; `rotator.py:1994, 2098-2100, 2274-2278` vs S `network.ts:275-390` (no expiry short-circuit); `tick.ts:1090` |
| 11 | M | Drain-guard: hold when rotating for local expiry alone would spend the last healthy alternate | SERVER-ONLY | **Input:** live 5h 20 / 7d 30, token locally expiring (≤ 0.5 h), 1 usage-confirmed candidate (or 0 candidates and 1 degraded). Janitor: rotates. Server: holds (`drain-guard-hold`) until the live token actually returns 401. | VERIFIED. S `tick.ts:680-697, 1168, 1332-1339` vs J `rotator.py:2026, 2282-2351` (no equivalent) |
| 12 | M | Refresh-failure classification, and the permanent "dead" brand | DIFFERENT | **Input:** a slot refresh gets HTTP 400 whose body is **not** `invalid_grant`/`invalid_request`. Janitor: classifies it `network` and retries every tick. Server: classifies any 400/401 as `credential-dead`, sets `refresh_dead_fp`, and once `refresh_failures` ≥ 3 keepalive **never retries** that token until a human re-login. The server also brands a slot dead when the slot write fails after a rotated grant. The janitor instead keeps the old token and skips. Other classes also differ: other non-2xx maps to `transport-refused` (janitor: `network`), an unparseable 2xx to `network` (janitor: `malformed`), and there is no `tls` class. | VERIFIED. J `rotator.py:1424-1455, 2405-2435` vs S `network.ts:436-446`; `tick.ts:882-886, 910-928, 930-990` |
| 13 | M | Where the live identity comes from in production | DIFFERENT | The janitor daemon runs the tick with `JANITOR_ROTATOR_HEADLESS=1`. On macOS it therefore **never** reads the primary: always the mirror, then the beacon-based F1 path, and `cmd_capture`/`_reconcile_live_email` never run in the daemon. The server never sets HEADLESS, so it tries the `-w` read of the primary on every tick and takes the reconcile path when that succeeds. Same credential, different identity resolution and different probe token. | VERIFIED: J `daemon.py:812-816`; `rotator.py:576-591, 1966-1983` vs S `live.ts:76-79, 152-158` (no HEADLESS setter anywhere in S). **INFERRED**: whether the server's primary read prompts or trips the latch; that depends on the item's ACL, which I did not probe. |
| 14 | M | How fresh the live usage reading is | DIFFERENT | The janitor's `usage_probe` serves a cached 200 for **600 s** per token. Live readings, and the burn samples built from them, can be up to 10 min old. The server fetches `/usage` on every tick (the cache is used only during a cooldown or lock contention). **Input:** live at 90% burning 1 %/min. The janitor can see 90% while the real value is ~100%. | VERIFIED. J `lib/usage_probe.py:85, 552-558` vs S `network.ts:339-359` |
| 15 | L-M | Scoped-veto bar on a candidate | DIFFERENT | Janitor: bar per base window, 97 for a 5h-scoped window and 99 for a 7d-scoped one. Server: one bar, `SAFE_SCOPED` 95, applied to the worst in-use scoped window of any base. **Input:** candidate's Fable 7d-scoped window at 96. Janitor: first-choice candidate. Server: demoted. **Both demote rather than drop** when the account windows are healthy. | VERIFIED. J `rotator.py:2259-2272`; `token_burn.py:[REDACTED]` vs S `tick.ts:107, 531-533, 596-604, 1271-1281, 1311` |
| 16 | L | Parsing of scoped and account windows | DIFFERENT | Janitor scoped windows need `group` ∈ {session, weekly}, a numeric `percent` and a parseable `resets_at`. Janitor account windows in `model_fallback_verdict` also need `resets_at`. The server accepts any `limits[]` entry with a model `display_name`, no reset needed. **Input:** Fable entry with `resets_at:null` at 99%. The server counts it; the janitor ignores it. | VERIFIED. J `token_burn.py:38-41, 85-101, 201-222` vs S `network.ts:549-555, 596-627` |
| 17 | L | Environment overrides of thresholds | DIFFERENT | Janitor: every `ROTATOR_*` value is env-overridable (`SWITCH_AT_*`, `SAFE_*`, `MIN_DWELL_S`, debounces, grace, keepalive, burn knobs). Server: fixed constants, except `ROTATOR_SCOPED_SWITCH_AT` (default 97, janitor default 90) and `ROTATOR_SCOPED_ACCOUNT_HEADROOM` (90). Any override set for the janitor diverges silently on the server. | VERIFIED. J `rotator.py:378-433`; `burn_gate.py:41-59` vs S `tick.ts:88-127`; `model-fallback.ts:139-174` |
| 18 | L | What is logged | DIFFERENT | Janitor: every decision goes to stdout and the shared `rotator.log`, with per-alternate verdicts in the stuck line, keepalive failure causes, and the cascade plan. Server: decisions go to `console.log` only (pm2), because `runTick()` is called without a `decide` dependency. `rotator.log` gets only alert ONSET/CLEARED lines. There are no per-alternate verdicts and no keepalive failure line. | VERIFIED. J `rotator.py:345-351, 2128-2272, 2363-2373, 2425, 2849-2864` vs S `tick.ts:403-405`; `server-tick.ts:202`; `decision-log.ts` (header) |
| 19 | L | Stuck marker `rotation-stuck.json` (`_mark_stuck` / `_clear_stuck`) | MISSING | The server writes neither. After a server rotation, a janitor stuck marker from an earlier tick is not cleared. The server also has no distinct `no-alternates-configured` outcome; that case is folded into `all-maxed`. The server reports through `nextAction`, `stuck` and alerts instead. | VERIFIED. J `rotator.py:263-308, 1662, 2363-2373` vs S `tick.ts:1378-1398`; `rotate.ts:31-70` |
| 20 | L | Integrity repair, live→`-livebak` refresh, restoring the primary from the mirror | MISSING | The server never refreshes `-livebak` from a primary that Claude Code rewrote, and never restores an absent primary. It relies on `readSlot`'s self-heal and on its own writes. | VERIFIED. J `rotator.py:2767-2815, 2894` vs S `tick.ts:1534-1538` (not invoked; the header says so on purpose) |
| 21 | L | Session-context beacon stamp inside the tick | MISSING | The server writes the beacon only on its own switch. Freshness after a manual `/login` depends on the janitor's `oauth-beacon-refresh` detector writing the same file. | VERIFIED. J `rotator.py:2889` vs S (the only beacon writer is `rotate.ts:64-66`) |
| 22 | L | Live→slot mirror and new-account enrollment | DIFFERENT | Janitor `cmd_capture` (session context only) files the live credential into a slot for **any** account, including a new one. When `/roles` fails it pins the new fp onto the **old** email, which bypasses F5: a janitor-side defect. Server `reconcileLiveEmail` mirrors only into an **existing** slot, falls back to a slot-fp match, and leaves state untouched when the account is unresolvable. | VERIFIED. J `rotator.py:1541-1591` vs S `tick.ts:766-815` |
| 23 | L | Seeded-slot browser bootstrap | MISSING (server uses a different mechanism) | Server: `reauth-repair` behind its own flag. Janitor: `_bootstrap_seeded_slots` behind `CLAUDE_ROTATOR_AUTO_BOOTSTRAP` with a 3-launch cap. | VERIFIED. J `rotator.py:2681-2764, 2905` vs S `server-tick.ts:285-303` |
| 24 | L | Probe lock contended, or a server-side throttle cooldown, on the live probe | DIFFERENT | Janitor: lock contended with no cache gives status 0, so `network_up=False` (offline path). Server: `lock_contended`, `cooldown` and `throttle_429` count as network **up** (`tick.ts:1090`). An alternate throttle 429 with no cache on the server also burns one token refresh (reason `throttle_429` is not "unread"). | VERIFIED. J `usage_probe.py:577-581`; `rotator.py:1994` vs S `network.ts:377, 388`; `tick.ts:1090, 1239-1253` |
| 25 | L | Keepalive stops retrying a slot already classed as dead | SERVER-ONLY | Server skips the exchange when `refresh_failures ≥ 3` **and** `refresh_dead_fp == fp`, and self-heals a mis-branded fp. Janitor retries every tick forever. | VERIFIED. S `tick.ts:882-886, 910-911` vs J `rotator.py:2393-2426` |
| 26 | L | Refusal when the rotator root is unresolved | SERVER-ONLY | `switchLiveTo` and `saveState` throw when canonical `state.json` is missing and a legacy one exists, unless opted in. The janitor falls back to the legacy root silently. Behaviour differs only when the plugin DATA dir is lost. | VERIFIED. S `slots.ts:131-146, 240-243`; `rotate.ts:42-45` vs J `rotator.py:153-165` |
| 27 | L | Statusline disjunct (`statuslineNear`) | SERVER-ONLY, **inert** | It is computed on every tick but used only in the `liveDesc` log text. Both action branches were reverted (the comments at `tick.ts:1133-1149, 1178-1190`). It **cannot** change a decision. | VERIFIED. S `tick.ts:438-496, 1102-1105, 1170` |
| 28 | L | Keychain-latched / read-failed survey, and `nextAction`/`reason` | SERVER-ONLY | Reporting only. It runs after `autoRotate` and never changes a rotation. | VERIFIED. S `tick.ts:1443-1521, 1549-1577` |
| 29 | L | Handover plumbing | DIFFERENT | Tick lock: server `oauth-rotator-server-tick.lock` (O_EXCL) vs janitor flock `oauth-rotator-tick.lock`. They do **not** serialise each other. Usage cooldown and cache: server `globalStateDir/oauth-usage-cooldown.json` keyed by **email**, janitor `usage_probe` dir keyed by a **token digest**. No back-off state is shared. Shared: `state.json` (the server passes unknown keys through), `last_switch_at` (so the dwell spans both), `live_429_streak`, `live-identity.json`. | VERIFIED. S `tick-lock.ts:31`; `usage-cooldown.ts:34, 84-86`; `slots.ts:197-245` vs J `rotator.py:3137-3144`; `usage_probe.py:149-157` |

Items that are **SAME** (VERIFIED on both sides; details in section 3):
- dwell (`MIN_DWELL_S` 60, reading the shared `last_switch_at`)
- `EXPIRY_GRACE_H` 0.5 and `blobLocallyExpired`
- `KEEPALIVE_AHEAD_H` 6, skipping the live account, skipping no-refresh slots
- `LIVE_429_DEBOUNCE` 2 on the live account, for quota 429s
- 401/403 on live meaning near (except setup-token, #8)
- no-live-credential stays put
- F1/F2 `resolveUntrustedLive` and the F5 unresolvable reconcile
- RENEW-before-rotate guard on locally expired alternates
- refresh-on-err (except #24) and its degraded keep when a refresh fails
- drain-first order and tie-break
- degraded max-runway choice and tie-break
- offline degraded path (no probe, known future expiry)
- scoped-only stop before the degraded tier
- 1b rotation onto scoped-demoted targets as a last resort for account walls
- `_switch_blob` merge (preserves `mcpOAuth`), the switch's state fields, beacon stamp on switch
- claude-running gate. Methods differ (janitor: argv basename or versions path; server: `pgrep -x claude`), but measured on this host `pgrep -x claude` returns 5 matches while `ucomm` shows version strings, so the server gate opens here.

---

## 2. What the owner's requirement ("rotate just before the limit error, with continuity") exposes

Four server properties make a stall more likely than on the janitor:
- #2: no alternate 429 debounce.
- #3: header-carrying 429s treated as a throttle.
- #4: the 90/90 target bar.
- #1: a Fable-spent target picked first because of `is_active:false`.

Two others make rotation **later**:
- #5: no burn projection or learned cap.
- #7-A: scoped trigger at 97 instead of 90.

Two janitor properties make rotation **later or blind** relative to the server:
- #14: 10-min cached live reading.
- #10: an expiring live token read as "network down", leading to a blind degraded rotate.

For session continuity, #6 is the largest gap outside the decision logic itself: a server rotation never wakes the panes already stuck at the rate-limit screen, and the janitor's fallback cannot detect a server rotation.

---

## 3. Per-decision detail, in `cmd_auto` order

Each entry gives the janitor decision, the server equivalent, and the verdict.

### 3.0 Tick composition (`cmd_tick`, J `rotator.py:2867-2911`; runner in daemon `daemon.py:803-816`)

| Janitor step (in order) | Server equivalent | Verdict |
|---|---|---|
| opt-in flag check (`oauth_supervisor.opt_in_present`) | flag file `oauth-rotator-tick.enabled`, `server-tick.ts:99-101, 221` | SAME in intent (different files) |
| `--only-if-claude-running` (`claude_running`: argv[0] basename == `claude`, or `/share/claude/versions/` in argv; `rotator.py:1309-1335`) | `claudeRunning` = `pgrep -x claude`, fail-closed (`server-tick.ts:111-117, 222`) | DIFFERENT method, SAME result on this host (measured) |
| main-level flock, skip if held (`rotator.py:3141-3144`) | `withTickLock`, a different lock file (`tick-lock.ts:31, 53-55`) | DIFFERENT. Neither lock blocks the other (#29). |
| `migrate_root_to_canonical` (`:2885`) | none. `rotatorRoot` refuses legacy unless opted in (`slots.ts:131-146`) | MISSING / SERVER-ONLY guard (#26) |
| `write_live_identity_beacon` (`:2889`) | none | MISSING (#21) |
| `_log_cascade_plan` (`:2890`) | none | MISSING (logging only) |
| `_keepalive_refresh` (`:2891`) | `keepaliveRefresh` (`tick.ts:1535`) | SAME order; details in 3.13 |
| `_repair_integrity` (`:2894`) | none | MISSING (#20) |
| `cmd_capture(False)` (`:2896`) | partly: the mirror inside `reconcileLiveEmail` (`tick.ts:796-807`) | DIFFERENT (#22) |
| `cmd_auto` (`:2904`) | `autoRotate` (`tick.ts:1538`) | details below |
| `_bootstrap_seeded_slots` (`:2905`) | `repairOneDeadSlot` behind its own flag (`server-tick.ts:285-303`) | MISSING (different mechanism) (#23) |
| `_stamp_tick_completed` (`:2911`) | `writeTickStatus` (`server-tick.ts:227`) | DIFFERENT artefact, same purpose |
| (none) | `surveyAlternates` plus derivation of `nextAction` (`tick.ts:1549-1586`) | SERVER-ONLY, reporting (#28) |

### 3.1 Reading the live credential
- **J** `rotator.py:1966-1969`: `read_live_blob_with_source()`. None means "auto: no live credential", stay.
- **S** `tick.ts:1019-1024`: identical.
- **SAME** (VERIFIED). The **context** differs: J daemon is HEADLESS (`daemon.py:812`), so on macOS the source is always the mirror. S is never headless (#13).

### 3.2 Mirror source: F1/F2 identity resolution
- **J** `rotator.py:1970-1977`, `_resolve_untrusted_live` `:1841-1909`. Beacon fp == mirror fp: trust the mirror, and correct the identity if the beacon email differs. Beacon email with a different fp: correct the identity, then probe the slot twin (not locally expired) or refresh-and-heal it. Otherwise stay. No usable beacon: log "UNKNOWABLE" and stay.
- **S** `tick.ts:1025-1027`, `resolveUntrustedLive` `:821-862`: branch-for-branch the same, including the `/roles` call on the mirror purely for the log line.
- **SAME** (VERIFIED). Both read the same `live-identity.json` with a 24 h freshness limit (J `:789, 843-862`; S `:127, 706-720`). Beacon **producers** differ (#6, #21).

### 3.3 Primary source: ground-truth reconcile (F5)
- **J** `_reconcile_live_email` `:1789-1838`:
  - fp equal: no-op.
  - Otherwise `/roles`, then a slot-fp fallback. Unresolvable: log and leave state untouched.
  - Resolved: set `live_email`, `live_fp`, `live_429_streak`=0, `last_reconcile_at`, save, log.
- **S** `reconcileLiveEmail` `:766-815`: the same steps, **plus** it writes the live blob into that email's **existing** slot when the slot fp differs, and replaces the meta with `via:'live-mirror'` (`:796-807`).
- Verdict: **SAME** decision. The server additionally mirrors into the slot (SERVER-ONLY). In the janitor this mirror lives in `cmd_capture` and runs only in a session context (#22).

### 3.4 Live usage probe
- **J** `:1985`: `usage_request`, which goes through `usage_probe.probe` (`lib/usage_probe.py:521-624`), in this order:
  1. cached 200 if younger than 600 s;
  2. if in cooldown, return **429**;
  3. if `expiresAt` is under 30 s away, return **0**;
  4. if the lock is contended, return the cache or 0;
  5. fetch. A 200 writes the cache; **any** 429 arms the cooldown (Retry-After floored at 60 s, else 600 s doubling to a 7200 s cap) and returns 429.
- Cache, cooldown and lock are keyed by a token digest (`:149-157`).
- **S** `:1038-1042`: `usageProbe` (`network.ts:275-390`), keyed by `live_email`:
  1. if in cooldown: a quota cooldown returns **429**; a throttle cooldown returns the cache (<10 min) or 0 `cooldown`;
  2. take the lock;
  3. fetch every tick (no TTL short-circuit). A 200 writes the cache. A 429 is classified by `classify429` (`usage-cooldown.ts:217-224`): a reset or Retry-After header, or a previous throttle, means `throttle_429` (served from cache or 0); otherwise `quota_429` (returns 429). Backoff: server-named instant, else 10 min doubling to a 2 h cap (`usage-cooldown.ts:41-45, 182-188`);
  4. no `accountKey` (live email null) means a plain fetch with no cooldown (`network.ts:303-306`).
- Verdict: **DIFFERENT** (#3, #10, #14, #24).

### 3.5 `network_up` derivation
- **J** `:1994`: `live_status != 0`.
- **S** `:1090`: `liveStatus !== 0 || reason !== 'error'`.
- Verdict: **DIFFERENT**.
  - The janitor's cooldown returns 429, never 0.
  - Janitor 0 arises from: no token, expiring token, lock contended with no cache, network error.
  - Server 0 arises from: `cooldown`, `lock_contended` or `throttle_429`, all of which count as network **up**.
  - Consequences in #10 and #24.

### 3.6 Live 429 branch
- **J** `:2001-2015`: streak+1. If streak ≥ 2 and `live_email` is known, `burn_gate.observe_wall` records a learned cap. Save. If streak < 2, log "transient" and stay. Otherwise near.
- **S** `:1119-1128`: streak+1, save. If streak < 2, stay. Otherwise near. There is **no** `observe_wall`.
- Verdict: **SAME** debounce for a quota 429. The learned-cap sample is **MISSING** (#5). Which 429s reach this branch differs (#3).

### 3.7 Live 200 branch
- **J** `:2016-2057`, in order:
  1. reset the streak;
  2. `burn_gate.observe(fh, sd)` into `state.usage_samples`, then save;
  3. `near = is_near_limit(fh,sd)` (5h ≥ 97 **or** 7d ≥ 99) **or** `live_expired`;
  4. if not near: `burn_gate.live_burn_verdict` (projected wall within 15 min at 100%, or at the learned cap with a 0 margin; or reading ≥ learned-cap bar, floored at 50) sets near with `burn_only`;
  5. if still not near: `token_burn.model_fallback_verdict(live_data, scoped_high=90, account_headroom=90, snapshot_age_s=0)` sets near with `scoped_only`.
  - That verdict requires at least one computable account window, the account max ≤ 90, and the worst scoped window of any model ≥ 90 (`token_burn.py:[REDACTED]`).
- **S** `:1129-1170`:
  1. reset the streak;
  2. `usageNear = isNearLimit(fh,sd,sc)`: 5h ≥ 97 **or** 7d ≥ **97** **or** worst scoped ≥ **97** (with no account gate);
  3. `scopedWall = isScopedOnlyWall`: scoped ≥ `SCOPED_SWITCH_AT_PCT` (97), at least one account window known, each known one ≤ 90;
  4. `expiryOnly = liveExpired && !usageNear && !scopedWall`;
  5. `near = usageNear || scopedWall || liveExpired`.
- Verdict: **DIFFERENT** (#4, #5, #7, #11).
- A further edge: on the janitor, `scoped_only` is set only when nothing else tripped. On the server `scopedWall` holds even with `liveExpired`. **Input:** live locally expiring, Fable 99, account 30/40, no Fable-headroom target, one degraded alternate. Janitor: `live_expired` trips first, so scoped_only stays False and it degraded-rotates. Server: `scopedWall` true, so the scoped-only stop at `:1356-1364` returns `all-maxed` and it stays until the token answers 401.

### 3.8 Live 403 on a setup-token slot
- **J** `:2058-2094`: `status==403 and is_setup_token_slot(live) and not live_expired` means stay put. `is_setup_token_slot` requires a non-empty accessToken **and** a `refreshToken` key that is present and null (`:1754-1755`).
- **S**: absent. 403 goes to `:1171-1173`, near.
- Verdict: **MISSING** (#8). For **alternates**, both drop a setup-token slot on a 403: refresh yields nothing and there is no refresh token, so it is not degraded (J `:2169-2188`, S `:1244-1249`). **SAME**.

### 3.9 Live 401/403, locally expired with no response, otherwise unreachable
- **J** `:2095-2103`; **S** `:1171-1193`.
- Verdict: **SAME** structure. The reasons behind status 0 differ (3.5). The server's `else` branch documents the reverted statusline disjunct; there is no behaviour there.

### 3.10 Not near, then dwell
- **J** `:2104-2110`; **S** `:1194-1202`.
- Verdict: **SAME** (60 s; `last_switch_at` is written only by a successful switch on both sides: J `:1650`, S `rotate.ts:58`).

### 3.11 Alternate loop (for each slot that is not live; J `:2129-2278`, S `:1217-1287`)

| Janitor decision | Server | Verdict |
|---|---|---|
| no blob: verdict `no-slot`, skip (`:2132-2135`) | skip (`:1219-1220`) | SAME (no verdict string) |
| locally expired: if `network_up` and refreshToken, refresh-and-heal, and keep it if the fresh token is not expired; else skip (`:2136-2157`) | same (`:1221-1229`) | SAME |
| network up: probe (`:2159`) | probe keyed by email (`:1231`) | DIFFERENT probe semantics (3.4) |
| status not 200/429: refresh-on-err. Refresh gives None: degraded if it has a refreshToken, a known expiry and is not expired, else dropped. Refreshed: re-probe (`:2160-2191`) | same, **except** status 0 with reason `cooldown`/`lock_contended` skips the refresh and falls to degraded (`:1239-1253`) | SAME except #24 |
| re-probe 429: alternate debounce (streak < 2 means degraded, ≥ 2 means maxed and dropped); other non-200: degraded if not expired (`:2192-2229`) | 429 dropped immediately; other non-200: degraded if not expired (`:1254-1262`) | DIFFERENT (#2) |
| a 200 resets `alt_429_streak` (`:2230-2233`) | none | MISSING (part of #2) |
| unknown 5h/7d: skip (`:2236-2238`) | same (`:1265`) | SAME |
| `burn_gate.observe` on the alternate (`:2243`) | none | MISSING (#5) |
| `is_safe_alternate` (97/99) fails: dropped (`:2245-2247`) | `isSafeAlternate` (90/90 plus scoped 95) fails: `scopedOnly` if account windows < 90/90, else dropped (`:1271-1280`) | DIFFERENT thresholds (#4, #15) |
| `candidate_walls_soon` in either window: dropped (`:2248-2258`) | none | MISSING (#5) |
| `scoped_rotation_veto(live, cand, bars 5h:97 / 7d:99)`: demoted to `scoped_blocked` (`:2259-2272`) | `scopedVetoPct(modelsInUse(live), cand)` ≥ 95: demoted to `scopedOnly` | DIFFERENT evidence (#1) and bar (#15). **Both demote, neither drops** (answers the maintainer's question) |
| otherwise: candidate (`:2273`) | same (`:1281`) | SAME |
| network down: degraded if expiry is known (`:2274-2278`) | same (`:1282-1286`) | SAME |
| save if healed or meta changed (`:2279-2280`) | save if healed (`:1288`) | SAME for heals; the server has no meta to save |

### 3.12 Rotation tiers

| Janitor | Server | Verdict |
|---|---|---|
| (none) | if `!scopedWall && candidates` is empty, push `scopedOnly` into candidates (`:1311`) | Equivalent to janitor tier 1b but placed earlier. The effect is the same, except that the drain-guard counts these pushed entries |
| (none) | **drain-guard** (`:1332-1339`) | SERVER-ONLY (#11) |
| tier 1: drain-first over candidates when network is up (`:2282-2288`) | drain-first when `networkUp` (`:1342-1349`) | SAME rule (`max(5h,7d)` highest wins; ties go to the first entry in slot insertion order on both sides) |
| burn-only stop when `best` is None and `scoped_blocked` is non-empty (`:2297-2304`) | none | MISSING (#5) |
| scoped-only stop (`:2314-2321`) | scoped-wall stop (`:1356-1364`, sets `stuck: all-maxed`) | SAME rule; the trigger differs (#7) |
| tier 1b: drain-first over `scoped_blocked` when network is up (`:2328-2336`) | merged into tier 1 via the push | SAME outcome |
| tier 2: degraded, maximum `expires_in_h` (Python `max` returns the first of equal maxima) (`:2345-2351`) | degraded, first maximum (`:1367-1376`) | SAME |
| tier 3 stuck, three kinds, `_mark_stuck`, per-alternate verdicts (`:2363-2373`) | `stuck` of two kinds, a reset-ETA line, no marker file (`:1378-1398`) | DIFFERENT (#18, #19) |

### 3.13 Keepalive (J `_keepalive_refresh` `:2377-2445`, S `keepaliveRefresh` `:869-1003`)
- **SAME:**
  - skips the live account;
  - skips slots with no refresh token;
  - refreshes when `expires_in_h ≤ 6`;
  - on success: new fp and `expires_at`, `refresh_failures`=0;
  - a failure increments `refresh_failures`.
- **DIFFERENT:**
  - how the cause is classified (#12);
  - the server's dead-fp skip and mis-brand self-heal (#25);
  - on a slot write failure: janitor keeps the old token and skips; server brands the slot dead when the grant rotated (`:930-990`);
  - logging: janitor writes `[keepalive] … refresh failed (cause)` to `rotator.log`; the server logs nothing for a refresh failure.

### 3.14 Switch (J `_switch_blob` `:1630-1678`, S `switchLiveTo` `rotate.ts:31-70`)
- **SAME:**
  - merges `claudeAiOauth` into the current live blob;
  - `live_email`, `live_fp`, `last_switch_at`, `last_switch_reason`, `live_429_streak`=0;
  - saves;
  - stamps the beacon.
- **DIFFERENT:**
  - the server refuses before writing anything if the root is unresolved (#26);
  - the server does **not** call `record_rotation_success` (#6) or `_clear_stuck` (#19).

### 3.15 `state.json` fields written

| Field | Janitor | Server |
|---|---|---|
| `live_email`, `live_fp`, `live_429_streak`, `last_reconcile_at`, `last_switch_at`, `last_switch_reason` | yes | yes |
| `slots.<e>.captured_at/fp/expires_at` | yes (capture, `file_slot`) | yes (reconcile mirror, `fileSlot`) |
| `slots.<e>.via` | `file_slot` only | `fileSlot`; `'live-mirror'` on reconcile |
| `slots.<e>.refresh_failures`, `last_refresh_failure` | yes | yes (the cause vocabulary differs, #12) |
| `slots.<e>.alt_429_streak` | yes | never (left untouched) |
| `slots.<e>.bootstrap_attempts`, `last_bootstrap_at` | yes | never |
| `slots.<e>.refresh_dead_fp` | never | yes |
| `usage_samples`, `learned_caps` (burn rings) | yes | never. `loadState`/`saveState` pass them through unchanged (`slots.ts:197-245`) |

Files beside `state.json`:
- Janitor: `rotation-stuck.json`, `tick-completed.ts`, `rotator.log`, `live-identity.json`, the rotation-success breadcrumb (global state), `usage_probe` cache and cooldown files.
- Server: `live-identity.json`, `oauth-usage-cooldown.json` (global state dir), tick status, alert store.

Handover consequence (INFERRED): the burn history survives a server stint, but its samples age past 30 min and are ignored, which is fail-open. `alt_429_streak` goes stale while the server runs and resumes from the stale value when the janitor takes over, until a 200 resets it.

---

## 4. Server-only behaviours: can they make the server decide differently on the same inputs?

| Behaviour | Changes a decision? |
|---|---|
| statusline disjunct `statuslineNear` (`tick.ts:438-496`) | **No.** It is used only in the log text (`:1102-1105, 1170`); both action branches were removed. |
| `SAFE_SCOPED` 95 (`:107`) | **Yes.** It demotes candidates the janitor keeps as first choice (#15), and it is part of the drain-guard's "has headroom" test (`:692`). |
| `SWITCH_AT_SCOPED` 97 in `isNearLimit` (`:98, 519`) | **Yes** (#7-B). |
| drain-guard (`:680-697, 1332-1339`) | **Yes** (#11). |
| 429 classification, quota vs throttle (`usage-cooldown.ts:217-224`) | **Yes** (#3). |
| treating cooldown/contended/throttle status 0 as network up (`tick.ts:1090`) | **Yes** (#24, and the opposite side of #10). |
| dead-fp keepalive skip, and branding on write failure (`:882-886, 910-911, 930-990`) | **Yes.** The spare-account pool shrinks differently (#12, #25). |
| live→slot mirror in reconcile (`:796-807`) | Indirectly **yes**: the slot keeps a current refresh grant, so rotating back to it later succeeds where a stale slot would be `credential-dead`. |
| root-refusal guard (`slots.ts:131-146, 240-243`) | Only when the DATA dir is lost: the server refuses to rotate, the janitor would use the legacy root. |
| survey / `nextAction` / alerts, reauth-repair behind its own flag | No rotation decision (reporting and repair only). |

---

## 5. Not verified / open questions
- Whether Anthropic's `/api/oauth/usage` attaches `Retry-After` or `anthropic-ratelimit-*-reset` to a **quota** 429. This decides how severe #3 is. It needs one captured 429 response's headers; I made no network calls.
- Whether the server process can read the primary `Claude Code-credentials` item without a prompt (#13). This depends on the item's ACL, which was not probed (a read would touch the secret).
- The timing argument for #6 (keychain `mdat` second resolution against a beacon `ts` written later) was reasoned from the code, not measured.
- I did not audit keychain write/ACL parity (`keychain.ts` vs `_add_password_argv`) or integrity-sidecar byte compatibility. Both were out of the decision-logic scope.
- #1's premise that `is_active:false` appears at 52% comes from the janitor's own measured comment (`token_burn.py:[REDACTED]`, 2026-09-02). I did not re-measure it.
