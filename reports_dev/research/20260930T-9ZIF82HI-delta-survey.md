# Delta survey — TRDD-9ZIF82HI account switcher vs the landed OAuth-manager port

**Survey date:** 2026-09-30 · **Read-only** · **Method:** full read of `lib/oauth-rotator/tick.ts` (1650 lines), `rotate.ts`, `tick-status.ts`, `continuity-status.ts`, `server-tick.ts`, targeted greps of `network.ts` / `usage-cooldown.ts` / `live.ts`, metadata-only read of the rotator `state.json`.

**The one-line finding: 9ZIF82HI's scope is already implemented, tested, and shipped by the 1GGQ4HWY port (`tick.ts::runTick` + `autoRotate`). What remains is not code — it is the R16 activation gate (a flag file only the human creates) and one vocabulary gap (`switch-recommended` exists only in the heuristic, never as a tick-emitted next_action).**

---

## 1. Trigger detection — does the 60 s beat detect and act on all three triggers?

The beat path is `server-tick.ts::startOauthRotatorTick` (setInterval 60 s, `server-tick.ts:407-414`) → `runOneTick` (`server-tick.ts:256`) → `withTickLock(() => runTick())` (`server-tick.ts:304`) → `tick.ts::runTick` (`tick.ts:1596`).

| Trigger | Detected? | Evidence |
|---|---|---|
| **(a) 429 / rate-limit window exhausted** | **YES** | `tick.ts:1182-1191` — the `liveStatus === 429` branch: increments `state.live_429_streak`, debounced by `LIVE_429_DEBOUNCE = 2` (`tick.ts:148`), then sets `near = true` → rotation proceeds. Also the 200-arm proactive path: `isNearLimit(fh, sd, sc)` at `tick.ts:1213` trips at `SWITCH_AT_5H/7D = 97` (`tick.ts:100-101`) *before* a 429 ever arrives. |
| **(b) dead refresh (rotate+refresh both failed)** | **YES** | Two layers. Live-account: 401/403 "token REJECTED" branch (`tick.ts:1234-1236`) sets `near = true` and rotates. Alternates: `keepaliveRefresh` (`tick.ts:892`) brands a slot dead after `MAX_REFRESH_FAILURES = 3` consecutive `credential-dead` exchanges (`tick.ts:954`, threshold aliased from `supervisor.ts` at `tick.ts:135`); `surveyAlternates` (`tick.ts:1506`) classifies `refreshDead` via the shared predicate `refreshNeedsHuman` (`tick.ts:1532`), and `runTick` turns it into `nextAction: 'reauth-needed'` (`tick.ts:1628`). |
| **(c) network interruption** | **PARTIAL** | `networkUp` is derived from the probe (`tick.ts:1153` — true unless `status 0 && reason === 'error'`). When the network is down AND the live token is locally expired, the degraded path rotates onto the most-runway alternate (`tick.ts:1345-1349`, `1430-1439`) — an offline switch is possible. But a pure network interruption with a locally-valid token explicitly **stays put**: `tick.ts:1254` "usage unreachable (status …) but token still valid locally; staying put". That is deliberate (see the reverted `d17fffbd` note, `tick.ts:1241-1253`) — rotating blind on a network blip was rejected by review. |

The card's own scope text says "network interruption" as a switch trigger; the shipped code treats a network interruption as a *degraded-mode* trigger (rotate only if the token is also locally dead) rather than an unconditional one. That is a designed divergence, documented in `tick.ts:1241-1253`, not a gap.

## 2. Passive rotation — does the tick call `switchLiveTo` so the NEXT request uses the fresh token?

**YES.** Actual call path:

```
server-tick setInterval (server-tick.ts:409)
→ runOneTick (server-tick.ts:256)
→ runTick (tick.ts:1596) → autoRotate (tick.ts:1073)
→ switchLiveTo (tick.ts:1409 drain-first / tick.ts:1436 degraded)
→ writeLiveBlob (rotate.ts:51/53)   ← the one irreversible keychain write
→ saveState (rotate.ts:61)          ← live_email / live_fp / last_switch_at / live_429_streak=0
```

`rotate.ts:31-70` is the whole actuator: it merges the slot's `claudeAiOauth` into the live blob (preserving `mcpOAuth`, `rotate.ts:46-54`), writes the keychain, and stamps state. Because the write replaces `~/.claude`'s `Claude Code-credentials` item, the *next* API call by Claude Code (triggered by the heartbeat/resume machinery per the card) authenticates as the new account. This is exactly the passive-rotation semantics the card demands.

