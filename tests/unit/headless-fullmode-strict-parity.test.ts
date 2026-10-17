import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import type { IncomingMessage, ServerResponse } from 'http'

/**
 * TRDD-HGE9T6VT box 6 (increment 6a) — FULL-MODE vs HEADLESS authorization parity on the 18 NON-delegated strict routes
 * the headless router serves (rows 1-18 of reports/trdd-hge9t6vt/20261017_133054+0200-measure-delta-table.md), plus one
 * delegated route as a SAME control. For the same caller on the same route, both modes must reach the same AUTHORIZATION
 * decision; known and unexpected differences are asserted as the CURRENT difference, so closing a gap turns its row red.
 *
 * HARNESS REUSED (not invented): full mode = the route module's METHOD export called with a NextRequest, REAL
 * requireSudoToken / decideAidTitle / authorize / buildAuthContext, only the identity bridge and the sudo-token verifier
 * replaced (tests/unit/cemetery-route-owner-check.test.ts, agents-hard-delete-route-sudo-negative.test.ts); headless = the
 * real createHeadlessRouter().handle() with the identity seam replaced (tests/unit/headless-delegated-strict-routes.test.ts,
 * headless-strict-gate-router.test.ts). One `who` feeds both modes. Registries, tmux sequences and the destructive services
 * are replaced at their module boundary; HOME is a temp dir.
 *
 * DECISION DEFINITION. A response is a REFUSAL iff status is 401 or 403 AND (its `error` is one of REFUSAL_CODES OR its
 * `error`/`message` text contains one of REFUSAL_SUBSTRINGS). Everything else (200, 400, 404, 409, 500 from missing
 * fixtures) is PASSED-AUTHORIZATION. The compared value is `passed` or `refused:<error code>`.
 */
export const REFUSAL_CODES = ['aid_title_forbidden', 'sudo_required', 'agent_policy_undefined']
export const REFUSAL_SUBSTRINGS = ['not available to agents', 'restricted to the system owner', 'not authorized', 'Only the system owner', 'Only system owner', 'Only the MANAGER', 'R42', 'cannot delete', 'cannot modify', 'cannot send', 'cannot restart', 'cannot create', 'cannot manage', 'No agent can', 'Forbidden', 'Unauthorized', 'Access denied', 'Only MANAGER', 'can only delete-session', 'does not resolve to an agent']

const m = vi.hoisted(() => {
  const fs = require('node:fs'); const os = require('node:os'); const p = require('node:path')
  const home = fs.realpathSync(fs.mkdtempSync(p.join(os.tmpdir(), 'hge-parity-')))
  process.env.HOME = home
  return {
    home,
    who: { current: {} as Record<string, unknown> },
    modelOn: false,
    sessions: new Map<string, any>(),
    agents: new Map<string, any>(),
    teams: [] as any[],
    calls: [] as string[],
  }
})

vi.mock('@/lib/sudo-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/sudo-auth')>()
  return { ...actual, verifyAndConsumeSudoToken: (t: string | null, ...r: never[]) => t === 'good-token' ? { ok: true } : (actual.verifyAndConsumeSudoToken as (...a: unknown[]) => unknown)(t, ...r) }
})
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: () => m.who.current, authenticateAgent: () => m.who.current, authenticateFromRequestAsync: vi.fn(async () => m.who.current) }
})
vi.mock('@/lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn,
  isManager: (id: string) => id === '11111111-1111-4111-8111-111111111111',
  isChiefOfStaff: (id: string, team: string) => m.teams.some((t) => t.id === team && t.chiefOfStaffId === id),
}))
vi.mock('@/lib/agent-registry', async (orig) => ({
  ...(await orig<object>()),
  getAgentBySession: (name: string) => m.sessions.get(name),
  getAgent: (id: string) => m.agents.get(id),
}))
vi.mock('@/lib/team-registry', async (orig) => ({
  ...(await orig<object>()),
  loadTeams: () => m.teams,
  getTeam: (id: string) => m.teams.find((t) => t.id === id) ?? null,
}))
vi.mock('@/services/element-management-service', async (orig) => ({
  ...(await orig<object>()),
  DeleteAgent: async () => { m.calls.push('DeleteAgent'); return { success: true, hard: false } },
}))
vi.mock('@/services/teams-service', async (orig) => ({
  ...(await orig<object>()),
  setTeamOrchestrator: async () => { m.calls.push('setTeamOrchestrator'); return { data: { ok: true }, status: 200 } },
}))
vi.mock('@/lib/session-stop', () => ({ runStopSequence: async () => { m.calls.push('stop'); return { status: 'ok' } } }))
vi.mock('@/lib/session-restart', async (orig) => ({ ...(await orig<object>()), runRestartSequence: async () => { m.calls.push('restart'); return { status: 'ok', command: 'x' } } }))

