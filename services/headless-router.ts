/**
 * Headless Router
 *
 * Standalone HTTP router for MAESTRO_MODE=headless.
 * Maps all ~100 URL patterns to service function calls without Next.js.
 * Uses a linear regex scan — sub-millisecond for 100 patterns.
 *
 * No external routing library needed. All service imports are from services/.
 */

import { createHash } from 'crypto'
import type { IncomingMessage, ServerResponse } from 'http'
import { authenticateAgent, authenticateFromRequestAsync, buildAuthContext } from '../lib/agent-auth'
import type { AgentAuthResult } from '../lib/agent-auth'
import { headlessStrictDecision } from '../lib/headless-strict-gate'
import { deriveRouteTemplate } from '../lib/headless-route-template'

// ---------------------------------------------------------------------------
// Service imports (all 24 service files)
// ---------------------------------------------------------------------------

import {
  listAgents,
  searchAgentsByQuery,
  getAgentById,
  updateAgentById,
  CHANGEABLE_FIELDS,
  registerAgent,
  lookupAgentByName,
  getUnifiedAgents,
  getAgentSessionStatus,
  linkAgentSession,
  sendAgentSessionCommand,
  unlinkOrDeleteAgentSession,
  wakeAgent,
  hibernateAgent,
  initializeStartup,
  getStartupInfo,
  proxyHealthCheck,
} from '@/services/agents-core-service'

import {
  scanAgentLocalConfig,
} from '@/services/agent-local-config-service'

import {
  getDirectory,
  lookupAgentByDirectoryName,
  syncDirectory,
  diagnoseHosts,
  normalizeHosts,
} from '@/services/agents-directory-service'

import {
  getConversationMessages as getChatMessages,
  sendChatMessage,
} from '@/services/agents-chat-service'

import { getMetrics, updateMetrics } from '@/services/agents-metrics-service'

import {
  listMessages as listAgentMessages,
  sendMessage as sendAgentMessage,
  getMessage as getAgentMessage,
  updateMessage as updateAgentMessage,
  deleteMessageById as deleteAgentMessage,
  forwardMessage as forwardAgentMessage,
  listAMPAddresses,
  addAMPAddressToAgent,
  getAMPAddress,
  updateAMPAddressOnAgent,
  removeAMPAddressFromAgent,
  listEmailAddresses,
  addEmailAddressToAgent,
  getEmailAddressDetail,
  updateEmailAddressOnAgent,
  removeEmailAddressFromAgent,
  queryEmailIndex,
} from '@/services/agents-messaging-service'

import {
  exportAgentZip,
  createTranscriptExportJob,
  importAgent,
} from '@/services/agents-transfer-service'
import { getAgentProbe } from '@/services/block-state-service'
import {
  getSkillsConfig,
  updateSkills,
  addSkill,
  removeSkill,
  getSkillSettings,
  saveSkillSettings,
} from '@/services/agents-skills-service'

import { deployConfigToAgent } from '@/services/agents-config-deploy-service'

import {
  getSubconsciousStatus as getAgentSubconsciousStatus,
} from '@/services/agents-subconscious-service'

import {
  listRepos,
  updateRepos,
  removeRepo,
} from '@/services/agents-repos-service'

import { createDockerAgent } from '@/services/agents-docker-service'

import {
  listSessions,
  listLocalSessions,
  createSession,
  deleteSession,
  renameSession,
  sendCommand,
  checkIdleStatus,
  listRestorableSessions,
  restoreSessions,
  deletePersistedSession,
  getActivity,
  broadcastActivityUpdate,
} from '@/services/sessions-service'


import {
  listHosts,
  addNewHost,
  updateExistingHost,
  deleteExistingHost,
  getHostIdentity,
  checkRemoteHealth,
  triggerMeshSync,
  getMeshStatus,
  registerPeer,
  exchangePeers,
} from '@/services/hosts-service'

import {
  getHealthStatus,
  getProviderInfo,
  registerAgent as registerAMPAgent,
  routeMessage,
  listPendingMessages,
  acknowledgePendingMessage,
  batchAcknowledgeMessages,
  sendReadReceipt,
  listAMPAgents,
  getAgentSelf,
  updateAgentSelf,
  resolveAgentAddress,
  revokeKey,
  rotateKey,
  rotateKeypair,
  deliverFederated,
} from '@/services/amp-service'

import {
  getMessages,
  sendMessage as sendGlobalMessage,
  updateMessage as updateGlobalMessage,
  removeMessage,
  forwardMessage as forwardGlobalMessage,
  getMeetingMessages,
  listMeetings,
  createNewMeeting,
  getMeetingById,
  updateExistingMeeting,
  deleteExistingMeeting,
} from '@/services/messages-service'

import {
  listAllTeams,
  createNewTeam,
  getTeamById,
  // updateTeamById removed — the PUT /api/teams/[id] handler now forwards through
  // the hardened Next.js route (delegateNextRoute) so authorize('manage-team') +
  // the zod .strict() body schema run in headless too (governance audit, 2026-07-14).
  // deleteTeamById removed — use DeleteTeam pipeline directly
  listTeamTasks,
  getTeamTask,
  createTeamTask,
  updateTeamTask,
  deleteTeamTask,
  listTeamDocuments,
  createTeamDocument,
  getTeamDocument,
  updateTeamDocument,
  deleteTeamDocument,
  notifyTeamAgents,
  getTeamsBulkStats,
  getKanbanConfig,
  setKanbanConfig,
  setTeamOrchestrator,
} from '@/services/teams-service'
import {
  listAllGroups,
  createNewGroup,
  getGroupById,
  updateGroupById,
  deleteGroupById,
  subscribeAgent,
  unsubscribeAgent,
  notifyGroupSubscribers,
} from '@/services/groups-service'
import type { KanbanColumnConfig } from '@/types/team'

import {
  getGovernanceConfig,
  // setManagerRole / setGovernancePassword are deliberately NOT imported: both handlers
  // forward through their hardened Next.js route so enforceSystemOwner runs. Importing
  // the service here again is how the unguarded call crept in the first time.
  getReachableAgents,
  listTransferRequests,
  createTransferReq,
  resolveTransferReq,
  listTrustedManagers,
  addTrust,
  removeTrust,
} from '@/services/governance-service'

import { handleGovernanceSyncMessage, buildLocalGovernanceSnapshot } from '@/lib/governance-sync'
import { getHosts } from '@/lib/hosts-config'
import { capabilitiesResponse } from '@/lib/capabilities'
import { statePath, isCorePlugin } from '@/lib/ecosystem-constants'
import { verifyHostAttestation } from '@/lib/host-keys'
// Imports for chief-of-staff endpoint (mirrors app/api/teams/[id]/chief-of-staff/route.ts)
import { verifyPassword, loadGovernance, getManagerId, isChiefOfStaffAnywhere, isManager, isChiefOfStaff } from '@/lib/governance'
import { getTeam, updateTeam, isAgentInAnyTeam, TeamValidationException } from '@/lib/team-registry'
import { getAgent, getAgentBySession } from '@/lib/agent-registry'
import { sessionExistsSync } from '@/lib/agent-runtime'
import { computeSessionName } from '@/types/agent'
import { evaluateExitGate, readSubagentCount, sessionProgramRunning } from '@/lib/session-safe-state'
import {
  isValidProgramArgs,
  resolveRestartBin,
  sanitizePersonaName,
  buildRelaunchCommand,
  runRestartSequence,
} from '@/lib/session-restart'
import { resolveLaunchArgs } from '@/services/agent-launch-args'
import { agentMayResumeConversation } from '@/lib/claude-conversation'
import { runStopSequence } from '@/lib/session-stop'
// SF2 drift-fix: the role-plugins install/delete headless handlers must mirror the
// Next.js routes' agent-path RBAC. Those routes gate agents via requireSudoToken →
// requireAidTitle → authorize(auth, 'manage-skills') (lib/sudo-guard.ts STRICT_AGENT_RULES).
// Calling the SAME authorize() here reproduces that exact decision (drift-free), while a
// system-owner web session (no agentId) is granted by authorize() just as isSystemOwner is
// — the headless router has no sudo layer (see the orchestrator handler note ~2381).
import { authorize } from '@/lib/authorization'
// Atomic rate limiting for auth endpoints
import { checkAndRecordAttempt, resetRateLimit } from '@/lib/rate-limit'
// TRDD-BZW1QAZ5: the login handler mirrors app/api/auth/login/route.ts' lockdown refusal
import { isLockedDown } from '@/lib/kill-switch'
import { isValidUuid } from '@/lib/validation'

import {
  submitCrossHostRequest,
  receiveCrossHostRequest,
  approveCrossHostRequest,
  rejectCrossHostRequest,
  receiveRemoteRejection,
  listCrossHostRequests,
} from '@/services/cross-host-governance-service'

import {
  listAllWebhooks,
  createNewWebhook,
  getWebhookById,
  deleteWebhookById,
  testWebhookById,
} from '@/services/webhooks-service'

import {
  listAllDomains,
  createNewDomain,
  getDomainById,
  updateDomainById,
  deleteDomainById,
} from '@/services/domains-service'

import {
  listMarketplaceSkills,
  getMarketplaceSkillById,
} from '@/services/marketplace-service'

import {
  createCreationHelper,
  deleteCreationHelper,
  getCreationHelperStatus,
  sendMessage as sendCreationHelperMessage,
  captureResponse as captureCreationHelperResponse,
} from '@/services/creation-helper-service'

import {
  generatePluginFromToml,
  listRolePlugins,
  deleteRolePlugin,
  createPersona,
  syncDefaultRolePlugins,
} from '@/services/role-plugin-service'

import {
  installPluginLocally,
  uninstallPluginLocally,
  PREDEFINED_ROLE_PLUGINS,
} from '@/services/element-management-service'

import {
  getSystemConfig,
  getOrganization,
  setOrganizationName,
  getSubconsciousStatus,
  getPtyDebugInfo,
  getDockerInfo,
  getExportJobStatus,
  deleteExportJob,
} from '@/services/config-service'

// Sessions Browser (TRDD-d46b42e9 Phase 2) — imports are kept at the bottom
// of the import block so the 4 added routes form an additive diff easy to
// review.
import {
  getSessionsForAgentWithMetadata as getSessionsForAgentBrowser,
  hasValidSession,
  confineToProjectsStore,
  resolveSessionPath,
  ensureOpenForPath,
} from '@/services/sessions-browser-service'
import {
  openTimeline as openTimelineService,
  readTimelineRange as readTimelineRangeService,
  searchTimeline as searchTimelineService,
  contextAt as contextAtService,
} from '@/services/sessions-timeline-service'
import {
  getJsonlReader,
  JsonlReaderBinaryMissingError,
  JsonlReaderProtocolError,
} from '@/lib/jsonl-reader'


// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

// TRDD-BZW1QAZ5: raw text of every body readJsonBody consumed. A request stream can be read only once, so a handler that
// parses first and then delegates (delegateNextRoute withBody) would otherwise forward an empty body or hang.
const consumedBodies = new WeakMap<IncomingMessage, string>()

async function readJsonBody(req: IncomingMessage): Promise<any> {
  // Enforce 1MB size limit to prevent memory exhaustion
  const MAX_BODY_SIZE = 1_048_576
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalSize = 0
    // Guard against multiple reject() calls (e.g. size limit hit then error event)
    let rejected = false
    req.on('data', (chunk: Buffer) => {
      if (rejected) return
      totalSize += chunk.length
      if (totalSize > MAX_BODY_SIZE) {
        rejected = true
        req.destroy()
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (rejected) return
      const body = Buffer.concat(chunks).toString('utf-8')
      consumedBodies.set(req, body)
      // Return null for empty bodies instead of {} to distinguish no-body from empty-object
      if (!body) return resolve(null)
      try {
        resolve(JSON.parse(body))
      } catch (e) {
        // Attach 400 status so the global catch block can respond with the correct HTTP status code
        const err = new Error('Invalid JSON body') as any
        err.status = 400
        reject(err)
      }
    })
    req.on('error', (err) => {
      if (rejected) return
      rejected = true
      reject(err)
    })
  })
}

// 50 MB size limit for raw body reads (e.g. binary uploads)
const MAX_RAW_BODY_SIZE = 50 * 1024 * 1024

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalSize = 0
    // Guard against resolve after reject (matching readJsonBody pattern)
    let rejected = false
    req.on('data', (chunk: Buffer) => {
      if (rejected) return
      totalSize += chunk.length
      if (totalSize > MAX_RAW_BODY_SIZE) {
        rejected = true
        req.destroy()
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (rejected) return
      try {
        resolve(Buffer.concat(chunks))
      } catch (e) {
        // Mark as rejected to prevent further processing if an error listener triggers later
        rejected = true
        reject(Object.assign(new Error('Failed to concatenate raw body'), { originalError: e }))
      }
    })
    req.on('error', (err) => {
      if (rejected) return
      rejected = true
      reject(err)
    })
  })
}

function sendJson(res: ServerResponse, statusCode: number, data: any, headers?: Record<string, string>) {
  let body: string
  try {
    body = JSON.stringify(data)
  } catch (e) {
    // Guard against circular references or other non-serialisable values in result objects.
    // If headers have not been sent yet, send a generic 500 instead of crashing.
    console.error('[Headless] Failed to stringify JSON response:', e)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Internal server error: failed to serialize response' }))
    }
    return
  }
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  })
  res.end(body)
}

function sendBinary(res: ServerResponse, statusCode: number, buffer: Buffer | Uint8Array, headers: Record<string, string>) {
  // Guard against double-send if a previous handler already wrote headers
  if (res.headersSent) return
  res.writeHead(statusCode, headers)
  res.end(buffer)
}

function sendServiceResult(res: ServerResponse, result: any) {
  // Prioritise error: if result.error is set, always treat as error regardless of result.data
  if (result.error) {
    sendJson(res, result.status || 500, { error: result.error }, result.headers)
  } else {
    sendJson(res, result.status || 200, result.data, result.headers)
  }
}

/**
 * F5 + F3 drift-fix — shape validation for team-task create/update, mirroring the
 * Zod schemas in app/api/teams/[id]/tasks/route.ts (CreateTaskSchema) and
 * app/api/teams/[id]/tasks/[taskId]/route.ts (UpdateTaskSchema). The headless task
 * handlers previously passed `attachments` through with NO shape check and the
 * relationship arrays (npt/eht/supersedes/supersededBy) with no element/length
 * bounds, while the Next.js routes Zod-validate both — a FULL-vs-headless divergence.
 * These helpers reproduce the SAME bounds (drift-free); they only ADD validation.
 *
 * Each returns a `{ path, message }` issue on failure, or null when valid, so the
 * handler can emit the same `{ error: 'Validation failed', issues: [...] }` contract
 * the Next.js routes return on a zod failure.
 */
type TaskValidationIssue = { path: string; message: string }

/**
 * Bounded relationship-id array: every element a string of length 1..200 (matching the
 * Next.js `z.array(z.string().min(1).max(200)).max(N)` rule, where N is the array cap).
 * F3-mirror: relationship ids are GitHub `PVTI_…` node ids / `TRDD-<8hex>` refs, NOT UUIDs,
 * so the bound is a generic bounded string — relaxed to match commit b90aa125, not stricter.
 */
function validateTaskRelationArray(value: unknown, field: string, maxItems: number): TaskValidationIssue | null {
  if (!Array.isArray(value)) return { path: field, message: `${field} must be an array` }
  if (value.length > maxItems) return { path: field, message: `${field} must contain at most ${maxItems} items` }
  for (const v of value) {
    if (typeof v !== 'string' || v.length < 1 || v.length > 200) {
      return { path: field, message: `${field} entries must be strings of length 1..200` }
    }
  }
  return null
}

/** Bounded single relationship id (`parentTask`): string of length 1..200. */
function validateTaskRelationString(value: unknown, field: string): TaskValidationIssue | null {
  if (typeof value !== 'string' || value.length < 1 || value.length > 200) {
    return { path: field, message: `${field} must be a string of length 1..200` }
  }
  return null
}

/**
 * F5: attachments — array (max 50) of objects { url: string<=2048, name?: string<=256,
 * kind?: string<=64 }, mirroring the Next.js `z.array(z.object({...})).max(50)`.
 */
function validateTaskAttachments(value: unknown): TaskValidationIssue | null {
  if (!Array.isArray(value)) return { path: 'attachments', message: 'attachments must be an array' }
  if (value.length > 50) return { path: 'attachments', message: 'attachments must contain at most 50 items' }
  for (const a of value) {
    if (typeof a !== 'object' || a === null || Array.isArray(a)) {
      return { path: 'attachments', message: 'each attachment must be an object' }
    }
    const att = a as Record<string, unknown>
    if (typeof att.url !== 'string' || att.url.length > 2048) {
      return { path: 'attachments.url', message: 'attachment.url is required and must be a string of length <= 2048' }
    }
    if (att.name !== undefined && (typeof att.name !== 'string' || att.name.length > 256)) {
      return { path: 'attachments.name', message: 'attachment.name must be a string of length <= 256' }
    }
    if (att.kind !== undefined && (typeof att.kind !== 'string' || att.kind.length > 64)) {
      return { path: 'attachments.kind', message: 'attachment.kind must be a string of length <= 64' }
    }
  }
  return null
}

/**
 * Run all relationship + attachment shape checks present in `body` and return the FIRST
 * issue, or null if all valid. `blockedBy` keeps its existing length cap of 20; the other
 * relationship arrays use 50; both match the Next.js `.max(...)` array bounds.
 */
function validateTaskShapeFields(body: Record<string, unknown>): TaskValidationIssue | null {
  if (body.parentTask !== undefined) {
    const i = validateTaskRelationString(body.parentTask, 'parentTask'); if (i) return i
  }
  if (body.npt !== undefined) { const i = validateTaskRelationArray(body.npt, 'npt', 50); if (i) return i }
  if (body.eht !== undefined) { const i = validateTaskRelationArray(body.eht, 'eht', 50); if (i) return i }
  if (body.supersedes !== undefined) { const i = validateTaskRelationArray(body.supersedes, 'supersedes', 50); if (i) return i }
  if (body.supersededBy !== undefined) { const i = validateTaskRelationArray(body.supersededBy, 'supersededBy', 50); if (i) return i }
  if (body.attachments !== undefined) { const i = validateTaskAttachments(body.attachments); if (i) return i }
  return null
}

function getHeader(req: IncomingMessage, name: string): string | null {
  // Node.js headers can be string | string[] | undefined; for repeated headers take the first value
  const val = req.headers[name.toLowerCase()]
  // Node.js headers can be string[] when the same header is sent multiple times.
  // Return the first element in that case so callers always get a usable string.
  return Array.isArray(val) ? val[0] : typeof val === 'string' ? val : null
}

/**
 * Build the header set to FORWARD when a headless handler delegates to a
 * Next.js route handler. The Next.js auth gates (requireAuth /
 * enforceSystemOwner / requireSudoToken) read the caller's credentials from
 * the forwarded Request via `request.headers.get(...)`, so the original
 * Authorization, Cookie, X-Agent-Id and X-Sudo-Token MUST be carried through.
 * The pre-existing element-content shim (I4 in the audit) FAILED to forward
 * these and therefore always 401'd; forwarding them is what makes the
 * delegated handler authenticate the REAL caller instead of a credential-less
 * fake request. Only credential headers are forwarded — nothing else.
 *
 * `x-aim-peer` rides along for the same reason and with the same safety
 * (TRDD-D8OYFG35). It is a TRUSTED header, not a client-supplied one: `server.mjs`
 * DELETES any inbound copy and re-stamps it from `req.socket.remoteAddress`
 * before the router ever sees the request, in BOTH modes (the stamp lives in the
 * shared `startServer`). So the value forwarded here can only be the one the
 * socket produced. Without it, a delegated console-gated handler
 * (`isConsolePeer`) sees no peer, fails closed, and answers 403 in headless mode
 * to a caller standing at the machine — the gate would be forked in the exact
 * way `delegateNextRoute` exists to prevent.
 */
function forwardAuthHeaders(req: IncomingMessage, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {}
  // x-aim-peer is NOT forwarded — the custom server deletes any inbound copy
  // and re-stamps it from the socket's remote address (the console-presence
  // signal). Forwarding a caller-supplied value would re-create a forgeable
  // loopback identity.
  for (const name of ['authorization', 'cookie', 'x-agent-id', 'x-sudo-token']) {
    const v = getHeader(req, name)
    if (v !== null) headers[name] = v
  }
  if (extra) Object.assign(headers, extra)
  return headers
}

/**
 * A Next.js App-Router handler: `(request)` for static routes, `(request, {params})`
 * for dynamic ones. Every dynamic TRDD route is keyed by exactly one `id` segment,
 * so the context is typed to that rather than a `Record<string, string>` — which
 * would not overlap with the handlers' own `{ id: string }` and force an
 * `unknown` cast that erases the mismatch instead of surfacing it.
 *
 * The parameter `P` (TRDD-D8OYFG35) defaults to `{ id: string }`, so every existing
 * call site is unchanged, and it is NOT a widening to `Record<string, string>`: `P`
 * is INFERRED from the handler being delegated to, so a route whose segment is named
 * something else (`/api/statusline/[sessionId]`) gets its own exact shape and handing
 * it the wrong param key is still a compile error. The property the paragraph above
 * asks for — the mismatch surfaces instead of being cast away — is preserved per call
 * site rather than by pinning the whole file to one segment name.
 */
type NextRouteHandler<P extends Record<string, string> = { id: string }> = (
  request: never,
  context?: { params: Promise<P> },
) => Promise<Response>

/**
 * Serve one request by delegating to the SAME Next.js handler that full mode
 * runs (TRDD-KJQZEYXW). Written for `/api/trdd/*`, but nothing in it is
 * TRDD-specific — it is the general "do not fork the gate" delegator, and the
 * `/api/agents/[id]/portfolio*` routes use it for exactly the same reason.
 *
 * Five of the eight TRDD handlers are classified `strict` in
 * security-registry.json, and this router has no sudo layer of its own (see the
 * note above the `authorize` import). Re-implementing their gates here would
 * fork the authorization decision into a second copy free to drift from the
 * first — which is exactly the class of bug TRDD-YEE33F3A found throughout this
 * file, where headless twins had silently stopped authenticating anything. So we
 * forward through the one hardened handler, as the governance/password route
 * already does. Credentials AND `X-Sudo-Token` ride along via forwardAuthHeaders,
 * so the delegated gate verifies the REAL caller rather than a credential-less
 * fake request (the I4 trap).
 *
 * The body is forwarded as raw bytes, never re-parsed. The four lifecycle POSTs
 * deliberately treat an unparseable body as `{}` and PATCH answers 400 — but
 * readJsonBody rejects before either handler is reached, and the outer catch maps
 * its `status` (not `statusCode`) to a 500. Forwarding verbatim lets each
 * handler's own JSON handling produce the same answer it does in full mode.
 */
async function delegateNextRoute<P extends Record<string, string> = { id: string }>(
  req: IncomingMessage,
  res: ServerResponse,
  handler: NextRouteHandler<P>,
  pathname: string,
  opts: { method: string; params?: P; withBody?: boolean },
): Promise<void> {
  const { NextRequest } = await import('next/server')
  const rawUrl = req.url || ''
  const search = rawUrl.includes('?') ? '?' + rawUrl.split('?').slice(1).join('?') : ''

  const init: RequestInit = {
    method: opts.method,
    headers: forwardAuthHeaders(req, opts.withBody ? { 'content-type': 'application/json' } : undefined),
  }
  // A GET/HEAD Request may not carry a body — constructing one throws.
  if (opts.withBody) init.body = consumedBodies.get(req) ?? (await readRawBody(req)).toString('utf-8')

  const fakeReq = new NextRequest(`http://localhost${pathname}${search}`, init as never)
  const response = opts.params
    ? await handler(fakeReq as never, { params: Promise.resolve(opts.params) })
    : await handler(fakeReq as never)

  sendJson(res, response.status, await response.json())
}

/**
 * Minimal multipart form-data parser.
 * Handles the single use case: one file field + one text field for /api/agents/import.
 *
 * Works entirely with Buffers to avoid encoding corruption. The boundary and
 * the CRLFCRLF header separator are ASCII-safe and can be found via Buffer.indexOf.
 * Part content is extracted as a raw Buffer slice so binary file data is never
 * passed through a string encoding/decoding round-trip. Only the text-only
 * `options` field is decoded as UTF-8, which is correct for JSON payloads.
 */
function parseMultipart(body: Buffer, contentType: string): { file: Buffer | null; options: Record<string, unknown> } {
  const boundaryMatch = contentType.match(/boundary=([^\s;]+)/)
  if (!boundaryMatch) return { file: null, options: {} }

  // All boundary tokens and separators are ASCII — safe to use as Buffers.
  const boundaryBuf = Buffer.from('--' + boundaryMatch[1])
  const headerSepBuf = Buffer.from('\r\n\r\n')
  const crlfBuf = Buffer.from('\r\n')

  let file: Buffer | null = null
  let options: Record<string, unknown> = {}

  let pos = 0
  while (pos < body.length) {
    const boundaryIdx = body.indexOf(boundaryBuf, pos)
    if (boundaryIdx === -1) break

    // Skip past the boundary marker and the following CRLF.
    const partStart = boundaryIdx + boundaryBuf.length + crlfBuf.length

    // A trailing '--' after the boundary signals the closing delimiter — stop.
    if (body[boundaryIdx + boundaryBuf.length] === 0x2d && body[boundaryIdx + boundaryBuf.length + 1] === 0x2d) break

    // Find the blank line separating headers from content.
    const headerEnd = body.indexOf(headerSepBuf, partStart)
    if (headerEnd === -1) break

    // Headers are always ASCII/UTF-8 — safe to decode as UTF-8.
    const headers = body.subarray(partStart, headerEnd).toString('utf8')

    const contentStart = headerEnd + headerSepBuf.length

    // Find the start of the next boundary to determine where this part ends.
    const nextBoundaryIdx = body.indexOf(boundaryBuf, contentStart)
    // Content ends two bytes before the next boundary (the preceding CRLF).
    const contentEnd = nextBoundaryIdx === -1 ? body.length : nextBoundaryIdx - crlfBuf.length

    // Extract content as a raw Buffer — no encoding conversion.
    const content = body.subarray(contentStart, contentEnd)

    if (headers.includes('name="file"')) {
      file = content
    } else if (headers.includes('name="options"')) {
      // options is expected to be a UTF-8 JSON string.
      options = JSON.parse(content.toString('utf8'))
    }

    pos = contentStart + content.length
  }

  return { file, options }
}

// ---------------------------------------------------------------------------
// Route type definitions
// ---------------------------------------------------------------------------

type RouteHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  params: Record<string, string>,
  query: Record<string, string>
) => Promise<void>

interface Route {
  method: string
  pattern: RegExp
  paramNames: string[]
  handler: RouteHandler
}

// ---------------------------------------------------------------------------
// Route table
// ---------------------------------------------------------------------------

// TRDD-BZW1QAZ5 — the PATCH /api/agents/:id body fields that decide what an agent EXECUTES or WHERE it runs. A body carrying
// any of them is served by the full-mode handler (sudo required); every other body keeps the in-table path.
// DELIBERATE SUBSET of CHANGEABLE_FIELDS (interim main-agent decision recorded on TRDD-BZW1QAZ5; the owner is asked about all
// seven fields in question 20 of TRDD-VR4OPNVI). The names are filtered out of the exported CHANGEABLE_FIELDS so a rename there
// breaks load instead of silently emptying the list. agents-core-service exports no alias for these three (its only alias,
// CHANGEABLE_FIELD_ALIASES = ['alias'], maps to `name`), so none is listed. Detection is by own key PRESENCE, exactly as the
// service's bodyHasChangeableField / `body.<field>` reads do: another casing or a wrapper object is never read by the service.
const EXEC_AFFECTING_FIELDS: ReadonlySet<string> = new Set(['program', 'programArgs', 'workingDirectory'])
const EXEC_FIELD_NAMES = CHANGEABLE_FIELDS.filter((f) => EXEC_AFFECTING_FIELDS.has(f))
if (EXEC_FIELD_NAMES.length !== EXEC_AFFECTING_FIELDS.size) throw new Error('headless-router: execution-field list out of sync with CHANGEABLE_FIELDS')
function bodyHasExecField(body: unknown): boolean {
  return !!body && typeof body === 'object' && EXEC_FIELD_NAMES.some((f) => Object.prototype.hasOwnProperty.call(body, f))
}

