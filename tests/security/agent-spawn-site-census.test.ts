/**
 * TRDD-O0RHX7K6 box 3 — the agent-spawn-site census.
 *
 * The sandbox profile is applied at ONE chokepoint (TmuxRuntime.createSession in
 * lib/agent-runtime.ts). That only confines the fleet while the chokepoint stays the ONLY way an
 * agent process comes into being, so this test scans PRODUCTION source (lib/, services/, app/,
 * server.mjs — comments stripped, tests and *_dev excluded) and asserts the spawn-site census is
 * exactly the known set, shape by shape:
 *
 *   (a) the tmux `'new-session'` argv                      — only TmuxRuntime.createSession
 *   (b) direct spawn/exec of an agent CLI binary           — none that starts a session
 *   (c) `docker run|exec|create`                           — only the docker agent path
 *   (d) a second AgentRuntime / createSession / getRuntime branch / setRuntime caller
 *   (e) every `runtime.createSession(...)` call site       — the six traced in the card (box 1)
 *
 * Each scanner is a pure function over a source string and has a positive control proving it sees
 * its shape, so "zero hits" on the real tree cannot mean "the scanner is blind". An allowlist entry
 * must carry a reason and must still match something (a stale entry fails), and every failure names
 * file:line.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCAN_ROOTS = ['lib', 'services', 'app']
const SCAN_EXTRA_FILES = ['server.mjs']
const SOURCE_EXT = /\.(ts|tsx|mjs|cjs|js)$/
const SKIPPED_FILE = /\.(test|spec)\.|\.d\.ts$/
const SKIPPED_DIR = (name: string) => name === 'node_modules' || name === '.next' || name === '__tests__' || name.endsWith('_dev')

const CHOKEPOINT = 'lib/agent-runtime.ts'

// ---------------------------------------------------------------------------
// Source loading + comment stripping
// ---------------------------------------------------------------------------

/**
 * Blank out comments, keeping every offset and newline (so a hit's line number is the real one).
 * String and template literals are KEPT: command strings like `claude plugin list` are code.
 * Regex literals are skipped as a unit so a quote inside one cannot desync the string tracking.
 */
export function stripComments(src: string): string {
  let out = ''
  let i = 0
  let prevSig = ''
  const n = src.length
  const blank = (s: string) => s.replace(/[^\n]/g, ' ')
  while (i < n) {
    const c = src[i]
    const d = src[i + 1]
    if (c === '/' && d === '/') {
      let j = src.indexOf('\n', i)
      if (j < 0) j = n
      out += ' '.repeat(j - i)
      i = j
      continue
    }
    if (c === '/' && d === '*') {
      const j = src.indexOf('*/', i + 2)
      const end = j < 0 ? n : j + 2
      out += blank(src.slice(i, end))
      i = end
      continue
    }
    if (c === '"' || c === "'") {
      let j = i + 1
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1
      out += src.slice(i, j + 1)
      i = j + 1
      prevSig = c
      continue
    }
    if (c === '`') {
      let j = i + 1
      let depth = 0
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue }
        if (src[j] === '$' && src[j + 1] === '{') { depth++; j += 2; continue }
        if (src[j] === '}' && depth > 0) { depth--; j++; continue }
        if (src[j] === '`' && depth === 0) break
        j++
      }
      out += src.slice(i, j + 1)
      i = j + 1
      prevSig = '`'
      continue
    }
    if (c === '/' && (prevSig === '' || '(,=:[!&|?{};'.includes(prevSig))) {
      let j = i + 1
      let inClass = false
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue }
        if (src[j] === '[') inClass = true
        else if (src[j] === ']') inClass = false
        else if (src[j] === '/' && !inClass) break
        j++
      }
      out += src.slice(i, j + 1)
      i = j + 1
      prevSig = '/'
      continue
    }
    out += c
    if (!/\s/.test(c)) prevSig = c
    i++
  }
  return out
}

function walk(dir: string, acc: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) {
      if (!SKIPPED_DIR(name)) walk(full, acc)
    } else if (SOURCE_EXT.test(name) && !SKIPPED_FILE.test(name)) {
      acc.push(full)
    }
  }
}

