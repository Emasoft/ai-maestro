import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

/**
 * TRDD-8J8J174D — GET /api/agents/creation-helper/toml-preview is owner-only.
 *
 * It had NO auth call, so in full mode a hand-typed bearer reached it (no semantic credential
 * gate), and it fired heartbeatCreationHelper() and read files before any check. It also fell
 * back to an allowed prefix of `/tmp/` when HOME was unset, letting any file under /tmp/ be read.
 *
 * The guard is NOT mocked: the real enforceSystemOwner + real authenticateFromRequest run for the
 * refusal cases (no credential, shaped-but-invalid bearer). Only the owner identity is injected,
 * for the positive control, and only the service's heartbeat is spied.
 */

const mockAuthenticate = vi.fn()
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: (...a: unknown[]) => mockAuthenticate(...a) }
})

const heartbeat = vi.fn(() => undefined)
vi.mock('@/services/creation-helper-service', async (orig) => {
  const actual = await orig<typeof import('@/services/creation-helper-service')>()
  return { ...actual, heartbeatCreationHelper: (...a: unknown[]) => heartbeat(...(a as [])) }
})

const OWNER = { agentId: undefined, governanceTitle: undefined, teamId: null }
const URL_ = 'http://localhost/api/agents/creation-helper/toml-preview?path=/etc/passwd'

function req(headers: Record<string, string> = {}, url = URL_) {
  return new NextRequest(url, { method: 'GET', headers })
}

async function get(r: NextRequest) {
  const mod = await import('@/app/api/agents/creation-helper/toml-preview/route')
  return mod.GET(r)
}

describe('TRDD-8J8J174D — toml-preview is owner-only', () => {
  let savedHome: string | undefined
  beforeEach(async () => {
    savedHome = process.env.HOME
    heartbeat.mockClear()
    mockAuthenticate.mockReset()
    // Default: the REAL authenticator, so the refusal cases exercise the real guard.
    const actual = await vi.importActual<typeof import('@/lib/agent-auth')>('@/lib/agent-auth')
    mockAuthenticate.mockImplementation((r) => actual.authenticateFromRequest(r as never))
  })
  afterEach(() => {
    if (savedHome === undefined) delete process.env.HOME
    else process.env.HOME = savedHome
  })

  it('no credential -> 401 and no heartbeat side effect', async () => {
    /** Validates an unauthenticated caller is refused before heartbeatCreationHelper runs */
    const res = await get(req())
    expect(res.status).toBe(401)
    expect(heartbeat).not.toHaveBeenCalled()
  })

  it('shaped-but-invalid aim_tk_ bearer -> refused and no heartbeat side effect', async () => {
    /** Validates a hand-typed token of the right shape is refused by the real authenticator */
    const res = await get(req({ authorization: `Bearer aim_tk_${'a'.repeat(30)}` }))
    expect([401, 403]).toContain(res.status)
    expect(heartbeat).not.toHaveBeenCalled()
  })

  it('POSITIVE CONTROL — the owner passes the gate and reaches the path check (403 Path not allowed)', async () => {
    /** Validates the gate can say yes: past it, a path outside the Haephestos dir hits the prefix refusal */
    mockAuthenticate.mockReset()
    mockAuthenticate.mockReturnValue(OWNER)
    process.env.HOME = '/tmp/aim-toml-preview-home'
    const res = await get(req({ authorization: 'Bearer tok' }))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe('Path not allowed')
    expect(heartbeat).toHaveBeenCalledTimes(1)
  })

  it('HOME unset with owner auth -> 500, no /tmp fallback', async () => {
    /** Validates the former /tmp/ allowed-prefix fallback is gone: unset HOME is a hard error */
    mockAuthenticate.mockReset()
    mockAuthenticate.mockReturnValue(OWNER)
    delete process.env.HOME
    const res = await get(req({ authorization: 'Bearer tok' }, 'http://localhost/api/agents/creation-helper/toml-preview?path=/tmp/x.agent.toml'))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toMatch(/HOME is not set/)
  })
})