const routes: Route[] = [
  // =========================================================================
  // Config & System
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/config$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getSystemConfig())
  }},
  { method: 'GET', pattern: /^\/api\/organization$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getOrganization())
  }},
  { method: 'POST', pattern: /^\/api\/organization$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/organization/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, setOrganizationName(body))
  }},
  { method: 'GET', pattern: /^\/api\/subconscious$/, paramNames: [], handler: async (req, res) => {
    // Audit mirror: the Next.js GET /api/subconscious calls requireAuth.
    // Mirror it — the structural credential gate is forgeable, not auth.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, getSubconsciousStatus())
  }},
  { method: 'GET', pattern: /^\/api\/debug\/pty$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, await getPtyDebugInfo())
  }},
  { method: 'GET', pattern: /^\/api\/docker\/info$/, paramNames: [], handler: async (req, res) => {
    // TRDD-1V7UZ38I: mirror app/api/docker/info/route.ts (enforceAuth) — the probe must not run for an unauthenticated caller.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, await getDockerInfo())
  }},
  // TRDD-R268J32X — DELEGATED, was a hand-rolled twin with NO guard of any kind. It read a
  // caller-supplied `body.filePath` and passed it straight to `parseConversationFile`, which
  // returns the FULL conversation: every message, every tool output, every thinking block, plus
  // the absolute `cwd`. The Next route carries five things this had none of — `enforceAuth`, a NUL
  // check, the `~/.claude/projects/` allowlist root, a `.jsonl` extension check, and a type check
  // (API2-MAJ-14 / SF-016). The two had even drifted on the FIELD NAME (`filePath` here vs
  // `conversationFile` there), which is the tell that they were never going to stay in step.
  //
  // Delegating rather than re-implementing the five checks, because a second copy is what produced
  // this: `delegateNextRoute` forwards the caller's real credentials via `forwardAuthHeaders`, so
  // the SAME handler and the SAME validations run in both modes with nothing to keep in sync.
  // This file's own comment at ~579 says that is the drift `delegateNextRoute` exists to prevent.
  { method: 'POST', pattern: /^\/api\/conversations\/parse$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/conversations/parse/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/conversations/parse', { method: 'POST', withBody: true })
  }},
  { method: 'GET', pattern: /^\/api\/export\/jobs\/([^/]+)$/, paramNames: ['jobId'], handler: async (_req, res, params) => {
    sendServiceResult(res, getExportJobStatus(params.jobId))
  }},
  { method: 'DELETE', pattern: /^\/api\/export\/jobs\/([^/]+)$/, paramNames: ['jobId'], handler: async (_req, res, params) => {
    sendServiceResult(res, deleteExportJob(params.jobId))
  }},

  // =========================================================================
  // Sessions
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/sessions$/, paramNames: [], handler: async (req, res, _params, query) => {
    // H3 (audit C/H mirror): the Next.js GET /api/sessions now starts with
    // requireAuth (commit 55494306, "A3" fix) but this headless twin still
    // leaked the cross-host session list (agent names + working dirs =
    // internal topology) to any caller that satisfied only the forgeable
    // structural credential gate. Authenticate the caller for real before
    // listing — the structural gate is defence-in-depth, NOT authentication.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    try {
      if (query.local === 'true') {
        const result = await listLocalSessions()
        // Use sendServiceResult for consistent error-response formatting across all routes
        sendServiceResult(res, { status: 200, data: { sessions: result.sessions, fromCache: false } })
      } else {
        const result = await listSessions()
        sendServiceResult(res, { status: 200, data: { sessions: result.sessions, fromCache: result.fromCache } })
      }
    } catch (error) {
      sendServiceResult(res, { status: 500, error: 'Failed to fetch sessions' })
    }
  }},
  { method: 'POST', pattern: /^\/api\/sessions\/create$/, paramNames: [], handler: async (req, res) => {
    // SVC2-MAJ-01 fix (2026-05-06): authenticate the caller before invoking
    // createSession (registry-write + tmux-spawn primitive). Previously the
    // headless-router relied on the structural credential gate alone.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await createSession({ ...body, authContext: buildAuthContext(auth) }))
  }},
  // Static sub-path routes MUST come before the parameterized catch-all
  // to prevent /api/sessions/restore and /api/sessions/activity from being
  // swallowed by /api/sessions/([^/]+) (first-match-wins routing)
  { method: 'GET', pattern: /^\/api\/sessions\/restore$/, paramNames: [], handler: async (req, res) => {
    // TRDD-R268J32X: authenticate before disclosing persisted-session records. SVC2-MAJ-12 added
    // this to the POST and DELETE handlers below and skipped GET — that pass was reasoning about
    // side effects, and this read returns whole PersistedSession records (workingDirectory is an
    // absolute home path). The signature took `_req`, so it could not have authenticated.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const result = await listRestorableSessions()
    sendServiceResult(res, { status: 200, data: result })
  }},
  { method: 'POST', pattern: /^\/api\/sessions\/restore$/, paramNames: [], handler: async (req, res) => {
    // SVC2-MAJ-12 (2026-05-06): authenticate before re-spawning persisted tmux sessions.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-SHGIKNLN: system owner only, as in the Next route — authentication alone let any agent in.
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    try {
      const body = await readJsonBody(req)
      sendServiceResult(res, await restoreSessions(body))
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : 'Invalid JSON body' })
    }
  }},
  { method: 'DELETE', pattern: /^\/api\/sessions\/restore$/, paramNames: [], handler: async (req, res, _params, query) => {
    // SVC2-MAJ-12 (2026-05-06): authenticate before deleting persisted session metadata.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-SHGIKNLN: system owner only, as in the Next route — authentication alone let any agent in.
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    if (!query.sessionId) { sendJson(res, 400, { error: 'sessionId query param required' }); return }
    sendServiceResult(res, await deletePersistedSession(query.sessionId))
  }},
  { method: 'GET', pattern: /^\/api\/sessions\/activity$/, paramNames: [], handler: async (_req, res) => {
    try {
      const activity = await getActivity()
      // Use sendServiceResult for consistent error-response formatting across all routes
      sendServiceResult(res, { status: 200, data: { activity } })
    } catch (error) {
      sendServiceResult(res, { status: 500, error: 'Failed to fetch activity' })
    }
  }},
  { method: 'POST', pattern: /^\/api\/sessions\/activity\/update$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    // TRDD-91TLL7DW — mirror the Next route: resolve the VERIFIED caller here and
    // let the SERVICE enforce that sessionName belongs to it. Headless reimplements
    // the route, so without this the ownership check would cover one mode only.
    // authenticateFromRequestAsync is the SAME helper the global semantic gate uses,
    // so this never rejects a token the gate already accepted (an IBCT token the
    // sync authenticateAgent would not parse). A resolution ERROR is fail-closed:
    // it must never fall through to an undefined agentId, which the service reads as
    // "system owner" and skips the ownership check for.
    const hlAuth = await authenticateFromRequestAsync({ headers: { get: (n: string) => getHeader(req, n) } })
    if (hlAuth.error) { sendJson(res, hlAuth.status || 401, { error: hlAuth.error }); return }
    const result = broadcastActivityUpdate(
      body.sessionName,
      body.status,
      body.hookStatus,
      body.notificationType,
      hlAuth.agentId,
    )
    sendServiceResult(res, result)
  }},
  // Parameterized session routes AFTER all static sub-paths
  { method: 'DELETE', pattern: /^\/api\/sessions\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-MAJ-12 (2026-05-06): authenticate before killing tmux sessions.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, await deleteSession(params.id, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/sessions\/([^/]+)\/command$/, paramNames: ['id'], handler: async (_req, res, params) => {
    // BUG-2 fix: checkIdleStatus returns a plain object, not a ServiceResult — use sendJson directly
    try {
      const data = await checkIdleStatus(params.id)
      sendJson(res, 200, { success: true, ...data })
    } catch (idleError) {
      sendJson(res, 500, { success: false, error: idleError instanceof Error ? idleError.message : 'Failed to check idle status' })
    }
  }},
  { method: 'POST', pattern: /^\/api\/sessions\/([^/]+)\/command$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-CRIT-01 fix (2026-05-06): authenticate the caller before forwarding
    // arbitrary tmux send-keys text — previously this route had NO auth check
    // and trusted the structural credential gate alone.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    // BUG-1 fix: sendCommand expects (sessionName, command, options), not the raw body object
    if (!body.command || typeof body.command !== 'string') {
      sendJson(res, 400, { success: false, error: 'command must be a non-empty string' })
      return
    }
    sendServiceResult(res, await sendCommand(params.id, body.command, {
      requireIdle: body.requireIdle,
      addNewline: body.addNewline,
      authContext: buildAuthContext(auth),
    }))
  }},
  { method: 'PATCH', pattern: /^\/api\/sessions\/([^/]+)\/rename$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-MAJ-12 (2026-05-06): authenticate before renaming a tmux session.
    // TRDD-OYNUJRSB: authentication is not authorization. renameSession has NO ownership check,
    // so this route let any agent with a valid AID token rename any other agent's session —
    // orphaning that agent from its dashboard binding. SYSTEM-OWNER-ONLY, the same ruling and
    // the same reasoning as the Next.js twin (app/api/sessions/[id]/rename/route.ts), applied
    // here in the SAME commit because this router REIMPLEMENTS the route: a guard added to only
    // one mode is half-applied by construction, which is exactly how sessions/restore shipped
    // the identical gap twice (TRDD-R268J32X, d6f78e2b).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) {
      sendJson(res, 403, { error: 'Forbidden — system owner only' })
      return
    }
    const body = await readJsonBody(req)
    sendServiceResult(res, await renameSession(params.id, body.name))
  }},
  // Stop session — client-aware graceful exit via the SHARED lib/session-stop.ts
  // (execFileSync, no shell) so it CANNOT diverge from the Next.js app route
  // (TRDD-OPNDCKVA). Codex exits on a double Ctrl+C; claude/gemini/opencode/kiro
  // use C-c + literal /exit + Enter.
  { method: 'POST', pattern: /^\/api\/sessions\/([^/]+)\/stop$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    const sessionName = decodeURIComponent(params.id)
    // CC-GOV-001 (headless-parity): validate the session name FIRST — the app
    // /stop route validates it (route.ts:46) before authenticating (:51), so with
    // no sudo layer this is the faithful mirror order. runStopSequence passes the
    // name to execFileSync (no shell) so a metachar can never be interpreted, but
    // rejecting an out-of-charset name up front means a bad target is never acted
    // on and the two modes answer 400 identically.
    if (!/^[a-zA-Z0-9_@.-]+$/.test(sessionName)) { sendJson(res, 400, { error: 'Invalid session name' }); return }
    // SVC2-MAJ-12 (2026-05-06): authenticate before sending Ctrl+C / /exit to a tmux pane.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-HGE9T6VT / TRDD-BF3JN4TL (R42): AUTHENTICATION IS NOT AUTHORIZATION.
    // SVC2-MAJ-12 added the authenticate() above and stopped there — so in
    // headless mode ANY authenticated agent could /exit the MANAGER and get a 200,
    // while the SAME request in full mode was 403'd by the Next.js route's
    // authorize(). Verified exploitable. 401 answers "who are you"; only 403
    // answers "may you".
    //
    // Calling the SAME authorize() the Next.js route calls reproduces its decision
    // by construction (drift-free) — and it now carries R42: self-only. Passing
    // `agent?.id` (possibly undefined) is deliberate — see the /stop route.
    const stopTarget = getAgentBySession(sessionName)
    const stopAuthz = authorize(auth, 'send-command', stopTarget?.id)
    if (!stopAuthz.allowed) { sendJson(res, 403, { error: stopAuthz.reason || 'Forbidden' }); return }
    // TRDD-O8NCNRWO subagent gate (parity with the app /stop route, added
    // TRDD-OPNDCKVA — the prior copy had none): CC ≥2.1.198 runs subagents in the
    // background, so an idle-looking session may still have live subagents and
    // /exit would land on Claude's abandon-confirmation dialog. Refuse with 409
    // when the hook counter PROVES live subagents (a null/0 counter never blocks —
    // it can be stale-low per plugin#17). ?force=true keeps the old behavior.
    const force = query?.force === 'true'
    // sessionProgramRunning breaks the stale-HIGH loop (see the app stop route / TRDD-O8NCNRWO).
    const gate = evaluateExitGate(readSubagentCount(stopTarget?.workingDirectory || stopTarget?.sessions?.[0]?.workingDirectory), force, sessionProgramRunning(sessionName))
    if (gate.blocked) {
      sendJson(res, 409, { error: 'subagents_running', message: `Refusing to stop: ${gate.subagentCount} background subagent(s) still running. Retry with ?force=true to stop anyway.`, subagentCount: gate.subagentCount })
      return
    }
    // SCEN-013: codex exits on a double C-c; claude/gemini/opencode/kiro use /exit.
    // The lib normalizes the program, so pass it lowercased (mirrors the app route).
    const program = (stopTarget?.program || 'claude').toLowerCase()
    const outcome = await runStopSequence(sessionName, program)
    if (outcome.status === 'error') {
      // API-MIN-03: the prior copy returned the raw exec message here, leaking
      // socket paths / absolute layout. Log detail server-side, return generic.
      console.error('[headless stop] tmux command failed:', { detail: outcome.detail })
      sendJson(res, 500, { error: 'Session stop failed' })
      return
    }
    sendJson(res, 200, { success: true, sessionName, program })
  }},
  // Self-restart — SELF-ONLY-BY-CONSTRUCTION (TRDD-4P1M8I18). MUST precede the
  // generic /sessions/[id]/restart entry below, else 'me' would be caught as a
  // session name (the headless table matches in order; Next.js prefers the
  // static segment automatically). The target is derived from auth.agentId — no
  // path/body/query field can name another agent — so it is NOT sudo-strict
  // (R32: agents never sudo; self-only has no cross-target to protect). Uses the
  // SHARED lib/session-restart.ts, so it cannot diverge from the app route.
  { method: 'POST', pattern: /^\/api\/sessions\/me\/restart$/, paramNames: [], handler: async (req, res, _params, query) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // AGENT-only: the system-owner has no "me" agent session — use [id]/restart.
    if (!auth.agentId) {
      sendJson(res, 400, { error: 'no_self_agent', message: 'me/restart is for agents restarting themselves. Use /api/sessions/[id]/restart to restart a named session.' })
      return
    }
    const agent = getAgent(auth.agentId)
    if (!agent) { sendJson(res, 404, { error: 'agent_not_found' }); return }
    // The caller's OWN session, computed from its own record — never the request.
    const primary = agent.sessions?.find((s) => s.status === 'online') ?? agent.sessions?.[0]
    const sessionName = computeSessionName(agent.name, primary?.index ?? 0)
    if (!sessionExistsSync(sessionName)) {
      sendJson(res, 409, { error: 'no_live_session', message: 'This agent has no live tmux session to restart.' })
      return
    }
    // Manager-gate + subagent-gate parity with [id]/restart.
    if (!getManagerId() && isAgentInAnyTeam(agent.id)) {
      sendJson(res, 403, { error: 'Cannot restart team agent: no MANAGER exists on this host. Assign a MANAGER first.' })
      return
    }
    const force = query?.force === 'true'
    const gate = evaluateExitGate(readSubagentCount(agent.workingDirectory || agent.sessions?.[0]?.workingDirectory), force, sessionProgramRunning(sessionName))
    if (gate.blocked) {
      sendJson(res, 409, { error: 'subagents_running', message: `Refusing to restart: ${gate.subagentCount} background subagent(s) still running. Retry with ?force=true to restart anyway.`, subagentCount: gate.subagentCount })
      return
    }
    let body: { program?: string; programArgs?: string } = {}
    try { body = await readJsonBody(req) } catch { /* optional body */ }
    if (body.program !== undefined && typeof body.program !== 'string') { sendJson(res, 400, { error: 'Invalid program: must be a string' }); return }
    if (body.programArgs !== undefined && typeof body.programArgs !== 'string') { sendJson(res, 400, { error: 'Invalid programArgs: must be a string' }); return }
    const program = body.program || agent.program || 'claude'
    const programArgs = body.programArgs || agent.programArgs || ''
    if (!isValidProgramArgs(programArgs)) { sendJson(res, 400, { error: 'Invalid programArgs: contains disallowed characters' }); return }
    // TRDD-GZ1KOHNR: enforce `--agent <persona>` on relaunch (headless me/restart);
    // refuse before any stop if this Claude agent has no resolvable role persona.
    const enforced = await resolveLaunchArgs(agent.id, program, programArgs)
    if (enforced.kind === 'refuse') { sendJson(res, 409, { error: 'agent_persona_unresolved', message: `Refusing to restart "${sessionName}": ${enforced.reason}` }); return }
    const bin = resolveRestartBin(program)
    const personaName = sanitizePersonaName(agent.label || agent.name || sessionName, sessionName)
    // TRDD-6AMXSG3S parity with the Next.js route: a restart picks up new config, it does not
    // discard the turn in flight. Headless omitted this, so the same agent restarted through the
    // headless surface came back on a blank session — the two surfaces MUST build the same command.
    // TRDD-KO4TQCJ0: the agent, not its workdir — a transcript older than the agent belongs to
    // whoever held this path before it, and resuming that is inheriting a stranger's conversation.
    const continueConversation = bin === 'claude' && (await agentMayResumeConversation(agent, { program }))
    const command = buildRelaunchCommand(bin, enforced.args, personaName, { continueConversation })
    const outcome = await runRestartSequence(sessionName, command)
    if (outcome.status === 'timeout') {
      sendJson(res, 504, { error: 'Timeout: program did not exit within 15s', hint: 'The session may be sitting on a confirmation dialog (e.g. background subagents still running). Check the terminal, or retry.' })
      return
    }
    if (outcome.status === 'error') {
      console.error('[headless me/restart] tmux command failed:', { detail: outcome.detail })
      sendJson(res, 500, { error: 'Session restart failed' })
      return
    }
    sendJson(res, 200, { success: true, sessionName, command: outcome.command })
  }},
  // TRDD-T2Q4KXQH / ai-maestro#117 — the user-presence record, MISSING from this table until now.
  //
  // The agent's `UserPromptSubmit` hook POSTs this on every prompt, and `fleet-recovery-runner`
  // reads what it writes as "a human is at the keyboard, defer". With no entry here the hook 404'd
  // in headless mode, so presence was NEVER recorded and recovery read a permanently stale record —
  // the OPPOSITE failure from the one #117 fixed in full mode, and the direction that makes
  // recovery race a live user. Full mode recorded presence and vetoed forged presence; headless
  // recorded neither, so the two modes held different truths about whether a human was present.
  //
  // DELEGATES to the same module as the Next route rather than reimplementing it. That is the whole
  // reason this class of gap keeps recurring — a hand-written twin drifts — and it is the pattern
  // /portfolio/verify already uses. The injected-prompt veto therefore applies identically in both
  // modes, including its consume-once semantics, with no second copy to keep in step.
  { method: 'POST', pattern: /^\/api\/sessions\/me\/user-input$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/sessions/me/user-input/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/sessions/me/user-input', { method: 'POST', withBody: true })
  }},
  // Restart session — /exit, poll for shell prompt, relaunch. Uses the SHARED
  // lib/session-restart.ts (execFileSync, no shell) so it CANNOT diverge from the
  // Next.js app route (TRDD-4P1M8I18 Phase 2b). The prior copy here was a third,
  // less-safe implementation: raw `execSync("tmux send-keys -t \"${sessionName}\"…")`
  // with no CC-GOV-001 session-name gate, no CC-GOV-002 programArgs allowlist, no
  // API-MAJ-03 persona sanitization (agent.label flowed RAW into --name), no
  // subagent gate, and a raw error leak — a shell-injection surface the app route
  // did not have. This handler now mirrors the app route decision-for-decision.
  { method: 'POST', pattern: /^\/api\/sessions\/([^/]+)\/restart$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    const sessionName = decodeURIComponent(params.id)
    // CC-GOV-001 (headless-parity): validate the session name FIRST — the app
    // route validates it (route.ts:55) before authenticating (:60), so with no
    // sudo layer this is the faithful mirror order. runRestartSequence passes the
    // name to execFileSync (no shell) so a metachar can never be interpreted, but
    // rejecting an out-of-charset name up front means a bad target is never acted
    // on and the two modes answer 400 identically.
    if (!/^[a-zA-Z0-9_@.-]+$/.test(sessionName)) { sendJson(res, 400, { error: 'Invalid session name' }); return }

    // SVC2-MAJ-12 (2026-05-06): authenticate before relaunching the agent client.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }

    const agent = getAgentBySession(sessionName)

    // TRDD-HGE9T6VT / TRDD-BF3JN4TL (R42): same missing-authz hole as /stop above —
    // this route was authenticate-only, so headless mode 200'd a restart that full
    // mode 403'd. Same authorize() as the Next.js route, so the two modes cannot drift.
    const restartAuthz = authorize(auth, 'restart-session', agent?.id)
    if (!restartAuthz.allowed) { sendJson(res, 403, { error: restartAuthz.reason || 'Forbidden' }); return }

    // R10 manager-gate (governance audit, 2026-07-14 — headless-parity): the
    // Next.js twin refuses to restart a team agent when no MANAGER exists on the
    // host. R10's cascade hibernates every team agent until a MANAGER is assigned,
    // and reviving one via restart would bypass that freeze. Mirror the exact
    // full-mode decision: same helpers, same 403.
    if (agent && !getManagerId() && isAgentInAnyTeam(agent.id)) {
      sendJson(res, 403, { error: 'Cannot restart team agent: no MANAGER exists on this host. Assign a MANAGER first.' })
      return
    }

    let body: { program?: string; programArgs?: string } = {}
    try { body = await readJsonBody(req) } catch { /* optional body */ }
    // CC-GOV-002 type-confusion guard (parity with the app route).
    if (body.program !== undefined && typeof body.program !== 'string') { sendJson(res, 400, { error: 'Invalid program: must be a string' }); return }
    if (body.programArgs !== undefined && typeof body.programArgs !== 'string') { sendJson(res, 400, { error: 'Invalid programArgs: must be a string' }); return }

    // TRDD-O8NCNRWO subagent gate (parity with the app route): a PROVEN positive
    // counter refuses with 409; a null/0 counter never blocks (stale-low per
    // plugin#17); ?force=true overrides.
    const force = query?.force === 'true'
    const gate = evaluateExitGate(readSubagentCount(agent?.workingDirectory || agent?.sessions?.[0]?.workingDirectory), force, sessionProgramRunning(sessionName))
    if (gate.blocked) {
      sendJson(res, 409, { error: 'subagents_running', message: `Refusing to restart: ${gate.subagentCount} background subagent(s) still running. Retry with ?force=true to restart anyway.`, subagentCount: gate.subagentCount })
      return
    }

    const program = body.program || agent?.program || 'claude'
    const programArgs = body.programArgs || agent?.programArgs || ''
    // CC-GOV-002 allowlist — the single shared definition, so the two surfaces
    // cannot validate differently.
    if (!isValidProgramArgs(programArgs)) { sendJson(res, 400, { error: 'Invalid programArgs: contains disallowed characters' }); return }

    // Build via the shared, security-validated construction (bin + API-MAJ-03
    // persona-name allowlist + --name injection) and run the mechanical
    // stop→poll→relaunch sequence — identical to the app route, so the two cannot
    // construct different commands.
    // TRDD-GZ1KOHNR: enforce `--agent <persona>` on relaunch (headless [id]/restart);
    // refuse before any stop if this Claude agent has no resolvable role persona.
    const enforced = await resolveLaunchArgs(agent?.id, program, programArgs)
    if (enforced.kind === 'refuse') { sendJson(res, 409, { error: 'agent_persona_unresolved', message: `Refusing to restart "${sessionName}": ${enforced.reason}` }); return }
    const bin = resolveRestartBin(program)
    const personaName = sanitizePersonaName(agent?.label || agent?.name || sessionName, sessionName)
    // TRDD-6AMXSG3S parity with the Next.js route (see the comment above): without it the headless
    // surface cold-starts the agent and silently throws away whatever it was doing.
    // TRDD-KO4TQCJ0: gated on the agent's own creation time — see the [id]/restart twin above.
    const continueConversation = bin === 'claude' && (await agentMayResumeConversation(agent, { program }))
    const command = buildRelaunchCommand(bin, enforced.args, personaName, { continueConversation })
    const outcome = await runRestartSequence(sessionName, command)
    if (outcome.status === 'timeout') {
      sendJson(res, 504, { error: 'Timeout: program did not exit within 15s', hint: 'The session may be sitting on a confirmation dialog (e.g. background subagents still running). Check the terminal, or retry.' })
      return
    }
    if (outcome.status === 'error') {
      // API-MIN-03: log detail server-side; return a generic message (exec errors
      // leak socket paths / absolute layout).
      console.error('[Headless restart] tmux command failed:', { detail: outcome.detail })
      sendJson(res, 500, { error: 'Session restart failed' })
      return
    }
    sendJson(res, 200, { success: true, sessionName, command: outcome.command })
  }},

  // =========================================================================
  // Agents — core CRUD (static paths before parameterized)
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/agents\/unified$/, paramNames: [], handler: async (_req, res, _params, query) => {
    // Guard timeout against NaN (parseInt returns NaN for non-numeric strings).
    const timeoutVal = query.timeout ? parseInt(query.timeout) : undefined
    sendServiceResult(res, await getUnifiedAgents({
      query: query.q || null,
      includeOffline: query.includeOffline !== 'false',
      timeout: timeoutVal !== undefined && !isNaN(timeoutVal) ? timeoutVal : undefined,
    }))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/startup$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getStartupInfo())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/startup$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/startup/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await initializeStartup())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/health$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await proxyHealthCheck(body.url))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/register$/, paramNames: [], handler: async (req, res) => {
    // SVC2-CRIT-04 fix (2026-05-06): authenticate the caller before letting them
    // overwrite ~/.aimaestro/agents/<id>.json. Internal `/api/agents/register` is
    // NOT the v1 mesh-bootstrap route — that one mints credentials on its own.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await registerAgent({ ...body, authContext: buildAuthContext(auth) }))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/by-name\/([^/]+)$/, paramNames: ['name'], handler: async (_req, res, params) => {
    sendServiceResult(res, lookupAgentByName(params.name))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/email-index$/, paramNames: [], handler: async (req, res, _params, query) => {
    // TRDD-91TLL7DW — mirror the Next route (which had NO auth at all): the email
    // index discloses agent identity, so it authenticates like every sibling read.
    // authenticateFromRequestAsync is the helper the global semantic gate uses, so
    // this never rejects a token that gate already accepted.
    const hlAuth = await authenticateFromRequestAsync({ headers: { get: (n: string) => getHeader(req, n) } })
    if (hlAuth.error) { sendJson(res, hlAuth.status || 401, { error: hlAuth.error }); return }
    sendServiceResult(res, await queryEmailIndex({
      addressQuery: query.address || undefined,
      agentIdQuery: query.agentId || undefined,
      federated: query.federated === 'true',
      isFederatedSubQuery: query.isFederatedSubQuery === 'true',
    }))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/docker\/create$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/docker/create/route.ts (authorize 'create-agent' = MANAGER/COS).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const dockerAuthz = authorize(auth, 'create-agent')
    if (!dockerAuthz.allowed) { sendJson(res, 403, { error: dockerAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await createDockerAgent(body))
  }},
  // Agent import (multipart form-data)
  { method: 'POST', pattern: /^\/api\/agents\/import$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/import/route.ts (enforceAuth + requireSudoToken, route in
    // SYSTEM_OWNER_ONLY_STRICT: no agent at all; message as lib/sudo-guard.ts decideAidTitle). Before the
    // multipart body is read. importAgent re-creates a fully credentialed agent (keys, identity).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'This operation is restricted to the system owner.' }); return }
    try {
      const contentType = getHeader(req, 'content-type') || ''
      const rawBody = await readRawBody(req)
      const { file, options } = parseMultipart(rawBody, contentType)

      if (!file) {
        sendServiceResult(res, { status: 400, error: 'No file provided' })
        return
      }

      const result = await importAgent(file, options)
      sendServiceResult(res, result)
    } catch (error) {
      sendServiceResult(res, { status: 500, error: error instanceof Error ? error.message : 'Unknown error' })
    }
  }},
  // Agent directory
  { method: 'GET', pattern: /^\/api\/agents\/directory$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getDirectory())
  }},
  { method: 'GET', pattern: /^\/api\/agents\/directory\/lookup\/([^/]+)$/, paramNames: ['name'], handler: async (_req, res, params) => {
    sendServiceResult(res, lookupAgentByDirectoryName(params.name))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/directory\/sync$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/directory/sync/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await syncDirectory())
  }},
  // Normalize hosts
  { method: 'GET', pattern: /^\/api\/agents\/normalize-hosts$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, diagnoseHosts())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/normalize-hosts$/, paramNames: [], handler: async (req, res) => {
    // SVC2-MAJ-12 (2026-05-06): authenticate before mutating host-id assignments.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-BZW1QAZ5: mirror app/api/agents/normalize-hosts/route.ts POST (enforceSystemOwner).
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await normalizeHosts())
  }},
  // Agent list / create (must be AFTER static agent sub-paths)
  { method: 'GET', pattern: /^\/api\/agents$/, paramNames: [], handler: async (_req, res, _params, query) => {
    if (query.q) {
      sendServiceResult(res, searchAgentsByQuery(query.q))
    } else {
      sendServiceResult(res, await listAgents())
    }
  }},
  { method: 'POST', pattern: /^\/api\/agents$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // TRDD-BZW1QAZ5: mirror app/api/agents/route.ts POST (authorize 'create-agent' = MANAGER/COS; the human
    // owner passes). CreateAgent has no create-agent gate of its own. Headless has no sudo, so only authorize.
    const createAuthz = authorize(auth, 'create-agent')
    if (!createAuthz.allowed) { sendJson(res, 403, { error: createAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    // Use all-in-one CreateAgent pipeline
    const { CreateAgent } = await import('@/services/element-management-service')
    const createResult = await CreateAgent({
      name: body.name as string,
      label: body.label as string | undefined,
      client: body.client as string | undefined,
      program: body.program as string | undefined,
      workingDirectory: body.workingDirectory as string | undefined,
      governanceTitle: body.governanceTitle as string | undefined,
      teamId: body.teamId as string | undefined,
      avatar: body.avatar as string | undefined,
      programArgs: body.programArgs as string | undefined,
      pluginName: body.pluginName as string | undefined,
      createSession: body.createSession as boolean | undefined,
      owner: body.owner as string | undefined,
      tags: body.tags as string[] | undefined,
      model: body.model as string | undefined,
      taskDescription: body.taskDescription as string | undefined,
      // R19.2: MAINTAINER requires githubRepo in "owner/repo" format (Gate 9a)
      githubRepo: body.githubRepo as string | undefined,
      // SEC-PHASE-1: authContext is mandatory for Change* pipelines invoked by CreateAgent
      authContext: buildAuthContext(auth),
    })
    if (!createResult.success) {
      sendJson(res, 400, { error: createResult.error })
      return
    }
    const { getAgent } = await import('@/lib/agent-registry')
    const created = createResult.agentId ? getAgent(createResult.agentId) : null
    sendJson(res, 201, { agent: created })
  }},

  // =========================================================================
  // Agents — parameterized [id] sub-routes (static sub-paths first)
  // =========================================================================

  // Creation helper session AND chat (owner wizard). TRDD-BZW1QAZ5: these MUST stay above the generic /api/agents/:id/session and
  // /api/agents/:id/chat entries — first-wins matching lets `([^/]+)` swallow the segment creation-helper, so below them they were never reached.
  { method: 'GET', pattern: /^\/api\/agents\/creation-helper\/session$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: the creation helper is the owner's wizard; mirror the owner-only gate of raw-materials / chat.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await getCreationHelperStatus())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/creation-helper\/session$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: the creation helper is the owner's wizard; mirror the owner-only gate of raw-materials / chat.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await createCreationHelper())
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/creation-helper\/session$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: the creation helper is the owner's wizard; mirror the owner-only gate of raw-materials / chat.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await deleteCreationHelper())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/creation-helper\/chat$/, paramNames: [], handler: async (req, res) => {
    // SVC2-MAJ-09 fix (2026-05-06): authenticate before driving the
    // creation-helper Claude session (which runs with --permission-mode acceptEdits).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await sendCreationHelperMessage(body?.message || '', buildAuthContext(auth)))
  }},

  // Session
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/session$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, await getAgentSessionStatus(params.id))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/session$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-CRIT-02 fix (2026-05-06): authenticate before linking arbitrary
    // tmux session names to agent records — registry pollution / impersonation.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await linkAgentSession(params.id, body, buildAuthContext(auth)))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/session$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-CRIT-02 fix (2026-05-06): authenticate before forwarding arbitrary
    // tmux send-keys text — same vector as SVC2-CRIT-01 via the agents API.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    // TRDD-BZW1QAZ5 (W2): mirror app/api/agents/[id]/session/route.ts PATCH — build the params EXPLICITLY. The raw
    // body let a caller choose `authAction` ('unblock-prompt' / 'view-agent' ...) and so pick the authorize() row the
    // service evaluates (R42: cross-agent send-command is revoked). Only 'unblock-prompt' from the prompt/answer
    // route may set it; headless has no such route, so no body field is ever forwarded beyond these three.
    sendServiceResult(res, await sendAgentSessionCommand(params.id, {
      command: body.command,
      requireIdle: body.requireIdle,
      addNewline: body.addNewline,
    }, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/session$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    // API2-CRIT-02 / TRDD-0SRD09AX: `?deleteAgent=true` is a HARD agent delete. Full mode answers it with requireSudoToken +
    // the DeleteAgent all-in-one pipeline (hard-delete reserved to the owner, TRDD-A50RC5G8). Headless used to fall through
    // to unlinkOrDeleteAgentSession -> plain deleteAgent(agentId, true), which let a MANAGER, an own-team COS and the owner
    // WITHOUT a sudo token hard-delete where full mode refuses, and skipped team/token/AMP cleanup and rollback. Forward to
    // the SAME handler full mode runs (credentials + X-Sudo-Token carried by delegateNextRoute), predicate identical to the
    // twin's exact `=== 'true'`. Session-only requests keep the in-table path below, so this key stays OUT of
    // FULLY_DELEGATED_STRICT_KEYS (the central gate must keep judging delete-session for them).
    if (query.deleteAgent === 'true') {
      const mod = await import('@/app/api/agents/[id]/session/route')
      await delegateNextRoute(req, res, mod.DELETE as NextRouteHandler,
        `/api/agents/${params.id}/session`, { method: 'DELETE', params: { id: params.id }, withBody: false })
      return
    }
    // SVC2-CRIT-02 fix (2026-05-06): authenticate before killing/unlinking
    // sessions or deleting agents.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, await unlinkOrDeleteAgentSession(params.id, {
      kill: query.kill === 'true',
      deleteAgent: query.deleteAgent === 'true',
    }, buildAuthContext(auth)))
  }},

  // Wake / Hibernate — auth delegated to Gate 0 inside the service functions
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/wake$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await wakeAgent(params.id, { ...body, authContext: buildAuthContext(auth) }))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/hibernate$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await hibernateAgent(params.id, { ...body, authContext: buildAuthContext(auth) }))
  }},

  // Local Config (Agent Profile Panel)
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/local-config$/, paramNames: ['id'], handler: async (req, res, params) => {
    // H2 (audit C/H mirror): the Next.js GET (commit 55494306, "N2" fix) now
    // authenticates and lets an AGENT read ONLY its own config (settings.local.json
    // tool/MCP grants); the system owner (web UI AgentProfilePanel) may read any.
    // This headless twin dumped any agent's full local element config by UUID
    // with zero auth. Mirror the same gate: authenticate, then own-id 403.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (auth.agentId && auth.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only read your own local config' }); return
    }
    sendServiceResult(res, scanAgentLocalConfig(params.id))
  }},

  // Remove local element — delegates to the same logic as the Next.js route
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/remove-element$/, paramNames: ['id'], handler: async (req, res, params) => {
    // Forward to the Next.js API handler by importing it dynamically.
    // The delegated POST calls requireAuth, which reads the caller's cookie /
    // Authorization header off the forwarded Request. This handler used to send
    // only Content-Type, so the hardened handler saw a credential-less request and
    // 401'd every authenticated caller — the I4 trap, in the one delegation that
    // predates forwardAuthHeaders. Forward the credentials so it authenticates the
    // REAL caller.
    const { POST } = await import('@/app/api/agents/[id]/remove-element/route')
    const nextReq = new Request(`http://localhost/api/agents/${params.id}/remove-element`, {
      method: 'POST',
      headers: forwardAuthHeaders(req, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(await readJsonBody(req)),
    })
    const nextRes = await POST(nextReq as never, { params: Promise.resolve({ id: params.id }) })
    const data = await nextRes.json()
    res.statusCode = nextRes.status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(data))
  }},

  // Cross-client skill installation (uses converter library)
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/install-skills$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-R268J32X — TRDD-D3RP7KQZ's fix was HALF-APPLIED and this is the other half. The Next
    // route (`app/api/agents/[id]/install-skills/route.ts:39-46`) authenticates and then calls
    // `authorize(auth, 'manage-skills', id)`, with its comment stating why: "installing skills is
    // CONFIGURATION, so no agent may do it to itself, and only a MANAGER (or the target's own COS)
    // may do it to another … precisely the self-reconfiguration the invariant forbids."
    //
    // This handler took `_req` — no authentication and no authorization at all — while doing the
    // same work: `convertElements(..., scope: 'user')` reaches `lib/converter/convert.ts:209-212`,
    // which returns `process.env.HOME` as the write root. In headless mode the Next route never
    // runs, so D3RP7KQZ's gate did not exist on this path. The structural credential gate is not a
    // substitute: a SHAPE-VALID forged token passes it and lands here, which is the exact hole
    // `tests/unit/headless-router-auth-mirror.test.ts` was written to close for its siblings.
    //
    // Mirroring the Next route's own decision rather than inventing a weaker one — the same
    // drift-free pattern the `authorize` import at the top of this file already documents for the
    // role-plugins handlers.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const authz = authorize(auth, 'manage-skills', params.id)
    if (!authz.allowed) { sendJson(res, 403, { error: authz.reason || 'Forbidden' }); return }

    const { getAgent } = await import('@/lib/agent-registry')
    const { detectClientType } = await import('@/lib/client-capabilities')
    const { convertElements } = await import('@/services/cross-client-conversion-service')
    const { scanPluginCache } = await import('@/lib/converter/utils/plugin')
    const agent = getAgent(params.id)
    if (!agent) { sendJson(res, 404, { error: 'Agent not found' }); return }
    const clientType = detectClientType(agent.program || 'claude')
    if (clientType === 'claude') { sendJson(res, 400, { error: 'Claude agents use the plugin system' }); return }
    const providerMap: Record<string, string> = { codex: 'codex', gemini: 'gemini', opencode: 'opencode', kiro: 'kiro' }
    const targetProvider = providerMap[clientType]
    if (!targetProvider) { sendJson(res, 400, { error: `Unsupported client: ${clientType}` }); return }
    const plugins = await scanPluginCache()
    const results = { installed: [] as string[], skipped: [] as string[], errors: [] as Array<{ skill: string; error: string }> }
    for (const plugin of plugins) {
      const r = await convertElements({
        source: plugin.pluginDir,
        targetClient: targetProvider as import('@/lib/converter/types').ProviderId,
        elements: ['skills'],
        scope: 'user',
        force: false,  // Never overwrite existing skills
      })
      if (r.ok) {
        for (const f of r.files) { if (f.type === 'skills' && f.path.endsWith('SKILL.md')) results.installed.push(f.path) }
      } else {
        results.errors.push({ skill: plugin.meta.name, error: r.error || 'Unknown' })
      }
    }
    sendJson(res, 200, results)
  }},

  // Chat
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/chat$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    // TRDD-91TLL7DW: authenticate and pass the verified caller to the service, which enforces
    // self-or-owner (the Next twin does the same).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Guard limit against NaN (parseInt returns NaN for non-numeric strings).
    const limitVal = query.limit ? parseInt(query.limit) : undefined
    sendServiceResult(res, await getChatMessages(params.id, {
      since: query.since || undefined,
      limit: limitVal !== undefined && !isNaN(limitVal) ? limitVal : undefined,
    }, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/chat$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BF3JN4TL (R42) — this handler had NO auth call AT ALL, not even
    // authenticateAgent. It ends in `runtime.sendKeys(session, message, {literal,
    // enter})` (services/agents-chat-service.ts): it types arbitrary text into a
    // live agent's pane and presses Enter. The Next.js twin carries BOTH checks
    // (app/api/agents/[id]/chat/route.ts) — so in headless mode the single most
    // direct command-injection surface in the product was reachable by ANY caller
    // that could open the port, on ANY agent, with no credential whatsoever.
    // It is the route nobody guarded because it is called "chat".
    //
    // `sendChatMessage` does NOT authorize internally (unlike sendCommand and
    // sendAgentSessionCommand, which both run their own Gate 0 — which is why
    // those two headless routes inherit R42 for free and this one did not). The
    // check therefore has to live here, mirroring the Next.js route exactly.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const chatAuthz = authorize(auth, 'send-command', params.id)
    if (!chatAuthz.allowed) { sendJson(res, 403, { error: chatAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    // ai-maestro#117 parity with the Next.js twin: mark ONLY when an agent drove this, never for
    // the human/system-owner path. See the rationale in services/agents-chat-service.ts.
    sendServiceResult(res, await sendChatMessage(params.id, body.message, {
      markAsInjected: Boolean(auth.agentId),
    }))
  }},

  // Metrics (memory/search/tracking/index-delta routes removed — TRDD-70a521d9 Phase 2)
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/metrics$/, paramNames: ['id'], handler: async (req, res, params) => {
    // Parity with the Next.js GET, which calls requireAuth. Neither layer gates
    // metrics by ownership — the full-record GET already returns them — but both
    // must actually verify the credential rather than trust its shape.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, getMetrics(params.id))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/metrics$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-YEE33F3A: this handler had no auth call at all, so headless mode was
    // strictly weaker than Next.js — where enforceAuth at least authenticated.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (auth.agentId && auth.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only update your own metrics' }); return
    }
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateMetrics(params.id, body, buildAuthContext(auth)))
  }},

  // Graph/Database/Docs routes removed — TRDD-70a521d9 Phase 4 (RAG feature retired)

  // Skills
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/skills\/settings$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, await getSkillSettings(params.id))
  }},
  // TRDD-BZW1QAZ5: the four skills MUTATIONS below used to pass `auth.error ? null : auth.agentId` to the service, and the
  // service reads a null requester as "no auth header = no governance enforcement". So an authentication failure that got
  // past the router's credential gate (e.g. a valid `eyJ` IBCT, which the sync authenticateAgent does not know) ran the
  // mutation UNGOVERNED, and an authenticated agent was never checked for 'manage-skills' on the target at all.
  // Mirror app/api/agents/[id]/skills/{route,settings/route}.ts: body, then 401 on auth.error, then authorize(...,
  // 'manage-skills', id) -> 403, then the service with `auth.agentId || null` (the system owner has no agentId).
  { method: 'PUT', pattern: /^\/api\/agents\/([^/]+)\/skills\/settings$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const authz = authorize(auth, 'manage-skills', params.id)
    if (!authz.allowed) { sendJson(res, 403, { error: authz.reason || 'Forbidden' }); return }
    // twin: body.settings is the payload, validated after authorization
    if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) {
      sendJson(res, 400, { error: 'body.settings must be a non-null object' }); return
    }
    sendServiceResult(res, await saveSkillSettings(params.id, body.settings, auth.agentId || null))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/skills$/, paramNames: ['id'], handler: async (req, res, params) => {
    // H2 sibling (audit C/H mirror): the Next.js skills GET requires auth +
    // own-id (an agent reads only its own skills config; system owner reads any).
    // This headless twin had no auth. Mirror the gate.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (auth.agentId && auth.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only read your own skills config' }); return
    }
    sendServiceResult(res, getSkillsConfig(params.id))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/skills$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const authz = authorize(auth, 'manage-skills', params.id)
    if (!authz.allowed) { sendJson(res, 403, { error: authz.reason || 'Forbidden' }); return }
    sendServiceResult(res, await updateSkills(params.id, body, auth.agentId || null))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/skills$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const authz = authorize(auth, 'manage-skills', params.id)
    if (!authz.allowed) { sendJson(res, 403, { error: authz.reason || 'Forbidden' }); return }
    sendServiceResult(res, await addSkill(params.id, body, auth.agentId || null))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/skills$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    // twin: the missing-skill 400 precedes authentication (it reveals nothing about the target)
    if (!query.skill) { sendJson(res, 400, { error: 'Missing required query parameter: skill' }); return }
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const authz = authorize(auth, 'manage-skills', params.id)
    if (!authz.allowed) { sendJson(res, 403, { error: authz.reason || 'Forbidden' }); return }
    sendServiceResult(res, await removeSkill(params.id, query.skill, query.type || 'auto', auth.agentId || null))
  }},

  // Config deployment (governance-gated)
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/config\/deploy$/, paramNames: ['id'], handler: async (req, res, params) => {
    // Accept host-signature auth (cross-host) or governance password auth (local admin)
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // TRDD-BZW1QAZ5: authentication is not authorization — mirror app/api/agents/[id]/config/deploy/route.ts
    // (authorize 'modify-agent'). The service only logs deployedBy, so without this any agent could write
    // hooks / MCP servers / launch args into ANY other agent. Before the body is read: no side effect first.
    const deployAuthz = authorize(auth, 'modify-agent', params.id)
    if (!deployAuthz.allowed) { sendJson(res, 403, { error: deployAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    // Strict undefined check -- falsy body.configuration (e.g. empty string) should not fall through to body
    sendServiceResult(res, await deployConfigToAgent(params.id, body.configuration !== undefined ? body.configuration : body, auth.agentId))
  }},

  // Subconscious
  //
  // TRDD-YEE33F3A. The comment that stood here claimed "the Next.js per-agent
  // subconscious GET calls enforceAuth". It did not — that GET made no auth call
  // whatsoever. A mirror comment asserting a property the mirrored code lacks is
  // worse than no comment: it retires the question.
  //
  // The POST twin is deleted with its Next.js counterpart. It also passed the
  // whole parsed BODY where the service expected an `action` STRING, which type-
  // checked only because `readJsonBody` returns `any` — so every call produced
  // `Unknown action: [object Object]`. A dead endpoint whose one argument was
  // wrong, and nobody noticed, because nothing ever called it.
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/subconscious$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Own-id check + threaded context. `getSubconsciousStatus` used to reach
    // `agentRegistry.getAgent()`, which constructs an Agent for any id (and, back
    // then, evicted a live one to make room); it now reads with
    // `getExistingAgent()`. The ownership guard is the durable half.
    if (auth.agentId && auth.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only read your own subconscious status' })
      return
    }
    sendServiceResult(res, await getAgentSubconsciousStatus(params.id, buildAuthContext(auth)))
  }},

  // Repos
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/repos$/, paramNames: ['id'], handler: async (req, res, params) => {
    // H2 sibling (audit C/H mirror): the Next.js repos GET requires auth +
    // own-id (an agent enumerates only its own repos; system owner enumerates any).
    // This headless twin had no auth. Mirror the gate.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (auth.agentId && auth.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only enumerate your own repos' }); return
    }
    sendServiceResult(res, listRepos(params.id))
  }},
  // TRDD-91TLL7DW: these two WRITE an agent's repo list and exist ONLY here (the Next route has
  // GET alone). They took the target agent from the path and called the service with no caller
  // check, so any valid credential could rewrite ANY agent's repositories. The sibling GET above
  // is documented self-only (owner may name any), so the writes carry the same rule. The test is
  // `isSystemOwner || agentId === id` and NOT `auth.agentId && auth.agentId !== id` like the GET:
  // a signed-in non-owner user has no agentId, and that spelling would read it as the owner.
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/repos$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ctx = buildAuthContext(auth)
    if (!ctx.isSystemOwner && ctx.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only change your own repos' }); return
    }
    const body = await readJsonBody(req)
    sendServiceResult(res, updateRepos(params.id, body))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/repos$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ctx = buildAuthContext(auth)
    if (!ctx.isSystemOwner && ctx.agentId !== params.id) {
      sendJson(res, 403, { error: 'Forbidden — you may only change your own repos' }); return
    }
    sendServiceResult(res, removeRepo(params.id, query.url || ''))
  }},

  // Playback routes removed — TRDD-70a521d9

  // Export / Transfer
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/export$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-YEE33F3A drift-fix — mirror app/api/agents/[id]/export/route.ts GET.
    // This handler called exportAgentZip() directly with NO auth call of any kind.
    // The router's structural credential gate (SRV-MAJOR-03) only proves a
    // credential is PRESENT, exactly as middleware.ts does for the Next.js
    // surface, so any valid agent token reached the victim's keys/private.pem.
    // Calling the SAME authorize() here reproduces the Next.js decision
    // drift-free; a system-owner session (no agentId) is granted by authorize().
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'export-agent', params.id)
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to export this agent' })
      return
    }
    try {
      const result = await exportAgentZip(params.id)
      if (result.error || !result.data) {
        // Use sendServiceResult so error responses flow through the same helper as all other routes
        if (!res.headersSent) {
          sendServiceResult(res, result)
        }
        return
      }
      const { buffer, filename, agentId, agentName } = result.data
      // Sanitize filename to prevent header injection via quotes/newlines/backslashes
      const safeFilename = filename.replace(/["\r\n\\]/g, '_')
      sendBinary(res, 200, new Uint8Array(buffer), {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Content-Length': buffer.length.toString(),
        'X-Agent-Id': agentId,
        'X-Agent-Name': agentName,
        'X-Export-Version': '1.0.0',
      })
    } catch (error) {
      // Guard against "headers already sent" when exportAgentZip throws after partial response write
      if (!res.headersSent) {
        sendJson(res, 500, { error: error instanceof Error ? error.message : 'Failed to export agent' })
      }
    }
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/export$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-YEE33F3A drift-fix — mirror the Next.js POST, which gates on the same
    // `export-agent` action. Authorize BEFORE reading the body, so an unauthorized
    // caller cannot make us parse its payload.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'export-agent', params.id)
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to export this agent' })
      return
    }
    const body = await readJsonBody(req)
    sendServiceResult(res, createTranscriptExportJob(params.id, body))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/transfer$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: transferAgent has no authorization of its own and takes the destination host URL from the body, while
    // full mode runs enforceAuth + requireSudoToken + a UUID check + a JSON guard before it. The whole route is therefore
    // served by that handler (credentials and X-Sudo-Token are carried by delegateNextRoute) and nothing is authenticated or
    // parsed here first, so the decision cannot differ from full mode. Fail closed: headless mints no sudo token.
    const mod = await import('@/app/api/agents/[id]/transfer/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/agents/${params.id}/transfer`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},

  // TRDD-LT5N2JA4 — mirror of app/api/agents/[id]/probe/route.ts GET. Same authorization
  // action as block-state ('unblock-prompt'): this route can surface the same pane excerpt.
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/probe$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'unblock-prompt', params.id)
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to probe this agent' })
      return
    }
    sendServiceResult(res, await getAgentProbe(params.id))
  }},

  // AMP addresses
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/amp\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (_req, res, params) => {
    sendServiceResult(res, getAMPAddress(params.id, decodeURIComponent(params.address)))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/amp\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/amp/addresses/[address]/route.ts PATCH (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ampPatchAuthz = authorize(auth, 'modify-agent', params.id)
    if (!ampPatchAuthz.allowed) { sendJson(res, 403, { error: ampPatchAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateAMPAddressOnAgent(params.id, decodeURIComponent(params.address), body))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/amp\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/amp/addresses/[address]/route.ts DELETE (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ampDelAuthz = authorize(auth, 'modify-agent', params.id)
    if (!ampDelAuthz.allowed) { sendJson(res, 403, { error: ampDelAuthz.reason || 'Forbidden' }); return }
    sendServiceResult(res, await removeAMPAddressFromAgent(params.id, decodeURIComponent(params.address)))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/amp\/addresses$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, listAMPAddresses(params.id))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/amp\/addresses$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/amp/addresses/route.ts POST (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ampAddAuthz = authorize(auth, 'modify-agent', params.id)
    if (!ampAddAuthz.allowed) { sendJson(res, 403, { error: ampAddAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await addAMPAddressToAgent(params.id, body))
  }},

  // Email addresses
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/email\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (_req, res, params) => {
    sendServiceResult(res, getEmailAddressDetail(params.id, decodeURIComponent(params.address)))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/email\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/email/addresses/[address]/route.ts PATCH (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const emailPatchAuthz = authorize(auth, 'modify-agent', params.id)
    if (!emailPatchAuthz.allowed) { sendJson(res, 403, { error: emailPatchAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateEmailAddressOnAgent(params.id, decodeURIComponent(params.address), body))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/email\/addresses\/([^/]+)$/, paramNames: ['id', 'address'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/email/addresses/[address]/route.ts DELETE (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const emailDelAuthz = authorize(auth, 'modify-agent', params.id)
    if (!emailDelAuthz.allowed) { sendJson(res, 403, { error: emailDelAuthz.reason || 'Forbidden' }); return }
    sendServiceResult(res, await removeEmailAddressFromAgent(params.id, decodeURIComponent(params.address)))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/email\/addresses$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, listEmailAddresses(params.id))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/email\/addresses$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/email/addresses/route.ts POST (authorize 'modify-agent').
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const emailAddAuthz = authorize(auth, 'modify-agent', params.id)
    if (!emailAddAuthz.allowed) { sendJson(res, 403, { error: emailAddAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await addEmailAddressToAgent(params.id, body))
  }},

  // Agent messages
  //
  // TRDD-YEE33F3A: all four handlers authenticated NOTHING and passed no
  // authContext, so `denyForeignMailbox` in the service was a no-op and any
  // credential-shaped caller could read, mutate, delete or FORWARD any agent's
  // mailbox by UUID. The forward verb was a sender-forgery primitive (the path
  // `id` becomes the message's `from`). TRDD-f4a8fa1c applied exactly this
  // authenticate + thread-authContext treatment to the global `/api/messages`
  // family below and skipped this agent-scoped family. Same fix, same shape.
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/messages\/([^/]+)$/, paramNames: ['id', 'messageId'], handler: async (req, res, params, query) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Validate box against the two allowed values; default to 'inbox' for any unrecognised value
    const box: 'inbox' | 'sent' = query.box === 'sent' ? 'sent' : 'inbox'
    sendServiceResult(res, await getAgentMessage(params.id, params.messageId, box, buildAuthContext(auth)))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/messages\/([^/]+)$/, paramNames: ['id', 'messageId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateAgentMessage(params.id, params.messageId, body, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/messages\/([^/]+)$/, paramNames: ['id', 'messageId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await forwardAgentMessage(params.id, params.messageId, body, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/messages\/([^/]+)$/, paramNames: ['id', 'messageId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, await deleteAgentMessage(params.id, params.messageId, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/messages$/, paramNames: ['id'], handler: async (req, res, params, query) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/messages/route.ts GET — authenticate, then pass the caller's
    // context so listMessages' denyForeignMailbox enforces own-mailbox-only (no context = unchecked read).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Explicitly extract query params to match listMessages expected types
    sendServiceResult(res, await listAgentMessages(params.id, {
      box: query.box || undefined,
      status: query.status || undefined,
      priority: query.priority || undefined,
      from: query.from || undefined,
      to: query.to || undefined,
    }, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/messages$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SVC2-MAJ-06 fix (2026-05-06): authenticate, then forward AuthContext so
    // the service can verify caller identity matches the path agentId.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await sendAgentMessage(params.id, body, buildAuthContext(auth)))
  }},

  // Metadata (uses agents-core-service getAgentById/updateAgentById)
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/metadata$/, paramNames: ['id'], handler: async (_req, res, params) => {
    const result = getAgentById(params.id)
    // Use sendServiceResult for consistent error-response formatting across all routes
    if (result.error) {
      sendServiceResult(res, result)
    } else {
      sendServiceResult(res, { status: 200, data: { metadata: result.data?.agent?.metadata || {} } })
    }
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)\/metadata$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/[id]/metadata/route.ts PATCH. This used to call updateAgentById(id, { metadata })
    // with no requester and no authentication, i.e. an ungoverned write. The twin authenticates (401 on error) and runs
    // ChangeMetadata, whose gate 0 enforces 'modify-agent' (self / MANAGER / owning COS / system owner; a signed-in
    // non-owner user is refused). The error -> status mapping below is the twin's, verbatim.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // readJsonBody returns null for empty bodies; fall back to {} to avoid passing null as metadata,
    // which would violate the service contract (consistent with DELETE which clears to {}).
    const metadata = (await readJsonBody(req)) ?? {}
    const { ChangeMetadata } = await import('@/services/element-management-service')
    const result = await ChangeMetadata(params.id, metadata, buildAuthContext(auth), { mode: 'merge' })
    if (!result.success) {
      // TRDD-BZW1QAZ5: a refusal (result.denied) is decided FIRST so the status never depends on the reason's wording and never reveals whether the target exists (403 = exists, 404 = absent); the real refusals "No agent can modify itself…" / "member cannot modify-agent other agents" match no regex
      const status = result.denied ? 403
        : /not found/i.test(result.error || '') ? 404
        : 400
      sendJson(res, status, { error: result.error || 'Failed to update metadata' })
      return
    }
    sendServiceResult(res, { status: 200, data: { metadata: getAgentById(params.id).data?.agent?.metadata || {} } })
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/metadata$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: this used to wipe the metadata with no authentication and no authorization. Now it authenticates (401)
    // and applies the twin's modify-agent decision (app/api/agents/[id]/metadata/route.ts DELETE -> ChangeMetadata gate 0:
    // system owner, else authorize(..., 'modify-agent') with the same context fields; error -> status mapping is the twin's).
    // The clear itself now goes through ChangeMetadata(mode 'clear') exactly like the twin. It used to be updateAgentById(id, {metadata: {}}),
    // a replace-all that also wiped the system-owned keys (sessionSecretHash, amp) which ChangeMetadata's clear mode keeps, so the
    // two server modes must share that one function or they disagree on what "clear" leaves behind.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const ctx = buildAuthContext(auth)
    if (!ctx.isSystemOwner) {
      const authz = authorize({ agentId: ctx.agentId, governanceTitle: ctx.governanceTitle, teamId: ctx.teamId, userId: ctx.userId, userTitle: ctx.userTitle }, 'modify-agent', params.id)
      if (!authz.allowed) {
        const reason = authz.reason || 'Not authorized'
        // TRDD-BZW1QAZ5: authorize() answers only allowed/denied, so this is always a refusal: 403 whatever the reason says (a 404 here would reveal whether the target exists)
        sendJson(res, 403, { error: reason })
        return
      }
    }
    const { ChangeMetadata } = await import('@/services/element-management-service')
    const result = await ChangeMetadata(params.id, {}, ctx, { mode: 'clear' })
    if (!result.success) {
      // TRDD-BZW1QAZ5: a refusal (result.denied) is decided FIRST so the status never depends on the reason's wording and never reveals whether the target exists (403 = exists, 404 = absent); the real refusals "No agent can modify itself…" / "member cannot modify-agent other agents" match no regex
      const status = result.denied ? 403
        : /not found/i.test(result.error || '') ? 404
        : 400
      sendJson(res, status, { error: result.error || 'Failed to clear metadata' })
      return
    }
    sendServiceResult(res, { status: 200, data: { success: true } })
  }},

  // Browse directory (Folder browser in profile panel).
  // MUST be defined BEFORE the catch-all `/api/agents/([^/]+)$` GET below:
  // matchRoute() is a first-match linear scan, so the literal `browse-dir`
  // segment would otherwise be SHADOWED and routed to getAgentById('browse-dir')
  // (a pre-existing bug that made this handler dead code in headless and is also
  // what would have masked the C1 fix). The literal route taking precedence over
  // the dynamic `[id]` segment matches Next.js routing semantics.
  { method: 'GET', pattern: /^\/api\/agents\/browse-dir$/, paramNames: [], handler: async (req, res) => {
    // C1 (audit CRITICAL): this handler used to reimplement the OLD broad
    // allowlist (~/agents, ~/.claude, any /.claude/) with NO authentication and
    // NO per-agent working-directory confinement, making it a cross-agent
    // filesystem READ primitive — any forged-shape-credential caller could read
    // another agent's settings.local.json tool/MCP grants or ~/.claude/projects/
    // */*.jsonl transcripts. The Next.js GET (commit 55494306, "N1" fix) adds
    // requireAuth + realpath workdir confinement. Per the audit's preferred
    // remediation we now FORWARD through that single hardened handler — there is
    // one implementation, and the forgeable structural gate is never the sole
    // gate. The original query string + caller credentials are forwarded so
    // requireAuth verifies the REAL caller (do NOT drop them — see the I4 trap).
    const search = (req.url || '').includes('?') ? '?' + (req.url || '').split('?').slice(1).join('?') : ''
    const { NextRequest } = await import('next/server')
    const mod = await import('@/app/api/agents/browse-dir/route')
    const fakeReq = new NextRequest(`http://localhost/api/agents/browse-dir${search}`, {
      headers: forwardAuthHeaders(req),
    })
    const response = await mod.GET(fakeReq)
    const data = await response.json()
    sendJson(res, response.status, data)
  }},

  // Portfolio / secure enclave (R28) — mint, list, revoke, and VERIFY the
  // approval/mandate tokens that are the third authorization check.
  //
  // These had NO headless twin at all: the whole portfolio surface 404'd in
  // headless mode. That is not a cosmetic gap — `aimaestro-portfolio.sh` and
  // `aimaestro-trdd.sh verify` are how an agent checks a mandate before obeying
  // it, and a verifier that is simply ABSENT on a worker node fails silently in
  // the worst possible direction: the caller cannot tell "this mandate is
  // forged" from "verification is not available here".
  //
  // Delegated, never re-implemented — the mint guard (canIssue) and the verdict
  // engine are authorization decisions, and a second copy here would be free to
  // drift from the first (the exact class of bug TRDD-YEE33F3A found across this
  // file). More specific than the `[id]` CRUD patterns below, so they must
  // precede them.
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/portfolio\/verify$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/agents/[id]/portfolio/verify/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler,
      `/api/agents/${params.id}/portfolio/verify`, { method: 'GET', params: { id: params.id } })
  }},
  { method: 'POST', pattern: /^\/api\/agents\/([^/]+)\/portfolio$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/agents/[id]/portfolio/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/agents/${params.id}/portfolio`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)\/portfolio$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/agents/[id]/portfolio/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler,
      `/api/agents/${params.id}/portfolio`, { method: 'GET', params: { id: params.id } })
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)\/portfolio$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/agents/[id]/portfolio/route')
    await delegateNextRoute(req, res, mod.DELETE as NextRouteHandler,
      `/api/agents/${params.id}/portfolio`, { method: 'DELETE', params: { id: params.id } })
  }},

  // Agent Cemetery (list/revive/purge/download). TRDD-BZW1QAZ5: these MUST stay above the generic /api/agents/:id
  // entries below — routes match first-wins and `([^/]+)` matches the segment 'cemetery', so registered after them the
  // list (GET) and purge (DELETE) were answered by the agent-by-id handler and never reached.
  { method: 'GET', pattern: /^\/api\/agents\/cemetery$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-BZW1QAZ5: mirror app/api/agents/cemetery/route.ts GET (system owner only, CC-GOV-017). buildAuthContext's
    // isSystemOwner (not `!auth.agentId`) so a signed-in non-owner user is refused when the user-authority model is on.
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Only the system owner can access cemetery archives' }); return }
    const fs = await import('fs')
    const path = await import('path')
    const cemeteryDir = statePath('cemetery')
    if (!fs.existsSync(cemeteryDir)) { sendJson(res, 200, { archives: [], count: 0 }); return }
    const files = fs.readdirSync(cemeteryDir).filter((f: string) => f.endsWith('.zip')).sort().reverse()
    const archives = files.map((filename: string) => {
      const stat = fs.statSync(path.join(cemeteryDir, filename))
      const match = filename.match(/^(.+?)-export-/)
      return {
        filename,
        agentName: match ? match[1] : filename.replace('.zip', ''),
        archivedAt: stat.mtime.toISOString(),
        sizeBytes: stat.size,
        sizeHuman: stat.size < 1024 * 1024 ? `${Math.round(stat.size / 1024)}KB` : `${(stat.size / (1024 * 1024)).toFixed(1)}MB`
      }
    })
    sendJson(res, 200, { archives, count: archives.length })
  }},
  { method: 'POST', pattern: /^\/api\/agents\/cemetery$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-BZW1QAZ5: isSystemOwner, not `auth.agentId` — a bare agentId test lets a signed-in non-owner user through when
    // the user-authority model is on (stricter than the twin's `if (auth.agentId)`).
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Only the system owner can revive agents' }); return }
    const body = await readJsonBody(req)
    if (!body?.filename) { sendJson(res, 400, { error: 'filename required' }); return }
    const fs = await import('fs')
    const path = await import('path')
    const sanitized = path.basename(body.filename)
    if (sanitized !== body.filename || !sanitized.endsWith('.zip')) { sendJson(res, 400, { error: 'Invalid filename' }); return }
    const archivePath = statePath('cemetery', sanitized)
    if (!fs.existsSync(archivePath)) { sendJson(res, 404, { error: 'Archive not found' }); return }
    const zipBuffer = fs.readFileSync(archivePath)
    const nameMatch = sanitized.match(/^(.+?)-export-/)
    if (nameMatch) {
      try {
        const { loadAgents, deleteAgent: regDel } = await import('@/lib/agent-registry')
        const old = loadAgents().find((a: { name: string; deletedAt?: string }) => a.name === nameMatch[1] && a.deletedAt)
        if (old) await regDel(old.id, true)
      } catch { /* best effort */ }
    }
    const { importAgent } = await import('@/services/agents-transfer-service')
    const result = await importAgent(zipBuffer, { newName: body.targetName, newId: true })
    if (result.error) { sendJson(res, result.status, { error: result.error }); return }
    if (result.data?.agent?.id) fs.unlinkSync(archivePath)
    sendJson(res, 200, { success: true, agent: result.data })
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/cemetery$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-BZW1QAZ5: isSystemOwner, not `auth.agentId` (see the POST above).
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Only system owner can purge archives' }); return }
    const body = await readJsonBody(req)
    if (!body?.filename) { sendJson(res, 400, { error: 'filename required' }); return }
    const fs = await import('fs')
    const path = await import('path')
    const sanitized = path.basename(body.filename)
    if (sanitized !== body.filename || !sanitized.endsWith('.zip')) { sendJson(res, 400, { error: 'Invalid filename' }); return }
    const archivePath = statePath('cemetery', sanitized)
    if (!fs.existsSync(archivePath)) { sendJson(res, 404, { error: 'Archive not found' }); return }
    fs.unlinkSync(archivePath)
    sendJson(res, 200, { success: true, purged: sanitized })
  }},
  { method: 'GET', pattern: /^\/api\/agents\/cemetery\/download$/, paramNames: [], handler: async (req, res, _params, query) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // TRDD-BZW1QAZ5: mirror app/api/agents/cemetery/download/route.ts (system owner only, CC-GOV-017); the archive
    // holds the deleted agent's keys/. isSystemOwner covers the model-on non-owner user as well as any agent.
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Only the system owner can access cemetery archives' }); return }
    const filename = query.file
    if (!filename) { sendJson(res, 400, { error: 'file parameter required' }); return }
    const fs = await import('fs')
    const path = await import('path')
    const sanitized = path.basename(filename)
    if (sanitized !== filename || !sanitized.endsWith('.zip')) { sendJson(res, 400, { error: 'Invalid filename' }); return }
    const cemeteryDir = statePath('cemetery')
    const archivePath = path.join(cemeteryDir, sanitized)
    if (!fs.existsSync(archivePath)) { sendJson(res, 404, { error: 'Archive not found' }); return }
    const realPath = fs.realpathSync(archivePath)
    if (!realPath.startsWith(cemeteryDir + path.sep)) { sendJson(res, 403, { error: 'Path resolves outside cemetery' }); return }
    const buffer = fs.readFileSync(realPath)
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${sanitized}"`, 'Content-Length': String(buffer.length) })
    res.end(buffer)
  }},

  // Role-plugins list and delete. TRDD-BZW1QAZ5: these MUST stay above the generic /api/agents/:id GET and DELETE below — first-wins
  // matching lets `([^/]+)` swallow the segment role-plugins, so below them they were never reached (the generic handlers answered with
  // the id "role-plugins"). The POST and the /role-plugins/* sub-routes stay in the Role Plugins section: nothing shadows them.
  { method: 'GET', pattern: /^\/api\/agents\/role-plugins$/, paramNames: [], handler: async (_req, res) => {
    try {
      const plugins = await listRolePlugins()
      sendJson(res, 200, { plugins })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/role-plugins$/, paramNames: [], handler: async (req, res) => {
    // SF2 drift-fix — mirror app/api/agents/role-plugins/route.ts DELETE, which is
    // classed strict and gates via enforceAuth + requireSudoToken('DELETE',
    // '/api/agents/role-plugins'). For an agent that resolves to
    // authorize(auth, 'manage-skills') (MANAGER-only here, since there is no path target);
    // a system-owner session passes. The headless router has no sudo layer, so the
    // verified session cookie IS the user factor (authorize grants when !auth.agentId).
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'manage-skills')
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to manage role-plugins' })
      return
    }
    const url = new URL(req.url || '/', `http://${getHeader(req, 'host') || 'localhost'}`)
    const name = url.searchParams.get('name')
    if (!name) return sendJson(res, 400, { error: 'name query parameter is required' })
    // Guard: reject path traversal and shell metacharacters in plugin name (route parity).
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      return sendJson(res, 400, { error: 'Invalid plugin name — only alphanumeric, hyphens, and underscores allowed' })
    }
    // Guard: prevent deletion of default marketplace role plugins
    if (Object.keys(PREDEFINED_ROLE_PLUGINS).includes(name)) {
      return sendJson(res, 403, { error: 'Cannot delete default marketplace role plugins' })
    }
    try {
      await deleteRolePlugin(name)
      sendJson(res, 200, { success: true })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},

  // Agent CRUD (must be LAST among /api/agents/[id]/* routes)
  { method: 'GET', pattern: /^\/api\/agents\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, getAgentById(params.id))
  }},
  { method: 'PATCH', pattern: /^\/api\/agents\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    // TRDD-BZW1QAZ5: a body carrying an execution-affecting field is delegated AS A WHOLE to the full-mode handler (it requires
    // sudo for these fields and authenticates itself) — before any authentication here, so the answer cannot differ. Plain
    // fields in the same body are not applied separately. readJsonBody already consumed the stream; consumedBodies hands the
    // raw text on.
    if (bodyHasExecField(body)) {
      const mod = await import('@/app/api/agents/[id]/route')
      await delegateNextRoute(req, res, mod.PATCH as NextRouteHandler,
        `/api/agents/${params.id}`, { method: 'PATCH', params: { id: params.id }, withBody: true })
      return
    }
    // Layer 5: optional governance enforcement when agent identity is provided
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    // If auth credentials were provided but invalid, reject immediately — consistent with other governed routes.
    // When no auth headers are present, auth.error is undefined and governance is not enforced (backward compat).
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // TRDD-BZW1QAZ5: pass the AuthContext exactly as app/api/agents/[id]/route.ts PATCH does. Without it every Change*
    // pipeline inside updateAgentById fell back to `{agentId, isSystemOwner: !requestingAgentId}`, which reads a signed-in
    // NON-owner user (userId, no agentId; user-authority model on) as the system owner and drops the title/team the gates
    // read. buildAuthContext(auth) carries the model-aware isSystemOwner, userId/userTitle, governanceTitle and teamId.
    // The sudo confirmation the twin requires for Change*-owned fields is deliberately NOT added here (open question).
    sendServiceResult(res, await updateAgentById(params.id, body, auth.agentId || null, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params, query) => {
    // TRDD-A50RC5G8 — USER ruling 2026-10-05: "in general hard-kill is strictly reserved to the user maestro. it also
    // needs a sudo confirmation from the user." Full mode classifies DELETE /api/agents/[id] "strict" and its Next route
    // runs requireSudoToken; this router has no sudo layer, so a hard delete handled below would let the owner skip the
    // confirmation. A hard request is therefore forwarded to the SAME handler full mode runs (credentials + X-Sudo-Token
    // are carried by delegateNextRoute), so the gate and the owner-only rule are not forked. "Hard" is read exactly as the
    // twin reads it (every `hard` value, case-insensitive true|1|yes) — a narrower test here would leave a spelling the
    // twin treats as hard to the weaker path. Soft deletes keep the in-table behaviour below. Fail closed: headless mints
    // no sudo token, so a hard delete is available here only to a caller who already holds one.
    const asksHard = new URL(_req.url || '', 'http://localhost').searchParams.getAll('hard')
      .some((v) => ['true', '1', 'yes'].includes(v.toLowerCase()))
    if (asksHard) {
      const mod = await import('@/app/api/agents/[id]/route')
      await delegateNextRoute(_req, res, mod.DELETE as NextRouteHandler,
        `/api/agents/${params.id}`, { method: 'DELETE', params: { id: params.id } })
      return
    }
    // Layer 5: optional governance enforcement when agent identity is provided
    const auth = authenticateAgent(
      getHeader(_req, 'Authorization'),
      getHeader(_req, 'X-Agent-Id'),
      getHeader(_req, 'Cookie')
    )
    // If auth credentials were provided but invalid, reject immediately — consistent with other governed routes.
    // When no auth headers are present, auth.error is undefined and governance is not enforced (backward compat).
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const { DeleteAgent } = await import('@/services/element-management-service')
    const delResult = await DeleteAgent(params.id, {
      authContext: buildAuthContext(auth),
      hard: query.hard === 'true',
    })
    sendServiceResult(res, delResult.success
      ? { data: { success: true, hard: delResult.hard }, status: 200 }
      : { error: delResult.error || 'Delete failed', status: delResult.error?.includes('not found') ? 404 : 403 })
  }},

  // =========================================================================
  // Hosts
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/hosts\/identity$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getHostIdentity())
  }},
  { method: 'GET', pattern: /^\/api\/hosts\/health$/, paramNames: [], handler: async (_req, res, _params, query) => {
    sendServiceResult(res, await checkRemoteHealth(query.url || ''))
  }},
  { method: 'GET', pattern: /^\/api\/hosts\/sync$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, await getMeshStatus())
  }},
  { method: 'POST', pattern: /^\/api\/hosts\/sync$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, await triggerMeshSync())
  }},
  { method: 'POST', pattern: /^\/api\/hosts\/register-peer$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await registerPeer(body))
  }},
  { method: 'POST', pattern: /^\/api\/hosts\/exchange-peers$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await exchangePeers(body))
  }},
  { method: 'GET', pattern: /^\/api\/hosts$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, await listHosts())
  }},
  { method: 'POST', pattern: /^\/api\/hosts$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/hosts/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await addNewHost(body))
  }},
  { method: 'PUT', pattern: /^\/api\/hosts\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/hosts/[id]/route.ts PUT (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateExistingHost(params.id, body))
  }},
  { method: 'DELETE', pattern: /^\/api\/hosts\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/hosts/[id]/route.ts DELETE (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await deleteExistingHost(params.id))
  }},

  // =========================================================================
  // AMP v1
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/v1\/health$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getHealthStatus())
  }},
  { method: 'GET', pattern: /^\/api\/v1\/info$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getProviderInfo())
  }},
  // Public capability set (TRDD-TLSE2FEF) — same body as app/api/capabilities/route.ts, no auth.
  { method: 'GET', pattern: /^\/api\/capabilities$/, paramNames: [], handler: async (_req, res) => {
    sendJson(res, 200, capabilitiesResponse())
  }},
  { method: 'POST', pattern: /^\/api\/v1\/register$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const authHeader = getHeader(req, 'Authorization')
    sendServiceResult(res, await registerAMPAgent(body, authHeader))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/route$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const result = await routeMessage(
      body,
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Forwarded-From'),
      getHeader(req, 'Content-Length'),
      // Layer 2: pass attestation headers for mesh-forwarded role verification
      {
        senderRole: getHeader(req, 'X-AMP-Sender-Role'),
        senderAgentId: getHeader(req, 'X-AMP-Sender-Agent-Id'),
        senderRoleAttestation: getHeader(req, 'X-AMP-Sender-Role-Attestation'),
      },
    )
    sendServiceResult(res, result)
  }},
  { method: 'GET', pattern: /^\/api\/v1\/agents\/me$/, paramNames: [], handler: async (req, res) => {
    sendServiceResult(res, getAgentSelf(getHeader(req, 'Authorization')))
  }},
  { method: 'PATCH', pattern: /^\/api\/v1\/agents\/me$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateAgentSelf(getHeader(req, 'Authorization'), body))
  }},
  { method: 'DELETE', pattern: /^\/api\/v1\/agents\/me$/, paramNames: [], handler: async (req, res) => {
    // Inline the AMP auth + DeleteAgent pipeline (replaces deprecated deleteAgentSelf wrapper)
    const { authenticateRequest } = await import('@/lib/amp-auth')
    const ampAuth = authenticateRequest(getHeader(req, 'Authorization'))
    if (!ampAuth.authenticated) {
      sendJson(res, 401, { error: ampAuth.error || 'unauthorized', message: ampAuth.message || 'Authentication required' })
      return
    }
    const { DeleteAgent } = await import('@/services/element-management-service')
    const delResult = await DeleteAgent(ampAuth.agentId!, {
      authContext: { agentId: ampAuth.agentId!, isSystemOwner: false },
      hard: true,
    })
    if (!delResult.success) {
      sendJson(res, 403, { error: 'forbidden', message: delResult.error || 'Deletion denied' })
      return
    }
    sendJson(res, 200, {
      deregistered: true,
      address: ampAuth.address,
      deregistered_at: new Date().toISOString(),
    })
  }},
  { method: 'GET', pattern: /^\/api\/v1\/agents\/resolve\/([^/]+)$/, paramNames: ['address'], handler: async (req, res, params) => {
    sendServiceResult(res, resolveAgentAddress(getHeader(req, 'Authorization'), decodeURIComponent(params.address)))
  }},
  { method: 'GET', pattern: /^\/api\/v1\/agents$/, paramNames: [], handler: async (req, res, _params, query) => {
    const authHeader = getHeader(req, 'Authorization')
    sendServiceResult(res, listAMPAgents(authHeader, query.search || null))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/messages\/([^/]+)\/read$/, paramNames: ['id'], handler: async (req, res, params) => {
    const authHeader = getHeader(req, 'Authorization')
    let originalSender: string | undefined
    try {
      const body = await readJsonBody(req)
      originalSender = body.original_sender
    } catch { /* No body is fine */ }
    sendServiceResult(res, await sendReadReceipt(authHeader, params.id, originalSender))
  }},
  { method: 'GET', pattern: /^\/api\/v1\/messages\/pending$/, paramNames: [], handler: async (req, res, _params, query) => {
    const authHeader = getHeader(req, 'Authorization')
    // Only pass limit when query.limit is a valid integer; invalid strings yield undefined (no limit)
    let limit: number | undefined
    if (query.limit) {
      const parsed = parseInt(query.limit, 10)
      if (!isNaN(parsed)) limit = parsed
    }
    sendServiceResult(res, listPendingMessages(authHeader, limit))
  }},
  { method: 'DELETE', pattern: /^\/api\/v1\/messages\/pending$/, paramNames: [], handler: async (req, res, _params, query) => {
    const authHeader = getHeader(req, 'Authorization')
    sendServiceResult(res, acknowledgePendingMessage(authHeader, query.id || null))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/messages\/pending$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const authHeader = getHeader(req, 'Authorization')
    sendServiceResult(res, batchAcknowledgeMessages(authHeader, body.ids))
  }},
  { method: 'DELETE', pattern: /^\/api\/v1\/auth\/revoke-key$/, paramNames: [], handler: async (req, res) => {
    sendServiceResult(res, await revokeKey(getHeader(req, 'Authorization')))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/auth\/rotate-key$/, paramNames: [], handler: async (req, res) => {
    sendServiceResult(res, await rotateKey(getHeader(req, 'Authorization')))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/auth\/rotate-keys$/, paramNames: [], handler: async (req, res) => {
    sendServiceResult(res, await rotateKeypair(getHeader(req, 'Authorization')))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/auth\/challenge$/, paramNames: [], handler: async (req, res) => {
    // TRDD-15ff13ae — headless parity for the AID PoP challenge endpoint.
    // Same dispatch shape as /api/v1/auth/token below so both modes behave
    // identically. Anonymous (whitelisted above); the handler enforces its own
    // rate limits + store cap.
    const { POST } = await import('../app/api/v1/auth/challenge/route')
    // Parity fix: the full-mode challenge route returns 400 invalid_request on a
    // malformed JSON body (its own try/catch around request.json()). Wrap
    // readJsonBody to emit the SAME 400 body/status the full-mode route returns.
    let body: unknown
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, 400, { error: 'invalid_request', message: 'Request body must be JSON' })
      return
    }
    const url = `http://localhost:${process.env.PORT || 23000}/api/v1/auth/challenge`
    const headers = new Headers()
    if (getHeader(req, 'content-type')) headers.set('content-type', getHeader(req, 'content-type')!)
    const fakeRequest = new Request(url, { method: 'POST', headers, body: JSON.stringify(body) })
    const response = await POST(fakeRequest)
    const json = await response.json()
    sendServiceResult(res, { status: response.status, body: json })
  }},
  { method: 'POST', pattern: /^\/api\/v1\/auth\/token$/, paramNames: [], handler: async (req, res) => {
    const { POST } = await import('../app/api/v1/auth/token/route')
    // Build a Request-like object for the Next.js route handler
    const body = await readJsonBody(req)
    const url = `http://localhost:${process.env.PORT || 23000}/api/v1/auth/token`
    const headers = new Headers()
    if (getHeader(req, 'content-type')) headers.set('content-type', getHeader(req, 'content-type')!)
    if (getHeader(req, 'x-forwarded-host')) headers.set('x-forwarded-host', getHeader(req, 'x-forwarded-host')!)
    const fakeRequest = new Request(url, { method: 'POST', headers, body: JSON.stringify(body) })
    const response = await POST(fakeRequest)
    const json = await response.json()
    sendServiceResult(res, { status: response.status, body: json })
  }},
  { method: 'POST', pattern: /^\/api\/v1\/federation\/deliver$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const result = await deliverFederated(
      getHeader(req, 'X-AMP-Provider'),
      body,
    )
    sendServiceResult(res, result)
  }},

  // =========================================================================
  // Messages (global)
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/messages\/meeting$/, paramNames: [], handler: async (_req, res, _params, query) => {
    // Extract and validate specific query parameters instead of passing raw query as any
    const meetingParams = {
      meetingId: query.meetingId || null,
      participants: query.participants || null,
      since: query.since || null,
    }
    sendServiceResult(res, await getMeetingMessages(meetingParams))
  }},
  { method: 'POST', pattern: /^\/api\/messages\/forward$/, paramNames: [], handler: async (req, res) => {
    // TRDD-YEE33F3A: authenticate + override the client-supplied sender with the
    // verified identity + thread authContext (mirrors the POST /api/messages
    // `body.from` override below). Previously this forwarded AS whatever
    // `fromSession` the body claimed, for any credential-shaped caller.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    if (auth.agentId) body.fromSession = auth.agentId
    sendServiceResult(res, await forwardGlobalMessage({ ...body, authContext: buildAuthContext(auth) }))
  }},
  { method: 'GET', pattern: /^\/api\/messages$/, paramNames: [], handler: async (req, res, _params, query) => {
    // H1 (audit, TRDD f4a8fa1c): the Next.js GET authenticates and overrides
    // the `?agent=` param with the verified caller identity (resolveAuthorizedAgentParam),
    // so an agent reads ONLY its own mailbox. This headless twin took `agent`
    // straight from the query with no auth + no authContext — denyForeignMailbox
    // is a no-op without authContext, so any forged-shape-token caller could
    // read ANY agent's mailbox. Authenticate, then override + thread authContext.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // R28/R38 ownership: an authenticated agent's verified identity overrides
    // any client-supplied `agent`; the system owner (no agentId) keeps the param.
    const agentParam = auth.agentId || query.agent || null
    // Extract and validate specific query parameters instead of passing raw query as any
    const msgParams = {
      agent: agentParam,
      id: query.id || null,
      action: query.action || null,
      box: query.box || null,
      limit: query.limit || null,
      status: query.status || null,
      priority: query.priority || null,
      from: query.from || null,
      to: query.to || null,
    }
    sendServiceResult(res, await getMessages(msgParams, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/messages$/, paramNames: [], handler: async (req, res) => {
    // SVC2-CRIT-03 (related): authenticate + forward AuthContext to the
    // SendMessage AIO so the G04.AUTH gate can verify caller identity.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await sendGlobalMessage({ ...body, authContext: buildAuthContext(auth) }))
  }},
  { method: 'PATCH', pattern: /^\/api\/messages$/, paramNames: [], handler: async (req, res, _params, query) => {
    // H1 (audit, TRDD f4a8fa1c): authenticate + override the agent param with
    // the verified identity + thread authContext, so an agent may mark-read/
    // archive ONLY its own messages (mirrors the Next.js PATCH). Previously this
    // mutated ANY agent's mailbox for any forged-shape-token caller.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Verified identity overrides the supplied agent; system owner keeps the param.
    const agent = auth.agentId || query.agent || null
    const id = query.id || null
    const action = query.action || null
    sendServiceResult(res, await updateGlobalMessage(agent, id, action, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/messages$/, paramNames: [], handler: async (req, res, _params, query) => {
    // H1 (audit, TRDD f4a8fa1c): authenticate + override the agent param with
    // the verified identity + thread authContext, so an agent may delete ONLY
    // its own messages (mirrors the Next.js DELETE). Previously this deleted
    // ANY agent's mailbox for any forged-shape-token caller.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    // Verified identity overrides the supplied agent; system owner keeps the param.
    const agent = auth.agentId || query.agent || null
    const id = query.id || null
    sendServiceResult(res, await removeMessage(agent, id, buildAuthContext(auth)))
  }},

  // =========================================================================
  // Meetings
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/meetings\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, getMeetingById(params.id))
  }},
  { method: 'PATCH', pattern: /^\/api\/meetings\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await updateExistingMeeting(params.id, body))
  }},
  { method: 'DELETE', pattern: /^\/api\/meetings\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, await deleteExistingMeeting(params.id))
  }},
  { method: 'GET', pattern: /^\/api\/meetings$/, paramNames: [], handler: async (_req, res, _params, query) => {
    sendServiceResult(res, listMeetings(query.status))
  }},
  { method: 'POST', pattern: /^\/api\/meetings$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, await createNewMeeting(body))
  }},

  // =========================================================================
  // Governance
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/governance$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getGovernanceConfig())
  }},
  { method: 'POST', pattern: /^\/api\/governance\/manager$/, paramNames: [], handler: async (req, res) => {
    // SECURITY (governance audit, 2026-07-14 — privilege escalation to MANAGER):
    // this handler called setManagerRole(body) directly with NO authentication and
    // NO enforceSystemOwner. The Next.js POST (app/api/governance/manager/route.ts:15)
    // gates it with enforceSystemOwner — so in FULL mode the governance password is
    // NOT sufficient to mint a MANAGER: the caller must also be the human owner
    // (no agent identity). Headless dropped that second half, leaving the password
    // ALONE sufficient — and R16's own audit found the shipped agent CLI
    // (scripts/aimaestro-teams.sh --password) REQUIRES agents to hold that password.
    // Those two facts compose: an agent could POST {agentId: <self>, password} here
    // and promote ITSELF to MANAGER, the most powerful title in the system.
    //
    // Same defect, same file, same class as the /api/governance/password handler
    // directly below (C2 "host takeover") — which is why the fix is identical:
    // forward through the ONE hardened Next.js handler so its gate runs here too.
    // Do NOT "simplify" this back into a direct setManagerRole() call: the password
    // check inside the service is authentication, and authentication is not
    // authorization. enforceSystemOwner is the authorization, and it lives up there.
    const body = await readJsonBody(req)
    const { NextRequest } = await import('next/server')
    const mod = await import('@/app/api/governance/manager/route')
    const fakeReq = new NextRequest('http://localhost/api/governance/manager', {
      method: 'POST',
      headers: forwardAuthHeaders(req, { 'content-type': 'application/json' }),
      body: JSON.stringify(body),
    })
    const response = await mod.POST(fakeReq)
    const data = await response.json()
    sendJson(res, response.status, data)
  }},
  { method: 'POST', pattern: /^\/api\/governance\/password$/, paramNames: [], handler: async (req, res) => {
    // C2 (audit CRITICAL — host takeover): this handler called
    // setGovernancePassword(body) directly with NO auth, NO sudo token and NO
    // R37.4 delegate block. setGovernancePassword skips EVERY check on
    // first-time-set, so any forged-shape-credential caller could ESTABLISH the
    // host governance/sudo password — full host takeover. The Next.js POST
    // (app/api/governance/password/route.ts) gates this with enforceSystemOwner +
    // the R37.4 delegate-self-mutation refusal + requireSudoToken. We FORWARD
    // through that single hardened handler so all three gates run here too,
    // including for the unauthenticated first-time-set takeover vector. Caller
    // credentials AND the X-Sudo-Token are forwarded (see forwardAuthHeaders) so
    // enforceSystemOwner/requireSudoToken verify the REAL caller; the body is
    // re-serialized so the route's zod parse + setGovernancePassword see it
    // unchanged.
    const body = await readJsonBody(req)
    const { NextRequest } = await import('next/server')
    const mod = await import('@/app/api/governance/password/route')
    const fakeReq = new NextRequest('http://localhost/api/governance/password', {
      method: 'POST',
      headers: forwardAuthHeaders(req, { 'content-type': 'application/json' }),
      body: JSON.stringify(body),
    })
    const response = await mod.POST(fakeReq)
    const data = await response.json()
    // The route mints a fresh session on success (TRDD-32PK69ND); sendJson alone would drop
    // that Set-Cookie and leave the changer logged out.
    const setCookie = response.headers.get('set-cookie')
    sendJson(res, response.status, data, setCookie ? { 'Set-Cookie': setCookie } : undefined)
  }},
  { method: 'GET', pattern: /^\/api\/governance\/reachable$/, paramNames: [], handler: async (req, res, _params, query) => {
    // SECURITY (headless parity with app/api/governance/reachable/route.ts's enforceAuth):
    // the reachability graph leaks who any agent can message. authenticateAgent performs
    // the real cryptographic verification the credential-shape prefilter does not — without
    // it an unauthenticated caller could enumerate the comm-graph via a client-supplied agentId.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, getReachableAgents(query.agentId || null))
  }},
  { method: 'POST', pattern: /^\/api\/governance\/transfers\/([^/]+)\/resolve$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // Require authenticated identity -- never fall back to body.resolvedBy
    if (!auth.agentId) {
      sendJson(res, 401, { error: 'Authenticated agent identity required to resolve transfers' })
      return
    }
    const resolvedBy = auth.agentId
    sendServiceResult(res, await resolveTransferReq(params.id, { ...body, resolvedBy }))
  }},
  { method: 'GET', pattern: /^\/api\/governance\/transfers$/, paramNames: [], handler: async (_req, res, _params, query) => {
    sendServiceResult(res, listTransferRequests({
      teamId: query.teamId || null,
      agentId: query.agentId || null,
      status: query.status || null,
    }))
  }},
  { method: 'POST', pattern: /^\/api\/governance\/transfers$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    // SF-004: requestedBy is derived from auth headers, never from request body.
    // This prevents impersonation — body.requestedBy is overwritten by auth.agentId below.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    if (!auth.agentId) {
      sendJson(res, 401, { error: 'Authenticated agent identity required to create transfers' })
      return
    }
    sendServiceResult(res, await createTransferReq({ ...body, requestedBy: auth.agentId }))
  }},

  // ── Governance Sync (Layer 1: cross-host state replication) ──────────────
  { method: 'POST', pattern: /^\/api\/v1\/governance\/sync$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req) as import('@/types/governance').GovernanceSyncMessage
    // Validate required fields
    if (!body || !body.fromHostId || !body.type) {
      sendJson(res, 400, { error: 'Missing required fields: fromHostId, type' })
      return
    }
    // Verify sender is a known peer host
    const hosts = getHosts()
    const knownHost = hosts.find(h => h.id === body.fromHostId)
    if (!knownHost) {
      sendJson(res, 403, { error: `Unknown host: ${body.fromHostId}` })
      return
    }
    // Verify host signature (SR-001)
    const hostSignature = getHeader(req, 'X-Host-Signature')
    const hostTimestamp = getHeader(req, 'X-Host-Timestamp')
    const hostId = getHeader(req, 'X-Host-Id')
    if (!hostSignature || !hostTimestamp || !hostId) {
      sendJson(res, 401, { error: 'Missing host authentication headers' })
      return
    }
    if (hostId !== body.fromHostId) {
      sendJson(res, 400, { error: 'Host ID header does not match body fromHostId' })
      return
    }
    if (!knownHost.publicKeyHex) {
      sendJson(res, 403, { error: 'Host has no registered public key' })
      return
    }
    // SF-059: Include body hash in signed data to prevent payload tampering
    const bodyHash = createHash('sha256').update(JSON.stringify(body)).digest('hex')
    const signedData = `gov-sync|${hostId}|${hostTimestamp}|${bodyHash}`
    if (!verifyHostAttestation(signedData, hostSignature, knownHost.publicKeyHex)) {
      sendJson(res, 403, { error: 'Invalid host signature' })
      return
    }
    // Timestamp freshness uses an asymmetric window: 5 min past (300s) to tolerate
    // network latency and processing delays, but only 60s future to guard against clock skew
    // without accepting pre-dated replay attacks. This pattern is repeated across all governance sync endpoints.
    const tsAge = Date.now() - new Date(hostTimestamp).getTime()
    if (isNaN(tsAge) || tsAge > 300_000 || tsAge < -60_000) {
      sendJson(res, 403, { error: 'Signature expired' })
      return
    }
    // Check return value -- handleGovernanceSyncMessage returns false on validation failure
    const syncOk = await handleGovernanceSyncMessage(body.fromHostId, body)
    if (!syncOk) {
      sendJson(res, 400, { error: 'Governance sync message rejected (validation failed)' })
      return
    }
    sendJson(res, 200, { ok: true })
  }},
  { method: 'GET', pattern: /^\/api\/v1\/governance\/sync$/, paramNames: [], handler: async (req, res) => {
    // Require host authentication for governance snapshot reads
    const hostId = getHeader(req, 'X-Host-Id')
    const hostSignature = getHeader(req, 'X-Host-Signature')
    const hostTimestamp = getHeader(req, 'X-Host-Timestamp')
    if (!hostId || !hostSignature || !hostTimestamp) {
      sendJson(res, 401, { error: 'Missing host authentication headers' })
      return
    }
    const hosts = getHosts()
    const knownHost = hosts.find(h => h.id === hostId)
    if (!knownHost) {
      sendJson(res, 403, { error: 'Unknown host' })
      return
    }
    if (!knownHost.publicKeyHex) {
      sendJson(res, 403, { error: 'Host has no registered public key' })
      return
    }
    const signedData = `gov-sync-read|${hostId}|${hostTimestamp}`
    if (!verifyHostAttestation(signedData, hostSignature, knownHost.publicKeyHex)) {
      sendJson(res, 403, { error: 'Invalid host signature' })
      return
    }
    // Check timestamp freshness (5 min window, allow 60s clock skew)
    const tsAge = Date.now() - new Date(hostTimestamp).getTime()
    if (isNaN(tsAge) || tsAge > 300_000 || tsAge < -60_000) {
      sendJson(res, 403, { error: 'Signature expired' })
      return
    }
    const snapshot = buildLocalGovernanceSnapshot()
    sendJson(res, 200, {
      ...snapshot,
      lastSyncAt: new Date().toISOString(),
      ttl: 300,
    })
  }},

  // ── Governance Requests (Layer 3: cross-host governance operations) ────────
  { method: 'POST', pattern: /^\/api\/v1\/governance\/requests$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    // Determine if this is a local submission (with password) or a remote receive (with fromHostId)
    if (body?.fromHostId) {
      // Dedicated try/catch for remote receive branch (matching Next.js route pattern)
      try {
        // Verify host signature for remote governance requests
        const hostSignature = getHeader(req, 'X-Host-Signature')
        const hostTimestamp = getHeader(req, 'X-Host-Timestamp')
        const hostId = getHeader(req, 'X-Host-Id')
        if (!hostSignature || !hostTimestamp || !hostId) {
          sendJson(res, 401, { error: 'Missing host authentication headers' })
          return
        }
        if (hostId !== body.fromHostId) {
          sendJson(res, 400, { error: 'Host ID header does not match body fromHostId' })
          return
        }
        const hosts = getHosts()
        const knownHost = hosts.find(h => h.id === hostId)
        if (!knownHost) {
          sendJson(res, 403, { error: 'Unknown host' })
          return
        }
        if (!knownHost.publicKeyHex) {
          sendJson(res, 403, { error: 'Host has no registered public key' })
          return
        }
        const signedData = `gov-request|${hostId}|${hostTimestamp}`
        if (!verifyHostAttestation(signedData, hostSignature, knownHost.publicKeyHex)) {
          sendJson(res, 403, { error: 'Invalid host signature' })
          return
        }
        const tsAge = Date.now() - new Date(hostTimestamp).getTime()
        if (isNaN(tsAge) || tsAge > 300_000 || tsAge < -60_000) {
          sendJson(res, 403, { error: 'Signature expired' })
          return
        }
        // Remote host is sending us a governance request
        sendServiceResult(res, await receiveCrossHostRequest(body.fromHostId, body.request))
      } catch (err) {
        console.error('[Governance Requests] POST remote-receive error:', err)
        sendJson(res, 500, { error: 'Internal server error processing remote governance request' })
      }
    } else if (!body?.password) {
      // AID path mirror (R32 / RIFM4UXN Option A — TRDD-IBKR7F74): an
      // authenticated agent files WITHOUT the governance password. The
      // requester is FORCED to the authenticated identity, and the service is
      // told out-of-band via opts — the raw-body passthrough below can never
      // select the passwordless path on its own (missing password fails 401
      // inside the service).
      const auth = authenticateAgent(
        getHeader(req, 'Authorization'),
        getHeader(req, 'X-Agent-Id'),
        getHeader(req, 'Cookie')
      )
      if (auth.error || !auth.agentId) {
        sendJson(res, 400, { error: 'Missing required field: password' })
        return
      }
      sendServiceResult(res, await submitCrossHostRequest(
        { ...body, requestedBy: auth.agentId },
        { aidVerifiedRequester: auth.agentId },
      ))
    } else {
      // Local agent submitting a cross-host request (password path — unchanged)
      sendServiceResult(res, await submitCrossHostRequest(body))
    }
  }},
  { method: 'GET', pattern: /^\/api\/v1\/governance\/requests$/, paramNames: [], handler: async (_req, res, _params, query) => {
    // Pass type filter through to listCrossHostRequests (was silently ignored)
    sendServiceResult(res, listCrossHostRequests({
      status: (query.status as import('@/types/governance-request').GovernanceRequestStatus) || undefined,
      type: (query.type as import('@/types/governance-request').GovernanceRequestType) || undefined,
      hostId: query.hostId || undefined,
      agentId: query.agentId || undefined,
    }))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/governance\/requests\/([^/]+)\/approve$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SF1 drift-fix — mirror app/api/v1/governance/requests/[id]/approve/route.ts.
    // The approver MUST be the AUTHENTICATED caller, never a self-asserted body field:
    // approveCrossHostRequest verifies only the *global* governance password and then
    // derives the vote + authority class (isManager/isChiefOfStaffAnywhere) entirely from
    // the approverAgentId. The prior body.approverAgentId fallback let any caller who knew
    // the password approve *as any MANAGER/COS* (IDOR). Authenticate first, then use only
    // auth.agentId (this matches the transfers handlers' pattern in the same file).
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // MF-013 parity: validate the request id as a UUID before hitting the service.
    if (!isValidUuid(params.id)) {
      sendJson(res, 400, { error: 'Invalid request ID format' })
      return
    }
    const body = await readJsonBody(req)
    // Password is OPTIONAL for an AID-authenticated agent (R32 / RIFM4UXN
    // Option A — TRDD-IBKR7F74; mirrors the Next.js route). null selects the
    // service's AID path, which the auth.agentId gate below makes route-vouched.
    if (body?.password !== undefined && typeof body.password !== 'string') {
      sendJson(res, 400, { error: 'password must be a string' })
      return
    }
    if (!body?.password && !auth.agentId) {
      sendJson(res, 400, { error: 'Missing required field: password' })
      return
    }
    // Derive the approver from auth ONLY — discard any body.approverAgentId.
    const approverAgentId = auth.agentId
    if (!approverAgentId || !isValidUuid(approverAgentId)) {
      sendJson(res, 401, { error: 'Could not determine approver agent ID from auth' })
      return
    }
    sendServiceResult(res, await approveCrossHostRequest(params.id, approverAgentId, body?.password ? body.password : null))
  }},
  { method: 'POST', pattern: /^\/api\/v1\/governance\/requests\/([^/]+)\/reject$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SF1 drift-fix — mirror app/api/v1/governance/requests/[id]/reject/route.ts.
    // Two auth modes (unchanged from the route): (1) remote host-signature notification
    // keeps body.rejectorAgentId because the HOST signature is the authority, (2) local
    // rejection now authenticates the caller and derives the rejector from auth.agentId
    // ONLY — never the body — closing the same IDOR the approve handler had.
    // MF-014 parity: validate the request id as a UUID up front.
    if (!isValidUuid(params.id)) {
      sendJson(res, 400, { error: 'Invalid request ID format' })
      return
    }
    const body = await readJsonBody(req)
    // Accept host-signature auth as alternative for remote rejection notifications
    const hostSignature = getHeader(req, 'X-Host-Signature')
    const hostTimestamp = getHeader(req, 'X-Host-Timestamp')
    const hostId = getHeader(req, 'X-Host-Id')
    if (hostSignature && hostTimestamp && hostId) {
      // Remote host rejection notification — verify host signature instead of password
      const hosts = getHosts()
      const knownHost = hosts.find(h => h.id === hostId)
      if (!knownHost) { sendJson(res, 403, { error: 'Unknown host' }); return }
      if (!knownHost.publicKeyHex) { sendJson(res, 403, { error: 'Host has no registered public key' }); return }
      const signedData = `gov-request|${hostId}|${hostTimestamp}`
      if (!verifyHostAttestation(signedData, hostSignature, knownHost.publicKeyHex)) {
        sendJson(res, 403, { error: 'Invalid host signature' }); return
      }
      const tsAge = Date.now() - new Date(hostTimestamp).getTime()
      if (isNaN(tsAge) || tsAge > 300_000 || tsAge < -60_000) {
        sendJson(res, 403, { error: 'Signature expired' }); return
      }
      if (!body?.rejectorAgentId) {
        sendJson(res, 400, { error: 'Missing required field: rejectorAgentId' }); return
      }
      // SF-025 parity: on the host-signed remote path the rejector id IS body-supplied
      // (the host vouches for it), but it must still be a string + valid UUID.
      if (typeof body.rejectorAgentId !== 'string' || !isValidUuid(body.rejectorAgentId)) {
        sendJson(res, 400, { error: 'Invalid rejectorAgentId format' }); return
      }
      sendServiceResult(res, await receiveRemoteRejection(params.id, hostId, body.rejectorAgentId, body.reason))
      return
    }
    // Local rejection — requires identity auth + password (mirrors the route).
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // Password is OPTIONAL for an AID-authenticated agent (R32 / RIFM4UXN
    // Option A — TRDD-IBKR7F74; mirrors the Next.js route). Self-reject stays
    // allowed in the service: it is a withdrawal, not a self-approval.
    if (body?.password !== undefined && typeof body.password !== 'string') {
      sendJson(res, 400, { error: 'password must be a string' })
      return
    }
    if (!body?.password && !auth.agentId) {
      sendJson(res, 400, { error: 'Missing required field: password' })
      return
    }
    // Use ONLY the authenticated agent id — never fall back to body.rejectorAgentId.
    const rejectorAgentId = auth.agentId
    if (!rejectorAgentId || !isValidUuid(rejectorAgentId)) {
      sendJson(res, 401, { error: 'Could not determine rejector agent ID from auth' })
      return
    }
    sendServiceResult(res, await rejectCrossHostRequest(params.id, rejectorAgentId, body?.password ? body.password : null, body.reason))
  }},

  // ── Manager Trust (Layer 4: host-scoped manager authority) ──────────────
  { method: 'GET', pattern: /^\/api\/governance\/trust$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, listTrustedManagers())
  }},
  { method: 'POST', pattern: /^\/api\/governance\/trust$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/governance/trust/route.ts (enforceSystemOwner + password). The password alone is
    // not an identity: without this any agent holding it could add a trusted foreign manager host.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await addTrust(body))
  }},
  { method: 'DELETE', pattern: /^\/api\/governance\/trust\/([^/]+)$/, paramNames: ['hostId'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/governance/trust/[hostId]/route.ts (enforceSystemOwner + password), as POST above.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await removeTrust(params.hostId, body?.password))
  }},

  // =========================================================================
  // Teams
  // =========================================================================
  // Bulk stats endpoint to eliminate N+1 fetch pattern on teams page
  // NOTE: taskCount is always 0 in bulk stats — GitHub Project task counts require per-team queries
  { method: 'GET', pattern: /^\/api\/teams\/stats$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, getTeamsBulkStats())
  }},
  { method: 'POST', pattern: /^\/api\/teams\/notify$/, paramNames: [], handler: async (req, res) => {
    // TRDD-91TLL7DW — this handler had NO auth of any kind, not even authenticateAgent,
    // while the sibling three lines below does. notifyTeamAgents terminates in a tmux
    // send-keys primitive, so an unauthenticated caller could inject keystrokes into any
    // agent's pane in headless mode. The Next.js route was fixed first and did NOT cover
    // this path: headless reimplements routes and never executes app/api/**.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const body = await readJsonBody(req)
    // Identity comes from the VERIFIED auth result, never from the body — spreading body
    // last would let a caller supply its own requestingAgentId and authorize itself.
    sendServiceResult(res, await notifyTeamAgents({
      ...body,
      requestingAgentId: auth.agentId,
      authContext: buildAuthContext(auth),
    }))
  }},
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)\/tasks\/([^/]+)$/, paramNames: ['id', 'taskId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await getTeamTask(params.id, params.taskId, auth.agentId, buildAuthContext(auth)))
  }},
  { method: 'PUT', pattern: /^\/api\/teams\/([^/]+)\/tasks\/([^/]+)$/, paramNames: ['id', 'taskId'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // Validate priority and blockedBy (mirrors Next.js route validation)
    if (body.priority !== undefined && !Number.isFinite(Number(body.priority))) {
      sendJson(res, 400, { error: 'priority must be a finite number' })
      return
    }
    // F3-mirror: blockedBy now uses the exact Next.js bound (string 1..200, max 20)
    // instead of the looser "array of strings" check — full parity with UpdateTaskSchema.
    if (body.blockedBy !== undefined) {
      const i = validateTaskRelationArray(body.blockedBy, 'blockedBy', 20)
      if (i) { sendJson(res, 400, { error: 'Validation failed', issues: [i] }); return }
    }
    // F5 + F3-mirror: validate attachments shape + relationship arrays/parentTask with the
    // same bounds as the Next.js UpdateTaskSchema (drift-free; adds validation only).
    const shapeIssue = validateTaskShapeFields(body)
    if (shapeIssue) { sendJson(res, 400, { error: 'Validation failed', issues: [shapeIssue] }); return }
    // Whitelist fields to prevent arbitrary data injection
    const safeParams: Record<string, unknown> = {
      ...(body.subject !== undefined && { subject: String(body.subject) }),
      ...(body.description !== undefined && { description: String(body.description) }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.priority !== undefined && { priority: Number(body.priority) }),
      ...(body.assigneeAgentId !== undefined && { assigneeAgentId: body.assigneeAgentId === null ? null : String(body.assigneeAgentId) }),
      ...(body.blockedBy !== undefined && { blockedBy: body.blockedBy }),
      ...(body.labels !== undefined && { labels: body.labels }),
      ...(body.taskType !== undefined && { taskType: String(body.taskType) }),
      ...(body.externalRef !== undefined && { externalRef: String(body.externalRef) }),
      ...(body.externalProjectRef !== undefined && { externalProjectRef: String(body.externalProjectRef) }),
      ...(body.previousStatus !== undefined && { previousStatus: String(body.previousStatus) }),
      ...(body.acceptanceCriteria !== undefined && { acceptanceCriteria: body.acceptanceCriteria }),
      ...(body.handoffDoc !== undefined && { handoffDoc: String(body.handoffDoc) }),
      ...(body.prUrl !== undefined && { prUrl: String(body.prUrl) }),
      ...(body.reviewResult !== undefined && { reviewResult: String(body.reviewResult) }),
      // TRDD-v2 alignment fields (parity with the Next.js route + Task schema).
      ...(body.severity !== undefined && { severity: String(body.severity) }),
      ...(body.effort !== undefined && { effort: String(body.effort) }),
      ...(body.parentTask !== undefined && { parentTask: String(body.parentTask) }),
      ...(body.npt !== undefined && { npt: body.npt }),
      ...(body.eht !== undefined && { eht: body.eht }),
      ...(body.supersedes !== undefined && { supersedes: body.supersedes }),
      ...(body.relevantRules !== undefined && { relevantRules: body.relevantRules }),
      ...(body.releaseVia !== undefined && { releaseVia: String(body.releaseVia) }),
      // TRDD-v2 evidence + new fields (TRDD-95d23f3b) — full parity with the Next.js PUT.
      ...(body.supersededBy !== undefined && { supersededBy: body.supersededBy }),
      ...(body.implementationCommits !== undefined && { implementationCommits: body.implementationCommits }),
      ...(body.lastTestResult !== undefined && { lastTestResult: String(body.lastTestResult) }),
      ...(body.publishedVersion !== undefined && { publishedVersion: String(body.publishedVersion) }),
      ...(body.liveSince !== undefined && { liveSince: String(body.liveSince) }),
      ...(body.attachments !== undefined && { attachments: body.attachments }),
      ...(body.dueDate !== undefined && { dueDate: String(body.dueDate) }),
      requestingAgentId: auth.agentId,
      // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
      authContext: buildAuthContext(auth),
    }
    sendServiceResult(res, await updateTeamTask(params.id, params.taskId, safeParams as any))
  }},
  { method: 'DELETE', pattern: /^\/api\/teams\/([^/]+)\/tasks\/([^/]+)$/, paramNames: ['id', 'taskId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await deleteTeamTask(params.id, params.taskId, requestingAgentId, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)\/tasks$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // Extract optional query filters from URL
    const url = new URL(req.url || '/', `http://${getHeader(req, 'host') || 'localhost'}`)
    const filters: { assignee?: string; status?: string; label?: string; taskType?: string } = {}
    if (url.searchParams.has('assignee')) filters.assignee = url.searchParams.get('assignee')!
    if (url.searchParams.has('status')) filters.status = url.searchParams.get('status')!
    if (url.searchParams.has('label')) filters.label = url.searchParams.get('label')!
    if (url.searchParams.has('taskType')) filters.taskType = url.searchParams.get('taskType')!
    const hasFilters = Object.keys(filters).length > 0
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await listTeamTasks(params.id, requestingAgentId, hasFilters ? filters : undefined, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/teams\/([^/]+)\/tasks$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // Validate priority and blockedBy (mirrors Next.js route validation)
    if (body.priority !== undefined && !Number.isFinite(Number(body.priority))) {
      sendJson(res, 400, { error: 'priority must be a finite number' })
      return
    }
    // F3-mirror: blockedBy now uses the exact Next.js bound (string 1..200, max 20)
    // instead of the looser "array of strings" check — full parity with CreateTaskSchema.
    if (body.blockedBy !== undefined) {
      const i = validateTaskRelationArray(body.blockedBy, 'blockedBy', 20)
      if (i) { sendJson(res, 400, { error: 'Validation failed', issues: [i] }); return }
    }
    // F5 + F3-mirror: validate attachments shape + relationship arrays/parentTask with the
    // same bounds as the Next.js CreateTaskSchema (drift-free; adds validation only).
    const shapeIssue = validateTaskShapeFields(body)
    if (shapeIssue) { sendJson(res, 400, { error: 'Validation failed', issues: [shapeIssue] }); return }
    // Whitelist fields to prevent arbitrary data injection
    const safeParams: Record<string, unknown> = {
      subject: String(body.subject ?? ''),
      ...(body.description !== undefined && { description: String(body.description) }),
      ...(body.assigneeAgentId !== undefined && { assigneeAgentId: body.assigneeAgentId === null ? null : String(body.assigneeAgentId) }),
      ...(body.blockedBy !== undefined && { blockedBy: body.blockedBy }),
      ...(body.priority !== undefined && { priority: Number(body.priority) }),
      ...(body.status !== undefined && { status: String(body.status) }),
      ...(body.labels !== undefined && { labels: body.labels }),
      ...(body.taskType !== undefined && { taskType: String(body.taskType) }),
      ...(body.externalRef !== undefined && { externalRef: String(body.externalRef) }),
      ...(body.externalProjectRef !== undefined && { externalProjectRef: String(body.externalProjectRef) }),
      ...(body.acceptanceCriteria !== undefined && { acceptanceCriteria: body.acceptanceCriteria }),
      ...(body.handoffDoc !== undefined && { handoffDoc: String(body.handoffDoc) }),
      ...(body.prUrl !== undefined && { prUrl: String(body.prUrl) }),
      // TRDD-v2 alignment fields (parity with the Next.js route + Task schema).
      ...(body.severity !== undefined && { severity: String(body.severity) }),
      ...(body.effort !== undefined && { effort: String(body.effort) }),
      ...(body.parentTask !== undefined && { parentTask: String(body.parentTask) }),
      ...(body.npt !== undefined && { npt: body.npt }),
      ...(body.eht !== undefined && { eht: body.eht }),
      ...(body.supersedes !== undefined && { supersedes: body.supersedes }),
      ...(body.relevantRules !== undefined && { relevantRules: body.relevantRules }),
      ...(body.releaseVia !== undefined && { releaseVia: String(body.releaseVia) }),
      // TRDD-v2 evidence + new fields (TRDD-95d23f3b) — full parity with the Next.js POST.
      ...(body.reviewResult !== undefined && { reviewResult: String(body.reviewResult) }),
      ...(body.supersededBy !== undefined && { supersededBy: body.supersededBy }),
      ...(body.implementationCommits !== undefined && { implementationCommits: body.implementationCommits }),
      ...(body.lastTestResult !== undefined && { lastTestResult: String(body.lastTestResult) }),
      ...(body.publishedVersion !== undefined && { publishedVersion: String(body.publishedVersion) }),
      ...(body.liveSince !== undefined && { liveSince: String(body.liveSince) }),
      ...(body.attachments !== undefined && { attachments: body.attachments }),
      ...(body.dueDate !== undefined && { dueDate: String(body.dueDate) }),
      requestingAgentId: auth.agentId,
      // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
      authContext: buildAuthContext(auth),
    }
    sendServiceResult(res, await createTeamTask(params.id, safeParams as any))
  }},
  // Kanban config routes
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)\/kanban-config$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await getKanbanConfig(params.id, auth.agentId, buildAuthContext(auth)))
  }},
  { method: 'PUT', pattern: /^\/api\/teams\/([^/]+)\/kanban-config$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    if (!body.columns || !Array.isArray(body.columns)) {
      sendJson(res, 400, { error: 'columns array is required' })
      return
    }
    // Validate that every element has the required KanbanColumnConfig fields with correct types
    const isValidColumns = (body.columns as unknown[]).every(
      (col) =>
        col !== null &&
        typeof col === 'object' &&
        typeof (col as Record<string, unknown>).id === 'string' &&
        typeof (col as Record<string, unknown>).label === 'string' &&
        typeof (col as Record<string, unknown>).color === 'string' &&
        ((col as Record<string, unknown>).icon === undefined ||
          typeof (col as Record<string, unknown>).icon === 'string') &&
        // roles? is the optional per-column governance-title gate (14-stage parity):
        // undefined, or an array of title strings.
        ((col as Record<string, unknown>).roles === undefined ||
          (Array.isArray((col as Record<string, unknown>).roles) &&
            ((col as Record<string, unknown>).roles as unknown[]).every(r => typeof r === 'string')))
    )
    if (!isValidColumns) {
      sendJson(res, 400, { error: 'Each column must have string fields: id, label, color (icon and roles are optional; roles is a string array)' })
      return
    }
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await setKanbanConfig(params.id, body.columns as KanbanColumnConfig[], auth.agentId, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)\/documents\/([^/]+)$/, paramNames: ['id', 'docId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, getTeamDocument(params.id, params.docId, requestingAgentId, buildAuthContext(auth)))
  }},
  { method: 'PUT', pattern: /^\/api\/teams\/([^/]+)\/documents\/([^/]+)$/, paramNames: ['id', 'docId'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await updateTeamDocument(params.id, params.docId, { ...body, requestingAgentId, authContext: buildAuthContext(auth) }))
  }},
  { method: 'DELETE', pattern: /^\/api\/teams\/([^/]+)\/documents\/([^/]+)$/, paramNames: ['id', 'docId'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await deleteTeamDocument(params.id, params.docId, requestingAgentId, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)\/documents$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, listTeamDocuments(params.id, requestingAgentId, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/teams\/([^/]+)\/documents$/, paramNames: ['id'], handler: async (req, res, params) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, await createTeamDocument(params.id, { ...body, requestingAgentId, authContext: buildAuthContext(auth) }))
  }},
  // Chief-of-Staff assignment/removal -- mirrors app/api/teams/[id]/chief-of-staff/route.ts
  { method: 'POST', pattern: /^\/api\/teams\/([^/]+)\/chief-of-staff$/, paramNames: ['id'], handler: async (req, res, params) => {
    const teamId = params.id
    if (!isValidUuid(teamId)) {
      sendJson(res, 400, { error: 'Invalid team ID format' })
      return
    }
    // TRDD-A50RC5G8: this handler REIMPLEMENTS app/api/teams/[id]/chief-of-staff/route.ts, and
    // the password alone is not an identity — it used to be the only gate, so any authenticated
    // agent of any title holding the password could chair a team, and the chair field now decides
    // every chief-of-staff grant in lib/authorization.ts. Mirror the full-mode decision exactly:
    // an AGENT needs authorize('manage-team') (MANAGER only) and may not install itself; the human
    // owner (no agentId) keeps the password path. The check sits BEFORE the password block so an
    // unauthorized agent can neither probe the password nor touch the per-team rate limiter.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    const { agentId: cosAgentId, password } = body || {}

    const authz = authorize(auth, 'manage-team')
    if (!authz.allowed) {
      sendJson(res, 403, { error: authz.reason ?? 'Forbidden' })
      return
    }
    // Self-assign ban (CORE, ai-maestro#69): an agent may not seize the sole team gateway.
    if (auth.agentId && cosAgentId && cosAgentId === auth.agentId) {
      sendJson(res, 403, { error: 'An agent cannot assign itself as Chief-of-Staff' })
      return
    }

    // Human owner only: an agent authenticates by AID and never faces a password gate (R32).
    if (!auth.agentId) {
      if (!password || typeof password !== 'string') {
        sendJson(res, 400, { error: 'Governance password is required' })
        return
      }

      const config = loadGovernance()
      if (!config.passwordHash) {
        sendJson(res, 400, { error: 'Governance password not set' })
        return
      }

      // Rate limit per-team to prevent brute-force attacks on one team from blocking others.
      // Use atomic checkAndRecordAttempt to eliminate TOCTOU window between check and record.
      const rateLimitKey = `governance-cos-auth:${teamId}`
      const rateCheck = checkAndRecordAttempt(rateLimitKey)
      if (!rateCheck.allowed) {
        sendJson(res, 429, { error: `Too many failed password attempts. Try again in ${Math.ceil(rateCheck.retryAfterMs / 1000)}s` })
        return
      }

      if (!(await verifyPassword(password))) {
        sendJson(res, 401, { error: 'Invalid governance password' })
        return
      }
      resetRateLimit(rateLimitKey)
    }

    const team = getTeam(teamId)
    if (!team) {
      sendJson(res, 404, { error: 'Team not found' })
      return
    }

    const managerId = getManagerId()

    try {
      if (cosAgentId === null) {
        // Capture old COS id before updateTeam clears it
        const oldCosId = team.chiefOfStaffId
        // Remove COS — team stays closed (governance simplification: all teams are closed)
        const updated = await updateTeam(teamId, { chiefOfStaffId: null }, managerId)

        // Auto-reject pending configure-agent requests from the removed COS (11a safeguard)
        if (oldCosId) {
          try {
            const { loadGovernanceRequests: loadGovReqs, rejectGovernanceRequest: rejectGovReq } = await import('@/lib/governance-request-registry')
            const file = loadGovReqs()
            const pendingFromCOS = file.requests.filter((r: { type: string; status: string; requestedBy: string }) =>
              r.type === 'configure-agent' && r.status === 'pending' && r.requestedBy === oldCosId
            )
            for (const govReq of pendingFromCOS) {
              await rejectGovReq(govReq.id, managerId || 'system', `COS role revoked for team '${team.name}'`)
            }
            if (pendingFromCOS.length > 0) {
              console.log(`[governance] Auto-rejected ${pendingFromCOS.length} pending config request(s) from removed COS ${oldCosId}`)
            }
          } catch (err) {
            console.warn('[governance] Failed to auto-reject pending config requests:', err instanceof Error ? err.message : err)
          }
        }

        // ChangeTitle handles: registry + role-plugin cleanup (only if no longer COS anywhere)
        // SCEN-001 fix (2026-04-13): Gate 0 requires authContext.
        if (oldCosId && !isChiefOfStaffAnywhere(oldCosId)) {
          try {
            const { ChangeTitle } = await import('@/services/element-management-service')
            await ChangeTitle(oldCosId, null, { authContext: { isSystemOwner: true as const } })
          } catch (err) {
            console.warn('[governance] Failed ChangeTitle on COS removal:', err instanceof Error ? err.message : err)
          }
        }

        sendJson(res, 200, { success: true, team: updated })
        return
      }

      if (typeof cosAgentId !== 'string' || !cosAgentId.trim()) {
        sendJson(res, 400, { error: 'agentId must be a non-empty string or null' })
        return
      }

      // Validate UUID format before registry lookup (mirrors Next.js route)
      if (!isValidUuid(cosAgentId)) {
        sendJson(res, 400, { error: 'Invalid agent ID format' })
        return
      }

      const agent = getAgent(cosAgentId)
      if (!agent) {
        sendJson(res, 404, { error: `Agent '${cosAgentId}' not found` })
        return
      }

      // Assign COS -- auto-upgrade team to closed (R1.3); validateTeamMutation auto-adds COS to agentIds (R4.6)
      const updated = await updateTeam(teamId, { chiefOfStaffId: cosAgentId, type: 'closed' }, managerId)

      // ChangeTitle handles: registry write + role-plugin sync
      // SCEN-001 fix (2026-04-13): Gate 0 requires authContext.
      try {
        const { ChangeTitle } = await import('@/services/element-management-service')
        await ChangeTitle(cosAgentId, 'chief-of-staff', { authContext: { isSystemOwner: true as const } })
      } catch (err) {
        console.warn('[governance] Failed ChangeTitle for COS:', err instanceof Error ? err.message : err)
      }

      sendJson(res, 200, { success: true, team: updated, chiefOfStaffName: agent.name })
    } catch (error) {
      // TeamValidationException carries the correct HTTP status code from business rule validation
      if (error instanceof TeamValidationException) {
        sendJson(res, error.code, { error: error.message })
        return
      }
      console.error('Failed to set chief-of-staff:', error)
      sendJson(res, 500, { error: error instanceof Error ? error.message : 'Failed to set chief-of-staff' })
    }
  }},
  // Orchestrator slot set/clear -- mirrors app/api/teams/[id]/orchestrator/route.ts.
  // (TRDD-f9f71e4a option b.) The headless router has NO sudo layer (sudo is Node-only,
  // Next.js-route-only), so the USER/web-UI factor here is the verified session cookie
  // (authContext.isSystemOwner). The AGENT factor is AID + title: MANAGER or this team's
  // own CHIEF-OF-STAFF (R32 — agents authorize by title, never sudo). The service layer
  // enforces in-team eligibility + applies the orchestrator title via ChangeTitle.
  // These two patterns are anchored ($) and so are mutually exclusive with the bare
  // /api/teams/[id] routes below; first-match order is not load-bearing here.
  { method: 'PUT', pattern: /^\/api\/teams\/([^/]+)\/orchestrator$/, paramNames: ['id'], handler: async (req, res, params) => {
    const teamId = params.id
    if (!isValidUuid(teamId)) {
      sendJson(res, 400, { error: 'Invalid team ID format' })
      return
    }
    const body = await readJsonBody(req).catch(() => null)
    const orchestratorId: unknown = body?.orchestratorId
    if (orchestratorId !== null && (typeof orchestratorId !== 'string' || !isValidUuid(orchestratorId))) {
      sendJson(res, 400, { error: 'orchestratorId must be a team-member agent UUID or null' })
      return
    }
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    // Agent path → MANAGER or own-team COS only. System-owner session passes.
    if (auth.agentId && !(isManager(auth.agentId) || isChiefOfStaff(auth.agentId, teamId))) {
      sendJson(res, 403, { error: 'Access denied: only the MANAGER or this team’s Chief-of-Staff may change the orchestrator slot.' })
      return
    }
    sendServiceResult(res, await setTeamOrchestrator(teamId, orchestratorId as string | null, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/teams\/([^/]+)\/orchestrator$/, paramNames: ['id'], handler: async (req, res, params) => {
    const teamId = params.id
    if (!isValidUuid(teamId)) {
      sendJson(res, 400, { error: 'Invalid team ID format' })
      return
    }
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    if (auth.agentId && !(isManager(auth.agentId) || isChiefOfStaff(auth.agentId, teamId))) {
      sendJson(res, 403, { error: 'Access denied: only the MANAGER or this team’s Chief-of-Staff may change the orchestrator slot.' })
      return
    }
    sendServiceResult(res, await setTeamOrchestrator(teamId, null, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/teams\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // LIB2-CRIT-02 (2026-05-06): forward AuthContext.
    sendServiceResult(res, getTeamById(params.id, requestingAgentId, buildAuthContext(auth)))
  }},
  { method: 'PUT', pattern: /^\/api\/teams\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // SECURITY (governance audit, 2026-07-14 — headless-parity RBAC bypass):
    // this handler authenticated the caller and then called updateTeamById()
    // directly. Its ONLY authorization was updateTeamById → checkTeamAccess,
    // which admits ANY team MEMBER — so in headless a non-MANAGER member could
    // PUT /api/teams/<own-team> to rename it, add/remove members, or relink
    // team.githubProject (redirecting where the kanban gh CLI files issues). The
    // body was a raw rest-spread {...body} with NO zod .strict(), so a member
    // could also inject {"blocked":false} (clearing the manager-gated freeze) or
    // {"id":…}.
    //
    // The Next.js twin (app/api/teams/[id]/route.ts) gates the SAME route with
    // requireSudoToken → authorize('manage-team') (MANAGER-only for an agent
    // caller), a zod .strict() schema (unknown keys rejected), stripping of
    // type/chiefOfStaffId/orchestratorId, and the ChangeTeam auto-title
    // transitions on membership change. The full-mode route's own comment
    // documents that WITHOUT that gate the request "falls straight through to
    // updateTeamById → checkTeamAccess — which authorizes ANY team MEMBER … an
    // RBAC bypass." Headless was exactly that bypass.
    //
    // Same class and same fix as the mint-MANAGER / governance-password handlers:
    // forward through the ONE hardened Next.js handler so its full gate stack runs
    // in headless too. This route is classed strict in security-registry.json, so
    // an X-Sudo-Token rides along via forwardAuthHeaders for the privileged-field /
    // system-owner path — exactly as the strict /api/trdd/* and /portfolio
    // handlers already forward. Do NOT "simplify" this back into a direct
    // updateTeamById() call: that IS the bypass.
    const mod = await import('@/app/api/teams/[id]/route')
    await delegateNextRoute(req, res, mod.PUT as NextRouteHandler,
      `/api/teams/${params.id}`, { method: 'PUT', params: { id: params.id }, withBody: true })
  }},
  { method: 'DELETE', pattern: /^\/api\/teams\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const body = await readJsonBody(req).catch(() => ({}))
    const { DeleteTeam } = await import('@/services/element-management-service')
    const delResult = await DeleteTeam(params.id, {
      // TRDD-2GFGK1QZ: buildAuthContext(auth) is the ONE place the isSystemOwner flip lives
      // (lib/agent-auth.ts:401). The hand-built literal this replaced asserted
      // isSystemOwner: !auth.agentId — the FLAG-OFF meaning — which under the
      // user-authority model (R36/R37) hands system-owner to ANY signed-in user, and
      // gate0Auth short-circuits on that flag BEFORE authorize() is reached. The
      // full-mode twin already did this (app/api/teams/[id]/route.ts:264).
      authContext: buildAuthContext(auth),
      password: body?.password,
    })
    sendServiceResult(res, delResult.success
      ? { data: { success: true }, status: 200 }
      : { error: delResult.error || 'Delete failed', status: delResult.error?.includes('not found') ? 404 : 403 })
  }},
  { method: 'GET', pattern: /^\/api\/teams$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, listAllTeams())
  }},
  { method: 'POST', pattern: /^\/api\/teams$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const requestingAgentId = auth.agentId
    // M5 (audit mirror): thread the verified AuthContext into createNewTeam so
    // the R28 portfolio check (#3) runs in headless exactly as it does on the
    // Next.js route. Headless was the lone outlier among ~20 handlers that pass
    // authContext; without it R28 is silently bypassed if the title gate is
    // ever loosened to admit delegated create_team mandates. This does NOT
    // change R40/create_team enforcement logic (owned by createNewTeam).
    sendServiceResult(res, await createNewTeam({ ...body, requestingAgentId, authContext: buildAuthContext(auth) }))
  }},

  // =========================================================================
  // Groups  -- mirrors app/api/groups/ routes
  // =========================================================================
  // Parameterized routes first so /api/groups/[id]/* matches before /api/groups
  // SVC2-MAJ-07/08 fix (2026-05-06): every group mutation now requires an
  // authenticated caller AND forwards the AuthContext to the service so
  // mutation ACL + per-sender rate limit can run.
  { method: 'POST', pattern: /^\/api\/groups\/([^/]+)\/notify$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    if (!body?.message || typeof body.message !== 'string') {
      sendJson(res, 400, { error: 'message is required' })
      return
    }
    sendServiceResult(res, await notifyGroupSubscribers(params.id, body.message, body.priority, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/groups\/([^/]+)\/subscribe$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await subscribeAgent(params.id, body?.agentId, buildAuthContext(auth)))
  }},
  { method: 'POST', pattern: /^\/api\/groups\/([^/]+)\/unsubscribe$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, await unsubscribeAgent(params.id, body?.agentId, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/groups\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, getGroupById(params.id))
  }},
  { method: 'PUT', pattern: /^\/api\/groups\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req) ?? {}
    sendServiceResult(res, await updateGroupById(params.id, body, buildAuthContext(auth)))
  }},
  { method: 'DELETE', pattern: /^\/api\/groups\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, await deleteGroupById(params.id, buildAuthContext(auth)))
  }},
  { method: 'GET', pattern: /^\/api\/groups$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, listAllGroups())
  }},
  { method: 'POST', pattern: /^\/api\/groups$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req) ?? {}
    sendServiceResult(res, await createNewGroup(body, buildAuthContext(auth)))
  }},

  // =========================================================================
  // Webhooks
  // =========================================================================
  { method: 'POST', pattern: /^\/api\/webhooks\/([^/]+)\/test$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/webhooks/[id]/test/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await testWebhookById(params.id))
  }},
  { method: 'GET', pattern: /^\/api\/webhooks\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, getWebhookById(params.id))
  }},
  { method: 'DELETE', pattern: /^\/api\/webhooks\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    sendServiceResult(res, deleteWebhookById(params.id, auth.agentId))
  }},
  { method: 'GET', pattern: /^\/api\/webhooks$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, listAllWebhooks())
  }},
  { method: 'POST', pattern: /^\/api\/webhooks$/, paramNames: [], handler: async (req, res) => {
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, createNewWebhook(body, auth.agentId))
  }},

  // =========================================================================
  // Domains
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/domains\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, getDomainById(params.id))
  }},
  { method: 'PATCH', pattern: /^\/api\/domains\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/domains/[id]/route.ts PATCH (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    sendServiceResult(res, updateDomainById(params.id, body))
  }},
  { method: 'DELETE', pattern: /^\/api\/domains\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    // TRDD-BZW1QAZ5: mirror app/api/domains/[id]/route.ts DELETE (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, deleteDomainById(params.id))
  }},
  { method: 'GET', pattern: /^\/api\/domains$/, paramNames: [], handler: async (_req, res) => {
    sendServiceResult(res, listAllDomains())
  }},
  { method: 'POST', pattern: /^\/api\/domains$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    sendServiceResult(res, createNewDomain(body))
  }},

  // =========================================================================
  // Marketplace
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/marketplace\/skills\/([^/]+)$/, paramNames: ['id'], handler: async (_req, res, params) => {
    sendServiceResult(res, await getMarketplaceSkillById(params.id))
  }},
  { method: 'GET', pattern: /^\/api\/marketplace\/skills$/, paramNames: [], handler: async (_req, res, _params, query) => {
    // Construct typed SkillSearchParams from raw query instead of casting to any
    const searchParams: import('@/types/marketplace').SkillSearchParams = {
      marketplace: query.marketplace || undefined,
      plugin: query.plugin || undefined,
      category: query.category || undefined,
      search: query.search || undefined,
      includeContent: query.includeContent === 'true',
    }
    sendServiceResult(res, await listMarketplaceSkills(searchParams))
  }},

  // =========================================================================
  // Help
  // =========================================================================
  // Forwarded to the Next route, never reimplemented: the copies here ran with NO handler-level
  // authentication, and DELETE passed a hard-coded `{ isSystemOwner: true }` to DeleteAgent, so in
  // headless mode the caller's identity never reached the delete pipeline. One handler, one gate.
  { method: 'GET', pattern: /^\/api\/help\/agent$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/help/agent/route')
    await delegateNextRoute(req, res, mod.GET as unknown as NextRouteHandler, '/api/help/agent', { method: 'GET' })
  }},
  { method: 'POST', pattern: /^\/api\/help\/agent$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/help/agent/route')
    await delegateNextRoute(req, res, mod.POST as unknown as NextRouteHandler, '/api/help/agent', { method: 'POST' })
  }},
  { method: 'DELETE', pattern: /^\/api\/help\/agent$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/help/agent/route')
    await delegateNextRoute(req, res, mod.DELETE as unknown as NextRouteHandler, '/api/help/agent', { method: 'DELETE' })
  }},

  // =========================================================================
  // Creation Helper (Haephestos)
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/agents\/creation-helper\/response$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: the creation helper is the owner's wizard; mirror the owner-only gate of raw-materials / chat.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    sendServiceResult(res, await captureCreationHelperResponse())
  }},
  { method: 'POST', pattern: /^\/api\/agents\/creation-helper\/raw-materials$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/creation-helper/raw-materials/route.ts POST (enforceSystemOwner).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const body = await readJsonBody(req)
    const { writeFile, mkdir } = await import('fs/promises')
    const { join } = await import('path')
    const { homedir } = await import('os')
    const stateDir = join(homedir(), 'agents', 'haephestos')
    const stateFile = join(stateDir, 'raw-materials-state.json')
    try {
      const state = {
        personaName: body?.personaName || '',
        avatarUrl: body?.avatarUrl || '',
        avatarIndex: body?.avatarIndex ?? -1,
        uploadedFiles: body?.uploadedFiles || [],
        updatedAt: new Date().toISOString(),
      }
      await mkdir(stateDir, { recursive: true })
      await writeFile(stateFile, JSON.stringify(state, null, 2), 'utf-8')
      sendJson(res, 200, { ok: true })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},
  { method: 'GET', pattern: /^\/api\/agents\/creation-helper\/raw-materials$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/creation-helper/raw-materials/route.ts GET (enforceSystemOwner), same as the POST above.
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    if (!buildAuthContext(auth).isSystemOwner) { sendJson(res, 403, { error: 'Forbidden — system owner only' }); return }
    const { readFile } = await import('fs/promises')
    const { join } = await import('path')
    const { homedir } = await import('os')
    const stateFile = join(homedir(), 'agents', 'haephestos', 'raw-materials-state.json')
    try {
      const content = await readFile(stateFile, 'utf-8')
      sendJson(res, 200, JSON.parse(content))
    } catch {
      sendJson(res, 200, { personaName: '', avatarUrl: '', avatarIndex: -1, uploadedFiles: [], updatedAt: null })
    }
  }},

  // =========================================================================
  // Role Plugins
  // =========================================================================
  { method: 'POST', pattern: /^\/api\/agents\/role-plugins$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    if (!body.tomlContent || typeof body.tomlContent !== 'string') return sendJson(res, 400, { error: 'tomlContent is required and must be a string' })
    try {
      const result = await generatePluginFromToml(body.tomlContent, body.agentDescription)
      sendJson(res, 200, { success: true, pluginName: result.pluginName, pluginDir: result.pluginDir, mainAgentName: result.mainAgentName })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},
  { method: 'POST', pattern: /^\/api\/agents\/role-plugins\/install$/, paramNames: [], handler: async (req, res) => {
    // SF2 drift-fix — mirror app/api/agents/role-plugins/install/route.ts POST, which is
    // classed strict and gates via requireSudoToken('POST', '/api/agents/role-plugins/install')
    // + requireAuth. For an agent that resolves to authorize(auth, 'manage-skills')
    // (MANAGER-only here — the route has no path target); a system-owner session passes.
    // Without this, a forged structural bearer could install a plugin into an arbitrary
    // agentDir with no auth at all.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'manage-skills')
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to install role-plugins' })
      return
    }
    const body = await readJsonBody(req)
    if (!body.pluginName || !body.agentDir) return sendJson(res, 400, { error: 'pluginName and agentDir are required' })
    try {
      // Auto-detect marketplace: use explicit body param, or look up predefined defaults
      const predefined = PREDEFINED_ROLE_PLUGINS[body.pluginName]
      const marketplace = body.marketplaceName || predefined?.marketplace || undefined
      // NOTE: installPluginLocally is marked @deprecated in favor of InstallElement(),
      // but InstallElement's G09 guard rejects predefined role-plugins (forces ChangeTitle()
      // path). This endpoint is specifically the low-level install surface for role-plugins
      // without a title change, so installPluginLocally is the correct helper here.
      await installPluginLocally(body.pluginName, body.agentDir, marketplace)
      sendJson(res, 200, { success: true })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},
  { method: 'DELETE', pattern: /^\/api\/agents\/role-plugins\/install$/, paramNames: [], handler: async (req, res) => {
    // SF2 drift-fix — mirror app/api/agents/role-plugins/install/route.ts DELETE, which is
    // classed strict and gates via requireSudoToken('DELETE', '/api/agents/role-plugins/install')
    // + requireAuth. For an agent that resolves to authorize(auth, 'manage-skills')
    // (MANAGER-only here — no path target); a system-owner session passes. Without this, a
    // forged structural bearer could uninstall a plugin from an arbitrary agentDir.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    const decision = authorize(auth, 'manage-skills')
    if (!decision.allowed) {
      sendJson(res, 403, { error: decision.reason || 'Not authorized to uninstall role-plugins' })
      return
    }
    const body = await readJsonBody(req)
    if (!body.pluginName || !body.agentDir) return sendJson(res, 400, { error: 'pluginName and agentDir are required' })
    // R17.14 (governance audit, 2026-07-14): the core ai-maestro-plugin can NEVER be
    // uninstalled via the API, in EITHER serving mode. Full mode enforces this in
    // ChangePlugin G01b (element-management-service.ts). This handler deliberately
    // bypasses ChangePlugin and calls uninstallPluginLocally directly (the low-level
    // role-plugin surface), so G01b never ran here — an authorized MANAGER in headless
    // could uninstall the core plugin and strip its key, defeating R17. Mirror G01b's
    // specific check at THIS surface, not in uninstallPluginLocally: that helper is also
    // called by ChangeClient (R18), which legitimately uninstalls the old-client core
    // plugin while re-emitting it for the new client. An unconditional block in the helper
    // would break client conversion. The invariant belongs to the "uninstall this plugin"
    // INTENT, which is this route — exactly where full mode places it.
    if (isCorePlugin(body.pluginName, body.marketplaceName)) {
      sendJson(res, 400, { error: 'The ai-maestro-plugin is a core system plugin and cannot be uninstalled (R17.14)' })
      return
    }
    try {
      // marketplaceName is optional — defaults to the local role-plugins marketplace
      await uninstallPluginLocally(body.pluginName, body.agentDir, body.marketplaceName)
      sendJson(res, 200, { success: true })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},

  // Sync default role plugins from GitHub into local marketplace
  { method: 'POST', pattern: /^\/api\/agents\/role-plugins\/sync-defaults$/, paramNames: [], handler: async (req, res) => {
    // TRDD-DQVPODKW item 10 — mirrors the Next route's enforceSystemOwner. The
    // service runs with implicit system authority (forges isSystemOwner into
    // DeleteMarketplace, rewrites global + every agent's settings), so an agent
    // token must not reach it.
    //
    // `buildAuthContext(auth).isSystemOwner`, NOT `!auth.agentId`: under the
    // R36/R37 user-authority model a logged-in NON-maestro web user has no
    // agentId and is still NOT the system owner — the bare-agentId check would
    // grant exactly the caller enforceSystemOwner refuses. The adversarial
    // review caught this (a proxy read: !agentId standing in for isSystemOwner);
    // note the same proxy shape is the file's pre-existing idiom elsewhere
    // (e.g. the DeleteTeam handler) — a systemic gap, not fixed here.
    const auth = authenticateAgent(
      getHeader(req, 'Authorization'),
      getHeader(req, 'X-Agent-Id'),
      getHeader(req, 'Cookie')
    )
    if (auth.error) {
      sendJson(res, auth.status || 401, { error: auth.error })
      return
    }
    if (!buildAuthContext(auth).isSystemOwner) {
      sendJson(res, 403, { error: 'Forbidden — system owner only' })
      return
    }
    const url = new URL(req.url || '/', `http://${getHeader(req, 'host') || 'localhost'}`)
    const force = url.searchParams.get('force') === 'true'
    try {
      const result = await syncDefaultRolePlugins(force)
      sendJson(res, 200, { success: true, ...result })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},

  // Title → required role-plugin lookup
  // Role-plugin status: list agents with their installed role-plugins
  { method: 'GET', pattern: /^\/api\/agents\/role-plugins\/status$/, paramNames: [], handler: async (req, res) => {
    // SECURITY (headless parity with app/api/agents/role-plugins/status/route.ts's
    // authenticateFromRequest): this enumerates EVERY agent's name, governanceTitle,
    // absolute workingDirectory and role-plugin state, so verify identity before responding.
    // authenticateAgent is the real crypto verifier (the credential-shape prefilter is not).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const { existsSync, readFileSync } = await import('fs')
    const { join } = await import('path')
    const { homedir } = await import('os')
    const { loadAgents } = await import('@/lib/agent-registry')
    const { PREDEFINED_ROLE_PLUGINS } = await import('@/services/element-management-service')

    const HOME = homedir()
    const ROLE_PLUGIN_NAMES = new Set(Object.keys(PREDEFINED_ROLE_PLUGINS))

    const readJsonSafe = (p: string) => {
      try { return existsSync(p) ? JSON.parse(readFileSync(p, 'utf-8')) : null } catch { return null }
    }

    const findRolePlugins = (settingsPath: string) => {
      const data = readJsonSafe(settingsPath)
      if (!data?.enabledPlugins) return []
      const results: { name: string; marketplace: string; enabled: boolean; pluginKey: string }[] = []
      for (const [key, enabled] of Object.entries(data.enabledPlugins as Record<string, boolean>)) {
        const at = key.indexOf('@')
        if (at === -1) continue
        const pluginName = key.substring(0, at)
        if (ROLE_PLUGIN_NAMES.has(pluginName)) {
          results.push({ name: pluginName, marketplace: key.substring(at + 1), enabled: !!enabled, pluginKey: key })
        }
      }
      return results
    }

    const url = new URL(req.url || '/', `http://${getHeader(req, 'host') || 'localhost'}`)
    const filterParam = url.searchParams.get('filter')
    const pluginParam = url.searchParams.get('plugin')
    const agentIdParam = url.searchParams.get('agentId')

    // Safe case-insensitive substring match instead of a user-controlled RegExp
    // (ReDoS prevention) — mirrors app/api/agents/role-plugins/status/route.ts.
    const filterLower = filterParam ? filterParam.toLowerCase() : null

    const userScopePlugins = findRolePlugins(join(HOME, '.claude', 'settings.json'))
    const agents = loadAgents()
    const results: unknown[] = []

    for (const agent of agents) {
      if (agentIdParam && agent.id !== agentIdParam) continue
      const warnings: string[] = []
      let rolePlugin: { name: string; marketplace: string; enabled: boolean; scope: string; pluginKey: string } | null = null

      const workDir = agent.workingDirectory || agent.sessions?.[0]?.workingDirectory
      if (workDir) {
        const localPlugins = findRolePlugins(join(workDir, '.claude', 'settings.local.json'))
        if (localPlugins.length > 1) warnings.push(`Multiple role-plugins: ${localPlugins.map(p => p.name).join(', ')}`)
        if (localPlugins.length > 0) rolePlugin = { ...localPlugins[0], scope: 'local' }
      }

      for (const up of userScopePlugins) {
        warnings.push(`SECURITY: "${up.name}" at USER scope`)
        if (!rolePlugin) rolePlugin = { ...up, scope: 'user' }
      }

      const info = {
        agentId: agent.id, name: agent.name, label: agent.label || null,
        governanceTitle: agent.governanceTitle || null, workingDirectory: workDir || null,
        rolePlugin, warnings,
      }

      if (filterLower && !`${agent.name} ${agent.label || ''} ${rolePlugin?.name || ''}`.toLowerCase().includes(filterLower)) continue
      if (pluginParam && rolePlugin?.name !== pluginParam) continue
      results.push(info)
    }

    const summary = {
      total: results.length,
      withPlugin: results.filter((r: any) => r.rolePlugin !== null).length,
      withoutPlugin: results.filter((r: any) => r.rolePlugin === null).length,
      userScopeWarnings: userScopePlugins.length,
    }

    sendJson(res, 200, { agents: results, summary })
  }},

  { method: 'GET', pattern: /^\/api\/agents\/role-plugins\/required$/, paramNames: [], handler: async (req, res) => {
    const url = new URL(req.url || '/', `http://${getHeader(req, 'host') || 'localhost'}`)
    const title = url.searchParams.get('title')
    if (!title) return sendJson(res, 400, { error: 'title parameter required' })
    const { getRequiredPluginForTitle } = await import('@/services/role-plugin-service')
    const required = getRequiredPluginForTitle(title)
    sendJson(res, 200, { title, requiredPlugin: required })
  }},

  // Create agent from TOML (single endpoint: generate + create folder + install)
  // Unified persona creation — used by both wizard and Haephestos
  { method: 'POST', pattern: /^\/api\/agents\/create-persona$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/create-persona/route.ts (authorize 'create-agent' = MANAGER/COS).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const personaAuthz = authorize(auth, 'create-agent')
    if (!personaAuthz.allowed) { sendJson(res, 403, { error: personaAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    if (!body.personaName || typeof body.personaName !== 'string') return sendJson(res, 400, { error: 'personaName is required' })
    if (!body.tomlContent && !body.pluginName) return sendJson(res, 400, { error: 'Either tomlContent or pluginName is required' })
    if (body.tomlContent && body.pluginName) return sendJson(res, 400, { error: 'Provide either tomlContent or pluginName, not both' })
    try {
      const result = await createPersona({
        personaName: body.personaName,
        tomlContent: body.tomlContent,
        pluginName: body.pluginName,
        marketplaceName: body.marketplaceName,
        agentDescription: body.agentDescription,
      })
      sendJson(res, 200, { success: true, ...result })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},

  // Legacy endpoint — delegates to createPersona
  { method: 'POST', pattern: /^\/api\/agents\/create-from-toml$/, paramNames: [], handler: async (req, res) => {
    // TRDD-BZW1QAZ5: mirror app/api/agents/create-from-toml/route.ts (authorize 'create-agent' = MANAGER/COS).
    const auth = authenticateAgent(getHeader(req, 'Authorization'), getHeader(req, 'X-Agent-Id'), getHeader(req, 'Cookie'))
    if (auth.error) { sendJson(res, auth.status || 401, { error: auth.error }); return }
    const tomlAuthz = authorize(auth, 'create-agent')
    if (!tomlAuthz.allowed) { sendJson(res, 403, { error: tomlAuthz.reason || 'Forbidden' }); return }
    const body = await readJsonBody(req)
    if (!body.tomlContent || typeof body.tomlContent !== 'string') return sendJson(res, 400, { error: 'tomlContent is required' })
    if (!body.personaName || typeof body.personaName !== 'string') return sendJson(res, 400, { error: 'personaName is required' })
    try {
      const result = await createPersona({
        personaName: body.personaName,
        tomlContent: body.tomlContent,
        agentDescription: body.agentDescription,
      })
      sendJson(res, 200, { success: true, personaName: result.personaName, agentDir: result.agentDir, pluginName: result.pluginName, pluginDir: result.agentDir, mainAgentName: result.mainAgentName })
    } catch (e) { sendJson(res, 500, { error: String(e) }) }
  }},

  // =========================================================================
  // Plugin Builder
  // =========================================================================
  // TRDD-R268J32X — ALL FOUR plugin-builder handlers were hand-rolled twins with NO guard of any
  // kind, while their Next routes carry three DIFFERENT policies between them. Enumerated rather
  // than found one at a time, which is the only reason the set was seen as a set:
  //
  //   build       Next: enforceAuth                          headless: none
  //   builds/:id  Next: enforceAuth (added earlier TODAY)    headless: none  ← took `_req`
  //   scan-repo   Next: enforceAuth + validateExternalUrl    headless: none, AND no SSRF guard —
  //               `validateExternalUrl` appears ZERO times in this whole file, so the "reject
  //               non-HTTPS, localhost and private IP targets" check existed only on the Next
  //               side while `scanRepo` runs `git clone` on the supplied URL
  //   push        Next: enforceSystemOwner                   headless: none — and this is the one
  //               that writes to GitHub under the owner's `gh` identity
  //
  // `builds/:id` is the pointed one: its Next half was fixed earlier in this same session and its
  // headless twin was never checked, so that fix shipped half-applied for hours. Enumerating the
  // subtree is what caught it; reading routes one at a time is what missed it.
  //
  // DELEGATED, not re-guarded. Re-implementing four different policies (plus an SSRF check) in a
  // second file is precisely the drift that produced this, and `delegateNextRoute` — which
  // forwards the caller's real credentials via `forwardAuthHeaders` — already exists for it.
  { method: 'POST', pattern: /^\/api\/plugin-builder\/build$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/plugin-builder/build/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/plugin-builder/build', { method: 'POST', withBody: true })
  }},
  { method: 'GET', pattern: /^\/api\/plugin-builder\/builds\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/plugin-builder/builds/[id]/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler,
      `/api/plugin-builder/builds/${params.id}`, { method: 'GET', params: { id: params.id } })
  }},
  { method: 'POST', pattern: /^\/api\/plugin-builder\/scan-repo$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/plugin-builder/scan-repo/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/plugin-builder/scan-repo', { method: 'POST', withBody: true })
  }},
  { method: 'POST', pattern: /^\/api\/plugin-builder\/push$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/plugin-builder/push/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/plugin-builder/push', { method: 'POST', withBody: true })
  }},

  // =========================================================================
  // Settings: Marketplaces (proxied to Next.js API in full mode, handled here in headless)
  // TODO: Extract to service layer for headless parity — currently imports Next.js route modules
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/settings\/marketplaces$/, paramNames: [], handler: async (_req, res) => {
    // Delegate to the Next.js route handler — in headless mode, import dynamically
    try {
      const mod = await import('@/app/api/settings/marketplaces/route')
      const response = await mod.GET()
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle marketplaces GET' }))
    }
  }},
  { method: 'POST', pattern: /^\/api\/settings\/marketplaces$/, paramNames: [], handler: async (req, res) => {
    try {
      const body = await readJsonBody(req)
      const { NextRequest } = await import('next/server')
      const mod = await import('@/app/api/settings/marketplaces/route')
      const fakeReq = new NextRequest('http://localhost/api/settings/marketplaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const response = await mod.POST(fakeReq)
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle marketplaces POST' }))
    }
  }},

  // =========================================================================
  // Settings: Global Plugins
  // TODO: Extract to service layer for headless parity — currently imports Next.js route modules
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/settings\/global-plugins$/, paramNames: [], handler: async (_req, res) => {
    try {
      const mod = await import('@/app/api/settings/global-plugins/route')
      const response = await mod.GET()
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle global-plugins GET' }))
    }
  }},
  { method: 'POST', pattern: /^\/api\/settings\/global-plugins$/, paramNames: [], handler: async (req, res) => {
    try {
      const body = await readJsonBody(req)
      const { NextRequest } = await import('next/server')
      const mod = await import('@/app/api/settings/global-plugins/route')
      const fakeReq = new NextRequest('http://localhost/api/settings/global-plugins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const response = await mod.POST(fakeReq)
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle global-plugins POST' }))
    }
  }},

  // =========================================================================
  // Settings: Global Elements
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/settings\/global-elements$/, paramNames: [], handler: async (_req, res) => {
    try {
      const mod = await import('@/app/api/settings/global-elements/route')
      const response = await mod.GET()
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle global-elements GET' }))
    }
  }},

  // =========================================================================
  // Settings: Element Content (lazy file read)
  // TODO: Extract to service layer for headless parity — currently imports Next.js route modules
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/settings\/element-content$/, paramNames: [], handler: async (req, res) => {
    try {
      const url = new URL(req.url || '', 'http://localhost')
      const { NextRequest } = await import('next/server')
      const mod = await import('@/app/api/settings/element-content/route')
      const fakeReq = new NextRequest(`http://localhost/api/settings/element-content?path=${url.searchParams.get('path') || ''}`)
      const response = await mod.GET(fakeReq)
      const data = await response.json()
      res.writeHead(response.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle element-content GET' }))
    }
  }},

  // =========================================================================
  // Settings: MCP Server Discovery
  // TODO: Extract to service layer for headless parity — currently imports Next.js route modules
  // =========================================================================
  // TRDD-R268J32X — was a HAND-ROLLED copy of `delegateNextRoute` that forgot the headers. It
  // built its `fakeReq` with only `Content-Type`, so the caller's Authorization / Cookie /
  // X-Agent-Id never reached the real handler and its `enforceAuth(fakeReq)` saw no credentials:
  // a guaranteed 401 for every caller, i.e. this route was DEAD in headless mode.
  //
  // It fails CLOSED, so unlike its neighbours this was a functionality bug rather than a hole —
  // but it is the same root cause and the more instructive one: the helper already existed, thirty
  // handlers already used it, and a second copy was written anyway and got the one detail wrong
  // that the helper exists to get right (`forwardAuthHeaders`).
  { method: 'POST', pattern: /^\/api\/settings\/mcp-discover$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/settings/mcp-discover/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      '/api/settings/mcp-discover', { method: 'POST', withBody: true })
  }},

  // --- Host Tools ---
  { method: 'GET', pattern: /^\/api\/settings\/host-tools$/, paramNames: [], handler: async (_req, res) => {
    try {
      const mod = await import('@/app/api/settings/host-tools/route')
      const result = await mod.GET()
      res.writeHead(result.status, { 'Content-Type': 'application/json' })
      res.end(await result.text())
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle host-tools GET' }))
    }
  }},
  { method: 'POST', pattern: /^\/api\/settings\/host-tools$/, paramNames: [], handler: async (req, res) => {
    try {
      const body = await readJsonBody(req)
      const { NextRequest } = await import('next/server')
      const mod = await import('@/app/api/settings/host-tools/route')
      const fakeReq = new NextRequest('http://localhost/api/settings/host-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await mod.POST(fakeReq)
      const data = await result.json()
      res.writeHead(result.status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'Failed to handle host-tools POST' }))
    }
  }},

  // =========================================================================
  // User Session Auth (login/logout/check)
  // =========================================================================
  { method: 'POST', pattern: /^\/api\/auth\/login$/, paramNames: [], handler: async (req, res) => {
    const body = await readJsonBody(req)
    const { verifyPassword } = await import('@/lib/governance')
    const { createSession, buildSessionCookie } = await import('@/lib/session-auth')
    if (!body?.password || typeof body.password !== 'string') {
      sendJson(res, 400, { error: 'Password required' })
      return
    }
    // TRDD-BZW1QAZ5: mirror app/api/auth/login/route.ts — lockdown refusal, per-source rate limit and global cap.
    // The route is whitelisted from authentication (it must be), so without these the password could be
    // guessed without limit. Per-source reset on success only; the global bucket keeps accumulating.
    if (isLockedDown()) { sendJson(res, 503, { error: 'System is in emergency lockdown. Try again later.' }); return }
    const sourceIp = getHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim() || getHeader(req, 'x-real-ip') || 'unknown'
    const loginRateKey = `auth-login:${sourceIp}`
    if (!checkAndRecordAttempt(loginRateKey).allowed) { sendJson(res, 429, { error: 'Too many login attempts. Try again later.' }); return }
    if (!checkAndRecordAttempt('auth-login:global', 200).allowed) { sendJson(res, 429, { error: 'Too many login attempts. Try again later.' }); return }
    const valid = await verifyPassword(body.password)
    if (!valid) {
      sendJson(res, 401, { error: 'Invalid password' })
      return
    }
    resetRateLimit(loginRateKey)
    const token = await createSession()
    const cookie = buildSessionCookie(token)
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': cookie, 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ success: true }))
  }},
  { method: 'POST', pattern: /^\/api\/auth\/logout$/, paramNames: [], handler: async (req, res) => {
    const { extractSessionFromCookie, invalidateSession, buildClearSessionCookie } = await import('@/lib/session-auth')
    const token = extractSessionFromCookie(getHeader(req, 'Cookie'))
    if (token) invalidateSession(token)
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': buildClearSessionCookie() })
    res.end(JSON.stringify({ success: true }))
  }},
  { method: 'GET', pattern: /^\/api\/auth\/session$/, paramNames: [], handler: async (req, res) => {
    // If no governance password set → open access (avoid chicken-and-egg lockout)
    const { loadGovernance } = await import('@/lib/governance')
    if (!loadGovernance().passwordHash) {
      sendJson(res, 200, { authenticated: true, passwordNotSet: true })
      return
    }
    const { extractSessionFromCookie, validateSession } = await import('@/lib/session-auth')
    const token = extractSessionFromCookie(getHeader(req, 'Cookie'))
    if (token && validateSession(token)) {
      sendJson(res, 200, { authenticated: true })
    } else {
      sendJson(res, 401, { authenticated: false })
    }
  }},

  // =========================================================================
  // Sessions Browser (TRDD-d46b42e9 Phase 2)
  // =========================================================================
  { method: 'GET', pattern: /^\/api\/sessions-browser\/agents\/([^/]+)\/sessions$/, paramNames: ['id'], handler: async (req, res, params) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    // Phase 5 §4 — enriched with metadata (firstUserText, isOngoing,
    // compactionCount). The metadata-enriched variant is async; the
    // previous non-enriched variant was synchronous — that's the only
    // change at this call site. On analyzer failure, metadata fields
    // are simply left undefined in each session row.
    const result = await getSessionsForAgentBrowser(params.id)
    if (!result.ok || !result.data) {
      sendJson(res, result.status || 500, { error: result.error || 'internal_error' })
      return
    }
    sendJson(res, 200, result.data)
  }},
  { method: 'POST', pattern: /^\/api\/sessions-browser\/sessions\/([^/]+)\/range$/, paramNames: ['sid'], handler: async (req, res, params, query) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    // Prefer the explicit `?path=` (avoids cross-worker map staleness — see
    // SCEN-027 BUG-001 and the Next.js route handler for context). The
    // caller-controlled `?path=` MUST be confined to the transcript store
    // before it reaches the reader (which opens it unguarded) — same
    // path-traversal boundary the Next.js route enforces (TRDD-5df6f7da).
    let absolutePath: string | null
    if (query?.path) {
      absolutePath = confineToProjectsStore(query.path)
      if (!absolutePath) {
        sendJson(res, 400, { error: 'invalid_path' })
        return
      }
    } else {
      absolutePath = resolveSessionPath(params.sid)
    }
    if (!absolutePath) {
      sendJson(res, 404, { error: 'session_not_found' })
      return
    }
    let body: any
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const fromLine = typeof body?.fromLine === 'number' ? body.fromLine : NaN
    const toLine = typeof body?.toLine === 'number' ? body.toLine : NaN
    if (!Number.isInteger(fromLine) || !Number.isInteger(toLine) || fromLine < 0 || toLine < 0) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    try {
      const readerSid = await ensureOpenForPath(absolutePath)
      const resp = await getJsonlReader().readRange(readerSid, fromLine, toLine)
      sendJson(res, 200, { sessionId: params.sid, fromLine, toLine, lines: resp.lines })
    } catch (err) {
      if (err instanceof JsonlReaderBinaryMissingError) {
        sendJson(res, 503, { error: 'binary_missing', detail: err.message })
        return
      }
      if (err instanceof JsonlReaderProtocolError) {
        const status = err.code === 'session_not_found' ? 404 : 502
        sendJson(res, status, { error: err.code, detail: err.detail })
        return
      }
      sendJson(res, 500, { error: 'internal_error', detail: (err as Error).message })
    }
  }},
  { method: 'POST', pattern: /^\/api\/sessions-browser\/sessions\/([^/]+)\/search$/, paramNames: ['sid'], handler: async (req, res, params, urlQuery) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    // See SCEN-027 BUG-001: prefer `?path=` over the unreliable in-memory map.
    // Caller-controlled `?path=` MUST be confined to the transcript store
    // before it reaches the reader (TRDD-5df6f7da) — the reader opens it unguarded.
    let absolutePath: string | null
    if (urlQuery?.path) {
      absolutePath = confineToProjectsStore(urlQuery.path)
      if (!absolutePath) {
        sendJson(res, 400, { error: 'invalid_path' })
        return
      }
    } else {
      absolutePath = resolveSessionPath(params.sid)
    }
    if (!absolutePath) {
      sendJson(res, 404, { error: 'session_not_found' })
      return
    }
    let body: any
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const searchQuery = typeof body?.query === 'string' ? body.query : ''
    if (!searchQuery) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const kind = body?.kind === 'regex' ? 'regex' : body?.kind === 'substring' ? 'substring' : undefined
    const caseInsensitive = typeof body?.caseInsensitive === 'boolean' ? body.caseInsensitive : undefined
    const limit = typeof body?.limit === 'number' && Number.isInteger(body.limit) && body.limit > 0 ? body.limit : undefined
    try {
      const readerSid = await ensureOpenForPath(absolutePath)
      const resp = await getJsonlReader().search(readerSid, searchQuery, { kind, caseInsensitive, limit })
      sendJson(res, 200, { sessionId: params.sid, matches: resp.matches })
    } catch (err) {
      if (err instanceof JsonlReaderBinaryMissingError) {
        sendJson(res, 503, { error: 'binary_missing', detail: err.message })
        return
      }
      if (err instanceof JsonlReaderProtocolError) {
        const status = err.code === 'session_not_found' ? 404 : 502
        sendJson(res, status, { error: err.code, detail: err.detail })
        return
      }
      sendJson(res, 500, { error: 'internal_error', detail: (err as Error).message })
    }
  }},
  { method: 'GET', pattern: /^\/api\/sessions-browser\/sessions\/([^/]+)\/context-breakdown$/, paramNames: ['sid'], handler: async (req, res, params, query) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    // See SCEN-027 BUG-001: prefer `?path=` over the unreliable in-memory map.
    // Caller-controlled `?path=` MUST be confined to the transcript store
    // before it reaches the reader (TRDD-5df6f7da) — the reader opens it unguarded.
    let absolutePath: string | null
    if (query?.path) {
      absolutePath = confineToProjectsStore(query.path)
      if (!absolutePath) {
        sendJson(res, 400, { error: 'invalid_path' })
        return
      }
    } else {
      absolutePath = resolveSessionPath(params.sid)
    }
    if (!absolutePath) {
      sendJson(res, 404, { error: 'session_not_found' })
      return
    }
    try {
      const readerSid = await ensureOpenForPath(absolutePath)
      const resp = await getJsonlReader().contextBreakdown(readerSid)
      sendJson(res, 200, {
        sessionId: params.sid,
        systemPrompt: resp.systemPrompt,
        systemTools: resp.systemTools,
        mcpTools: resp.mcpTools,
        customAgents: resp.customAgents,
        memory: resp.memory,
        messages: resp.messages,
        freeSpace: resp.freeSpace,
        cacheRead: resp.cacheRead,
        total: resp.total,
        modelContextLimit: resp.modelContextLimit,
        approximate: resp.approximate,
        modelId: resp.modelId,
      })
    } catch (err) {
      if (err instanceof JsonlReaderBinaryMissingError) {
        sendJson(res, 503, { error: 'binary_missing', detail: err.message })
        return
      }
      if (err instanceof JsonlReaderProtocolError) {
        const status = err.code === 'session_not_found' ? 404 : 502
        sendJson(res, status, { error: err.code, detail: err.detail })
        return
      }
      sendJson(res, 500, { error: 'internal_error', detail: (err as Error).message })
    }
  }},

  // ---------------------------------------------------------------------
  // Phase 6 — timeline routes.
  // Mirror of app/api/sessions-browser/agents/:id/timeline/route.ts plus
  // the three /timelines/:tid/* routes. Kept right after the single-
  // session routes above so the diff stays small and easy to review.
  // ---------------------------------------------------------------------
  { method: 'GET', pattern: /^\/api\/sessions-browser\/agents\/([^/]+)\/timeline$/, paramNames: ['id'], handler: async (req, res, params) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    const result = await openTimelineService(params.id)
    if (!result.ok || !result.data) {
      sendJson(res, result.status || 500, { error: result.error || 'internal_error' })
      return
    }
    sendJson(res, 200, result.data)
  }},

  { method: 'GET', pattern: /^\/api\/sessions-browser\/timelines\/([^/]+)\/range$/, paramNames: ['tid'], handler: async (req, res, params) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    const url = new URL(req.url || '', 'http://localhost')
    const fromStr = url.searchParams.get('fromGlobal')
    const toStr = url.searchParams.get('toGlobal')
    if (fromStr === null || toStr === null) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const fromGlobal = Number(fromStr)
    const toGlobal = Number(toStr)
    if (!Number.isInteger(fromGlobal) || !Number.isInteger(toGlobal) || fromGlobal < 0 || toGlobal < 0) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const result = await readTimelineRangeService(params.tid, fromGlobal, toGlobal)
    if (!result.ok || !result.data) {
      sendJson(res, result.status || 500, { error: result.error || 'internal_error' })
      return
    }
    sendJson(res, 200, {
      timelineId: params.tid,
      fromGlobal,
      toGlobal,
      rows: result.data.rows,
    })
  }},

  { method: 'GET', pattern: /^\/api\/sessions-browser\/timelines\/([^/]+)\/search$/, paramNames: ['tid'], handler: async (req, res, params) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    const url = new URL(req.url || '', 'http://localhost')
    const q = url.searchParams.get('q')
    if (!q) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const kindParam = url.searchParams.get('kind')
    let kind: 'substring' | 'regex' | undefined
    if (kindParam === 'substring' || kindParam === 'regex') {
      kind = kindParam
    } else if (kindParam !== null) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const ciParam = url.searchParams.get('ci')
    let caseInsensitive: boolean | undefined
    if (ciParam === 'true' || ciParam === '1') caseInsensitive = true
    else if (ciParam === 'false' || ciParam === '0') caseInsensitive = false
    const result = await searchTimelineService(params.tid, q, { kind, caseInsensitive })
    if (!result.ok || !result.data) {
      sendJson(res, result.status || 500, { error: result.error || 'internal_error' })
      return
    }
    sendJson(res, 200, {
      timelineId: params.tid,
      matches: result.data.matches,
    })
  }},

  { method: 'GET', pattern: /^\/api\/sessions-browser\/timelines\/([^/]+)\/context-at$/, paramNames: ['tid'], handler: async (req, res, params) => {
    if (!hasValidSession(getHeader(req, 'cookie'))) {
      sendJson(res, 401, { error: 'unauthenticated' })
      return
    }
    const url = new URL(req.url || '', 'http://localhost')
    const anchorUuid = url.searchParams.get('anchorUuid')
    const globalStr = url.searchParams.get('globalLineIndex')
    let globalLineIndex: number | undefined
    if (globalStr !== null) {
      const n = Number(globalStr)
      if (!Number.isInteger(n) || n < 0) {
        sendJson(res, 400, { error: 'invalid_request' })
        return
      }
      globalLineIndex = n
    }
    if (!anchorUuid && globalLineIndex === undefined) {
      sendJson(res, 400, { error: 'invalid_request' })
      return
    }
    const result = await contextAtService(params.tid, {
      anchorUuid: anchorUuid ?? undefined,
      globalLineIndex,
    })
    if (!result.ok || !result.data) {
      sendJson(res, result.status || 500, { error: result.error || 'internal_error' })
      return
    }
    sendJson(res, 200, {
      timelineId: params.tid,
      anchorGlobalLine: result.data.anchorGlobalLine,
      cumulative: result.data.cumulative,
      exactAtCursor: result.data.exactAtCursor,
      phaseHistory: result.data.phaseHistory,
    })
  }},

  // ── Statusline observation feed (TRDD-D8OYFG35) ────────────────────────────
  // All three delegate for the same reason the TRDD block below does: the ingest
  // gate is `isConsolePeer`, and a re-implementation here would be a SECOND copy
  // of a security decision. `x-aim-peer` is forwarded (see forwardAuthHeaders),
  // so the delegated handler judges the real socket peer, not a blank one.
  //
  // The static `/api/statusline` roll-up is registered BEFORE the parameterized
  // form on purpose — matchRoute takes the FIRST match, and while `([^/]+)`
  // cannot swallow a path with no segment, keeping the two adjacent and ordered
  // is what stops a later `/api/statusline/<something>` addition from doing so.
  { method: 'GET', pattern: /^\/api\/statusline$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/statusline/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler, '/api/statusline', { method: 'GET' })
  }},
  { method: 'POST', pattern: /^\/api\/statusline\/ingest$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/statusline/ingest/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler, '/api/statusline/ingest',
      { method: 'POST', withBody: true })
  }},
  { method: 'GET', pattern: /^\/api\/statusline\/([^/]+)$/, paramNames: ['sessionId'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/statusline/[sessionId]/route')
    await delegateNextRoute<{ sessionId: string }>(req, res, mod.GET as NextRouteHandler<{ sessionId: string }>,
      `/api/statusline/${encodeURIComponent(params.sessionId)}`,
      { method: 'GET', params: { sessionId: params.sessionId } })
  }},

  // ── TRDD / 3-pillars task API (TRDD-KJQZEYXW) ──────────────────────────────
  // Every handler delegates to its Next.js twin so the strict routes' sudo gate
  // runs in headless mode too — see delegateNextRoute for why re-implementation is not
  // an option here.
  { method: 'GET', pattern: /^\/api\/trdd$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/trdd/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler, '/api/trdd', { method: 'GET' })
  }},

  // The static `kanban` sub-path MUST precede the parameterized `[id]` GET below:
  // matchRoute takes the FIRST match, and `([^/]+)` would otherwise swallow it —
  // yielding a 400 from isValidTrddId rather than the kanban index.
  { method: 'GET', pattern: /^\/api\/trdd\/kanban$/, paramNames: [], handler: async (req, res) => {
    const mod = await import('@/app/api/trdd/kanban/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler, '/api/trdd/kanban', { method: 'GET' })
  }},

  { method: 'POST', pattern: /^\/api\/trdd\/([^/]+)\/approve$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/approve/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}/approve`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},
  { method: 'POST', pattern: /^\/api\/trdd\/([^/]+)\/refuse$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/refuse/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}/refuse`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},
  { method: 'POST', pattern: /^\/api\/trdd\/([^/]+)\/promote$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/promote/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}/promote`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},
  { method: 'POST', pattern: /^\/api\/trdd\/([^/]+)\/archive$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/archive/route')
    await delegateNextRoute(req, res, mod.POST as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}/archive`, { method: 'POST', params: { id: params.id }, withBody: true })
  }},

  // "Is this card's approval REAL?" (ai-maestro#47). A READ, so no sudo — and the
  // caller who most needs it is the agent being handed the mandate. Must precede
  // the bare `[id]` pattern below, which would otherwise swallow `/verify`.
  { method: 'GET', pattern: /^\/api\/trdd\/([^/]+)\/verify$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/verify/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}/verify`, { method: 'GET', params: { id: params.id } })
  }},

  // Parameterized `[id]` — MUST stay after `kanban` and the four sub-paths above.
  { method: 'GET', pattern: /^\/api\/trdd\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/route')
    await delegateNextRoute(req, res, mod.GET as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}`, { method: 'GET', params: { id: params.id } })
  }},
  { method: 'PATCH', pattern: /^\/api\/trdd\/([^/]+)$/, paramNames: ['id'], handler: async (req, res, params) => {
    const mod = await import('@/app/api/trdd/[id]/route')
    await delegateNextRoute(req, res, mod.PATCH as NextRouteHandler,
      `/api/trdd/${encodeURIComponent(params.id)}`, { method: 'PATCH', params: { id: params.id }, withBody: true })
  }},
]

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

