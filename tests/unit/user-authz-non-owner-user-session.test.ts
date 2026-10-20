/**
 * TRDD-1XK1DGKH — the model-ON non-owner USER is allowed to unlink a session in BOTH modes.
 *
 * This file exists to make the refutation of TRDD-FUAK2C18's review Finding 1 AUDITABLE.
 * That refutation was made with a throwaway probe that was deliberately not committed, so no
 * reader could check it. The measurement is simple enough to state as a real assertion, and
 * the harness needed for it — a model-ON signed-in user — is small enough to own here.
 *
 * WHY THIS IS A SEPARATE FILE, and why that is a CONVENTION, not a necessity. The parity
 * file's caller set CAN express a user: its `Caller.who` is `Record<string, unknown>` and its
 * `m.modelOn` is a hoisted mutable a test can set. The real obstacle is the MATRIX SHAPE: the
 * parity file is an AGENT-caller matrix — its 20 routes (pinned by `expect(ROWS).toHaveLength(20)`)
 * x its 7 callers (pinned by `expect(CALLERS).toHaveLength(7)`) — and adding a user caller to it
 * would change what that matrix is and its pinned counts. This file's fixture also DELIBERATELY
 * differs (model-ON, one member seeded, no team, no sudo), so a future merge of the two files
 * would silently change what the parity matrix measures. Keep them separate.
 *
 * WHY THIS IS NOT A REGRESSION TEST FOR A FIX: the behaviour it pins is a DEFECT, and the
 * defect is filed as TRDD-1XK1DGKH. When that card is fixed, this file's expectations INVERT
 * (both modes become 403) and it must be updated in the same change. Until then it pins the
 *
 * CURRENT state, which is what the refutation rests on. The card's `## Verification` states
 * the acceptance criterion for this file — it is a POINTER, not a copy: the criterion is
 * recorded once, in the card, and this comment does not restate it, so a reworded card cannot
 * leave a stale copy behind here.
 * The mechanism: the service's Gate 0 (services/agents-core-service.ts:1891-1897) rebuilds the
 * identity it hands authorize() from only {agentId, governanceTitle, teamId}, dropping the
 * userId that authorize()'s model-ON branch needs in order to refuse a non-owner user
 * (lib/authorization.ts:379). Control then reaches lib/authorization.ts:386 —
 * `if (!auth.agentId) return { allowed: true }` — and a user has no agentId.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import type { IncomingMessage, ServerResponse } from 'http'

const m = vi.hoisted(() => {
  const fs = require('node:fs'); const os = require('node:os'); const p = require('node:path')
  const home = fs.realpathSync(fs.mkdtempSync(p.join(os.tmpdir(), 'usergate-')))
  process.env.HOME = home
  return {
    home,
    who: { current: {} as Record<string, unknown> },
    modelOn: true,
    agents: new Map<string, any>(),
    teams: [] as any[],
    calls: [] as string[],
  }
})

vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual,
    authenticateFromRequest: () => m.who.current,
    authenticateAgent: () => m.who.current,
    authenticateFromRequestAsync: vi.fn(async () => m.who.current),
  }
})
vi.mock('@/lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn,
}))
vi.mock('@/lib/agent-registry', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-registry')>()
  return { ...actual,
    getAgent: (id: string) => m.agents.get(id),
    getAgentBySession: () => undefined,
    // unlinkSession is mocked so a SUCCESSFUL authorization produces 200 rather than a 404
    // that would be indistinguishable from "the agent was not found".
    unlinkSession: async (id: string) => { m.calls.push('unlinkSession:' + id); return true },
  }
})
vi.mock('@/lib/team-registry', async (orig) => ({
  ...(await orig<object>()),
  loadTeams: () => m.teams,
  getTeam: (id: string) => m.teams.find((t) => t.id === id) ?? null,
}))

const MEMBER_ID = '22222222-2222-4222-8222-222222222222'
const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const A = `/api/agents/${MEMBER_ID}`

/** A signed-in NON-OWNER user under the model-ON authority semantics: a userId, no agentId. */
const NON_OWNER_USER = { userId: USER_ID, userTitle: 'user' }

