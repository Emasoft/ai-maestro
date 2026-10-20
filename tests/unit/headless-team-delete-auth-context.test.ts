import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'http'

/**
 * TRDD-2GFGK1QZ — the headless DELETE /api/teams route must not HAND-BUILD isSystemOwner.
 *
 * The defect: the route built its AuthContext by hand, asserting `isSystemOwner: !auth.agentId`
 * — the FLAG-OFF meaning of the flag. The user-authority model's flip lives in exactly one
 * place, buildAuthContext() (lib/agent-auth.ts:401), and the hand-built literal bypassed it.
 * gate0Auth short-circuits on that flag BEFORE authorize() is reached, so no field could
 * recover it downstream.
 *
 * WHAT THIS FILE PINS, and why the assertion is shaped the way it is. The obvious test — "a
 * model-ON non-owner user is refused" — CANNOT fail before the fix, because the central strict
 * gate (lib/headless-strict-gate.ts, invoked at services/headless-router.ts:5151) already
 * refuses that caller BEFORE the handler runs. MEASURED end to end, the pre-fix and post-fix
 * results on that route are identical. So that assertion is a REGRESSION PIN, not a
 * fail-before/pass-after, and it is recorded as such below.
 *
 * The assertion that DOES discriminate is the one on the CONTEXT the route hands to
 * DeleteTeam, observed on the caller the gate ADMITS: the model-ON active MAESTRO. The gate
 * lets that caller through to the handler, so the route's own context becomes observable —
 * and it is where the fix shows: pre-fix the context carried no userId and no userTitle (the
 * hand-built literal), post-fix it carries both, because buildAuthContext() is what produced
 * it. That is the behaviour the model actually depends on, and it is a genuine
 * fail-before/pass-after.
 *
 * The full-mode twin (app/api/teams/[id]/route.ts:264) already used buildAuthContext(auth);
 * this file is the headless side of the same fact, so the two cannot drift apart silently.
 */

const m = vi.hoisted(() => ({
  who: { current: {} as Record<string, unknown> },
  modelOn: true,
  deleteTeam: vi.fn(async (_id: string, _opts: unknown) => ({
    success: true, teamId: 'team-1', teamName: 'Team One', operations: [],
  })),
}))

vi.mock('../../lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('../../lib/agent-auth')>()
  return {
    ...actual,
    authenticateAgent: () => m.who.current,
    authenticateFromRequest: () => m.who.current,
    authenticateFromRequestAsync: vi.fn(async () => m.who.current),
  }
})
vi.mock('../../lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn,
}))
vi.mock('../../services/element-management-service', async (orig) => ({
  ...(await orig<object>()),
  DeleteTeam: (id: string, opts: unknown) => m.deleteTeam(id, opts),
}))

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

const TEAM_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
/** A signed-in non-owner user under the model-ON authority semantics: a userId, no agentId. */
const NON_OWNER_USER = { userId: 'aaaaaaaa-1111-4111-8111-111111111111', userTitle: 'user' }
/** The model-ON ACTIVE MAESTRO. */
const MAESTRO = { userId: 'aaaaaaaa-2222-4222-8222-222222222222', userTitle: 'maestro' }

/** The AuthContext the route handed to DeleteTeam, or undefined if DeleteTeam was never entered. */

function deleteTeamContext(): any {
  const opts: any = m.deleteTeam.mock.calls[0]?.[1]
  return opts?.authContext
}
beforeEach(() => {
  m.who.current = {}
  m.modelOn = true
  m.deleteTeam.mockClear()
})

describe('TRDD-2GFGK1QZ — the headless DELETE /api/teams route derives isSystemOwner from buildAuthContext', () => {
  it('FAIL-BEFORE / PASS-AFTER: the context the route hands DeleteTeam carries the userId and userTitle buildAuthContext produced (the hand-built literal carried neither)', async () => {
    // The model-ON active MAESTRO is the caller the central strict gate ADMITS, so the route's
    // own handler runs and the context it builds becomes observable. Pre-fix that context was
    // { agentId: undefined, isSystemOwner: true, governanceTitle: undefined, teamId: undefined }
    // — no userId, no userTitle — and the assertion below fails on it.
    m.who.current = MAESTRO
    const out = await run('DELETE', `/api/teams/${TEAM_ID}`, { password: 'not-the-real-one' })

    expect(out.status).toBe(200)
    expect(m.deleteTeam).toHaveBeenCalledTimes(1)

    const ctx = deleteTeamContext()
    // The route must have derived the context from buildAuthContext(auth) — which carries the
    // user identity through. A hand-built literal cannot produce these two fields.
    expect(ctx.userId, 'the route handed DeleteTeam a context with no userId — it hand-built the identity').toBe(MAESTRO.userId)
    expect(ctx.userTitle).toBe(MAESTRO.userTitle)
    // And the flag itself comes from the one function that computes it.
    expect(ctx.isSystemOwner).toBe(true)
  })

  it('REGRESSION PIN (passes before the fix too — the central gate refuses first, not the route): a model-ON non-owner user is refused 403 and DeleteTeam is NOT entered', async () => {
    m.who.current = NON_OWNER_USER
    const out = await run('DELETE', `/api/teams/${TEAM_ID}`, { password: 'not-the-real-one' })

    expect(out.status).toBe(403)
    expect(out.json).toMatchObject({ error: 'aid_title_forbidden' })
    expect(m.deleteTeam, 'the refusal must happen BEFORE the destructive call').not.toHaveBeenCalled()
  })

  it('NEGATIVE CONTROL: flag-OFF behaviour is unchanged — the web session is still the system owner and the team IS deleted', async () => {
    m.modelOn = false
    m.who.current = {} // the flag-OFF web session resolves to {} (no userId)
    const out = await run('DELETE', `/api/teams/${TEAM_ID}`, { password: 'not-the-real-one' })

    expect(out.status).toBe(200)
    expect(m.deleteTeam).toHaveBeenCalledTimes(1)
    expect(deleteTeamContext().isSystemOwner).toBe(true)
  })

  it('PARITY: the headless route and the full-mode twin build the SAME context for the same caller (so the two cannot drift apart again)', async () => {
    // The full-mode twin (app/api/teams/[id]/route.ts:264) already used buildAuthContext(auth).
    // Both sides are asked the same question — what does the route hand the service? — and
    // both must answer with a context that carries the user identity through.
    const { buildAuthContext } = await import('../../lib/agent-auth')
    const expected = buildAuthContext(MAESTRO as never)

    m.who.current = MAESTRO
    await run('DELETE', `/api/teams/${TEAM_ID}`, { password: 'not-the-real-one' })

    const ctx = deleteTeamContext()
    expect(ctx.userId).toBe(expected.userId)
    expect(ctx.userTitle).toBe(expected.userTitle)
    expect(ctx.isSystemOwner).toBe(expected.isSystemOwner)
  })
})