// TRDD-HGE9T6VT increment A — strict routes whose handler ALWAYS forwards to the full-mode Next.js twin. The central strict
// gate (lib/headless-strict-gate.ts) does not judge them: the twin runs requireSudoToken itself, so judging here too would
// run decideAidTitle (and the portfolio-token check) twice. Keys are `METHOD template`. A route that delegates only for
// SOME requests (DELETE /api/agents/[id]: hard delete only; PATCH /api/agents/[id]: exec-field bodies only) is NOT listed:
// its other requests have no twin in the loop, so it stays gated (DELETE) or deferred with a WHY (PATCH, see
// HEADLESS_DEFER_TO_HANDLER). A test pins that every handler listed here still forwards unconditionally.
export const FULLY_DELEGATED_STRICT_KEYS: ReadonlySet<string> = new Set([
  'DELETE /api/agents/cemetery',
  'PUT /api/teams/[id]',
  'POST /api/governance/password',
  'POST /api/agents/[id]/transfer',
  'PATCH /api/trdd/[id]',
  'POST /api/trdd/[id]/approve',
  'POST /api/trdd/[id]/refuse',
  'POST /api/trdd/[id]/promote',
  'POST /api/trdd/[id]/archive',
])

const routeTemplates = new Map<Route, string>()
/** The registry-style template of a route (`/api/agents/[id]`), derived once from its regex and paramNames. */
function templateOf(route: Route): string {
  let t = routeTemplates.get(route)
  if (t === undefined) {
    t = deriveRouteTemplate(route.pattern.source, route.paramNames)
    routeTemplates.set(route, t)
  }
  return t
}

