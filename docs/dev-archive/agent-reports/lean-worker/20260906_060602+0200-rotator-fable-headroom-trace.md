# Rotator trace — why the server did not rotate before the Fable fallback fired (2026-09-06)

## 1. lib/oauth-rotator/tick.ts — thresholds and windows read
- `tick.ts:87-98`: `SWITCH_AT_5H=97`, `SWITCH_AT_7D=97` (rotate AWAY), `SAFE_5H=90`, `SAFE_7D=90`
  (safe rotation TARGET), and `SWITCH_AT_SCOPED = SWITCH_AT_7D` / `SAFE_SCOPED = SAFE_7D` — i.e.
  **97 / 90**, applied to a MODEL-SCOPED weekly window (Fable has its own, per comment at :94-95).
- `tick.ts:1007-1010`: `sc = worstScopedPercent(liveData)` — the worst model-scoped window across
  ALL scoped limits the live account's `/usage` reports (not restricted to models in use); this
  feeds `isNearLimit(fh, sd, sc)` to decide whether to rotate AWAY.
- Source of the numbers: `network.ts:596-622` `scopedLimits()`/`worstScopedPercent()`, parsed out
  of the `/usage` response's `limits[]` (model-scoped entries carry a model name; un-scoped
  `session`/`weekly_all` duplicate the two top-level buckets, `network.ts:579-596`).

## 2. isSafeAlternate — model-scoped awareness of candidates
- `tick.ts:521-524`: `isSafeAlternate(bfh, bsd, scoped)` requires `bfh<90 && bsd<90 &&
  (scoped===null || scoped<90)` — YES, it does consider a model-scoped window per candidate.
