/**
 * Agents Core Service
 *
 * Pure business logic extracted from app/api/agents/** routes.
 * No HTTP concepts (Request, Response, NextResponse, headers) leak into this module.
 * API routes become thin wrappers that call these functions.
 *
 * Covers:
 *   GET    /api/agents                    -> listAgents / searchAgentsByQuery
 *   GET    /api/agents/[id]               -> getAgentById
 *   PATCH  /api/agents/[id]               -> updateAgentById
 *   POST   /api/agents/register           -> registerAgent
 *   GET    /api/agents/by-name/[name]     -> lookupAgentByName
 *   GET    /api/agents/unified            -> getUnifiedAgents
 *   GET    /api/agents/[id]/session       -> getAgentSessionStatus
 *   POST   /api/agents/[id]/session       -> linkAgentSession
 *   PATCH  /api/agents/[id]/session       -> sendAgentSessionCommand
 *   DELETE /api/agents/[id]/session       -> unlinkOrDeleteAgentSession
 *   POST   /api/agents/[id]/wake          -> wakeAgent
 *   POST   /api/agents/[id]/hibernate     -> hibernateAgent
 *   POST   /api/agents/startup            -> initializeStartup
 *   GET    /api/agents/startup            -> getStartupInfo
 *   POST   /api/agents/health             -> proxyHealthCheck
 */

import fs from 'fs'
import path from 'path'
import os from 'os'
import { execFileSync } from 'child_process'
import { v4 as uuidv4 } from 'uuid'
import type { AuthContext } from '@/lib/agent-auth'
import type {
  Agent,
  AgentSession,
  AgentSessionStatus,
  AgentStats,
  UpdateAgentRequest,
} from '@/types/agent'
import {
  parseSessionName,
  computeSessionName,
} from '@/types/agent'
import {
  // TRDD-YOS36TZI: saveAgents is deliberately NOT imported here any more. This
  // service must not write the registry file directly — every session-state
  // transition goes through linkSession/unlinkSession, which take the lock.
  loadAgents,
  createAgent,
  getAgent,
  getAgentBySession,
  updateAgent,
  deleteAgent,
  searchAgents,
  linkSession,
  unlinkSession,
  revokeSessionSecret,
} from '@/lib/agent-registry'
import { resolveAgentIdentifier } from '@/lib/messageQueue'
import { getHosts, getSelfHost, getSelfHostId, isSelf } from '@/lib/hosts-config'
import { persistSession, unpersistSession } from '@/lib/session-persistence'
import { resolveLaunchArgs } from '@/services/agent-launch-args'
import { initAgentAMPHome, getAgentAMPDir } from '@/lib/amp-inbox-writer'
import { buildAgentSessionEnv } from '@/lib/session-env'
import { initializeAllAgents, getStartupStatus } from '@/lib/agent-startup'
import { sessionActivity, injectedPrompts } from '@/services/shared-state'
import { getRuntime, prepareShellForLaunch, preflightPaneKeychain, keychainRefusalText, SHELL_READY_TIMEOUT_MS } from '@/lib/agent-runtime'
import { isManager, isChiefOfStaffAnywhere } from '@/lib/governance'
import { isValidUuid } from '@/lib/validation'
import { loadTeams } from '@/lib/team-registry'
import { statePath } from '@/lib/ecosystem-constants'
import { getAgentCommand } from '@/lib/agent-commands'
import { readSubagentCount, evaluateExitGate } from '@/lib/session-safe-state'
import { peekNext, dequeueNext } from '@/lib/command-queue'
import type { CommandQueueEntry } from '@/lib/command-queue'
import type { Host } from '@/types/host'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

import { ServiceResult } from '@/types/service'
import { countAgentListStats } from '@/lib/agent-list-stats'
// NT-006: ServiceResult re-export removed — import directly from @/types/service

interface DiscoveredSession {
  name: string
  workingDirectory: string
  status: 'active' | 'idle' | 'disconnected'
  createdAt: string
  lastActivity: string
  windows: number
}

interface HostAgentResponse {
  agents: Agent[]
  stats: AgentStats
  hostInfo: {
    id: string
    name: string
    url: string
  }
}

interface UnifiedAgentResult {
  agent: Agent
  sourceHost: {
    id: string
    name: string
    url: string
  }
  qualifiedName: string // agent@host format
}

interface HostFetchResult {
  host: Host
  success: boolean
  agents: Agent[]
  stats: AgentStats | null
  error?: string
}

export interface RegisterAgentParams {
  // WorkTree format
  sessionName?: string
  workingDirectory?: string
  // Cloud agent format
  id?: string
  deployment?: {
    cloud?: {
      websocketUrl: string
    }
  }
  // NT-006: Replaced index signature with explicit field for cloud-specific extras
  cloudConfig?: Record<string, unknown>
  /** SVC2-CRIT-04 fix (2026-05-06): caller must prove identity before any registry write */
  authContext: AuthContext
}

export interface WakeAgentParams {
  startProgram?: boolean
  sessionIndex?: number
  program?: string
  /** Auth context. REQUIRED — see HibernateAgentParams.authContext for why. */
  authContext: import('@/lib/agent-auth').AuthContext
  /**
   * Relaunch the client so it CONTINUES its previous conversation instead of starting a fresh
   * one (TRDD-NIU5RQ1S). Set by boot-restore after a crash or blackout: an agent that comes back
   * alive in the right repo but with an empty context has been RESTARTED, not resumed, and the
   * work it was mid-way through is gone.
   *
   * Opt-in rather than the default: it changes what the agent believes about the world, so the
   * caller must mean it. Best-effort by construction — it is skipped when no prior transcript
   * exists, and when the client's resume verb is not a plain flag (see the launch site).
   */
  /** Resume the client's last conversation on launch. Defaults TRUE — pass false ONLY for a
   *  brand-new agent's first launch, which has no conversation to resume. */
  continueConversation?: boolean
}

export interface HibernateAgentParams {
  sessionIndex?: number
  /**
   * Auth context. REQUIRED, and deliberately not optional (TRDD-FRRJ80YQ).
   * An optional authContext plus a `if (authContext)` gate means OMITTING it succeeds — the
   * silent bypass element-management-service.gate0Auth already paid to remove. Internal callers
   * pass `buildSystemAuthContext()` / `{ isSystemOwner: true }`, which the gate short-circuits.
   */
  authContext: import('@/lib/agent-auth').AuthContext
}

export interface AgentSessionCommandParams {
  command: string
  requireIdle?: boolean
  addNewline?: boolean
  /**
   * Which authorization action this send is. Defaults to 'send-command', which
   * R42 REVOKES cross-agent — that default is the safe one and must stay.
   *
   * 'unblock-prompt' is the R42.8 exception and is NOT a bypass switch: setting
   * it buys a title-scoped gate (MANAGER any / COS own-team / never an
   * ASSISTANT) AND a precondition the caller cannot opt out of — the target must
   * actually BE blocked on a pending prompt. So it can never carry new work into
   * an idle agent, which is the line between unblocking and driving.
   */
  authAction?: 'send-command' | 'unblock-prompt'
}

export interface LinkSessionParams {
  sessionName: string
  workingDirectory?: string
}

export interface UnlinkSessionParams {
  kill?: boolean
  deleteAgent?: boolean
  // Which session index to target when computing the tmux session name (defaults to 0)
  sessionIndex?: number
}

