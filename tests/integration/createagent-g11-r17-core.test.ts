/**
 * CreateAgent G11 — R17 core plugin install ops-log
 *
 * Background (R17 + SCEN-008 P0):
 *   Every agent that participates in the ecosystem MUST carry the
 *   `ai-maestro-plugin` at local scope. G11 delegates this install to
 *   the shared InstallElement pipeline. The gate has three behaviours:
 *
 *     A. plugin-capable client (claude, codex, etc.) + workDir set →
 *        G11 runs InstallElement for ai-maestro-plugin, ops log shows
 *        a non-skip G11 marker.
 *     B. plugin-incapable client (aider has `plugins: false`) →
 *        install is skipped, ops log contains "no plugin support".
 *        Writing .claude/settings.local.json for such a client would
 *        create an orphan config — the SCEN-008 regression gate
 *        prevents that.
 *     C. workDir always populated by G03 → the "No workDir" skip
 *        branch is dead-code in the happy path and must never appear
 *        in normal flow.
 *
 * Scope: verify the G11 ops-log markers for each branch. The actual
 * InstallElement call runs within the same module; since vi.spyOn
 * cannot intercept intra-module calls, we rely on ops-log strings and
 * on the observable absence of InstallElement-adjacent mock calls
 * (e.g. createPersona, which G11 doesn't invoke directly).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import { dirname, join, resolve } from 'path'
import { homedir } from 'os'
import { promisify } from 'util'

// In-memory filesystem. The previous fixture answered every readFile with '' (it reads as an
// existing-but-unparseable settings.local.json, so the R17 install FAILED while the test stayed
// green) and discarded every write. Model absence (ENOENT) and the writes, so the install can
// succeed and be asserted on its installed output.
const fixture = vi.hoisted(() => ({ files: new Map<string, string>(), dirs: new Set<string>(), writes: [] as string[] }))
function missing(file: string): NodeJS.ErrnoException {
  return Object.assign(new Error(`ENOENT: ${file}`), { code: 'ENOENT' })
}
function fixtureRead(file: string): string {
  const value = fixture.files.get(String(file))
  if (value === undefined) throw missing(String(file))
  return value
}
function fixtureWrite(file: string, data: string | Uint8Array): void {
  if (!fixture.dirs.has(dirname(String(file)))) throw missing(dirname(String(file)))
  fixture.writes.push(String(file))
  fixture.files.set(String(file), typeof data === 'string' ? data : Buffer.from(data).toString())
}
function fixtureMkdir(file: string, options?: { recursive?: boolean }): string | undefined {
  const target = resolve(String(file))
  fixture.dirs.add(target)
  if (options?.recursive && dirname(target) !== target) fixtureMkdir(dirname(target), options)
  return undefined
}
function fixtureStat(file: string) {
  if (!fixture.files.has(String(file)) && !fixture.dirs.has(String(file))) throw missing(String(file))
  return { isFile: () => fixture.files.has(String(file)), isDirectory: () => fixture.dirs.has(String(file)), mtimeMs: Date.now(), mode: 0o644 }
}
function fixturePromises() {
  return {
    mkdir: vi.fn(async (file: string, options?: { recursive?: boolean }) => fixtureMkdir(file, options)),
    stat: vi.fn(async (file: string) => fixtureStat(file)),
    readFile: vi.fn(async (file: string) => fixtureRead(file)),
    writeFile: vi.fn(async (file: string, data: string | Uint8Array) => fixtureWrite(file, data)),
    rename: vi.fn(async (src: string, dest: string) => { fixtureWrite(dest, fixtureRead(src)); fixture.files.delete(src) }),
    copyFile: vi.fn(async (src: string, dest: string) => fixtureWrite(dest, fixtureRead(src))),
    unlink: vi.fn(async (file: string) => { fixtureRead(file); fixture.files.delete(file) }),
    rm: vi.fn(async (file: string) => { fixture.files.delete(String(file)) }),
    readdir: vi.fn(async () => []),
    chmod: vi.fn(async (file: string) => { fixtureStat(file) }),
    open: vi.fn(async (file: string, flags: string) => {
      if (flags !== 'w') throw new Error(`Unsupported fixture open mode: ${flags}`)
      fixtureWrite(file, '')
      return { writeFile: async (data: string | Uint8Array) => fixtureWrite(file, data), sync: async () => undefined, close: async () => undefined }
    }),
  }
}
function fixtureSync() {
  return {
    existsSync: vi.fn((file: string) => fixture.files.has(String(file)) || fixture.dirs.has(String(file))),
    statSync: vi.fn(fixtureStat),
    // ChangeTitle Gate 14/22 re-read registry.json synchronously; serve the in-memory registry.
    readFileSync: vi.fn((file: string) => String(file).endsWith('registry.json') ? JSON.stringify(Array.from(registryStore.values())) : fixtureRead(file)),
    writeFileSync: vi.fn(fixtureWrite),
    mkdirSync: vi.fn(fixtureMkdir),
    promises: fixturePromises(),
  }
}
// The installed output of a successful R17 core install. In-process writer: InstallElement's EXE
// 'install' case, which falls back to a direct settings write (updateJson at
// services/element-management-service.ts:1007-1014, via lib/json-io.ts updateJson) because the
// mocked child_process makes the `claude plugin install` CLI fail. It enables the plugin in
// <workDir>/.claude/settings.local.json.
function installedCorePlugin(name: string): boolean {
  const settingsFile = join(homedir(), 'agents', name, '.claude', 'settings.local.json')
  const settings = JSON.parse(fixtureRead(settingsFile)) as { enabledPlugins?: Record<string, boolean> }
  return Object.entries(settings.enabledPlugins ?? {}).some(([key, enabled]) => key.startsWith('ai-maestro-plugin@') && enabled === true)
}
// True when the mocked CLI's own marker key is still in the agent's settings.local.json: only the
// CLI-success mock writes it, so it discriminates the CLI branch from the direct-write fallback.
function cliMarker(name: string): boolean {
  const settingsFile = join(homedir(), 'agents', name, '.claude', 'settings.local.json')
  return (JSON.parse(fixtureRead(settingsFile)) as { cliMarker?: boolean }).cliMarker === true
}

// Stub for child_process.execFile. Real execFile carries util.promisify.custom, so production's
// promisify(execFile) resolves { stdout, stderr } (and rejects with an error carrying them); a bare
// vi.fn would resolve only the first callback value. Give the stub both the callback form and the
// promisify.custom form, driven by the same `run`, so production reads the real shape.
type CliRun = (args: string[]) => { stdout: string; stderr: string }
const failingCli: CliRun = () => { throw Object.assign(new Error('stub'), { stdout: '', stderr: '' }) }
function installCliStub(execFile: typeof import('child_process').execFile, run: CliRun): void {
  const stub = vi.mocked(execFile)
  stub.mockImplementation(((_cmd: string, args: string[], _opts: unknown, cb?: (err: Error | null, stdout: string, stderr: string) => void) => {
    if (typeof cb !== 'function') return undefined
    try {
      const { stdout, stderr } = run(args)
      cb(null, stdout, stderr)
    } catch (err) {
      const failure = err as Error & { stdout?: string; stderr?: string }
      cb(failure, failure.stdout ?? '', failure.stderr ?? '')
    }
    return undefined
  }) as unknown as typeof execFile)
  Object.assign(stub, { [promisify.custom]: async (_cmd: string, args: string[]) => run(args) })
}

const {
  mockGetAgentByName,
  mockLoadAgents,
  mockCreateAgent,
  mockGetAgent,
  mockUpdateAgent,
  mockLoadSecurityConfig,
  mockCheckIbctScope,
  mockDetectClientType,
  mockGetClientCapabilities,
  mockHasKP,
  // Shared mutable registry backing for this test file. CreateAgent
  // calls createAgent() then ChangeTitle() which calls getAgent() —
  // without this bridging, ChangeTitle fails with "Agent not found".
  registryStore,
} = vi.hoisted(() => {
  const store = new Map<string, { id: string; name: string; program?: string; workingDirectory?: string; governanceTitle?: string | null }>()
  return {
    registryStore: store,
    mockGetAgentByName: vi.fn(),
    mockLoadAgents: vi.fn(() => Array.from(store.values())),
    mockCreateAgent: vi.fn(),
    mockGetAgent: vi.fn((id: string) => store.get(id)),
    // Returns the POST-patch object so ChangeTitle's Gate 14
     // ("in-memory post-write mismatch") can see the new title.
     // Returning the pre-patch reference (the previous bug) made
     // Gate 14 fail with `expected "autonomous", got "null"`, which
     // rolled the agent back at G06 in CreateAgent — G11 never ran.
    mockUpdateAgent: vi.fn(async (id: string, patch: Record<string, unknown>) => {
      const existing = store.get(id)
      if (!existing) return null
      const updated = { ...existing, ...patch }
      store.set(id, updated)
      return updated
    }),
    mockLoadSecurityConfig: vi.fn(() => ({
      agentCreation: { maxAgentsPerHost: 100, minIntervalSeconds: 0 },
    })),
    mockCheckIbctScope: vi.fn(() => null),
    mockDetectClientType: vi.fn(),
    mockGetClientCapabilities: vi.fn(),
    mockHasKP: vi.fn(() => true),
  }
})

vi.mock('@/lib/agent-registry', () => ({
  getAgentByName: mockGetAgentByName,
  loadAgents: mockLoadAgents,
  createAgent: mockCreateAgent,
  deleteAgent: vi.fn(async (id: string) => { registryStore.delete(id) }),
  updateAgent: mockUpdateAgent,
  getAgent: mockGetAgent,
  saveAgents: vi.fn(),
  // ChangeTitle Gate 14c emits per-op ledger entries via
  // lib/ledger-emit.ts which imports `registryLedger` from this
  // module and chains `.append(...).catch(...)`. The emit is
  // fire-and-forget and only WARNs on failure, but exporting a
  // resolving-promise stub here keeps the test stderr clean.
  registryLedger: { append: vi.fn(async () => undefined) },
}))

vi.mock('@/lib/security-config', () => ({
  loadSecurityConfig: mockLoadSecurityConfig,
}))

vi.mock('@/lib/ibct-scope-check', () => ({
  checkIbctScope: mockCheckIbctScope,
}))

vi.mock('@/lib/client-capabilities', () => ({
  getClientCapabilities: mockGetClientCapabilities,
  detectClientType: mockDetectClientType,
}))

vi.mock('@/lib/amp-keys', () => ({
  generateKeyPair: vi.fn(async () => ({
    privateKey: 'p', publicKey: 'u', fingerprint: 'f0123456789abcdef0',
  })),
  saveKeyPair: vi.fn(),
  hasKeyPair: mockHasKP,
}))

vi.mock('@/services/plugin-storage-service', () => ({
  findNativePluginForClient: vi.fn(async () => null),
  emitForClient: vi.fn(async () => null),
  convertAndStorePlugin: vi.fn(),
  getUniversalIR: vi.fn(async () => null),
}))

vi.mock('@/services/role-plugin-service', () => ({
  createPersona: vi.fn(async () => ({ success: true })),
  listRolePlugins: vi.fn(async () => []),
  getPluginsForTitle: vi.fn(() => []),
  installPluginLocally: vi.fn(async () => ({ success: true })),
  uninstallPluginLocally: vi.fn(async () => ({ success: true })),
}))

vi.mock('@/lib/team-registry', () => ({
  loadTeams: vi.fn(() => []),
  saveTeams: vi.fn(),
  getTeam: vi.fn(() => undefined),
  getTeamsForAgent: vi.fn(() => []),
  isAgentInAnyTeam: vi.fn(() => false),
  blockAllTeams: vi.fn(),
  unblockAllTeams: vi.fn(),
  // ChangeTitle G23 imports this; the mock must export it or the pipeline stops at G06 (no team here, so a no-op).
  freezeIncompleteTeam: vi.fn(async () => ({ frozen: false, hibernated: [] })),
}))

// Governance primitives that ChangeTitle consults at Gate 6-8. We stub
// them to a minimal no-manager, no-COS world so the pipeline can
// proceed past governance checks without touching governance.json.
vi.mock('@/lib/governance', () => ({
  isManager: vi.fn(() => false),
  getManagerId: vi.fn(() => null),
  isChiefOfStaffAnywhere: vi.fn(() => false),
  setManager: vi.fn(async () => undefined),
  removeManager: vi.fn(async () => undefined),
  loadGovernance: vi.fn(() => ({ managerId: null, chiefsOfStaff: {} })),
  saveGovernance: vi.fn(),
}))

vi.mock('@/lib/governance-sync', () => ({
  broadcastGovernanceSync: vi.fn(),
}))

vi.mock('@/lib/governance-request-registry', () => ({
  loadGovernanceRequests: vi.fn(() => []),
  rejectGovernanceRequest: vi.fn(),
  approveGovernanceRequest: vi.fn(),
  createGovernanceRequest: vi.fn(),
}))

vi.mock('@/services/governance-service', () => ({
  transferManager: vi.fn(),
  assignCOS: vi.fn(),
  removeCOS: vi.fn(),
}))

vi.mock('child_process', () => ({
  execFileSync: vi.fn(() => '/usr/bin/stub'),
  execFile: (() => {
    const execFile = vi.fn()
    installCliStub(execFile as unknown as typeof import('child_process').execFile, failingCli)
    return execFile
  })(),
}))

vi.mock('fs/promises', () => fixturePromises())
vi.mock('node:fs/promises', () => fixturePromises())
vi.mock('fs', () => fixtureSync())
vi.mock('node:fs', () => fixtureSync())
describe('CreateAgent G11 — R17 core plugin install', () => {
  beforeEach(async () => {
    vi.resetModules()
    // mockImplementation set by a CLI-success case survives resetModules and clearAllMocks, so put the
    // failing CLI stub back for every case (the cases that need a working CLI install their own).
    const childProcess = await import('child_process')
    installCliStub(childProcess.execFile, failingCli)
    registryStore.clear()
    fixture.files.clear()
    fixture.dirs.clear()
    fixture.writes.length = 0
    mockCreateAgent.mockReset().mockImplementation(async (input: { name: string; program?: string; workingDirectory?: string }) => {
      const agent = {
        id: `agent-${input.name}-uuid`,
        name: input.name,
        program: input.program || 'claude',
        workingDirectory: input.workingDirectory || '',
        governanceTitle: null,
      }
      registryStore.set(agent.id, agent)
      return agent
    })
    mockDetectClientType.mockReset()
    mockGetClientCapabilities.mockReset()
    // loadAgents derives from the store; reset the mock but keep impl
    mockLoadAgents.mockClear()
  })

  /**
   * CLI-success branch of the R17 core install. InstallElement runs `claude plugin install` through
   * execFileAsync = promisify(execFile) (services/element-management-service.ts:43, call at :982-986);
   * on success it logs "EXE: Installed via CLI" (:989) and skips the direct-write fallback, then for
   * scope local + client claude runs the belt-and-braces write-back (:1015-1046, which adds the key
   * if the CLI left it absent). The execFile mock is replaced per case; beforeEach restores the failing
   * stub for every case.
   */
  async function runWithCliSuccess(name: string, cliWritesEntry: boolean) {
    mockDetectClientType.mockReturnValue('claude')
    mockGetClientCapabilities.mockReturnValue({ plugins: true, skills: true, agents: true, hooks: true })
    const settingsFile = join(homedir(), 'agents', name, '.claude', 'settings.local.json')
    const cli = { calls: 0, writesAtCall: -1 }
    const childProcess = await import('child_process')
    installCliStub(childProcess.execFile, (args) => {
      if (!args.includes('install') || !args.some(a => a.startsWith('ai-maestro-plugin@'))) return failingCli(args)
      cli.calls++
      // What the real CLI does: enable the plugin in <workDir>/.claude/settings.local.json. cliMarker is
      // a key only this mock writes; the fallback's updateJson preserves it but can never create it.
      fixtureMkdir(dirname(settingsFile), { recursive: true })
      fixtureWrite(settingsFile, JSON.stringify({ cliMarker: true, enabledPlugins: cliWritesEntry ? { [args[2]]: true } : {} }))
      cli.writesAtCall = fixture.writes.length
      return { stdout: 'installed', stderr: '' }
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name,
      client: 'claude',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })
    return { result, cli, settingsFile }
  }

  it('CLI install succeeds and enables the plugin → G11 passes, the mocked CLI ran', async () => {
    const { result, cli } = await runWithCliSuccess('cli-ok', true)
    // Production reaches execFile only through promisify(execFile), i.e. the stub's [promisify.custom] form
    // (cli.calls counts it). The vi.fn callback form must never see the core-plugin install, else the
    // custom form is not what production resolved and the { stdout, stderr } shape goes untested.
    const { execFile } = await import('child_process')
    const callbackInstalls = vi.mocked(execFile).mock.calls.filter(call => (call[1] as string[]).includes('install') && (call[1] as string[]).some(a => a.startsWith('ai-maestro-plugin@')))
    expect(callbackInstalls).toEqual([])
    // The marker is written only by the mocked CLI; the direct-write fallback would not produce it.
    expect(cliMarker('cli-ok')).toBe(true)

    expect(cli.calls).toBe(1)
    const g11Line = result.operations.find(o => o.startsWith('G11:'))
    expect(g11Line).toBeDefined()
    expect(g11Line).not.toMatch(/WARN/)
    expect(installedCorePlugin('cli-ok')).toBe(true)
  })

  it('CLI reports success but leaves the entry absent → write-back adds it after the CLI call', async () => {
    const { result, cli, settingsFile } = await runWithCliSuccess('cli-silent', false)
    // The marker is written by the mocked CLI only when its call resolved, so it proves the CLI-success branch ran (the ops log does not surface EXE lines through CreateAgent).
    expect(cli.calls).toBe(1)
    expect(cliMarker('cli-silent')).toBe(true)

    const g11Line = result.operations.find(o => o.startsWith('G11:'))
    expect(g11Line).toBeDefined()
    expect(g11Line).not.toMatch(/WARN/)
    // Nothing was written after the mocked CLI returned except by the write-back (cliMarker proves the CLI-success branch).
    expect(fixture.writes.slice(cli.writesAtCall)).toContain(settingsFile)
    expect(installedCorePlugin('cli-silent')).toBe(true)
  })
  afterEach(() => {
    vi.clearAllMocks()
  })

  /**
   * Branch A: plugin-capable client → G11 runs InstallElement.
   * The ops log must contain a G11: line that is NOT the skip variant.
   */
  it('plugin-capable client (claude) → G11 runs (no skip marker)', async () => {
    mockDetectClientType.mockReturnValue('claude')
    mockGetClientCapabilities.mockReturnValue({
      plugins: true, skills: true, agents: true, hooks: true,
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'caps-ok',
      client: 'claude',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    const g11Line = result.operations.find(o => o.startsWith('G11:'))
    expect(g11Line).toBeDefined()
    // NOT the skip branches
    expect(g11Line).not.toMatch(/has no plugin support/i)
    expect(g11Line).not.toMatch(/No workDir/)
  })

  /**
   * Branch B: plugin-incapable client → G11 skipped.
   * The SCEN-008 regression gate: aider, opencode, etc. must NOT
   * receive a phantom ai-maestro-plugin install.
   */
  it('plugin-incapable client → G11 skipped with "no plugin support"', async () => {
    mockDetectClientType.mockReturnValue('aider')
    mockGetClientCapabilities.mockReturnValue({
      plugins: false, skills: true, agents: false, hooks: false,
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'caps-nope',
      // Pass an explicit program — G02 would otherwise rewrite
      // deprecated 'aider' clients.
      program: 'some-custom-binary',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    const g11Line = result.operations.find(o => o.startsWith('G11:'))
    expect(g11Line).toBeDefined()
    expect(g11Line).toMatch(/no plugin support/i)
  })

  /**
   * Install success (R17): starting with NO core-plugin entry anywhere in the modelled settings,
   * the ai-maestro-plugin entry must be written to <workDir>/.claude/settings.local.json during CreateAgent; per a code read this is G11's install step (InstallElement's direct-write fallback, reached because child_process is mocked), not isolated by a measurement.
   * The fixture is cleared per test, so the entry's presence afterwards discriminates (nothing
   * pre-seeded it); the write recorder confirms the write to settings.local.json landed.
   */
  it('plugin-capable client → G11 install succeeds (writes the core plugin entry)', async () => {
    mockDetectClientType.mockReturnValue('claude')
    mockGetClientCapabilities.mockReturnValue({
      plugins: true, skills: true, agents: true, hooks: true,
    })
    const settingsFile = join(homedir(), 'agents', 'caps-install', '.claude', 'settings.local.json')
    expect(fixture.files.has(settingsFile)).toBe(false)
    expect(fixture.writes).toEqual([])

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'caps-install',
      client: 'claude',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    const g11Line = result.operations.find(o => o.startsWith('G11:'))
    expect(g11Line).toBeDefined()
    expect(g11Line).not.toMatch(/WARN/)
    expect(fixture.writes).toContain(settingsFile)
    expect(installedCorePlugin('caps-install')).toBe(true)
  })

  /**
   * Branch C: workDir always populated by G03. The "No workDir" skip
   * branch must never appear in normal flow. If it ever does, G03 is
   * silently failing to create ~/agents/<name>/.
   */
  it('workDir populated by G03 → "No workDir" skip NEVER appears', async () => {
    mockDetectClientType.mockReturnValue('claude')
    mockGetClientCapabilities.mockReturnValue({
      plugins: true, skills: true, agents: true, hooks: true,
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'wd-set',
      client: 'claude',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    const ops = result.operations.join('\n')
    expect(ops).not.toMatch(/G11: No workDir/)
    // And G03 must log a workdir resolution op
    const g03Line = result.operations.find(o => o.startsWith('G03:'))
    expect(g03Line).toBeDefined()
  })
})