/** Test seam (TRDD-HGE9T6VT): every route's method, template and handler source, to pin what each strict route's handler still contains. */
export function __listHeadlessRoutesForTest(): Array<{ method: string; template: string; handlerSource: string }> {
  return routes.map((r) => ({ method: r.method, template: templateOf(r), handlerSource: r.handler.toString() }))
}


/** Test seam (TRDD-HGE9T6VT): the exact whitelist handle() evaluates, so a test reads the live array instead of parsing source. */
export function __headlessAuthWhitelistForTest(): ReadonlyArray<RegExp> {
  return HEADLESS_AUTH_WHITELIST
}

function matchRoute(method: string, pathname: string): { handler: RouteHandler; params: Record<string, string>; template: string; delegated: boolean } | null {
  const delegated = DELEGATED_STRICT_ROUTES[`${method} ${pathname}`]
  // The table key's path IS the template (no params); the table holds only fully delegated routes.
  if (delegated) return { handler: delegated, params: {}, template: pathname, delegated: true }
  for (const route of routes) {
    if (route.method !== method) continue

    const match = pathname.match(route.pattern)
    if (!match) continue

    // Sanity-check: the regex must have produced at least as many capture groups as
    // paramNames expects.  A mismatch means the route definition is inconsistent;
    // rather than assigning undefined to params (causing a downstream TypeError when
    // the service receives an undefined ID/name), skip this route and keep looking.
    if (match.length < route.paramNames.length + 1) continue

    const params: Record<string, string> = {}
    route.paramNames.forEach((name, i) => {
      params[name] = match[i + 1]
    })

    const template = templateOf(route)
    return { handler: route.handler, params, template, delegated: FULLY_DELEGATED_STRICT_KEYS.has(`${method} ${template}`) }
  }
  return null
}


