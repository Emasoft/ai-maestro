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
 * DECISION DEFINITION. A response is a REFUSAL iff its status is 403 AND (its `error` is one of REFUSAL_CODES OR its `error` or
 * `message` text EQUALS, exactly, a string pinned for that route in REFUSAL_MESSAGES). No substring matching: an unrelated 403
 * must not read as a refusal. Everything else (200, 400, 404, 409, 500 from missing fixtures, a 403 that is a gate failure
 * after authorization) is PASSED-AUTHORIZATION. A refusal is further CATEGORISED `code` (matched by REFUSAL_CODES) or `message`
 * (matched by a pinned exact string); both modes must agree on the category too. A 401 in either mode means the identity stub
 * is broken (unauthenticated), never a decision, and is asserted absent. The compared value is `passed` or `refused`.
 */
export const REFUSAL_CODES = ['aid_title_forbidden', 'sudo_required', 'agent_policy_undefined']
/**
 * Message-matched refusals: the exact `error`/`message` text a route's own handler emits (no code field), pinned per route
 * `METHOD template`. Both modes of a route may emit the same string, so one list serves both.
 */
export const REFUSAL_MESSAGES: Record<string, string[]> = {
  'DELETE /api/agents/[id]/session': [
    'Chief-of-Staff can only delete-session agents in their own team',
    'No agent can modify itself via the AI Maestro API',
    'autonomous cannot delete-session other agents',
  ],
  'DELETE /api/teams/[id]/orchestrator': ['Access denied: only the MANAGER or this team\u2019s Chief-of-Staff may change the orchestrator slot.'],
  'PUT /api/teams/[id]/orchestrator': ['Access denied: only the MANAGER or this team\u2019s Chief-of-Staff may change the orchestrator slot.'],
  'PATCH /api/agents/[id]': ['Only MANAGER or owning Chief-of-Staff can update this agent'],
  'POST /api/agents/cemetery': ['Only the system owner can revive agents'],
  'POST /api/governance/password': ['Forbidden \u2014 system owner only'],
}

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
type Category = 'code' | 'message' | 'none'
interface Obs { decision: Decision; category: Category; status: number | undefined; error: string; message: string }
function classify(routeKey: string, status: number | undefined, json: any): Obs {
  const err = typeof json?.error === 'string' ? json.error : ''
  const message = typeof json?.message === 'string' ? json.message : ''
  const byCode = REFUSAL_CODES.includes(err)
  const pinned = REFUSAL_MESSAGES[routeKey] ?? []
  const byMessage = !byCode && [err, message].some((t) => t !== '' && pinned.includes(t))
  const refused = status === 403 && (byCode || byMessage)
  return { decision: refused ? 'refused' : 'passed', category: !refused ? 'none' : byCode ? 'code' : 'message', status, error: err, message }
}