export interface UnifiedAgentsParams {
  query?: string | null
  includeOffline?: boolean
  timeout?: number
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Idle threshold in milliseconds (30 seconds) */
const IDLE_THRESHOLD_MS = 30 * 1000

// ---------------------------------------------------------------------------
// Internal helpers (shared across multiple endpoints)
// ---------------------------------------------------------------------------

/** Check if a session is idle based on activity threshold */
function isSessionIdle(sessionName: string): boolean {
  const activity = sessionActivity.get(sessionName)
  if (!activity) return true // No activity recorded = idle
  return (Date.now() - activity) > IDLE_THRESHOLD_MS
}

/**
 * Strips unsafe characters from CLI arguments. Allows: a-z A-Z 0-9 single space - _ . = / : ~ @
 *
 * SVC2-MAJ-03 fix (2026-05-06): the previous regex used `\s` (which matches
 * `\n`, `\r`, `\t`, `\v`). A newline reaching a tmux send-keys command would
 * inject a second shell command after the legitimate claude/codex/aider
 * invocation. Dropping `\s` for a literal space and removing the comma keeps
 * the allowlist tight to what real CLI flags actually use.
 */
function sanitizeArgs(args: string): string {
  return args.replace(/[^a-zA-Z0-9 \-_.=/:~@]/g, '').trim()
}

/** Resolve program name to CLI command */
function resolveStartCommand(program: string): string {
  // SF-008: Removed redundant `|| program.includes('claude code')` — 'claude code' always matches 'claude' first
  if (program.includes('claude')) {
    return 'claude'
  } else if (program.includes('codex')) {
    return 'codex'
  } else if (program.includes('aider')) {
    return 'aider'
  } else if (program.includes('cursor')) {
    return 'cursor'
  } else if (program.includes('gemini')) {
    return 'gemini'
  } else if (program.includes('opencode')) {
    return 'opencode'
  } else if (program.includes('openclaw')) {
    // SF-009: Keep resolveStartCommand in sync with sessions-service program resolution
    return 'openclaw'
  }
  return 'claude' // Default
}

/**
 * Discover all tmux sessions on this host
 */
async function discoverLocalSessions(): Promise<DiscoveredSession[]> {
  try {
    const runtime = getRuntime()
    const discovered = await runtime.listSessions()

    return discovered.map(disc => {
      const activityTimestamp = sessionActivity.get(disc.name)

      let lastActivity: string
      let status: 'active' | 'idle' | 'disconnected'

      if (activityTimestamp) {
        lastActivity = new Date(activityTimestamp).toISOString()
        const secondsSinceActivity = (Date.now() - activityTimestamp) / 1000
        status = secondsSinceActivity > 3 ? 'idle' : 'active'
      } else {
        lastActivity = disc.createdAt
        status = 'disconnected'
      }

      return {
        name: disc.name,
        workingDirectory: disc.workingDirectory,
        status,
        createdAt: disc.createdAt,
        lastActivity,
        windows: disc.windows,
      }
    })
  } catch (error) {
    console.error('[Agents] Error discovering local sessions:', error)
    return []
  }
}

/**
 * Lightweight struct for tmux sessions not linked to any registered agent.
 * NOT stored in registry. NOT given a subconscious. Zero resource cost.
 * Displayed in the sidebar as "Unregistered Sessions" for user adoption.
 */
export interface UnregisteredSession {
  tmuxSessionName: string
  workingDirectory: string
  createdAt: string
  windows: number
  paneCommand?: string
  programRunning?: boolean
  /** From session history: the agent name that originally owned this session */
  originalAgentName?: string
  /** From session history: the agent label/persona name */
  originalAgentLabel?: string
  /** From session history: the agent ID (may no longer exist in registry) */
  originalAgentId?: string
  /** From session history: the AI client used */
  originalProgram?: string
  /** From session history: the CLI arguments */
  originalProgramArgs?: string
}

/**
 * Check what process is running in the tmux pane (e.g., "claude", "zsh", "node").
 *
 * SVC2-MAJ-04 fix (2026-05-06): the previous implementation interpolated
 * `tmuxSessionName` into a template literal that was then handed to a shell
 * via execSync. While createSession/wakeAgent enforce the
 * `^[a-zA-Z0-9_@.-]+$` regex when minting names, restoreSessions reads
 * persisted-session names without re-validating, and a corrupted persistence
 * file could leak a name like `"; rm -rf /"`. We now (a) reject any name
 * that doesn't match the canonical tmux-name regex up front, and (b) shell
 * out via execFileSync (no shell, argv passed directly) so even if a name
 * sneaks through, it is treated as a literal string by tmux rather than
 * being parsed by /bin/sh.
 */
export function getPaneCommand(tmuxSessionName: string): { paneCommand: string; programRunning: boolean; paneCurrentPath: string } {
  const SHELL_COMMANDS = new Set(['zsh', 'bash', 'sh', 'fish', 'tcsh', 'csh', 'dash'])
  // Defence-in-depth: refuse pathological names before they reach any process spawn
  if (!tmuxSessionName || !/^[a-zA-Z0-9_@.-]+$/.test(tmuxSessionName)) {
    return { paneCommand: '', programRunning: false, paneCurrentPath: '' }
  }
  try {
    const cmd = execFileSync(
      'tmux',
      ['list-panes', '-t', tmuxSessionName, '-F', '#{pane_current_command}|#{pane_current_path}'],
      { encoding: 'utf-8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim()
    const firstLine = cmd.split('\n')[0] || ''
    const sepIdx = firstLine.indexOf('|')
    const paneCommand = sepIdx >= 0 ? firstLine.slice(0, sepIdx) : firstLine
    const paneCurrentPath = sepIdx >= 0 ? firstLine.slice(sepIdx + 1) : ''
    return { paneCommand, programRunning: !SHELL_COMMANDS.has(paneCommand), paneCurrentPath }
  } catch {
    return { paneCommand: '', programRunning: false, paneCurrentPath: '' }
  }
}

/**
 * Merge agent with runtime session status and host info
 */
function mergeAgentWithSession(
  agent: Agent,
  sessionStatus: AgentSessionStatus,
  hostId: string,
  hostName: string,
  hostUrl: string,
  isOrphan: boolean
): Agent {
  return {
    ...agent,
    hostId,
    hostName,
    hostUrl,
    session: sessionStatus,
    isOrphan
  }
}

/**
 * Set up AMP environment for an agent in a tmux session.
 * Non-fatal -- agent still works without AMP.
 */
async function setupAMPForSession(
  sessionName: string,
  agentName: string,
  agentId?: string
): Promise<string> {
  let ampDir = ''
  try {
    const runtime = getRuntime()
    await initAgentAMPHome(agentName, agentId)
    ampDir = getAgentAMPDir(agentName, agentId)
    await runtime.setEnvironment(sessionName, 'AMP_DIR', ampDir)
    await runtime.setEnvironment(sessionName, 'AIM_AGENT_NAME', agentName)
    if (agentId) {
      await runtime.setEnvironment(sessionName, 'AIM_AGENT_ID', agentId)
    }
    await runtime.unsetEnvironment(sessionName, 'CLAUDECODE')
    console.log(`[Agents] Set AMP_DIR=${ampDir} for agent ${agentName}`)
  } catch (ampError) {
    console.warn(`[Agents] Could not set up AMP for ${agentName}:`, ampError)
  }
  return ampDir
}

// TRDD-YOS36TZI: `updateAgentSessionInRegistry` lived here — a private,
// UNLOCKED re-implementation of exactly what lib/agent-registry.ts's
// linkSession/unlinkSession already do (loadAgents -> mutate -> saveAgents, with
// no withLock and no cache invalidation). Two writers for one fact: its
// read-modify-write raced the /api/sessions poll's LOCKED linkSession, so either
// write could be lost. Wake/hibernate now call the registry's own primitives —
// one writer, under the lock. Do not reintroduce a local copy; if a transition
// needs something the primitives lack, add it THERE (as `incrementLaunch` was).

// ===========================================================================
// PUBLIC API -- called by API routes
// ===========================================================================

// ---------------------------------------------------------------------------
// GET /api/agents -- list agents with tmux discovery + search
// ---------------------------------------------------------------------------

export async function listAgents(): Promise<ServiceResult<{
  agents: Agent[]
  unregisteredSessions: UnregisteredSession[]
  stats: AgentStats
  hostInfo: { id: string; name: string; url: string; isSelf: boolean }
}>> {
  try {
    const selfHost = getSelfHost()
    const hostName = selfHost?.name || os.hostname()
    const hostId = selfHost?.id || hostName
    const hostUrl = selfHost?.url || `http://${os.hostname().toLowerCase()}:23000`

    // 1. Load all registered agents from this host's registry (exclude soft-deleted)
    const agents = loadAgents().filter(a => !a.deletedAt)

    // 2. Discover local tmux sessions
    const discoveredSessions = await discoverLocalSessions()
    console.log(`[Agents] Found ${discoveredSessions.length} local tmux session(s)`)

    // 3. Group discovered sessions by agent name (NORMALIZED TO LOWERCASE)
    const sessionsByAgentName = new Map<string, DiscoveredSession[]>()
    for (const session of discoveredSessions) {
      const { agentName } = parseSessionName(session.name)
      const normalizedName = agentName.toLowerCase()
      if (!sessionsByAgentName.has(normalizedName)) {
        sessionsByAgentName.set(normalizedName, [])
      }
      sessionsByAgentName.get(normalizedName)!.push(session)
    }

    // 4. Process agents and update their session status
    const resultAgents: Agent[] = []
    // (orphan creation removed — unregistered sessions collected in step 5 instead)
    const processedAgentNames = new Set<string>()

    for (const agent of agents) {
      // Use agent.id as last-resort fallback so agents without a name are never silently dropped
      const agentName = agent.name || agent.id
      if (!agentName) continue

      const normalizedAgentName = agentName.toLowerCase()
      processedAgentNames.add(normalizedAgentName)

      // BUG-018 fix: Also check for sessions named <uuid>@<hostId> (created by CreateAgent AIO)
      const uuidSessionKey = `${agent.id}@${hostId}`.toLowerCase()
      if (uuidSessionKey !== normalizedAgentName) {
        processedAgentNames.add(uuidSessionKey)
      }

      const agentSessions = sessionsByAgentName.get(normalizedAgentName)
        || sessionsByAgentName.get(uuidSessionKey)
        || []

      // Build updated sessions array from discovered tmux sessions
      const updatedSessions: AgentSession[] = []
      for (const session of agentSessions) {
        const { index } = parseSessionName(session.name)
        updatedSessions.push({
          index,
          status: 'online',
          workingDirectory: session.workingDirectory,
          createdAt: session.createdAt,
          lastActive: session.lastActivity,
        })
      }

      // Add offline sessions from registry that weren't discovered
      const existingSessions = agent.sessions || []
      for (const existingSession of existingSessions) {
        const alreadyUpdated = updatedSessions.some(s => s.index === existingSession.index)
        if (!alreadyUpdated) {
          updatedSessions.push({
            ...existingSession,
            status: 'offline',
          })
        }
      }

      updatedSessions.sort((a, b) => a.index - b.index)

      const hasOnlineSession = updatedSessions.some(s => s.status === 'online')

      // Create session status for API response (backward compatibility)
      const onlineSession = updatedSessions.find(s => s.status === 'online')
      const primarySession = updatedSessions.find(s => s.index === 0) || updatedSessions[0]
      const onlineDiscoveredSession = onlineSession
        ? agentSessions.find(s => parseSessionName(s.name).index === onlineSession.index)
        : undefined

      const tmuxName = onlineDiscoveredSession?.name || computeSessionName(agentName, onlineSession?.index ?? 0)
      const paneInfo = onlineSession ? getPaneCommand(tmuxName) : { paneCommand: '', programRunning: false }

      const sessionStatus: AgentSessionStatus = onlineSession
        ? {
            status: 'online',
            tmuxSessionName: tmuxName,
            workingDirectory: onlineSession.workingDirectory,
            lastActivity: onlineSession.lastActive,
            windows: onlineDiscoveredSession?.windows,
            hostId,
            hostName,
            ...paneInfo,
          }
        : {
            status: 'offline',
            workingDirectory: agent.workingDirectory || primarySession?.workingDirectory,
            windows: undefined,
            hostId,
            hostName,
          }

      const updatedAgent: Agent = {
        ...agent,
        // Preserve the canonical name/alias fields; do not promote alias to name
        name: agent.name,
        alias: agent.alias,
        sessions: updatedSessions,
        // P5RB1L01: a tmux session whose pane is a bare shell (client exited/never launched) is
        // NOT a live agent. 'idle' is the existing AgentStatus value for "session exists, client
        // not running" (the UI's 'Exited' state keys on the same paneInfo.programRunning). Reuses
        // the getPaneCommand result above, so no extra tmux call per agent per poll.
        status: !hasOnlineSession ? 'offline' : paneInfo.programRunning ? 'active' : 'idle',
        // Use the actual lastActive from the online session rather than the current timestamp
        // so the field reflects true last activity, not the polling time
        lastActive: (onlineSession?.lastActive ?? agent.lastActive) || new Date().toISOString(),
      }

      resultAgents.push(mergeAgentWithSession(updatedAgent, sessionStatus, hostId, hostName, hostUrl, false))
    }

    // 5. Collect unregistered sessions (tmux sessions with no matching agent).
    // These are NOT agents — they are displayed as "potential agents" in the UI.
    // Zero resource cost: no UUID, no registry entry, no subconscious.
    const unregisteredSessions: UnregisteredSession[] = []
    for (const [agentName, sessions] of sessionsByAgentName.entries()) {
      if (!processedAgentNames.has(agentName)) {
        const primarySession = sessions[0]
        const paneInfo = getPaneCommand(primarySession.name)
        unregisteredSessions.push({
          tmuxSessionName: primarySession.name,
          workingDirectory: primarySession.workingDirectory || '',
          createdAt: primarySession.createdAt,
          windows: primarySession.windows,
          ...paneInfo,
        })
      }
    }
    // Enrich unregistered sessions with history data (original agent name)
    if (unregisteredSessions.length > 0) {
      try {
        const { lookupSessionAgents } = await import('@/lib/session-history')
        const historyMap = lookupSessionAgents(unregisteredSessions.map(s => s.tmuxSessionName))
        for (const session of unregisteredSessions) {
          const entry = historyMap[session.tmuxSessionName]
          if (entry) {
            session.originalAgentName = entry.agentName
            session.originalAgentLabel = entry.agentLabel
            session.originalAgentId = entry.agentId
            session.originalProgram = entry.program
            session.originalProgramArgs = entry.programArgs
          }
        }
      } catch { /* history file missing or corrupt — no enrichment */ }
      console.log(`[Agents] Found ${unregisteredSessions.length} unregistered tmux session(s) (not auto-registered — awaiting user adoption)`)
    }

    // 7. Sort: online agents first, then alphabetically by name
    resultAgents.sort((a, b) => {
      if (a.session?.status === 'online' && b.session?.status !== 'online') return -1
      if (a.session?.status !== 'online' && b.session?.status === 'online') return 1
      const nameA = a.name || ''
      const nameB = b.name || ''
      return nameA.toLowerCase().localeCompare(nameB.toLowerCase())
    })

    return {
      data: {
        agents: resultAgents,
        unregisteredSessions,
        stats: {
          total: resultAgents.length,
          // P5RB1L01: count by the listed status, not by "tmux session exists"
          ...countAgentListStats(resultAgents),
          unregistered: unregisteredSessions.length,
        },
        hostInfo: {
          id: hostId,
          name: hostName,
          url: hostUrl,
          isSelf: true,
        },
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Agents] Failed to fetch agents:', error)
    return { error: 'Failed to fetch agents', status: 500 }
  }
}

// ---------------------------------------------------------------------------
// GET /api/agents?q=... -- search agents
// ---------------------------------------------------------------------------

export function searchAgentsByQuery(query: string): ServiceResult<{ agents: Agent[] }> {
  const agents = searchAgents(query)
  return { data: { agents }, status: 200 }
}

// ---------------------------------------------------------------------------
// GET /api/agents/[id] -- get agent by ID
// ---------------------------------------------------------------------------

export function getAgentById(id: string): ServiceResult<{ agent: Agent }> {
  try {
    const agent = getAgent(id)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }
    // Strip sensitive fields from API response
    const sanitized = { ...agent }
    if (sanitized.metadata) {
      const { sessionSecretHash, ...safeMetadata } = sanitized.metadata as Record<string, unknown>
      sanitized.metadata = safeMetadata as typeof sanitized.metadata
    }
    return { data: { agent: sanitized }, status: 200 }
  } catch (error) {
    console.error('Failed to get agent:', error)
    return { error: 'Failed to get agent', status: 500 }
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/agents/[id] -- update agent
// ---------------------------------------------------------------------------

// CHANGEABLE_FIELDS — the one canonical list of PATCH body fields that are
// routed through element-management-service Change* pipelines instead of the
// generic updateAgent() path. Any field NOT in this tuple falls through as a
// simple registry write.
//
// Why a tuple and not a Set: the `satisfies readonly (keyof UpdateAgentRequest)[]`
// constraint is what makes the compile-time check work — if a developer adds
// 'workingDirector' (typo) or 'unknown-field' here, TypeScript fails the build
// at this line instead of letting the typo slip through and ship a silent
// Change*-owned field leak to the generic path.
//
// Maintainer contract when adding a new field:
//   1. Add it to UpdateAgentRequest in types/agent.ts FIRST.
//   2. Add the key here. TypeScript will not let you use a string that is
//      not a key of UpdateAgentRequest.
//   3. Add the corresponding `if (changeableFields.<k> !== ...)` dispatch
//      inside updateAgentById — the compiler cannot enforce this automatically
//      (would require procedural codegen), so the runtime "anyChangeExecuted"
//      flag is the safety net. Every existing dispatch lives in ONE function,
//      so search-replace on `// Change<X>` comments reveals every site.
//   4. If the transition is destructive, add a sudo gate in
//      app/api/agents/[id]/route.ts PATCH (see R19 sudo-mode + security-registry.json).
//
// `alias` is a legacy alias for `name` — it is stripped from cleanBody too,
// but it is NOT a CHANGEABLE_FIELD because it does not have its own Change*
// dispatch. ChangeName absorbs it via `body.name || body.alias`.
export const CHANGEABLE_FIELDS = [
  'governanceTitle',
  'name',
  'workingDirectory',
  'avatar',
  'programArgs',
  'program',
  'githubRepo',
] as const satisfies readonly (keyof UpdateAgentRequest)[]

type ChangeableField = typeof CHANGEABLE_FIELDS[number]

// Legacy field names that ALSO dispatch to a Change* pipeline (via absorb-
// in-dispatcher semantics). Kept for sudo-gate coverage so PATCH routes that
// still receive `alias` (deprecated in UpdateAgentRequest, absorbed by
// ChangeName via `body.name || body.alias`) don't bypass the security gate.
export const CHANGEABLE_FIELD_ALIASES = ['alias'] as const

/**
 * Return true when `body` carries any field that will dispatch through a
 * Change* pipeline. Used by the PATCH route to decide whether the whole
 * request requires a sudo token (PROP #1 — see route-level comment for
 * the security rationale). Callers may pass any object shape; non-UA
 * bodies return false.
 */
export function bodyHasChangeableField(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  const bodyKeys = Object.keys(body as Record<string, unknown>)
  if (bodyKeys.length === 0) return false
  for (const field of CHANGEABLE_FIELDS) {
    if (bodyKeys.includes(field)) return true
  }
  for (const alias of CHANGEABLE_FIELD_ALIASES) {
    if (bodyKeys.includes(alias)) return true
  }
  return false
}

export async function updateAgentById(id: string, body: UpdateAgentRequest, requestingAgentId?: string | null, authContext?: AuthContext): Promise<ServiceResult<{ agent: Agent; restartNeeded?: boolean; warnings?: string[] }>> {
  // Side-channel data collected from Change* pipelines that needs to reach
  // the PATCH response body (e.g. ChangeClient's restartNeeded flag, which
  // the UI useRestartQueue hook reads to auto-enqueue the agent for restart).
  //
  // BUG-003 fix: before this commit, ChangeClient's failures AND its
  // restartNeeded return value were both silently swallowed by a
  // try/catch { console.warn } block — the PATCH returned 200 OK even when
  // ChangeClient aborted mid-flight, causing the UI to show a green check
  // for a client change that never happened. Now ChangeClient failures are
  // promoted to returned errors, and its restartNeeded flag is propagated
  // into the PATCH response body.
  const sideChannel: { restartNeeded?: boolean; warnings?: string[] } = {}
  try {
    // Check if agent exists and is not soft-deleted
    const existing = getAgent(id, true) // include deleted to distinguish 404 vs 410
    if (!existing) {
      return { error: 'Agent not found', status: 404 }
    }
    if (existing.deletedAt) {
      return { error: 'Cannot update a deleted agent', status: 410 }
    }

    // Layer 5: When a requesting agent is identified, enforce governance roles
    // CC-GOV-005: No self-modification — consistent with RBAC rule in authorization.ts
    if (requestingAgentId) {
      const isReqManager = isManager(requestingAgentId)
      const isReqCOS = isChiefOfStaffAnywhere(requestingAgentId)

      if (!isReqManager && !isReqCOS) {
        // Check if requester is COS of a team the target agent belongs to
        const teams = loadTeams()
        const closedTeams = teams.filter(t => t.type === 'closed')
        const agentTeams = closedTeams.filter(t => t.agentIds.includes(id))
        const isOwningCOS = agentTeams.some(t => t.chiefOfStaffId === requestingAgentId)

        if (!isOwningCOS) {
          return { error: 'Only MANAGER or owning Chief-of-Staff can update this agent', status: 403 }
        }
      }
    }

    // Fields handled by Change* functions — strip from body, call Change* separately.
    // Keys are typed against ChangeableField so TypeScript refuses to compile
    // if a field is missing from CHANGEABLE_FIELDS or carries a typo.
    // Values preserve their original UpdateAgentRequest types via a mapped
    // type — downstream consumers like ChangeTitle still receive
    // `AgentRole | null | undefined` instead of `unknown`.
    // `name` also falls back to the legacy `body.alias` (deprecated) so
    // callers that still send the old field name continue to work — the
    // fallback is intentional and lives here, not in CHANGEABLE_FIELDS.
    const changeableFields: { [K in ChangeableField]: UpdateAgentRequest[K] } = {
      governanceTitle: body.governanceTitle,
      name: body.name || body.alias,
      workingDirectory: body.workingDirectory,
      avatar: body.avatar,
      programArgs: body.programArgs,
      program: body.program,
      // R19.2: githubRepo is a MAINTAINER-title attribute. Must be forwarded to
      // ChangeTitle's options (Gate 9a validates "owner/repo" format and repo
      // uniqueness). We also strip it from cleanBody below so updateAgent does
      // not leak-write it to the registry for non-maintainer transitions — the
      // ChangeTitle pipeline is the single source of truth for this field.
      githubRepo: body.githubRepo,
    }

    // Strip changeable fields from body so updateAgent only handles simple fields.
    // Driven by CHANGEABLE_FIELDS so that adding a new entry there automatically
    // strips it here — no more two-place drift.
    const cleanBody: UpdateAgentRequest = { ...body }
    for (const field of CHANGEABLE_FIELDS) {
      delete cleanBody[field]
    }
    // Legacy alias for `name` — ChangeName reads it via `body.name || body.alias`
    // above, so the generic updateAgent path must not see it.
    delete cleanBody.alias

    // Execute simple updateAgent for remaining fields (tags, label, model, etc.).
    //
    // Below the AIO line (R21.4 documentation): this updateAgent IS the
    // dispatcher — the AIO function for the PATCH /api/agents/[id] route.
    // CHANGEABLE_FIELDS above pulls out everything that has its own AIO
    // pipeline; what remains in cleanBody is the simple-write tail (tags,
    // basic display fields). Routing those through their own AIOs would
    // be circular — the dispatcher is the single chokepoint that enforces
    // auth + ledger emit + the Change* pipeline routing.
    const agent = await updateAgent(id, cleanBody)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    // Execute Change* functions for fields that need gated validation
    let anyChangeExecuted = false

    // ChangeTitle — governance title transitions
    // BUG-014 fix: detect old title from ALL sources (registry + governance.json + team COS),
    // not just the registry field. This mirrors ChangeTitle Gate 5 logic.
    let oldTitle = existing.governanceTitle || null
    if (!oldTitle) {
      try {
        const { isManager, isChiefOfStaffAnywhere } = await import('@/lib/governance')
        if (isManager(id)) oldTitle = 'manager'
        else if (isChiefOfStaffAnywhere(id)) oldTitle = 'chief-of-staff'
      } catch { /* best effort */ }
    }
    const newTitle = changeableFields.governanceTitle !== undefined
      ? (changeableFields.governanceTitle || null)
      : oldTitle
    // SVC2-MAJ-05 fix (2026-05-06): Change* failures used to be silently
    // swallowed by `try/catch { console.warn }` blocks — the PATCH still
    // returned 200 OK with a stale agent record, mirroring the BUG-003
    // root cause that ChangeClient already addresses below. Each Change*
    // failure now becomes a returned ServiceResult error; throw paths get
    // mapped to 500. The asymmetry that left non-ChangeClient mutations
    // failing invisibly is closed.
    // A repo re-point is a CHANGE even when the title is not. githubRepo is
    // stripped from cleanBody above (so updateAgent cannot leak-write it), which
    // makes ChangeTitle the field's only writer — so gating the call on the TITLE
    // alone dropped `PATCH { githubRepo }` on an agent that is already MAINTAINER:
    // nothing validated it, nothing stored it, and the route still answered 200 OK
    // with a stale record. The SCEN-020 fix closed the unvalidated leak-write and
    // opened this hole; before it the value at least landed.
    const requestedRepo = typeof changeableFields.githubRepo === 'string'
      ? changeableFields.githubRepo.trim()
      : ''
    const repoChangeRequested =
      requestedRepo.length > 0 && requestedRepo !== (existing.githubRepo || '')
    if (oldTitle !== newTitle || repoChangeRequested) {
      try {
        const { ChangeTitle } = await import('@/services/element-management-service')
        const ac = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        // R19.2: forward githubRepo from body.githubRepo into ChangeTitle's
        // options so Gate 9a receives it for MAINTAINER transitions. Before
        // this fix, PATCH { governanceTitle: 'maintainer', githubRepo: 'x/y' }
        // would reach ChangeTitle with no githubRepo, fail Gate 9a, and leave
        // the title unchanged — while the separate updateAgent(cleanBody)
        // call silently wrote githubRepo to the registry anyway (SCEN-020
        // BUG-001). Both paths are now covered: strip the field from
        // cleanBody (above) and pipe it through here.
        const titleOptions: { authContext: typeof ac; githubRepo?: string } = { authContext: ac }
        if (typeof changeableFields.githubRepo === 'string' && changeableFields.githubRepo.trim()) {
          titleOptions.githubRepo = changeableFields.githubRepo.trim()
        }
        const titleResult = await ChangeTitle(id, newTitle, titleOptions)
        if (!titleResult.success) {
          return { error: titleResult.error || 'ChangeTitle failed', status: 409 }
        }
        // OR-merge: any Change* signalling restartNeeded forces the
        // PATCH response to carry the flag. Required so the UI queues
        // a stop-and-restart for ANY plugin / element / governance
        // mutation that lands through PATCH /api/agents/[id], not
        // only ChangeClient (the historical asymmetry).
        if (titleResult.restartNeeded) sideChannel.restartNeeded = true
        anyChangeExecuted = true
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'ChangeTitle crashed', status: 500 }
      }
    }

    // ChangeName — agent name with uniqueness + tmux rename
    if (changeableFields.name && changeableFields.name !== existing.name) {
      try {
        const { ChangeName } = await import('@/services/element-management-service')
        const ac = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        const nameResult = await ChangeName(id, changeableFields.name, ac)
        if (!nameResult.success) {
          return { error: nameResult.error || 'ChangeName failed', status: 409 }
        }
        // ChangeName renames the tmux session — claude is still attached
        // to the same pane so no restart is strictly needed here, but if
        // a future Change* gate flips this to true the OR-merge below
        // honours it without further code changes.
        if ((nameResult as { restartNeeded?: boolean }).restartNeeded) sideChannel.restartNeeded = true
        anyChangeExecuted = true
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'ChangeName crashed', status: 500 }
      }
    }

    // ChangeFolder — working directory with path validation
    if (changeableFields.workingDirectory && changeableFields.workingDirectory !== existing.workingDirectory) {
      try {
        const { ChangeFolder } = await import('@/services/element-management-service')
        const ac2 = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        const folderResult = await ChangeFolder(id, changeableFields.workingDirectory, ac2)
        if (!folderResult.success) {
          return { error: folderResult.error || 'ChangeFolder failed', status: 409 }
        }
        // ChangeFolder sets restartNeeded=true: the agent's launch CWD
        // changes, so claude must be relaunched in the new dir.
        if ((folderResult as { restartNeeded?: boolean }).restartNeeded) sideChannel.restartNeeded = true
        anyChangeExecuted = true
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'ChangeFolder crashed', status: 500 }
      }
    }

    // ChangeAvatar — avatar path validation
    if (changeableFields.avatar && changeableFields.avatar !== existing.avatar) {
      try {
        const { ChangeAvatar } = await import('@/services/element-management-service')
        const ac3 = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        const avatarResult = await ChangeAvatar(id, changeableFields.avatar, ac3)
        if (!avatarResult.success) {
          return { error: avatarResult.error || 'ChangeAvatar failed', status: 409 }
        }
        // ChangeAvatar is cosmetic — no restart needed, but propagate
        // the flag if a future gate sets it.
        if ((avatarResult as { restartNeeded?: boolean }).restartNeeded) sideChannel.restartNeeded = true
        anyChangeExecuted = true
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'ChangeAvatar crashed', status: 500 }
      }
    }

    // ChangeCLIArgs — CLI argument sanitization
    if (changeableFields.programArgs !== undefined && changeableFields.programArgs !== existing.programArgs) {
      try {
        const { ChangeCLIArgs } = await import('@/services/element-management-service')
        const ac4 = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        const argsResult = await ChangeCLIArgs(id, changeableFields.programArgs, ac4)
        if (!argsResult.success) {
          return { error: argsResult.error || 'ChangeCLIArgs failed', status: 409 }
        }
        // ChangeCLIArgs sets restartNeeded=true: the new args only take
        // effect on the next claude launch.
        if ((argsResult as { restartNeeded?: boolean }).restartNeeded) sideChannel.restartNeeded = true
        anyChangeExecuted = true
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'ChangeCLIArgs crashed', status: 500 }
      }
    }

    // ChangeClient — AI client (program) change
    //
    // BUG-003 fix: ChangeClient failures MUST NOT be silently swallowed.
    // A client change is a destructive, non-atomic operation (R18: uninstalls
    // every plugin in the old client's format and re-emits them in the new
    // client's format). If it fails or aborts, the agent's on-disk plugin
    // state is in an indeterminate state and the UI MUST know about it.
    //
    // Status code choice:
    //   409 Conflict  — Change* pipeline aborted (clientResult.success=false).
    //                   R18 aborts are conflicts between the desired state
    //                   and the current state of the plugin ecosystem
    //                   (e.g. "cannot go X→Claude lossy", "no native source
    //                   found for target client"). They are NOT 400 bad
    //                   requests — the input is valid, the environment
    //                   refuses to fulfill it.
    //   500 Internal  — ChangeClient threw an unexpected exception (bug).
    //
    // Side-channel propagation: the restartNeeded flag from ChangeClient
    // is stored in sideChannel so the PATCH response body can forward it
    // to the client-side useRestartQueue hook.
    if (changeableFields.program && changeableFields.program !== (existing.program || 'claude')) {
      try {
        const { ChangeClient } = await import('@/services/element-management-service')
        const ac5 = authContext || { agentId: requestingAgentId || undefined, isSystemOwner: !requestingAgentId }
        const clientResult = await ChangeClient(id, changeableFields.program, ac5)
        if (!clientResult.success) {
          return { error: clientResult.error || 'Client change failed', status: 409 }
        }
        // OR-merge (not override): a multi-field PATCH that includes both
        // a title change AND a client change must report restart=true if
        // EITHER pipeline asked for it. The previous `=` assignment
        // silently clobbered ChangeTitle's signal.
        if (clientResult.restartNeeded) sideChannel.restartNeeded = true
        // SVC2-MIN-07: removed the always-empty `sideChannel.warnings = []`
        // placeholder. ChangeResult does not yet carry a warnings array;
        // until it does, we let the field be undefined and the response
        // shape spread (line ~976 / ~994) skips it. Re-add this assignment
        // once ChangeResult.warnings is populated by a downstream Change*
        // pipeline — adding it eagerly with `[]` was misleading because
        // a client could not distinguish "no warnings" from "warnings not
        // implemented yet".
        anyChangeExecuted = true
      } catch (err) {
        return {
          error: err instanceof Error ? err.message : 'Client change crashed',
          status: 500,
        }
      }
    }

    // Re-read agent after all Change* calls to include updated fields in response
    if (anyChangeExecuted) {
      // Broadcast agent data update to all /status WebSocket subscribers
      // so every UI component refreshes instantly (sidebar, profile, zoom, etc.)
      const changedFields = Object.entries(changeableFields)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => k)
      if (changedFields.length > 0) {
        const { broadcastAgentUpdate } = await import('@/services/shared-state')
        broadcastAgentUpdate(id, changedFields)
      }

      const freshAgent = getAgent(id)
      if (freshAgent) {
        return {
          data: {
            agent: freshAgent,
            ...(sideChannel.restartNeeded !== undefined && { restartNeeded: sideChannel.restartNeeded }),
            ...(sideChannel.warnings !== undefined && { warnings: sideChannel.warnings }),
          },
          status: 200,
        }
      }
    }

