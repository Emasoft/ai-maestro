# Session Control Plan — 2026-03-31

## Overview

Add fine-grained session control: richer status colors, Stop/Restart/Approve buttons, restart API, and auto-restart after element changes. The `notificationType` field (`idle_prompt` | `permission_prompt`) already flows from the hook through WebSocket to the dashboard — the UI just ignores it.

## Safe-State Gate

All control operations use this single safety check:
```ts
const isSafeToCommand =
  sessionStatus?.status === 'online' &&
  sessionStatus?.programRunning === true &&
  activityInfo?.notificationType === 'idle_prompt'
```
Claude Code's `idle_prompt` only fires when no subagents are running and no permission prompts are pending.

## 1. Agent Card Status Colors (AgentBadge.tsx)

Extend `getStatusInfo` to accept `notificationType` and `programRunning`:

| State | Color | Pulse | Label | Condition |
|-------|-------|-------|-------|-----------|
| Exited | gray-500 | no | Exited | `programRunning === false` |
| Permission | orange-500 | yes | Permission | `notificationType === 'permission_prompt'` |
| Waiting | amber-500 | yes | Waiting | `notificationType === 'idle_prompt'` |
| Active | green-500 | yes | Active | `activityStatus === 'active'` |
| Idle | green-500 | no | Idle | default online |

Lock icon shown for Permission state. Pass `notificationType` and `programRunning` from AgentList through AgentBadge props.

## 2. Session Control Buttons (AgentProfile.tsx)

3 new buttons alongside existing New/Resume:
- **Stop** (red, Square icon): `/exit`. Enabled only when `isSafeToCommand`.
- **Restart** (orange, RotateCcw icon): POST `/api/sessions/{name}/restart`. Enabled only when `isSafeToCommand`.
- **Approve** (green, CheckCircle icon): sends `y`. Only visible when `permission_prompt`.

## 3. API Endpoints

### POST /api/sessions/{name}/restart
1. Send `/exit`
2. Poll `pane_current_command` every 500ms until shell detected (max 10s)
3. Wait 1s
4. Send `claude <programArgs>`

### POST /api/sessions/{name}/stop
Send `/exit` when session exists.

Both need `getPaneCommand` on the runtime — thin wrapper around `tmux display-message -p`.

## 4. Auto-Restart After Element Changes

### useRestartQueue hook
Manages queue of agents pending restart. Watches `useSessionActivity` — when queued agent hits `idle_prompt`, fires restart API.

### Local scope (AgentProfile)
After plugin toggle/install/uninstall with `--scope local`, queue restart for that agent.

### User scope (Settings)
After global plugin changes, show orange banner: "Restart all agents to apply changes" with "Restart All" button.

## Implementation Order

1. Types + getStatusInfo rewrite
2. AgentStatusIndicator rewrite (parallel with 1)
3. API endpoints (stop, restart)
4. AgentProfile buttons
5. useRestartQueue hook
6. Auto-restart wiring

## Critical Files
- `components/AgentBadge.tsx` — status colors
- `components/AgentProfile.tsx` — buttons
- `components/AgentList.tsx` — pass notificationType/programRunning
- `app/api/sessions/[id]/restart/route.ts` — NEW
- `app/api/sessions/[id]/stop/route.ts` — NEW
- `hooks/useRestartQueue.ts` — NEW
- `services/headless-router.ts` — add restart/stop routes for headless mode