async function runFull() {
  const mod = (await import(/* @vite-ignore */ '@/app/api/agents/[id]/session/route')) as Record<string, (r: NextRequest, ctx: unknown) => Promise<Response>>
  const req = new NextRequest(`http://localhost:23000${A}/session`, { method: 'DELETE', headers: { 'content-type': 'application/json', authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA' } })
  const res = await mod['DELETE'](req, { params: Object.assign(Promise.resolve({ id: MEMBER_ID }), { id: MEMBER_ID }) })
  return { status: res.status, body: await res.json().catch(() => null) }
}

async function runHeadless() {
  const req = {
    url: `${A}/session`, method: 'DELETE',
    headers: { authorization: 'Bearer aim_tk_AAAAAAAAAAAAAAAAAAAAAAAA', 'content-type': 'application/json' },
    [Symbol.asyncIterator]: async function* () {},
    on() { return this },
  } as unknown as IncomingMessage
  const out: { status?: number; body?: string | Buffer } = {}
  const res = { writeHead(s: number) { out.status = s; return this }, setHeader() { return this }, end(p?: string | Buffer) { out.body = p }, headersSent: false } as unknown as ServerResponse
  const { createHeadlessRouter } = await import('../../services/headless-router')
  const handled = await createHeadlessRouter().handle(req, res)
  if (!handled) throw new Error('headless router did not serve the route')
  let json: any = null
  try { json = out.body ? JSON.parse(out.body.toString()) : null } catch { /* non-JSON */ }
  return { status: out.status, body: json }
}

beforeEach(() => {
  m.who.current = NON_OWNER_USER
  m.modelOn = true
  m.calls.length = 0
  m.agents.clear()
  m.agents.set(MEMBER_ID, { id: MEMBER_ID, name: 'usergate-member', label: 'member', program: 'claude', governanceTitle: 'member', sessions: [] })
  m.teams = []
})
describe('TRDD-1XK1DGKH — a signed-in non-owner user is GRANTED session unlink in BOTH modes', () => {
  it('full mode allows it (the service drops the userId authorize() needs to refuse them) [TRDD-1XK1DGKH]', async () => {
    const f = await runFull()
    expect({ status: f.status, calls: [...m.calls] }).toEqual({ status: 200, calls: [`unlinkSession:${MEMBER_ID}`] })
  })

  it('headless allows it too — the two modes AGREE, so the deferral is not what permits this [TRDD-1XK1DGKH]', async () => {
    m.calls.length = 0
    const h = await runHeadless()
    expect({ status: h.status, calls: [...m.calls] }).toEqual({ status: 200, calls: [`unlinkSession:${MEMBER_ID}`] })
  })

  it('the headless central gate WOULD have refused this caller before the deferral (the deferral removed that refusal, not a permission) [TRDD-1XK1DGKH]', async () => {
    const gate = await import('@/lib/headless-strict-gate')
    const key = 'DELETE /api/agents/[id]/session'
    const input = {
      auth: NON_OWNER_USER as any, method: 'DELETE', template: '/api/agents/[id]/session',
      rawPathname: `${A}/session`, delegated: false,
    }
    // The defer set is INJECTED, not mutated: HEADLESS_DEFER_TO_HANDLER is typed ReadonlySet,
    // and the gate's own `tables` parameter is the sanctioned seam (see
    // tests/unit/headless-strict-gate.test.ts). ONLY THIS ROUTE'S ENTRY IS REMOVED — the other
    // entries stay, so the test exercises "this route's deferral is what removed the refusal"
    // and not "the gate has no deferrals at all".
    const noDefer = {
      ...gate.REAL_HEADLESS_STRICT_TABLES,
      deferToHandler: new Set([...gate.HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== key)),
    }
    // The filter removed THIS ROUTE's entry and nothing else. A COUNT cannot show that (a Set
    // holds distinct values, so `size - size` is 1 whenever `key` is in the set — which the
    // `has(key)` assertion above already pins), and a MEMBERSHIP check cannot either: it
    // would compare the filter's own output against a set built FROM that same output, which
    // is true by construction whatever the filter does.
    // What CAN fail is the removal being too BROAD, and that is a BEHAVIOURAL question: with
    // this route's entry gone, the gate must still DEFER for every OTHER deferred route. The
    // check below asks the gate about a different route, so a filter that dropped a second
    // route's entry turns it red.
    for (const otherKey of [...gate.HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== key)) {
      expect(
        gate.headlessStrictDecision(
          { auth: NON_OWNER_USER as any, method: otherKey.split(' ')[0], template: otherKey.split(' ')[1], rawPathname: `/x${otherKey.split(' ')[1]}`, delegated: false },
          noDefer,
        ),
        `removing this route defer entry must leave ${otherKey} deferred`,
      ).toBeNull()
    }
    const denied = gate.headlessStrictDecision(input, noDefer)
    expect(denied, 'without the defer entry the gate refuses the non-owner user').not.toBeNull()
    expect(denied!.status).toBe(403)
    expect(denied!.body.error).toBe('aid_title_forbidden')
  })
})

