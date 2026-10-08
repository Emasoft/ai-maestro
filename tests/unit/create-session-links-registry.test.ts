/**
 * createSession marks the registered agent ACTIVE in the registry — REAL lib/agent-registry
 * + REAL services/sessions-service createSession, temp state root. TRDD-963CTSUO box 2.
 *
 * Regression pin for commit cbe131d44: createSession used to spawn the tmux session and
 * persist sessions.json while leaving registry.json at status: 'offline', sessions: [] —
 * an agent invisible to boot-restore (which selects on status === 'active') whenever no UI
 * was polling GET /api/sessions. The fix added the linkSession call
 * (services/sessions-service.ts:1098). This test drives the real createSession against a
 * seeded registry and asserts the flip.
 *
 * REAL: agent-registry (the assertion target), sessions-service, session-env, session-persistence,
 * session-history, session-secret, agent-auth. DOUBLED:
 *  - os.homedir() + os.hostname() -> fixed temp values (the house pattern from
 *    tests/unit/soft-deleted-check-fails-closed-on-unreadable-registry.test.ts; hostname pins
 *    getSelfHostId() so the seeded row's hostId matches the self-host lookup).
 *  - @/lib/agent-runtime getRuntime() -> stub so createSession never spawns real tmux.
 *  - @/services/element-management-service InstallElement + ChangeMetadata -> success stubs:
 *    InstallElement is the R17 defense-in-depth install (would spawn `claude plugin install`
 *    against the agent dir) and ChangeMetadata persists the AID_AUTH secretHash through the
 *    AIO pipeline. Both must not run in a unit test; createSession treats their failure as
 *    non-blocking, so a success stub keeps the path quiet and deterministic.
 * program: 'none' skips the launch block (resolveLaunchArgs, prepareShellForLaunch, keychain
 * preflightPaneKeychain, R17-TRUST) entirely.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import fs from 'fs'
import path from 'path'

const { TMP_HOME } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const realOs = require('os') as typeof import('os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fsm = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const p = require('path') as typeof import('path')
  return { TMP_HOME: fsm.mkdtempSync(p.join(realOs.tmpdir(), 'aim-create-link-')) }
})

vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>()
  return {
    ...actual,
    default: { ...actual, homedir: () => TMP_HOME, hostname: () => 'aim-create-link-host' },
    homedir: () => TMP_HOME,
    hostname: () => 'aim-create-link-host',
  }
})

vi.mock('@/lib/agent-runtime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/agent-runtime')>()
  const stubRuntime = {
    sessionExists: async () => false,
    createSession: async () => {},
    setEnvironment: async () => {},
    unsetEnvironment: async () => {},
    listSessions: async () => [],
  }
  return {
    ...actual,
    getRuntime: () => stubRuntime,
  }
})

vi.mock('@/services/element-management-service', () => ({
  InstallElement: async () => ({ success: true, operations: [] }),
  ChangeMetadata: async () => ({ success: true }),
}))

const REGISTRY = path.join(TMP_HOME, '.aimaestro', 'agents', 'registry.json')
const WORKDIR = path.join(TMP_HOME, 'agents', 'scen963agent')
let registry: typeof import('@/lib/agent-registry')
let sessionsService: typeof import('@/services/sessions-service')

function writeRegistry(raw: string) {
  fs.mkdirSync(path.dirname(REGISTRY), { recursive: true })
  fs.writeFileSync(REGISTRY, raw)
  // distinct mtime so the mtime cache can never mask a rewrite
  const t = new Date(Date.now() + writeRegistry.n++ * 2000)
  fs.utimesSync(REGISTRY, t, t)
}
writeRegistry.n = 1

const AGENT_ID = 'test-agent-963'
const AGENT_NAME = 'scen963agent'

function seedRegistry() {
  writeRegistry(JSON.stringify([
    {
      id: AGENT_ID,
      name: AGENT_NAME,
      hostId: 'aim-create-link-host', // matches the mocked os.hostname() -> getSelfHostId()
      status: 'offline',
      program: 'claude-code',
      workingDirectory: WORKDIR,
      sessions: [],
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ]))
}

beforeAll(async () => {
  expect(TMP_HOME).toContain('aim-create-link-')
  registry = await import('@/lib/agent-registry')
  sessionsService = await import('@/services/sessions-service')
})
beforeEach(() => {
  fs.rmSync(path.dirname(REGISTRY), { recursive: true, force: true })
  fs.mkdirSync(WORKDIR, { recursive: true })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterAll(() => {
  fs.rmSync(TMP_HOME, { recursive: true, force: true })
})

describe('createSession links the registered agent in the registry', () => {
  it('marks the agent active with a non-empty sessions[] after starting the session', async () => {
    seedRegistry()
    expect(registry.getAgentByName(AGENT_NAME)?.status).toBe('offline')

    const res = await sessionsService.createSession({
      name: AGENT_NAME,
      workingDirectory: WORKDIR,
      program: 'none',
    })

    expect(res.status).toBe(200)
    expect(res.data?.success).toBe(true)

    // Assert on the RAW file content, not the module cache — the raw read cannot
    // be satisfied by a cache that never saw the write.
    const raw = JSON.parse(fs.readFileSync(REGISTRY, 'utf8')) as Array<{
      id: string
      status: string
      sessions: Array<{ status: string }>
    }>
    const row = raw.find(a => a.id === AGENT_ID)
    expect(row?.status).toBe('active')
    expect(row?.sessions).toHaveLength(1)
    expect(row?.sessions[0]?.status).toBe('online')

    // And through the registry API too (boot-restore's own read path).
    const agent = registry.getAgentByName(AGENT_NAME)
    expect(agent?.status).toBe('active')
    expect(agent?.sessions?.length ?? 0).toBeGreaterThan(0)
  })

  it('does NOT mark the agent active when createSession refuses before session start (400)', async () => {
    seedRegistry()

    const res = await sessionsService.createSession({
      // invalid name: fails the /^[a-zA-Z0-9_-]+$/ gate -> 400, before any registry write
      name: 'bad name!',
      workingDirectory: WORKDIR,
      program: 'none',
    })

    expect(res.status).toBe(400)
    const raw = JSON.parse(fs.readFileSync(REGISTRY, 'utf8')) as Array<{
      id: string
      status: string
      sessions: unknown[]
    }>
    const row = raw.find(a => a.id === AGENT_ID)
    expect(row?.status).toBe('offline')
    expect(row?.sessions).toEqual([])
  })
})