async function runFull(row: Row, c: Caller): Promise<Obs> {
  m.who.current = c.who
  const mod = (await import(/* @vite-ignore */ `@/app/api/${row.mod}`)) as Record<string, (r: NextRequest, ctx: unknown) => Promise<Response>>
  const headers: Record<string, string> = { 'content-type': 'application/json', authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA' }
  if (c.sudo) headers['x-sudo-token'] = 'good-token'
  const req = new NextRequest(`http://localhost:23000${row.url}`, { method: row.method, headers, body: row.body === undefined ? undefined : JSON.stringify(row.body) })
  const res = await mod[row.method](req, { params: Object.assign(Promise.resolve(row.params), row.params) })
  return classify(`${row.method} ${row.template}`, res.status, await res.json().catch(() => null))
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
  return classify(`${row.method} ${row.template}`, out.status, json)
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
export const UNEXPECTED_BODY_DIVERGENCES: Record<string, { full: string; headless: string }> = {}
/**
 * Rows where both modes refuse but categorise the refusal differently, so the refusal does not come from the same place.
 * Row 9 (DELETE /api/agents/[id]/session) was here until TRDD-FUAK2C18: full mode's inline handler answers `{ error: <text> }`
 * with no code, headless's central gate answered `aid_title_forbidden` + the same text as message. Deferring the route to its
 * handler in headless (HEADLESS_DEFER_TO_HANDLER) made both modes answer the handler's shape, so the three row-9 entries
 * (COS-other-team, AUTONOMOUS, MEMBER(self)) are GONE and the count below is 4, not 7.
 * Rows 151/152 as AUTONOMOUS and MEMBER (PATCH /api/agents/[id], plain-field `name` body): full mode's table answers
 * `aid_title_forbidden`, headless's handler answers its inline text (the increment B gap). Same decision, different
 * client-visible shape. Asserted as current.
 */
export const UNEXPECTED_CATEGORY_DIVERGENCES: Record<string, { full: Category; headless: Category }> = {
  ...Object.fromEntries(['151', '152'].flatMap((id) => ['AUTONOMOUS', 'MEMBER(self)'].map((c) => [`${id}|${c}`, { full: 'code' as Category, headless: 'message' as Category }]))),
}
/** Routes whose refusals are message-matched in full mode, so their refusal is not the gate's code and gate attribution (aid_title_forbidden) is not determinable. */
export const GATE_ATTRIBUTION_SKIPPED_ROUTES = ['DELETE /api/agents/[id]/session', 'DELETE /api/teams/[id]/orchestrator', 'PUT /api/teams/[id]/orchestrator', 'PATCH /api/agents/[id]', 'POST /api/agents/cemetery']

describe('pins', () => {
  it('the known-exception table is pinned by count (18 owner-without-sudo + 4 increment B)', () => {
    /** Adding or removing a row must be a deliberate edit of this number */
    expect(Object.keys(KNOWN_DIVERGENCES)).toHaveLength(22)
    expect(Object.values(KNOWN_DIVERGENCES).filter((d) => d.tracker === OCVO05B4)).toHaveLength(18)
    expect(Object.values(KNOWN_DIVERGENCES).filter((d) => d.tracker === INCREMENT_B)).toHaveLength(4)
  })
  it('the unexpected tables are pinned by count', () => {
    expect(Object.keys(UNEXPECTED_DIVERGENCES)).toHaveLength(0)
    expect(Object.keys(UNEXPECTED_CATEGORY_DIVERGENCES)).toHaveLength(4)
    expect(Object.keys(UNEXPECTED_BODY_DIVERGENCES)).toHaveLength(0)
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


/**
 * TRDD-FUAK2C18 — the DEFERRED route's own contract, pinned.
 *
 * The deferral (HEADLESS_DEFER_TO_HANDLER) makes the headless central gate stop judging
 * DELETE /api/agents/[id]/session and lets the handler decide. The parity table above only
 * asserts that the two modes AGREE, which is vacuous for a caller whose verdict is an ALLOW:
 * a wrong allow passes in both modes. This block pins the ACTUAL decision for the caller
 * classes the deferral touches, so the deferral's real effect is covered and a regression
 * in it is visible.
 *
 * WHAT THE DEFERRAL ACTUALLY DOES — MEASURED, and NOT what a first reading suggests:
 * it does NOT enable any grant. The table's `delete-session` policy grants `cosOwnTeam`
 * (lib/authorization.ts:310), so the own-team COS was allowed by the GATE too, before the
 * deferral: removing the defer entry does NOT change the COS's decision. What the deferral
 * changes is the ENVELOPE of a REFUSAL — the gate answers {error:'aid_title_forbidden'},
 * the handler answers the authorize() reason as the error string. The three callers the
 * card is about (COS-other-team, AUTONOMOUS, MEMBER(self)) are exactly the ones whose
 * refusals moved from the gate's code to the handler's text, so the envelope is pinned for
 * ALL THREE, not for one.
 *
 * The other caller classes, measured 2026-10-20 with a throwaway probe (this file's harness
 * cannot express a model-ON user or an IBCT credential):
 *  - model-ON non-owner USER -> 200 in BOTH modes. NOT a deferral regression: full mode's own
 *    session-only branch is equally permissive, because the service's Gate 0 rebuilds its
 *    authResult from {agentId, governanceTitle, teamId} only and so drops the userId that
 *    authorize() needs to refuse a non-owner user (lib/authorization.ts:379). Both modes agree,
 *    and the agreement is the point — the deferral makes headless match full mode. The
 *    underlying permissiveness is a pre-existing defect of the service, filed as
 *    TRDD-1XK1DGKH; it is not what this block tests.
 *  - IBCT credential     -> 401 in BOTH modes. The handler authenticates with the SYNC
 *    authenticateAgent, which has no IBCT branch (lib/agent-auth.ts:273-279 calls the sync
 *    function), so an `eyJ` token 401s on the handler in BOTH modes; the headless gate's ASYNC
 *    validation is the only place that understands it, and deferring means the handler's 401
 *    wins. Headless therefore 401s exactly where full mode 401s.
 *  - `?deleteAgent=true` -> the delegation to the full-mode twin is UNCHANGED by the deferral
 *    (it is a separate branch of the handler, services/headless-router.ts:1441), and the twin
 *    runs requireSudoToken itself, so the route stays gated.
 */
describe('TRDD-FUAK2C18 — the deferred route\'s own contract, pinned per caller class', () => {
  /** The three callers whose refusal moved from the gate's code to the handler's text. */

  /**
   * The three callers whose refusal moved from the gate's code to the handler's text, DERIVED
   * from CALLERS by agent id — the ids are the stable fixture identity, while the NAMES are what
   * a rename would change. A hand-copied literal here would drift from CALLERS silently: a
   * fixture identity edited in CALLERS would leave this copy testing a caller the matrix no
   * longer has.
   *
   * Each caller carries ITS OWN expected reason. The reason is NOT looked up by position in
   * REFUSAL_MESSAGES, because that list is a set of pinned strings for the ROUTE and its order
   * is not the caller's. (An earlier version indexed it positionally and paired MEMBER(self)
   * with AUTONOMOUS's reason: the test caught it, which is what it is for.)
   *
   * WHY the reasons are written here and not taken from REFUSAL_MESSAGES: the two lists hold
   * DIFFERENT things. REFUSAL_MESSAGES is the set of refusal texts this ROUTE can produce, used
   * by classify() to decide whether a 403 is a refusal at all. The reasons here are the per-caller
   * expectation of WHICH authorize() branch refused. So the file holds the same string twice,
   * deliberately — and the ENVELOPE TEST is the drift detector: it compares the RUNTIME message
   * against the string written here, so a reworded reason in lib/authorization.ts turns it red
   * (and the fix is to update this literal). A cross-check against REFUSAL_MESSAGES could not
   * catch that reword — both sides would be authored constants — so it asserted nothing about
   * the drift that matters and was removed.
   */
  // The three ids the refused callers are DERIVED from, in the order REFUSED_CALLERS lists
  // them. Kept beside the list so the expected side of the resolution assertion is the
  // fixture's own identity, and the two lists cannot drift apart by reordering.
  const EXPECTED_REFUSED_IDS = [OTHER_COS_ID, AUTO_ID, MEMBER_ID]
  const REFUSED_CALLERS: { caller: Caller; reason: string }[] = [
    { caller: CALLERS.find((c) => c.who.agentId === OTHER_COS_ID)!, reason: 'Chief-of-Staff can only delete-session agents in their own team' },
    { caller: CALLERS.find((c) => c.who.agentId === AUTO_ID)!, reason: 'autonomous cannot delete-session other agents' },
    { caller: CALLERS.find((c) => c.who.agentId === MEMBER_ID)!, reason: 'No agent can modify itself via the AI Maestro API' },
  ]
  it('the own-team COS is ALLOWED in both modes — the table grants cosOwnTeam, so the gate allowed it too', async () => {
    // NOT the deferral's effect: the deferral does not grant anything. This pins the ABSOLUTE
    // verdict for the one caller on this route whose verdict is an allow, which the parity
    // loop's agreement-only assertion cannot express (it would pass if BOTH modes refused).
    // SEQUENTIAL on purpose, not Promise.all: runFull and runHeadless both write the shared
    // identity bridge (m.who.current) and the mocked registries, so running them concurrently
    // would race on that shared state. Fresh, not `observe()`: observe() memoises into a
    // module-level map that is never cleared, so reading it here would make this test depend on
    // the parity loop (registered earlier, so it runs first) having computed this key.
    const full = await runFull(byId(9), CALLERS[3])
    const headless = await runHeadless(byId(9), CALLERS[3])
    expect({ full: full.decision, headless: headless.decision }).toEqual({ full: 'passed', headless: 'passed' })
  })
  it('the deferral is LOAD-BEARING for the refusal ENVELOPE, and the three callers\' refusal REASONS differ (three authorize() branches)', async () => {
    const gate = await import('@/lib/headless-strict-gate')
    const key = 'DELETE /api/agents/[id]/session'
    // RESOLUTION, asserted HERE and not in a separate test: `REFUSED_CALLERS` is built at
    // MODULE scope (CALLERS.find runs when the const is initialised), so a renamed or removed
    // fixture id yields `caller: undefined` BEFORE any test body runs. Asserting it in a
    // separate `it` would make the diagnostic depend on REGISTRATION ORDER — that test would
    // report first only while it stays registered above this one. Asserting it HERE makes the
    // failure a named assertion failure in the test that actually dereferences the value,
    // whatever the order.
    // WHAT IT COVERS: the id RESOLVES to a caller in CALLERS. It does NOT cover a fixture whose
    // id survived but whose `who` changed (a different title or team at the same id) — that
    // drift surfaces as the message assertion going red, not as this check.
    // The compared strings carry BOTH ids, so the failure names the id that broke rather than
    // only the position: `every` short-circuits and gave no position at all, and a bare
    // 'UNRESOLVED' would leave the reader mapping position -> caller by hand.
    expect(
      REFUSED_CALLERS.map((r, i) => `${EXPECTED_REFUSED_IDS[i]} -> ${r.caller?.who.agentId ?? 'UNRESOLVED'}`),
      'a refused caller id does not resolve in CALLERS — a fixture id was renamed or removed',
    ).toEqual(EXPECTED_REFUSED_IDS.map((id) => `${id} -> ${id}`))
    expect(gate.HEADLESS_DEFER_TO_HANDLER.has(key)).toBe(true)
    // The SAME input, with and without the defer entry: the deferral is what turns the gate's
    // code envelope into "the handler decides". A regression that restored the gate's code for
    // ONE of the three callers while leaving the others on the handler path would pass a
    // single-caller test; this asserts all three.
    //
    // WHY the message is pinned and not just the code: `status` and `body.error` are IDENTICAL
    // for every refusal the gate makes, so an assertion on them alone holds for ANY refusal and
    // cannot fail for the reason this test names. The MESSAGE is the only field that carries
    // WHICH authorize() branch refused, and the three callers hit three different branches
    // (the own-team COS rule, the all-other-titles tail, the self-target rule) — so the three
    // messages differ. The per-caller `toBe(reason)` assertions below are what prove the
    // distinctness: they compare the RUNTIME message against each caller's own expected one.
    //

    // HOW TO PROVE THIS ASSERTION IS NOT VACUOUS (the neuter recipe; measured 2026-10-20).
    // There is deliberately NO "POSITIVE CONTROL" test beside this one: a control that injects a
    // constant message and asserts the injection took effect proves the INJECTION, not that
    // this test can fail, and a test whose title certifies a property it does not test is worse
    // than no test. The property is established by the NEUTER, and the recipe is here so it can
    // be re-run:
    //   in lib/headless-strict-gate.ts's headlessStrictDecision, replace
    //     `const { status, ...body } = denial`
    //   with
    //     `const { status, ...body } = { ...denial, message: 'NEUTER_CONSTANT' }`
    // Then: THIS test goes red (its per-caller message no longer matches) — and so do NINE
    // OTHERS, the W5 body-parity tests on POST /api/agents/cemetery (4) and
    // POST /api/agents/import (5). They go red because a constant message also breaks their
    // "both modes' response bodies are identical" comparison, so they ARE message-sensitive.
    // (Measured 2026-10-20: 10 failures, 1 here + 9 W5.)
    // WHAT THE NEUTER PROVES: this test's message assertion is LOAD-BEARING — it goes red when
    // the message is made constant. It does NOT prove that this is the only test pinning a
    // per-caller reason; that is a statement about the OTHER 9 tests' source, which the neuter
    // does not measure. The neuter's 10 reds show that 10 tests are message-sensitive, nothing
    // more; the discriminator between this one and the W5 nine is visible in this file — the W5
    // nine compare the two modes' bodies to EACH OTHER, while the per-caller `toBe(reason)`
    // assertions below compare the RUNTIME message to a per-caller expected branch text.
    // The deferral is a ROUTE-level property: the gate's defer lookup is keyed by the route
    // (lib/headless-strict-gate.ts: `tables.deferToHandler.has(key)`), not by the caller, so
    // every caller on this route defers. Asserted ONCE, here, for ONE caller — the subject is
    // a single caller's identity because the gate needs one to build a decision at all, and
    // the caller's identity is irrelevant to a route-keyed lookup. (A caller-sensitive defer
    // lookup would make this assertion go red for a reason this comment does not claim.)

    expect(
      gate.headlessStrictDecision(
        { auth: REFUSED_CALLERS[0].caller.who as any, method: 'DELETE', template: '/api/agents/[id]/session', rawPathname: `${A}/session`, delegated: false },
      ),
      'with the deferral the gate must defer',
    ).toBeNull()
    // The filter removed THIS ROUTE's entry and nothing else. A COUNT cannot show that (a Set
    // holds distinct values, so `size - size` is 1 whenever `key` is in the set — which the
    // `has(key)` assertion above already pins), and a MEMBERSHIP check cannot either: it
    // would compare the filter's own output against a set built FROM that same output, which
    // is true by construction whatever the filter does.
    // What CAN fail is the removal being too BROAD, and that is a BEHAVIOURAL question: with
    // this route's entry gone, the gate must still DEFER for every OTHER deferred route. The
    // check below asks the gate about a different route, so a filter that dropped a second
    // route's entry turns it red. It is asserted ONCE, here, outside the per-caller loop,
    // because it is about the CONSTRUCTION of the injected set, not about any one caller.
    const noDefer = {
      ...gate.REAL_HEADLESS_STRICT_TABLES,
      deferToHandler: new Set([...gate.HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== key)),
    }
    for (const otherKey of [...gate.HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== key)) {
      expect(
        gate.headlessStrictDecision(
          { auth: REFUSED_CALLERS[0].caller.who as any, method: otherKey.split(' ')[0], template: otherKey.split(' ')[1], rawPathname: `/x${otherKey.split(' ')[1]}`, delegated: false },
          noDefer,
        ),
        `removing this route defer entry must leave ${otherKey} deferred`,
      ).toBeNull()
    }
    for (const { caller: c, reason } of REFUSED_CALLERS) {
      const input = {
        auth: c.who as any, method: 'DELETE', template: '/api/agents/[id]/session',
        rawPathname: `${A}/session`, delegated: false,
      }
      // WITHOUT this route's defer entry: the gate decides, and its envelope is the code, not
      // the handler's text. `noDefer` is built ONCE above, outside this loop.
      const denied = gate.headlessStrictDecision(input, noDefer)
      expect(denied, `${c.name}: without the defer entry the gate must decide the refusal itself`).not.toBeNull()
      expect(denied!.status, c.name).toBe(403)
      expect(denied!.body.error, c.name).toBe('aid_title_forbidden')
      expect(denied!.body.message, `${c.name}: the refusal REASON identifies which authorize() branch refused`).toBe(reason)
    }
  })
  it('the deferral is conditional on the route having an agent rule — a defer entry without one fails closed', async () => {
    const gate = await import('@/lib/headless-strict-gate')
    const { STRICT_AGENT_RULES } = await import('@/lib/sudo-guard')
    for (const key of gate.HEADLESS_DEFER_TO_HANDLER) {
      expect(Object.keys(STRICT_AGENT_RULES), `${key} has no agent rule, so its deferral is inert`).toContain(key)
    }
  })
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

describe('matcher strictness — a refusal is a 403 with a known code or an exact pinned text', () => {
  it('no row, caller or mode returns 401 (a 401 means the identity stub is broken, not a decision)', async () => {
    for (const row of ROWS) for (const c of CALLERS) {
      const { full, headless } = await observe(row, c)
      expect([`${row.id}|${c.name}|full|${full.status}`, `${row.id}|${c.name}|headless|${headless.status}`].filter((s) => s.endsWith('|401'))).toEqual([])
    }
  })
  it('classify: a 403 whose text merely CONTAINS a refusal phrase is not a refusal; the exact pinned text is', () => {
    expect(classify('POST /api/x', 403, { error: 'rate limited: not authorized for burst traffic' }).decision).toBe('passed')
    expect(classify('POST /api/agents/cemetery', 403, { error: 'Only the system owner can revive agents' })).toMatchObject({ decision: 'refused', category: 'message' })
    expect(classify('POST /api/agents/cemetery', 403, { error: 'Only the system owner can revive agents (extra)' }).decision).toBe('passed')
    expect(classify('POST /api/agents/cemetery', 200, { error: 'Only the system owner can revive agents' }).decision).toBe('passed')
    expect(classify('POST /api/x', 403, { error: 'aid_title_forbidden' })).toMatchObject({ decision: 'refused', category: 'code' })
  })
  it('both modes categorise a shared refusal the same way (code vs pinned message), except the pinned category divergences', async () => {
    for (const row of ROWS) for (const c of CALLERS) {
      const key = `${row.id}|${c.name}`
      const { full, headless } = await observe(row, c)
      if (full.decision !== 'refused' || headless.decision !== 'refused') continue
      const exc = UNEXPECTED_CATEGORY_DIVERGENCES[key]
      expect({ key, full: full.category, headless: headless.category }, key).toEqual({ key, full: exc?.full ?? headless.category, headless: exc?.headless ?? full.category })
    }
  })
  it('every pinned category divergence is still a divergence (closing the gap forces its removal)', async () => {
    for (const [key, exc] of Object.entries(UNEXPECTED_CATEGORY_DIVERGENCES)) {
      const [id, name] = key.split('|')
      const { full, headless } = await observe(byId(Number(id)), CALLERS.find((c) => c.name === name)!)
      expect({ full: full.category, headless: headless.category }, key).toEqual(exc)
    }
  })
  it('GATE ATTRIBUTION — where both modes refuse by CODE, the headless error is the same code as full mode (aid_title_forbidden = the table decided)', async () => {
    let gateRows = 0
    for (const row of ROWS) for (const c of CALLERS) {
      const { full, headless } = await observe(row, c)
      if (full.decision !== 'refused' || headless.decision !== 'refused' || full.category !== 'code') continue
      /** A pinned category divergence IS the gate-attribution failure for that row (the headless refusal does not come from the gate) */
      if (UNEXPECTED_CATEGORY_DIVERGENCES[`${row.id}|${c.name}`]) continue
      if (full.error === 'aid_title_forbidden') gateRows++
      expect(headless.error, `${row.id}|${c.name}`).toBe(full.error)
    }
    /** Non-vacuity: the gate decided on many rows */
    expect(gateRows).toBeGreaterThan(40)
  })
  it('gate attribution is not determinable only on the pinned message-category routes (listed in GATE_ATTRIBUTION_SKIPPED_ROUTES)', async () => {
    const skipped = new Set<string>()
    for (const row of ROWS) for (const c of CALLERS) {
      const { full, headless } = await observe(row, c)
      if (full.decision === 'refused' && headless.decision === 'refused' && full.category === 'message') skipped.add(`${row.method} ${row.template}`)
    }
    expect([...skipped].sort()).toEqual([...GATE_ATTRIBUTION_SKIPPED_ROUTES].sort())
  })
})

/**
 * 6b — the 9 FULLY DELEGATED strict routes (FULLY_DELEGATED_STRICT_KEYS: headless forwards them to the full-mode twin). Same
 * decision in both modes for one agent caller (MEMBER) and for the owner WITHOUT a token, and the decision itself is pinned
 * so a broken guard shows even if both modes break together.
 */
const TRDD_ID = 'ABCD1234'
const DELEGATED_ROWS: Row[] = [
  DELEGATED,
  { id: 101, method: 'PUT', template: '/api/teams/[id]', url: `/api/teams/${TEAM}`, body: {}, mod: 'teams/[id]/route', params: { id: TEAM } },
  { id: 102, method: 'POST', template: '/api/governance/password', url: '/api/governance/password', body: {}, mod: 'governance/password/route', params: {} },
  { id: 103, method: 'POST', template: '/api/agents/[id]/transfer', url: `${A}/transfer`, body: {}, mod: 'agents/[id]/transfer/route', params: { id: MEMBER_ID } },
  { id: 104, method: 'PATCH', template: '/api/trdd/[id]', url: `/api/trdd/${TRDD_ID}`, body: {}, mod: 'trdd/[id]/route', params: { id: TRDD_ID } },
  ...['approve', 'refuse', 'promote', 'archive'].map((verb, i): Row => ({ id: 105 + i, method: 'POST', template: `/api/trdd/[id]/${verb}`, url: `/api/trdd/${TRDD_ID}/${verb}`, body: {}, mod: `trdd/[id]/${verb}/route`, params: { id: TRDD_ID } })),
]
/**
 * Expected decision per `METHOD template|caller` (default `refused`). PUT /api/teams/[id] as the owner without a token PASSES
 * the authorization decision in BOTH modes in this fixture: the twin answers 404 `Team not found` before it reaches the sudo
 * check (the team registry its service reads is not the mocked one), so that single cell cannot show the sudo gate; the MEMBER
 * cell of the same route shows the title gate. Status and error are compared too, so a broken delegation shows even where the
 * decision is `passed`. Pinned so it cannot silently widen.
 */
const EXPECTED_6B: Record<string, Decision> = {
  'PUT /api/teams/[id]|owner-nosudo': 'passed',
  /** The trdd twins authorize a MEMBER inside the handler, after body validation (400) and the card lookup (404); the sudo gate (owner-nosudo) is what refuses here */
  ...Object.fromEntries(['PATCH /api/trdd/[id]', 'POST /api/trdd/[id]/approve', 'POST /api/trdd/[id]/refuse', 'POST /api/trdd/[id]/promote', 'POST /api/trdd/[id]/archive'].map((k) => [`${k}|MEMBER(self)`, 'passed' as Decision])),
}
describe('6b — delegated strict routes: same decision in both modes', () => {
  it('the 9 rows are exactly FULLY_DELEGATED_STRICT_KEYS', async () => {
    const { FULLY_DELEGATED_STRICT_KEYS } = await import('../../services/headless-router')
    expect(DELEGATED_ROWS).toHaveLength(9)
    expect(new Set(DELEGATED_ROWS.map((r) => `${r.method} ${r.template}`))).toEqual(new Set(FULLY_DELEGATED_STRICT_KEYS))
  })
  for (const row of DELEGATED_ROWS) for (const c of [CALLERS[1], CALLERS[6]]) {
    it(`${row.method} ${row.template} as ${c.name}: same decision in both modes, pinned`, async () => {
      const full = await runFull(row, c); const headless = await runHeadless(row, c)
      expect({ status: headless.status, error: headless.error, decision: headless.decision }, `full=${full.status} ${full.error}`)
        .toEqual({ status: full.status, error: full.error, decision: full.decision })
      expect(full.decision).toBe(EXPECTED_6B[`${row.method} ${row.template}|${c.name}`] ?? 'refused')
    })
  }
})

/**
 * TRDD-0SRD09AX — DELETE /api/agents/[id]/session?deleteAgent=true. Headless delegates this hard agent delete to the
 * full-mode handler (requireSudoToken + the DeleteAgent pipeline); the session-only path (rows 9) stays in-table, so this key is NOT
 * in FULLY_DELEGATED_STRICT_KEYS. The row is kept out of ROWS so the 18-route/20-row pins above keep describing the non-delegated table.
 * DeleteAgent is mocked at the module boundary and records 'DeleteAgent', which is the proof the query reached the pipeline.
 */
const OTHER_MEMBER_ID = '88888888-8888-4888-8888-888888888888'
const DELETE_AGENT_ROW: Row = { id: 200, method: 'DELETE', template: '/api/agents/[id]/session', url: `${A}/session?deleteAgent=true`, mod: 'agents/[id]/session/route', params: { id: MEMBER_ID } }
const DELETE_AGENT_CALLERS: Caller[] = [
  CALLERS[0], CALLERS[1], CALLERS[2], CALLERS[3], CALLERS[6],
  { name: 'MEMBER(other)', who: { agentId: OTHER_MEMBER_ID, governanceTitle: 'member' }, sudo: false },
]
describe('0SRD09AX — ?deleteAgent=true on the session route: same decision in both modes', () => {
  for (const c of DELETE_AGENT_CALLERS) {
    it(`DELETE /api/agents/[id]/session?deleteAgent=true as ${c.name}: SAME`, async () => {
      const { full, headless } = await observe(DELETE_AGENT_ROW, c)
      expect(headless.decision, `full=${full.status} ${full.error} | headless=${headless.status} ${headless.error}`).toBe(full.decision)
    })
  }
})
describe('0SRD09AX — ?deleteAgent=true reaches the DeleteAgent pipeline, not the session path', () => {
  it('every caller whose auth passes reaches the DeleteAgent pipeline in BOTH modes (a dropped deleteAgent query would run the session path and never call it)', async () => {
    for (const c of [CALLERS[0], CALLERS[2], CALLERS[3]]) {
      m.calls.length = 0
      const h = await runHeadless(DELETE_AGENT_ROW, c)
      const headlessCalls = [...m.calls]
      m.calls.length = 0
      const f = await runFull(DELETE_AGENT_ROW, c)
      expect({ caller: c.name, headless: h.decision, headlessCalls, full: f.decision, fullCalls: [...m.calls] })
        .toEqual({ caller: c.name, headless: 'passed', headlessCalls: ['DeleteAgent'], full: 'passed', fullCalls: ['DeleteAgent'] })
    }
  })
  it('owner without a sudo token is refused sudo_required before the pipeline in headless, as in full mode', async () => {
    m.calls.length = 0
    const h = await runHeadless(DELETE_AGENT_ROW, CALLERS[1])
    expect({ status: h.status, error: h.error, calls: [...m.calls] }).toEqual({ status: 403, error: 'sudo_required', calls: [] })
  })
})
/** Strict registry routes headless does NOT serve (falls through to 404). A newly served one must be reviewed, so the list is pinned. */
export const EXPECTED_UNSERVED_STRICT_ROUTES: string[] = [
  'DELETE /api/auth/dev-token', 'DELETE /api/governance/email', 'DELETE /api/governance/maestro-delegate', 'DELETE /api/settings/marketplaces',
  'GET /api/agents/[id]/block-state', 'PATCH /api/auth/dev-token', 'PATCH /api/settings/agent-plugin-whitelist', 'PATCH /api/settings/auto-update',
  'PATCH /api/settings/security', 'POST /api/agents/[id]/continuity/compact', 'POST /api/agents/[id]/ensure-core', 'POST /api/agents/[id]/panel',
  'POST /api/agents/[id]/prompt/answer', 'POST /api/agents/[id]/queue', 'POST /api/agents/foreign-approvals/[id]/approve',
  'POST /api/agents/foreign-approvals/[id]/reject', 'POST /api/auth/dev-token', 'POST /api/governance/email/configure',
  'POST /api/governance/maestro-delegate', 'POST /api/oauth-rotator/reauth/complete', 'POST /api/oauth-rotator/reauth/start',
  'POST /api/sessions/[id]/kill', 'POST /api/settings/auto-update/run', 'POST /api/system/aid-recover', 'POST /api/teams/create-with-project',
]
describe('strict routes with no headless handler', () => {
  it('the set of strict registry entries headless does not serve is exactly the pinned list (25), each really unserved', async () => {
    const reg = JSON.parse((await import('node:fs')).readFileSync(process.cwd() + '/security-registry.json', 'utf8')).entries as Record<string, string>
    const strict = Object.entries(reg).filter(([, v]) => v === 'strict').map(([k]) => k.replace('_/', ' /'))
    const norm = (s: string) => s.replace(/\[[^\]]+\]/g, '[]')
    const { __listHeadlessRoutesForTest, DELEGATED_STRICT_ROUTES } = await import('../../services/headless-router')
    const served = new Set([...__listHeadlessRoutesForTest().map((r) => norm(`${r.method} ${r.template}`)), ...Object.keys(DELEGATED_STRICT_ROUTES).map(norm)])
    const unserved = strict.filter((k) => !served.has(norm(k)))
    // Really dispatch each candidate: handle() returns false (the caller's 404) only when no route matches
    for (const key of unserved) {
      const [method, template] = key.split(' ')
      const url = template.replace(/\[[^\]]+\]/g, 'x')
      m.who.current = CALLERS[0].who
      const req = { url, method, headers: { authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA', 'x-sudo-token': 'good-token', 'content-type': 'application/json' }, [Symbol.asyncIterator]: async function* () {}, on(_e: string, _cb: unknown) { return this } } as unknown as IncomingMessage
      const out: { status?: number } = {}
      const res = { writeHead(s: number) { out.status = s; return this }, setHeader() { return this }, end() {}, headersSent: false } as unknown as ServerResponse
      const { createHeadlessRouter } = await import('../../services/headless-router')
      expect(await createHeadlessRouter().handle(req, res), `${key} must be unserved (404)`).toBe(false)
    }
    expect(strict).toHaveLength(52)
    expect(EXPECTED_UNSERVED_STRICT_ROUTES).toHaveLength(25)
    expect(unserved.sort()).toEqual([...EXPECTED_UNSERVED_STRICT_ROUTES].sort())
  })
})