    // Also broadcast for simple field updates (tags, label, etc.)
    const simpleChangedFields = Object.keys(cleanBody).filter(k => (cleanBody as Record<string, unknown>)[k] !== undefined)
    if (simpleChangedFields.length > 0 && !anyChangeExecuted) {
      const { broadcastAgentUpdate } = await import('@/services/shared-state')
      broadcastAgentUpdate(id, simpleChangedFields)
    }

    return {
      data: {
        agent,
        ...(sideChannel.restartNeeded !== undefined && { restartNeeded: sideChannel.restartNeeded }),
        ...(sideChannel.warnings !== undefined && { warnings: sideChannel.warnings }),
      },
      status: 200,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update agent'
    console.error('Failed to update agent:', error)
    return { error: message, status: 400 }
  }
}

// ---------------------------------------------------------------------------
// POST /api/agents/register -- register agent from session or cloud
// ---------------------------------------------------------------------------

export async function registerAgent(body: RegisterAgentParams): Promise<ServiceResult<{
  success: boolean
  message: string
  agentId: string
  agent: any
  registryAgent: { id: string; name: string } | null
}>> {
  try {
    // ── Gate 0: Authorization (SVC2-CRIT-04 fix, 2026-05-06) ──────
    // registerAgent writes ~/.aimaestro/agents/<id>.json with caller-supplied
    // payloads. Previously NO auth — any caller passing the structural
    // credential gate could create / overwrite arbitrary agent records.
    //
    // Rules:
    //   • body.id supplied  → only system-owner allowed (bootstrap primitive)
    //   • body.sessionName  → either system-owner OR caller's agentId matches
    //                         the existing-by-session lookup result.
    if (!body.authContext) {
      return { error: 'Auth context required for registerAgent', status: 401 }
    }
    if (body.id !== undefined && !body.authContext.isSystemOwner) {
      // Use the dedicated 'register-agent' action — denied for everyone except system-owner.
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
      const { authorize } = await import('@/lib/authorization')
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: body.authContext.agentId,
        governanceTitle: body.authContext.governanceTitle,
        teamId: body.authContext.teamId,
        userId: body.authContext.userId,
        userTitle: body.authContext.userTitle,
      }
      const authz = authorize(authResult, 'register-agent')
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to register an agent record with explicit id', status: 403 }
      }
    } else if (!body.id && body.sessionName && !body.authContext.isSystemOwner) {
      // Session-only path: caller's agentId must own the existing record (if any).
      const existing = getAgentBySession(body.sessionName)
      if (existing && existing.id !== body.authContext.agentId) {
        return { error: 'Not authorized to bind to another agent\'s session', status: 403 }
      }
      if (!existing) {
        // Creating a brand-new agent from a session name is reserved for system-owner.
        return { error: 'Only the system owner can register a new agent from a session name', status: 403 }
      }
    }

    let agentId: string
    let agentConfig: any
    let registryAgent: Agent | null = null

    if (body.sessionName && !body.id) {
      // WorkTree format - create agent from session name
      const { sessionName, workingDirectory } = body

      if (!sessionName) {
        return { error: 'Missing required field: sessionName', status: 400 }
      }

      // Check if agent already exists in registry by session name.
      //
      // SVC2-MIN-06: NEVER fall back to process.cwd() — CLAUDE.md is
      // explicit that this would put agents in the AI Maestro source
      // folder. The correct fallback is `~/agents/<name>/` to match
      // sessions-service.createSession's invariant. (Path is created by
      // createAgent on first wake; existence is not required at register
      // time.)
      const safeWorkdir = workingDirectory || path.join(os.homedir(), 'agents', sessionName)
      const existingAgent = getAgentBySession(sessionName)
      if (existingAgent) {
        await linkSession(existingAgent.id, sessionName, safeWorkdir)
        registryAgent = existingAgent
        // Use the existing registry agent's UUID as the canonical ID
        agentId = existingAgent.id
      } else {
        const parts = sessionName.split('-')
        const shortName = parts[parts.length - 1] || sessionName
        const tags = parts.slice(0, -1).map((t: string) => t.toLowerCase())

        try {
          registryAgent = await createAgent({
            name: sessionName,
            label: shortName !== sessionName ? shortName : undefined,
            program: 'claude-code',
            model: 'sonnet',
            taskDescription: `Agent for ${sessionName}`,
            tags,
            owner: os.userInfo().username,
            createSession: true,
            workingDirectory: safeWorkdir
          })
          // createAgent always generates a UUID; use it as the canonical ID
          agentId = registryAgent.id
          // R9.13 (TRDD-47effd69): this raw createAgent bypasses the CreateAgent AIO
          // that installs a role-plugin, so the new agent is role-less. Its workdir
          // does not exist yet (createAgent makes it on first wake), so we cannot
          // install the plugin here — flag roleMissing so the wake route's R9.13 gate
          // (role_plugin_required, 409) blocks the agent until a role is assigned via
          // the Config tab. Mirrors ChangeTitle G17 / ChangePlugin PG04 (create-then-
          // flag, never silently role-less). The .catch keeps a flag-write failure
          // from orphaning the just-created agent's id via the createError fallback.
          await updateAgent(agentId, { roleMissing: true }).catch((flagErr) => {
            console.warn(`[Register] Could not flag roleMissing on ${agentId}:`, flagErr)
          })
        } catch (createError) {
          console.warn(`[Register] Could not create registry entry for ${sessionName}:`, createError)
          // Fall back to a fresh UUID so agentConfig.id is always a valid UUID
          agentId = uuidv4()
        }
      }

      agentConfig = {
        id: agentId,
        sessionName,
        workingDirectory: safeWorkdir,
        createdAt: Date.now(),
      }
    } else {
      // Full agent config format (cloud agents)
      if (!body.id || !body.deployment?.cloud?.websocketUrl) {
        return { error: 'Missing required fields: id and websocketUrl', status: 400 }
      }

      agentId = body.id
      agentConfig = body
    }

    // MF-002 + SF-005: Validate agentId format — reject empty strings and non-UUID values
    if (body.id !== undefined && (!body.id || !isValidUuid(agentId))) {
      return { error: 'Invalid agent ID format', status: 400 }
    }

    // Ensure agents directory exists
    const agentsDir = statePath('agents')
    if (!fs.existsSync(agentsDir)) {
      fs.mkdirSync(agentsDir, { recursive: true })
    }

    // MF-002: Use path.basename to prevent directory traversal in file path construction
    const agentFilePath = path.join(agentsDir, `${path.basename(agentId)}.json`)
    fs.writeFileSync(agentFilePath, JSON.stringify(agentConfig, null, 2), 'utf8')

    return {
      data: {
        success: true,
        message: `Agent ${agentId} registered successfully`,
        agentId,
        agent: agentConfig,
        registryAgent: registryAgent ? { id: registryAgent.id, name: registryAgent.name || '' } : null,
      },
      status: 200,
    }
  } catch (error) {
    console.error('Failed to register agent:', error)
    return {
      error: `Failed to register agent: ${error instanceof Error ? error.message : 'Unknown error'}`,
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// GET /api/agents/by-name/[name] -- agent lookup by name (rich resolution)
// ---------------------------------------------------------------------------

export function lookupAgentByName(name: string): ServiceResult<{
  exists: boolean
  agent?: {
    id: string
    name: string
    hostId: string
    ampRegistered?: boolean
  }
}> {
  try {
    const decodedName = decodeURIComponent(name)
    const selfHostId = getSelfHostId()

    const resolved = resolveAgentIdentifier(decodedName)

    if (!resolved?.agentId) {
      return { data: { exists: false }, status: 200 }
    }

    const agent = getAgent(resolved.agentId)
    if (!agent) {
      return { data: { exists: false }, status: 200 }
    }

    return {
      data: {
        exists: true,
        agent: {
          id: agent.id,
          name: agent.name || '',
          hostId: agent.hostId || selfHostId,
          ampRegistered: agent.ampRegistered,
        },
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Agent Lookup] Error:', error)
    return { data: { exists: false }, status: 500 }
  }
}

// ---------------------------------------------------------------------------
// GET /api/agents/unified -- unified agents across all hosts
// ---------------------------------------------------------------------------

export async function getUnifiedAgents(params: UnifiedAgentsParams): Promise<ServiceResult<{
  agents: UnifiedAgentResult[]
  stats: AgentStats
  hosts: Array<{
    host: { id: string; name: string; url: string; isSelf: boolean }
    success: boolean
    agentCount: number
    error?: string
  }>
  selfHost: { id: string; name: string; url: string }
  totalHosts: number
  successfulHosts: number
}>> {
  const { query, includeOffline = true, timeout = 3000 } = params
  const hosts = getHosts()
  const selfHost = getSelfHost()

  // Fetch agents from all hosts in parallel
  const fetchPromises: Promise<HostFetchResult>[] = hosts.map(async (host) => {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      let url = `${host.url}/api/agents`
      if (query) {
        url += `?q=${encodeURIComponent(query)}`
      }

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' },
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        return {
          host,
          success: false,
          agents: [],
          stats: null,
          error: `HTTP ${response.status}: ${response.statusText}`,
        }
      }

      const data: HostAgentResponse = await response.json()
      return {
        host,
        success: true,
        agents: data.agents || [],
        stats: data.stats || null,
      }
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.name === 'AbortError' ? 'Request timeout' : error.message
        : 'Unknown error'
      return {
        host,
        success: false,
        agents: [],
        stats: null,
        error: errorMessage,
      }
    }
  })

  const results = await Promise.all(fetchPromises)

  // Aggregate agents with host context
  const unifiedAgents: UnifiedAgentResult[] = []
  const aggregatedStats: AgentStats = {
    total: 0,
    online: 0,
    offline: 0,
    unregistered: 0,
  }

  const hostResults: Array<{
    host: { id: string; name: string; url: string; isSelf: boolean }
    success: boolean
    agentCount: number
    error?: string
  }> = []

  for (const result of results) {
    hostResults.push({
      host: {
        id: result.host.id,
        name: result.host.name || result.host.id,
        url: result.host.url,
        isSelf: isSelf(result.host.id),
      },
      success: result.success,
      agentCount: result.agents.length,
      error: result.error,
    })

    if (!result.success && !includeOffline) {
      continue
    }

    for (const agent of result.agents) {
      const agentName = agent.name || agent.id
      const qualifiedName = `${agentName}@${result.host.id}`

      unifiedAgents.push({
        agent: {
          ...agent,
          hostId: result.host.id,
          hostName: result.host.name || result.host.id,
          hostUrl: result.host.url,
        },
        sourceHost: {
          id: result.host.id,
          name: result.host.name || result.host.id,
          url: result.host.url,
        },
        qualifiedName,
      })
    }

    if (result.stats) {
      aggregatedStats.total += result.stats.total
      aggregatedStats.online += result.stats.online
      aggregatedStats.offline += result.stats.offline
      aggregatedStats.unregistered += result.stats.unregistered || 0
    }
  }

  // Sort agents: online first, then by name
  unifiedAgents.sort((a, b) => {
    const aOnline = a.agent.status === 'active' ? 1 : 0
    const bOnline = b.agent.status === 'active' ? 1 : 0
    if (aOnline !== bOnline) return bOnline - aOnline
    return a.qualifiedName.localeCompare(b.qualifiedName)
  })

  return {
    data: {
      agents: unifiedAgents,
      stats: aggregatedStats,
      hosts: hostResults,
      selfHost: {
        // selfHost can be null; fall back to hostname-derived values (same pattern as listAgents)
        id: selfHost?.id || os.hostname(),
        name: selfHost?.name || os.hostname(),
        url: selfHost?.url || `http://${os.hostname().toLowerCase()}:23000`,
      },
      totalHosts: hosts.length,
      successfulHosts: results.filter(r => r.success).length,
    },
    status: 200,
  }
}

// ---------------------------------------------------------------------------
// GET /api/agents/[id]/session -- get session status
// ---------------------------------------------------------------------------

export async function getAgentSessionStatus(agentId: string): Promise<ServiceResult<{
  success: boolean
  agentId: string
  sessionName?: string
  hasSession: boolean
  exists: boolean
  idle: boolean
  lastActivity?: number | null
  timeSinceActivity?: number | null
  idleThreshold: number
}>> {
  try {
    const agent = getAgent(agentId)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    const agentNameForSession = agent.name
    if (!agentNameForSession) {
      return {
        data: {
          success: true,
          agentId,
          hasSession: false,
          exists: false,
          idle: false,
          idleThreshold: IDLE_THRESHOLD_MS,
        },
        status: 200,
      }
    }

    // Use the primary session (index 0) if it exists; derive the real tmux session name
    // via computeSessionName so it matches the name actually created by wakeAgent/createAgent
    const primarySession = agent.sessions?.find(s => s.index === 0)
    const sessionName = primarySession
      ? computeSessionName(agentNameForSession, primarySession.index)
      : computeSessionName(agentNameForSession, 0)

    const runtime = getRuntime()
    const exists = await runtime.sessionExists(sessionName)
    const lastActivity = sessionActivity.get(sessionName) || null
    const timeSinceActivity = lastActivity ? Date.now() - lastActivity : null
    const idle = isSessionIdle(sessionName)

    return {
      data: {
        success: true,
        agentId,
        sessionName,
        hasSession: true,
        exists,
        idle,
        lastActivity,
        timeSinceActivity,
        idleThreshold: IDLE_THRESHOLD_MS,
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Agent Session] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Unknown error',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// POST /api/agents/[id]/session -- link session to agent
// ---------------------------------------------------------------------------

export async function linkAgentSession(agentId: string, params: LinkSessionParams, authContext: AuthContext): Promise<ServiceResult<{ success: boolean }>> {
  try {
    const { sessionName, workingDirectory } = params

    // ── Gate 0: Authorization (SVC2-CRIT-02 fix, 2026-05-06) ──────
    // Previously this function had NO auth check, allowing arbitrary tmux
    // session names to be linked to agent records (registry pollution +
    // impersonation surface). Now require authContext, and non-system
    // callers must satisfy authorize('link-session', agentId).
    if (!authContext) {
      return { error: 'Auth context required for linkAgentSession', status: 401 }
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
    }
    if (!authContext.isSystemOwner) {
      const { authorize } = await import('@/lib/authorization')
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: authContext.agentId,
        governanceTitle: authContext.governanceTitle,
        teamId: authContext.teamId,
        userId: authContext.userId,
        userTitle: authContext.userTitle,
      }
      const authz = authorize(authResult, 'link-session', agentId)
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to link session to this agent', status: 403 }
      }
    }

    if (!sessionName) {
      return { error: 'sessionName is required', status: 400 }
    }

    // SVC2-MIN-06: never fall back to process.cwd() — that puts the agent
    // in the AI Maestro source folder. Use ~/agents/<sessionName>/.
    const linkWorkdir = workingDirectory || path.join(os.homedir(), 'agents', sessionName)
    const success = await linkSession(agentId, sessionName, linkWorkdir)
    if (!success) {
      return { error: 'Agent not found', status: 404 }
    }

    // Record initial activity timestamp so idle/status checks are accurate immediately after linking
    sessionActivity.set(sessionName, Date.now())

    return { data: { success: true }, status: 200 }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to link session'
    console.error('Failed to link session:', error)
    return { error: message, status: 400 }
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/agents/[id]/session -- send command to agent's session
// ---------------------------------------------------------------------------

export async function sendAgentSessionCommand(
  agentId: string,
  params: AgentSessionCommandParams,
  authContext: AuthContext
): Promise<ServiceResult<{
  success: boolean
  agentId?: string
  sessionName?: string
  commandSent?: string
  method?: string
  wasIdle?: boolean
  idle?: boolean
  timeSinceActivity?: number
  idleThreshold?: number
}>> {
  try {
    const { command, requireIdle = true, addNewline = true, authAction = 'send-command' } = params

    // ── Gate 0: Authorization (SVC2-CRIT-02 fix, 2026-05-06) ──────
    // Same threat as SVC2-CRIT-01 but reached via /api/agents/:id/session —
    // arbitrary command bytes into a tmux pane unless gated.
    if (!authContext) {
      return { error: 'Auth context required for sendAgentSessionCommand', status: 401 }
    }
    // The authorization action must NEVER be chosen by the caller (R42; TRDD-BZW1QAZ5, W2).
    // The TS union is compile-time only and the headless PATCH /api/agents/:id/session handler
    // passes the raw JSON body as params, so `{"authAction":"view-agent"}` reached authorize()
    // as a weaker action that MANAGER / own-team COS are granted, skipped the unblock-prompt
    // precondition, and typed the text into another agent's pane. Validate at runtime, here in
    // the service, so every transport is covered; never coerce an unknown value to a default.
    if (authAction !== 'send-command' && authAction !== 'unblock-prompt') {
      return {
        error: `Invalid authAction ${JSON.stringify(authAction) ?? String(authAction)} — must be 'send-command' or 'unblock-prompt'`,
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
        status: 400,
      }
    }
    if (!authContext.isSystemOwner) {
      const { authorize } = await import('@/lib/authorization')
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: authContext.agentId,
        governanceTitle: authContext.governanceTitle,
        teamId: authContext.teamId,
        userId: authContext.userId,
        userTitle: authContext.userTitle,
      }
      const authz = authorize(authResult, authAction, agentId)
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to send command to this agent', status: 403 }
      }
    }

    if (!command || typeof command !== 'string') {
      return { error: 'Command is required', status: 400 }
    }

    const agent = getAgent(agentId)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    // ── Gate 0b: R42.8 blocked-only precondition ──────────────────
    // An unblock is authorized because the agent ASKED a question and is waiting
    // on the answer. With no such question the send would be plain injection
    // wearing the exception's name — refuse it here, in the service, so no route
    // (present or future) can turn the narrow verb into a general channel by
    // passing the flag. R42.8(a) + (g).
    //
    // TWO SOURCES OF EVIDENCE, because one of them cannot see the case that matters.
    // This gate originally consulted ONLY the hook's chat-state record, and that made
    // the whole exception INERT for an AskUserQuestion: across 419 live chat-state
    // files the `question` field appears in ZERO (TRDD-89LVZSQ0). So an agent stalled
    // on the one prompt shape that blocks forever produced no pending record, this
    // gate 409'd, and the refusal read like policy — "an unblock may only answer a
    // question the agent itself raised" — when the truth was that the agent HAD raised
    // one and the hook had not written it down. A live agent sat blocked overnight
    // against a MANAGER that was correctly refused permission to help it.
    //
    // The pane is the second source and it sees what the hook misses. Note the
    // precondition is UNCHANGED in meaning: we still demand proof that the agent is
    // waiting on a question of its own. Only prompt shapes count — a rate-limited or
    // erroring agent is stalled but has asked nothing, so injecting into it would be
    // exactly the plain injection this gate exists to refuse.
    if (authAction === 'unblock-prompt' && !authContext.isSystemOwner) {
      const { readPendingPrompt } = await import('@/services/sessions-service')
      const pending = agent.workingDirectory ? readPendingPrompt(agent.workingDirectory) : null
      if (!pending) {
        const { readPaneVerdict } = await import('@/services/block-state-service')
        const primary = agent.sessions?.find(s => s.index === 0)
        const pane = await readPaneVerdict(agent.name, primary?.index ?? 0, agent.workingDirectory)
        // A pane we could not READ is not a pane that showed no question. Fail closed and
        // say which evidence was missing, so "could not check" never reads as "checked".
        if (!pane.ok) {
          return {
            error: `R42.8: no prompt is pending for this agent and its terminal could not be read (${pane.error}) — refusing to inject without proof the agent asked something`,
            status: 409,
          }
        }
        const asked = pane.verdict.blocked &&
          (pane.verdict.reason === 'ask_user' || pane.verdict.reason === 'permission')
        if (!asked) {
          return {
            error: `R42.8: no prompt is pending for this agent (hook: none; terminal: ${pane.verdict.reason}) — an unblock may only answer a question the agent itself raised`,
            status: 409,
          }
        }
      }
    }

    const agentNameForSession = agent.name
    if (!agentNameForSession) {
      return { error: 'Agent has no name configured', status: 400 }
    }

    // Use the primary session (index 0); derive the real tmux session name via
    // computeSessionName so it matches the name used by wakeAgent/createAgent
    const primarySession = agent.sessions?.find(s => s.index === 0)
    const sessionName = primarySession
      ? computeSessionName(agentNameForSession, primarySession.index)
      : computeSessionName(agentNameForSession, 0)

    const runtime = getRuntime()
    const exists = await runtime.sessionExists(sessionName)
    if (!exists) {
      return { error: 'Tmux session not found', status: 404 }
    }

    if (requireIdle && !isSessionIdle(sessionName)) {
      // MF-001: Return ONLY error without data field to avoid ambiguous response
      return {
        error: 'Session is not idle',
        status: 409,
      }
    }

    await runtime.cancelCopyMode(sessionName)
    await runtime.sendKeys(sessionName, command, { literal: true, enter: addNewline })

    // Update activity timestamp
    sessionActivity.set(sessionName, Date.now())
    // ai-maestro#117: the pane cannot tell these keystrokes from a human's, and the agent's
    // UserPromptSubmit hook will shortly report them as human presence. Record that WE sent
    // them so /api/sessions/me/user-input can veto exactly that one echo. Marked only AFTER
    // a successful send — a refused one (409 on a busy pane) produces no prompt to veto.
    injectedPrompts.set(sessionName, Date.now())

    // ── R42.8(h): the audit trail is PART OF THE GRANT ────────────
    // R42 revokes cross-agent drive outright; the unblock is its single carve-out. So the
    // one class of cross-agent keystroke the system still permits must be enumerable after
    // the fact — an exception nobody can audit is indistinguishable from the rule never
    // having held.
    //
    // Emitted HERE, in the service, rather than in the route: the headless router calls
    // services directly, so a route-side emit would be silently absent in headless mode.
    // Same altitude and same reasoning as Gate 0b above (the SF4 finding).
    //
    // Only for a CROSS-agent unblock. Answering your OWN prompt is self-drive, predates
    // R42.8, and is not the thing R42.8 grants — logging it would bury the 1 entry that
    // matters under the many that do not. The system owner is likewise not audited here:
    // R42.8 governs AGENTS, and the human needs no grant to answer their own agent.
    if (
      authAction === 'unblock-prompt' &&
      !authContext.isSystemOwner &&
      authContext.agentId &&
      authContext.agentId !== agentId
    ) {
      const { emitAgentOp } = await import('@/lib/ledger-emit')
      // Empty diff on purpose — an unblock changes no registry field. The audit value is
      // WHO did it TO WHOM and WHEN, which the auth triple below carries.
      emitAgentOp('unblock_prompt', [], {
        action: 'unblock-prompt',
        agentId: authContext.agentId,
        actor: 'agent',
      })
    }

    return {
      data: {
        success: true,
        agentId,
        sessionName,
        commandSent: command,
        method: 'tmux-send-keys',
        wasIdle: true,
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Agent Session Command] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Unknown error',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// TRDD-41FJM8A8 -- hook-driven command-queue drain
// ---------------------------------------------------------------------------

/**
 * Pop ONE FIFO command-queue entry for the agent behind `sessionName` and inject
 * it, when it is safe to do so. Called fire-and-forget by broadcastActivityUpdate
 * whenever a hook activity update reports the agent hit an idle prompt.
 *
 * ONE command per idle window: successive idle events drain successive entries,
 * so a multi-command queue runs in FIFO order and two commands are never typed
 * into the same pane at once (each command tends to make the agent busy again,
 * and the next idle event drains the next entry).
 *
 * Gates before sending (defense in depth):
 *   1. the session must resolve to a known agent,
 *   2. evaluateExitGate must pass — never inject while background subagents are
 *      PROVABLY running (TRDD-O8NCNRWO), else the head entry waits for the next
 *      safe window.
 *
 * The FIFO head is popped BEFORE the send: a send failure is logged, not retried
 * (fail-fast), so a persistently-failing entry can never wedge the queue head on
 * every idle tick. A hibernated agent never reaches this path (no idle events),
 * so its entries are simply held until it is woken.
 */
export async function drainCommandQueueForSession(sessionName: string): Promise<void> {
  const agent = getAgentBySession(sessionName)
  if (!agent) return

  // Safe-point gate: refuse to inject while background subagents are provably
  // running. A null (unknown) count never blocks — same trust model as stop/restart.
  const gate = evaluateExitGate(readSubagentCount(agent.workingDirectory), false)
  if (gate.blocked) return

  const next = peekNext(agent.id)
  if (!next) return

  // Resolve a commandKey against the allowlist at drain time — the key path never
  // sends arbitrary text (the allowlist is the security boundary, mirroring the
  // PATCH /api/agents/[id]/session route). A stale/removed key is dropped so it
  // can't wedge the FIFO head forever.
  let command = next.command
  if (!command && next.commandKey) {
    const allowed = getAgentCommand(next.commandKey)
    if (!allowed) {
      dequeueNext(agent.id)
      console.warn(`[CommandQueue] dropped entry ${next.id} for ${agent.id}: unknown commandKey "${next.commandKey}"`)
      return
    }
    command = allowed.command
  }
  if (!command) {
    dequeueNext(agent.id)
    return
  }

  // Pop before send (fail-fast — no infinite retry on a bad entry).
  dequeueNext(agent.id)

  // The enqueue route already authorized the caller; the deferred execution runs
  // as a system-internal action (mirrors createSession's internal-caller
  // fallback). requireIdle:false because we have already gated on the idle_prompt
  // hook signal + the subagent gate above -- a stronger, hook-driven idleness
  // proof than the activity-timestamp heuristic isSessionIdle uses.
  const { buildSystemAuthContext } = await import('@/lib/agent-auth')
  const result = await sendAgentSessionCommand(
    agent.id,
    { command, requireIdle: false, addNewline: true },
    buildSystemAuthContext('command-queue-drain'),
  )
  if (result.error) {
    console.error(`[CommandQueue] drain send failed for ${agent.id} (entry ${next.id}): ${result.error}`)
  }
}

/**
 * TRDD-41FJM8A8 — best-effort enqueue-side dispatch, called by the queue POST
 * route after an entry lands. Two side effects, both fire-and-forget:
 *
 *   - HIBERNATED + wakeFirst: the agent has no live session, so the entry can't
 *     drain on an idle event yet. Wake it (startProgram) so it reaches idle and
 *     the hook-driven drain runs the entry. Without wakeFirst the entry is simply
 *     held until the agent is woken by any other means (never dropped).
 *   - LIVE + when='now-if-idle-else-queue' + currently idle: run the FIFO head
 *     immediately instead of waiting for the next idle event. (Older queued
 *     entries still drain first — FIFO is preserved.)
 *
 * Errors are logged, never thrown: enqueue already succeeded and persisted, so a
 * failed wake/immediate-drain must not fail the enqueue response.
 */
export async function onQueueEnqueued(
  agentId: string,
  entry: CommandQueueEntry,
  authContext: AuthContext,
): Promise<void> {
  const agent = getAgent(agentId)
  if (!agent) return

  const primarySession = agent.sessions?.find((s) => s.index === 0)
  const sessionName = computeSessionName(agent.name, primarySession?.index ?? 0)

  let live = false
  try {
    live = await getRuntime().sessionExists(sessionName)
  } catch {
    live = false
  }

  if (!live) {
    if (entry.wakeFirst) {
      void wakeAgent(agentId, { startProgram: true, authContext }).catch((err) =>
        console.error(`[CommandQueue] wakeFirst wake failed for ${agentId}:`, err),
      )
    }
    return
  }

  if (entry.when === 'now-if-idle-else-queue' && isSessionIdle(sessionName)) {
    void drainCommandQueueForSession(sessionName).catch((err) =>
      console.error(`[CommandQueue] immediate drain failed for ${sessionName}:`, err),
    )
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/agents/[id]/session -- unlink or delete agent session
// ---------------------------------------------------------------------------

export async function unlinkOrDeleteAgentSession(
  agentId: string,
  params: UnlinkSessionParams,
  authContext: AuthContext
): Promise<ServiceResult<{
  success: boolean
  agentId: string
  deleted?: boolean
  sessionUnlinked?: boolean
  sessionKilled?: boolean
}>> {
  try {
    const { kill: killSession = false, deleteAgent: shouldDeleteAgent = false, sessionIndex = 0 } = params

    // ── Gate 0: Authorization (SVC2-CRIT-02 fix, 2026-05-06) ──────
    // The deleteAgent: true branch destroys an agent record; the kill branch
    // tears down a tmux pane. Both must be gated. Use 'delete-agent' when
    // deleting (matches the existing delete-agent rule which only allows
    // system-owner / MANAGER), otherwise 'delete-session'.
    if (!authContext) {
      return { error: 'Auth context required for unlinkOrDeleteAgentSession', status: 401 }
    }
    if (!authContext.isSystemOwner) {
      const { authorize } = await import('@/lib/authorization')
      const action = shouldDeleteAgent ? 'delete-agent' : 'delete-session'
      // This ONE literal serves TWO actions — 'delete-agent' (the higher-stakes one) and
      // 'delete-session' — so a reader arriving at either refusal is looking at this site.
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: authContext.agentId,
        governanceTitle: authContext.governanceTitle,
        teamId: authContext.teamId,
        userId: authContext.userId,
        userTitle: authContext.userTitle,
      }
      const authz = authorize(authResult, action, agentId)
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to unlink or delete this agent session', status: 403 }
      }
    }

    const agent = getAgent(agentId)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    const agentName = agent.name
    if (!agentName) {
      return { error: 'Agent has no name configured', status: 400 }
    }

    const runtime = getRuntime()
    // Use computeSessionName to derive the correct tmux session name (same as wakeAgent/hibernateAgent)
    const sessionName = computeSessionName(agentName, sessionIndex)

    if (shouldDeleteAgent) {
      // Kill tmux session if requested and exists
      if (killSession) {
        const exists = await runtime.sessionExists(sessionName)
        if (exists) {
          await runtime.killSession(sessionName)
          await unpersistSession(sessionName)
        }
      }

      // Hard delete with backup
      const success = await deleteAgent(agentId, true)
      if (!success) {
        return { error: 'Failed to delete agent', status: 500 }
      }

      return {
        data: {
          success: true,
          agentId,
          deleted: true,
          sessionKilled: killSession && !!sessionName,
        },
        status: 200,
      }
    }

    // Just unlink the session
    if (killSession) {
      const exists = await runtime.sessionExists(sessionName)
      if (exists) {
        await runtime.killSession(sessionName)
        await unpersistSession(sessionName)
      }
    }

    const success = await unlinkSession(agentId)
    if (!success) {
      return { error: 'Agent not found', status: 404 }
    }

    return {
      data: {
        success: true,
        agentId,
        sessionUnlinked: true,
        sessionKilled: killSession && !!sessionName,
      },
      status: 200,
    }
  } catch (error) {
    console.error('Failed to unlink/delete session:', error)
    return { error: 'Failed to unlink session', status: 500 }
  }
}

// ---------------------------------------------------------------------------
// R17-TRUST: Auto-accept Claude Code's directory trust prompt.
// Extracted from wakeAgent so it can also be called from createSession (BUG-003).
//
// This prompt is the ONLY thing that executes BEFORE plugins load and hooks start.
// Without accepting it, the agent is a zombie — invisible to AI Maestro.
// The function is non-blocking and never throws — it logs warnings on failure.
// ---------------------------------------------------------------------------

export async function handleTrustAutoAccept(sessionName: string, agentName: string): Promise<void> {
  const runtime = getRuntime()
  // Wait for Claude to start and render the trust prompt
  await new Promise(resolve => setTimeout(resolve, 2500))
  const maxAttempts = 8
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const { execSync: execSyncCapture } = await import('child_process')
      const pane = execSyncCapture(
        `tmux capture-pane -t "${sessionName}" -p -S -25`,
        { encoding: 'utf-8', timeout: 3000 }
      )
      // Fuzzy trust prompt detection (P004): match multiple patterns
      // in case Claude changes the wording in future versions.
      const paneLower = pane.toLowerCase()
      const hasTrustWord = paneLower.includes('trust')
      const hasFolderWord = paneLower.includes('folder') || paneLower.includes('directory') || paneLower.includes('workspace')
      const hasSelector = pane.includes('❯') || pane.includes('>')
      const hasExactMatch = pane.includes('Yes, I trust this folder') || pane.includes('trust this folder')
      if (hasExactMatch || (hasTrustWord && hasFolderWord && hasSelector)) {
        await runtime.sendKeys(sessionName, '', { enter: true })
        const matchType = hasExactMatch ? 'exact' : 'fuzzy'
        console.log(`[R17-TRUST] Auto-accepted directory trust prompt for "${agentName}" (${matchType} match)`)
        if (!hasExactMatch) {
          console.warn(`[R17-TRUST] Fuzzy match used — Claude may have changed trust prompt wording. Check pane content.`)
        }
        return
      }
      // If Claude's main prompt is visible, trust was not asked (dir already trusted)
      if (pane.includes('╭─')) {
        return
      }
    } catch { /* pane capture failed — session still starting */ }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
}

// ---------------------------------------------------------------------------
// TRDD-I75EMTK0: shared R17 core-plugin self-heal
// ---------------------------------------------------------------------------

/**
 * Ensure the ai-maestro-plugin (R17's core dependency) is installed and
 * enabled for `agentId` at `workingDirectory`, installing it if it is
 * missing or disabled.
 *
 * Extracted from the wakeAgent R17 gate (TRDD-I75EMTK0) so every
 * session-launch surface shares ONE implementation of "is the core plugin
 * actually present, and if not, install it":
 *   (a) wakeAgent — calls this after its own unsupported-client 501 refusal
 *       (that refusal stays wake-specific; this helper assumes a supported
 *       clientType was already chosen by the caller).
 *   (b) sessions-service::createSession — the pre-existing "defense in depth"
 *       path that catches callers bypassing wakeAgent (e.g. POST
 *       /api/sessions/create).
 *   (c) POST /api/agents/[id]/ensure-core — a new strict route that
 *       AgentProfile's "New Session" handler awaits BEFORE injecting the
 *       `claude`/`codex` launch command into an ALREADY-RUNNING tmux pane.
 *       Before this route existed, "New Session" reused the live pane and
 *       R17 never ran on that path — an agent whose core plugin was
 *       disabled/removed/corrupted would relaunch with no ai-maestro-plugin
 *       hooks, leaving AI Maestro blind to it (SCEN-012 S029).
 *
 * Returns `{ success: true, installed }` when the plugin was already present
 * (`installed: false`) or was freshly (re)installed (`installed: true`).
 * Returns `{ success: false, error }` when InstallElement's own pipeline
 * failed — callers decide how to surface that (wakeAgent maps it to the
 * `role_missing_core` sentinel; createSession's defense-in-depth path only
 * warns and lets the wake-gate retry later).
 */
/**
 * code-review F5: read-only presence check factored out of
 * ensureCorePluginInstalled (below) so a cheap caller (the ensure-core GET
 * route) can ask "is the core plugin already installed?" without going
 * through the sudo-gated POST mutation path. Never writes anything --
 * ensureCorePluginInstalled itself calls this first and only performs the
 * privileged InstallElement write when it returns false.
 */
export async function isCorePluginPresent(agentId: string): Promise<boolean> {
  const { scanAgentLocalConfig } = await import('@/services/agent-local-config-service')
  const { isCorePlugin } = await import('@/lib/ecosystem-constants')

  // Client-aware presence check via the unified scanner. Returns true when
  // ai-maestro-plugin is present and enabled at the client-native path
  // (Claude -> .claude/settings.local.json, Codex -> .codex/installed-plugins/).
  const scanResult = scanAgentLocalConfig(agentId)
  if (!scanResult.data) return false
  return scanResult.data.plugins.some(p => isCorePlugin(p.name, p.marketplace) && p.enabled !== false)
}

export async function ensureCorePluginInstalled(
  agentId: string,
  workingDirectory: string,
  clientType: 'claude' | 'codex' | 'gemini' | 'opencode' | 'kiro' | 'unknown',
  authContext?: AuthContext
): Promise<{ success: boolean; installed: boolean; error?: string; operations?: string[] }> {
  // InstallElement is deliberately NOT imported here any more — the `core-plugin`
  // invariant owns that call. Two functions racing to install the same plugin is
  // exactly the duplicated-enforcement shape this consolidation removes.
  const { getAgent, updateAgent } = await import('@/lib/agent-registry')

  // TRDD-VYQ8N4KR: every workdir guarantee now lives in ONE list
  // (lib/agent-invariants.ts) and is enforced by ONE runner. This function used
  // to hand-roll them — mkdir .claude/, seed the DEP rules, restore the managed
  // git-exclude, then the R17 plugin check — each in its own copy-pasted
  // try/catch. Adding a guarantee meant remembering every call site; the list
  // means adding a row.
  //
  // This is the WAKE trigger (wakeAgent, createSession, the ensure-core POST),
  // so it runs the wake-safe invariants. Everything except the core plugin also
  // runs on the periodic watchdog, so it no longer takes a wake to repair them.
  const { enforceAgentInvariants, formatEnforceResult } = await import('@/lib/agent-invariants')
  const enforcement = await enforceAgentInvariants({
    agentId,
    workdir: workingDirectory,
    clientType,
    trigger: 'wake',
    authContext,
  })

  const line = formatEnforceResult(agentId, enforcement)
  if (line) console.log(`[ensureCorePluginInstalled] invariants ${line}`)

  // The core plugin is the one invariant whose failure is the CALLER's problem:
  // a wake must not proceed without it (R17). Every other invariant is
  // best-effort — a failed rule seed must never block a wake.
  const core = enforcement.outcomes.find(o => o.id === 'core-plugin')
  if (core?.status === 'failed') {
    return { success: false, installed: false, error: core.detail || 'core plugin install failed' }
  }

  if (core?.status === 'repaired') {
    return { success: true, installed: true }
  }

  // Plugin already present — clear a stale corePluginMissing flag if set.
  const agent = getAgent(agentId)
  if (agent?.corePluginMissing) {
    await updateAgent(agentId, { corePluginMissing: false } as import('@/types/agent').UpdateAgentRequest)
  }
  return { success: true, installed: false }
}

// ---------------------------------------------------------------------------
// POST /api/agents/[id]/wake -- wake a hibernated agent
// ---------------------------------------------------------------------------

export async function wakeAgent(agentId: string, params: WakeAgentParams): Promise<ServiceResult<{
  success: boolean
  agentId: string
  name: string
  sessionName: string
  sessionIndex: number
  workingDirectory?: string
  woken: boolean
  alreadyRunning?: boolean
  programStarted?: boolean
  message: string
}>> {
  try {
    const {
      startProgram = true,
      sessionIndex = 0,
      program: programOverride,
      authContext,
      // DEFAULT TRUE (USER 2026-07-25): every launch resumes the last conversation, because a wake
      // that silently starts a fresh one destroys in-flight work and looks identical to success.
      // The ONE exception is a brand-new agent's very first launch, which has nothing to resume —
      // and only the CREATE path knows that, so it is the create path that passes false. Defaulting
      // to false instead would put the burden on every other caller to remember, and the cost of
      // forgetting would be silent amnesia rather than a visible error.
      continueConversation = true,
    } = params

    // ── Gate 0: Authorization ───────────────────────────────────
    // UNCONDITIONAL (TRDD-FRRJ80YQ). authContext is a REQUIRED param, and omitting it is a
    // REFUSAL, not a skip. The previous `if (authContext && ...)` made the gate conditional on
    // its own input, so a caller that forgot the context got a silent SUCCESS — the exact shape
    // element-management-service.gate0Auth already paid to remove, and the one
    // agents-messaging-service.sendMessage refuses with a 401.
    // The runtime check is the belt to the type's brace: a JS caller, or one past an `as any`,
    // cannot reach the wake by omission.
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
    if (!authContext) {
      return { error: 'Authorization context is required', status: 401 }
    }
    if (!authContext.isSystemOwner) {
      const { authorize } = await import('@/lib/authorization')
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: authContext.agentId,
        governanceTitle: authContext.governanceTitle,
        teamId: authContext.teamId,
        userId: authContext.userId,
        userTitle: authContext.userTitle,
      }
      const authz = authorize(authResult, 'wake-agent', agentId)
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to wake this agent', status: 403 }
      }
    }

    // Gate 1: Manager gate — team agents cannot be woken without a MANAGER (R10.5)
    // This runs ALWAYS, even for internal calls — it's a system invariant, not just RBAC.
    const { getManagerId } = await import('@/lib/governance')
    const { isAgentInAnyTeam } = await import('@/lib/team-registry')
    if (!getManagerId() && isAgentInAnyTeam(agentId)) {
      return {
        error: 'Cannot wake team agent: no MANAGER exists on this host. Assign a MANAGER first.',
        status: 403,
      }
    }

    const agent = getAgent(agentId)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    const agentName = agent.name
    if (!agentName) {
      return { error: 'Agent has no name configured', status: 400 }
    }

    // ── Gate 1b: R9.13 FAAF quarantine — refuse to wake a role-less agent ──
    // AIO-FAAF-04: a quarantine flag is only real if some guard REFUSES to act on
    // it. ChangeTitle::G17 and ChangePlugin::PG04 set roleMissing=true and hibernate
    // when a required role-plugin cannot be installed — that fallback is the ONLY
    // thing standing between a failed install and a running agent with no persona,
    // and all agents share one gh identity, so a persona-less agent is exactly the
    // hazard R9.13 exists to prevent.
    //
    // This gate USED TO LIVE ONLY IN THE ROUTE (app/api/agents/[id]/wake/route.ts),
    // while services/headless-router.ts calls wakeAgent() DIRECTLY. So in headless
    // mode the quarantine was bypassable: the flag was set, hibernation happened,
    // and the next headless wake ignored both. R17's sibling gate (corePluginMissing
    // → role_missing_core) was already enforced here in the service; only R9.13 was
    // left behind in the route. Enforcing it here covers every caller — the Next.js
    // route, the headless router, and any future one — which is the whole point of
    // a service-level gate. The route keeps its own richer 409 (it adds
    // compatibleOptions + a deep link for the UI picker) and simply never reaches
    // this one; both refuse, so neither path can wake a quarantined agent.
    if (agent.roleMissing) {
      return {
        error: 'role_plugin_required',
        status: 409,
      }
    }

    // ── Gate 1c: R31 frozen-team refusal — an incomplete team's non-COS member
    // cannot be woken. freezeIncompleteTeam() hibernates every member but the
    // COS; without this gate, wakeAgent would happily undo that hibernation one
    // agent at a time and the freeze would protect nothing. UNCONDITIONAL — no
    // isSystemOwner exemption, because that is exactly the surface R31 exists to
    // close (the dashboard owner waking a frozen member). The COS itself is
    // exempt: it was never hibernated, and it is the one path back to a repair.
    const frozenTeam = loadTeams().find(t => t.frozen && t.agentIds.includes(agentId))
    if (frozenTeam && frozenTeam.chiefOfStaffId !== agentId) {
      return {
        error: `team_frozen: Team "${frozenTeam.name}" is frozen (R31: incomplete roster) — ${agentName} cannot be woken until the team is complete`,
        status: 409,
      }
    }

    const workingDirectory = agent.workingDirectory ||
                            agent.preferences?.defaultWorkingDirectory ||
                            process.cwd()

    const runtime = getRuntime()
    const sessionName = computeSessionName(agentName, sessionIndex)

    // Check if session already exists
    const exists = await runtime.sessionExists(sessionName)
    if (exists) {
      // Re-adopt a session that outlived the server (pm2 bounce): repair the
      // registry, but do NOT count a launch — no client was started here.
      await linkSession(agentId, sessionName, workingDirectory)
      return {
        data: {
          success: true,
          agentId,
          name: agentName,
          sessionName,
          sessionIndex,
          woken: true,
          alreadyRunning: true,
          message: `Agent "${agentName}" session ${sessionIndex} was already running`,
        },
        status: 200,
      }
    }

    // ── R17 GATE: Ensure ai-maestro-plugin is installed BEFORE creating tmux session.
    // Without the plugin, the agent has no hooks → no state detection → AI Maestro is blind.
    // An agent without ai-maestro-plugin cannot exist in a functional state (R17.5).
    // This gate runs BEFORE session creation so the plugin is ready when the client starts.
    // Delegates to the unified InstallElement AIO function.
    //
    // SCEN-013 PROP-P0-002 FIX (013.05): Make the R17 wake-gate client-aware.
    // Previously this block read ONLY .claude/settings.local.json to determine
    // whether the core plugin was installed. For Codex agents that file does
    // not exist (their manifest lives at .codex/installed-plugins/), so
    // hasPlugin was always false and InstallElement re-fired on every wake.
    // We now use scanAgentLocalConfig (the same scanner the UI Config tab uses)
    // — which dispatches to the correct per-client scanner — and isCorePlugin()
    // from ecosystem-constants for the boundary-aware identity check (single
    // source of truth, no literal name compare).
    //
    // Unsupported clients (gemini/opencode/kiro/aider/unknown) bail with HTTP
    // 501 instead of silently succeeding. We refuse rather than pretend the
    // gate passed because these clients have no validated plugin install path
    // yet — running them headless would skip R17 entirely.
    {
      const { detectClientType } = await import('@/lib/client-capabilities')
      const clientType = detectClientType(agent.program || '')

      // Refuse unsupported clients up-front. Only Claude and Codex have
      // validated InstallElement adapter coverage today (R18.3d). Gemini /
      // OpenCode / Kiro need their own wake-gate validation before they can
      // be enabled here.
      if (clientType !== 'claude' && clientType !== 'codex') {
        return {
          error: `Wake is not yet implemented for client "${clientType}". ` +
            `Only Claude and Codex agents are supported. ` +
            `Implement an InstallElement adapter for "${clientType}" and update wakeAgent before enabling this client.`,
          status: 501,
        }
      }

      // TRDD-I75EMTK0: presence-check + reinstall now lives in the shared
      // ensureCorePluginInstalled() helper (defined above wakeAgent) so
      // createSession's defense-in-depth path and the new
      // POST /api/agents/[id]/ensure-core route run the SAME logic. Prefer
      // the route's authContext when available; fall back to a typed
      // system-owner context for background callers (e.g. server startup
      // health-check waking an agent whose core plugin was missing).
      // Without this fallback, background reconciliation would fail Gate 0
      // even when the call is legitimate.
      const ensureResult = await ensureCorePluginInstalled(
        agentId,
        workingDirectory,
        clientType as 'claude' | 'codex' | 'gemini' | 'opencode' | 'kiro' | 'unknown',
        params.authContext
      )

      if (!ensureResult.success) {
        // Reject the wake — agent cannot function without the plugin.
        // Status 400 with sentinel error="role_missing_core" mirrors the
        // R9.13 roleMissing rejection (role_plugin_required, 409) so the
        // UI can render a single "core dependency missing" alert surface
        // for both R9.13 (role-plugin) and R17 (core-plugin) violations.
        // The route handler expands "role_missing_core" into a rich JSON
        // body with profileDeepLink and remediation hints — see
        // app/api/agents/[id]/wake/route.ts. PG02 in InstallElement
        // already set corePluginMissing=true on the registry, so the next
        // wake will be caught by the route-level check before we even
        // hit this gate.
        return {
          error: 'role_missing_core',
          status: 400,
        }
      }

      // R17.24 (TRDD-C455WHV3): the user-scope plugin WHITELIST. Every plugin the host user has
      // enabled at user scope that is NOT on the whitelist gets `false` in THIS agent's own
      // settings.local.json, so the Claude process about to start sees only the allowed set. It
      // runs here — on every wake, beside the R17 core heal — because R17.18 forbids a loop and
      // this is the pipeline that owns the file; every existing agent is covered on its next
      // start with no back-fill. It never touches ~/.claude/settings.json (the IRON no-user-scope
      // -writes rule): a `false` at local scope overrides the user-scope `true` for this process
      // alone. A wake proceeds on a clean pass; an UNREADABLE user-scope file is surfaced and the
      // wake is refused, because starting an agent with an unknown plugin surface is the exact
      // state the whitelist exists to prevent — a lenient "read nothing, write nothing, report
      // ok" here would be the gate passing because it read nothing.
      if (clientType === 'claude') {
        const { enforceUserScopePluginWhitelist } = await import('@/lib/user-scope-plugin-whitelist')
        const wl = await enforceUserScopePluginWhitelist(workingDirectory)
        if (!wl.ok) {
          console.error(`[wakeAgent] R17.24 whitelist gate refused for ${agentId}: ${wl.error}`)
          return { error: `user-scope plugin whitelist could not be enforced: ${wl.error}`, status: 500 }
        }
        if (wl.disabled.length > 0) {
          console.log(`[wakeAgent] R17.24 whitelist: switched off ${wl.disabled.length} non-whitelisted user-scope plugin(s) for ${agentId}: ${wl.disabled.join(', ')}`)
        }
      }
    }

    // PRE-CREATE: build the env bag for `tmux new-session -e KEY=VAL`.
    //
    // WT-014#1 + WT-022#1 follow-up (was explicitly out of scope in dcd8c870).
    // The previous wake path did:
    //   1. runtime.createSession(name, cwd)                  ← empty env
    //   2. setupAMPForSession → runtime.setEnvironment(...)  ← race: pane already running
    //   3. sendKeys: "export AMP_DIR=...; <cmd>"              ← shell-export race
    //
    // That's the same env-injection race that dcd8c870 fixed in
    // sessions-service::createSession. Variables set via `tmux set-environment`
    // only reach FUTURE panes, not the already-running initial pane. The
    // `export` line inside send-keys depends on the shell being ready and can
    // be clobbered if the user attaches mid-boot or the login hooks are slow.
    // The ONLY atomic path is `tmux new-session -e KEY=VAL`, which requires
    // computing the env BEFORE createSession.
    //
    // The bag is built by the SINGLE builder shared with the create path
    // (TRDD-L1OYEVSN). It previously listed AGENT_WORK_DIR / AIM_AGENT_NAME /
    // AIM_AGENT_ID / AMP_DIR here — a complete-looking enumeration that was
    // missing AID_AUTH, the agent's API credential. Because boot-restore wakes
    // every agent, that omission silently un-authenticated the entire fleet on
    // every server restart. Do not re-inline this: add new vars to
    // lib/session-env.ts so BOTH paths get them.
    const { env: initialEnv } = await buildAgentSessionEnv({
      agentName,
      agentId,
      workingDirectory,
    })

    // Create new tmux session with atomic env injection
    try {
      await runtime.createSession(sessionName, workingDirectory, initialEnv)
    } catch (error) {
      console.error(`[Wake] Failed to create tmux session:`, error)
      return { error: 'Failed to create tmux session', status: 500 }
    }

    // Persist session metadata
    await persistSession({
      id: sessionName,
      name: sessionName,
      workingDirectory,
      createdAt: new Date().toISOString(),
      agentId,
    })

    // Belt-and-braces: setEnvironment on the tmux session so any FUTURE pane
    // opened via tmux keybinding also sees the vars. The initial pane already
    // has them via the -e injection above.
    await setupAMPForSession(sessionName, agentName, agentId).catch(() => {})

    // Start the AI program if requested
    if (startProgram) {
      const program = (programOverride || agent.program || 'claude code').toLowerCase()
      console.log(`[Wake] Final program selection: "${program}" (override: ${programOverride}, agent.program: ${agent.program})`)

      if (program === 'none' || program === 'terminal') {
        // Terminal-only mode: env is already baked in via tmux -e (initialEnv
        // above). No shell-export needed. Just unset CLAUDECODE so the shell
        // knows it's not running under Claude Code.
        try {
          await runtime.sendKeys(sessionName, `unset CLAUDECODE`, { enter: true })
        } catch { /* non-fatal */ }
        console.log(`[Wake] Terminal only mode - no AI program started`)
      } else {
        let startCommand = resolveStartCommand(program)

        // Build full command with programArgs.
        // TRDD-GZ1KOHNR: enforce `--agent <persona>` so a woken titled Claude
        // agent runs its role-plugin persona, never generic claude. Derives
        // `--agent` from the installed role-plugin; passes non-Claude programs
        // through unchanged; REFUSES a Claude agent with no resolvable persona
        // (fail-fast, R9.13) — mirrored on the keychain refuse below.
        let fullCommand = startCommand
        const enforced = await resolveLaunchArgs(agentId, program, agent.programArgs || '')
        if (enforced.kind === 'refuse') {
          console.error(`[Wake] ${sessionName}: REFUSING launch — ${enforced.reason}`)
          await runtime.killSession(sessionName).catch(() => {})
          await unpersistSession(sessionName)
          return {
            error: `Refused to launch "${agentName}": ${enforced.reason}`,
            status: 409,
          }
        }
        if (enforced.args) {
          const args = sanitizeArgs(enforced.args)
          if (args) {
            fullCommand = `${startCommand} ${args}`
          }
        }

        // TRDD-NIU5RQ1S — RESUME THE CONVERSATION, don't just restart the process.
        //
        // Boot-restore (after a crash or a blackout) asks for this. Without it a restored agent
        // comes back alive, in the right repo, and having forgotten everything it was doing —
        // which is a restart wearing a resume's clothes, and the failure is silent: the agent
        // looks healthy and simply does the wrong thing next.
        //
        // Two guards, both fail-toward-a-normal-launch, because a launch that DIES is far worse
        // than one that merely starts cold:
        //   1. The transcript probe — `--continue` with nothing to continue makes the client
        //      exit, which would turn boot-restore into boot-destroy on a first-ever launch.
        //      `resolveAgentResumeProbe` binds it to the AGENT (TRDD-KO4TQCJ0), not to the bare
        //      workdir, because transcripts are keyed by PATH: a persona created at a recycled
        //      workdir would otherwise resume the DELETED persona's conversation and look healthy
        //      doing it. A null probe still means "resume anyway" (USER 2026-07-25) — the caller,
        //      not a filesystem guess, is what knows this is a first launch.
        //   2. SUBCOMMAND ORDERING, handled by COMPOSITION rather than by skipping. Per-client
        //      resume verbs are not interchangeable: claude `--continue` and gemini `-r latest`
        //      are flags that append safely, but codex `resume --last` and kiro `chat --resume`
        //      are SUBCOMMANDS that must precede the other args — appending those would build a
        //      command that is wrong rather than absent. `composeLaunchWithResume` splices the
        //      verb straight after the binary (`[binary, verb, rest]`) and drops a shared leading
        //      subcommand (kiro's `chat`), so those clients launch CORRECTLY instead of being
        //      excluded. Do not re-add a flag-form-only skip: an earlier version of this comment
        //      still described one, and a review pass read it, found no such guard in the code,
        //      and reported a launch-killing bug that does not exist. The guard was replaced by a
        //      better mechanism, not dropped.
        if (continueConversation) {
          try {
            const { getClientCapabilities, composeLaunchWithResume } = await import('@/lib/client-capabilities')
            const { resolveAgentResumeProbe, decideResume } = await import('@/lib/claude-conversation')
            const decision = await decideResume(
              getClientCapabilities(program)?.cli?.resume,
              resolveAgentResumeProbe(agent, { program, workdir: workingDirectory }),
            )
            if (decision.resume) {
              // Re-compose rather than append: the verb has to sit right after the binary for the
              // clients whose resume is a subcommand, and `fullCommand` already carries the
              // enforced args, so splicing is the only way to keep both correct.
              fullCommand = composeLaunchWithResume(
                startCommand,
                fullCommand.slice(startCommand.length).trim(),
                decision.verb,
              )
              console.log(`[Wake] ${sessionName}: resuming prior conversation (${decision.verb})`)
            } else {
              console.log(`[Wake] ${sessionName}: cold start (${decision.reason}) for ${workingDirectory}`)
            }
          } catch (err) {
            // Never let the resume attempt break the launch — a cold start beats no start.
            console.warn(`[Wake] ${sessionName}: resume check failed, cold start: ${err}`)
          }
        }

        // Wait for the login shell to actually reach an idle prompt before we
        // type anything into it. A blind 300ms sleep used to stand here, and
        // every keystroke below (the guard `source`, then the client itself)
        // was silently eaten whenever the shell's startup files were still
        // running — see waitForShellReady in lib/agent-runtime.ts.
        const shell = await prepareShellForLaunch(runtime, sessionName)
        if (shell.interrupted) {
          console.warn(
            `[Wake] ${sessionName}: login shell was still busy after ${SHELL_READY_TIMEOUT_MS}ms ` +
              `(a startup file is holding the TTY) — sent Ctrl-C; shell ${shell.ready ? 'recovered' : 'did NOT recover'}.`,
          )
        }
        if (!shell.ready) {
          console.warn(
            `[Wake] ${sessionName}: no shell prompt detected — sending startup keys blind; ` +
              `the agent may land on a bare prompt with no client running.`,
          )
        }

        // Gate 1 (TRDD-CNF1X3J7): prove the pane can read the login keychain
        // BEFORE typing the client command. waitForShellReady only proves the
        // shell accepts input; a pane forked by a keychain-blind tmux server
        // still passes it, and `claude` there prints "Not logged in" while the
        // dashboard shows the agent green. Refusing (kill the pane, keep the
        // agent NOT-online, surface the remedy) is strictly better than
        // launching a zombie — that exact failure took the whole fleet down
        // for hours on 2026-07-12.
        try {
          const { ensureKeychainProbeInstalled } = await import('@/lib/agent-keychain-probe')
          await ensureKeychainProbeInstalled()
        } catch (probeErr) {
          // The preflight below will time out and REFUSE — fail-fast is
          // preserved; this warn only names the earlier cause.
          console.warn(`[Wake] ${sessionName}: keychain probe install failed:`, probeErr)
        }
        const kc = await preflightPaneKeychain(runtime, sessionName)
        if (kc.status === 'refuse') {
          const reason = kc.reason ?? 'unknown'
          const { cause, remedy } = keychainRefusalText(reason)
          console.error(`[Wake] ${sessionName}: REFUSING launch — ${cause} (${reason}). ${remedy}`)
          // No zombie pane: kill the session and drop its persisted entry so
          // boot-restore does not resurrect the same doomed launch. linkSession
          // below is skipped, so the agent stays NOT-online in the registry.
          await runtime.killSession(sessionName).catch(() => {})
          await unpersistSession(sessionName)
          return {
            error: `Refused to launch "${agentName}": ${cause} (${reason}). ${remedy}`,
            status: 503,
          }
        }

        // Install the shell guard into the pane shell BEFORE launching
        // the AI program. The guard sources from
        // ~/.aimaestro/agent-shell-guard.sh (which is itself written
        // here, atomically + idempotently). The override stays alive
        // when the AI program later exits — so the post-/exit shell
        // prompt is also confined to AGENT_WORK_DIR + /tmp.
        // See docs in lib/agent-shell-guard.ts for the rationale and
        // the deliberate fail-open behaviour when AGENT_WORK_DIR is
        // unset.
        try {
          const { ensureShellGuardInstalled, SHELL_GUARD_INSTALL_PATH } = await import('@/lib/agent-shell-guard-install')
          await ensureShellGuardInstalled()
          await runtime.sendKeys(sessionName, `source "${SHELL_GUARD_INSTALL_PATH}"`, { enter: true })
        } catch (guardErr) {
          console.warn(`[Wake] Shell guard install failed for ${sessionName}:`, guardErr)
        }

        // Env vars (AMP_DIR, AIM_AGENT_NAME, AIM_AGENT_ID, AGENT_WORK_DIR) are
        // already in the initial pane's env via tmux -e. Just unset
        // CLAUDECODE + launch the program.
        try {
          await runtime.sendKeys(sessionName, `unset CLAUDECODE; ${fullCommand}`, { enter: true })
        } catch (error) {
          console.error(`[Wake] Failed to start program:`, error)
        }
      }
    }

    // R17-TRUST: Auto-accept trust prompt on first launch (BUG-003 fix: extracted to handleTrustAutoAccept)
    const isFirstLaunch = !agent.launchCount || agent.launchCount === 0
    if (startProgram && isFirstLaunch) {
      // Run in background — don't block the wake response (R17.23)
      handleTrustAutoAccept(sessionName, agentName).catch(() => {})
    }

    // Mark the agent ACTIVE in the registry. This is what boot-restore selects on,
    // so it has to happen HERE — at the moment the session starts — and not be left
    // to whoever next calls GET /api/sessions (TRDD-YOS36TZI).
    await linkSession(agentId, sessionName, workingDirectory, { incrementLaunch: true })

    console.log(`[Wake] Agent ${agentName} (${agentId}) session ${sessionIndex} woken up successfully`)

    return {
      data: {
        success: true,
        agentId,
        name: agentName,
        sessionName,
        sessionIndex,
        workingDirectory,
        woken: true,
        programStarted: startProgram,
        message: `Agent "${agentName}" session ${sessionIndex} has been woken up and is ready to use.`,
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Wake] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Failed to wake agent',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// POST /api/agents/[id]/hibernate -- hibernate an agent
// ---------------------------------------------------------------------------

export async function hibernateAgent(agentId: string, params: HibernateAgentParams): Promise<ServiceResult<{
  success: boolean
  agentId: string
  name?: string
  sessionName: string
  sessionIndex: number
  hibernated: boolean
  message: string
}>> {
  try {
    const { sessionIndex = 0, authContext } = params

    // ── Gate 0: Authorization ───────────────────────────────────
    // UNCONDITIONAL (TRDD-FRRJ80YQ) — see wakeAgent's Gate 0 for the full reasoning. authContext
    // is REQUIRED; omitting it is a 401 refusal, never a skip. This block previously read
    // "when absent (internal call), skip — backward compatible", advertising an affordance
    // nothing takes and reading as a sanctioned way around the gate.
      // TRDD-1XK1DGKH: userId/userTitle MUST be carried into authorize()'s identity.
      // authorize() refuses a non-maestro USER in the branch that keys on the PRESENCE
      // of auth.userId (the `auth.userId && auth.userTitle !== 'maestro' && ...` test in
      // lib/authorization.ts — the line number drifts, the CONDITION does not). This
      // literal is REBUILT here, and a rebuild that omits userId produces a no-agentId
      // principal, which authorize() then GRANTS at its legacy system-owner grant
      // (`if (!auth.agentId) return { allowed: true }`).
      // Both fields are OPTIONAL on AgentAuthResult, so DELETING the two lines below is
      // type-clean: nothing but this comment stops a later "simplify the identity literal"
      // edit from re-opening the hole silently. Do not remove them.
    if (!authContext) {
      return { error: 'Authorization context is required', status: 401 }
    }
    if (!authContext.isSystemOwner) {
      const { authorize } = await import('@/lib/authorization')
      const authResult: import('@/lib/agent-auth').AgentAuthResult = {
        agentId: authContext.agentId,
        governanceTitle: authContext.governanceTitle,
        teamId: authContext.teamId,
        userId: authContext.userId,
        userTitle: authContext.userTitle,
      }
      const authz = authorize(authResult, 'hibernate-agent', agentId)
      if (!authz.allowed) {
        return { error: authz.reason || 'Not authorized to hibernate this agent', status: 403 }
      }
    }

    const agent = getAgent(agentId)
    if (!agent) {
      return { error: 'Agent not found', status: 404 }
    }

    const agentName = agent.name
    if (!agentName) {
      return { error: 'Agent has no name configured', status: 400 }
    }

    // SCEN-013 PROP-P0-002 FIX (013.03): Make hibernate client-aware.
    // Previously this function sent Claude-specific keystrokes (C-c then
    // literal `"exit"`). For Codex the same keystrokes happen to fall
    // through to the tmux killSession at the bottom — so hibernate "worked"
    // by accident — but the graceful-shutdown phase did nothing useful and
    // any logs that watch for `/exit` would never see it. We now look up
    // the per-client cancel + exit verbs from client-capabilities.ts and
    // refuse outright for clients that have no validated hibernate path
    // yet (gemini / opencode / kiro / aider / unknown) so we never silently
    // produce a half-baked offline state.
    const { detectClientType, getClientCapabilities } = await import('@/lib/client-capabilities')
    const clientType = detectClientType(agent.program || '')

    if (clientType !== 'claude' && clientType !== 'codex') {
      return {
        error: `Hibernate is not yet implemented for client "${clientType}". ` +
          `Only Claude and Codex agents are supported. ` +
          `Implement a graceful-exit path for "${clientType}" before enabling this client.`,
        status: 501,
      }
    }

    const caps = getClientCapabilities(agent.program || clientType)
    const cancelKey = caps.cli.cancel || 'C-c'   // tmux key — e.g. 'C-c'
    const exitCommand = caps.cli.exit || '/exit' // typed-in-client command — e.g. '/exit'

    const runtime = getRuntime()
    const sessionName = computeSessionName(agentName, sessionIndex)

    // Check if session exists
    const exists = await runtime.sessionExists(sessionName)
    if (!exists) {
      // Session doesn't exist, just update the status and clean up any stale activity entry
      await unlinkSession(agentId, sessionIndex)
      // Clear stale activity so that if this session name is reused, idle-checks start fresh
      sessionActivity.delete(sessionName)
      // TRDD-EC9DB4GM: a pane that died on its own (crash, tmux server restart) never went through
      // killSession, so its secret is still valid — revoke it here too.
      await revokeSessionSecret(agentId)

      return {
        data: {
          success: true,
          agentId,
          sessionName,
          sessionIndex,
          hibernated: true,
          message: 'Session was already terminated, agent status updated',
        },
        status: 200,
      }
    }

    // Try to gracefully stop the AI client first (per-client). Both Claude
    // and Codex accept C-c to cancel any in-flight turn, then `/exit` (typed
    // literally with Enter) to leave the client. Codex has no hooks to
    // tear down, so the sequence is identical for both — only the verbs
    // differ in principle (Claude:/exit, Codex:/exit — but read from caps
    // so future clients can override). The killSession below is the
    // belt-and-braces fallback if the graceful path fails.
    try {
      await runtime.sendKeys(sessionName, cancelKey)
      await new Promise(resolve => setTimeout(resolve, 500))
      await runtime.sendKeys(sessionName, exitCommand, { literal: true, enter: true })
      await new Promise(resolve => setTimeout(resolve, 1000))
    } catch (e) {
      console.log(`[Hibernate] Graceful shutdown attempt failed for ${sessionName} (client=${clientType}), will force kill`)
    }

    // Kill the tmux session
    try {
      await runtime.killSession(sessionName)
    } catch (e) {
      console.log(`[Hibernate] Session ${sessionName} may have already closed`)
    }

    // Remove from session persistence
    await unpersistSession(sessionName)
    // Clear activity entry so that if the session name is reused later, idle-checks start fresh
    sessionActivity.delete(sessionName)

    // Post-gate: Invalidate AID session secret — the old AID_AUTH is no longer valid
    // A new secret will be generated when the agent is woken again.
    // TRDD-EC9DB4GM: runtime.killSession above already revoked it, but its failure is swallowed by
    // the try/catch around that kill, so this explicit call is the one that surfaces a failure
    // (no longer "non-fatal": a swallowed failure left a live credential for a dead pane).
    await revokeSessionSecret(agentId)

    // Mark the agent OFFLINE in the registry. The mirror of the wake case: a
    // hibernate whose registry write never lands leaves boot-restore convinced the
    // agent was running, and the next restart wakes an agent the user deliberately
    // put to sleep (TRDD-YOS36TZI).
    await unlinkSession(agentId, sessionIndex)

    console.log(`[Hibernate] Agent ${agentName} (${agentId}) session ${sessionIndex} hibernated successfully`)

    return {
      data: {
        success: true,
        agentId,
        name: agentName,
        sessionName,
        sessionIndex,
        hibernated: true,
        message: `Agent "${agentName}" session ${sessionIndex} has been hibernated. Use wake to restart.`,
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Hibernate] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Failed to hibernate agent',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// POST /api/agents/startup -- initialize all agents
// ---------------------------------------------------------------------------

export async function initializeStartup(): Promise<ServiceResult<{
  success: boolean
  message: string
  initialized: string[]
  failed: Array<{ agentId: string; error: string }>
}>> {
  try {
    console.log('[Startup] Initializing all agents...')
    const result = await initializeAllAgents()
    console.log(`[Startup] Complete: ${result.initialized.length} agents initialized`)

    return {
      data: {
        success: true,
        message: `Initialized ${result.initialized.length} agent(s)`,
        initialized: result.initialized,
        failed: result.failed,
      },
      status: 200,
    }
  } catch (error) {
    console.error('[Startup] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Unknown error',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// GET /api/agents/startup -- get startup status
// ---------------------------------------------------------------------------

/** NT-004: Typed return for getStartupInfo */
interface StartupInfo {
  success: boolean
  discoveredAgents: number
  activeAgents: number
  agents: Array<{ agentId: string; initialized: boolean; subconscious: boolean }>
}

export function getStartupInfo(): ServiceResult<StartupInfo> {
  try {
    const status = getStartupStatus()
    return { data: { success: true, ...status }, status: 200 }
  } catch (error) {
    console.error('[Startup] Error:', error)
    return {
      error: error instanceof Error ? error.message : 'Unknown error',
      status: 500,
    }
  }
}

// ---------------------------------------------------------------------------
// POST /api/agents/health -- proxy health check
// ---------------------------------------------------------------------------

/** NT-005: Typed return for proxyHealthCheck -- JSON shape comes from the remote agent */
interface HealthCheckResult {
  [key: string]: unknown
}

export async function proxyHealthCheck(url: string): Promise<ServiceResult<HealthCheckResult>> {
  try {
    if (!url || typeof url !== 'string') {
      return { error: 'URL is required', status: 400 }
    }

    // CC-P1-601: Validate URL scheme — only allow http/https to prevent file://, gopher://, etc.
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url)
    } catch {
      return { error: 'Invalid URL format', status: 400 }
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return { error: 'Only http and https URLs are allowed', status: 400 }
    }

    // CC-P1-601: Reject private/internal IP ranges (RFC 1918, loopback, link-local, metadata)
    const hostname = parsedUrl.hostname
    const privatePatterns = [
      /^127\./, /^10\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./,
      /^169\.254\./, /^0\./, /^::1$/, /^fc00:/i, /^fe80:/i, /^fd/i,
      /^localhost$/i,
    ]
    const isPrivateIP = privatePatterns.some(pattern => pattern.test(hostname))

    // CC-P1-601: Only allow requests to known peer hosts from hosts.json
    // SF-010 accepted risk: hosts.json is writable via /api/hosts, so a compromised host entry
    // could be used as SSRF proxy. In Phase 2 with remote access, add private IP blocking
    // regardless of hosts.json.
    const knownHosts = getHosts()
    const isKnownHost = knownHosts.some(host => {
      try {
        const hostUrl = new URL(host.url)
        if (hostUrl.hostname === hostname) return true
      } catch { /* skip malformed host URLs */ }
      // Also check aliases for IP/hostname matches
      return host.aliases?.some(alias => {
        // Alias could be an IP, hostname, or full URL
        if (alias === hostname) return true
        try {
          const aliasUrl = new URL(alias)
          return aliasUrl.hostname === hostname
        } catch {
          return alias === hostname
        }
      })
    })

    if (isPrivateIP && !isKnownHost) {
      return { error: 'URL target is not a known peer host', status: 403 }
    }

    if (!isKnownHost) {
      return { error: 'URL target is not a known peer host — only hosts from hosts.json are allowed', status: 403 }
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    })
    clearTimeout(timeoutId)

    if (!response.ok) {
      return { error: `Agent returned HTTP ${response.status}`, status: response.status }
    }

    const data = await response.json()
    return { data, status: 200 }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { error: 'Timeout connecting to agent', status: 504 }
    }
    return {
      error: `Failed to connect to agent: ${error instanceof Error ? error.message : 'Unknown error'}`,
      status: 500,
    }
  }
}
