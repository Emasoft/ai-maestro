/**
 * CreateAgent G08 — R18.3d cross-client plugin resolution (ops-log)
 *
 * Background (SCEN-007 P0-001):
 *   When CreateAgent is given `pluginName` on a non-Claude client, Gate
 *   G08 must follow the R18.3d decision chain:
 *
 *     1. findNativePluginForClient(name, clientType)   — reuse cache
 *     2. emitForClient(name, clientType)               — emit from IR
 *     3. convertAndStorePlugin(name, 'claude', [ct])   — fresh convert
 *
 *   Each hop is only reached when the previous one returns `null` (or
 *   throws for emitForClient). A silent regression here would either
 *   re-convert a plugin that already has a native cache entry (wasting
 *   seconds per agent creation) or re-emit when an IR already exists
 *   (lossy round-trip). The legacy code path used `convertElements`
 *   before R18 was adopted — that entrypoint must NEVER be called.
 *
 * Scope: verify the G08 ops-log markers AND that the plugin-storage
 * helpers are/aren't invoked for each state. ChangeTitle/ChangeTeam/
 * InstallElement run internally (same module); we observe their
 * downstream effect via the storage-service mocks, not via spies on
 * the re-exported functions.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import { dirname, join, resolve } from "path"
import { homedir } from "os"

// Model intercepted filesystem writes so G08 assertions observe installation, not just logs.
const fixture = vi.hoisted(() => ({ files: new Map<string, string>(), dirs: new Set<string>(), ledger: [] as unknown[][] }))
function missing(file: string): NodeJS.ErrnoException {
  return Object.assign(new Error(`ENOENT: ${file}`), { code: "ENOENT" })
}
function fixtureRead(file: string): string {
  const value = fixture.files.get(String(file))
  if (value === undefined) throw missing(String(file))
  return value
}
function fixtureWrite(file: string, data: string | Uint8Array): void {
  if (!fixture.dirs.has(dirname(String(file)))) throw missing(dirname(String(file)))
  fixture.files.set(String(file), typeof data === 'string' ? data : Buffer.from(data).toString())
}
function fixtureMkdir(file: string, options?: { recursive?: boolean }): string | undefined {
  const target = resolve(String(file))
  if (fixture.dirs.has(target) && !options?.recursive) throw Object.assign(new Error(`EEXIST: ${target}`), { code: "EEXIST" })
  fixture.dirs.add(target)
  if (options?.recursive && dirname(target) !== target) fixtureMkdir(dirname(target), options)
  return undefined
}
function fixtureStat(file: string) {
  if (!fixture.files.has(String(file)) && !fixture.dirs.has(String(file))) throw missing(String(file))
  return { isFile: () => fixture.files.has(String(file)), isDirectory: () => fixture.dirs.has(String(file)), mtimeMs: Date.now(), mode: 0o444 }
}
function fixtureRemove(file: string): void {
  for (const target of [...fixture.files.keys(), ...fixture.dirs]) {
    if (target === String(file) || target.startsWith(`${file}/`)) { fixture.files.delete(target); fixture.dirs.delete(target) }
  }
}
function fixtureReaddir(file: string, options?: { withFileTypes?: boolean }) {
  if (!fixture.dirs.has(String(file))) throw missing(String(file))
  const prefix = `${file}/`
  const names = [...new Set([...fixture.files.keys(), ...fixture.dirs].filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length).split("/")[0]))]
  return options?.withFileTypes ? names.map(name => ({ name, isFile: () => fixture.files.has(`${prefix}${name}`), isDirectory: () => fixture.dirs.has(`${prefix}${name}`), isSymbolicLink: () => false })) : names
}
function seedPlugin(storageDir: string): string {
  fixtureMkdir(join(storageDir, ".agents", "skills", "my-plugin"), { recursive: true })
  fixtureMkdir(join(storageDir, ".codex-plugin"), { recursive: true })
  fixtureWrite(join(storageDir, ".codex-plugin", "plugin.json"), JSON.stringify({ name: "my-plugin", version: "1.0.0" }))
  fixtureWrite(join(storageDir, ".agents", "skills", "my-plugin", "SKILL.md"), "# Fixture skill")
  return storageDir
}
function assertG08Installed(result: { operations: string[] }, name: string, client: "codex" | "claude"): void {
  expect(result.operations.filter(o => o.startsWith("G08: WARN"))).toEqual([])
  const workDir = join(homedir(), "agents", name)
  if (client === "codex") {
    expect(result.operations).toContain("G08: Role-plugin installed via codex-adapter")
    const manifest = JSON.parse(fixtureRead(join(workDir, ".codex", "installed-plugins", "my-plugin.json")))
    expect(manifest.name).toBe("my-plugin")
    expect(manifest.paths).toContain(".agents/skills/my-plugin/SKILL.md")
    expect(fixtureRead(join(workDir, ".agents", "skills", "my-plugin", "SKILL.md"))).toBe("# Fixture skill")
  } else {
    expect(result.operations.some(o => /^G08: Role-plugin "my-plugin" installed \(Claude,/.test(o))).toBe(true)
    const settings = JSON.parse(fixtureRead(join(workDir, ".claude", "settings.local.json")))
    expect(Object.entries(settings.enabledPlugins).some(([key, enabled]) => key.startsWith("my-plugin@") && enabled === true)).toBe(true)
  }
}

const {
  mockGetAgentByName,
  mockLoadAgents,
  mockCreateAgent,
  mockDeleteAgent,
  mockUpdateAgent,
  mockGetAgent,
  mockLoadSecurityConfig,
  mockCheckIbctScope,
  mockDetectClientType,
  mockGetClientCapabilities,
  mockFindNative,
  mockEmitForClient,
  mockConvertAndStore,
  mockCreatePersona,
  mockHasKP,
  registryStore,
} = vi.hoisted(() => {
  const store = new Map<string, { id: string; name: string; program?: string; workingDirectory?: string; governanceTitle?: string | null }>()
  return {
    registryStore: store,
    mockGetAgentByName: vi.fn(),
    mockLoadAgents: vi.fn(() => Array.from(store.values())),
    mockCreateAgent: vi.fn(),
    mockDeleteAgent: vi.fn(async (id: string) => { store.delete(id) }),
    mockUpdateAgent: vi.fn(async (id: string, patch: Record<string, unknown>) => {
      const existing = store.get(id)
      if (!existing) return null
      // Real updateAgent returns the MERGED agent (post-patch). Returning the
      // pre-merge value made ChangeTitle G14 fail with "in-memory post-write
      // mismatch" (it reads governanceTitle from the returned object).
      const updated = { ...existing, ...patch }
      store.set(id, updated)
      return updated
    }),
    mockGetAgent: vi.fn((id: string) => store.get(id)),
    mockLoadSecurityConfig: vi.fn(() => ({
      agentCreation: { maxAgentsPerHost: 100, minIntervalSeconds: 0 },
    })),
    mockCheckIbctScope: vi.fn(() => null),
    mockDetectClientType: vi.fn(),
    mockGetClientCapabilities: vi.fn(),
    mockFindNative: vi.fn(),
    mockEmitForClient: vi.fn(),
    mockConvertAndStore: vi.fn(),
    mockCreatePersona: vi.fn(async () => ({ success: true })),
    mockHasKP: vi.fn(() => true),
  }
})

vi.mock('@/lib/agent-registry', () => ({
  getAgentByName: mockGetAgentByName,
  loadAgents: mockLoadAgents,
  createAgent: mockCreateAgent,
  deleteAgent: mockDeleteAgent,
  updateAgent: mockUpdateAgent,
  getAgent: mockGetAgent,
  saveAgents: vi.fn(),
  registryLedger: { append: vi.fn(async (...args: unknown[]) => { fixture.ledger.push(args); return { seq: fixture.ledger.length } }) },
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
  clientTypeToProviderId: (client: string) => ({ claude: "claude-code", codex: "codex", gemini: "gemini", opencode: "opencode", kiro: "kiro", "github-copilot": "github-copilot", kilocode: "kilocode" } as Record<string, string>)[client] ?? null,
}))

vi.mock('@/services/plugin-storage-service', () => ({
  findNativePluginForClient: mockFindNative,
  emitForClient: mockEmitForClient,
  convertAndStorePlugin: mockConvertAndStore,
  getUniversalIR: vi.fn(async () => null),
}))

vi.mock('@/services/role-plugin-service', () => ({
  createPersona: mockCreatePersona,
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

vi.mock('@/lib/amp-keys', () => ({
  generateKeyPair: vi.fn(async () => ({
    privateKey: 'p', publicKey: 'u', fingerprint: 'f0123456789abcdef0',
  })),
  saveKeyPair: vi.fn(),
  hasKeyPair: mockHasKP,
}))

// `claude plugin …` must SUCCEED here; everything else keeps the failing stub.
//
// The blanket always-fail was harmless only while the Claude branch of G08 never shelled
// out: `my-plugin` is not in PREDEFINED_ROLE_PLUGINS, so its marketplace resolves to
// LOCAL_MARKETPLACE_NAME, and a local marketplace used to take a settings-only install path.
// TRDD-RCL2HC9Y collapsed that branch (R20.29 requires the client protocol for local
// marketplaces too), so this test's own subject now runs through execFile — and a mock that
// always errors would make it assert the WARN path instead of the install it is named after.
// `vi.hoisted`, not a bare const: `vi.mock` factories are hoisted above every module-scope
// binding, so a plain `const` captured by the factory throws "Cannot access before
// initialization" at import time.
const g08Cli = vi.hoisted(() => ({ calls: [] as Array<{ args: string[]; cwd?: string }> }))
vi.mock('child_process', () => ({
  execFileSync: vi.fn(() => '/usr/bin/stub'),
  execFile: vi.fn((cmd: string, args: string[], opts: unknown, cb?: (err: Error | null, stdout: string, stderr: string) => void) => {
    if (cmd === 'claude' && args?.[0] === 'plugin') {
      g08Cli.calls.push({ args, cwd: (opts as { cwd?: string } | undefined)?.cwd })
      if (args[1] === "install") {
        const cwd = (opts as { cwd: string }).cwd
        const settingsFile = join(cwd, ".claude", "settings.local.json")
        const settings = fixture.files.has(settingsFile) ? JSON.parse(fixtureRead(settingsFile)) : {}
        settings.enabledPlugins = { ...settings.enabledPlugins, [args[2]]: true }
        fixtureMkdir(dirname(settingsFile), { recursive: true })
        fixtureWrite(settingsFile, JSON.stringify(settings))
      }
      if (typeof cb === 'function') cb(null, '', '')
      return
    }
    if (typeof cb === 'function') cb(new Error('stub'), '', '')
  }),
}))


function fixturePromises() {
  return {
    mkdir: vi.fn(async (file: string, options?: { recursive?: boolean }) => fixtureMkdir(file, options)),
    stat: vi.fn(async (file: string) => fixtureStat(file)),
    readFile: vi.fn(async (file: string) => fixtureRead(file)),
    writeFile: vi.fn(async (file: string, data: string | Uint8Array) => fixtureWrite(file, data)),
    rename: vi.fn(async (src: string, dest: string) => { const bytes = fixtureRead(src); fixtureWrite(dest, bytes); fixture.files.delete(src) }),
    copyFile: vi.fn(async (src: string, dest: string) => fixtureWrite(dest, fixtureRead(src))),
    rm: vi.fn(async (file: string) => fixtureRemove(file)),
    unlink: vi.fn(async (file: string) => { fixtureRead(file); fixture.files.delete(file) }),
    readdir: vi.fn(async (file: string, options?: { withFileTypes?: boolean }) => fixtureReaddir(file, options)),
    chmod: vi.fn(async (file: string) => { fixtureStat(file) }),
    open: vi.fn(async (file: string, flags: string) => {
      if (flags !== "w") throw new Error(`Unsupported fixture open mode: ${flags}`)
      fixtureWrite(file, "")
      return { writeFile: async (data: string | Uint8Array) => fixtureWrite(file, data), sync: async () => undefined, close: async () => undefined }
    }),
  }
}
function fixtureSync() {
  return {
    existsSync: vi.fn((file: string) => fixture.files.has(String(file)) || fixture.dirs.has(String(file))),
    statSync: vi.fn(fixtureStat),
    readFileSync: vi.fn((file: string) => String(file).endsWith("/agents/registry.json") ? JSON.stringify(Array.from(registryStore.values())) : fixtureRead(file)),
    writeFileSync: vi.fn(fixtureWrite),
    mkdirSync: vi.fn(fixtureMkdir),
    chmodSync: vi.fn((file: string) => { fixtureStat(file) }),
    readdirSync: vi.fn(fixtureReaddir),
    promises: fixturePromises(),
  }
}
vi.mock("fs/promises", () => fixturePromises())
vi.mock("node:fs/promises", () => fixturePromises())
vi.mock("fs", () => fixtureSync())
vi.mock("node:fs", () => fixtureSync())
describe('CreateAgent G08 — R18.3d priority chain', () => {
  beforeEach(() => {
    vi.resetModules()
    registryStore.clear()
    fixture.files.clear()
    fixture.dirs.clear()
    fixture.ledger.length = 0
    g08Cli.calls.length = 0
    mockCreateAgent.mockReset().mockImplementation(async (input: { name: string; program?: string; workingDirectory?: string }) => {
      const agent = {
        id: `agent-${input.name}-uuid`,
        name: input.name,
        program: input.program || 'codex',
        workingDirectory: input.workingDirectory || '',
        governanceTitle: null,
      }
      registryStore.set(agent.id, agent)
      return agent
    })
    mockDetectClientType.mockReset()
    mockGetClientCapabilities.mockReset()
    mockFindNative.mockReset()
    mockEmitForClient.mockReset()
    mockConvertAndStore.mockReset()
    // Only the requested conversion may produce this plugin; role conversion must not mask a missing source.
    mockConvertAndStore.mockImplementation(async (name: string, source: string, targets: string[]) => {
      if (name === "my-plugin" && source === "claude" && targets.includes("codex")) seedPlugin("/tmp/cache/codex/my-plugin")
    })
    mockEmitForClient.mockImplementation(async (name: string) => name === "my-plugin" ? seedPlugin("/tmp/cache/codex/my-plugin") : null)
    mockCreatePersona.mockReset().mockResolvedValue({ success: true })
    mockLoadAgents.mockClear()
    // Default capabilities for a plugin-capable non-Claude client.
    mockGetClientCapabilities.mockReturnValue({
      plugins: true, skills: true, agents: true, hooks: false,
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  // NOTE ON CALL FILTERS: ChangeTitle('autonomous') at G06 also drives
  // plugin conversion for the role-plugin `ai-maestro-autonomous-agent`
  // in its own G17. The G08 tests therefore filter mock calls by the
  // user-supplied plugin name ('my-plugin') to isolate the G08 branch
  // from the title's auto-install. Without this filter the counts
  // include the autonomous-role-plugin conversion too.
  const callsFor = <T>(
    spy: import('vitest').MockInstance,
    pluginName: string,
  ): T[][] => spy.mock.calls.filter(
    (c: unknown[]) => typeof c[0] === 'string' && c[0] === pluginName,
  ) as T[][]

  /**
   * Step 1 of R18.3d: native cache hit.
   * The observable signal is the G08 ops-log message — "reused native".
   * We do NOT count `convertAndStorePlugin` calls because the
   * downstream InstallElement recursion in the adapter install path
   * (InstallElement G13) ALWAYS runs convertAndStore for non-Claude
   * clients regardless of G08's decision. The test locks in the
   * ops-log contract instead: G08's OWN message must say "reused
   * native", proving the R18.3d step 1 branch was taken BEFORE the
   * downstream install.
   */
  it('R18.3d step 1: native cache hit → G08 ops shows "reused native"', async () => {
    mockDetectClientType.mockReturnValue('codex')
    // Native installation must consume the seeded source, never recreate it through another producer.
    mockConvertAndStore.mockResolvedValue(undefined)
    mockEmitForClient.mockImplementation(async (name: string) => name === "my-plugin" && fixture.dirs.has(nativeDir) ? nativeDir : null)
    const nativeDir = seedPlugin('/tmp/cache/codex/my-plugin')
    mockFindNative.mockImplementation(async (name: string) => {
      if (name === 'my-plugin') return nativeDir
      return null
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'codex-native',
      client: 'codex',
      pluginName: 'my-plugin',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    const g08Lines = result.operations.filter(o => o.startsWith('G08:'))
    const nativeLine = g08Lines.find(l => /my-plugin/.test(l) && /(reused native|native)/i.test(l))
    expect(nativeLine).toBeDefined()
    // The G08 ops line must NOT say "converted Claude → codex" — that
    // is the step 5 marker, which would mean the native hit was
    // ignored.
    const conversionLine = g08Lines.find(l => /my-plugin/.test(l) && /converted Claude/i.test(l))
    expect(conversionLine).toBeUndefined()
    assertG08Installed(result, "codex-native", "codex")
  })

  /**
   * Step 2-4 of R18.3d: no native cache for the user plugin;
   * emitForClient succeeds. The G08 ops line must indicate the
   * "reused emitted" branch (step 2-4), not the "converted" branch
   * (step 5). Downstream InstallElement recursion may still run
   * convertAndStorePlugin — that's independent of G08's decision.
   */
  it('R18.3d step 2-4: no native, IR exists → G08 ops shows emitted reuse', async () => {
    mockDetectClientType.mockReturnValue('codex')
    mockFindNative.mockResolvedValue(null)
    mockEmitForClient.mockImplementation(async (name: string) => {
      if (name === 'my-plugin') return seedPlugin('/tmp/custom-plugins/codex/my-plugin')
      throw new Error('no IR for ' + name)
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'codex-emit',
      client: 'codex',
      pluginName: 'my-plugin',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    // emitForClient must have been called for the user plugin
    const userEmitCalls = callsFor(mockEmitForClient, 'my-plugin')
    expect(userEmitCalls.length).toBeGreaterThanOrEqual(1)
    expect(userEmitCalls[0]).toEqual(['my-plugin', 'codex'])

    // G08 ops line marks the emitted-reuse branch, NOT the conversion
    const g08Lines = result.operations.filter(o => o.startsWith('G08:'))
    const reuseLine = g08Lines.find(l => /my-plugin/.test(l) && /reused native|emitted/i.test(l))
    expect(reuseLine).toBeDefined()
    // And it must NOT mention step-5 conversion for this plugin
    const convertLine = g08Lines.find(l => /my-plugin/.test(l) && /converted Claude/i.test(l))
    expect(convertLine).toBeUndefined()
    assertG08Installed(result, 'codex-emit', 'codex')
  })

  /**
   * Step 5 of R18.3d: no native, no IR for user plugin →
   * convertAndStorePlugin('my-plugin', 'claude', ['codex']) runs.
   */
  it('R18.3d step 5: no native, no IR → convertAndStorePlugin runs for user plugin', async () => {
    mockDetectClientType.mockReturnValue('codex')
    // findNative: user plugin in target cache = null; user plugin in
    // Claude cache = truthy (so the "canonical Claude source missing"
    // refusal branch isn't tripped).
    mockFindNative.mockImplementation(async (name: string, clientType: string) => {
      if (name === 'my-plugin' && clientType === 'codex') return null
      if (name === 'my-plugin' && clientType === 'claude') return '/tmp/cache/claude/my-plugin'
      return null
    })
    mockEmitForClient.mockImplementation(async (name: string) => {
      if (name === 'my-plugin' && fixture.dirs.has('/tmp/cache/codex/my-plugin')) return '/tmp/cache/codex/my-plugin'
      throw new Error('no IR')
    })

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'codex-convert',
      client: 'codex',
      pluginName: 'my-plugin',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    // Filter calls to user plugin only — role-plugin conversion is
    // driven by ChangeTitle's G17 and is not part of G08. G08 itself
    // may also trigger follow-up InstallElement recursion that re-
    // attempts conversion; we only require that at least one
    // convertAndStorePlugin call was made for the user plugin with the
    // exact (name, 'claude', [clientType]) R18 signature.
    const userConvertCalls = callsFor(mockConvertAndStore, 'my-plugin')
    expect(userConvertCalls.length).toBeGreaterThanOrEqual(1)
    expect(userConvertCalls[0]).toEqual(['my-plugin', 'claude', ['codex']])

    const g08Lines = result.operations.filter(o => o.startsWith('G08:'))
    const convertLine = g08Lines.find(l => /converted Claude → codex/i.test(l))
    expect(convertLine).toBeDefined()
    assertG08Installed(result, 'codex-convert', 'codex')
  })

  /**
   * Claude client path: the plugin is installed into the agent's OWN working
   * directory; the R18 conversion chain must not be consulted.
   *
   * This test used to assert `createPersona({ personaName: label })` — and in doing
   * so it pinned a bug rather than a behaviour. Two things were wrong, and the mock
   * hid both:
   *   - `createPersona` validates personaName against /^[a-z0-9-]+$/ and THROWS on
   *     anything else. The label here is "Claude Persona" — capitals AND a space —
   *     so in production this branch could only ever throw. Labels are auto-assigned
   *     capitalized ("Nadia", "Aurelia"), so it threw for essentially every agent.
   *     The mock accepted the value the real function rejects, which is how a test
   *     asserting the exact broken call kept passing.
   *   - `createPersona` installs into ~/agents/<personaName>/ — a directory derived
   *     from the LABEL, not the agent's working directory. For an adopted external
   *     workdir that installs the role-plugin into the wrong place entirely.
   * The fix installs into `workDir` via the same primitive ChangeTitle G16 uses.
   */
  it('Claude client: installs the plugin into the agent working directory, R18 helpers bypassed', async () => {
    mockDetectClientType.mockReturnValue('claude')

    const { CreateAgent } = await import('@/services/element-management-service')
    const result = await CreateAgent({
      name: 'claude-native',
      client: 'claude',
      pluginName: 'my-plugin',
      label: 'Claude Persona',
      governanceTitle: 'autonomous',
      authContext: { isSystemOwner: true as const },
    })

    // The label must NOT be used as a directory or a persona slug.
    expect(mockCreatePersona).not.toHaveBeenCalled()
    expect(mockFindNative).not.toHaveBeenCalled()
    expect(mockEmitForClient).not.toHaveBeenCalled()
    expect(mockConvertAndStore).not.toHaveBeenCalled()

    const g08Lines = result.operations.filter(o => o.startsWith('G08:'))
    const claudeLine = g08Lines.find(l => /my-plugin/.test(l) && /Claude/.test(l))
    expect(claudeLine).toBeDefined()
    // The op records the destination, and it is the agent's workdir — never ~/agents/<label>/.
    expect(claudeLine).toMatch(/claude-native/)
    expect(claudeLine).not.toMatch(/Claude Persona/)

    // …and now the destination is asserted at the SYSCALL, not inferred from the ops string.
    // An ops line is something we chose to print; the spawn cwd is what the CLI actually acted
    // on, and `--scope local` keys off exactly that. Worth pinning here because both halves of
    // the bug TRDD-RCL2HC9Y found are visible from this altitude: the directory must be the
    // spawn cwd, and must NOT be an argument (`--cwd` is not a claude option — passing one made
    // the CLI print "unknown option" and exit 0, so the adapter reported success having run
    // nothing).
    // args[2] is `name@marketplace` — ONE positional (a second was silently dropped by
    // commander, fixed 2026-08-06). Match on the qualified PREFIX so this keeps finding the
    // call by plugin name without pinning whichever marketplace the fixture resolves.
    const install = g08Cli.calls.find(c => c.args[1] === 'install' && /^my-plugin(@|$)/.test(String(c.args[2])))
    expect(install, 'the Claude branch must install through the client protocol').toBeDefined()
    expect(install!.cwd).toMatch(/claude-native/)
    expect(install!.args).not.toContain('--cwd')
    assertG08Installed(result, "claude-native", "claude")
  })
})