const MGR_ID = '11111111-1111-4111-8111-111111111111'
const MEMBER_ID = '22222222-2222-4222-8222-222222222222'
const COS_ID = '33333333-3333-4333-8333-333333333333'
const AUTO_ID = '44444444-4444-4444-8444-444444444444'
const TEAM = '55555555-5555-4555-8555-555555555555'
const OTHER_COS_ID = '66666666-6666-4666-8666-666666666666'
const OTHER_TEAM = '77777777-7777-4777-8777-777777777777'
const SESS = 'hge-parity-member'

type Caller = { name: string; who: Record<string, unknown>; sudo: boolean }
const CALLERS: Caller[] = [
  { name: 'owner+sudo', who: {}, sudo: true },
  { name: 'owner-nosudo', who: {}, sudo: false },
  { name: 'MANAGER', who: { agentId: MGR_ID, governanceTitle: 'manager' }, sudo: false },
  { name: 'COS-own-team', who: { agentId: COS_ID, governanceTitle: 'chief-of-staff', teamId: TEAM }, sudo: false },
  { name: 'COS-other-team', who: { agentId: OTHER_COS_ID, governanceTitle: 'chief-of-staff', teamId: OTHER_TEAM }, sudo: false },
  { name: 'AUTONOMOUS', who: { agentId: AUTO_ID, governanceTitle: 'autonomous' }, sudo: false },
  { name: 'MEMBER(self)', who: { agentId: MEMBER_ID, governanceTitle: 'member' }, sudo: false },
]

interface Row { id: number; method: string; template: string; url: string; body?: unknown; mod: string; params: Record<string, string> }
const A = `/api/agents/${MEMBER_ID}`
const ROWS: Row[] = [
  { id: 1, method: 'DELETE', template: '/api/agents/role-plugins', url: '/api/agents/role-plugins', body: {}, mod: 'agents/role-plugins/route', params: {} },
  { id: 2, method: 'POST', template: '/api/agents/role-plugins/install', url: '/api/agents/role-plugins/install', body: {}, mod: 'agents/role-plugins/install/route', params: {} },
  { id: 3, method: 'DELETE', template: '/api/agents/role-plugins/install', url: '/api/agents/role-plugins/install', body: {}, mod: 'agents/role-plugins/install/route', params: {} },
  { id: 4, method: 'POST', template: '/api/agents', url: '/api/agents', body: {}, mod: 'agents/route', params: {} },
  { id: 5, method: 'GET', template: '/api/agents/[id]/probe', url: `${A}/probe`, mod: 'agents/[id]/probe/route', params: { id: MEMBER_ID } },
  { id: 6, method: 'POST', template: '/api/sessions/[id]/stop', url: `/api/sessions/${SESS}/stop`, mod: 'sessions/[id]/stop/route', params: { id: SESS } },
  { id: 7, method: 'POST', template: '/api/sessions/[id]/restart', url: `/api/sessions/${SESS}/restart`, mod: 'sessions/[id]/restart/route', params: { id: SESS } },
  { id: 8, method: 'DELETE', template: '/api/sessions/[id]', url: `/api/sessions/${SESS}`, mod: 'sessions/[id]/route', params: { id: SESS } },
  { id: 9, method: 'DELETE', template: '/api/agents/[id]/session', url: `${A}/session`, mod: 'agents/[id]/session/route', params: { id: MEMBER_ID } },
  { id: 10, method: 'PATCH', template: '/api/agents/[id]/session', url: `${A}/session`, body: { command: 'echo parity' }, mod: 'agents/[id]/session/route', params: { id: MEMBER_ID } },
  { id: 11, method: 'POST', template: '/api/teams', url: '/api/teams', body: {}, mod: 'teams/route', params: {} },
  { id: 12, method: 'DELETE', template: '/api/teams/[id]', url: `/api/teams/${TEAM}`, body: {}, mod: 'teams/[id]/route', params: { id: TEAM } },
  { id: 13, method: 'PUT', template: '/api/teams/[id]/orchestrator', url: `/api/teams/${TEAM}/orchestrator`, body: { orchestratorId: null }, mod: 'teams/[id]/orchestrator/route', params: { id: TEAM } },
  { id: 14, method: 'DELETE', template: '/api/teams/[id]/orchestrator', url: `/api/teams/${TEAM}/orchestrator`, mod: 'teams/[id]/orchestrator/route', params: { id: TEAM } },
  { id: 15, method: 'PATCH', template: '/api/agents/[id]', url: A, body: { label: 'parity' }, mod: 'agents/[id]/route', params: { id: MEMBER_ID } },
  { id: 151, method: 'PATCH', template: '/api/agents/[id]', url: A, body: { name: 'parity-renamed' }, mod: 'agents/[id]/route', params: { id: MEMBER_ID } },
  { id: 152, method: 'PATCH', template: '/api/agents/[id]', url: `/api/agents/${MGR_ID}`, body: { name: 'parity-self-renamed' }, mod: 'agents/[id]/route', params: { id: MGR_ID } },
  { id: 16, method: 'DELETE', template: '/api/agents/[id]', url: A, mod: 'agents/[id]/route', params: { id: MEMBER_ID } },
  { id: 17, method: 'POST', template: '/api/agents/cemetery', url: '/api/agents/cemetery', body: {}, mod: 'agents/cemetery/route', params: {} },
  { id: 18, method: 'POST', template: '/api/agents/import', url: '/api/agents/import', body: {}, mod: 'agents/import/route', params: {} },
]
/** One delegated route as a SAME control (6b is out of scope). */
const byId = (id: number): Row => ROWS.find((r) => r.id === id)!
const DELEGATED: Row = { id: 100, method: 'DELETE', template: '/api/agents/cemetery', url: '/api/agents/cemetery', body: { filename: 'hge-parity-none.zip' }, mod: 'agents/cemetery/route', params: {} }

