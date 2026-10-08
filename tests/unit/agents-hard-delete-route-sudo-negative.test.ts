import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

/**
 * TRDD-A50RC5G8 — full-mode DELETE /api/agents/[id] is classified "strict" in
 * security-registry.json: the route handler must refuse a system owner who has not
 * presented a fresh X-Sudo-Token. The REAL route handler runs and the REAL
 * requireSudoToken guard runs (unmocked); only the identity bridge
 * (authenticateFromRequest) and the sudo token store (verifyAndConsumeSudoToken) are
 * replaced — the same seams tests/unit/cemetery-route-owner-check.test.ts replaces.
 * buildAuthContext stays REAL so the guard's isSystemOwner branch is production code.
 *
 * This is NOT a duplicate of tests/governance/r32-agents-never-sudo.test.ts: that file
 * calls requireSudoToken as a bare function; here the request flows through the route's
 * own DELETE handler, so deleting the route's requireSudoToken call makes the PIN case
 * below fail (the handler would proceed to DeleteAgent and return 200).
 */
const m = vi.hoisted(() => ({
  auth: vi.fn() as import('vitest').Mock<(...a: any[]) => any>,
  deleteAgent: vi.fn() as import('vitest').Mock<(...a: any[]) => any>,
  modelOn: vi.fn(() => false),
}))

vi.mock('@/lib/sudo-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/sudo-auth')>()
  return {
    ...actual,
    verifyAndConsumeSudoToken: (t: string | null, ...r: never[]) =>
      t === 'good-token'
        ? { ok: true }
        : (actual.verifyAndConsumeSudoToken as (...a: unknown[]) => unknown)(t, ...r),
  }
})
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: (r: NextRequest) => m.auth(r) }
})
vi.mock('@/lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn(),
}))
vi.mock('@/services/element-management-service', async (orig) => {
  const actual = await orig<typeof import('@/services/element-management-service')>()
  return { ...actual, DeleteAgent: (...a: unknown[]) => m.deleteAgent(...a) }
})

import { DELETE } from '@/app/api/agents/[id]/route'

const ID = '33333333-3333-4333-8333-333333333333'
/** No agentId ⇒ the REAL buildAuthContext computes isSystemOwner = true (model OFF). */
const OWNER = {}

const call = (headers: Record<string, string> = {}) =>
  DELETE(new NextRequest(`http://localhost:23000/api/agents/${ID}`, { method: 'DELETE', headers }), {
    params: Promise.resolve({ id: ID }),
  })

beforeEach(() => {
  m.auth.mockReset()
  m.modelOn.mockReset()
  m.modelOn.mockReturnValue(false)
  m.deleteAgent.mockReset()
  m.deleteAgent.mockImplementation(async (_id: string, o: { hard?: boolean }) => ({
    success: true,
    hard: !!o.hard,
  }))
})

describe('TRDD-A50RC5G8 — DELETE /api/agents/[id] sudo gate (full mode, real guard)', () => {
  it('PIN — owner auth WITHOUT an x-sudo-token header is refused 403 sudo_required/missing and DeleteAgent never runs', async () => {
    /** The gate whose deletion this pin exists to catch (NEUTER 1 reddens here) */
    m.auth.mockReturnValue(OWNER)
    const res = await call()
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({
      error: 'sudo_required',
      reason: 'missing',
      route: 'DELETE /api/agents/[id]',
    })
    expect(m.deleteAgent).not.toHaveBeenCalled()
  })

  it('POSITIVE CONTROL — the same owner WITH an accepted token passes the sudo arm and reaches DeleteAgent', async () => {
    /** Proves the 403 above is the sudo arm deciding, not a dead route */
    m.auth.mockReturnValue(OWNER)
    const res = await call({ 'x-sudo-token': 'good-token' })
    expect(res.status).toBe(200)
    expect(m.deleteAgent).toHaveBeenCalledTimes(1)
    expect(m.deleteAgent.mock.calls[0][0]).toBe(ID)
  })
})
