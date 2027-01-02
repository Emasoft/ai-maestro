// NT-031: This file dynamically imports .ts files (e.g., lib/agent-runtime.ts,
// lib/agent.ts, lib/governance-request-registry.ts, services/headless-router.ts).
// These imports rely on tsx or Next.js runtime transpilation. Running this file
// with plain `node` (without tsx) will fail. In full mode Next.js provides the
// transpiler; in headless mode `tsx server.mjs` must be used.
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import WebSocket from 'ws'
import pty from 'node-pty'
import os from 'os'
import fs from 'fs'
import path from 'path'
import util from 'util'
import { renderRedacted, formatCrashEntry } from './lib/redact-secrets.mjs'
import { PEER_ADDR_HEADER } from './lib/peer-address.mjs'
import { lockDownLogsDir } from './lib/log-permissions.mjs'
import { getHostById, isSelf } from './lib/hosts-config-server.mjs'
import { statePath } from './lib/ecosystem-state-paths.mjs'
import { hostHints } from './lib/host-hints-server.mjs'
import { getOrCreateBuffer } from './lib/cerebellum/session-bridge.mjs'
import { validateSessionCookie } from './lib/session-validate-server.mjs'
import { createAnalyticsProxy, checkAnalyticsUpstream } from './lib/analytics-proxy.mjs'
import { isAllowedSource, detectTailscaleIPv4 } from './lib/tailscale-detect.mjs'
import {
  sessionActivity,
  terminalSessions,
  statusSubscribers,
  companionClients,
  panelClients,
  pushPanelFeedback,
  broadcastStatusUpdate,
  setOnStatusUpdateCallback
} from './services/shared-state-bridge.mjs'

// Guard against concurrent PTY spawns for the same session name.
// When two WebSocket clients connect simultaneously for the same session,
// both can pass the `!sessionState` check before either registers in
// terminalSessions. This Set tracks session names with an in-progress
// PTY spawn so the second caller waits instead of spawning a duplicate.
const ptySpawnLocks = new Set()

// =============================================================================
// GLOBAL ERROR HANDLERS - Must be first to catch all errors
// =============================================================================
// These handlers prevent the server from crashing on unhandled errors.
// On Ubuntu 24.04 and other Linux systems, native modules (node-pty, cozo-node)
// can occasionally throw errors that would otherwise crash the process.

process.on('uncaughtException', (error, origin) => {
  console.error(`[CRASH-GUARD] Uncaught exception from ${origin}:`)
  // TRDD-X5MVYUTO: an execFile error embeds its argv; scrub known secret shapes before both sinks (console -> pm2-error.log, crash.log)
  // renderRedacted never throws: an exception inside this listener is fatal (exit 7)
  console.error(renderRedacted(error, util.inspect))

  // Log to file for debugging
  const timestamp = new Date().toISOString()
  const logEntry = formatCrashEntry(`[${timestamp}] Uncaught exception (${origin}):`, error)

  try {
    // TRDD-X5MVYUTO: process.cwd() throws ENOENT when the working directory was deleted, so it is resolved inside the try
    const logsDir = path.join(process.cwd(), 'logs')
    const crashLogPath = path.join(logsDir, 'crash.log')
    // TRDD-X5MVYUTO: mkdir lives inside the try because a throw inside an uncaughtException listener is fatal (exit 7)
    if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true, mode: 0o700 })
    // TRDD-X5MVYUTO: mode applies only when the file is created; the startup lockdown covers an existing one
    fs.appendFileSync(crashLogPath, logEntry, { mode: 0o600 })
  } catch (fsError) {
    // TRDD-X5MVYUTO: fail loud without risking a throw: a fixed string plus the errno code, never the message (the code carries no secret)
    console.error('[CRASH-GUARD] crash.log write failed:', fsError?.code ?? 'unknown')
  }

  // Don't exit - allow the server to continue running
  // Only exit for truly fatal errors
  // TRDD-X5MVYUTO: `throw null` / `throw undefined` makes `error.code` a TypeError inside the listener, which is fatal (exit 7); optional chaining keeps it non-throwing
  if (error?.code === 'EADDRINUSE' || error?.code === 'EACCES') {
    console.error('[CRASH-GUARD] Fatal error, exiting...')
    process.exit(1)
  }
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('[CRASH-GUARD] Unhandled promise rejection:')
  // TRDD-X5MVYUTO: a rejection reason can embed an execFile argv; scrub known secret shapes before both sinks
  console.error('Reason:', renderRedacted(reason, util.inspect))

  // Log to file for debugging
  // MF-015: Ensure logs directory exists before writing (same guard as uncaughtException)
  const timestamp = new Date().toISOString()
  const logEntry = formatCrashEntry(`[${timestamp}] Unhandled rejection:`, reason)

  try {
    // TRDD-X5MVYUTO: process.cwd() throws ENOENT when the working directory was deleted, so it is resolved inside the try
    const logsDir = path.join(process.cwd(), 'logs')
    const crashLogPath = path.join(logsDir, 'crash.log')
    // TRDD-X5MVYUTO: mkdir lives inside the try because a throw inside an unhandledRejection listener would be re-raised as an uncaught exception
    if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true, mode: 0o700 })
    // TRDD-X5MVYUTO: mode applies only when the file is created; the startup lockdown covers an existing one
    fs.appendFileSync(crashLogPath, logEntry, { mode: 0o600 })
  } catch (fsError) {
    // TRDD-X5MVYUTO: fail loud without risking a throw: a fixed string plus the errno code, never the message (the code carries no secret)
    console.error('[CRASH-GUARD] crash.log write failed:', fsError?.code ?? 'unknown')
  }

  // Don't exit - allow the server to continue running
})

// Catch SIGPIPE errors (common on Linux when clients disconnect abruptly)
process.on('SIGPIPE', () => {
  console.log('[CRASH-GUARD] SIGPIPE received (client disconnected), ignoring')
})

// =============================================================================

// TRDD-7IJ08EUV: the boot-time call to assertDevModeAbsentInProduction was removed here
// per the owner's ruling (2026-09-24, `## Approval log`): a dev-mode login token normally
// requires passing the passkey check to mint, and agents need one to drive this server's
// UI while development is under way — though a governance.json hand-written outside that
// flow can self-mint one (the card's own Findings). The check stays in lib/dev-mode-token.ts
// for re-wiring once development ends.

const dev = process.env.NODE_ENV !== 'production'
const hostname = process.env.HOSTNAME || '127.0.0.1' // Primary bind address (localhost-only by default)
const port = parseInt(process.env.PORT || '23000', 10)
// Settings → Analytics reverse proxy (lib/analytics-proxy.mjs). Derived from PORT rather than
// read from its own env var: one knob to move, and no second name an inherited environment
// could point somewhere else (TRDD-CC9PY337 — a var that redirects what renders inside an
// ai-maestro page does not get to exist).
const ANALYTICS_PROXY_PORT = port + 1

// Auto-detect Tailscale IP for VPN access (iPad, mobile, remote hosts).
//
// The detection and the source filter now live in lib/tailscale-detect.mjs so
// they can be imported and TESTED — inline here, nothing could reach
// isAllowedSource(), the one function standing between the LAN and this server,
// and no test covered it. See that file's header for the full reasoning; the
// SRV-MIN-01/02 notes moved there with the code.
const { execSync: execSyncBind } = await import('child_process')
const tsDetect = detectTailscaleIPv4((cmd) =>
  execSyncBind(cmd, { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'pipe'] })
)
const tailscaleIp = tsDetect.ip
if (tsDetect.message) {
  // "not installed" is an ordinary local-only setup; anything else means
  // Tailscale is present but not usable, which the operator should act on.
  if (tsDetect.state === 'not-installed') console.log(`[SECURITY] ${tsDetect.message}`)
  else console.warn(`[SECURITY] ${tsDetect.message}`)
}

// Server mode: 'full' (default) = Next.js + UI, 'headless' = API-only (no Next.js)
const MAESTRO_MODE = process.env.MAESTRO_MODE || 'full'

// Global logging master switch - set ENABLE_LOGGING=true to enable all logging
const globalLoggingEnabled = process.env.ENABLE_LOGGING === 'true'

// Session state management
// sessionActivity, terminalSessions, statusSubscribers, companionClients, broadcastStatusUpdate
// are imported from shared-state-bridge.mjs (backed by globalThis._sharedState)
const idleTimers = new Map() // sessionName -> { timer, wasActive }

// Auto-continue timers: when an agent is waiting at prompt for too long, auto-send "continue"
const autoContinueTimers = new Map() // sessionName -> { timer, startedAt }
const AUTO_CONTINUE_DEFAULT_MS = 4 * 60 * 1000 // 4 minutes default

// Idle threshold in milliseconds (30 seconds)
const IDLE_THRESHOLD_MS = 30 * 1000

// PTY cleanup grace period (30 seconds)
const PTY_CLEANUP_GRACE_MS = 30 * 1000

// Periodic orphaned PTY cleanup interval (5 minutes)
const ORPHAN_CLEANUP_INTERVAL_MS = 5 * 60 * 1000

/**
 * Safely kill a PTY process
 * Based on node-pty best practices from GitHub issues #333, #382
 *
 * Key learnings:
 * - Use ptyProcess.kill() first (not process.kill)
 * - Wrap in try-catch because killing already-dead process throws
 * - Use SIGKILL as fallback after timeout
 * - Process group kill (-pid) is unreliable with node-pty
 *
 * @returns true if kill was attempted, false if process was already dead
 */
function killPtyProcess(ptyProcess, sessionName, alreadyExited = false) {
  if (!ptyProcess) {
    return false
  }

  // If process already exited via onExit, don't try to kill again
  if (alreadyExited) {
    console.log(`[PTY] Skipping kill for ${sessionName} - already exited`)
    return true
  }

  const pid = ptyProcess.pid
  if (!pid) {
    return false
  }

  console.log(`[PTY] Killing PTY for ${sessionName} (pid: ${pid})`)

  // Method 1: Use node-pty's kill() - recommended approach
  // This properly handles the underlying PTY cleanup
  try {
    ptyProcess.kill()
    console.log(`[PTY] Sent SIGTERM to ${sessionName} via ptyProcess.kill()`)
  } catch (e) {
    // Process might already be dead - this is expected
    console.log(`[PTY] ptyProcess.kill() failed for ${sessionName}: ${e.message}`)
  }

  // Schedule a SIGKILL as a fallback if SIGTERM didn't work
  // This ensures we don't leave zombie processes
  setTimeout(() => {
    try {
      // Check if process still exists (signal 0 just checks existence)
      process.kill(pid, 0)
      // Still alive after 3 seconds, force kill
      console.log(`[PTY] Force killing ${sessionName} (pid: ${pid}) - SIGTERM didn't work`)
      try {
        ptyProcess.kill('SIGKILL')
      } catch (e) {
        // Fallback to process.kill if ptyProcess.kill fails
        try { process.kill(pid, 'SIGKILL') } catch (e2) {}
      }
    } catch (e) {
      // Process doesn't exist anymore - good!
    }
  }, 3000)

  return true
}

/**
 * Clean up a session's PTY and resources
 * Called when last client disconnects, on error, or when PTY exits
 *
 * @param sessionName - Name of the session
 * @param sessionState - Session state object (optional, will lookup if null)
 * @param reason - Reason for cleanup (for logging)
 * @param ptyAlreadyExited - If true, PTY has already exited (don't try to kill)
 */
function cleanupSession(sessionName, sessionState, reason = 'unknown', ptyAlreadyExited = false) {
  if (!sessionState) {
    sessionState = terminalSessions.get(sessionName)
  }
  if (!sessionState) {
    return
  }

  // Prevent double cleanup
  if (sessionState.cleanedUp) {
    console.log(`[PTY] Session ${sessionName} already cleaned up, skipping`)
    return
  }
  sessionState.cleanedUp = true

  console.log(`[PTY] Cleaning up session ${sessionName} (reason: ${reason}, ptyExited: ${ptyAlreadyExited})`)

  // Clear any pending cleanup timer
  if (sessionState.cleanupTimer) {
    clearTimeout(sessionState.cleanupTimer)
    sessionState.cleanupTimer = null
  }

  // Close log stream
  if (sessionState.logStream) {
    try {
      sessionState.logStream.end()
    } catch (e) {
      // Ignore
    }
  }

  // Kill the PTY process (skip if it already exited)
  if (sessionState.ptyProcess) {
    killPtyProcess(sessionState.ptyProcess, sessionName, ptyAlreadyExited)
  }

  // Close all remaining client connections
  if (sessionState.clients) {
    sessionState.clients.forEach((client) => {
      try {
        if (client.readyState === 1) { // WebSocket.OPEN
          client.close(1000, 'Session cleaned up')
        }
      } catch (e) {
        // Ignore close errors
      }
    })
    sessionState.clients.clear()
  }

  // Release cerebellum terminal buffer to prevent memory leaks.
  // Null the reference rather than awaiting — cleanupSession may be called
  // from synchronous contexts (e.g. graceful shutdown forEach).
  if (sessionState.terminalBuffer) {
    sessionState.terminalBuffer.listeners?.clear?.()
    sessionState.terminalBuffer = null
  }

  // Remove from terminal sessions map
  terminalSessions.delete(sessionName)

  // Clean up activity tracking
  sessionActivity.delete(sessionName)
  const idleTimer = idleTimers.get(sessionName)
  if (idleTimer?.timer) {
    clearTimeout(idleTimer.timer)
  }
  idleTimers.delete(sessionName)

  console.log(`[PTY] Session ${sessionName} cleaned up. Active sessions: ${terminalSessions.size}`)
}

/**
 * Handle client removal from a session
 * Schedules cleanup if no clients remain
 */
function handleClientDisconnect(ws, sessionName, sessionState, reason = 'close') {
  if (!sessionState) return

  // Remove this client
  sessionState.clients.delete(ws)

  console.log(`[PTY] Client disconnected from ${sessionName} (${reason}). Remaining clients: ${sessionState.clients.size}`)

  // If no clients remain, schedule cleanup
  if (sessionState.clients.size === 0) {
    console.log(`[PTY] Last client disconnected from ${sessionName}, scheduling cleanup in ${PTY_CLEANUP_GRACE_MS / 1000}s`)

    // Clear any existing cleanup timer
    if (sessionState.cleanupTimer) {
      clearTimeout(sessionState.cleanupTimer)
    }

    // Schedule cleanup after grace period
    sessionState.cleanupTimer = setTimeout(() => {
      // Double-check no clients reconnected
      if (sessionState.clients.size === 0) {
        cleanupSession(sessionName, sessionState, 'no_clients_after_grace_period')
      }
    }, PTY_CLEANUP_GRACE_MS)
  }
}