/** repo-relative path -> comment-stripped source, for every production file. */
function loadProduction(): Map<string, string> {
  const files: string[] = []
  for (const r of SCAN_ROOTS) walk(path.join(REPO_ROOT, r), files)
  for (const f of SCAN_EXTRA_FILES) files.push(path.join(REPO_ROOT, f))
  const out = new Map<string, string>()
  for (const f of files) {
    out.set(path.relative(REPO_ROOT, f).split(path.sep).join('/'), stripComments(readFileSync(f, 'utf8')))
  }
  return out
}

// ---------------------------------------------------------------------------
// Sites + allowlists
// ---------------------------------------------------------------------------

interface Site { file: string; line: number; text: string }
interface Allow { file: string; text?: string; count: number; reason: string }

function toSite(file: string, src: string, index: number): Site {
  const line = src.slice(0, index).split('\n').length
  const lineStart = src.lastIndexOf('\n', index - 1) + 1
  let lineEnd = src.indexOf('\n', index)
  if (lineEnd < 0) lineEnd = src.length
  return { file, line, text: src.slice(lineStart, lineEnd).trim() }
}

function scanAll(files: Map<string, string>, scanner: (file: string, src: string) => Site[]): Site[] {
  const sites: Site[] = []
  for (const [file, src] of files) sites.push(...scanner(file, src))
  return sites
}

const fmt = (s: Site) => `${s.file}:${s.line}  ${s.text}`

/**
 * Compare sites against an allowlist. Returns what is NOT allowed (named file:line) and which
 * allowlist entries no longer match their expected count (stale or over-used).
 */
function audit(sites: Site[], allow: Allow[]): { unexpected: string[]; drifted: string[] } {
  for (const a of allow) expect(a.reason.length, `allowlist entry for ${a.file} needs a reason`).toBeGreaterThan(10)
  const used = new Map<Allow, number>()
  const unexpected: string[] = []
  for (const s of sites) {
    const a = allow.find((e) => e.file === s.file && (e.text === undefined || e.text === s.text))
    if (!a) { unexpected.push(fmt(s)); continue }
    used.set(a, (used.get(a) ?? 0) + 1)
  }
  const drifted = allow
    .filter((a) => (used.get(a) ?? 0) !== a.count)
    .map((a) => `${a.file}: allowlisted "${a.reason}" expected ${a.count} site(s), found ${used.get(a) ?? 0}`)
  return { unexpected, drifted }
}

// ---------------------------------------------------------------------------
// Scanners (pure; each has a positive control below)
// ---------------------------------------------------------------------------