## 3. All-windowed behavior — wait out the shortest window without busy-looping?

**YES, and stronger than the card asks.** When no alternate is healthy:

- `autoRotate` returns `false` with `out.stuck = 'all-maxed'` (`tick.ts:1457`), and the decision line names **when the soonest window resets**: `earliestResetMs(liveData)` at `tick.ts:1446-1450` — "earliest window resets <ISO> (in ~N h)".
- There is no busy-loop by construction: the beat is a `setInterval` at 60 s (`server-tick.ts:408`), and each probe is itself TTL-cached and back-off-gated — `usage-cooldown.ts:41-45`: `USAGE_TTL_MS = 10 min`, `BACKOFF_BASE_MS = 10 min`, `BACKOFF_CAP_MS = 2 h`. A quota 429 keeps answering 429 from cache without touching the network (`network.ts:311-325`). So the all-windowed state re-probes at the *back-off cadence* (10 min → 2 h), not every tick, and never busy-loops.
- `MIN_DWELL_S = 60` anti-thrash dwell (`tick.ts:119`, enforced `tick.ts:1261-1265`) prevents switch oscillation; the drain-guard (`tick.ts:1395-1402`) additionally refuses to spend the last healthy alternate on a local expiry alone.

The card says "wait out the shortest window (never a busy-loop)" — the shipped code waits *and reports the reset time*, re-evaluating on the back-off schedule. Satisfied.

## 4. Status feed — `next_action` values and `account_healthy`?

**YES, both exist**, split across two files:

- `tick.ts:162` — `NextAction = 'ok' | 'rotating' | 'reauth-needed' | 'stuck'`, persisted by `tick-status.ts::writeTickStatus` (called from `server-tick.ts:312`) and read back via `readTickStatus` (`tick-status.ts:157`). The on-disk vocabulary is validated against closed sets (`tick-status.ts:21,24,29-31`).
- `lib/continuity-status.ts` composes the agent-facing five-field verb: `accountHealthy: boolean` (`continuity-status.ts:45`, fed from agentlens metadata at `:112`) and `nextAction: ContinuityNextAction` (`:54`) whose enum (`:29-41`) adds `monitor` / `switch-recommended` / `unknown` / `restoring` on top of the tick's four. Precedence: fresh tick stamp supersedes the heuristic (`:110`).
- **Note:** `accountHealthy` comes from the *observable heuristic* (agentlens metadata), not from the tick's token-level verdict; the two are complementary layers of the same field the card names. `computeNextAction` (`continuity-status.ts:62-73`) even maps `!accountHealthy → 'switch-recommended'` with a comment explicitly citing TRDD-9ZIF82HI (`continuity-status.ts:64-67`).
- **Gap:** `switch-recommended` is heuristic-only. The tick itself never emits it — its vocabulary is the four-value `NextAction`. Whether the tick's `rotating`/`stuck` outputs fully subsume what `switch-recommended` was meant to convey is a design question, not a missing mechanism.

## 5. Write path — is `switchLiveTo → writeLiveBlob` the only live-credential write?

**YES.** Grep across `lib/`, `app/`, `services/` (non-test): `writeLiveBlob` is imported only by `rotate.ts` (`rotate.ts:14`) and called only inside `switchLiveTo` (`rotate.ts:51,53`). `live.ts` defines it (`live.ts:184`) and no other module calls it. `tick.ts` imports `switchLiveTo` (`tick.ts:50`) and nothing lower-level. The tick-lock (`tick-lock.ts`, `withTickLock` at `server-tick.ts:260,304`) serialises beats; `switchLiveTo` additionally checks `lastRootFallbackRefusal` before the write (`rotate.ts:42-45`) and relies on the throw-release semantics of the lock (`rotate.ts:40-41` comment). No second write path exists for a switcher to duplicate — the card's "never open a second write path" is already true of the codebase.

## 6. Slots — is the ≥2-account pool populated on this machine?

**YES — 3 slots.** Metadata-only read of `~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/oauth-rotator/state.json` (the canonical `rotatorRoot()`, `slots.ts:95`):

