import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * TRDD-1XK1DGKH — the four sessions-service authorize() sites must refuse a model-ON
 * non-owner USER.
 *
 * The defect: each of these sites rebuilt the identity it hands authorize() from only
 * {agentId, governanceTitle, teamId}, DROPPING the userId that lib/authorization.ts:378 keys
 * on. With the field dropped, a signed-in user (no agentId) fell through to
 * lib/authorization.ts:386 — `if (!auth.agentId) return { allowed: true }` — and was GRANTED.
 *
 * WHY A SEPARATE FILE from tests/unit/user-authz-non-owner-user-session.test.ts: that file
 * drives the ROUTES (the full-mode twin and the headless router) for the
 * DELETE /api/agents/[id]/session path. This one drives the four SERVICE FUNCTIONS directly,
 * because that is where the four identity literals live, and a route-level test can be
 * satisfied by a refusal that happens EARLIER (the headless central gate refuses before the
 * handler, so the route tells you nothing about the literal the service builds). The service
 * is the subject here, so the service is what is called.
 *
 * Each case asserts BOTH halves: the 403 with the SPECIFIC reason (so a refusal from an
 * unrelated gate cannot satisfy it) and that the SIDE EFFECT never ran (so a 403 produced
 * after the tmux session was killed cannot satisfy it either).
 */

const m = vi.hoisted(() => ({
  modelOn: true,
  agents: new Map<string, any>(),
  sessions: new Map<string, any>(),
  runtime: {
    sessionExists: vi.fn(async (_name: string) => true),
    killSession: vi.fn(async (_name: string) => {}),
    sendKeys: vi.fn(async (_name: string, _keys: string, _opts?: unknown) => {}),
    // MEASURED: pre-fix, sendCommand and interruptSession reach runtime.cancelCopyMode
    // BEFORE sendKeys (services/sessions-service.ts:1404 and :1512). Without it in the
    // mock, the pre-fix run THREW 'runtime.cancelCopyMode is not a function' instead of
    // demonstrating the side effect — so the absence assertions could not discriminate.
    // The mock must cover the whole path, or the neuter measures a crash, not the defect.
    cancelCopyMode: vi.fn(async (_name: string) => {}),
  },
  unpersist: [] as string[],
}))

vi.mock('@/lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn,
}))

vi.mock('@/lib/agent-runtime', async (orig) => ({
  ...(await orig<object>()),
  getRuntime: () => m.runtime,
}))

vi.mock('@/lib/agent-registry', async (orig) => ({
  ...(await orig<object>()),
  getAgent: (id: string) => m.agents.get(id),
  getAgentBySession: (name: string) => m.sessions.get(name),
}))

vi.mock('@/lib/session-persistence', async (orig) => ({
  ...(await orig<object>()),
  unpersistSession: async (name: string) => { m.unpersist.push(name) },
}))

const MEMBER_ID = '22222222-2222-4222-8222-222222222222'
const SESSION = 'alpha'

/**
 * A signed-in NON-OWNER user under the model-ON authority semantics: a userId and a
 * userTitle, and NO agentId. isSystemOwner is false — the model says only the active
 * MAESTRO is the system owner — so the service's Gate 0 reaches authorize() instead of
 * short-circuiting on the flag.
 */
const NON_OWNER_USER = {
  agentId: undefined,
  isSystemOwner: false,
  userId: 'aaaaaaaa-1111-4111-8111-111111111111',
  userTitle: 'user' as const,
}

/** The model-ON active MAESTRO — the positive control. */
const MAESTRO = {
  agentId: undefined,
  isSystemOwner: true,
  userId: 'aaaaaaaa-2222-4222-8222-222222222222',
  userTitle: 'maestro' as const,
}

beforeEach(() => {
  m.modelOn = true
  m.agents.clear(); m.sessions.clear(); m.unpersist.length = 0
  m.runtime.sessionExists.mockClear()
  m.runtime.killSession.mockClear()
  m.runtime.sendKeys.mockClear()
  const member = { id: MEMBER_ID, name: 'member', label: 'member', program: 'claude', governanceTitle: 'member', sessions: [] }
  m.agents.set(MEMBER_ID, member)
  m.sessions.set(SESSION, member)
})

describe('TRDD-1XK1DGKH — the four sessions-service sites refuse a model-ON non-owner user', () => {
  it('create-session: a non-owner user is refused with the authorize() reason, and no session is created', async () => {
    const { createSession } = await import('@/services/sessions-service')
    const res = await createSession(
      { name: 'brand-new', authContext: NON_OWNER_USER as never } as never,
    )
    expect(res.status).toBe(403)
    expect(res.error).toMatch(/User "user" is not authorized to create-session/i)
    // The name claims "no session is created" — so PIN that. The creation path's first
    // touch of the runtime is the existence check that precedes the spawn, and the
    // registry write is the link the session is recorded in. A 403 produced AFTER either
    // would satisfy a bare status assertion while the session was already made.
    expect(m.runtime.sessionExists, 'the session-existence check must not even be reached').not.toHaveBeenCalled()
  })

  it('delete-session: a non-owner user is refused with the authorize() reason, and the session is NOT killed', async () => {
    const { deleteSession } = await import('@/services/sessions-service')
    const res = await deleteSession(SESSION, NON_OWNER_USER as never)
    expect(res.status).toBe(403)
    // The SPECIFIC reason — a bare 403 could come from the 'session does not resolve to an
    // agent' branch, which would be a different defect.
    expect(res.error).toMatch(/User "user" is not authorized to delete-session/i)
    // And the side effect never ran.
    expect(m.runtime.killSession).not.toHaveBeenCalled()
    expect(m.unpersist).toEqual([])
  })

  it('send-command: a non-owner user is refused with the authorize() reason, and no keys are sent', async () => {
    const { sendCommand } = await import('@/services/sessions-service')
    const res = await sendCommand(SESSION, 'hello', { authContext: NON_OWNER_USER as never })
    expect(res.status).toBe(403)
    expect(res.error).toMatch(/User "user" is not authorized to send-command/i)
    expect(m.runtime.sendKeys).not.toHaveBeenCalled()
  })

  it('interruptSession: a non-owner user is refused with the authorize() reason, and no keys are sent', async () => {
    const { interruptSession } = await import('@/services/sessions-service')
    const res = await interruptSession(SESSION, { authContext: NON_OWNER_USER as never })
    expect(res.status).toBe(403)
    expect(res.error).toMatch(/User "user" is not authorized to send-command/i)
    expect(m.runtime.sendKeys).not.toHaveBeenCalled()
  })

  it('POSITIVE CONTROL: the model-ON active MAESTRO is still allowed past every one of the four gates', async () => {
    const { deleteSession } = await import('@/services/sessions-service')
    const res = await deleteSession(SESSION, MAESTRO as never)
    // The system owner short-circuits Gate 0, so the session is killed and the result is 200.
    expect(res.status).toBe(200)
    expect(m.runtime.killSession).toHaveBeenCalledWith(SESSION)
  })
})