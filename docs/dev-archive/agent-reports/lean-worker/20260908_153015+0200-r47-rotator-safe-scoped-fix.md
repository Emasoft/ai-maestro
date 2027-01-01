# R47 — rotator: prefer Fable-headroom rotation over model switch

## Step 0 — measurements

**(a) What does the SCOPED-WALL verdict compare against?**
`scopedWall = isScopedOnlyWall(fh, sd, sc)` (tick.ts:1136), and `isScopedOnlyWall` guards on
`scoped < SCOPED_SWITCH_AT_PCT` (tick.ts:624, before the fix = 90, imported from
`model-fallback.ts`). It does **NOT** read `SWITCH_AT_SCOPED` (=`SWITCH_AT_7D`=97, the tick-local
constant used only inside `isNearLimit`). This matches the incident: it fired at Fable 94 because
the wall's own gate was 90, seven points below the account-side rotate-away trip.

**(b) Does the STUCK path use `isSafeAlternate`?**
Yes. The `stuckSuggestsModelFallback`/all-maxed branch (`scopedWall && best === null`, tick.ts
~1317) is reached only when `candidates` (which becomes `best`) is empty, and every candidate is
filtered through `isSafeAlternate` (tick.ts ~1232) before being pushed to `candidates`. So the
STUCK verdict depends directly on `SAFE_SCOPED`.

**(c) Live env (pm2 24806, `ai-maestro`):** `ps eww -p 24806 | tr ' ' '\n' | grep ROTATOR_` →
no output. `grep -n ROTATOR_ ecosystem.config.js` → no output. No `ROTATOR_*` pin on the running
process or in the ecosystem config.

**(d) Shell env:** `env | grep ROTATOR_` → no output (exit 1). No pin in this shell either, so the
Change-2 neuter (below) is meaningful — nothing overrides `ROTATOR_SCOPED_SWITCH_AT` to mask it.

## The fix

**Change 1** (`lib/oauth-rotator/tick.ts`): `SAFE_SCOPED` is now its own literal, `95`, instead of
aliasing `SAFE_7D` (90). 2-point hysteresis under the 97 rotate-away trip, so a rotation never
lands on an alternate that then trips away on the next tick — and an alternate with Fable
headroom (90-96%) is now accepted instead of vetoed for no reason tied to its own exhaustion
(USER ruling 2026-09-06: prefer rotating over a model switch, which resets the fleet-wide cache).

**Change 2** (`lib/oauth-rotator/model-fallback.ts`): `SCOPED_SWITCH_AT_PCT` default raised from
90 to 97 (`pctEnv('ROTATOR_SCOPED_SWITCH_AT', 97)`). Per step 0(a), the SCOPED-WALL verdict
(`isScopedOnlyWall`) already reads `SCOPED_SWITCH_AT_PCT` — so this one constant move re-aligns
BOTH `isScopedOnlyWall` and `planModelFallback` to the same 97 as the tick's own account-window
rotate-away trip (`SWITCH_AT_SCOPED`/`SWITCH_AT_7D`), closing the "two verdicts, two numbers"
TRDD-IZ6KU37Y trap. Nothing else needed moving.

Stale comments updated in both files to reflect the new numbers/relationship (tick.ts ~106,
~270, ~565, ~1131; model-fallback.ts ~151-162) — none contradicted the fix afterward.

## Tests added (existing files only)

- `tests/unit/oauth-rotator-tick.test.ts`:
  - `isSafeAlternate: SAFE_SCOPED=95 hysteresis — prefer a rotate with Fable headroom over none`
    (94→true, 95→false, 96→false)
  - Rewrote the IZ6KU37Y "walled at 92%" scenario tests (3 of them) to scoped=97 (the new gate)
  - Added `scoped at 92% (below the 97 gate) → NEITHER the wall nor a rotation trips
    (equal-trip invariant)` — the "at 92 neither" half the task named
  - Rewrote `isScopedOnlyWall: 90/90 gates...` → `isScopedOnlyWall: 97 scoped gate / 90
    account-headroom gate...` with values moved to 97/96/92 as appropriate
- `tests/unit/model-fallback.test.ts`:
  - `the default gate is 97 (equal-trip with the rotation side, TRDD-IZ6KU37Y) — 94 and 96 skip,
    no override` (94→skip, 96→skip, 97→act:true), no `scopedThresholdPct` override — pins the
    DEFAULT.

## Neuter runs (each reverted after)

- **Change 1 neuter** (`SAFE_SCOPED` back to 90): **1 red / 108 green** —
  `isSafeAlternate: SAFE_SCOPED=95 hysteresis — prefer a rotate with Fable headroom over none`.
  Restored.
- **Change 2 neuter** (`SCOPED_SWITCH_AT_PCT` default back to 90): **3 red / 106 green** —
  `the default gate is 97 …`, `scoped at 92% (below the 97 gate) → NEITHER …`, `isScopedOnlyWall:
  97 scoped gate / 90 account-headroom gate …`. Restored. Not "0 red" — step 0(d) confirmed no
  env pin was masking it.

## Verification

- `yarn vitest run` on the 5 test files: **Test Files 5 passed (5), Tests 109 passed (109)**
- `yarn tsc --noEmit`: 0 error lines (only the pre-existing `no license field` yarn warning)
- `grep -c "/Users/"` on all 4 edited files: 0