/**
 * Periodic cleanup of orphaned sessions
 * Runs every ORPHAN_CLEANUP_INTERVAL_MS to catch any leaked PTYs
 */
function startOrphanedPtyCleanup() {
  setInterval(() => {
    let orphanedCount = 0

    terminalSessions.forEach((sessionState, sessionName) => {
      // Skip if already cleaned up or being cleaned up
      if (sessionState.cleanedUp) {
        return
      }

      // Check for sessions with no clients and no pending cleanup timer
      // These are orphaned - they have a PTY but no way to clean it up
      if (sessionState.clients.size === 0 && !sessionState.cleanupTimer) {
        console.log(`[PTY] Found orphaned session: ${sessionName}`)
        cleanupSession(sessionName, sessionState, 'orphan_cleanup', false)
        orphanedCount++
      }
    })

    if (orphanedCount > 0) {
      console.log(`[PTY] Cleaned up ${orphanedCount} orphaned session(s). Active: ${terminalSessions.size}`)
    }
  }, ORPHAN_CLEANUP_INTERVAL_MS)

  console.log(`[PTY] Orphaned PTY cleanup scheduled every ${ORPHAN_CLEANUP_INTERVAL_MS / 1000}s`)
}

/**
 * Get agentId for a session
 *
 * Session names follow the pattern: agentId@hostId (like email)
 * - For local sessions: the session name IS the agentId (e.g., "my-agent")
 * - For structured sessions: "my-agent@local" or "my-agent@remote1"
 *
 * We verify the agent exists by checking if its database directory exists.
 */
function getAgentIdForSession(sessionName) {
  try {
    // Parse session name to extract agentId
    // Format: agentId@hostId or just agentId for legacy
    const atIndex = sessionName.indexOf('@')
    const agentId = atIndex > 0 ? sessionName.substring(0, atIndex) : sessionName

    // Verify the agent database directory exists
    const agentDbPath = statePath('agents', agentId)
    if (fs.existsSync(agentDbPath) && fs.statSync(agentDbPath).isDirectory()) {
      return agentId
    }
  } catch {
    // Agent directory doesn't exist or error accessing it
  }
  return null
}

/**
 * Track session activity and detect idle transitions
 * Sends host hints to agents when session goes idle
 */
function trackSessionActivity(sessionName) {
  const now = Date.now()
  const previousActivity = sessionActivity.get(sessionName)
  const previousState = idleTimers.get(sessionName)

  // Update activity timestamp
  sessionActivity.set(sessionName, now)

  // Clear existing idle timer
  if (previousState?.timer) {
    clearTimeout(previousState.timer)
  }

  // Schedule idle transition check
  const timer = setTimeout(() => {
    // Check if still idle (no new activity since timer was set)
    const currentActivity = sessionActivity.get(sessionName)
    if (currentActivity && now === currentActivity) {
      // Session went idle - notify agent via host hints
      const agentId = getAgentIdForSession(sessionName)
      if (agentId) {
        console.log(`[IdleDetect] Session ${sessionName} went idle, notifying agent ${agentId.substring(0, 8)}`)
        hostHints.notifyIdleTransition(agentId)
      }
    }
    // Update state to reflect idle
    idleTimers.set(sessionName, { timer: null, wasActive: false })
  }, IDLE_THRESHOLD_MS)

  // Update idle timer state
  idleTimers.set(sessionName, { timer, wasActive: true })
}

/**
 * Auto-continue: keeps Claude sessions alive by sending "continue" when idle.
 *
 * REQUIRES: Agent must have --dangerously-skip-permissions in programArgs.
 * This eliminates permission prompts entirely, so the only remaining
 * interruptions are choice menus — handled by sending Escape first.
 *
 * Sequence on idle timeout:
 *   1. Send Escape (dismiss any choice menu / question if present)
 *   2. Wait 500ms for prompt to stabilize
 *   3. Send "continue" + Enter
 *
 * This loop repeats indefinitely, keeping the context cache warm
 * and avoiding massive token reprocessing costs on resume.
 */
function startAutoContinueTimer(sessionName, delayMs) {
  // Cancel any existing timer for this session
  cancelAutoContinueTimer(sessionName)

  const timer = setTimeout(async () => {
    autoContinueTimers.delete(sessionName)
    try {
      // Defense-in-depth: re-validate sessionName before execSync (original validation was at WS connect time)
      if (!/^[a-zA-Z0-9_@.-]+$/.test(sessionName)) return
      const { getAgentBySession } = await import('./lib/agent-registry.ts')
      const agent = getAgentBySession(sessionName)
      if (!agent?.preferences?.autoContinue) return // preference was toggled off

      // SAFETY: require --dangerously-skip-permissions to avoid permission prompt interference
      // Split into array and check exact match to prevent partial-match bypasses
      // (e.g. '--not-dangerously-skip-permissions' must NOT pass)
      const argsArray = (agent.programArgs || '').split(/\s+/).filter(Boolean)
      if (!argsArray.includes('--dangerously-skip-permissions')) {
        console.log(`[AutoContinue] ${sessionName}: skipped — missing --dangerously-skip-permissions`)
        return
      }

      // Re-check the hook state before sending. ONE resolver (lib/chat-state-path): the hook's
      // own index, never a mirrored hash — the md5 mirror that lived here opened a file that has
      // not existed since the hook went sha256 (2026-05-08), so this re-check always took the
      // "no state file" branch below, i.e. auto-continue stood down on every agent running a sha256 hook
      // (the path mismatch was measured 2026-08-19; the stand-down is its consequence in the code).
      const { chatStateFileFor } = await import('./lib/chat-state-path.ts')
      const stateFile = chatStateFileFor(agent.workingDirectory || '')

      if (fs.existsSync(stateFile)) {
        const state = JSON.parse(fs.readFileSync(stateFile, 'utf-8'))
        // Only proceed if waiting_for_input (any notification type — Escape handles menus)
        if (state.status !== 'waiting_for_input') {
          console.log(`[AutoContinue] ${sessionName}: skipped — state=${state.status}`)
          return
        }
      } else {
        return // no state file means we can't confirm it's safe
      }

      // SRV-MAJOR-04 fix (2026-05-04) — replace execSync with the async
      // execFile + Promise wrapper. execSync blocks the Node event loop
      // for the duration of the tmux send-keys command (typically a few
      // ms but can stack with many concurrent sessions). execFile with
      // an explicit argv bypasses the shell entirely, so even if the
      // sessionName regex were ever loosened the only consequence is
      // tmux receiving a literal arg — no shell injection possible.
      const { execFile } = await import('child_process')
      const { promisify } = await import('util')
      const execFileAsync = promisify(execFile)

      // Step 1: Send Escape to dismiss any choice menu or question
      try {
        await execFileAsync(
          'tmux',
          ['send-keys', '-t', sessionName, 'Escape'],
          { timeout: 5000 }
        )
      } catch (escErr) {
        // Treat as non-fatal — tmux may already be at idle prompt
        console.log(`[AutoContinue] ${sessionName}: Escape send failed (non-fatal): ${escErr.message}`)
      }

      // Step 2: Wait 500ms for prompt to stabilize after Escape
      await new Promise(resolve => setTimeout(resolve, 500))

      // Step 3: Send "continue" + Enter (one execFile call so the two
      // keystrokes land in the same tmux command — preserves prior
      // ordering semantics).
      await execFileAsync(
        'tmux',
        ['send-keys', '-t', sessionName, 'continue', 'Enter'],
        { timeout: 5000 }
      )
      console.log(`[AutoContinue] ${sessionName}: sent Escape + "continue" after ${delayMs / 1000}s idle`)
    } catch (err) {
      console.error(`[AutoContinue] ${sessionName}: failed —`, err.message)
    }
  }, delayMs)

  autoContinueTimers.set(sessionName, { timer, startedAt: Date.now() })
}

function cancelAutoContinueTimer(sessionName) {
  const existing = autoContinueTimers.get(sessionName)
  if (existing?.timer) {
    clearTimeout(existing.timer)
    autoContinueTimers.delete(sessionName)
  }
}

/**
 * Called when a session's activity status changes.
 * Manages auto-continue timers based on waiting/idle state.
 * Triggers on both idle_prompt and permission_prompt (Escape handles menus).
 */
async function checkAutoContinue(sessionName, status, hookStatus, notificationType) {
  // Start timer when waiting for input (any notification type)
  if (status === 'waiting') {
    try {
      const { getAgentBySession } = await import('./lib/agent-registry.ts')
      const agent = getAgentBySession(sessionName)
      if (agent?.preferences?.autoContinue) {
        const delay = agent.preferences.autoContinueDelayMs || AUTO_CONTINUE_DEFAULT_MS
        // Don't restart timer if one is already running for this session
        if (!autoContinueTimers.has(sessionName)) {
          startAutoContinueTimer(sessionName, delay)
          console.log(`[AutoContinue] ${sessionName}: timer started (${delay / 1000}s, notification=${notificationType})`)
        }
      }
    } catch {
      // Agent registry not available yet during startup
    }
  } else if (status === 'active') {
    // Agent became active — cancel timer (it's working again)
    if (autoContinueTimers.has(sessionName)) {
      cancelAutoContinueTimer(sessionName)
      console.log(`[AutoContinue] ${sessionName}: timer cancelled (active)`)
    }
  }
  // Note: 'idle' status does NOT cancel — agent may just be between output chunks
}

// Create logs directory (0700) and make existing log files 0600 — logs can carry secrets (TRDD-X5MVYUTO)
const logsDir = path.join(process.cwd(), 'logs')
lockDownLogsDir(logsDir)

// statusSubscribers, broadcastStatusUpdate imported from shared-state-bridge.mjs

// Register auto-continue callback to fire on every status broadcast
setOnStatusUpdateCallback((sessionName, status, hookStatus, notificationType) => {
  checkAutoContinue(sessionName, status, hookStatus, notificationType)
})

/**
 * Start the HTTP server with the given request handler.
 * All WebSocket servers, PTY handling, startup tasks, and graceful shutdown
 * are shared between full and headless modes.
 */
