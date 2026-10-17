import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

/**
 * TRDD-8J8J174D — GET /api/agents/creation-helper/response (full-mode Next route) is owner-only.
 *
 * Only the headless twin was tested. The guard is NOT mocked: the real enforceSystemOwner + real
 * authenticateFromRequest run for the refusal cases (no credential, shaped-but-invalid bearer).
 * Only the owner identity is injected, for the positive control, and only captureResponse is spied.
 */

const mockAuthenticate = vi.fn()
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: (...a: unknown[]) => mockAuthenticate(...a) }
})

const capture = vi.fn(async () => ({ data: { ok: true } }))
vi.mock('@/services/creation-helper-service', async (orig) => {
  const actual = await orig<typeof import('@/services/creation-helper-service')>()
  return { ...actual, captureResponse: (...a: unknown[]) => capture(...(a as [])) }
})

const OWNER = { agentId: undefined, governanceTitle: undefined, teamId: null }
const URL_ = 'http://localhost/api/agents/creation-helper/response'

function req(headers: Record<string, string> = {}) {
  return new NextRequest(URL_, { method: 'GET', headers })
}

async function get(r: NextRequest) {
  const mod = await import('@/app/api/agents/creation-helper/response/route')
  return mod.GET(r)
}

describe('TRDD-8J8J174D — creation-helper/response is owner-only', () => {
  beforeEach(async () => {
    capture.mockClear()
    mockAuthenticate.mockReset()
    // Default: the REAL authenticator, so the refusal cases exercise the real guard.
    const actual = await vi.importActual<typeof import('@/lib/agent-auth')>('@/lib/agent-auth')
    mockAuthenticate.mockImplementation((r) => actual.authenticateFromRequest(r as never))
  })

  it('no credential -> 401 and captureResponse not called', async () => {
    /** Validates an unauthenticated caller is refused before captureResponse runs */
    const res = await get(req())
    expect(res.status).toBe(401)
    expect(capture).not.toHaveBeenCalled()
  })

  it('shaped-but-invalid aim_tk_ bearer -> refused and captureResponse not called', async () => {
    /** Validates a hand-typed token of the right shape is refused by the real authenticator */
    const res = await get(req({ authorization: `Bearer aim_tk_${'a'.repeat(30)}` }))
    expect([401, 403]).toContain(res.status)
    expect(capture).not.toHaveBeenCalled()
  })

  it('forged IBCT (eyJ…) bearer -> refused and captureResponse not called', async () => {
    /** Validates a forged unsigned IBCT JWT is refused (fail closed) by the sync authenticator on the owner-only route */
    const res = await get(req({ authorization: 'Bearer eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhaXA6a2V5OmVkMjU1MTk6eCIsImlzcyI6ImFpcDprZXk6ZWQyNTUxOTp4In0.c2ln' }))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toMatch(/Invalid or expired API key/)
    expect(capture).not.toHaveBeenCalled()
  })

  it('POSITIVE CONTROL — the owner passes the gate and gets the captured response', async () => {
    /** Validates the gate can say yes: owner reaches captureResponse once and gets 200 with its data */
    mockAuthenticate.mockReset()
    mockAuthenticate.mockReturnValue(OWNER)
    const res = await get(req({ authorization: 'Bearer tok' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(capture).toHaveBeenCalledTimes(1)
  })
})