/** (a) the literal tmux subcommand as an argv element. A prose mention ("tmux new-session -d") is not an argv element. */
function scanNewSession(file: string, src: string): Site[] {
  const sites: Site[] = []
  for (const m of src.matchAll(/(['"`])new-session\1/g)) sites.push(toSite(file, src, m.index!))
  return sites
}

/**
 * (a) the other tmux verbs that start a process: a window/pane/popup/shell run beside the session
 * would execute outside the profile TmuxRuntime.createSession applies. Prose mentions
 * ("tmux run-shell '...'" inside a message) are not exact argv-element literals, so they do not match.
 */
function scanTmuxOtherSpawnVerbs(file: string, src: string): Site[] {
  const sites: Site[] = []
  for (const m of src.matchAll(/(['"`])(?:new-window|split-window|respawn-pane|respawn-window|run-shell|display-popup)\1/g)) {
    sites.push(toSite(file, src, m.index!))
  }
  return sites
}

const AGENT_BINARIES ='claude|codex|gemini|opencode|kiro'
const EXEC_VERBS = 'execFileAsync|execFileSync|execFile|spawnSync|spawn|execAsync|execSync|exec'
// Subcommands of an agent CLI that manage plugins/MCP servers or print a version. They run to
// completion and never start an agent session, so they are not spawn sites for this census.
const AGENT_MANAGEMENT_SUBCOMMAND = '(?:plugin|mcp|--version)'

/**
 * (b) an exec verb whose FIRST argument is an agent CLI binary — as a bare string/array form
 * (`execFile('claude', [...])`) or a shell command string (`execSync('claude mcp remove x')`).
 * Anchoring on the call's first argument is what keeps `execFile('pgrep', ['-x', 'claude'])` out:
 * there `claude` is a process-table lookup pattern passed to pgrep, nothing is launched.
 *
 * KNOWN BLIND SPOT: the scanner matches only a binary written as a string literal in the call's
 * first argument. A binary held in a variable or resolved at runtime (`const bin = 'claude'; spawn(bin, ...)`,
 * `execFile(resolveClientBinary(), ...)`) is NOT seen; measured 2026-10-17 by adding such a call to
 * services/help-service.ts - all 18 tests stayed green. The blind spot is pinned by a test below so
 * that closing it is a visible change.
 * If that test reds because the scanner improved, invert it to toHaveLength(1) and delete this paragraph - do not weaken the scanner.
 */
function scanAgentCliSpawn(file: string, src: string): Site[] {
  const sites: Site[] = []
  const re = new RegExp(`\\b(?:${EXEC_VERBS})\\s*\\(\\s*([\x27"\`])\\s*(?:[\\w.~/-]*/)?(?:${AGENT_BINARIES})(?![\\w-])`, 'g')
  for (const m of src.matchAll(re)) {
    // Comments inside a multi-line argv are blanked to spaces by stripComments, so the window must be
    // wide enough to step over a long explanatory comment between `[` and the first element.
    const tail = src.slice(m.index! + m[0].length, m.index! + m[0].length + 4000)
    const shellForm = new RegExp(`^\\s+${AGENT_MANAGEMENT_SUBCOMMAND}\\b`).test(tail)
    const arrayForm = new RegExp(`^${m[1]}\\s*,\\s*\\[\\s*([\x27"\`])${AGENT_MANAGEMENT_SUBCOMMAND}\\1`).test(tail)
    if (shellForm || arrayForm) continue
    sites.push(toSite(file, src, m.index!))
  }
  return sites
}

const DOCKER_READONLY_SUBCOMMANDS = new Set(['version', 'ps', 'info', 'inspect'])

/** (c) an exec verb invoking docker with anything but a read-only subcommand (variable args count as unknown). */
function scanDockerMutation(file: string, src: string): Site[] {
  const sites: Site[] = []
  const re = new RegExp(`\\b(?:${EXEC_VERBS})\\s*\\(\\s*(['"\`])docker(?:\\s+([\\w-]+))?`, 'g')
  for (const m of src.matchAll(re)) {
    let sub: string | undefined = m[2]
    if (sub === undefined) {
      const tail = src.slice(m.index! + m[0].length, m.index! + m[0].length + 120)
      sub = new RegExp(`^${m[1]}\\s*,\\s*\\[\\s*(['"\`])([\\w-]+)\\1`).exec(tail)?.[2]
    }
    if (sub !== undefined && DOCKER_READONLY_SUBCOMMANDS.has(sub)) continue
    sites.push(toSite(file, src, m.index!))
  }
  return sites
}

/** (d) a second runtime: an `implements AgentRuntime` class, or a createSession method/property definition. */
function scanRuntimeDefinitions(file: string, src: string): Site[] {
  const sites: Site[] = []
  for (const m of src.matchAll(/\bimplements\s+AgentRuntime\b/g)) sites.push(toSite(file, src, m.index!))
  for (const m of src.matchAll(/^[ \t]*(?:async\s+)?createSession\s*\(/gm)) sites.push(toSite(file, src, m.index!))
  // Function-valued property only: `createSession: true` is a boolean option bag field, not a runtime.
  for (const m of src.matchAll(/\bcreateSession\s*:\s*(?:async\b|function\b|\()/g)) sites.push(toSite(file, src, m.index!))
  return sites
}

/** (d) anyone swapping the process-wide runtime. */
function scanSetRuntimeCalls(file: string, src: string): Site[] {
  return [...src.matchAll(/\bsetRuntime\s*\(/g)].map((m) => toSite(file, src, m.index!))
}

/** (e) a call to createSession on the runtime singleton. */
function scanRuntimeCreateSessionCalls(file: string, src: string): Site[] {
  return [...src.matchAll(/(?:\bruntime|\bgetRuntime\(\))\s*\.createSession\s*\(/g)].map((m) => toSite(file, src, m.index!))
}

/** The statements inside `export function getRuntime() { ... }`, whitespace-normalised. */
function getRuntimeBody(src: string): string | null {
  const m = /export function getRuntime\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/.exec(src)
  return m ? m[1].replace(/\s+/g, ' ').trim() : null
}

// ---------------------------------------------------------------------------
// The known sets
// ---------------------------------------------------------------------------

const NEW_SESSION_ALLOW: Allow[] = [
  { file: CHOKEPOINT, count: 1, reason: 'TmuxRuntime.createSession — the single spawn chokepoint the sandbox profile is applied at' },
]

const AGENT_CLI_ALLOW: Allow[] = [
  {
    file: 'services/element-management-service.ts',
    text: "await execFileAsync('claude', args, { timeout: 120000 })",
    count: 1,
    reason: "args is built two lines above as ['plugin', 'install', ...] — a plugin-management subcommand held in a variable, not a session",
  },
]

const DOCKER_ALLOW: Allow[] = [
  {
    file: 'services/agents-docker-service.ts',
    text: "const { stdout } = await execFileAsync('docker', dockerArgs, { timeout: 30000 })",
    count: 1,
    reason: 'TRDD-1V7UZ38I owns it — createDockerAgent runs `docker run` from a variable argv',
  },
]

const RUNTIME_DEFINITION_ALLOW: Allow[] = [
  { file: CHOKEPOINT, text: 'export class TmuxRuntime implements AgentRuntime {', count: 1, reason: 'the one runtime class (TmuxRuntime)' },
  { file: CHOKEPOINT, text: 'createSession(name: string, cwd: string, env?: Record<string, string>): Promise<void>', count: 1, reason: 'the AgentRuntime interface member' },
  { file: CHOKEPOINT, text: 'async createSession(name: string, cwd: string, env?: Record<string, string>): Promise<void> {', count: 1, reason: 'TmuxRuntime.createSession — the chokepoint implementation' },
]

const SET_RUNTIME_ALLOW: Allow[] = [
  { file: CHOKEPOINT, text: 'export function setRuntime(r: AgentRuntime): void {', count: 1, reason: 'the setter definition itself; production has no caller' },
]

// The six caller sites traced in the card's box 1. A seventh is a new path to an agent and must be traced.
const CREATE_SESSION_CALLER_ALLOW: Allow[] = [
  { file: 'lib/tmux-server-keychain-watchdog.ts', count: 1, reason: 'NOT an agent: spawns the keychain-watchdog helper tmux session in AGENTS_ROOT' },
  { file: 'services/help-service.ts', count: 1, reason: 'the assistant agent session (reached via sessions/help API)' },
  { file: 'services/agents-core-service.ts', count: 1, reason: 'agent create/wake/restart path with the pre-built env bag' },
  { file: 'services/sessions-service.ts', count: 2, reason: 'createSession service (API + headless-router) and the boot/recovery restore loop' },
  { file: 'services/creation-helper-service.ts', count: 1, reason: 'the Haephestos creation-helper agent session' },
]

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

const production = loadProduction()

describe('stripComments — the scanner input', () => {
  it('blanks // and /* */ comments, keeps strings, preserves length and line numbers', () => {
    const src = "const a = 'x' // tmux new-session\n/* 'new-session' \n still */ const b = \"new-session\"\n"
    const out = stripComments(src)
    expect(out.length).toBe(src.length)
    expect(out.split('\n').length).toBe(src.split('\n').length)
    expect(out).not.toContain('tmux new-session')
    expect(out).toContain('"new-session"')
  })

  it('a quote inside a regex literal does not desync the string tracking', () => {
    const out = stripComments("const r = /['\"]/g\nexecFile('claude', ['x']) // gone\n")
    expect(out).toContain("execFile('claude', ['x'])")
    expect(out).not.toContain('gone')
  })
})

describe('the production file set is really scanned', () => {
  it('covers each root and one file of each shape the guard exists to protect', () => {
    expect(production.size).toBeGreaterThan(200)
    for (const f of [CHOKEPOINT, 'services/sessions-service.ts', 'app/api/sessions/create/route.ts', 'server.mjs', 'services/agents-docker-service.ts']) {
      expect(production.has(f), `${f} must be in the scan set`).toBe(true)
    }
    for (const f of production.keys()) {
      expect(f, 'tests must not be scanned').not.toMatch(/(^|\/)tests\/|\.test\./)
    }
  })
})

describe("(a) tmux 'new-session' argv — only TmuxRuntime.createSession", () => {
  it('positive control: the scanner sees an argv element and ignores comments and prose', () => {
    expect(scanNewSession('x.ts', "execFile('tmux', ['new-session', '-d'])")).toHaveLength(1)
    expect(scanNewSession('x.ts', stripComments("// tmux 'new-session'\n"))).toHaveLength(0)
    expect(scanNewSession('lib/tutorialData.ts', 'description: "run \\"tmux new-session -d\\" to start tmux"')).toHaveLength(0)
  })

  it('the real tree has exactly the chokepoint site', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanNewSession), NEW_SESSION_ALLOW)
    expect(unexpected, `a second tmux spawn site bypasses the sandbox chokepoint:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})

describe('(a2) other process-starting tmux verbs — none at all', () => {
  it('positive control: each verb as an argv element is seen; prose and comments are not', () => {
    for (const verb of ['new-window', 'split-window', 'respawn-pane', 'respawn-window', 'run-shell', 'display-popup']) {
      expect(scanTmuxOtherSpawnVerbs('x.ts', `execFile('tmux', ['${verb}', '-t', 's'])`), verb).toHaveLength(1)
    }
    expect(scanTmuxOtherSpawnVerbs('x.ts', "const m = `tmux run-shell 'security find'`")).toHaveLength(0)
    expect(scanTmuxOtherSpawnVerbs('x.ts', stripComments("// ['split-window']\n"))).toHaveLength(0)
  })

  it('the real tree uses none of them', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanTmuxOtherSpawnVerbs), [])
    expect(unexpected, `a tmux process-starting verb outside the createSession chokepoint:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})

describe('(b) direct spawn/exec of an agent CLI binary — none starts a session', () => {
  it('positive control: every binary, both call forms, a path-qualified binary', () => {
    for (const bin of ['claude', 'codex', 'gemini', 'opencode', 'kiro']) {
      expect(scanAgentCliSpawn('x.ts', `spawn('${bin}', ['--dangerously'])`), bin).toHaveLength(1)
      expect(scanAgentCliSpawn('x.ts', `execSync('${bin} -p hi')`), `${bin} shell form`).toHaveLength(1)
    }
    expect(scanAgentCliSpawn('x.ts', "await execFileAsync('/usr/local/bin/claude', args)")).toHaveLength(1)
    expect(scanAgentCliSpawn('x.ts', "execFileSync('claude', [\n  'chat'\n])")).toHaveLength(1)
  })

  it('negative controls: management subcommands, pgrep and unrelated binaries are not spawn sites', () => {
    expect(scanAgentCliSpawn('x.ts', "execFileAsync('claude', ['plugin', 'list', '--json'])")).toHaveLength(0)
    expect(scanAgentCliSpawn('x.ts', "execFileAsync('claude', [\n    'mcp', 'add-json'])")).toHaveLength(0)
    expect(scanAgentCliSpawn('x.ts', "execSync(`claude plugin list ${flags} 2>&1`)")).toHaveLength(0)
    expect(scanAgentCliSpawn('x.ts', "execFileSync('claude', ['--version'])")).toHaveLength(0)
    // lib/oauth-rotator/server-tick.ts: `claude` is the pattern handed to pgrep to find running
    // agents in the process table. The call's first argument is `pgrep`, nothing is launched.
    expect(scanAgentCliSpawn('x.ts', "execFile('pgrep', ['-x', 'claude'], cb)")).toHaveLength(0)
    expect(scanAgentCliSpawn('x.ts', "spawnSync('gh', ['issue', 'view', 'claude'])")).toHaveLength(0)
  })

  it('KNOWN BLIND SPOT: a binary held in a variable is not seen (pinned so a fix shows up)', () => {
    expect(scanAgentCliSpawn('x.ts', "const bin = 'claude'\nspawn(bin, ['-p', 'x'])")).toHaveLength(0)
    expect(scanAgentCliSpawn('x.ts', 'execFile(resolveClientBinary(), [])')).toHaveLength(0)
  })

  it('the real tree has no agent-CLI spawn beyond the allowlisted variable-argv plugin call', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanAgentCliSpawn), AGENT_CLI_ALLOW)
    expect(unexpected, `an agent CLI is launched outside TmuxRuntime.createSession:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})

describe('(c) docker run / exec / create — only the docker agent path', () => {
  it('positive control: literal subcommand, shell form and variable argv are all flagged; read-only ones are not', () => {
    expect(scanDockerMutation('x.ts', "execFileAsync('docker', ['run', '-d', 'img'])")).toHaveLength(1)
    expect(scanDockerMutation('x.ts', "execFileAsync('docker', ['exec', 'c', 'sh'])")).toHaveLength(1)
    expect(scanDockerMutation('x.ts', "execFileAsync('docker', ['create', 'img'])")).toHaveLength(1)
    expect(scanDockerMutation('x.ts', 'execSync(`docker run -d img`)')).toHaveLength(1)
    expect(scanDockerMutation('x.ts', "execFileAsync('docker', dockerArgs, {})")).toHaveLength(1)
    expect(scanDockerMutation('x.ts', "execFileAsync('docker', ['version', '--format', 'x'])")).toHaveLength(0)
    expect(scanDockerMutation('x.ts', "execAsync(\"docker version --format 'x'\")")).toHaveLength(0)
    expect(scanDockerMutation('x.ts', "execFileAsync(\n 'docker', ['ps'])")).toHaveLength(0)
  })

  it('the real tree has exactly the TRDD-1V7UZ38I docker agent path', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanDockerMutation), DOCKER_ALLOW)
    expect(unexpected, `a docker spawn outside the docker agent path:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})

describe('(d) exactly one runtime — TmuxRuntime, through getRuntime()', () => {
  it('positive control: a second class, a createSession method and a property form are all seen', () => {
    expect(scanRuntimeDefinitions('x.ts', 'class DockerRuntime implements AgentRuntime {')).toHaveLength(1)
    expect(scanRuntimeDefinitions('x.ts', '  async createSession(n: string) {')).toHaveLength(1)
    expect(scanRuntimeDefinitions('x.ts', 'const r = { createSession: async () => {} }')).toHaveLength(1)
    expect(scanRuntimeDefinitions('x.ts', 'export async function createSession(params) {')).toHaveLength(0)
    expect(scanSetRuntimeCalls('x.ts', 'setRuntime(new Other())')).toHaveLength(1)
  })

  it('the real tree defines exactly TmuxRuntime and its interface member', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanRuntimeDefinitions), RUNTIME_DEFINITION_ALLOW)
    expect(unexpected, `a second runtime/createSession definition:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })

  it('getRuntime() has exactly one return branch, returning the singleton', () => {
    expect(getRuntimeBody('export function getRuntime(): AgentRuntime {\n  return defaultRuntime\n}\n')).toBe('return defaultRuntime')
    expect(getRuntimeBody('export function getRuntime(): AgentRuntime {\n  if (x) return other\n  return defaultRuntime\n}\n')).not.toBe('return defaultRuntime')
    expect(getRuntimeBody(production.get(CHOKEPOINT)!), `getRuntime() in ${CHOKEPOINT} must return only defaultRuntime`).toBe('return defaultRuntime')
  })

  it('the singleton is initialised to new TmuxRuntime() and no production code swaps it', () => {
    expect(production.get(CHOKEPOINT)!).toMatch(/let defaultRuntime: AgentRuntime = new TmuxRuntime\(\)\n/)
    const { unexpected, drifted } = audit(scanAll(production, scanSetRuntimeCalls), SET_RUNTIME_ALLOW)
    expect(unexpected, `setRuntime() called from production — the runtime can be swapped under the sandbox:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})

describe('(e) runtime.createSession call sites — the callers traced in the card (box 1)', () => {
  it('positive control: both receiver spellings are seen', () => {
    expect(scanRuntimeCreateSessionCalls('x.ts', 'await runtime.createSession(a, b)')).toHaveLength(1)
    expect(scanRuntimeCreateSessionCalls('x.ts', 'await getRuntime().createSession(a, b)')).toHaveLength(1)
    expect(scanRuntimeCreateSessionCalls('x.ts', 'await createSession({ a })')).toHaveLength(0)
  })

  it('the real tree has exactly the traced callers', () => {
    const { unexpected, drifted } = audit(scanAll(production, scanRuntimeCreateSessionCalls), CREATE_SESSION_CALLER_ALLOW)
    expect(unexpected, `a new caller of runtime.createSession — trace it and list it:\n${unexpected.join('\n')}`).toEqual([])
    expect(drifted).toEqual([])
  })
})
