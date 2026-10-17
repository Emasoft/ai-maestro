import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'http'

/**
 * TRDD-HGE9T6VT increment A — the central strict gate inside the REAL createHeadlessRouter().handle().
 *
 * Real authorize(), real buildAuthContext(), real security-registry.json, real sudo-guard tables. Replaced at their module
 * boundary: the identity seam (authenticateFromRequestAsync, which the gate reads, and authenticateAgent, which the handlers
 * read — one `who` feeds both), the session/team registry lookups, the tmux stop sequence and the team-orchestrator service.
 * Every refusal also asserts the effect (stop sequence / orchestrator service) did NOT run.
 */
const m = vi.hoisted(() => ({
  who: { current: {} as Record<string, unknown> },
  runStopSequence: vi.fn(async () => ({ status: 'ok' })),
  setTeamOrchestrator: vi.fn(async () => ({ data: { ok: true }, status: 200 })),
  isManager: vi.fn((_id: string) => false),
  isChiefOfStaff: vi.fn((_id: string, _team: string) => false),
  sessions: new Map<string, { id: string; name: string; program: string }>(),
}))

vi.mock('../../lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('../../lib/agent-auth')>()
  return {
    ...actual,
    authenticateAgent: () => m.who.current,
    authenticateFromRequestAsync: vi.fn(async () => m.who.current),
  }
})
vi.mock('../../lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => false,
  isManager: (id: string) => m.isManager(id),
  isChiefOfStaff: (id: string, team: string) => m.isChiefOfStaff(id, team),
}))
vi.mock('../../lib/agent-registry', async (orig) => ({
  ...(await orig<object>()),
  getAgentBySession: (name: string) => {
    if (name === 'boom') throw new Error('registry unreadable')
    return m.sessions.get(name)
  },
  getAgent: () => undefined,
}))
vi.mock('../../lib/session-stop', () => ({ runStopSequence: () => m.runStopSequence() }))
vi.mock('../../lib/session-safe-state', async (orig) => ({
  ...(await orig<object>()),
  readSubagentCount: () => 0,
  sessionProgramRunning: () => false,
  evaluateExitGate: () => ({ blocked: false, subagentCount: 0 }),
}))
vi.mock('../../services/teams-service', async (orig) => ({ ...(await orig<object>()), setTeamOrchestrator: () => m.setTeamOrchestrator() }))

const MANAGER = { agentId: '11111111-1111-4111-8111-111111111111', governanceTitle: 'manager' }
const AUTONOMOUS = { agentId: '44444444-4444-4444-8444-444444444444', governanceTitle: 'autonomous' }
const COS = { agentId: '33333333-3333-4333-8333-333333333333', governanceTitle: 'chief-of-staff' }
const MEMBER = { agentId: '22222222-2222-4222-8222-222222222222', governanceTitle: 'member' }
const OWNER = {}
const TEAM = '55555555-5555-4555-8555-555555555555'

async function run(method: string, url: string, body?: unknown) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  const req = {
    url, method,
    headers: { authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA', 'content-type': 'application/json' },
    [Symbol.asyncIterator]: async function* () { for (const c of chunks) yield c },
    on(event: string, cb: (...a: unknown[]) => void) {
      if (event === 'data') chunks.forEach((c) => cb(c))
      if (event === 'end') cb()
      return this
    },
  } as unknown as IncomingMessage
  const out: { status?: number; body?: string | Buffer } = {}
  const res = {
    writeHead(s: number) { out.status = s; return this }, setHeader() { return this },
    end(p?: string | Buffer) { out.body = p }, headersSent: false,
  } as unknown as ServerResponse
  const { createHeadlessRouter } = await import('../../services/headless-router')
  const handled = await createHeadlessRouter().handle(req, res)
  return { handled, status: out.status, json: out.body ? JSON.parse(out.body.toString()) : null }
}

beforeEach(() => {
  m.who.current = {}
  m.runStopSequence.mockClear(); m.setTeamOrchestrator.mockClear()
  m.isManager.mockReset(); m.isManager.mockReturnValue(false)
  m.isChiefOfStaff.mockReset(); m.isChiefOfStaff.mockReturnValue(false)
  m.sessions.clear()
  m.sessions.set('alpha', { id: MEMBER.agentId, name: 'alpha', program: 'claude' })
  m.sessions.set('mgr-session', { id: MANAGER.agentId, name: 'mgr-session', program: 'claude' })
})

