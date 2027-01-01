# Quick Fix Instructions: WebSocket Proxy - Message Queue & Heartbeat
Generated: 2026-04-09T23:50:00

## Changes Made

Change 1:
- File: `lib/websocket-proxy.mjs`
- Line(s): 51-81 (new lines after edit)
- Change: Added `pendingMessages` array to buffer client messages before worker connection opens; flush on worker `open` event; else-branch queues messages instead of silently dropping them
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: N/A (.mjs file)

Change 2:
- File: `lib/websocket-proxy.mjs`
- Line(s): 64-68, 72, 93, 102
- Change: Added 30s ping heartbeat interval started on worker `open`; cleared in both client `close` and worker `close` handlers to prevent leaks
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: PASS
- Type check: N/A (.mjs file)

## Files Modified
1. `lib/websocket-proxy.mjs` - Added message buffering queue and heartbeat ping interval

## Notes
- `let pingInterval = null` declared at line 72 (after the `open` callback definition at line 55) is safe because the callback executes asynchronously after the synchronous `let` declaration runs.
- No pong timeout added (optional per task spec) -- the WebSocket `close` event will fire if the connection truly dies.