- `tick.ts:1225-1234`: each degraded/live candidate's OWN `/usage` is probed (`o2 =
  await usageProbe(...)`), and `scopedVetoPct(liveInUse, d2)` computes that candidate's percent
  on whichever model the LIVE account is currently running (narrowed by TRDD-IZ6KU37Y so a
  candidate isn't vetoed for a model nobody uses). A candidate failing ONLY the scoped check is
  kept as a lower-priority `scopedOnly` fallback (`tick.ts:1229-1234`).
- So: **yes**, each candidate account's own Fable headroom IS probed and considered — the server
  rotator is model-scope-aware by design (TRDD-JI7F1236).

## 3. Server-side model fallback — order and gating
- `model-fallback.ts:161,166`: `SCOPED_SWITCH_AT_PCT=90` (model exhaustion trip),
  `ACCOUNT_HEADROOM_PCT=90` (account must be healthy for a model-switch to be worth it).
- `model-fallback.ts:199-220` `planModelFallback()`: refuses if `scopedPct < threshold`
  (`no-model-scoped-exhaustion`) or if the CURRENT account's own 5h/7d is also ≥90%
  (`account-also-exhausted`). **It never consults the rotator's account list or attempts a
  cross-account rotation** — it only asks "is MY OWN account otherwise healthy?", then goes
  straight to `/model` switch. Confirmed enabled: `pm2 jlist` env `AIM_FLEET_MODEL_FALLBACK=1`.
- This is BY DESIGN, not a missing check: `tick.ts` runs its own full rotation attempt (across
  every known account) on every 60s tick; the fallback sweep is a SEPARATE watchdog loop that
  only fires when the rotator has already declared `stuck`+`all-maxed`-with-scoped-wall (see
  `model-fallback.ts:294` `stuckSuggestsModelFallback`) — i.e. it is meant to run AFTER rotation
  has already tried and failed, not race it.

## 4. Server logs, 2026-09-06 02:00-06:02 (`pm2 jlist` → `logs/pm2-out.log` / `pm2-error.log`)
Rotator DID keep attempting rotation across the whole window and DID rotate across all 3 known
accounts (live account changed 3 times: `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 128beb25-2eaa-4325-9e63-364ce88e893b]` → `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 6fc2055c-ca8c-40d9-8296-570f7e0f452f]` →
`[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 683b02c0-745c-4d68-8f9c-2d09ca7cee96]`), e.g.:

> `pm2-out.log:2026-09-06 05:22:09 +02:00: [oauth-rotator] auto: live [REDACTED-BY-SECRET-SHIELD. Type: email. ID: 6fc2055c-ca8c-40d9-8296-570f7e0f452f]
> 5h=44% 7d=68% Fable=95% +SCOPED-WALL — model-scoped wall only (Fable=95%) and no alternate has
> headroom on that model; staying put. Rotation cannot recover a model window that is spent
> everywhere — the model-fallback lane (/model switch) is the remedy.`
>
> `pm2-out.log:2026-09-06 05:22:09 +02:00: [oauth-rotator] STUCK: no alternate is healthy — but
> the live ACCOUNT is NOT exhausted (5h 44% / 7d 68%). Only the Fable window is spent (95%), so
> the remedy is to move agents OFF Fable, not to rotate the credential`

Same "no alternate has headroom on that model" message recurs 81 times between 03:02 and 06:02,
across ALL THREE known accounts (`[REDACTED]` 90-96% Fable at 03:02-04:xx, `ipazia` 95-97% at
05:2x, `emanuele.sabetta` 97% at 06:00-06:02). `pm2-error.log` shows the watchdog's own gate:
`[FleetLiveness] model-fallback held off: no-model-scoped-exhaustion` at 04:12-04:57 (before the
scoped % crossed 90 fleet-wide), i.e. the fallback correctly waited until the rotator's own
per-account probes showed every known account walled.

## 5. Account inventory
- `~/.claude/account-switcher/` does not exist on this host; the TS rotator's canonical state
  lives at `~/.claude/plugins/data/<janitor-data-dirname>/oauth-rotator/` (`slots.ts:92-99`).
  The log's 3 distinct `live <email>` values (`[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 128beb25-2eaa-4325-9e63-364ce88e893b]`, `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 6fc2055c-ca8c-40d9-8296-570f7e0f452f]`,
  `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 683b02c0-745c-4d68-8f9c-2d09ca7cee96]`) are the full set the rotator tried — no 4th/unknown account was
  ever named as `live` in this window.
- Every candidate probe DOES include the model-scoped check (`grep fable` in `tick.ts` finds the
  `scopedVetoPct`/`worstScopedPercent` call sites above) — this is per-account, not per-model-only.

## 6. Janitor's rotator.py (3.4.14, the version this install caches) — Fable-BLIND
- `oauth_rotator/rotator.py:1719-1721`: `def is_near_limit(fh, sd): return (fh>=SWITCH_AT_5H) or
  (sd>=SWITCH_AT_7D)` — **no scoped/model parameter at all.**
- `oauth_rotator/rotator.py:1727-1729`: `def is_safe_alternate(bfh, bsd): return bfh<SAFE_5H and
  bsd<SAFE_7D` — **again, only 5h/7d; no `scoped` argument exists in this function's signature.**
  This is the exact function the server's TS `isSafeAlternate` (item 2 above) was built to
  supersede (TRDD-JI7F1236 lives only on the TS side); the Python CLI never received the port.

## Answer
- **(A)** The server's TS rotator (`tick.ts`) DOES read a per-model (Fable) scoped window, both
  for its own rotate-away decision (`worstScopedPercent(liveData)`, unrestricted) and for vetting
  each candidate target (`scopedVetoPct` + `isSafeAlternate`, `tick.ts:1225-1234`).
- **(B)** It did NOT rotate before the fallback fired because, per its own logged probes, ALL 3
  known accounts (`[REDACTED]`, `ipazia.emasoft`, `emanuele.sabetta`) were genuinely Fable-walled
  (90-97%) at the same time on 2026-09-06 03:02-06:02 — the rotator correctly cycled through and
  scoped-vetoed every one (`tick.ts:1229-1234`), then correctly deferred to the model-fallback
  lane by design (it cannot recover a window spent everywhere). This is NOT a missing signal or a
  disabled subsystem — it is the documented behaviour for "spent on every known account".
- **(C)** The likely reason the HUMAN's manual `rotator.py auto` succeeded where the server
  didn't is that `is_safe_alternate` in the janitor's cached `rotator.py`
  (`oauth_rotator/rotator.py:1727-1729`) is **Fable-blind** — it checks only 5h/7d and would have
  happily selected any account with 5h/7d headroom regardless of its Fable window (or the human
  picked a target after a weekly Fable reset had already occurred on it). The smallest correcting
  change: port `worstScopedPercent`/`scopedVetoPct` + the 3rd `scoped` parameter of TS
  `isSafeAlternate` (`tick.ts:521-524`) into `is_safe_alternate` at `rotator.py:1727`, so the
  CLI's manual `auto` mode cannot silently rotate onto (or credit as "safe") an account that is
  ALSO Fable-walled, which would otherwise let a human's manual rescue mask the same "all
  accounts walled" state the server had already correctly detected.
