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

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { tmpdir } from 'os'
import { join } from 'path'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'fs/promises'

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