async function startServer(handleRequest) {
  const server = createServer(async (req, res) => {
    try {
      // ── TRUSTED PEER ADDRESS (TRDD-P7XKV3N9) ──────────────────────────────
      // The ONLY place in the process that can see the real TCP peer. Route
      // handlers get a `Request`, not a socket, so anything downstream that
      // needs the caller's address has to read a header — and every header a
      // client can set, a client can FORGE. `x-forwarded-for` / `x-real-ip` are
      // attacker-controlled: a phone on the VPN can send
      // `X-Forwarded-For: 127.0.0.1` and defeat any naive loopback check.
      //
      // So: DELETE any inbound copy of our header (a client must never be able
      // to supply it), then stamp it from the socket. Downstream code reads
      // ONLY this header and never x-forwarded-for for a security decision.
      //
      // We are not behind a proxy — the bind is localhost + Tailscale direct
      // (see isAllowedSource) — so the socket address IS the client address.
      delete req.headers[PEER_ADDR_HEADER]
      req.headers[PEER_ADDR_HEADER] = req.socket?.remoteAddress ?? ''

      // Use the WHATWG URL API instead of the deprecated url.parse().
      // Construct a Next.js-compatible { pathname, query } object so that both
      // the internal endpoint check and app.getRequestHandler() work correctly.
      const _url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
      const parsedUrl = {
        pathname: _url.pathname,
        query: Object.fromEntries(_url.searchParams),
        search: _url.search,
        href: _url.href
      }

      // Internal endpoint for PTY debug info - served directly from server.mjs
      // This allows access to the in-memory sessions map.
      //
      // SRV-CRIT-01 fix (2026-05-04): require a credential (session cookie OR
      // bearer token). The endpoint is bypassed by Next.js middleware because
      // it's handled here in server.mjs before req hand-off, so we replicate
      // the same credential check inline. The session COOKIE is now deep-validated
      // (#3, 2026-06-21) against the shared in-memory store (globalThis.__aiMaestroSessionsMap)
      // so a forged aim_session value can no longer pass; the BEARER stays a presence
      // check because the bearer tokens (one-shot AID tokens, JWTs) must be validated
      // downstream where their consumption/crypto semantics live — deep-validating
      // them at this pre-handshake gate would consume a one-shot token before its
      // real consumer runs.
      if (parsedUrl.pathname === '/api/internal/pty-sessions') {
        const cookieHdr = req.headers.cookie || ''
        const authHdr = req.headers.authorization || ''
        const hasSessionCookie = validateSessionCookie(cookieHdr)
        const hasBearer = /^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{10,}$/.test(authHdr.trim())
        if (!hasSessionCookie && !hasBearer) {
          res.statusCode = 401
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Authentication required' }))
          return
        }
        res.setHeader('Content-Type', 'application/json')
        const sessionInfo = []
        terminalSessions.forEach((state, name) => {
          sessionInfo.push({
            name,
            clients: state.clients?.size || 0,
            hasPty: !!state.ptyProcess,
            pid: state.ptyProcess?.pid || null,
            hasCleanupTimer: !!state.cleanupTimer,
            lastActivity: sessionActivity.get(name) || null
          })
        })
        res.end(JSON.stringify({
          activeSessions: terminalSessions.size,
          sessions: sessionInfo,
          timestamp: new Date().toISOString()
        }))
        return
      }

      // Analytics panel liveness — served directly here (both modes, same process as the
      // reverse proxy) so the Settings UI can health-check AgentlensPro SAME-ORIGIN. It used to
      // fetch the proxy on the next port, but that cross-ORIGIN request is blocked by CORS /
      // Safari tracking-prevention / ad-privacy extensions in some browsers, so the panel falsely
      // read "isn't running" while AgentlensPro was up. A same-origin question the server answers
      // by checking loopback :3000 has none of that fragility. Same session-cookie gate as above.
      if (parsedUrl.pathname === '/api/analytics/status') {
        if (!validateSessionCookie(req.headers.cookie || '')) {
          res.statusCode = 401
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Authentication required' }))
          return
        }
        const status = await checkAnalyticsUpstream()
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(status))
        return
      }

      await handleRequest(req, res, parsedUrl)
    } catch (err) {
      console.error('Error handling request:', err)
      res.statusCode = 500
      res.end('Internal server error')
    }
  })

  // WebSocket server for terminal connections
  const wss = new WebSocketServer({ noServer: true })

  // Handle remote worker connections (proxy WebSocket to remote host)
  // With retry logic for flaky networks
  function handleRemoteWorker(clientWs, sessionName, workerUrl) {
    const MAX_RETRIES = 5
    const RETRY_DELAYS = [500, 1000, 2000, 3000, 5000] // Exponential backoff
    let retryCount = 0
    let workerWs = null
    let clientClosed = false

    // Build WebSocket URL for remote worker
    const workerWsUrl = `${workerUrl}/term?name=${encodeURIComponent(sessionName)}`
      .replace(/^http:/, 'ws:')
      .replace(/^https:/, 'wss:')

    // Send status message to client
    function sendStatus(message, type = 'info') {
      if (clientWs.readyState === 1) {
        try {
          clientWs.send(JSON.stringify({ type: 'status', message, statusType: type }))
        } catch (e) {
          // Ignore send errors
        }
      }
    }

    // Attempt connection with retry
    function attemptConnection() {
      if (clientClosed) {
        console.log(`🌐 [REMOTE] Client closed, aborting connection to ${sessionName}`)
        return
      }

      if (retryCount > 0) {
        console.log(`🌐 [REMOTE] Retry ${retryCount}/${MAX_RETRIES} connecting to ${workerUrl}`)
        sendStatus(`Retrying connection (${retryCount}/${MAX_RETRIES})...`, 'warning')
      } else {
        console.log(`🌐 [REMOTE] Connecting to remote worker: ${workerUrl}`)
        sendStatus('Connecting to remote host...', 'info')
      }

      workerWs = new WebSocket(workerWsUrl)

      // Set connection timeout
      const connectionTimeout = setTimeout(() => {
        if (workerWs.readyState === WebSocket.CONNECTING) {
          console.log(`🌐 [REMOTE] Connection timeout for ${sessionName}`)
          workerWs.terminate()
        }
      }, 10000) // 10 second timeout

      workerWs.on('open', () => {
        clearTimeout(connectionTimeout)
        console.log(`🌐 [REMOTE] Connected to ${sessionName} at ${workerUrl}`)
        sendStatus('Connected to remote host', 'success')

        // Reset retry count on successful connection
        retryCount = 0

        // Track activity for remote sessions
        sessionActivity.set(sessionName, Date.now())

        // Remove stale listeners from previous retry attempts to avoid duplicates.
        // MF-016: Only remove client listeners added inside the 'open' handler (message
        // proxying and per-connection close/error). The early-close handler registered
        // outside attemptConnection() is re-established immediately after clearing to
        // prevent a gap where client disconnection would go unhandled.
        clientWs.removeAllListeners('message')
        clientWs.removeAllListeners('close')
        clientWs.removeAllListeners('error')

        // MF-016: Re-register client close and error handlers immediately after
        // clearing to prevent any gap where client disconnection goes unhandled.
        // These replace both the early-close handler (registered outside
        // attemptConnection) and the previous per-connection handlers.
        clientWs.on('close', () => {
          clientClosed = true
          console.log(`🌐 [REMOTE] Client disconnected from ${sessionName}`)
          if (workerWs && workerWs.readyState === WebSocket.OPEN) {
            workerWs.close()
          }
        })

        clientWs.on('error', (error) => {
          clientClosed = true
          console.error(`🌐 [REMOTE] Client error for ${sessionName}:`, error.message)
          if (workerWs && workerWs.readyState === WebSocket.OPEN) {
            workerWs.close()
          }
        })

        // Proxy messages: browser → remote worker
        clientWs.on('message', (data) => {
          if (workerWs.readyState === WebSocket.OPEN) {
            workerWs.send(data)
          }
        })

        // Proxy messages: remote worker → browser
        workerWs.on('message', (data) => {
          // Convert Buffer to string if needed
          const dataStr = typeof data === 'string' ? data : data.toString('utf8')

          if (clientWs.readyState === 1) { // WebSocket.OPEN
            // Send as string (browser expects string)
            clientWs.send(dataStr)

            // Track activity when worker sends data
            if (dataStr.length >= 3) {
              sessionActivity.set(sessionName, Date.now())
            }
          }
        })

        // Handle remote worker disconnection
        workerWs.on('close', (code, reason) => {
          console.log(`🌐 [REMOTE] Worker disconnected: ${sessionName} (${code}: ${reason})`)
          if (clientWs.readyState === 1) {
            clientWs.close(1000, 'Remote worker disconnected')
          }
        })

        workerWs.on('error', (error) => {
          console.error(`🌐 [REMOTE] Error from ${sessionName}:`, error.message)
          if (clientWs.readyState === 1) {
            clientWs.close(1011, 'Remote worker error')
          }
        })

        // Client close/error handlers are registered immediately after
        // removeAllListeners above (MF-016) -- no duplicate registration needed here.
      })

      workerWs.on('error', (error) => {
        clearTimeout(connectionTimeout)
        console.error(`🌐 [REMOTE] Failed to connect to ${workerUrl}:`, error.message)

        // Retry if we haven't exceeded max retries
        if (retryCount < MAX_RETRIES && !clientClosed) {
          const delay = RETRY_DELAYS[retryCount] || RETRY_DELAYS[RETRY_DELAYS.length - 1]
          retryCount++
          sendStatus(`Connection failed, retrying in ${delay / 1000}s...`, 'warning')
          setTimeout(attemptConnection, delay)
        } else {
          const errorMsg = retryCount >= MAX_RETRIES
            ? `Cannot connect after ${MAX_RETRIES} retries - network may be unstable`
            : `Cannot connect to remote worker: ${error.message}`
          console.error(`🌐 [REMOTE] Giving up on ${sessionName}: ${errorMsg}`)
          sendStatus(errorMsg, 'error')
          if (clientWs.readyState === 1) {
            // Use code 4000 to signal permanent failure - client should NOT retry
            clientWs.close(4000, errorMsg)
          }
        }
      })
    }

    // Handle early client disconnection
    clientWs.on('close', () => {
      clientClosed = true
      if (workerWs && workerWs.readyState === WebSocket.CONNECTING) {
        workerWs.terminate()
      }
    })

    // Start connection attempt
    attemptConnection()
  }

  // NOTE: Container agent handling removed - not yet implemented
  // Future: Add handleContainerAgent() when cloud deployment is supported

  // WebSocket server for AMP real-time delivery (/v1/ws)
  const ampWss = new WebSocketServer({ noServer: true })

  ampWss.on('connection', async (ws) => {
    try {
      // Dynamically import the AMP WebSocket handler (compiled from TypeScript)
      const { handleAMPWebSocket } = await import('./lib/amp-websocket.ts')
      handleAMPWebSocket(ws)
    } catch (err) {
      console.error('[AMP-WS] Failed to load handler:', err)
      ws.close(1011, 'Internal error')
    }
  })

  // WebSocket server for status updates
  const statusWss = new WebSocketServer({ noServer: true })

  statusWss.on('connection', async (ws) => {
    console.log('[STATUS-WS] Client connected')
    statusSubscribers.add(ws)

    // Send current status to new subscriber (including hook states).
    // NT-034: This uses a loopback HTTP request to self. Ideally we would call
    // the handler function directly, but the session activity endpoint lives in
    // a Next.js API route that is only accessible via HTTP. The fallback below
    // handles the case where the loopback fetch fails (e.g., during startup).
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/sessions/activity`)
      const data = await response.json()
      ws.send(JSON.stringify({ type: 'initial_status', activity: data.activity || {} }))
    } catch (err) {
      console.error('[STATUS-WS] Failed to fetch initial status:', err)
      // Fallback to basic activity
      const currentStatus = {}
      sessionActivity.forEach((timestamp, sessionName) => {
        currentStatus[sessionName] = {
          lastActivity: new Date(timestamp).toISOString(),
          status: (Date.now() - timestamp) / 1000 > 3 ? 'idle' : 'active'
        }
      })
      ws.send(JSON.stringify({ type: 'initial_status', activity: currentStatus }))
    }

    ws.on('close', () => {
      console.log('[STATUS-WS] Client disconnected')
      statusSubscribers.delete(ws)
    })

    ws.on('error', (err) => {
      console.error('[STATUS-WS] Error:', err)
      statusSubscribers.delete(ws)
    })
  })

  // WebSocket server for companion speech events (/companion-ws)
  const companionWss = new WebSocketServer({ noServer: true })

  // companionClients imported from shared-state-bridge.mjs

  companionWss.on('connection', async (ws, query) => {
    const agentId = query.agent
    if (!agentId || typeof agentId !== 'string') {
      ws.close(1008, 'agent parameter required')
      return
    }

    console.log(`[COMPANION-WS] Client connected for agent ${agentId.substring(0, 8)}`)

    // Add to subscribers for this agent
    let clients = companionClients.get(agentId)
    if (!clients) {
      clients = new Set()
      companionClients.set(agentId, clients)
    }
    clients.add(ws)

    // Notify cerebellum that companion connected
    try {
      const { agentRegistry } = await import('./lib/agent.ts')
      const agent = agentRegistry.getExistingAgent(agentId)
      if (agent) {
        const cerebellum = agent.getCerebellum()
        if (cerebellum) {
          cerebellum.setCompanionConnected(true)

          // Subscribe to voice:speak events for this agent
          const listener = (event) => {
            if (event.type === 'voice:speak' && event.agentId === agentId) {
              const message = JSON.stringify({
                type: 'speech',
                text: event.payload?.text || '',
                timestamp: Date.now(),
              })
              // Send to all companion clients for this agent
              const agentClients = companionClients.get(agentId)
              if (agentClients) {
                for (const client of agentClients) {
                  if (client.readyState === 1) { // WebSocket.OPEN
                    try { client.send(message) } catch { /* ignore */ }
                  }
                }
              }
            }
          }
          cerebellum.on('voice:speak', listener)

          // Also attach the voice subsystem to the terminal buffer if available
          const voiceSub = cerebellum.getSubsystem('voice')
          if (voiceSub && voiceSub.attachBuffer) {
            const { getBuffer } = await import('./lib/cerebellum/session-bridge.mjs')
            // Find the session name for this agent
            const { getAgent: getRegistryAgent } = await import('./lib/agent-registry.ts')
            const registryAgent = getRegistryAgent(agentId)
            const sessionName = registryAgent?.name || registryAgent?.alias
            if (sessionName) {
              const buffer = getBuffer(sessionName)
              if (buffer) {
                voiceSub.attachBuffer(buffer)
                console.log(`[COMPANION-WS] Attached voice buffer for session ${sessionName}`)
              }
            }
          }

          // Store cleanup info on the ws
          ws._companionCleanup = { listener, agentId }
        }
      }
    } catch (err) {
      console.error('[COMPANION-WS] Error setting up cerebellum connection:', err)
    }

    // Handle user messages forwarded from the companion UI
    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString())
        if (data.type === 'user_message' && typeof data.text === 'string') {
          // Forward to voice subsystem's user message buffer
          import('./lib/agent.ts').then(({ agentRegistry }) => {
            const agent = agentRegistry.getExistingAgent(agentId)
            const cerebellum = agent?.getCerebellum()
            if (cerebellum) {
              const voiceSub = cerebellum.getSubsystem('voice')
              if (voiceSub?.addUserMessage) {
                voiceSub.addUserMessage(data.text)
              }
            }
          }).catch(() => { /* ignore */ })
        } else if (data.type === 'repeat') {
          // Repeat the last spoken message
          import('./lib/agent.ts').then(({ agentRegistry }) => {
            const agent = agentRegistry.getExistingAgent(agentId)
            const cerebellum = agent?.getCerebellum()
            if (cerebellum) {
              const voiceSub = cerebellum.getSubsystem('voice')
              if (voiceSub?.repeatLast) {
                voiceSub.repeatLast()
              }
            }
          }).catch(() => { /* ignore */ })
        }
      } catch {
        // Ignore non-JSON messages
      }
    })

    ws.on('close', () => {
      console.log(`[COMPANION-WS] Client disconnected from agent ${agentId.substring(0, 8)}`)

      // SF-040: Each client removes its own listener on close to prevent
      // event listener leaks when multiple companion clients connect.
      if (ws._companionCleanup?.listener) {
        import('./lib/agent.ts').then(({ agentRegistry }) => {
          const agent = agentRegistry.getExistingAgent(agentId)
          const cerebellum = agent?.getCerebellum()
          if (cerebellum) {
            cerebellum.off('voice:speak', ws._companionCleanup.listener)
          }
        }).catch(() => { /* ignore */ })
      }

      const agentClients = companionClients.get(agentId)
      if (agentClients) {
        agentClients.delete(ws)
        if (agentClients.size === 0) {
          companionClients.delete(agentId)
          // Notify cerebellum no companion connected
          import('./lib/agent.ts').then(({ agentRegistry }) => {
            const agent = agentRegistry.getExistingAgent(agentId)
            const cerebellum = agent?.getCerebellum()
            if (cerebellum) {
              cerebellum.setCompanionConnected(false)
            }
          }).catch(() => { /* ignore */ })
        }
      }
    })

    ws.on('error', (err) => {
      console.error('[COMPANION-WS] Error:', err.message)
    })
  })

  // TRDD-229CJGYH: WebSocket server for the HTML side panel (/panel-ws).
  // Mirrors the companionWss per-agent client-registry pattern, but is far
  // simpler: the server only (a) fans panel:* control messages OUT to the
  // dashboard (broadcastPanelMessage, called by POST /api/agents/[id]/panel
  // in-process via the shared-state bridge) and (b) accepts panel:feedback
  // messages IN from the dashboard, queueing them for the pushing plugin to
  // drain via GET /api/agents/[id]/panel/feedback.
  const panelWss = new WebSocketServer({ noServer: true })

  panelWss.on('connection', (ws, query) => {
    const agentId = query.agent
    if (!agentId || typeof agentId !== 'string') {
      ws.close(1008, 'agent parameter required')
      return
    }

    console.log(`[PANEL-WS] Client connected for agent ${agentId.substring(0, 8)}`)

    let clients = panelClients.get(agentId)
    if (!clients) {
      clients = new Set()
      panelClients.set(agentId, clients)
    }
    clients.add(ws)

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString())
        if (data.type === 'panel:feedback') {
          // Bounded queue (drop-oldest) — see shared-state-bridge.mjs.
          pushPanelFeedback(agentId, data.payload)
        }
        // Any other inbound type is ignored: the panel channel is
        // deliberately narrow (control OUT, feedback IN, nothing else).
      } catch {
        // Ignore non-JSON frames
      }
    })

    ws.on('close', () => {
      console.log(`[PANEL-WS] Client disconnected from agent ${agentId.substring(0, 8)}`)
      const agentClients = panelClients.get(agentId)
      if (agentClients) {
        agentClients.delete(ws)
        if (agentClients.size === 0) panelClients.delete(agentId)
      }
    })

    ws.on('error', (err) => {
      console.error('[PANEL-WS] Error:', err.message)
    })
  })

  // SRV-CRIT-03 fix (2026-05-04): structural credential gate for ALL
  // WebSocket upgrades. Previous version accepted any TCP connection from
  // an allow-listed IP and proceeded to attach a PTY (for /term), broadcast
  // status (/status), stream AMP messages (/v1/ws), or relay companion
  // voice I/O (/companion-ws) without any auth check. The IP filter was the
  // only gate, which meant any localhost process or Tailscale peer could
  // open a terminal to any agent's tmux session and read/write commands.
  //
  // We replicate the same credential check used by middleware.ts hasCredential() —
  // the request must carry a valid aim_session cookie OR a Bearer token. The COOKIE
  // is now deep-validated (#3, 2026-06-21) against the shared in-memory store so a
  // forged aim_session can no longer pass; the BEARER stays a presence check (deep
  // bearer validation is a downstream responsibility — one-shot AID tokens must not
  // be consumed at this pre-handshake gate). Untracked paths still hit
  // socket.destroy() below.
  const wsHasCredential = (request) => {
    const cookieHdr = request.headers.cookie || ''
    if (validateSessionCookie(cookieHdr)) return true
    const authHdr = request.headers.authorization || ''
    if (/^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{10,}$/.test(authHdr.trim())) return true
    return false
  }

  server.on('upgrade', (request, socket, head) => {
    // Use WHATWG URL API instead of deprecated url.parse().
    // Convert searchParams to a plain object so downstream handlers can use query.name, query.host, etc.
    const _upgradeUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`)
    const pathname = _upgradeUrl.pathname
    const query = Object.fromEntries(_upgradeUrl.searchParams)

    // Auth gate — reject anonymous upgrades for known WS routes before
    // the handshake completes. Unknown paths still fall through to
    // socket.destroy() below.
    const knownPaths = new Set(['/term', '/status', '/v1/ws', '/companion-ws', '/panel-ws'])
    if (knownPaths.has(pathname) && !wsHasCredential(request)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n' +
                   'Content-Length: 0\r\n' +
                   'Connection: close\r\n\r\n')
      socket.destroy()
      return
    }

    if (pathname === '/term') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, query)
      })
    } else if (pathname === '/status' || pathname === '/companion-ws' || pathname === '/panel-ws') {
      // SRV-CRIT-03 follow-up (WS deep-auth parity): the /status and /companion-ws
      // connection handlers receive no `request` and validate the credential ONLY
      // via the pre-handshake wsHasCredential SHAPE check above — so a forged-shape
      // `Bearer aim_tk_AAAA…` would reach the status stream / companion voice relay.
      // The other two privileged sockets are already covered: /term deep-validates
      // in its own connection handler, and /v1/ws self-authenticates in-band via an
      // {type:'auth'} frame + validateApiKey (lib/amp-websocket.ts). Deep-validate
      // these two here with the same NON-consuming authenticator /term uses (cookie
      // + every bearer class) BEFORE the handshake; fail closed on any error, and
      // never consume a one-shot AID token at this gate.
      import('./lib/ws-auth-gate.ts')
        .then(async ({ isWsRequestAuthorized }) => {
          if (!(await isWsRequestAuthorized(request?.headers))) {
            socket.write('HTTP/1.1 401 Unauthorized\r\n' +
                         'Content-Length: 0\r\n' +
                         'Connection: close\r\n\r\n')
            socket.destroy()
            return
          }
          if (pathname === '/status') {
            statusWss.handleUpgrade(request, socket, head, (ws) => {
              statusWss.emit('connection', ws)
            })
          } else if (pathname === '/panel-ws') {
            // TRDD-229CJGYH: same deep-auth treatment as /companion-ws — the
            // panel channel carries plugin-pushed HTML to the dashboard and
            // user feedback back out, so a forged-shape credential must not
            // reach it.
            panelWss.handleUpgrade(request, socket, head, (ws) => {
              panelWss.emit('connection', ws, query)
            })
          } else {
            companionWss.handleUpgrade(request, socket, head, (ws) => {
              companionWss.emit('connection', ws, query)
            })
          }
        })
        .catch((authErr) => {
          console.error('[WS upgrade] credential validation error, denying:', authErr)
          try {
            socket.write('HTTP/1.1 401 Unauthorized\r\n' +
                         'Content-Length: 0\r\n' +
                         'Connection: close\r\n\r\n')
          } catch { /* socket may already be closed */ }
          socket.destroy()
        })
    } else if (pathname === '/v1/ws') {
      ampWss.handleUpgrade(request, socket, head, (ws) => {
        ampWss.emit('connection', ws)
      })
    } else {
      socket.destroy()
    }
  })

  wss.on('connection', async (ws, request, query) => {
    const sessionName = query.name

    if (!sessionName || typeof sessionName !== 'string') {
      ws.close(1008, 'Session name required')
      return
    }

    // Validate session name to prevent command injection in tmux attach.
    // Only allow alphanumeric, underscore, hyphen, at-sign, and dot.
    if (!/^[a-zA-Z0-9_@.-]+$/.test(sessionName)) {
      ws.close(1008, 'Invalid session name')
      return
    }

    // ── SF3 / TRDD-f1d89143 — deep-validate the credential BEFORE PTY attach ──
    // The pre-handshake upgrade gate (wsHasCredential) checks the Bearer on
    // PRESENCE only, so a forged-shape `Bearer aim_tk_AAAA…` previously reached
    // terminal read/write here (this handler validated only the session NAME).
    // Re-validate the cookie + bearer via the canonical, NON-consuming
    // authenticator (all classes: aim_tk_/amp_live_sk_/mst_/eyJ + aim_session
    // cookie); a forged credential now closes the socket before any PTY attach.
    // Non-consuming, so a one-shot AID token is left intact for its real
    // downstream consumer. Fail-closed on any error. Runs before local AND
    // remote-host routing so proxied /term connections are authorised locally too.
    try {
      const { isWsRequestAuthorized } = await import('./lib/ws-auth-gate.ts')
      if (!(await isWsRequestAuthorized(request?.headers))) {
        ws.close(1008, 'Unauthorized')
        return
      }
    } catch (authErr) {
      console.error('[WS /term] credential validation error, denying:', authErr)
      ws.close(1011, 'Authorization error')
      return
    }

    // Check if this is a remote host connection
    if (query.host && typeof query.host === 'string') {
      try {
        const host = getHostById(query.host)

        if (!host) {
          console.error(`🌐 [REMOTE] Host not found: ${query.host}`)
          ws.close(1008, `Host not found: ${query.host}`)
          return
        }

        // Use isSelf() to determine if this is a local or remote host
        // This is more reliable than checking host.type which may be undefined
        if (!isSelf(host.id)) {
          console.log(`🌐 [REMOTE] Routing ${sessionName} to host ${host.id} (${host.url})`)
          handleRemoteWorker(ws, sessionName, host.url)
          return
        }
        // If isSelf(host.id) is true, fall through to local tmux handling
      } catch (error) {
        console.error(`🌐 [REMOTE] Error routing to remote host:`, error)
        ws.close(1011, 'Remote host routing error')
        return
      }
    }

    // NOTE: Container/cloud agent routing is not yet implemented
    // Future: Check agent metadata for cloud deployment and proxy to container WebSocket
    // Currently all agents are local tmux sessions

    // Get or create session state (for traditional local tmux sessions)
    let sessionState = terminalSessions.get(sessionName)

    if (!sessionState) {
      // Atomic guard: if another WebSocket connection is already spawning a PTY
      // for this session, wait briefly and reuse the result instead of spawning
      // a duplicate PTY process.
      if (ptySpawnLocks.has(sessionName)) {
        await new Promise(r => setTimeout(r, 500))
        sessionState = terminalSessions.get(sessionName)
        if (!sessionState) {
          ws.close(1013, 'PTY spawn in progress by another connection')
          return
        }
        // Fall through to "Add client to session" below
      } else {
      ptySpawnLocks.add(sessionName)
      let ptyProcess

      try {
      // Spawn PTY with tmux attach, with retry logic for transient failures.
      // Race condition: when a previous PTY cleanup just ran (30s grace period expired),
      // tmux may still be detaching. Retrying after a short delay resolves this.
      const PTY_SPAWN_MAX_RETRIES = 3
      const PTY_SPAWN_RETRY_DELAY_MS = 500

      // ── SRV-MAJOR-01 fix (2026-05-04) — sanitize query.socket ──
      // The socket query parameter comes from the WebSocket URL and
      // flows directly into getAttachCommand() which builds the tmux
      // CLI args. Without validation an authenticated caller could
      // pass an arbitrary path (`/tmp/evil/sock`, `../../etc/passwd`,
      // shell-quoted strings) and either point tmux at an attacker-
      // controlled socket OR break out of the safe argv shape.
      // Allowlist: only the standard tmux per-uid socket directory
      // pattern. Reject anything containing `..`, shell metachars, or
      // a leading non-/ character.
      let socketPath = query.socket || undefined
      if (socketPath) {
        const SAFE_SOCKET_RE = /^\/tmp\/(tmux-\d+|tmate-[\w-]+)\/[a-zA-Z0-9._-]+$/
        if (typeof socketPath !== 'string' || !SAFE_SOCKET_RE.test(socketPath)) {
          console.warn(`[WS] Rejecting unsafe socket path: ${String(socketPath)}`)
          try {
            ws.send(JSON.stringify({
              type: 'error',
              message: 'Invalid socket path',
              details: 'socket query parameter must match /tmp/tmux-<uid>/<name>',
            }))
          } catch { /* ignore */ }
          ws.close(1008, 'unsafe socket path')
          return
        }
      }

      for (let attempt = 1; attempt <= PTY_SPAWN_MAX_RETRIES; attempt++) {
        try {
          // Verify tmux session exists before attempting to attach
          if (attempt === 1) {
            const { sessionExistsSync } = await import('./lib/agent-runtime.ts')
            if (!sessionExistsSync(sessionName, socketPath)) {
              // tmux session does not exist
              console.error(`[PTY] tmux session "${sessionName}" does not exist`)
              try {
                ws.send(JSON.stringify({
                  type: 'error',
                  message: `Failed to attach to session "${sessionName}". Make sure tmux is installed and the session exists.`,
                  details: 'tmux session not found'
                }))
              } catch (sendError) { /* ignore */ }
              ws.close(1011, `tmux session not found: ${sessionName}`)
              return
            }
          }

          const { getRuntime: getRt } = await import('./lib/agent-runtime.ts')
          const { command: attachCmd, args: attachArgs } = getRt().getAttachCommand(sessionName, socketPath)
          ptyProcess = pty.spawn(attachCmd, attachArgs, {
            name: 'xterm-256color',
            cols: 80,
            rows: 24,
            cwd: process.env.HOME || process.cwd(),
            env: process.env
          })
          break // Success, exit retry loop
        } catch (spawnError) {
          console.error(`[PTY] Spawn attempt ${attempt}/${PTY_SPAWN_MAX_RETRIES} failed for ${sessionName}:`, spawnError.message)

          if (attempt < PTY_SPAWN_MAX_RETRIES) {
            // Wait before retrying -- tmux may still be detaching from previous PTY
            await new Promise(resolve => setTimeout(resolve, PTY_SPAWN_RETRY_DELAY_MS))

            // Check if another client already created the session state while we waited
            sessionState = terminalSessions.get(sessionName)
            if (sessionState) {
              console.log(`[PTY] Session ${sessionName} was created by another client during retry, reusing`)
              break
            }
          } else {
            // All retries exhausted
            try {
              ws.send(JSON.stringify({
                type: 'error',
                message: `Failed to attach to session "${sessionName}". Make sure tmux is installed and the session exists.`,
                details: spawnError.message
              }))
            } catch (sendError) { /* ignore */ }
            ws.close(1011, `PTY spawn failed: ${spawnError.message}`)
            return
          }
        }
      }

      // SESSION STATE BRANCHING:
      //
      // At this point we have two possible paths:
      //
      // Path A (existing session): Another WebSocket client already created the
      //   session state (pty + log stream + client set) while we were retrying
      //   the PTY spawn. In this case, `sessionState` is truthy from the lookup
      //   above, so we skip creation and fall through to add this client to the
      //   existing session's client set.
      //
      // Path B (new session): No session state exists yet, so we create it here:
      //   allocate a new client set, wire up PTY data/exit handlers, start a log
      //   stream (if logging is enabled), and register everything in the
      //   terminalSessions map. Subsequent clients will take Path A.
      if (sessionState) {
        // Path A: fall through to add client to existing session
      } else if (!ptyProcess) {
        // Should not happen, but guard against it
        ws.close(1011, 'PTY spawn failed unexpectedly')
        return
      } else {

      // Create log file for this session (only if global logging is enabled)
      let logStream = null
      if (globalLoggingEnabled) {
        const logFilePath = path.join(logsDir, `${sessionName}.txt`)
        // TRDD-X5MVYUTO: transcripts can hold secrets; mode applies only on create, the startup lockdown covers existing files
        logStream = fs.createWriteStream(logFilePath, { flags: 'a', mode: 0o600 }) // 'a' for append mode
      }

      sessionState = {
        clients: new Set(),
        ptyProcess,
        logStream,
        loggingEnabled: true, // Default to enabled (but only works if globalLoggingEnabled is true)
        cleanupTimer: null, // Timer for cleaning up PTY when no clients connected
        terminalBuffer: getOrCreateBuffer(sessionName) // Cerebellum terminal buffer for voice subsystem
      }
      terminalSessions.set(sessionName, sessionState)

      // Stream PTY output to all clients with flow control (backpressure)
      // This prevents overwhelming xterm.js with too much data at once
      ptyProcess.onData((data) => {
        // Pause PTY to implement backpressure
        ptyProcess.pause()

        // Check if this is a redraw/status update we should filter from logs
        const cleanedData = data.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '') // Remove all ANSI codes

        // Detect Claude Code status patterns and thinking steps
        const isStatusPattern =
          /[✳·]\s*\w+ing[\.…]/.test(cleanedData) || // "✳ Forming...", "· Thinking…", etc.
          cleanedData.includes('esc to interrupt') ||
          cleanedData.includes('? for shortcuts') ||
          /Tip:/.test(cleanedData) ||
          /^[─>]+\s*$/.test(cleanedData.replace(/[\r\n]/g, '')) || // Just border characters
          /\[\d+\/\d+\]/.test(cleanedData) || // Thinking step markers like [1/418], [2/418]
          /^\d{2}:\d{2}:\d{2}\s+\[\d+\/\d+\]/.test(cleanedData) // Timestamped steps like "15:34:46 [1/418]"

        // Write to log file only if global logging is enabled, session logging is enabled, and it's not a status pattern
        if (globalLoggingEnabled && sessionState.logStream && sessionState.loggingEnabled && !isStatusPattern) {
          try {
            sessionState.logStream.write(data)
          } catch (error) {
            console.error(`Error writing to log file for session ${sessionName}:`, error)
          }
        }

        // Track substantial activity (filter out cursor blinks and pure escape sequences)
        const hasSubstantialContent = data.length >= 3 &&
          !(data.startsWith('\x1b') && !/[\x20-\x7E]/.test(data))

        if (hasSubstantialContent) {
          trackSessionActivity(sessionName)
        }

        // Feed data to cerebellum terminal buffer (for voice subsystem)
        if (sessionState.terminalBuffer && hasSubstantialContent) {
          sessionState.terminalBuffer.write(data)
        }

        // Send data to all clients and wait for write completion
        const writePromises = []
        sessionState.clients.forEach((client) => {
          if (client.readyState === 1) { // WebSocket.OPEN
            writePromises.push(
              new Promise((resolve) => {
                try {
                  // WebSocket.send() is synchronous, but we wrap it to handle errors
                  client.send(data, (error) => {
                    if (error) {
                      console.error('Error sending data to client:', error)
                    }
                    resolve()
                  })
                } catch (error) {
                  console.error('Error sending data to client:', error)
                  resolve()
                }
              })
            )
          }
        })

        // Resume PTY after all clients have received the data.
        // SF-041: Wrap resume() in try-catch because the PTY process may have
        // already exited during the backpressure cycle.
        Promise.all(writePromises).finally(() => {
          try {
            ptyProcess.resume()
          } catch {
            // PTY already exited -- nothing to resume
          }
        })
      })

      ptyProcess.onExit(({ exitCode, signal }) => {
        console.log(`[PTY] Process exited for ${sessionName} (code: ${exitCode}, signal: ${signal})`)
        // Pass ptyAlreadyExited=true since the process has already terminated
        cleanupSession(sessionName, sessionState, `pty_exit_${exitCode || signal}`, true)
      })
      }
      } finally {
        ptySpawnLocks.delete(sessionName)
      }
      } // end of else (not locked)
    }

    // Add client to session
    sessionState.clients.add(ws)

    // Track connection as activity (so newly opened sessions show as active)
    trackSessionActivity(sessionName)
    console.log(`[ACTIVITY-TRACK] Set activity for ${sessionName}, map size: ${sessionActivity.size}`)

    // If there was a cleanup timer scheduled, cancel it (client reconnected)
    if (sessionState.cleanupTimer) {
      console.log(`Client reconnected to ${sessionName}, canceling cleanup`)
      clearTimeout(sessionState.cleanupTimer)
      sessionState.cleanupTimer = null
    }

    // Send scrollback history to new clients - ASYNC to avoid blocking the event loop
    // The client can start typing immediately; history loads in the background
    setTimeout(async () => {
      try {
        const { getRuntime: getRt } = await import('./lib/agent-runtime.ts')
        const runtime = getRt()

        let historyContent = ''
        try {
          // Capture scrollback history (up to 2000 lines) WITHOUT escape sequences
          // Reduced from 5000 to 2000 for faster loading
          historyContent = await runtime.capturePane(sessionName, 2000)
        } catch (historyError) {
          console.error('Failed to capture history:', historyError)
        }

        if (ws.readyState === 1) {
          if (historyContent) {
            // Reset SGR attributes before sending plain-text history so stale
            // reverse-video / color state from the live PTY stream doesn't bleed
            // into the history rendering (history is captured without ANSI codes)
            const formattedHistory = '\x1b[0m' + historyContent.replace(/\n/g, '\r\n')
            ws.send(formattedHistory)
          }
          ws.send(JSON.stringify({ type: 'history-complete' }))
        }
      } catch (error) {
        console.error('Error capturing terminal history:', error)
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ type: 'history-complete' }))
        }
      }
    }, 100)

    // Handle client input
    ws.on('message', (data) => {
      try {
        // SF-005: Guard against accessing PTY after cleanup -- the PTY process
        // may have exited between when the message was queued and processed
        if (sessionState.cleanedUp || !sessionState.ptyProcess) {
          return
        }

        const message = data.toString()

        // Check if it's a JSON message (for resize events, logging control, etc.)
        try {
          const parsed = JSON.parse(message)

          if (parsed.type === 'resize' && parsed.cols && parsed.rows) {
            sessionState.ptyProcess.resize(parsed.cols, parsed.rows)
            return
          }

          if (parsed.type === 'set-logging') {
            sessionState.loggingEnabled = parsed.enabled
            console.log(`Logging ${parsed.enabled ? 'enabled' : 'disabled'} for session: ${sessionName}`)
            return
          }
        } catch {
          // Not JSON, treat as raw input
        }

        // Send input to PTY
        sessionState.ptyProcess.write(message)
      } catch (error) {
        console.error('Error processing message:', error)
      }
    })

    // Handle client disconnect
    ws.on('close', () => {
      handleClientDisconnect(ws, sessionName, sessionState, 'close')
    })

    // Handle WebSocket errors - MUST also trigger cleanup
    ws.on('error', (error) => {
      console.error(`[PTY] WebSocket error for ${sessionName}:`, error.message)
      handleClientDisconnect(ws, sessionName, sessionState, 'error')
    })
  })

  // Increase server timeout for long-running operations like doc indexing
  // Default is 120000 (2 min), we set to 15 minutes
  server.timeout = 15 * 60 * 1000
  server.keepAliveTimeout = 15 * 60 * 1000
  server.headersTimeout = 15 * 60 * 1000 + 1000

  // Determine bind address: if Tailscale is available, bind to :: (dual-stack IPv4+IPv6)
  // so both Tailscale IPv4 (100.x) and IPv6 (fd7a:...) addresses work.
  // Non-allowed IPs are rejected at the TCP level by the connection filter.
  const isLocalOnly = hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1'

  // SECURITY FAILSAFE: if HOSTNAME is set to a non-localhost address (0.0.0.0, ::, or a LAN IP)
  // but Tailscale is NOT available, refuse to bind on that address — fall back to 127.0.0.1.
  // This prevents accidental LAN exposure when Tailscale is misconfigured or uninstalled.
  let bindAddress
  if (tailscaleIp && isLocalOnly) {
    // Tailscale detected + localhost HOSTNAME → bind dual-stack with IP filter
    bindAddress = '::'
  } else if (!isLocalOnly && !tailscaleIp) {
    // Non-localhost HOSTNAME but no Tailscale → REFUSE, fall back to localhost
    console.warn(`[SECURITY] ⚠ HOSTNAME="${hostname}" requested non-localhost bind but Tailscale is not available`)
    console.warn('[SECURITY] ⚠ Falling back to 127.0.0.1 to prevent LAN exposure without VPN protection')
    bindAddress = '127.0.0.1'
  } else {
    bindAddress = hostname
  }

  // IP filter: ALWAYS active on any non-localhost bind, regardless of how we got there.
  // The previous code only activated when tailscaleIp was truthy — a HOSTNAME=0.0.0.0 with
  // a broken Tailscale detection would have no filter. Now the filter activates purely on
  // the bind address, and isAllowedSource is the single authority on what passes.
  const needsIpFilter = bindAddress === '::' || bindAddress === '0.0.0.0'

  if (needsIpFilter) {
    server.on('connection', (socket) => {
      if (!isAllowedSource(socket.remoteAddress)) {
        socket.destroy()
      }
    })
  }

  // Settings → Analytics: reverse-proxy the AgentlensPro dashboard so it is embeddable from a
  // REMOTE browser. It gets its OWN port because their dashboard.js fetches root-absolute
  // `/api/*` paths, which under a prefix on this port would hit AI-MAESTRO's /api instead —
  // see lib/analytics-proxy.mjs for the full reasoning. Same bind + same IP filter as above,
  // plus a deep-validated session cookie.
  const analyticsProxy = createAnalyticsProxy({
    port: ANALYTICS_PROXY_PORT,
    mainPort: port,
    bindAddress,
    needsIpFilter,
    isAllowedSource,
  })
  analyticsProxy.on('error', (err) => {
    // Never take the dashboard down for an optional panel: a busy port is a degraded Analytics
    // tab, not a dead server. Reported, not swallowed — the tab shows the failure.
    console.warn(`[analytics-proxy] not listening on :${ANALYTICS_PROXY_PORT} (${err.code || err.message}) — the Analytics tab will be unavailable`)
  })

  // Settings-watcher handle — declared at this scope so gracefulShutdown (below, outside the
  // listen callback) can close it. fs.watch handles are OS resources that keep the event loop
  // alive; unlike the schedulers' timers they cannot be unref'd away one by one, so shutdown
  // must close them explicitly.
  let settingsWatchHandle = null

  server.listen(port, bindAddress, async () => {
    console.log(`> Ready on http://${hostname}:${port}`)
    if (needsIpFilter && tailscaleIp) {
      console.log(`> Tailscale VPN access on http://${tailscaleIp}:${port}`)
      console.log(`> IP filter active: only localhost + Tailscale (100.64.0.0/10) allowed`)
    } else if (needsIpFilter && !tailscaleIp) {
      console.warn(`> IP filter active but Tailscale not detected — only localhost connections will succeed`)
    } else if (bindAddress === '127.0.0.1') {
      console.log(`> Localhost-only mode (Tailscale: ${tailscaleIp ? 'available but not needed' : 'not detected'})`)
    }

    // Tamper-evidence sweep (TRDD-CC9PY337): touch every gated + forbidden env hatch once at boot
    // so an operator gets ONE summary line if a dangerous override was exported into this
    // process's environment (a poisoned dotfile, a stale debugging export). A clean host prints
    // nothing; an affected host prints the list with each risk — the difference is visible in the
    // log without anyone knowing to look. Pure read; it changes no behavior (the hatches are
    // already ignored outside the test runner) — it only makes the ignoring VISIBLE.
    try {
      const { reportIgnoredTestEnv } = await import('./lib/test-only-env.ts')
      reportIgnoredTestEnv()
    } catch (err) {
      console.warn('[SECURITY] env tamper-evidence sweep failed (non-fatal):', err?.message || err)
    }

    // Warn BEFORE the ledger check, because a stale build is the thing most
    // likely to make the ledger result confusing: a fix can be committed, the
    // server restarted, and the old bundled code still running. Deliberately
    // non-fatal and silent unless actually stale.
    try {
      const { warnIfBuildStale } = await import('./lib/build-freshness.mjs')
      warnIfBuildStale({ projectRoot: process.cwd() })
    } catch (err) {
      console.warn('[BUILD] freshness check skipped (non-fatal):', err?.message || err)
    }

    // Verify signed ledger chains before any registry writes (configurable)
    try {
      const { loadSecurityConfig } = await import('./lib/security-config.ts')
      const secConfig = loadSecurityConfig()
      if (secConfig.ledger.verifyOnStartup) {
        const { verifyAllLedgers } = await import('./lib/ledger-startup.ts')
        const ledgerResult = await verifyAllLedgers()
        if (!ledgerResult.ok) {
          if (secConfig.ledger.readOnlyOnTamper) {
            console.error('[SECURITY] ⚠ TAMPER DETECTED — server is in READ-ONLY mode')
            console.error('[SECURITY] Write API routes will return 503 until the tamper is resolved')
          } else {
            console.warn('[SECURITY] ⚠ Ledger verification failed but readOnlyOnTamper is disabled — proceeding')
          }
        }
      } else {
        console.log('[SECURITY] Ledger startup verification: SKIPPED (disabled in security-config.json)')
      }
    } catch (error) {
      console.error('[SECURITY] Ledger verification failed to run:', error)
    }

    // Check if host keys need rotation (30-day cycle, 7-day overlap)
    try {
      const { needsRotation, rotateHostKeys, getRotationStatus } = await import('./lib/key-rotation.ts')
      if (needsRotation()) {
        const { rotated, newPublicKeyHex } = rotateHostKeys()
        if (rotated) {
          console.log(`[SECURITY] Host key rotated. New public key: ${newPublicKeyHex.substring(0, 32)}...`)
        }
      } else {
        const status = getRotationStatus()
        const daysUntil = Math.round(status.nextRotationIn / (24 * 60 * 60 * 1000))
        console.log(`[SECURITY] Host key rotation: next in ${daysUntil} days (rotation #${status.rotationCount})`)
      }
    } catch (error) {
      console.error('[SECURITY] Key rotation check failed:', error)
    }

    // R9.9 — Manager gate: if no MANAGER exists, block all teams + hibernate team
    // agents. The guard itself lives in lib/startup-manager-gate.mjs so a test can
    // drive it; this file only supplies the real dependencies (TRDD-L42SKUBW).
    try {
      const { getManagerId } = await import('./lib/governance.ts')
      const { enforceStartupManagerGate } = await import('./lib/startup-manager-gate.mjs')
      // team-registry stays behind a thunk so the import still happens ONLY when
      // there is no MANAGER — it constructs a SignedLedger at module scope, and
      // pulling that forward on a healthy host would be a behaviour change this
      // extraction has no business making.
      await enforceStartupManagerGate({
        getManagerId,
        blockAllTeams: async () => (await import('./lib/team-registry.ts')).blockAllTeams(),
      })
    } catch (error) {
      console.error('[Startup] Manager gate check failed:', error)
    }

    // Recreate ~/agents/ and its plugin containers when missing (fresh clone, deleted folder).
    // Before the marketplace registration, which needs them, and outside its try block, so a
    // host without the Claude CLI gets the folder too.
    try {
      const { homedir } = await import('os')
      const { ensureLocalPluginContainers } = await import('./lib/startup-marketplaces.mjs')
      const created = ensureLocalPluginContainers(homedir())
      if (created.length > 0) console.log(`[Startup] Created ${created.length} plugin container manifest(s) under ~/agents/`)
    } catch (error) {
      console.error('[Startup] Could not create the plugin containers under ~/agents/:', error)
    }

    // R17.17: Disable ai-maestro-plugin at USER scope if found.
    // User-scope installation would make the plugin load in ALL Claude projects on
    // this host, not just AI Maestro agents. It must be local-scope only. This is
    // the ONLY startup plugin mutation — per-agent compliance is enforced by the
    // AIO Change* pipelines (InstallElement, Wake R17 gate), not by startup scans.
    // Note: user-scope state lives in ~/.claude/settings.json (NOT settings.local.json).
    // settings.local.json is a project-only override; writing it at the user-home level
    // is a silent no-op that Claude CLI never reads (see BUG-POLLUTION-001).
    try {
      const { disableCorePluginAtUserScope } = await import('./lib/startup-user-scope-guard.mjs')
      if (disableCorePluginAtUserScope(process.env.HOME || '/tmp')) {
        console.log(`[Startup] R17.17: Disabled ai-maestro-plugin at user scope (must be local-scope only)`)
      }

      // R17 + R20.21: Ensure all marketplaces are registered.
      //
      // R21.4 — dispatch through the AIO surface (CreateMarketplace /
      // UpdateMarketplace / DeleteMarketplace) instead of `execSync(...)`
      // shelling out to the Claude CLI directly. Going through the AIOs
      // means each operation runs its own G00..G06 gate pipeline (auth,
      // input validation, ledger emission, R21.6 cascade for delete) —
      // one piece of code per concern.
      //
      // Best-effort semantics preserved by wrapping each call in try/
      // catch and ignoring failures: an "already-registered" or "not-
      // found" CLI exit is normal at boot when the user has previously
      // started AI Maestro on this machine. A failure here MUST NOT
      // block server startup.
      try {
        const os = await import('os')
        const { CreateMarketplace, UpdateMarketplace, DeleteMarketplace } =
          await import('./services/element-management-service.ts')
        const { ensureMarketplacesRegistered } = await import('./lib/startup-marketplaces.mjs')
        await ensureMarketplacesRegistered({
          CreateMarketplace, UpdateMarketplace, DeleteMarketplace, homedir: os.homedir,
        })
      } catch (err) {
        console.warn('[Startup] Marketplace registration partial:', err?.message?.slice(0, 80))
      }
    } catch (error) {
      console.error('[Startup] R17 user-scope guard failed:', error)
    }

    // ── Auto-update scheduler (2026-05-06) ──────────────────────────────
    // Periodic background scheduler that pulls plugin/marketplace updates
    // when enabled in Settings -> Plugin Updates. Master toggle defaults
    // OFF, so unconfigured installs never trigger surprise restarts. The
    // service is idempotent — calling start/stop twice is a no-op — and
    // it self-unrefs its timer so this scheduler never blocks a graceful
    // shutdown.
    try {
      const { startAutoUpdateScheduler } = await import('./services/auto-update-service.ts')
      // R42.7 / TRDD-QZL828OD — supply the restart notifier. The seam has existed
      // since the service was written, but this call passed NOTHING, so
      // `restartNotifier` stayed null and the tick's notify step was a no-op
      // forever. Its doc comment described broadcasting to the UI's
      // `useRestartQueue`, which could never have served the case that matters: a
      // browser-driven restart does not happen on an unattended host, i.e. exactly
      // the host that most needs to pick up a plugin update. So the driver is
      // server-side, which is what R42.7 grants and constrains.
      await startAutoUpdateScheduler(async (sessionNames) => {
        try {
          const { restartFleetForSessions } = await import('./lib/fleet-restart-fanout.ts')
          await restartFleetForSessions(sessionNames, 'ai-maestro-plugins update')
        } catch (err) {
          console.warn('[fleet-restart] notifier failed (non-fatal):', err?.message || err)
        }
      })
      console.log('[Startup] Auto-update scheduler initialized (off by default; enable in Settings → Plugin Updates)')
    } catch (err) {
      console.warn('[Startup] Auto-update scheduler init failed (non-fatal):', err?.message || err)
    }

    // ── Absorbed-duty scheduler (ai-maestro#102, TRDD-5X3P79Q6) ─────────
    // UNCONDITIONAL — never gated on the master toggle above. This
    // chore (version-update) was absorbed from the janitor daemon, which
    // ran it whenever the janitor was installed+armed — no user-facing
    // preference. (marketplace-refresh, the scheduler's other former duty,
    // was retired 2026-09-17: its argless `claude plugin marketplace update`
    // walked all ~260 registered marketplaces every tick and generated the
    // file churn that grew fseventsd to 27 GB.) Re-gating them behind
    // this server's OWN opt-in toggle would silently revoke a consent the
    // user already gave the janitor. Each tick re-checks
    // isJanitorInstalledAndArmed() itself, so it self-heals in both
    // directions with no restart needed.
    try {
      const { startAbsorbedDutyScheduler } = await import('./services/auto-update-service.ts')
      // R42.7 — whole-fleet notifier. A user-scope plugin update is read by EVERY
      // harness agent at launch, so there is no session subset to compute: the
      // honest answer is "all of them", and the fan-out layer applies the workdir
      // authority while the driver's safe-state gate skips whoever is busy.
      startAbsorbedDutyScheduler(async (reason) => {
        try {
          const { restartEntireHarnessFleet } = await import('./lib/fleet-restart-fanout.ts')
          await restartEntireHarnessFleet(reason)
        } catch (err) {
          console.warn('[fleet-restart] absorbed notifier failed (non-fatal):', err?.message || err)
        }
      })
      console.log('[Startup] Absorbed-duty scheduler initialized (always on; gated per-tick on janitor installed+armed)')
    } catch (err) {
      console.warn('[Startup] Absorbed-duty scheduler init failed (non-fatal):', err?.message || err)
    }

    // ── Settings-file watcher → signed ledger (TRDD-MN0Q1IA2 items 8/9) ─
    // Fingerprints EVERY change to ~/.claude/settings(.local).json, each agent
    // workdir's settings, and every workspace decoded from ~/.claude/projects
    // transcripts, into its own signed chain (settings/watched-settings.ledger.json).
    // The diff carries {sha256,size} fingerprints ONLY — a settings file
    // legitimately holds env blocks and tokens, and this ledger is long-lived,
    // so recording values would republish the secrets it exists to protect.
    // Unconditional for the same reason the absorbed-duty scheduler is: the
    // USER asked for every change to be recorded; an opt-in gate would
    // silently revoke that. authActor is 'system' — the watcher OBSERVES
    // writes it did not make, whoever made them.
    try {
      const { armSettingsWatchers, recordChange, SETTINGS_LEDGER_ANCHOR } =
        await import('./lib/settings-watcher.ts')
      const { SignedLedger } = await import('./lib/signed-ledger.ts')
      const settingsLedger = new SignedLedger(SETTINGS_LEDGER_ANCHOR)
      settingsWatchHandle = armSettingsWatchers({
        onChange: (change) => {
          // A failed append is an AUDIT GAP to report, never a crash: the
          // watcher must outlive one bad write.
          recordChange(settingsLedger, change).catch(err =>
            console.warn('[settings-watch] ledger append failed (audit gap):', err?.message || err))
        },
      })
      console.log(`[Startup] Settings-file watcher armed: ${settingsWatchHandle.armedDirs().length} dirs → signed ledger (fingerprints only)`)
    } catch (err) {
      console.warn('[Startup] Settings watcher init failed (non-fatal):', err?.message || err)
    }

    // ── Agent-workdir invariants: boot sweep + the ONE watchdog (TRDD-VYQ8N4KR) ──
    // Everything ai-maestro guarantees about an agent workdir is declared in ONE
    // list (lib/agent-invariants.ts). The per-agent triggers (CreateAgent,
    // importAgent, the wake gate) only fire when an agent is TOUCHED, which
    // leaves two holes:
    //   COVERAGE  — an agent that is never woken never receives a guarantee the
    //               app shipped after it was created.
    //   TAMPERING — a file an agent deleted or rewrote stays broken until that
    //               same agent is next woken; the agent that broke it would be
    //               choosing when the fix lands.
    // The boot sweep closes the first (every registered agent, hibernated ones
    // included). The watchdog closes the second, bounding a tamper's lifetime to
    // one interval rather than to the goodwill of the process that caused it.
    //
    // Only the invariants declaring `periodic` run here — which is why the R17
    // core-plugin install does NOT (it shells out to a package manager; see the
    // note on its row and the R17 stance below). The periodic set writes FILES,
    // never registry state, spawns nothing, and cannot change an agent's
    // installed elements.
    try {
      const { loadAgents } = await import('./lib/agent-registry.ts')
      const { checkAuthorizedAgentWorkdir } = await import('./lib/agent-workdir-policy.ts')
      const { enforceAgentInvariants, formatEnforceResult, startAgentInvariantsWatchdog } =
        await import('./lib/agent-invariants.ts')

      // Gate on the ONE workdir authority rather than re-deriving a path check
      // here. It admits an adopted external project (a MAINTAINER on ~/Code/<x>)
      // because the registry records it for that agent, and rejects a bogus entry.
      // This is not cosmetic: a legacy `default` agent carries workingDirectory
      // "/", and without the gate every boot and every watchdog tick would attempt
      // `mkdir /.claude` — harmless as this uid, a real mess if run as root.
      //
      // `warn` only on the boot pass: the watchdog re-runs this every few minutes
      // and a permanently-bogus registry entry would otherwise log forever.
      const invariantAgents = (warn = false) => loadAgents()
        .filter(a => !a.deletedAt && a.workingDirectory)
        .filter(a => {
          const verdict = checkAuthorizedAgentWorkdir(a.workingDirectory, a.name)
          if (!verdict.ok && warn) {
            // A LEGACY violator, not a new one: createAgent/updateAgent now refuse a
            // forbidden workdir outright (TRDD-QMD7X3FB), so nothing can enter the
            // registry in this state any more. What remains is what the old
            // `|| process.cwd()` default already wrote — e.g. the `default` agent whose
            // workdir is "/" because this host's pm2 daemon ran with cwd "/". The entry
            // is left ALONE (it is the user's data, and silently rewriting an agent's
            // workdir is not ours to do); it is simply never acted on: no rules seeded,
            // no session started, no boot-restore. Loud, named, and inert.
            console.warn(
              `[Startup] FORBIDDEN WORKDIR — agent "${a.name || a.id}" has workingDirectory ` +
              `"${a.workingDirectory}" (${verdict.reason}). It is skipped by every enforcement ` +
              `path and can never start a session. Fix or delete it in the dashboard.`
            )
          }
          return verdict.ok
        })
        .map(a => ({
          agentId: a.id,
          agentName: a.name,
          workdir: a.workingDirectory,
          clientType: (a.program || '').includes('claude') ? 'claude' : 'unknown',
        }))

      const fleet = invariantAgents(true)
      let repaired = 0
      for (const a of fleet) {
        const r = await enforceAgentInvariants({ ...a, trigger: 'periodic' })
        const line = formatEnforceResult(a.agentName || a.agentId, r)
        if (line) { repaired++; console.log(`[Startup] Invariants ${line}`) }
      }
      console.log(`[Startup] Agent invariants: ${fleet.length} workdir(s) checked, ${repaired} repaired`)

      // Re-reads the registry on every tick, so agents created later are covered
      // without restarting the watchdog. Unref'd — never blocks shutdown.
      if (startAgentInvariantsWatchdog(invariantAgents)) {
        console.log('[Startup] Agent-invariants watchdog started (the single enforcement loop)')
      }
    } catch (err) {
      console.warn('[Startup] Agent-invariant sweep failed (non-fatal):', err?.message || err)
    }

    // ── OAuth-rotator server tick: config-gated, default OFF (TRDD-1GGQ4HWY Ph.G) ─
    // Drive tick.ts::runTick from a server timer. Safe to start UNCONDITIONALLY: the
    // opt-in gate is a FLAG FILE (~/.aimaestro/oauth-rotator-tick.enabled, per
    // TRDD-CC9PY337 — never an env var) checked INSIDE each beat, so with the flag
    // ABSENT (the R16-safe default) every beat no-ops — nothing is written, no network
    // is hit. Only the human creates the flag; the server only reads it.
    try {
      const { startOauthRotatorTick } = await import('./lib/oauth-rotator/server-tick.ts')
      startOauthRotatorTick()
      console.log('[Startup] OAuth-rotator tick timer started (gated OFF by default; enable by creating ~/.aimaestro/oauth-rotator-tick.enabled)')
    } catch (err) {
      console.warn('[Startup] OAuth-rotator tick init failed (non-fatal):', err?.message || err)
    }

    // ── OAuth-rotator SUPERVISOR beat: the 10-min alert-only governance loop (TRDD-7DRSIKVZ) ─
    // Ported from the janitor daemon's supervisor.py. HEALS NOTHING — it surfaces the conditions a
    // HUMAN must act on (a pinning env var defeating rotation, an opted-in non-macOS host, a stalled
    // tick, a no-refresh setup token nearing expiry, an account stuck in a human-only renew leg).
    // Safe to start UNCONDITIONALLY: its natural gate is the rotator OPT-IN (rotatorRoot()/opt-in.flag)
    // checked INSIDE each beat, so with the rotator not opted in every beat no-ops and never touches
    // the OS keychain. `daemonAlive` maps to whether the server's rotation tick is armed.
    try {
      const { startOauthRotatorSupervisor } = await import('./lib/oauth-rotator/server-supervisor.ts')
      startOauthRotatorSupervisor()
      console.log('[Startup] OAuth-rotator supervisor beat started (alert-only; no-op unless the rotator opt-in flag is present)')
    } catch (err) {
      console.warn('[Startup] OAuth-rotator supervisor init failed (non-fatal):', err?.message || err)
    }

    // ── Server liveness+capability probe file (TRDD-P7RPOR5O; janitor#100 seam) ──
    // Maintain ~/.aimaestro/server-liveness.json so the janitor's two backends (#J
    // inside the harness, #N outside) coordinate WITHOUT auth (the outside daemon has
    // no $AID_AUTH and the health route 401s). Safe to start UNCONDITIONALLY: the
    // honesty is inside currentCapabilities() — a server with nothing absorbed simply
    // advertises capabilities:[] and the janitor keeps every chore. Today: [] (OAuth
    // INERT via the R16 flag; nothing else built).
    try {
      const { startServerLiveness } = await import('./lib/server-liveness.ts')
      startServerLiveness()
      console.log('[Startup] Server liveness heartbeat started (~/.aimaestro/server-liveness.json; capabilities advertised only when live)')
    } catch (err) {
      console.warn('[Startup] Server liveness init failed (non-fatal):', err?.message || err)
    }

    // ── Fleet-liveness watchdog (CHN16JXZ Phase A — READ-ONLY detection) ───────
    // The janitor's session-liveness beat declines to recover the harness agents a
    // live server owns, and the janitor daemon EXITS while the server runs (§7.2,
    // ai-maestro#79) — so nothing watches server-owned agents unless the server does.
    // This watchdog SCANS + LOGS stalled/token-blocked agents (the guardian's eyes);
    // it does NOT actuate yet (recovery is Phase B/C). Read-only ⇒ safe to start
    // unconditionally. AIM_FLEET_LIVENESS_WATCHDOG_INTERVAL_MS overrides the 5-min
    // cadence; 0 disables. The timer is unref'd, so it dies with the process.
    try {
      const { startFleetLivenessWatchdog } = await import('./lib/fleet-liveness-watchdog.ts')
      if (startFleetLivenessWatchdog()) {
        console.log('[Startup] Fleet-liveness watchdog started (read-only detection; CHN16JXZ Phase A)')
      }
    } catch (err) {
      console.warn('[Startup] Fleet-liveness watchdog init failed (non-fatal):', err?.message || err)
    }

    // ── Janitor response publisher (TRDD-14HI8ZPR; USER security ruling) ──────
    // Only the daemon integrated into THIS server may read agent status or run
    // these commands, and only while the server is up — with no server there is
    // nothing to validate signatures against. So janitor processes never call in:
    // they READ a file this deposits in their own project folder, under
    // <project>/.janitor/daemon_responses/. Every destination is DERIVED from the
    // registry and validated against ~/agents/ before a byte is written; there is
    // no output-path parameter anywhere in that module, which is what keeps fleet
    // data out of /tmp and off any caller-steered path.
    //
    // Each agent gets its OWN record plus fleet-wide counts, never the full
    // roster — the whole map in every workdir would mean compromising one agent
    // yields the fleet. AIM_JANITOR_PUBLISH_INTERVAL_MS overrides the 2-min
    // cadence; 0 disables.
    try {
      const { startJanitorResponsePublisher } = await import('./lib/janitor-daemon-publisher.ts')
      if (startJanitorResponsePublisher()) {
        console.log('[Startup] Janitor response publisher started (<project>/.janitor/daemon_responses/)')
      }
    } catch (err) {
      console.warn('[Startup] Janitor response publisher init failed (non-fatal):', err?.message || err)
    }

    // ── Fleet GitHub-config audit (TRDD-14HI8ZPR, USER go-ahead 2026-08-05) ────
    // The sixth absorbed janitor chore, and the only one of the six that COULD be
    // absorbed: its population is DATA (the marketplace catalog's repo list), not
    // live host processes. While this server owns the host the janitor daemon never
    // spawns, so without this beat nobody audits fleet branch protection at all.
    //
    // Read-only `gh api` GETs; it never mutates a repo. 4 h cadence per the USER,
    // AIM_GITHUB_CONFIG_AUDIT_INTERVAL_MS overrides, 0 disables.
    try {
      const { startGithubConfigAuditScheduler } = await import('./lib/github-config-audit.ts')
      if (startGithubConfigAuditScheduler()) {
        console.log('[Startup] GitHub-config audit scheduler started (4h, read-only)')
      }
    } catch (err) {
      console.warn('[Startup] GitHub-config audit init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed cache-prune lane (TRDD-B8B6D56P, parent KCRMSNL7) ────────────
    // The janitor daemon's cache-prune chore, ported with its cardinal safety rule
    // (never prune a version the oldest LIVE claude session may have loaded — the
    // cutoff is pulled behind that session's start). Claimed in ABSORBED_CHORES in
    // the same change, so the daemon yields it only now that the lane runs.
    // 6 h cadence per the janitor roster; AIM_CACHE_PRUNE_INTERVAL_MS overrides,
    // 0 disables. Deletes are regeneratable cache dirs only.
    try {
      const { startCachePruneScheduler } = await import('./lib/cache-prune.ts')
      if (startCachePruneScheduler()) {
        console.log('[Startup] cache-prune scheduler started (6h, oldest-live-session cutoff)')
      }
    } catch (err) {
      console.warn('[Startup] cache-prune init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed memory-guard lane (TRDD-4QOWVSLU, parent KCRMSNL7) ───────────
    // The janitor daemon's Tier-1 OOM guard, ported line-faithful with the USER-signed
    // Decision 1 constraints (signature allowlist, claude-session safelist, ONE kill
    // per beat, NO-OP on an unknown reading, Tier 2 absent). DESTRUCTIVE ⇒ the kill is
    // armed ONLY by AIM_MEMORY_GUARD=1; unarmed it runs detect-only (logs what it
    // would kill, no stamp, no claim). The claim follows the arming: lib/memory-guard
    // marks the chore live for the liveness beat only when armed AND started, so the
    // daemon yields it exactly when this server performs it. 120 s per the janitor
    // roster; AIM_MEMORY_GUARD_INTERVAL_MS overrides, 0 disables.
    try {
      const { startMemoryGuardScheduler, memoryGuardArmed } = await import('./lib/memory-guard.ts')
      if (startMemoryGuardScheduler()) {
        console.log(
          `[Startup] memory-guard scheduler started (120s, ${memoryGuardArmed() ? 'ARMED — Tier-1 kills enabled' : 'detect-only: AIM_MEMORY_GUARD not set'})`,
        )
      }
    } catch (err) {
      console.warn('[Startup] memory-guard init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed fleet-plugins-update lane (TRDD-JBFM8XR0, parent KCRMSNL7) ───
    // The janitor daemon's fleet-wide per-project plugin sweep, ported line-faithful:
    // `claude plugin update` resolves WHICH project from the subprocess cwd (it has no
    // project flag), so a project with no live session is never updated by anyone —
    // this lane runs the update with cwd=<projectPath> for every enabled local/project
    // -scope install in the registry. Non-destructive (idempotent CLI updates), ships
    // ON; claimed in ABSORBED_CHORES in this same change. 6 h per the janitor roster;
    // AIM_FLEET_PLUGINS_UPDATE_INTERVAL_MS overrides, 0 disables.
    try {
      const { startFleetPluginsUpdateScheduler } = await import('./lib/fleet-plugins-update.ts')
      if (startFleetPluginsUpdateScheduler()) {
        console.log('[Startup] fleet-plugins-update scheduler started (6h, cwd-per-project sweep)')
      }
    } catch (err) {
      console.warn('[Startup] fleet-plugins-update init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed rules-cleanup lane (TRDD-5II83KK4, parent KCRMSNL7) ───────────
    // Post-uninstall orphaned-rule sweep (user scope only, mirroring the janitor
    // daemon's posture). DESTRUCTIVE ⇒ dark-shipped: unarmed it detects and logs
    // only; AIM_RULES_CLEANUP=1 arms removal + the chore claim. Hourly (the
    // janitor's own cadence); AIM_RULES_CLEANUP_INTERVAL_MS overrides, 0 disables.
    try {
      const { startRulesCleanupScheduler } = await import('./lib/rules-cleanup.ts')
      if (startRulesCleanupScheduler()) {
        console.log(
          `[Startup] rules-cleanup scheduler started (1h, ${process.env.AIM_RULES_CLEANUP === '1' ? 'ARMED — orphan removal enabled' : 'detect-only: AIM_RULES_CLEANUP not set'})`,
        )
      }
    } catch (err) {
      console.warn('[Startup] rules-cleanup init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed fleet-stop lane (TRDD-9FW92242, parent KCRMSNL7) ──────────────
    // Kill-switch fan-out: deliver /janitor-disarm to every janitor-armed session
    // (registered agents via the command queue, non-agent sessions via tmux).
    // DESTRUCTIVE-ish (types into other sessions) ⇒ dark-shipped: unarmed it only
    // logs the plans; AIM_FLEET_STOP=1 arms delivery + the chore claim. 60s (the
    // janitor's cadence); AIM_FLEET_STOP_INTERVAL_MS overrides, 0 disables.
    try {
      const { startFleetStopScheduler } = await import('./lib/fleet-stop.ts')
      if (startFleetStopScheduler()) {
        console.log(
          `[Startup] fleet-stop scheduler started (60s, ${process.env.AIM_FLEET_STOP === '1' ? 'ARMED — kill-switch fan-out enabled' : 'detect-only: AIM_FLEET_STOP not set'})`,
        )
      }
    } catch (err) {
      console.warn('[Startup] fleet-stop init failed (non-fatal):', err?.message || err)
    }

    // ── absorbed cold-cache-clear lane (TRDD parent KCRMSNL7; janitor 9ZPU69UC) ─
    // Shell-out contract: dispatcher-stub.py --run-cold-cache-clear (argv only,
    // zero janitor imports). Version-gated per beat on the 3.3.19 flag branch in
    // the NEWEST cached dispatch.py — the lane self-activates when that release
    // rolls in. AIM_COLD_CACHE_CLEAR=1 arms; unarmed = inert (their beat has no
    // read-only half to detect with). 5min (their cadence).
    try {
      const { startColdCacheClearScheduler } = await import('./lib/cold-cache-clear.ts')
      if (startColdCacheClearScheduler()) {
        console.log(
          `[Startup] cold-cache-clear scheduler started (5m, ${process.env.AIM_COLD_CACHE_CLEAR === '1' ? 'ARMED — claims when the 3.3.19 launcher is cached' : 'inert: AIM_COLD_CACHE_CLEAR not set'})`,
        )
      }
    } catch (err) {
      console.warn('[Startup] cold-cache-clear init failed (non-fatal):', err?.message || err)
    }

    // ── §D4 approval-ladder watchdog (TRDD-AYBAMFN2 / TGNU1EP7, 3P-ZON-11) ────
    // The TRDD governance sweep's ONE scheduled host — the server owns the
    // authority-ladder model, so it owns the enforcement (the janitor would be
    // enforcing a contract it does not own). Reporting-only: logs every run
    // (the run line IS the liveness evidence) and writes the report the MANAGER
    // drains to reports/trdd-watchdog/. 6 h cadence; AIM_TRDD_WATCHDOG_INTERVAL_MS
    // overrides, 0 disables. Do NOT add a second host — two mechanisms with
    // independent cooldowns defeat each other (ai-maestro#51).
    try {
      const { startTrddWatchdogScheduler } = await import('./lib/trdd-watchdog-scheduler.ts')
      if (startTrddWatchdogScheduler()) {
        console.log('[Startup] TRDD §D4 watchdog scheduler started (6h, reporting-only)')
      }
    } catch (err) {
      console.warn('[Startup] TRDD §D4 watchdog init failed (non-fatal):', err?.message || err)
    }

    // ── Janitor status-document archiver (TRDD-TCKNOA72) ──────────────────────
    // The janitor's global-status HTML is an AUDIT ARTIFACT, and it is written to
    // the OS temp dir where it is swept — measured 2026-08-05, both of the USER's
    // sample documents were already gone. This watches for new ones and preserves
    // them, timestamped so none overwrites the last. It only COPIES; it never runs
    // the generator, so it can never open a browser window.
    try {
      const { startJanitorStatusArchiver } = await import('./lib/janitor-status-archive.ts')
      if (startJanitorStatusArchiver()) {
        console.log('[Startup] Janitor status archiver started (~/.aimaestro/janitor-reports/)')
      }
    } catch (err) {
      console.warn('[Startup] Janitor status archiver init failed (non-fatal):', err?.message || err)
    }

    // ── Pillar-index full verifier (TRDD-C4YJAUD9) ─────────────────────────────
    // TRDD-4VCXRHAY moved the index's whole-file `integrity_check` off the read path,
    // because running it on every open made the SAFETY MECHANISM the scaling wall (an
    // 11 ms graph query behind a 666 ms open). Correct — but it left the expensive half
    // with no caller except a benchmark, and a check nobody runs is a check that does
    // not exist: an index created once and never migrated again was never fully checked
    // again for the rest of its life. This is that caller.
    //
    // DETECT-ONLY, BY CONSTRUCTION — it repairs nothing (`3P-IDX-07`), and could not
    // even if allowed: `corpusKeyFor` is a one-way sha256(realpath), so from an index
    // FILE you cannot recover the corpus that rebuilds it. It takes BEGIN IMMEDIATE as a
    // contention probe and SKIPS on busy, so it can never delete under a live writer
    // (TRDD-YN8EQWYP). The repair lives where the corpus path lives:
    // `greptrdd index-verify --repair`. 6-hourly, first sweep delayed off the boot path;
    // AIM_PILLAR_INDEX_VERIFY_INTERVAL_MS overrides, 0 disables.
    try {
      const { startPillarIndexVerifyWatchdog } = await import('./lib/pillar/index-verify.ts')
      if (startPillarIndexVerifyWatchdog()) {
        console.log('[Startup] Pillar-index verifier started (full pass, detect-only; C4YJAUD9)')
      }
    } catch (err) {
      // A NATIVE module (better-sqlite3, capped at Node 25) sits under this. A server
      // that cannot load it must still boot — the index is an accelerator, never an
      // authority, so its verifier is not allowed to be a startup dependency.
      console.warn('[Startup] Pillar-index verifier init failed (non-fatal):', err?.message || err)
    }

    // ── Claude Code runtime-env enforcer (TRDD-QZL828OD) ───────────────────────
    // USER-ratified carve-out (2026-07-17): the harness cannot function without a
    // fixed set of Claude Code runtime env keys (+ one timeout) in the user-scope
    // ~/.claude/settings.json. Enforce them at boot and re-apply on drift. This is
    // NOT the forbidden user-scope PLUGIN write (`feedback_ai_maestro_never_installs_user_scope`):
    // it touches only the `env` runtime-behaviour object, never enabledPlugins or a
    // marketplace, so no AI-Maestro plugin leaks into the user's other projects.
    // It does NOT restart running agents — that needs the R42 restart extension (D1),
    // still unratified; new sessions pick the keys up at launch until then.
    try {
      const { enforceClaudeSettings, startClaudeSettingsEnforcerWatchdog } =
        await import('./lib/claude-settings-enforcer.ts')
      const r = enforceClaudeSettings()
      if (r.error) console.warn(`[Startup] Claude settings enforcer: ${r.error}`)
      else if (r.changed) console.log(`[Startup] Claude settings enforcer: applied ${r.applied.join(', ')}`)
      else console.log('[Startup] Claude settings enforcer: already conformant')
      if (startClaudeSettingsEnforcerWatchdog()) {
        console.log('[Startup] Claude settings-enforcer watchdog started (restore-on-drift)')
      }
    } catch (err) {
      console.warn('[Startup] Claude settings enforcer failed (non-fatal):', err?.message || err)
    }

    // R17 core-plugin compliance is enforced exclusively by the AIO Change*
    // pipelines and the wake gate:
    //   - InstallElement() PG01/PG02/PG05 post-gates
    //   - wakeAgent() R17 gate (services/agents-core-service.ts)
    //   - createSession() R17 defense-in-depth (services/sessions-service.ts)
    // No startup audit, no periodic loop — which is exactly why the `core-plugin`
    // invariant declares `triggers: ['wake']` and is skipped by the sweep above.
    // Stale registry entries are never mutated outside an explicit user-initiated
    // Change* operation.

    // Kill any orphaned creation-helper sessions on startup.
    // These zombie sessions can consume tokens indefinitely if not cleaned up.
    try {
      const { execFile } = await import('child_process')
      const { promisify } = await import('util')
      const execFileAsync = promisify(execFile)
      await execFileAsync('tmux', ['kill-session', '-t', '_aim-creation-helper']).catch(() => {})
      console.log('[Startup] Cleaned up orphaned _aim-creation-helper session (if any)')
    } catch { /* ignore — session might not exist */ }

    // #242 (TRDD-7123d51a §9 follow-up): system-level tracker.
    // Runs a single process-wide 60s scan of user-global marketplaces +
    // client-binary versions. Emits ledger entries for additions,
    // removals, and version changes. Non-fatal on failure — the agent
    // subconscious per-agent tracker keeps working regardless.
    try {
      const { getSystemTracker } = await import('./lib/system-tracker.ts')
      getSystemTracker().start()
      console.log('[Startup] System-tracker started (marketplaces + client-binary versions)')
    } catch (err) {
      console.warn('[Startup] System-tracker start failed (non-fatal):', err?.message?.slice(0, 120))
    }

    // Normalize agent hostIds on startup (Phase 1: AMP Protocol Fix)
    // This ensures all agents have canonical hostIds for proper AMP addressing
    setTimeout(async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/api/agents/normalize-hosts`, {
          method: 'POST',
          signal: AbortSignal.timeout(10000)
        })
        if (response.ok) {
          const result = await response.json()
          if (result.result?.updated > 0) {
            console.log(`[Host ID Normalization] Fixed ${result.result.updated} agent(s) with inconsistent hostIds`)
          }
        }
      } catch (error) {
        console.error('[Host ID Normalization] Startup normalization failed:', error.message)
      }
    }, 2000) // Run after 2 seconds to ensure routes are ready

    // Sync agent directory with peers on startup (Phase 3: AMP Protocol Fix)
    setTimeout(async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/api/agents/directory/sync`, {
          method: 'POST',
          signal: AbortSignal.timeout(30000)  // 30s timeout for sync
        })
        if (response.ok) {
          const result = await response.json()
          if (result.result?.newAgents > 0) {
            console.log(`[Agent Directory] Startup sync: discovered ${result.result.newAgents} new agent(s)`)
          }
        }
      } catch (error) {
        console.error('[Agent Directory] Startup sync failed:', error.message)
      }
    }, 5000) // Run after 5 seconds (after host sync has a chance to complete)

    // Sync with remote hosts on startup (register ourselves with known peers)
    setTimeout(async () => {
      try {
        const hostsResponse = await fetch(`http://127.0.0.1:${port}/api/hosts`)
        const hostsData = await hostsResponse.json()
        // SF-055: Use isSelf() + enabled check instead of deprecated h.type === 'remote'
        const remoteHosts = (hostsData.hosts || []).filter(h => !isSelf(h.id) && h.enabled !== false)

        if (remoteHosts.length > 0) {
          console.log(`[Host Sync] Registering with ${remoteHosts.length} remote host(s) on startup...`)

          const selfResponse = await fetch(`http://127.0.0.1:${port}/api/hosts/identity`)
          const selfData = await selfResponse.json()

          for (const host of remoteHosts) {
            try {
              const response = await fetch(`${host.url}/api/hosts/register-peer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  host: selfData.host,
                  source: { initiator: selfData.host.id, timestamp: new Date().toISOString() }
                }),
                signal: AbortSignal.timeout(10000)
              })

              if (response.ok) {
                const result = await response.json()
                console.log(`[Host Sync] Registered with ${host.name}: ${result.alreadyKnown ? 'already known' : 'newly registered'}`)
              } else {
                console.log(`[Host Sync] Failed to register with ${host.name}: HTTP ${response.status}`)
              }
            } catch (error) {
              console.log(`[Host Sync] Could not reach ${host.name}: ${error.message}`)
            }
          }
        }
      } catch (error) {
        console.error('[Host Sync] Startup peer sync failed:', error.message)
      }
    }, 5000) // Wait 5 seconds for server to fully initialize

    // NOTE: tailscale serve is NOT used. The server binds directly to 0.0.0.0
    // with an IP filter that only allows localhost + Tailscale IPs (100.x.x.x).
    // This is simpler and avoids the static file serving bugs in tailscale serve's HTTP proxy.

    // Agent initialization on startup is DISABLED to avoid CPU spike
    // Agents will be initialized on-demand when accessed via API
    // The subconscious processes will start when an agent is first accessed
    // To manually trigger indexing, call /api/agents/{id}/index-delta
    console.log('[AgentStartup] Startup indexing disabled - agents will initialize on-demand')

    // Purge expired governance requests on startup, then every 24 hours
    try {
      const { purgeOldRequests } = await import('./lib/governance-request-registry.ts')
      const result = await purgeOldRequests()
      if (result.purged > 0 || result.expired > 0) {
        console.log(`[Governance] Startup purge: ${result.purged} removed, ${result.expired} expired`)
      }
      setInterval(async () => {
        try {
          const result = await purgeOldRequests()
          if (result.purged > 0 || result.expired > 0) {
            console.log(`[Governance] Periodic purge: ${result.purged} removed, ${result.expired} expired`)
          }
        } catch (err) {
          console.error('[Governance] Periodic purge failed:', err.message)
        }
      }, 24 * 60 * 60 * 1000) // 24 hours
    } catch (error) {
      console.error('[Governance] Failed to initialize request purge:', error.message)
    }

    // Start periodic orphaned PTY cleanup to prevent leaks
    startOrphanedPtyCleanup()

    // Auto-restore agents that were active before an unclean shutdown.
    // pm2's LaunchAgent brings this server back after a reboot/power-loss, but
    // the agent tmux sessions are gone — this re-wakes the personas that were
    // running at crash time (the registry's frozen status:'active' set).
    // Delayed ~12s so the host-id / directory-sync / peer-registration tasks
    // above (which fire on +2s/+5s timers) settle first, and staggered inside
    // the service so we don't spawn every client at once.
    // Disable with AIM_DISABLE_BOOT_RESTORE=1.
    setTimeout(async () => {
      try {
        // Bootstrap sessions.json from the registry if it went missing (defensive,
        // non-destructive — no-op when the file already has entries), then restore.
        const { ensureSessionsJsonBootstrapped, reconcileOrphanPanesOnBoot } = await import('./services/session-reconcile-service.ts')
        ensureSessionsJsonBootstrapped()
        // TRDD-13MZ7EFO: kill any tmux pane that survived the restart but has
        // no program running inside it (bare shell prompt) BEFORE restoring
        // active agents below -- otherwise the restore's wakeAgent call sees
        // `runtime.sessionExists() === true`, short-circuits, and never
        // reaches the R17 wake-gate that reinstalls a missing core plugin.
        await reconcileOrphanPanesOnBoot()
        const { restoreActiveAgentsOnBoot } = await import('./services/boot-restore-service.ts')
        await restoreActiveAgentsOnBoot()

        // TRDD-NIU5RQ1S — report whether this HOST will actually bring us back after a power loss.
        // Everything above is unreachable if pm2 itself never starts at boot, and that gap is
        // otherwise completely invisible: `pm2 save` makes it LOOK configured while nothing runs
        // `pm2 resurrect`. Logged right after the restore so the two read together.
        try {
          const { detectBootPersistence } = await import('./lib/boot-persistence.ts')
          const boot = detectBootPersistence()
          if (boot.willSurviveReboot) console.log(`[BootPersistence] ${boot.message}`)
          else console.warn(`[BootPersistence] ${boot.message}`)
        } catch (err) {
          console.warn('[BootPersistence] check unavailable:', err?.message || err)
        }
      } catch (error) {
        console.error('[BootRestore] Failed to run startup session bootstrap / agent restore:', error.message)
      }
    }, 12000)
  })

  // Graceful shutdown - kill PTYs FIRST before closing server
  const gracefulShutdown = (signal) => {
    console.log(`[Server] Received ${signal}, shutting down gracefully...`)

    // Stop the auto-update scheduler so its setInterval doesn't keep the
    // event loop alive past the rest of the shutdown sequence. The
    // scheduler's timer is also unref()'d defensively, but explicit stop
    // is cheaper and clearer than relying on unref alone.
    try {
      import('./services/auto-update-service.ts')
        .then(m => { m.stopAutoUpdateScheduler(); m.stopAbsorbedDutyScheduler() })
        .catch(() => { /* best-effort */ })
    } catch { /* best-effort */ }

    // Close every settings fs.watch handle — they hold the event loop open
    // and, unlike the scheduler timers, cannot be unref'd collectively.
    try { settingsWatchHandle?.close() } catch { /* best-effort */ }

    // Cancel all auto-continue timers to prevent commands firing during teardown
    if (autoContinueTimers.size > 0) {
      console.log(`[Server] Cancelling ${autoContinueTimers.size} auto-continue timers...`)
      autoContinueTimers.forEach(({ timer }) => clearTimeout(timer))
      autoContinueTimers.clear()
    }

    // Close config-transaction SQLite DB (WAL journal flush)
    try {
      // Dynamic import because server.mjs can't statically import TypeScript
      import('./lib/config-transaction.ts').then(m => m.closeDb()).catch(() => {})
    } catch { /* best-effort */ }

    // Kill all PTY processes FIRST and synchronously
    const sessionCount = terminalSessions.size
    console.log(`[Server] Cleaning up ${sessionCount} PTY sessions...`)

    terminalSessions.forEach((state, sessionName) => {
      // Close log stream
      if (state.logStream) {
        try {
          state.logStream.end()
        } catch (e) {
          // Ignore
        }
      }
      // Kill PTY process only (NOT the process group — that kills tmux sessions)
      if (state.ptyProcess && state.ptyProcess.pid) {
        const pid = state.ptyProcess.pid
        console.log(`[Server] Killing PTY for ${sessionName} (pid: ${pid})`)
        try {
          // Use node-pty's kill with SIGTERM to let tmux detach cleanly
          state.ptyProcess.kill()
        } catch (e) {
          try {
            // Fallback to direct SIGTERM on the process
            process.kill(pid, 'SIGTERM')
          } catch (e2) {
            console.error(`[Server] Failed to kill PTY ${sessionName}:`, e2.message)
          }
        }
      }
    })

    // Clear the terminal sessions map
    terminalSessions.clear()
    console.log(`[Server] PTY cleanup complete`)

    // ── SRV-MAJOR-02 fix (2026-05-04) — close every WebSocket server ──
    // Previous shutdown only called `server.close()` which stops the
    // HTTP listener. WebSocket clients (browser terminals, AMP clients,
    // status feed, voice pipeline) stayed connected to a half-dead
    // server, never receiving a close frame and never reconnecting to
    // the new instance during a rolling restart.
    //
    // Walk every wss instance: terminate each open connection with a
    // 1001 "going away" close frame so clients trigger their normal
    // reconnection logic, then close() the server itself so it stops
    // accepting upgrades.
    const wsServers = [
      { name: 'wss', server: wss },
      { name: 'ampWss', server: ampWss },
      { name: 'statusWss', server: statusWss },
      { name: 'companionWss', server: companionWss },
    ]
    for (const { name, server: wsServer } of wsServers) {
      try {
        for (const client of wsServer.clients) {
          try {
            client.close(1001, 'server shutting down')
          } catch (e) {
            // Force-terminate stuck clients
            try { client.terminate() } catch { /* ignore */ }
          }
        }
        wsServer.close()
        console.log(`[Server] Closed ${name} (${wsServer.clients.size} client(s))`)
      } catch (e) {
        console.error(`[Server] Failed to close ${name}:`, e.message)
      }
    }

    // Now close the server
    server.close(() => {
      console.log('[Server] Shutdown complete')
      process.exit(0)
    })

    // Force exit after 5 seconds if server.close() hangs
    setTimeout(() => {
      console.log('[Server] Forced exit after timeout')
      process.exit(0)
    }, 5000)
  }

  // Handle both SIGTERM and SIGINT
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}

// =============================================================================
// MODE BRANCHING: full (Next.js + UI) vs headless (API-only)
// =============================================================================

if (MAESTRO_MODE === 'headless') {
  // Headless mode: standalone HTTP router, no Next.js
  import('./services/headless-router.ts').then(({ createHeadlessRouter }) => {
    const router = createHeadlessRouter()

    startServer(async (req, res, _parsedUrl) => {
      const handled = await router.handle(req, res)
      if (!handled) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Not found' }))
      }
    })

    console.log(`> Headless mode (API-only, no UI)`)
  }).catch((err) => {
    console.error('[Headless] Failed to load router:', err)
    process.exit(1)
  })
} else {
  // Full mode: Next.js handles all requests (pages + API routes)
  const next = (await import('next')).default
  const app = next({ dev, hostname, port })
  const handle = app.getRequestHandler()

  await app.prepare()

  startServer(async (req, res, parsedUrl) => {
    await handle(req, res, parsedUrl)
  })
}
