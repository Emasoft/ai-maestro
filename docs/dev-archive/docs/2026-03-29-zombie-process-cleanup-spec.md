# Zombie Process Cleanup — Specification

## Problem
Claude Code subagents spawned via the Agent tool can outlive their parent session. These zombie processes consume memory (200-1200MB each) and are invisible to the user since they have no tmux session.

## Where to implement
`lib/agent-startup.ts` — runs on server boot alongside `initializeAllAgents()`.

Also add a periodic timer (every 15 min) in the subconscious system, but at the **server level** (not per-agent). Best location: `server.mjs` after initialization, or a new `lib/zombie-cleanup.ts`.

## Algorithm
```
1. List all `claude` processes: `ps aux | grep claude`
2. List all known tmux sessions: `tmux list-sessions`
3. For each claude process:
   a. Extract PID, start time, command args
   b. Check if it belongs to a known tmux session (match --name flag to session name)
   c. If no matching tmux session AND process age > 1 hour → mark as zombie
4. Kill zombie processes with SIGTERM (graceful)
5. Log: "[ZombieCleanup] Killed N zombie process(es), freed ~XMB"
```

## Edge cases
- Don't kill the AI Maestro server process itself (node server.mjs)
- Don't kill MCP server processes (node .../mcp-server/...)
- Don't kill PM2 daemon
- Don't kill health monitors
- Only target `claude` binary processes with --agent or --continue flags
- Grace period: 1 hour minimum (subagents may be legitimately running long tasks)

## Subconscious integration
The subconscious system has per-agent timers (memory, consolidation, messages). Zombie cleanup is server-wide, not per-agent. Options:
1. **Server-level setInterval** in server.mjs (simplest)
2. **Dedicated service** in `services/zombie-cleanup-service.ts` called from startup
3. **Host-hints subscriber** that triggers on server boot + periodically

Recommended: Option 2 — a service with `startZombieCleanup()` called from server.mjs after Next.js is ready.

## Priority
Follow-up PR — not blocking current governance PR.