type Decision = 'passed' | 'refused'
interface Obs { decision: Decision; status: number | undefined; error: string; message: string }
function classify(status: number | undefined, json: any): Obs {
  const err = typeof json?.error === 'string' ? json.error : ''
  const message = typeof json?.message === 'string' ? json.message : ''
  const text = `${err} ${message}`.toLowerCase()
  const refused = (status === 401 || status === 403) && (REFUSAL_CODES.includes(err) || REFUSAL_SUBSTRINGS.some((x) => text.includes(x.toLowerCase())))
  return { decision: refused ? 'refused' : 'passed', status, error: err, message }
}

async function runFull(row: Row, c: Caller): Promise<Obs> {
  m.who.current = c.who
  const mod = (await import(/* @vite-ignore */ `@/app/api/${row.mod}`)) as Record<string, (r: NextRequest, ctx: unknown) => Promise<Response>>
  const headers: Record<string, string> = { 'content-type': 'application/json', authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA' }
  if (c.sudo) headers['x-sudo-token'] = 'good-token'
  const req = new NextRequest(`http://localhost:23000${row.url}`, { method: row.method, headers, body: row.body === undefined ? undefined : JSON.stringify(row.body) })
  const res = await mod[row.method](req, { params: Object.assign(Promise.resolve(row.params), row.params) })
  return classify(res.status, await res.json().catch(() => null))
}

async function runHeadless(row: Row, c: Caller): Promise<Obs> {
  m.who.current = c.who
  const chunks = row.body === undefined ? [] : [Buffer.from(JSON.stringify(row.body))]
  const req = {
    url: row.url, method: row.method,
    headers: { authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA', 'content-type': 'application/json', ...(c.sudo ? { 'x-sudo-token': 'good-token' } : {}) },
    [Symbol.asyncIterator]: async function* () { for (const x of chunks) yield x },
    on(event: string, cb: (...a: unknown[]) => void) { if (event === 'data') chunks.forEach((x) => cb(x)); if (event === 'end') cb(); return this },
  } as unknown as IncomingMessage
  const out: { status?: number; body?: string | Buffer } = {}
  const res = { writeHead(s: number) { out.status = s; return this }, setHeader() { return this }, end(p?: string | Buffer) { out.body = p }, headersSent: false } as unknown as ServerResponse
  const { createHeadlessRouter } = await import('../../services/headless-router')
  const handled = await createHeadlessRouter().handle(req, res)
  // Fail loudly: an unserved route would otherwise read as a silent non-refusal
  if (!handled) throw new Error(`headless router did not serve ${row.method} ${row.url}`)
  let json: any = null
  try { json = out.body ? JSON.parse(out.body.toString()) : null } catch { /* non-JSON body */ }
  return classify(out.status, json)
}

beforeEach(() => {
  m.who.current = {}; m.modelOn = false; m.calls.length = 0
  m.agents.clear(); m.sessions.clear()
  const member = { id: MEMBER_ID, name: SESS, label: 'member', program: 'claude', governanceTitle: 'member', sessions: [] }
  m.agents.set(MEMBER_ID, member)
  m.agents.set(MGR_ID, { id: MGR_ID, name: 'hge-parity-mgr', program: 'claude', governanceTitle: 'manager', sessions: [] })
  m.sessions.set(SESS, member)
  m.teams = [
    { id: TEAM, name: 'T', chiefOfStaffId: COS_ID, agentIds: [MEMBER_ID, COS_ID] },
    { id: OTHER_TEAM, name: 'O', chiefOfStaffId: OTHER_COS_ID, agentIds: [OTHER_COS_ID] },
  ]
})

/** Every caller x every row, both modes, run once. */
const observed = new Map<string, { full: Obs; headless: Obs }>()
async function observe(row: Row, c: Caller) {
  const key = `${row.id}|${c.name}`
  if (!observed.has(key)) observed.set(key, { full: await runFull(row, c), headless: await runHeadless(row, c) })
  return observed.get(key)!
}

interface Div { full: Decision; headless: Decision; tracker: string }
const OCVO05B4 = 'TRDD-OCVO05B4 (owner sudo in headless: headless mints and checks no X-Sudo-Token)'
const INCREMENT_B = 'TRDD-HGE9T6VT increment B (PATCH /api/agents/[id] plain-field bodies skip the table in headless)'
/**
 * KNOWN divergences, keyed `rowId|caller`. EXPECTED-DIVERGENCE assertions, never skips: the CURRENT difference is asserted,
 * so closing the gap turns the row red and forces its removal. Rows 151/152 are PATCH /api/agents/[id] with a changeable
 * plain-field body (`name`) on a member / on the MANAGER itself; row 15 (non-changeable `label`) agrees in both modes.
 */
export const KNOWN_DIVERGENCES: Record<string, Div> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 151, 152, 16, 17, 18].map((id) =>
    [`${id}|owner-nosudo`, { full: 'refused', headless: 'passed', tracker: OCVO05B4 } as Div])),
  '151|COS-other-team': { full: 'refused', headless: 'passed', tracker: INCREMENT_B },
  '152|MANAGER': { full: 'refused', headless: 'passed', tracker: INCREMENT_B },
  '152|COS-own-team': { full: 'refused', headless: 'passed', tracker: INCREMENT_B },
  '152|COS-other-team': { full: 'refused', headless: 'passed', tracker: INCREMENT_B },
}
/** Divergences NOT in the brief, found while writing this test. Asserted as current; listed in the box-6 worker report. */
export const UNEXPECTED_DIVERGENCES: Record<string, Div> = {}
/** Body-level (W5) differences on owner-only routes that are NOT decision differences. Key `rowId|caller`. */
export const UNEXPECTED_BODY_DIVERGENCES: Record<string, { full: string; headless: string }> = {
  '17|MANAGER': { full: 'Only the system owner can revive agents', headless: 'Only system owner can revive agents' },
}