// TRDD-BZW1QAZ5 — strict routes served by DELEGATING to their full-mode Next.js twin, consulted by matchRoute BEFORE
// the `routes` scan. WHY: this router has no sudo layer, yet security-registry.json classifies DELETE /api/agents/cemetery
// (permanent purge) "strict"; a hand-rolled copy here was weaker than full mode. `delegateNextRoute` forwards the caller's
// credentials and X-Sudo-Token to the SAME handler full mode runs, so the gate (requireSudoToken, then owner-only) is not
// forked. It is a separate lookup, not a `routes` entry, because first match wins and entries cannot be edited with the
// mandated tool. The in-table `DELETE /api/agents/cemetery` entry in `routes` is therefore DEAD CODE (superseded by this
// table); it cannot be removed with the mandated tool (fastedit cannot edit anonymous array elements).
// Fail closed: a headless client has no route that mints an X-Sudo-Token (/api/auth/sudo-password is not served here),
// so purge is unavailable in headless unless the caller already holds a token.
export const DELEGATED_STRICT_ROUTES: Record<string, RouteHandler> = {
  'DELETE /api/agents/cemetery': async (req, res) => {
    const mod = await import('@/app/api/agents/cemetery/route')
    await delegateNextRoute(req, res, mod.DELETE as NextRouteHandler, '/api/agents/cemetery', { method: 'DELETE', withBody: true })
  },
}

