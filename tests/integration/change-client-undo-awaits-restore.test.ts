/**
 * ChangeClient rollback — G07/G08 undos must AWAIT the settings restore (TRDD-DN4BQSU3)
 *
 * `restoreSettings` is async. Un-awaited, the undo returned before the settings file was back, so
 * the rollback verdict (and any caller's next read, or a test teardown) raced the restore.
 * The restore is made observably slow here (100 ms before the real write); a pipeline that
 * resolves while a restore is still pending leaves the file at its post-migration bytes.
 *
 * Neuter: remove `await` from either `restoreSettings(...)` call in the G07/G08 undo → red.
 */

import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from 'vitest'
import { tmpdir } from 'os'
import { join } from 'path'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'fs/promises'
import { rmSync } from 'fs'

// Containment (TRDD-RB72KQI2). This file imports services/element-management-service, which
// captures HOME and the state dir at module load. It is safe from the developer's real
// ~/.aimaestro ledger only incidentally: the '@/lib/agent-registry' mock below omits
// `registryLedger`, which lib/ledger-emit.ts imports (:37), so the ledger import or append throws inside
// tryEmitLedgerOp's try/catch (services/element-management-service.ts:72-81) and is recorded as a LEDGER WARN op.
// The fake HOME/state redirect is a guard for the day a mock gains it; whether these
// tests reach a home/state write is not shown.
const H = vi.hoisted(() => {
  const { mkdtempSync: mk } = require('fs') as typeof import('fs')
  const { join: j } = require('path') as typeof import('path')
  const root = (process.env.TMPDIR || '/tmp').replace(/\/$/, '')
  const FAKE_HOME = mk(j(root, 'aim-cc-undo-'))
  return { FAKE_HOME, FAKE_STATE: j(FAKE_HOME, '.aimaestro') }
})

vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>()
  return { ...actual, homedir: () => H.FAKE_HOME, default: { ...actual, homedir: () => H.FAKE_HOME } }
})

vi.mock('@/lib/ecosystem-constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ecosystem-constants')>()
  const { fakeEcosystemPaths } = await import('@/tests/helpers/fake-ecosystem-home')
  return fakeEcosystemPaths(actual, H.FAKE_HOME, H.FAKE_STATE)
})

afterAll(() => {
  rmSync(H.FAKE_HOME, { recursive: true, force: true })
})

const { mockGetAgent, mockUpdateAgent, mockScanAgentLocalConfig, mockLoadAgentsLoud } = vi.hoisted(() => ({
  mockGetAgent: vi.fn(),
  mockUpdateAgent: vi.fn(),
  mockScanAgentLocalConfig: vi.fn(),
  mockLoadAgentsLoud: vi.fn(),
}))

vi.mock('@/lib/agent-registry', () => ({
  getAgent: mockGetAgent,
  updateAgent: mockUpdateAgent,
  loadAgents: vi.fn(() => []),
  loadAgentsLoud: mockLoadAgentsLoud,
  saveAgents: vi.fn(),
}))

vi.mock('@/services/agent-local-config-service', () => ({
  scanAgentLocalConfig: mockScanAgentLocalConfig,
}))

vi.mock('@/lib/client-plugin-adapters', () => ({
  getAdapter: vi.fn(async () => ({
    install: vi.fn(async () => ({ success: true })),
    uninstall: vi.fn(async () => ({ success: true })),
    detectState: vi.fn(async () => ({ installed: true, enabled: true })),
  })),
}))

vi.mock('@/lib/client-capabilities', () => ({
  clientTypeToProviderId: vi.fn((client: string) => ({ claude: 'claude-code', codex: 'codex' }[client] ?? null)),
}))

vi.mock('@/services/plugin-storage-service', () => ({
  findNativePluginForClient: vi.fn(async () => ({ dir: '/tmp/found', strategy: 'native-exists' })),
  convertAndStorePlugin: vi.fn(async () => undefined),
  emitForClient: vi.fn(async () => '/tmp/emitted'),
  getUniversalIR: vi.fn(async () => null),
}))

// Slow the REAL restore down; every other json-io export stays real.
vi.mock('@/lib/json-io', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/json-io')>()
  return {
    ...real,
    restoreRawSnapshot: async (...args: Parameters<typeof real.restoreRawSnapshot>) => {
      await new Promise((r) => setTimeout(r, 100))
      return real.restoreRawSnapshot(...args)
    },
  }
})

describe('ChangeClient rollback awaits the G07/G08 settings restore', () => {
  let dir: string

  it('containment: os.homedir() resolves to the fake home', async () => {
    const os = await import('os')
    expect(os.homedir()).toBe(H.FAKE_HOME)
  })

  beforeEach(async () => {
    mockGetAgent.mockReset()
    mockUpdateAgent.mockReset()
    mockScanAgentLocalConfig.mockReset()
    mockLoadAgentsLoud.mockReset()
    dir = await mkdtemp(join(tmpdir(), 'dn4bqsu3-changeclient-'))
    await mkdir(join(dir, '.claude'), { recursive: true })
    await writeFile(join(dir, '.claude', 'settings.local.json'), '{}', 'utf-8')
  })

  afterEach(async () => {
    vi.clearAllMocks()
    await rm(dir, { recursive: true, force: true })
  })

  it('the settings file holds its pre-migration bytes the instant the failed pipeline resolves', async () => {
    mockGetAgent.mockReturnValue({ id: 'agent-id', name: 'test-agent', program: 'claude', workingDirectory: dir })
    mockScanAgentLocalConfig.mockReturnValue({ data: { plugins: [] }, status: 200 })
    mockUpdateAgent.mockResolvedValue({ id: 'agent-id', program: 'codex' })
    // Registry still names the old program → invariant fails after G09 → G09, G08, G07 undo.
    mockLoadAgentsLoud.mockResolvedValue({ ok: true, agents: [{ id: 'agent-id', program: 'claude' }] })
    const { ChangeClient } = await import('@/services/element-management-service')
    const result = await ChangeClient('agent-id', 'codex', { isSystemOwner: true as const })
    expect(result.success).toBe(false)
    expect(await readFile(join(dir, '.claude', 'settings.local.json'), 'utf-8')).toBe('{}')
  })
})