describe('pins', () => {
  it('the known-exception table is pinned by count (18 owner-without-sudo + 4 increment B)', () => {
    /** Adding or removing a row must be a deliberate edit of this number */
    expect(Object.keys(KNOWN_DIVERGENCES)).toHaveLength(22)
    expect(Object.values(KNOWN_DIVERGENCES).filter((d) => d.tracker === OCVO05B4)).toHaveLength(18)
    expect(Object.values(KNOWN_DIVERGENCES).filter((d) => d.tracker === INCREMENT_B)).toHaveLength(4)
  })
  it('the unexpected tables are pinned by count', () => {
    expect(Object.keys(UNEXPECTED_DIVERGENCES)).toHaveLength(0)
    expect(Object.keys(UNEXPECTED_BODY_DIVERGENCES)).toHaveLength(1)
  })
  it('the matrix covers 18 non-delegated strict routes (row 15 split into 3 bodies: ids 15, 151, 152) and 7 callers', () => {
    expect(new Set(ROWS.map((r) => `${r.method} ${r.template}`)).size).toBe(18)
    expect(ROWS).toHaveLength(20)
    expect(CALLERS).toHaveLength(7)
  })
  it('every row template is a strict registry key (the matrix really covers strict routes)', async () => {
    const reg = JSON.parse((await import('node:fs')).readFileSync(process.cwd() + '/security-registry.json', 'utf8'))
    const text = JSON.stringify(reg)
    for (const r of ROWS) expect(text, `${r.method} ${r.template}`).toContain(r.template)
  })
})