// ── SRV-MAJOR-03 fix (2026-05-04) — middleware.ts parity for headless ──
// Mirrors the WHITELIST + structural credential gate from middleware.ts
// so headless mode enforces the same "no anonymous /api/* requests"
// invariant. Per-route handlers below still call authenticateAgent for
// full token verification — this gate just rejects requests that carry
// NO credential at all (the same defence-in-depth layer middleware.ts
// provides in full mode). Without this, headless mode silently relied
// on every route handler remembering to call authenticateAgent.
// SVC2-MIN-20: each whitelist regex now requires the END of the path
// immediately after the literal route (or a single trailing slash). The
// previous `(\/|$)` pattern allowed `/api/auth/login/anything` to pass
// the gate, which would matter if Next.js (or a subrouter) ever
// dispatched sub-paths to handlers other than the whitelisted ones.
// `(\/?)$` permits exactly the route OR the route + trailing slash.
const HEADLESS_AUTH_WHITELIST: ReadonlyArray<RegExp> = [
  /^\/api\/auth\/login\/?$/,
  /^\/api\/auth\/logout\/?$/,
  /^\/api\/auth\/session\/?$/,
  /^\/api\/auth\/setup-init\/?$/,
  /^\/api\/auth\/setup-verify\/?$/,
  /^\/api\/v1\/health\/?$/,
  /^\/api\/v1\/info\/?$/,
  /^\/api\/capabilities\/?$/, // public capability set (TRDD-TLSE2FEF) — mirrors middleware.ts
  /^\/api\/v1\/register\/?$/,
  // AID proof-of-possession challenge (TRDD-15ff13ae) — anonymous bootstrap
  // (mirrors middleware.ts WHITELIST). Returns only a random single-use nonce;
  // the real auth is the Ed25519 proof at /api/v1/auth/token.
  /^\/api\/v1\/auth\/challenge\/?$/,
  // Statusline INGEST (TRDD-D8OYFG35) — mirrors middleware.ts's WHITELIST entry,
  // and mirrors it deliberately: an endpoint reachable without a credential in
  // full mode and 401 in headless mode is a forked gate, which is the bug class
  // this whole file's delegation pattern exists to avoid. Claude Code runs the
  // user's statusline in a terminal with no cookie and no AID token. The handler
  // is console-only, confers no capability and returns no secret; the READ routes
  // (`GET /api/statusline*`) are pointedly NOT here and go through normal auth.
  /^\/api\/statusline\/ingest\/?$/,
]