describe('central strict gate — POST /api/sessions/[id]/stop', () => {
  it('POSITIVE CONTROL — the system owner stops a session: 200 and the stop sequence ran', async () => {
    /** The route can say yes; the gate does not judge the owner */
    m.who.current = OWNER
    const out = await run('POST', '/api/sessions/alpha/stop')
    expect(out.status).toBe(200)
    expect(m.runStopSequence).toHaveBeenCalledTimes(1)
  })
  it('an agent stopping its OWN session is refused 403 aid_title_forbidden (the handler alone would answer 200) and nothing ran', async () => {
    /** Parity with full mode: the app route calls requireSudoToken(restart-session) before its own send-command check */
    m.who.current = MEMBER
    const out = await run('POST', '/api/sessions/alpha/stop')
    expect(out.status).toBe(403)
    expect(out.json).toMatchObject({ error: 'aid_title_forbidden', route: 'POST /api/sessions/[id]/stop' })
    expect(m.runStopSequence).not.toHaveBeenCalled()
  })
  it('REGRESSION PIN (its neuter does not redden: the handler refuses too) — an AUTONOMOUS agent stopping the MANAGER session is 403', async () => {
    /** R42: no agent may drive another agent. Pinned end to end because no test did; the handler's own authorize also refuses */
    m.who.current = AUTONOMOUS
    const out = await run('POST', '/api/sessions/mgr-session/stop')
    expect(out.status).toBe(403)
    expect(m.runStopSequence).not.toHaveBeenCalled()
  })
  it('an encoded slash in the session segment fails closed with the gate\'s own 403 (not the handler\'s 400 "Invalid session name")', async () => {
    /** The gate gets the RAW pathname (as full mode does); %2F is never resolved to a session, so R42 refuses the unresolved target */
    m.who.current = MANAGER
    const out = await run('POST', '/api/sessions/a%2Fb/stop')
    expect(out.status).toBe(403)
    expect(out.json.error).toBe('aid_title_forbidden')
    expect(out.json.message).toMatch(/R42/)
    expect(out.json.route).toBe('POST /api/sessions/[id]/stop')
    expect(m.runStopSequence).not.toHaveBeenCalled()
  })
})

describe('central strict gate — team orchestrator slot (deferred to the handler)', () => {
  const url = `/api/teams/${TEAM}/orchestrator`
  it('an own-team CHIEF-OF-STAFF reaches the handler and the service runs (200)', async () => {
    /** Full mode admits this team's COS by hand; the table (manage-team = MANAGER only) would refuse it */
    m.who.current = COS
    m.isChiefOfStaff.mockImplementation((id, team) => id === COS.agentId && team === TEAM)
    const out = await run('PUT', url, { orchestratorId: null })
    expect(out.status).toBe(200)
    expect(m.setTeamOrchestrator).toHaveBeenCalledTimes(1)
  })
  it('a COS of ANOTHER team is refused by the HANDLER\'s own message, not the gate\'s, and the service did not run', async () => {
    /** Proves the request reached the handler's check (the deferral is not an open door) */
    m.who.current = COS
    const out = await run('DELETE', url)
    expect(out.status).toBe(403)
    expect(out.json.error).toMatch(/only the MANAGER or this team/)
    expect(out.json.error).not.toBe('aid_title_forbidden')
    expect(m.setTeamOrchestrator).not.toHaveBeenCalled()
  })
})

describe('central strict gate — owner, literal siblings, unmatched, credential order', () => {
  it('the owner on an owner-only strict route (POST /api/agents/import) is not stopped by the gate', async () => {
    /** The same route 403s every agent in the gate (SYSTEM_OWNER_ONLY_STRICT); the owner skip is what lets this one through to the handler */
    m.who.current = OWNER
    const out = await run('POST', '/api/agents/import', {})
    expect(out.json?.error).not.toBe('aid_title_forbidden')
    expect(out.status).not.toBe(403)
  })
  it('a MEMBER on that same owner-only route is refused 403 aid_title_forbidden by the gate', async () => {
    /** The control for the test above: the route really is gated for an agent */
    m.who.current = MEMBER
    const out = await run('POST', '/api/agents/import', {})
    expect(out.status).toBe(403)
    expect(out.json.error).toBe('aid_title_forbidden')
  })
  it('self-restart (the literal sibling of the strict [id]/restart) is NOT gated: the handler answers (404 agent_not_found)', async () => {
    /** Judging the literal template would find no rule and 403 every agent's self-restart */
    m.who.current = MEMBER
    const out = await run('POST', '/api/sessions/me/restart')
    expect(out.status).toBe(404)
    expect(out.json.error).toBe('agent_not_found')
  })
  it('an unmatched path still returns false (unhandled), gate or not', async () => {
    /** The ordering the semantic credential gate documents must survive the new gate */
    m.who.current = MEMBER
    const out = await run('GET', '/api/definitely/not/a/route')
    expect(out.handled).toBe(false)
  })
})

