import { describe, it, expect, vi, beforeEach } from 'vitest'
import { promisify } from 'util'

/**
 * TRDD-CAVCTULL — POST /api/agents/creation-helper/kill is system-owner only.
 *
 * The route kills the owner's Haephestos tmux session. It shipped with `enforceAuth`, which proves
 * the caller is authenticated and nothing about whether it may do this, so any agent could kill
 * the owner's wizard. Its only callers are the dashboard's own unload beacon and switch-away fetch
 * (app/page.tsx:146, :455), which carry the owner's session cookie.
 *
 * Self-contained on purpose: the real creation-helper service is NOT loaded (it pulls
 * lib/agent-runtime, which uses child_process) and ONLY `execFile` is overridden in child_process,
 * so no real tmux is ever reached.
 */

const { tmuxCustom, execFileSpy } = vi.hoisted(() => {
  const tmuxCustom = vi.fn(async (..._a: unknown[]) => ({ stdout: '', stderr: '' }))
  const execFileSpy = Object.assign(
    vi.fn((..._a: unknown[]) => undefined),
    { [Symbol.for('nodejs.util.promisify.custom')]: tmuxCustom },
  )
  return { tmuxCustom, execFileSpy }
})

vi.mock('child_process', async (orig) => ({
  ...(await orig<typeof import('child_process')>()),
  execFile: execFileSpy,
}))

// useReal routes to the genuine authenticator (no-credential case); otherwise the stubbed identity.
// Not done via mockImplementation inside the factory: the factory runs lazily at first import and
// would overwrite a mockReturnValue set before that import.
let useReal = false
const mockAuthenticate = vi.fn()
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return {
    ...actual,
    authenticateFromRequest: (...a: unknown[]) =>
      useReal ? (actual.authenticateFromRequest as (...x: unknown[]) => unknown)(...a) : mockAuthenticate(...a),
  }
})

const deleteCreationHelper = vi.fn(async () => ({ data: { ok: true } }))
vi.mock('@/services/creation-helper-service', () => ({
  deleteCreationHelper: (...a: unknown[]) => (deleteCreationHelper as (...x: unknown[]) => unknown)(...a),
}))

const MEMBER = { agentId: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb', governanceTitle: 'member', teamId: null }
const MANAGER = { agentId: 'cccccccc-3333-4333-8333-cccccccccccc', governanceTitle: 'manager', teamId: null }
const OWNER = { agentId: undefined, governanceTitle: undefined, teamId: null }

function req(withCredential: boolean) {
  return new Request('http://localhost/api/agents/creation-helper/kill', {
    method: 'POST',
    headers: withCredential ? { authorization: 'Bearer tok' } : {},
  }) as never
}

async function call(withCredential = true) {
  const { POST } = await import('@/app/api/agents/creation-helper/kill/route')
  return POST(req(withCredential))
}

describe('TRDD-CAVCTULL — creation-helper/kill is owner-only', () => {
  beforeEach(() => {
    useReal = false
    mockAuthenticate.mockReset()
    tmuxCustom.mockClear()
    deleteCreationHelper.mockClear()
  })

  it('the promisify seam is live (guards the spy plumbing)', () => {
    /** Validates the mocked execFile promisifies to the recording function, so "not called" asserts are meaningful */
    expect(promisify(execFileSpy as never)).toBe(tmuxCustom)
  })

  it('refuses a MEMBER and kills nothing', async () => {
    /** Validates an agent may not kill the owner's wizard session */
    mockAuthenticate.mockReturnValue(MEMBER)
    const res = await call()
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/system owner only/i)
    expect(tmuxCustom).not.toHaveBeenCalled()
    expect(deleteCreationHelper).not.toHaveBeenCalled()
  })

  it('refuses even a MANAGER and kills nothing', async () => {
    /** Validates the guard is owner authority, not a governance title */
    mockAuthenticate.mockReturnValue(MANAGER)
    const res = await call()
    expect(res.status).toBe(403)
    expect((await res.json()).error).toMatch(/system owner only/i)
    expect(tmuxCustom).not.toHaveBeenCalled()
    expect(deleteCreationHelper).not.toHaveBeenCalled()
  })

  it('answers 401 with no credential (real authenticator)', async () => {
    /** Validates an unauthenticated caller is rejected before any side effect */
    useReal = true
    const res = await call(false)
    expect(res.status).toBe(401)
    expect(tmuxCustom).not.toHaveBeenCalled()
    expect(deleteCreationHelper).not.toHaveBeenCalled()
  })

  it('POSITIVE CONTROL — the owner kills the wizard session', async () => {
    /** Validates the gate can say yes: tmux kill-session and the service cleanup both run once */
    mockAuthenticate.mockReturnValue(OWNER)
    const res = await call()
    expect(res.status).toBe(200)
    expect(tmuxCustom).toHaveBeenCalledTimes(1)
    expect(tmuxCustom).toHaveBeenCalledWith('tmux', ['kill-session', '-t', '_aim-creation-helper'])
    expect(deleteCreationHelper).toHaveBeenCalledTimes(1)
  })
})