/**
 * SVC2-MAJ-13 design note (2026-05-06)
 *
 * `_headlessHasCredential` is a STRUCTURAL credential check ONLY — it asserts
 * that *some* credential-shaped header was present on the request. It does
 * NOT verify the credential. It MUST NOT be treated as proof of identity.
 *
 * Why it accepts any well-formed bearer/cookie:
 *   - This is the headless-mode equivalent of middleware.ts in full mode.
 *   - middleware.ts also performs structural-only matching there for the
 *     same reason: the cryptographic token verification happens later, in
 *     authenticateAgent() inside each route handler. Mirroring the
 *     structural shape ensures that a request which would have been
 *     accepted by middleware.ts (and then validated by the handler) is
 *     also accepted by the headless-router (and then validated by the
 *     handler).
 *   - The ONLY job of this function is to ensure unauthenticated callers
 *     are bounced before they reach any route logic. It is not a substitute
 *     for authenticateAgent().
 *
 * Why every mutation handler MUST still call authenticateAgent():
 *   - The regex `/^Bearer\s+(aim_tk_|...)[A-Za-z0-9_\-\.]{10,}$/` matches any
 *     10+ character payload with a known prefix. An attacker can satisfy
 *     this gate with `aim_tk_AAAAAAAAAA`. Without authenticateAgent() in
 *     the handler, the request gets through.
 *   - Per the audit invariant: every POST/PATCH/DELETE handler in this
 *     file MUST contain `authenticateAgent(`. Grep for that string when
 *     reviewing PRs that touch this file.
 *
 * THIS FUNCTION IS DEFENCE-IN-DEPTH, NOT AUTHENTICATION.
 */