describe('central strict gate — failure handling and ordering', () => {
  it('a gate that THROWS fails closed: 500 strict_gate_error, the handler never runs', async () => {
    /** The decision reads the session registry; an unreadable registry must not fall through to the stop sequence */
    m.who.current = MANAGER
    const out = await run('POST', '/api/sessions/boom/stop')
    expect(out.status).toBe(500)
    expect(out.json.error).toBe('strict_gate_error')
    expect(m.runStopSequence).not.toHaveBeenCalled()
  })
  it('REGRESSION PIN — an invalid credential is still 401 invalid_credential (the gate comes after it, never 403)', async () => {
    /** 401 answers "who are you", 403 "may you": the order must not flip */
    m.who.current = { error: 'Invalid token', status: 401 }
    const out = await run('POST', '/api/sessions/alpha/stop')
    expect(out.status).toBe(401)
    expect(out.json.error).toBe('invalid_credential')
  })
})

describe('central strict gate — pins on what each exemption still relies on', () => {
  it('every route template that the registry calls strict equals a registry key exactly (no param-name drift)', async () => {
    /** The gate keys decideAidTitle on `METHOD template`; a renamed param would silently miss its rule */
    const { __listHeadlessRoutesForTest } = await import('../../services/headless-router')
    const { requiresSudo, matchedEntryKey } = await import('../../lib/security-registry')
    const routes = __listHeadlessRoutesForTest()
    const strictTemplated = routes.filter((r) => r.template.includes('[') && requiresSudo(r.method, r.template))
    expect(strictTemplated.length).toBeGreaterThanOrEqual(15)
    const drift = strictTemplated.filter((r) => matchedEntryKey(r.method, r.template) !== `${r.method}_${r.template}`)
    expect(drift.map((r) => `${r.method} ${r.template}`)).toEqual([])
  })
  it('every FULLY delegated key is strict in the registry and its handler still forwards (nothing authenticates or decides first; identifiers matched by word because the transform rewrites calls)', async () => {
    /** A key listed here skips the gate, so its handler must really be the twin forward */
    const { __listHeadlessRoutesForTest, FULLY_DELEGATED_STRICT_KEYS, DELEGATED_STRICT_ROUTES } = await import('../../services/headless-router')
    const { requiresSudo } = await import('../../lib/security-registry')
    const routes = __listHeadlessRoutesForTest()
    expect([...FULLY_DELEGATED_STRICT_KEYS].length).toBe(9)
    for (const key of FULLY_DELEGATED_STRICT_KEYS) {
      const [method, template] = key.split(' ')
      expect(requiresSudo(method, template), key).toBe(true)
      const src = DELEGATED_STRICT_ROUTES[key]?.toString()
        ?? routes.find((r) => r.method === method && r.template === template)?.handlerSource
      expect(src, `${key} has a handler`).toBeTruthy()
      expect(src, key).toMatch(/delegateNextRoute\(|mod\.POST\(/)
      expect(src, `${key} must not decide by itself first`).not.toMatch(/\bauthenticateAgent\b|\bauthorize\b/)
    }
  })
  it('every deferred handler still contains its own agent check', async () => {
    /** HEADLESS_DEFER_TO_HANDLER is only safe while the handler decides for the agent itself */
    const { __listHeadlessRoutesForTest } = await import('../../services/headless-router')
    const src = (method: string, template: string) =>
      __listHeadlessRoutesForTest().find((r) => r.method === method && r.template === template)?.handlerSource ?? ''
    for (const method of ['PUT', 'DELETE']) {
      const s = src(method, '/api/teams/[id]/orchestrator')
      expect(s, `${method} orchestrator`).toMatch(/\bisManager\b/)
      expect(s, `${method} orchestrator`).toMatch(/\bisChiefOfStaff\b/)
    }
    const patch = src('PATCH', '/api/agents/[id]')
    expect(patch).toMatch(/\bauthenticateAgent\b/)
    expect(patch).toMatch(/\bupdateAgentById\b/)
  })
})