- `slot_count: 3` — `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 9c18e6b7-ac61-4722-922d-15db4f34e931]`, `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 4a1a5107-4c08-4f54-aedd-61e8d51de032]`, `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 0d138668-45ad-47c8-b662-42eed98ee9ef]` (all `via=slot_capture_browser(full-oauth)`).
- `live_email: [REDACTED-BY-SECRET-SHIELD. Type: email. ID: 4a1a5107-4c08-4f54-aedd-61e8d51de032]`; `last_switch_reason: "live [REDACTED-BY-SECRET-SHIELD. Type: email. ID: 9c18e6b7-ac61-4722-922d-15db4f34e931] 5h=0% 7d=100% -> rotate"` — **the switcher has already fired in production** (a real rotation landed, epoch `1790678907` ≈ 2026-09-27).
- One slot (`[REDACTED]`) carries `refresh_failures: 434 / last_refresh_failure: credential-dead`; the other two are clean. No token material read or printed.

So the "pool of ≥2 accounts in keychain custody, indexed via safe_storage slots" acceptance box is satisfied by live data, and the mechanism has demonstrably run end-to-end.

---

## Card `## Scope` — bullet-by-bullet disposition

| Scope bullet (card lines 52-59) | Status | Evidence |
|---|---|---|
| Pool of ≥2 accounts in keychain custody (D2, via 1GGQ4HWY slots; metadata on disk) | **SATISFIED** | 3 live slots (`state.json`); `slots.ts` custody; keychain + integrity layers shipped. |
| Detection: 429 window exhausted | **SATISFIED** | `tick.ts:1182-1191` (debounced reactive) + `:1213` (proactive at 97%). |
| Detection: dead refresh (rotate+refresh both failed → REAUTH) | **SATISFIED** | `tick.ts:954` branding, `:1532-1533` survey, `:1628` verdict; 401/403 live-rejection rotate at `:1234`. |
| Detection: network interruption | **PARTIAL** — by design | Offline rotation works only when the token is *also* locally dead (`tick.ts:1237-1239`, degraded path `:1430`); a valid-token network blip deliberately stays put (`:1254`). |
| Passive rotation: mark healthy account active; next request uses it | **SATISFIED** | `tick.ts:1409/1436` → `switchLiveTo` → `writeLiveBlob`; live rotation already occurred (state.json `last_switch_reason`). |
| All-windowed: wait out shortest window, never busy-loop | **SATISFIED** | `tick.ts:1446-1450` (names reset time), back-off 10 min→2 h (`usage-cooldown.ts:41-45`), 60 s beat ceiling. |
| Writes through 1GGQ4HWY's machine-wide write mutex, no second path | **SATISFIED** | `withTickLock` (`server-tick.ts:304`); sole `writeLiveBlob` caller is `rotate.ts`. |
| Feed switch state into `status.next_action` / `account_healthy` (via DXJZM3BW) | **SATISFIED** | `tick-status.ts` persist-then-read bridge; `continuity-status.ts:45,54,110` composition; `switch-recommended` heuristic cites this card (`continuity-status.ts:64-67`). |

**Also satisfied (acceptance boxes 1 and 5 of the card):** the concurrent-write safety is inherited (`withTickLock` + `rotate.ts` precondition), the no-token-in-logs discipline is enforced structurally (decision lines are counts-only by rule, `tick.ts` JDXTJXE7 note at `:374-383`), and `1GGQ4HWY`'s unblock is already recorded in the card's own Approval log (2026-08-20).

## The true remaining delta

The mechanism 9ZIF82HI describes — detect the three triggers, passively rotate the live credential through 1GGQ4HWY's custody so the next request authenticates as a fresh account, wait out windows without busy-looping, feed `next_action`/`account_healthy`, and never open a second write path — is implemented, unit-tested, and has already executed once in production on this machine. What actually remains is operational and cosmetic, not architectural: **(1) the R16 activation gate** — `~/.aimaestro/oauth-rotator-tick.enabled` is absent (only its `.DISABLED-20260924-orh-handover` rename exists), so the server beat no-ops and the janitor daemon currently owns the rotation chore per the ORH handover; arming the server beat is the human's single flag-file step. **(2) one vocabulary decision** — `switch-recommended` exists only in the heuristic arm of `computeNextAction` (`continuity-status.ts:67`) and is never emitted by the tick; if the card's `status.next_action` contract wants the tick to speak that word (rather than `rotating`/`stuck`), it is a one-line enum-union widening in `tick.ts:162` + `tick-status.ts:21`, nothing more. **(3) the scoped "network interruption" wording** — the shipped code refuses to rotate on a network blip with a valid token (deliberately, per the `d17fffbd` revert); the card should either accept that as the correct reading of its trigger or file the debounce-plus-dwell re-land the `tick.ts:1250-1253` note already sketches. Nothing else in the card's scope needs new code.