function _headlessHasCredential(req: IncomingMessage, pathname: string): boolean {
  const cookieHdr = (req.headers.cookie as string | undefined) || ''
  // SVC2-MIN-13: tighten cookie regex. Real `aim_session=` cookies are
  // 32+ char base64url tokens (cookie length = 16 random bytes encoded
  // as base64url ~= 22 chars, plus optional padding). The previous
  // pattern accepted any 1+ char value — including ``aim_session=---``
  // and ``aim_session=AAAA``. The tighter bound is structural, not
  // semantic (we still don't validate the token itself), but it
  // raises the floor on what a malicious caller has to construct.
  if (/(^|;\s*)aim_session=[A-Za-z0-9_+/=\-]{20,}(?:;|$)/.test(cookieHdr)) return true
  const authHdr = (req.headers.authorization as string | undefined) || ''
  // Tighten bearer-payload minimum from 10 to 24 chars; real tokens are
  // 32+ chars after the prefix.
  if (/^Bearer\s+(aim_tk_|amp_live_sk_|mst_|eyJ)[A-Za-z0-9_\-\.]{24,}$/.test(authHdr.trim())) return true
  // X-Forwarded-From is pathname-scoped to /api/v1/route only, mirroring
  // SRV-CRIT-02's middleware.ts fix. The route handler (routeMessage in
  // services/amp-service.ts) requires and verifies an Ed25519 role
  // attestation before authenticating a mesh-forwarded caller (TRDD-3VFT513C,
  // 2026-09-06) — see `_headlessCredentialIsValid` below for the full account.
  if (pathname === '/api/v1/route' && (req.headers['x-forwarded-from'] as string | undefined)) {
    return true
  }
  return false
}

/**
 * TRDD-8Q5EVGV1 (2026-08-23) — the SEMANTIC half of the gate.
 *
 * `_headlessHasCredential` above proves only that a credential-SHAPED header was
 * present; `aim_tk_` + 24 arbitrary characters satisfies it. Measured 2026-08-23:
 * 142 of 252 handlers in this file call no auth helper at all, so for those the
 * structural gate WAS the only check and a hand-typed bearer reached the handler
 * with its governance title read from a token nobody verified.
 *
 * This function closes that for all 252 at once by actually validating the
 * credential at the gate. Three things it must NOT change, each verified:
 *
 *  1. It uses `authenticateFromRequestAsync`, NOT `authenticateAgent`. The sync
 *     function does not know the `eyJ` (compact IBCT) prefix that
 *     `_headlessHasCredential` deliberately accepts — it falls such a token
 *     through to the legacy AMP-key branch, which returns 401. The async
 *     variant validates IBCTs and delegates every other token type to the sync
 *     one, so it is a strict superset. Swapping in the sync function instead
 *     would have silently dropped IBCT support on every headless route.
 *  2. The forwarded-peer path (`/api/v1/route` + `X-Forwarded-From`) carries no
 *     bearer and no cookie, so it is exempted here, exactly as
 *     `_headlessHasCredential` exempts it — removing the exemption would break
 *     peer routing outright.
 *
 *     TRDD-3VFT513C (2026-09-06) — the exemption is now backed by a REAL check.
 *     Previously `services/amp-service.ts::routeMessage` granted
 *     `authenticated: true` the moment `getHostById(forwardedFrom)` merely
 *     RESOLVED — registry membership, not a signature — and the Ed25519
 *     `verifyRoleAttestation` only upgraded the sender ROLE, so a missing or
 *     INVALID attestation still authenticated. That has been fixed at the
 *     source: `routeMessage` now authenticates a mesh-forwarded caller ONLY
 *     when `X-AMP-Sender-Role-Attestation` verifies against the forwarding
 *     host's own `publicKeyHex` (`verifyRoleAttestation`); missing or invalid
 *     attestation leaves `auth` unauthenticated and the request gets a 401.
 *     This exemption stays correct because it only skips the STRUCTURAL
 *     bearer/cookie shape check for a path that never carries either — the
 *     SEMANTIC check now happens, for real, inside `routeMessage` itself.
 *     `X-AMP-Signature` was previously accepted and never read by
 *     `routeMessage` (`signatureHeader`); that dead parameter has been
 *     removed (TRDD-3VFT513C) rather than wired up, since the attestation
 *     check above already supplies the cryptographic proof this path needs.
 *  3. It FAILS CLOSED. `authenticateAgent` ends in a deliberate
 *     `throw new Error('Unreachable: ...')`; an exception escaping into the gate
 *     must not become a 500 that reveals the request reached routing, nor a
 *     crash. An unexpected throw is treated as a rejected credential.
 *
 * This buys AUTHENTICATION, not AUTHORIZATION. After this gate the 142 still
 * perform no title or ownership check — they merely now know the caller is who
 * the token says. The per-route authorization work stays as scoped in
 * TRDD-R268J32X.
 */
async function _headlessCredentialIsValid(
  req: IncomingMessage,
  pathname: string,
): Promise<{ valid: boolean; auth: AgentAuthResult | null }> {
  // (2) forwarded peer — no bearer to validate; the handler verifies Ed25519. `auth: null`, NOT `{}`: an empty result
  // means "system owner", and a peer must never read as one to the strict gate (TRDD-HGE9T6VT).
  if (pathname === '/api/v1/route' && (req.headers['x-forwarded-from'] as string | undefined)) {
    return { valid: true, auth: null }
  }
  const headers = {
    get(name: string): string | null {
      const v = req.headers[name.toLowerCase()]
      if (v === undefined) return null
      return Array.isArray(v) ? v.join(', ') : String(v)
    },
  }
  try {
    const result = await authenticateFromRequestAsync({ headers })
    // A valid browser session resolves to `{}` (system owner) — success is the
    // ABSENCE of an error, never the presence of an agentId. The result is returned (TRDD-HGE9T6VT) so the central strict
    // gate judges the SAME identity this check validated, without a second IBCT verification.
    return { valid: !result.error, auth: result }
  } catch (err) {
    // (3) fail closed.
    console.warn('[headless-router] credential validation threw, denying:', err)
    return { valid: false, auth: null }
  }
}

export function createHeadlessRouter() {
  return {
    async handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
      // Single URL parse with modern API (avoids double parse and deprecated url.parse)
      const urlObj = new URL(req.url || '/', 'http://localhost')
      const pathname = urlObj.pathname || '/'
      const method = req.method || 'GET'
      const query: Record<string, string> = {}
      urlObj.searchParams.forEach((v, k) => { query[k] = v })

      // ── Structural credential gate (SRV-MAJOR-03) ─────────────
      // Only enforce on /api/* — health / info / static assets pass through.
      // Whitelisted bootstrap routes pass through without credentials.
      // Everything else requires at least one recognized credential shape.
      if (pathname.startsWith('/api/')) {
        const whitelisted = HEADLESS_AUTH_WHITELIST.some(rx => rx.test(pathname))
        if (!whitelisted) {
          if (!_headlessHasCredential(req, pathname)) {
            sendJson(res, 401, {
              error: 'auth_required',
              message: 'Authentication required. Log in at /api/auth/login or provide a Bearer token.',
              hint: 'No credentials found on the request (cookie or Authorization header).',
            })
            return true
          }
        }
      }

      const matched = matchRoute(method, pathname)
      if (!matched) {
        return false // Not handled — caller should return 404
      }

      // ── Semantic credential gate (TRDD-8Q5EVGV1) ──────────────
      // The structural gate above proves only that a credential-SHAPED header
      // was present. Validate it for real before any handler runs, so the 142
      // handlers that call no auth helper of their own stop being reachable
      // with a hand-typed bearer.
      //
      // Placed AFTER matchRoute deliberately, and the ordering is load-bearing
      // in both directions:
      //   - AFTER, so an UNREGISTERED path still returns `false` (unhandled)
      //     rather than 401. Gating before the match would make `handled`
      //     true for every /api/* path, which silently turns every
      //     `expect(handled).toBe(true)` in the mirror suite into a tautology.
      //     It would also change 404 behaviour for paths this router does not
      //     own. Route existence was already observable to a shaped-credential
      //     caller before this change; this keeps that exactly as it was
      //     rather than trading a test's discriminating power for it.
      //   - BEFORE the handler, so the guarantee covers all 252 at once.
      //
      // Whitelisted bootstrap routes are exempt for the same reason they are
      // exempt above: they ARE the authentication surface, so they cannot
      // require prior authentication.
      let credentialAuth: AgentAuthResult | null = null
      if (pathname.startsWith('/api/') && !HEADLESS_AUTH_WHITELIST.some(rx => rx.test(pathname))) {
        const credential = await _headlessCredentialIsValid(req, pathname)
        credentialAuth = credential.auth
        if (!credential.valid) {
          // Distinct from `auth_required` on purpose: "you sent nothing" and
          // "what you sent is not valid" are different diagnoses, and merging
          // them would let the credential-less control pass for the wrong reason.
          sendJson(res, 401, {
            error: 'invalid_credential',
            message: 'The supplied credential is not valid.',
            hint: 'The request carried a credential-shaped header, but it failed verification.',
          })
          return true
        }
      }

      // ── Central strict-route gate (TRDD-HGE9T6VT increment A) ─────────────
      // AUTHENTICATION IS NOT AUTHORIZATION: the credential is valid, but nothing above asks whether THIS caller's title may
      // perform a STRICT operation, and none of the strict routes served here read the table at runtime. Judge it once,
      // here, with the SAME decideAidTitle full mode uses, before any handler runs. Placed AFTER the credential check (so
      // an invalid credential is still 401, not 403) and AFTER matchRoute (so an unmatched path still returns false).
      // Its own try/catch FAILS CLOSED: a throw (registry read, session lookup) must never fall through to the handler.
      try {
        const denial = headlessStrictDecision({
          auth: credentialAuth,
          method,
          template: matched.template,
          rawPathname: pathname,
          delegated: matched.delegated,
        })
        if (denial) {
          sendJson(res, denial.status, denial.body)
          return true
        }
      } catch (err) {
        console.error(`[Headless] strict gate failed for ${method} ${pathname}, denying:`, err)
        sendJson(res, 500, { error: 'strict_gate_error', message: 'Authorization check failed; the request was not processed.' })
        return true
      }

      try {
        await matched.handler(req, res, matched.params, query)
      } catch (error: any) {
        console.error(`[Headless] Error handling ${method} ${pathname}:`, error)
        if (!res.headersSent) {
          // Honor 413 (readJsonBody/readRawBody: statusCode) and 400 (readJsonBody malformed JSON: status). Bug: this
          // read only `.statusCode===413`, so the `.status=400` readJsonBody attaches fell through to 500 — a malformed
          // client body was reported as a server error. The messages are fixed strings: never echo the request text.
          const statusCode = error?.statusCode === 413 ? 413 : error?.status === 400 ? 400 : 500
          const message = statusCode === 413 ? 'Request body too large' : statusCode === 400 ? 'Invalid JSON body' : 'Internal server error'
          sendJson(res, statusCode, { error: message })
        }
        // Return true — the request was matched and handled (even if it resulted in an error).
        // Returning false would cause the caller to send a 404, resulting in a double response
        // when the error response was already sent above.
        return true
      }

      return true // Handled without error
    },
  }
}