describe('controls — the harness discriminates', () => {
  it('full mode: the system owner WITHOUT a token is refused sudo_required (the REAL requireSudoToken is live)', async () => {
    /** The guard is not stubbed: a missing header must refuse */
    const { full } = await observe(byId(4), CALLERS[1])
    expect(full).toMatchObject({ decision: 'refused', status: 403, error: 'sudo_required' })
  })
  it('POSITIVE CONTROL (agree on an allow) — owner with a sudo token passes the gate on POST /api/agents in both modes', async () => {
    const { full, headless } = await observe(byId(4), CALLERS[0])
    expect([full.decision, headless.decision]).toEqual(['passed', 'passed'])
  })
  it('POSITIVE CONTROL (agree on a refusal) — a MEMBER on POST /api/agents/import is refused aid_title_forbidden in both modes', async () => {
    const { full, headless } = await observe(byId(18), CALLERS[6])
    expect([full.decision, headless.decision]).toEqual(['refused', 'refused'])
    expect([full.error, headless.error]).toEqual(['aid_title_forbidden', 'aid_title_forbidden'])
  })
  it('a refusal and an allow in the SAME row differ (MANAGER passes, MEMBER is refused on POST /api/agents)', async () => {
    const a = await observe(byId(4), CALLERS[2]); const b = await observe(byId(4), CALLERS[6])
    expect([a.full.decision, a.headless.decision, b.full.decision, b.headless.decision]).toEqual(['passed', 'passed', 'refused', 'refused'])
  })
  it('one DELEGATED route (DELETE /api/agents/cemetery) is SAME for owner+sudo, owner-nosudo and MEMBER', async () => {
    const got: string[] = []
    for (const c of [CALLERS[0], CALLERS[1], CALLERS[6]]) {
      const f = await runFull(DELEGATED, c); const h = await runHeadless(DELEGATED, c)
      got.push(`${c.name}:${f.decision}/${h.decision}`)
    }
    expect(got).toEqual(['owner+sudo:passed/passed', 'owner-nosudo:refused/refused', 'MEMBER(self):refused/refused'])
  })
})

describe('parity — same caller, same route, same authorization decision', () => {
  for (const row of ROWS) for (const c of CALLERS) {
    const key = `${row.id}|${c.name}`
    const exc = KNOWN_DIVERGENCES[key] ?? UNEXPECTED_DIVERGENCES[key]
    it(`${row.method} ${row.template} (row ${row.id}) as ${c.name}: ${exc ? 'EXPECTED DIVERGENCE' : 'SAME'}`, async () => {
      const { full, headless } = await observe(row, c)
      if (exc) {
        expect({ full: full.decision, headless: headless.decision }).toEqual({ full: exc.full, headless: exc.headless })
      } else {
        expect(headless.decision, `full=${full.status} ${full.error} | headless=${headless.status} ${headless.error}`).toBe(full.decision)
      }
    })
  }
})

describe('W5 — the non-owner response body on owner-only routes is identical in both modes', () => {
  for (const row of [byId(17), byId(18)]) for (const c of CALLERS.slice(2)) {
    const key = `${row.id}|${c.name}`
    const exc = UNEXPECTED_BODY_DIVERGENCES[key]
    it(`${row.method} ${row.template} as ${c.name}: ${exc ? 'EXPECTED BODY DIVERGENCE' : 'identical error + message'}`, async () => {
      const { full, headless } = await observe(row, c)
      if (exc) {
        expect(full.error + full.message).toBe(exc.full)
        expect(headless.error + headless.message).toBe(exc.headless)
      } else {
        expect({ status: headless.status, error: headless.error, message: headless.message }).toEqual({ status: full.status, error: full.error, message: full.message })
      }
    })
  }
})
