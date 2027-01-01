# Headless Router — 4 MUST-FIX Parity Bugs Fixed

**Date:** 2026-03-31
**File:** `services/headless-router.ts`

## BUG 1 — sendCommand receives wrong type (was line 690)
- **Before:** `sendCommand(params.id, body)` — passed entire JSON body object as the `command` string parameter
- **After:** Validates `body.command` is a non-empty string, then calls `sendCommand(params.id, body.command, { requireIdle, addNewline })`
- **Reference:** `app/api/sessions/[id]/command/route.ts` lines 35-45

## BUG 2 — checkIdleStatus returns wrong shape (was line 686)
- **Before:** `sendServiceResult(res, await checkIdleStatus(params.id))` — checkIdleStatus returns a plain object, not a ServiceResult, so sendServiceResult sent empty/malformed body
- **After:** Uses `sendJson(res, 200, { success: true, ...data })` with try/catch for error handling
- **Reference:** `app/api/sessions/[id]/command/route.ts` lines 86-95 (GET handler)

## BUG 3 — Stop route missing Ctrl+C and -l flag (was line 700)
- **Before:** Single `tmux send-keys -t "..." '/exit' Enter` — no Ctrl+C prefix, no `-l` literal flag
- **After:** 3-command sequence: `C-c`, then `-l '/exit'`, then `Enter` — matches Next.js stop route exactly
- **Reference:** `app/api/sessions/[id]/stop/route.ts` lines 34-36

## BUG 4 — Restart route missing --name injection + Ctrl+C (was lines 730, 760)
- **Stop portion fix:** Same 3-command Ctrl+C + -l + Enter sequence as BUG 3
- **Relaunch fix:** Added `--name <personaName>` injection logic: resolves persona from `agent.label || agent.name || sessionName`, inserts before `--` divider or at end of args
- **Reference:** `app/api/sessions/[id]/restart/route.ts` lines 81-127
