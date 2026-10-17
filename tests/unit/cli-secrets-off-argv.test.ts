/**
 * TRDD-X5MVYUTO F2 — a bearer token / sudo token / governance password must never be on
 * curl's argv (world-readable via `ps` for the life of the call).
 *
 * A fake `curl` on PATH records its argv, the contents of every `-K` config it is given,
 * and its stdin. The assertions discriminate: the secret must be ABSENT from argv and
 * PRESENT in the config/stdin — so a regression to `-H "Authorization: Bearer ..."` (or
 * to `-d "$body"`) fails the absence assertion, and a curl that read nothing fails the
 * presence assertion.
 *
 * NEUTER RUN: restoring `eval "${_arr_name}"'=(-H "Authorization: Bearer ${AID_AUTH}")'`
 * in agent-helper.sh reddens the agent-helper test; restoring `-d "$body"` /
 * `-H "X-Sudo-Token: ..."` on curl's line in aimaestro-teams.sh::_api reddens the teams test.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { spawnSync } from 'child_process'
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, readdirSync, rmSync } from 'fs'
import { existsSync } from 'fs'
import { tmpdir } from 'os'
import * as path from 'path'

const REPO = path.resolve(__dirname, '../..')
const TEAMS = path.join(REPO, 'scripts', 'aimaestro-teams.sh')
const HELPER = path.join(REPO, 'scripts', 'agent-helper.sh')

const TOKEN = 'SECRET-BEARER-x5mvyuto'
const SUDO = 'SECRET-SUDO-x5mvyuto'
const PASSWORD = 'SECRET-PASSWORD-x5mvyuto'

let work: string
let bin: string

beforeAll(() => {
  work = mkdtempSync(path.join(tmpdir(), 'x5m-argv-'))
  bin = path.join(work, 'bin')
  spawnSync('mkdir', ['-p', bin])
  const fake = path.join(bin, 'curl')
  writeFileSync(fake, `#!/bin/bash
out="${work}"
printf '%s\\n' "$@" > "$out/argv.txt"
: > "$out/config.txt"
prev=""
for a in "$@"; do
  if [ "$prev" = "-K" ]; then cat "$a" >> "$out/config.txt"; fi
  prev="$a"
done
if [ ! -t 0 ]; then cat > "$out/stdin.txt"; fi
if [ -n "\${FAKE_CURL_OUT:-}" ]; then printf '%s' "$FAKE_CURL_OUT"; else printf '{}\\n200'; fi
exit "\${FAKE_CURL_RC:-0}"
`)
  chmodSync(fake, 0o755)
  // Records its argv, then runs the real sed: proves the secret reaches sed over stdin only.
  const fakeSed = path.join(bin, 'sed')
  writeFileSync(fakeSed, `#!/bin/bash
printf '%s\\n' "$@" >> "${work}/sed-argv.txt"
exec /usr/bin/sed "$@"
`)
  chmodSync(fakeSed, 0o755)
})

afterAll(() => { rmSync(work, { recursive: true, force: true }) })

function run(harness: string, env: Record<string, string> = {}, shell = 'bash') {
  const r = spawnSync(shell, ['-c', harness], {
    encoding: 'utf8',
    timeout: 20_000,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: work, AID_AUTH: TOKEN, ...env },
  })
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

// TRDD-ZD9R8LEF — `_aim_curl` (common.sh) hands the credential to curl over `-K <(...)`, never argv.
const COMMON = path.join(REPO, 'scripts', 'shell-helpers', 'common.sh')
const SHELLS = ['/bin/bash', 'bash']
// Sentinel with the two characters the config renderer must escape.
const QS = 'SEC"RET\\BEARER-zd9r8lef'
const QS_ESCAPED = 'SEC\\"RET\\\\BEARER-zd9r8lef'

const CASE_FILES = ['argv.txt', 'config.txt', 'stdin.txt', 'sed-argv.txt']
const exists = (f: string) => existsSync(path.join(work, f))

// Fresh HOME, no session file, explicit credential env: the developer's shell cannot leak in.
function runCase(shell: string, body: string, env: Record<string, string>, home?: string) {
  for (const f of CASE_FILES) rmSync(path.join(work, f), { force: true })
  const h = home ?? mkdtempSync(path.join(work, 'home-'))
  const base: NodeJS.ProcessEnv = { ...process.env }
  delete base.AIMAESTRO_SESSION_FILE
  delete base.FAKE_CURL_RC
  const r = spawnSync(shell, ['-c', `source "${COMMON}"\n${body}`], {
    encoding: 'utf8',
    timeout: 20_000,
    env: { ...base, PATH: `${bin}:${process.env.PATH}`, TMPDIR: work, HOME: h, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', ...env },
  })
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

const nonComment = (file: string) =>
  readFileSync(file, 'utf8').split('\n').filter(l => !/^\s*#/.test(l))
// (r) also matches sudo arrays: a sudo header array splatted onto curl would leak the same way.
const AUTH_SPLAT = /\$\{[^}]*(auth|sudo)[^}]*\[@\]/i
// Measured 2026-10-17 over scripts/*.sh (common.sh excluded) after TRDD-ZD9R8LEF increment 2 (was 67); 35 after increment 3.
// Re-counted 2026-10-17 after increment 4A: 33. Before increment 3, agent-commands.sh:317 (`probe`) was counted here but WAS
// leaking: it also splatted `sudo_args`, i.e. the sudo token, onto curl's argv. The 2 aimaestro-teams.sh lines moved onto
// _aim_curl for box 6 (a failing renderer is refused), not to shrink the number. The remaining 33 are the agent-*.sh family:
// each expands an array filled by _build_auth_args, which holds only `-K <file>` (a path, not the credential).
// Do not migrate them to shrink this number; the ratchet only stops new splats.
const OTHER_SCRIPTS_CEILING = 33


// TRDD-SWJRN12Z, widened by TRDD-GC4O5WTR — bash 3.2 aborts under `set -u` on an empty array expanded as
// unquoted `${a[@]}`, and on `${a[*]}` / `"${a[*]}"`, as well as on `"${a[@]}"` (measured under /bin/bash 3.2.57).
// The slice `"${a[@]:N}"` and the length `${#a[@]}` do NOT abort (measured), so they are not matched.
// Strip the guarded form `"${a[@]+"${a[@]}"}"` / `${a[@]+"${a[@]}"}` first (its inner half is itself `"${a[@]}"`).
const GUARDED_ARRAY = /"?\$\{([A-Za-z_][A-Za-z0-9_]*)\[@\]\+"\$\{\1\[@\]\}"\}"?/g
const BARE_ARRAY = /\$\{[A-Za-z_][A-Za-z0-9_]*\[[@*]\]\}/
const unguardedExpansion = (line: string) => BARE_ARRAY.test(line.replace(GUARDED_ARRAY, ''))

describe('_aim_curl keeps credentials off argv (TRDD-ZD9R8LEF)', () => {
  it('(a) bearer with quote and backslash: not in argv, escaped in the config', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl -s http://x', { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.status, shell).toBe(0)
      const argv = rd('argv.txt')
      expect(argv, shell).not.toContain('BEARER-zd9r8lef')
      expect(argv, shell).not.toContain('Authorization')
      expect(rd('config.txt'), shell).toContain(`header = "Authorization: Bearer ${QS_ESCAPED}"`)
    }
  })

  it('(b) cookie from the session file: not in argv, present in the config', () => {
    for (const shell of SHELLS) {
      const home = mkdtempSync(path.join(work, 'home-'))
      spawnSync('mkdir', ['-p', path.join(home, '.aimaestro')])
      const sentinel = `COOKIE-zd9r8lef-${shell.replace(/\W/g, '')}`
      const file = path.join(home, '.aimaestro', 'cli-session')
      writeFileSync(file, `${sentinel}\n`)
      const r = runCase(shell, '_aim_curl -s http://x',
        { AID_AUTH: '', AIMAESTRO_SESSION: '', AIMAESTRO_SESSION_FILE: file }, home)
      expect(r.status, shell).toBe(0)
      expect(rd('argv.txt'), shell).not.toContain(sentinel)
      expect(rd('config.txt'), shell).toContain(`Cookie: aim_session=${sentinel}`)
    }
  })

  it('(c) no credential: curl still runs, empty config, rc 0 under set -u', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, 'set -u\n_aim_curl -s http://x', { AID_AUTH: '', AIMAESTRO_SESSION: '' })
      expect(r.status, shell).toBe(0)
      expect(exists('argv.txt'), shell).toBe(true)
      expect(rd('config.txt').trim(), shell).toBe('')
    }
  })

  it('(d) curl exit code is passed through (28)', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl -s http://x; echo "rc=$?"',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', FAKE_CURL_RC: '28' })
      expect(r.stdout, shell).toContain('rc=28')
    }
  })

  it('(e) a newline or carriage return in the credential is refused before curl runs', () => {
    for (const shell of SHELLS) {
      for (const bad of ['tok\nheader = "X-Evil: 1"', 'tok\rX']) {
        const r = runCase(shell, '_aim_curl -s http://x; echo "rc=$?"', { AID_AUTH: bad, AIMAESTRO_SESSION: '' })
        expect(r.stdout, shell).not.toContain('rc=0')
        expect(r.stdout, shell).toMatch(/rc=[1-9]/)
        expect(r.stderr, shell).toContain('auth credential contains a newline; refusing to build a curl config')
        expect(exists('argv.txt'), shell).toBe(false)
      }
    }
  })

  it('(f) stdin passes through to curl', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, `printf 'the-body' | _aim_curl -d @- http://x`, { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.status, shell).toBe(0)
      expect(rd('stdin.txt'), shell).toBe('the-body')
    }
  })

  it('(g) the value reaches sed over stdin, never as a sed argument', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl -s http://x', { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.status, shell).toBe(0)
      // Positive control: the fake sed ran, and only sed can have produced the escaped quote.
      expect(exists('sed-argv.txt'), shell).toBe(true)
      expect(rd('sed-argv.txt').length, shell).toBeGreaterThan(0)
      expect(rd('config.txt'), shell).toContain('\\"')
      expect(rd('sed-argv.txt'), shell).not.toContain('BEARER-zd9r8lef')
    }
  })

  it('(h) api_query GET end to end: credential absent from argv, present in the config', () => {
    for (const shell of SHELLS) {
      runCase(shell, 'api_query GET /api/x >/dev/null 2>&1 || true', { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(rd('argv.txt'), shell).not.toContain('BEARER-zd9r8lef')
      expect(rd('config.txt'), shell).toContain(`Authorization: Bearer ${QS_ESCAPED}`)
    }
  })

  it('(i) common.sh never splats an auth array; the other scripts do not grow', () => {
    expect(nonComment(COMMON).filter(l => AUTH_SPLAT.test(l))).toEqual([])
    const dir = path.join(REPO, 'scripts')
    const files = readdirSync(dir).filter(n => n.endsWith('.sh'))
    expect(files.length).toBeGreaterThan(50)
    let total = 0
    for (const n of files) total += nonComment(path.join(dir, n)).filter(l => AUTH_SPLAT.test(l)).length
    expect(total).toBeLessThanOrEqual(OTHER_SCRIPTS_CEILING)
  })

  it('(j) fail-closed: a missing config renderer makes _aim_curl refuse and curl never runs', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, 'unset -f _curl_cfg_lines\n_aim_curl -s http://x; echo "rc=$?"',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('could not build the curl auth config')
      expect(exists('argv.txt'), shell).toBe(false)
    }
  })

  it('(l) fail-closed: a renderer that exits 0 with an empty config is refused for a non-empty credential', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_curl_cfg_lines() { :; }\n_aim_curl -s http://x; echo "rc=$?"',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('could not build the curl auth config')
      expect(exists('argv.txt'), shell).toBe(false)
    }
  })
  it('(m) fail-closed: a renderer that emits partial output then fails is refused', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, `_curl_cfg_lines() { echo 'header = "partial"'; return 3; }\n_aim_curl -s http://x; echo "rc=$?"`,
        { AID_AUTH: QS, AIMAESTRO_SESSION: '' })
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('could not build the curl auth config')
      expect(exists('argv.txt'), shell).toBe(false)
    }
  })
  const SUDO_SENTINEL = 'SUDO-zd9r8lef-sentinel'
  it('(n) --sudo with a token: not in argv, X-Sudo-Token in the config, --sudo not forwarded', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl --sudo -s http://x',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', AIMAESTRO_SUDO_TOKEN: SUDO_SENTINEL })
      expect(r.status, shell).toBe(0)
      const argv = rd('argv.txt')
      expect(argv, shell).not.toContain(SUDO_SENTINEL)
      expect(argv, shell).not.toContain('--sudo')
      expect(rd('config.txt'), shell).toContain(`header = "X-Sudo-Token: ${SUDO_SENTINEL}"`)
    }
  })
  it('(o) no --sudo: the sudo token is never sent, neither on argv nor in the config', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl -s http://x',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', AIMAESTRO_SUDO_TOKEN: SUDO_SENTINEL })
      expect(r.status, shell).toBe(0)
      expect(exists('argv.txt'), shell).toBe(true)
      expect(rd('argv.txt'), shell).not.toContain(SUDO_SENTINEL)
      expect(rd('config.txt'), shell).not.toContain(SUDO_SENTINEL)
    }
  })
  it('(p) --sudo with an empty token adds no X-Sudo-Token line and curl still runs', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl --sudo -s http://x',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', AIMAESTRO_SUDO_TOKEN: '' })
      expect(r.status, shell).toBe(0)
      expect(exists('argv.txt'), shell).toBe(true)
      expect(rd('config.txt'), shell).not.toContain('X-Sudo-Token')
    }
  })
  it('(q) --sudo with a newline in the sudo token is refused before curl runs', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl --sudo -s http://x; echo "rc=$?"',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', AIMAESTRO_SUDO_TOKEN: 'sud\nheader = "X-Evil: 1"' })
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('auth credential contains a newline; refusing to build a curl config')
      expect(exists('argv.txt'), shell).toBe(false)
    }
  })
  it('(q2) --sudo with a bare carriage return in the sudo token is refused before curl runs', () => {
    for (const shell of SHELLS) {
      const r = runCase(shell, '_aim_curl --sudo -s http://x; echo "rc=$?"',
        { AID_AUTH: QS, AIMAESTRO_SESSION: '', AIMAESTRO_SUDO_TOKEN: 'sudo\rheader = "X-Evil: 1"' })
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('auth credential contains a newline; refusing to build a curl config')
      expect(exists('argv.txt'), shell).toBe(false)
    }
  })


  // TRDD-ZD9R8LEF box 5: four callers used to redirect _aim_curl's stderr to /dev/null, so a CR/LF
  // credential refusal vanished and only a generic failure was printed. Each site must now surface it.
  const REFUSAL = 'auth credential contains a newline; refusing to build a curl config'
  const SITES: Array<[string, string, RegExp | null]> = [
    ['_init_self_host', '_SELF_HOST_ID=""; _init_self_host; echo "rc=$?"', null],
    ['lookup_agent_by_session', 'lookup_agent_by_session x; echo "rc=$?"', null],
    ['lookup_agent_by_directory', 'lookup_agent_by_directory /x; echo "rc=$?"', null],
    ['api_query', 'api_query GET /api/agents; echo "rc=$?"', /API request failed/],
  ]
  for (const [site, body, generic] of SITES) {
    it(`(box5) ${site} surfaces the CR/LF refusal on stderr, curl never runs, the caller still fails`, () => {
      for (const shell of SHELLS) {
        const r = runCase(shell, body, { AID_AUTH: 'tok\r\nX: y', AIMAESTRO_SESSION: '' })
        expect(r.stderr, shell).toContain(REFUSAL)
        expect(r.stderr.split(REFUSAL).length - 1, shell).toBe(1)
        expect(exists('argv.txt'), shell).toBe(false)
        if (site === '_init_self_host') {
          // Falls back to hosts.json / hostname by design: still succeeds, the refusal is the only signal.
          expect(r.stdout, shell).toContain('rc=0')
        } else {
          expect(r.stdout, shell).toMatch(/rc=1/)
        }
        if (generic) expect(r.stderr, shell).toMatch(generic)
      }
    })
  }

  it('(box5) a refused connection prints no new stderr at any of the four sites', () => {
    for (const shell of SHELLS) {
      // Real curl (the fake bin dir is dropped from PATH) against a closed port: curl -s is silent.
      const realPath = process.env.PATH ?? ''
      for (const [site, body] of SITES.slice(1)) {
        const r = runCase(shell, body, { AID_AUTH: 'tok', AIMAESTRO_SESSION: '', PATH: realPath })
        expect(r.stderr.replace(/Error: API request failed\n?/, ''), `${shell} ${site}`).toBe('')
      }
      // _init_self_host's URL is hardcoded, so keep it hermetic with the fake curl failing like a refusal (exit 7).
      const i = runCase(shell, SITES[0][1], { AID_AUTH: 'tok', AIMAESTRO_SESSION: '', FAKE_CURL_RC: '7', FAKE_CURL_OUT: ' ' })
      expect(i.stderr, shell).toBe('')
    }
  })

  it('(k) aimaestro-teams.sh refuses to run against a common.sh without _aim_curl', () => {
    const lines = nonComment(TEAMS)
    const src = lines.findIndex(l => /source "\$\{SCRIPT_DIR\}\/shell-helpers\/common\.sh"/.test(l))
    const guard = lines.findIndex(l => /declare -F _aim_curl >\/dev\/null \|\|/.test(l))
    expect(src).toBeGreaterThanOrEqual(0)
    expect(guard).toBeGreaterThan(src)
  })


  // TRDD-SWJRN12Z (v): api_query with NO extra args must not abort under `set -u`. The `set -u` goes FIRST,
  // before sourcing, so a latent unbound variable in sourcing or a helper would also show here.
  // The /bin/bash case is the guard (macOS bash 3.2 aborts on an empty "${a[@]}"); the PATH-bash case is a
  // control that cannot fail on bash >= 4.4, and on Linux CI (no 3.2) neither half can fail — (w) is the portable guard.
  it('(v) api_query with no extra args does not abort under set -u (bash 3.2 empty-array expansion)', () => {
    for (const shell of SHELLS) {
      for (const f of CASE_FILES) rmSync(path.join(work, f), { force: true })
      const home = mkdtempSync(path.join(work, 'home-'))
      const base: NodeJS.ProcessEnv = { ...process.env }
      delete base.AIMAESTRO_SESSION_FILE
      delete base.FAKE_CURL_RC
      const r = spawnSync(shell, ['-c', `set -u\nsource "${COMMON}"\napi_query GET /api/x; echo "rc=$?"`], {
        encoding: 'utf8',
        timeout: 20_000,
        env: { ...base, PATH: `${bin}:${process.env.PATH}`, TMPDIR: work, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AID_AUTH: TOKEN, AIMAESTRO_SESSION: '' },
      })
      const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
      expect(out, shell).not.toContain('extra_args[@]: unbound variable')
      expect(out, shell).toContain('rc=0')
      expect(exists('argv.txt'), shell).toBe(true)
    }
  })

  // (w) static, portable guard: no unguarded array expansion in common.sh — quoted or unquoted `[@]`, and `[*]`.
  // Guarded forms are stripped first; slices `"${a[@]:N}"` and `${#a[@]}` are not matched because they do not abort (measured).
  it('(w) common.sh has no unguarded "${array[@]}" expansion (bash 3.2 + set -u)', () => {
    expect(nonComment(COMMON).filter(l => unguardedExpansion(l))).toEqual([])
  })

  it('(w2) positive control — the matcher flags an unguarded expansion and ignores the guarded form', () => {
    expect(unguardedExpansion('curl "${extra_args[@]}" x')).toBe(true)
    expect(unguardedExpansion('curl "${a[@]+"${a[@]}"}" x')).toBe(false)
    expect(unguardedExpansion('curl "${a[@]+"${a[@]}"}" "${b[@]}"')).toBe(true)
    expect(unguardedExpansion('echo ${a[@]}')).toBe(true)
    expect(unguardedExpansion('echo ${a[*]}')).toBe(true)
    expect(unguardedExpansion('echo "${a[*]}"')).toBe(true)
    expect(unguardedExpansion('echo "${a[@]:1}"')).toBe(false)
    expect(unguardedExpansion('echo ${#a[@]}')).toBe(false)
    expect(unguardedExpansion('echo ${a[@]+"${a[@]}"}')).toBe(false)
    expect(unguardedExpansion('echo "${a[@]+"${a[@]}"}"')).toBe(false)
    expect(unguardedExpansion('echo "${a[@]:0}"')).toBe(false)
    expect(unguardedExpansion('echo ${a[@]:1}')).toBe(false)
    expect(unguardedExpansion('echo ${a[@]:0}')).toBe(false)
    expect(unguardedExpansion('echo "${#a[@]}"')).toBe(false)
    expect(unguardedExpansion('echo ${a[@]:-x}')).toBe(false)
    // Measured 2026-10-17 under /bin/bash 3.2.57: indices and pattern operations on an empty array do not abort under set -u (TRDD-GC4O5WTR).
    expect(unguardedExpansion('echo "${!a[@]}"')).toBe(false)
    expect(unguardedExpansion('echo "${a[@]/x/y}"')).toBe(false)
    expect(unguardedExpansion('echo "${a[@]#x}"')).toBe(false)
    expect(unguardedExpansion('echo "${a[@]%x}"')).toBe(false)
  })

})
const rd = (f: string) => readFileSync(path.join(work, f), 'utf8')

// TRDD-ZD9R8LEF increment 2 — the migrated CLIs themselves, DRIVEN against the fake curl (no live
// server): the credential, the sudo token and every request body must be absent from curl's argv.
const BEARER_S = 'BEARER-zd9r8lef-cli-sentinel'
const SUDO_S = 'SUDO-zd9r8lef-cli-sentinel'
const BODY_S = 'BODY-zd9r8lef-cli-sentinel'
const AGENT_UUID = '11111111-2222-3333-4444-555555555555'
const AGENTS_JSON = '{"agents":[{"id":"a1","name":"agt","workingDirectory":"/w"}]}'
const SCRIPTS_DIR = path.join(REPO, 'scripts')

interface Driver { script: string; args: string[]; env?: Record<string, string>; body?: unknown }
// One real subcommand per sudo-carrying CLI that reaches its migrated call without a live server.
// `body` = the exact JSON the script must hand curl on stdin (only where it carries BODY_S).
// The sudo header is asserted on EVERY driver, GET paths included (continuity restart-self is POST; panel status,
// session slash-keys and trdd read are GET). That is the CURRENT behaviour these _api functions inherited from their
// old sudo_args (sudo attached to every call), not a requirement: a one-shot token spent on a read is a known
// follow-up on TRDD-ZD9R8LEF. A later fix that sends sudo only on writes should change this test, not be blocked by it.
const SUDO_DRIVERS: Driver[] = [
  { script: 'aimaestro-continuity.sh', args: ['restart-self'] },
  { script: 'aimaestro-governance.sh', args: ['approve', 'REQ1', '--password', BODY_S], body: { password: BODY_S } },
  { script: 'aimaestro-groups.sh', args: ['create', '--name', BODY_S], body: { name: BODY_S } },
  { script: 'aimaestro-panel.sh', args: ['status', AGENT_UUID] },
  { script: 'aimaestro-session.sh', args: ['slash-keys'] },
  { script: 'aimaestro-trdd.sh', args: ['read', 'ABCD1234'] },
  // hook: the first curl resolves cwd -> agent (served from FAKE_CURL_OUT), the LAST one is _post.
  { script: 'aimaestro-hook.sh', args: ['notify', '--cwd', '/w', '--message', BODY_S],
    env: { FAKE_CURL_OUT: AGENTS_JSON }, body: { command: BODY_S, requireIdle: false, addNewline: true } },
]
// Every script migrated by TRDD-ZD9R8LEF increment 2 (B + C).
const MIGRATED = [
  ...['continuity', 'governance', 'groups', 'hook', 'message', 'panel', 'portfolio', 'session', 'statusline', 'trdd']
    .map(n => `aimaestro-${n}.sh`),
  ...['archive', 'create-task', 'edit', 'get', 'list', 'move'].map(n => `amp-kanban-${n}.sh`),
]

function runScript(shell: string, d: Driver) {
  for (const f of CASE_FILES) rmSync(path.join(work, f), { force: true })
  const home = mkdtempSync(path.join(work, 'home-'))
  const base: NodeJS.ProcessEnv = { ...process.env }
  for (const k of ['AIMAESTRO_SESSION_FILE', 'FAKE_CURL_RC', 'FAKE_CURL_OUT']) delete base[k]
  const r = spawnSync(shell, [path.join(SCRIPTS_DIR, d.script), ...d.args], {
    encoding: 'utf8',
    timeout: 20_000,
    env: {
      ...base, PATH: `${bin}:${process.env.PATH}`, TMPDIR: work, HOME: home,
      AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AID_AUTH: BEARER_S, AIMAESTRO_SUDO_TOKEN: SUDO_S,
      AIMAESTRO_SESSION: '', ...d.env,
    },
    input: '',
  })
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

describe('migrated CLIs keep credentials and bodies off curl argv (TRDD-ZD9R8LEF increment 2)', () => {
  it('(s) the 7 sudo CLIs: bearer and sudo token are in the curl config, in neither argv', () => {
    for (const shell of SHELLS) {
      for (const d of SUDO_DRIVERS) {
        const label = `${shell} ${d.script}`
        const r = runScript(shell, d)
        expect(r.status, `${label}: ${r.stderr}`).toBe(0)
        // The migrated call was reached (the fake curl ran) — otherwise the absences below are vacuous.
        expect(exists('argv.txt'), label).toBe(true)
        const argv = rd('argv.txt')
        expect(argv, label).not.toContain(BEARER_S)
        expect(argv, label).not.toContain(SUDO_S)
        expect(argv, label).not.toContain('--sudo')
        expect(rd('config.txt'), label).toContain(`header = "Authorization: Bearer ${BEARER_S}"`)
        expect(rd('config.txt'), label).toContain(`header = "X-Sudo-Token: ${SUDO_S}"`)
      }
    }
  })

  it('(s2) static: every sudo CLI passes --sudo on exactly the calls that used to carry sudo_args', () => {
    for (const n of ['continuity', 'governance', 'groups', 'panel', 'session', 'trdd']) {
      const calls = nonComment(path.join(SCRIPTS_DIR, `aimaestro-${n}.sh`)).filter(l => /\b_aim_curl\b/.test(l))
      expect(calls.length, n).toBeGreaterThanOrEqual(2)
      for (const l of calls) expect(l, n).toMatch(/_aim_curl --sudo /)
    }
    // hook: only _post (POST) carried sudo_args; the two GET calls never did.
    const hook = nonComment(path.join(SCRIPTS_DIR, 'aimaestro-hook.sh')).filter(l => /\b_aim_curl\b/.test(l))
    expect(hook).toHaveLength(3)
    expect(hook.filter(l => /_aim_curl --sudo /.test(l))).toHaveLength(1)
    expect(hook.filter(l => /_aim_curl --sudo /.test(l))[0]).toMatch(/-X POST/)
  })

  it('(t) request bodies (governance password, group name, hook message) reach curl on stdin, never argv', () => {
    for (const shell of SHELLS) {
      for (const d of SUDO_DRIVERS.filter(x => x.body !== undefined)) {
        const label = `${shell} ${d.script}`
        const r = runScript(shell, d)
        expect(r.status, `${label}: ${r.stderr}`).toBe(0)
        expect(exists('argv.txt'), label).toBe(true)
        expect(rd('argv.txt'), label).not.toContain(BODY_S)
        expect(rd('argv.txt'), label).toContain('--data-binary')
        expect(JSON.parse(rd('stdin.txt')), label).toEqual(d.body)
      }
    }
  })

  it('(u) no migrated script still builds or splats an auth/sudo array', () => {
    for (const n of MIGRATED) {
      const lines = nonComment(path.join(SCRIPTS_DIR, n))
      expect(lines.filter(l => AUTH_SPLAT.test(l)), n).toEqual([])
      expect(lines.filter(l => /\bget_auth_args\b/.test(l)), n).toEqual([])
    }
  })

  it('(u2) positive control — the splat matcher sees the pre-change shapes and ignores comments', () => {
    const pre = [
      'resp="$(curl -s "${auth_args[@]+"${auth_args[@]}"}" "${base}/api/agents")"',
      '    curl -s -X POST "${sudo_args[@]+"${sudo_args[@]}"}" "${base}${path}"',
      'curl -s ${_KANBAN_AUTH[@]+"${_KANBAN_AUTH[@]}"} "$API/api/x"',
    ]
    expect(pre.filter(l => AUTH_SPLAT.test(l))).toHaveLength(3)
    expect(['# curl "${auth_args[@]}"'].filter(l => !/^\s*#/.test(l) && AUTH_SPLAT.test(l))).toEqual([])
  })
})
// TRDD-ZD9R8LEF box 10 — aimaestro-governance.sh builds its password-bearing JSON with the password on jq's
// STDIN (`jq -Rsc`), never `--arg`, so it is not on jq's argv (world-readable via ps). A recording jq on PATH
// logs every jq argv and then execs the real jq; a fake curl keeps the body it was sent, per call.
// invalidate-password refuses to run without a TTY, so it is driven through a python pty (macOS `script` needs a tty stdin).
describe('aimaestro-governance.sh keeps the governance password off jq argv (TRDD-ZD9R8LEF box 10)', () => {
  // A quote, a backslash, a space and a trailing newline: every byte must survive and none may reach jq's argv.
  const GOV_PW = 'PW"zd9r8lef\\gov x\n'
  const GOV_PW_PTY = 'PW"zd9r8lef\\gov x' // `read -rs` cannot carry a trailing newline, so the pty cases omit it
  const REAL_JQ = spawnSync('bash', ['-c', 'command -v jq'], { encoding: 'utf8' }).stdout.trim()
  const HAS_PY = spawnSync('python3', ['-c', 'print(1)'], { encoding: 'utf8' }).status === 0 // pty tests need python3; skipped where absent
  const GOV_SCRIPT = path.join(REPO, 'scripts', 'aimaestro-governance.sh')
  let gwork: string
  let gbin: string

  beforeAll(() => {
    gwork = mkdtempSync(path.join(tmpdir(), 'zd9-gov-'))
    gbin = path.join(gwork, 'bin')
    spawnSync('mkdir', ['-p', gbin])
    writeFileSync(path.join(gbin, 'jq'), `#!/bin/bash
{ printf '%s\\0' "$@"; printf 'END\\n'; } >> "${gwork}/jq-argv.txt"
exec "${REAL_JQ}" "$@"
`)
    writeFileSync(path.join(gbin, 'curl'), `#!/bin/bash
n=$(( $(cat "${gwork}/cnt" 2>/dev/null || echo 0) + 1 ))
echo "$n" > "${gwork}/cnt"
printf '%s\\n' "$@" > "${gwork}/argv.$n"
prev=""
for a in "$@"; do
  if [ "$prev" = "-K" ]; then cat "$a" > /dev/null; fi
  prev="$a"
done
cat > "${gwork}/stdin.$n"
if [ -n "\${FAKE_NOCODE:-}" ]; then printf '{}\\n200'; else printf '{"codeRequired":true}\\n200'; fi
`)
    chmodSync(path.join(gbin, 'jq'), 0o755)
    chmodSync(path.join(gbin, 'curl'), 0o755)
    writeFileSync(path.join(gbin, 'pty.py'), `import os, pty, sys, select, time
script, pw, code = sys.argv[1], sys.argv[2], sys.argv[3]
pid, fd = pty.fork()
if pid == 0:
    os.execvp('bash', ['bash', script, 'invalidate-password'])
buf = b''
sent = 0
deadline = time.time() + 20
while time.time() < deadline:
    r, _, _ = select.select([fd], [], [], 0.2)
    if r:
        try:
            d = os.read(fd, 4096)
        except OSError:
            break
        if not d:
            break
        buf += d
    if sent == 0 and b'Governance password: ' in buf:
        time.sleep(0.2); os.write(fd, (pw + '\\n').encode()); sent = 1
    if sent == 1 and b'Code: ' in buf:
        time.sleep(0.2); os.write(fd, (code + '\\n').encode()); sent = 2
_, st = os.waitpid(pid, 0)
sys.stdout.buffer.write(buf)
sys.exit(os.waitstatus_to_exitcode(st))
`)
  })
  afterAll(() => { rmSync(gwork, { recursive: true, force: true }) })

  function govRun(args: string[], input = '', viaPty = false, env: Record<string, string> = {}) {
    for (const f of readdirSync(gwork)) if (f !== 'bin') rmSync(path.join(gwork, f), { recursive: true, force: true })
    const home = mkdtempSync(path.join(gwork, 'home-'))
    const base: NodeJS.ProcessEnv = { ...process.env }
    for (const k of ['AIMAESTRO_SESSION_FILE', 'FAKE_CURL_RC', 'FAKE_CURL_OUT', 'AID_AUTH']) delete base[k]
    // Under the pty driver `input` is `<password>\n<code>\n`, typed at the two prompts.
    const [ptyPw, ptyCode] = input.split('\n')
    const cmd = viaPty ? 'python3' : 'bash'
    const argv = viaPty ? ['-I', path.join(gbin, 'pty.py'), GOV_SCRIPT, ptyPw, ptyCode] : [GOV_SCRIPT, ...args]
    const r = spawnSync(cmd, argv, {
      encoding: 'utf8',
      timeout: 30_000,
      input,
      env: { ...base, PATH: `${gbin}:${process.env.PATH}`, TMPDIR: gwork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AIMAESTRO_SESSION: '', ...env },
    })
    const jqArgv = existsSync(path.join(gwork, 'jq-argv.txt')) ? readFileSync(path.join(gwork, 'jq-argv.txt'), 'utf8') : ''
    const bodies: string[] = []
    for (let n = 1; existsSync(path.join(gwork, `stdin.${n}`)); n++) bodies.push(readFileSync(path.join(gwork, `stdin.${n}`), 'utf8'))
    return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, jqArgv, bodies }
  }

  // Non-vacuity: the recording jq really ran (the program text is in its argv) before the password's absence means anything.
  const ran = (jqArgv: string) => expect(jqArgv.length).toBeGreaterThan(0)

  it('(gov-approve) approve: password absent from jq argv, body identical to the --arg form', () => {
    const r = govRun(['approve', 'REQ1', '--password', GOV_PW, '--approver', 'A1'])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ password: GOV_PW, approverAgentId: 'A1' })])
  })

  it('(gov-reject) reject: password absent from jq argv, body identical to the --arg form', () => {
    const r = govRun(['reject', 'REQ1', '--password', GOV_PW, '--rejector', 'R1', '--reason', 'no thanks'])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ password: GOV_PW, rejectorAgentId: 'R1', reason: 'no thanks' })])
  })

  it('(gov-request) request: password absent from jq argv, body identical to the --arg form', () => {
    const r = govRun(['request', '--type', 'add-member', '--target-host', 'H1', '--role', 'member', '--agent', 'AG1', '--password', GOV_PW, '--requested-by', 'RB1'])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ type: 'add-member', targetHostId: 'H1', requestedByRole: 'member', payload: { agentId: 'AG1' }, password: GOV_PW, requestedBy: 'RB1' })])
  })
  it.skipIf(!HAS_PY)('(gov-inv1) invalidate-password step 1: password absent from jq argv, body {password}', () => {
    // Step 1 alone: the server asks for no code, so the script stops before step 2 (the two steps share one run otherwise).
    const r = govRun(['invalidate-password'], `${GOV_PW_PTY}\n4242\n`, true, { FAKE_NOCODE: '1' })
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies[0]).toBe(JSON.stringify({ password: GOV_PW_PTY }))
  })

  it.skipIf(!HAS_PY)('(gov-inv2) invalidate-password step 2: password absent from jq argv, body {password, code}', () => {
    const r = govRun(['invalidate-password'], `${GOV_PW_PTY}\n4242\n`, true)
    ran(r.jqArgv)
    // Only the step-2 jq call (the one that takes --arg c): step 1 shares this run and is pinned by (gov-inv1).
    const step2 = r.jqArgv.split('END\n').filter(c => c.includes('code:$c'))
    expect(step2, r.out).toHaveLength(1)
    expect(step2[0]).not.toContain('zd9r8lef')
    expect(r.bodies, r.out).toHaveLength(2)
    expect(r.bodies[1]).toBe(JSON.stringify({ password: GOV_PW_PTY, code: '4242' }))
  })

  // Empty password (agent path: AID_AUTH set, no --password): printf '' | jq -Rsc yields "" so `$p != ""` is false and
  // there is NO password key, byte-identical to the old `--arg p ""` output. One case per converted subcommand.
  // These pin byte-identity of the body on the agent path (empty password -> no password key), not the argv change: they pass on the old --arg code too. Keep them: they guard jq's empty-input behaviour.
  const EMPTY_CASES: Array<[string, string[], unknown]> = [
    ['approve', ['approve', 'REQ1', '--approver', 'A1'], { approverAgentId: 'A1' }],
    ['reject', ['reject', 'REQ1', '--rejector', 'R1', '--reason', 'nope'], { rejectorAgentId: 'R1', reason: 'nope' }],
    ['request', ['request', '--type', 'add-member', '--target-host', 'H1', '--role', 'member', '--agent', 'AG1', '--requested-by', 'RB1'],
      { type: 'add-member', targetHostId: 'H1', requestedByRole: 'member', payload: { agentId: 'AG1' }, requestedBy: 'RB1' }],
  ]
  for (const [name, args, expected] of EMPTY_CASES) {
    it(`(gov-empty-${name}) ${name} with no password but AID_AUTH set: no password key, body identical to the old form`, () => {
      for (const f of readdirSync(gwork)) if (f !== 'bin') rmSync(path.join(gwork, f), { recursive: true, force: true })
      const home = mkdtempSync(path.join(gwork, 'home-'))
      const r = spawnSync('bash', [GOV_SCRIPT, ...args], {
        encoding: 'utf8', timeout: 30_000, input: '',
        env: { ...process.env, PATH: `${gbin}:${process.env.PATH}`, TMPDIR: gwork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AID_AUTH: 'tok', AIMAESTRO_SESSION: '' },
      })
      expect(r.status, r.stderr).toBe(0)
      expect(readFileSync(path.join(gwork, 'stdin.1'), 'utf8')).toBe(JSON.stringify(expected))
    })
  }
})

describe('aimaestro-teams.sh keeps the governance password off jq argv (TRDD-ZD9R8LEF)', () => {
  // Every site takes the password from its own `--password` argv flag (no prompt), so a trailing newline survives.
  // A quote, a backslash, a space and a trailing newline: every byte must survive and none may reach jq's argv.
  const TPW = 'PW"zd9r8lef\\teams x\n'
  const REAL_JQ = spawnSync('bash', ['-c', 'command -v jq'], { encoding: 'utf8' }).stdout.trim()
  let twork: string
  let tbin: string

  beforeAll(() => {
    twork = mkdtempSync(path.join(tmpdir(), 'zd9-teams-'))
    tbin = path.join(twork, 'bin')
    spawnSync('mkdir', ['-p', tbin])
    writeFileSync(path.join(tbin, 'jq'), `#!/bin/bash
{ printf '%s\\0' "$@"; printf 'END\\n'; } >> "${twork}/jq-argv.txt"
exec "${REAL_JQ}" "$@"
`)
    writeFileSync(path.join(tbin, 'curl'), `#!/bin/bash
n=$(( $(cat "${twork}/cnt" 2>/dev/null || echo 0) + 1 ))
echo "$n" > "${twork}/cnt"
prev=""
for a in "$@"; do
  if [ "$prev" = "-K" ]; then cat "$a" > /dev/null; fi
  prev="$a"
done
cat > "${twork}/stdin.$n"
printf '{"codeRequired":true}\\n200'
`)
    chmodSync(path.join(tbin, 'jq'), 0o755)
    chmodSync(path.join(tbin, 'curl'), 0o755)
  })
  afterAll(() => { rmSync(twork, { recursive: true, force: true }) })

  function tRun(args: string[]) {
    for (const f of readdirSync(twork)) if (f !== 'bin') rmSync(path.join(twork, f), { recursive: true, force: true })
    const home = mkdtempSync(path.join(twork, 'home-'))
    const base: NodeJS.ProcessEnv = { ...process.env }
    for (const k of ['AIMAESTRO_SESSION_FILE', 'FAKE_CURL_RC', 'FAKE_CURL_OUT', 'AIMAESTRO_SUDO_TOKEN']) delete base[k]
    // AID_AUTH set: maestro_sudo_ensure returns at once, so no TTY prompt is needed.
    const r = spawnSync('bash', [TEAMS, ...args], {
      encoding: 'utf8', timeout: 30_000, input: '',
      env: { ...base, PATH: `${tbin}:${process.env.PATH}`, TMPDIR: twork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AIMAESTRO_SESSION: '', AID_AUTH: 'tok' },
    })
    const jqArgv = existsSync(path.join(twork, 'jq-argv.txt')) ? readFileSync(path.join(twork, 'jq-argv.txt'), 'utf8') : ''
    const bodies: string[] = []
    for (let n = 1; existsSync(path.join(twork, `stdin.${n}`)); n++) bodies.push(readFileSync(path.join(twork, `stdin.${n}`), 'utf8'))
    return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, jqArgv, bodies }
  }

  // Non-vacuity: the recording jq really ran (the program text is in its argv) before the password's absence means anything.
  const ran = (jqArgv: string) => expect(jqArgv.length).toBeGreaterThan(0)

  it('(teams-create) create: password absent from jq argv, body identical to the --arg form', () => {
    const r = tRun(['create', '--name', 'T1', '--description', 'D', '--agents', 'a1,a2', '--type', 'closed', '--cos', 'C1', '--password', TPW, '--gh-owner', 'O', '--gh-repo', 'R', '--gh-number', '7'])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ name: 'T1', description: 'D', agentIds: ['a1', 'a2'], type: 'closed', chiefOfStaffId: 'C1', governancePassword: TPW, githubProject: { owner: 'O', number: 7, repo: 'R' } })])
  })

  it('(teams-delete) delete: password absent from jq argv, body identical to the --arg form', () => {
    const r = tRun(['delete', 'TEAM1', '--password', TPW, '--delete-agents'])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ password: TPW, deleteAgents: true })])
  })

  // add-agent and remove-agent share _edit_membership; the GET of the team is body 0, the PUT is the last.
  it('(teams-add-agent) add-agent: password absent from jq argv, PUT body identical to the --arg form', () => {
    const r = tRun(['add-agent', 'TEAM1', 'AG1', '--password', TPW])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies.at(-1)).toBe(JSON.stringify({ agentIds: ['AG1'], governancePassword: TPW }))
  })

  it('(teams-remove-agent) remove-agent: password absent from jq argv, PUT body identical to the --arg form', () => {
    const r = tRun(['remove-agent', 'TEAM1', 'AG1', '--password', TPW])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies.at(-1)).toBe(JSON.stringify({ agentIds: [], governancePassword: TPW }))
  })

  it('(teams-reassign-cos) reassign-cos: password absent from jq argv, body identical to the --arg form', () => {
    const r = tRun(['reassign-cos', 'TEAM1', 'AG1', '--password', TPW])
    expect(r.status, r.out).toBe(0)
    ran(r.jqArgv)
    expect(r.jqArgv).not.toContain('zd9r8lef')
    expect(r.bodies).toEqual([JSON.stringify({ agentId: 'AG1', password: TPW })])
  })

  // Empty password (agent path): `printf '' | jq -Rsc` binds "" so there is NO password key, byte-identical to the old
  // `--arg p ""` output. These pass on the old --arg code too; they guard jq's empty-input behaviour. reassign-cos
  // has no jq password site on this path (it takes the no-password branch), so it is not listed.
  const T_EMPTY_CASES: Array<[string, string[], unknown]> = [
    ['create', ['create', '--name', 'T1'], { name: 'T1' }],
    ['delete', ['delete', 'TEAM1'], {}],
    ['add-agent', ['add-agent', 'TEAM1', 'AG1'], { agentIds: ['AG1'] }],
    ['remove-agent', ['remove-agent', 'TEAM1', 'AG1'], { agentIds: [] }],
  ]
  for (const [name, args, expected] of T_EMPTY_CASES) {
    it(`(teams-empty-${name}) ${name} with no password: no password key, body identical to the old form`, () => {
      const r = tRun(args)
      expect(r.status, r.out).toBe(0)
      expect(r.bodies.at(-1)).toBe(JSON.stringify(expected))
    })
  }
})

// TRDD-ZD9R8LEF increment 3 — `aimaestro-agent.sh probe` attached the one-shot sudo token as `-H` on curl's argv.
// Its own fake curl: unlike the shared one it keeps EVERY call (probe makes four, observed 2026-10-17: resolve_agent's
// two calls, /api/sessions then /api/agents?q=agt; then the /api/hosts/identity call; then the /api/agents/a1/probe call)
// and the contents of EVERY -K config (regular file or /dev/fd pipe) per call, and honours `-o FILE`.
describe('aimaestro-agent.sh probe keeps the sudo token off curl argv (TRDD-ZD9R8LEF increment 3)', () => {
  const PROBE_SUDO = 'SUDO"zd9r8lef\\probe'
  const PROBE_SUDO_ESCAPED = 'SUDO\\"zd9r8lef\\\\probe'
  let pwork: string
  let pbin: string

  beforeAll(() => {
    pwork = mkdtempSync(path.join(tmpdir(), 'zd9-probe-'))
    pbin = path.join(pwork, 'bin')
    spawnSync('mkdir', ['-p', pbin])
    const fake = path.join(pbin, 'curl')
    writeFileSync(fake, `#!/bin/bash
out="${pwork}/calls"
mkdir -p "$out"
n=$(( $(ls "$out" | wc -l) / 2 ))
printf '%s\\n' "$@" > "$out/$n.argv"
: > "$out/$n.cfg"
prev=""
ofile=""
for a in "$@"; do
  if [ "$prev" = "-K" ]; then cat "$a" >> "$out/$n.cfg"; fi
  if [ "$prev" = "-o" ]; then ofile="$a"; fi
  prev="$a"
done
if [ -n "$ofile" ]; then
  printf '%s' '{"agents":[{"id":"a1","name":"agt","alias":"agt"}]}' > "$ofile"
  printf '200'
else
  printf '{"status":"ok"}'
fi
exit 0
`)
    chmodSync(fake, 0o755)
  })
  afterAll(() => { rmSync(pwork, { recursive: true, force: true }) })

  function runProbe(shell: string, env: Record<string, string>) {
    rmSync(path.join(pwork, 'calls'), { recursive: true, force: true })
    const home = mkdtempSync(path.join(pwork, 'home-'))
    const base: NodeJS.ProcessEnv = { ...process.env }
    for (const k of ['AID_AUTH', 'AIMAESTRO_SESSION', 'AIMAESTRO_SESSION_FILE', 'AIMAESTRO_SUDO_TOKEN']) delete base[k]
    const r = spawnSync(shell, [path.join(SCRIPTS_DIR, 'aimaestro-agent.sh'), 'probe', 'agt'], {
      encoding: 'utf8',
      timeout: 20_000,
      env: { ...base, PATH: `${pbin}:${process.env.PATH}`, TMPDIR: pwork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', ...env },
      input: '',
    })
    const dir = path.join(pwork, 'calls')
    const names = existsSync(dir) ? readdirSync(dir) : []
    const calls = names.filter(n => n.endsWith('.argv')).sort().map(n => ({
      argv: readFileSync(path.join(dir, n), 'utf8'),
      cfg: readFileSync(path.join(dir, n.replace(/\.argv$/, '.cfg')), 'utf8'),
    }))
    return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', calls }
  }
  const probeCall = (calls: { argv: string; cfg: string }[]) => calls.find(c => c.argv.includes('/api/agents/a1/probe'))

  it('(y) human and agent: sudo token absent from every argv, present in the probe call config (escaped)', () => {
    for (const shell of SHELLS) {
      for (const agent of [false, true]) {
        const label = `${shell} ${agent ? 'agent' : 'human'}`
        const r = runProbe(shell, { AIMAESTRO_SUDO_TOKEN: PROBE_SUDO, ...(agent ? { AID_AUTH: BEARER_S } : {}) })
        expect(r.status, `${label}: ${r.stderr}`).toBe(0)
        // Positive control: the probe call itself was reached, so the absences below are not vacuous.
        const pc = probeCall(r.calls)
        expect(pc, label).toBeDefined()
        expect(r.calls.length, label).toBeGreaterThanOrEqual(2)
        for (const c of r.calls) {
          expect(c.argv, label).not.toContain('zd9r8lef')
          expect(c.argv, label).not.toContain('X-Sudo-Token')
        }
        expect(pc!.cfg, label).toContain(`header = "X-Sudo-Token: ${PROBE_SUDO_ESCAPED}"`)
      }
    }
  })

  it('(y2) no sudo token: curl still runs and no X-Sudo-Token appears in any argv or config', () => {
    for (const shell of SHELLS) {
      // Human + no token is refused by the sudo gate; the agent path (AID_AUTH) passes through untouched.
      const r = runProbe(shell, { AID_AUTH: BEARER_S })
      expect(r.status, `${shell}: ${r.stderr}`).toBe(0)
      expect(probeCall(r.calls), shell).toBeDefined()
      for (const c of r.calls) {
        expect(c.argv, shell).not.toContain('X-Sudo-Token')
        expect(c.cfg, shell).not.toContain('X-Sudo-Token')
      }
    }
  })

  it('(z) LF in the sudo token: probe aborts with the specific message and never calls /probe', () => {
    for (const shell of SHELLS) {
      const r = runProbe(shell, { AIMAESTRO_SUDO_TOKEN: 'sud\nheader = "X-Evil: 1"' })
      expect(r.status, shell).not.toBe(0)
      expect(r.stderr, shell).toContain('AIMAESTRO_SUDO_TOKEN contains a newline; refusing to build a curl config')
      expect(r.calls.some(c => c.argv.includes('/probe')), shell).toBe(false)
    }
  })

  it('(z2) CR-only sudo token: same refusal, /probe never called', () => {
    for (const shell of SHELLS) {
      const r = runProbe(shell, { AIMAESTRO_SUDO_TOKEN: 'sud\rX' })
      expect(r.status, shell).not.toBe(0)
      expect(r.stderr, shell).toContain('AIMAESTRO_SUDO_TOKEN contains a newline; refusing to build a curl config')
      expect(r.calls.some(c => c.argv.includes('/probe')), shell).toBe(false)
    }
  })

  it('(z3) fail-closed: a renderer that comes out empty is refused and /probe is never called', () => {
    // Drives probe through a wrapper that sources the CLI then redefines the renderer as a no-op.
    for (const shell of SHELLS) {
      rmSync(path.join(pwork, 'calls'), { recursive: true, force: true })
      const home = mkdtempSync(path.join(pwork, 'home-'))
      const base: NodeJS.ProcessEnv = { ...process.env }
      for (const k of ['AID_AUTH', 'AIMAESTRO_SESSION', 'AIMAESTRO_SESSION_FILE']) delete base[k]
      const r = spawnSync(shell, ['-c', `source "${path.join(SCRIPTS_DIR, 'agent-helper.sh')}" >/dev/null 2>&1
source "${path.join(SCRIPTS_DIR, 'agent-commands.sh')}" >/dev/null 2>&1
_curl_cfg_lines() { :; }
cmd_probe agt; echo "rc=$?"`], {
        encoding: 'utf8',
        timeout: 20_000,
        env: { ...base, PATH: `${pbin}:${process.env.PATH}`, TMPDIR: pwork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AIMAESTRO_SUDO_TOKEN: PROBE_SUDO },
        input: '',
      })
      expect(r.stdout ?? '', shell).toMatch(/rc=[1-9]/)
      expect(r.stderr ?? '', shell).toContain('could not build the curl sudo config')
      const dir = path.join(pwork, 'calls')
      const argvs = existsSync(dir) ? readdirSync(dir).filter(n => n.endsWith('.argv')).map(n => readFileSync(path.join(dir, n), 'utf8')) : []
      expect(argvs.some(a => a.includes('/probe')), shell).toBe(false)
    }
  })

  it('(z4) fail-closed: a missing renderer is refused with the specific message and /probe is never called', () => {
    // Same wrapper as (z3) but the renderer is UNDEFINED, so the `declare -F _curl_cfg_lines` guard is what must refuse.
    for (const shell of SHELLS) {
      rmSync(path.join(pwork, 'calls'), { recursive: true, force: true })
      const home = mkdtempSync(path.join(pwork, 'home-'))
      const base: NodeJS.ProcessEnv = { ...process.env }
      for (const k of ['AID_AUTH', 'AIMAESTRO_SESSION', 'AIMAESTRO_SESSION_FILE']) delete base[k]
      const r = spawnSync(shell, ['-c', `source "${path.join(SCRIPTS_DIR, 'agent-helper.sh')}" >/dev/null 2>&1
source "${path.join(SCRIPTS_DIR, 'agent-commands.sh')}" >/dev/null 2>&1
unset -f _curl_cfg_lines
cmd_probe agt; echo "rc=$?"`], {
        encoding: 'utf8',
        timeout: 20_000,
        env: { ...base, PATH: `${pbin}:${process.env.PATH}`, TMPDIR: pwork, HOME: home, AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AIMAESTRO_SUDO_TOKEN: PROBE_SUDO },
        input: '',
      })
      expect(r.stdout ?? '', shell).toMatch(/rc=[1-9]/)
      expect(r.stderr ?? '', shell).toContain('_curl_cfg_lines missing')
      const dir = path.join(pwork, 'calls')
      const argvs = existsSync(dir) ? readdirSync(dir).filter(n => n.endsWith('.argv')).map(n => readFileSync(path.join(dir, n), 'utf8')) : []
      expect(argvs.some(a => a.includes('/probe')), shell).toBe(false)
    }
  })
})
describe('secrets stay off curl argv (TRDD-X5MVYUTO F2)', () => {
  it('aimaestro-teams.sh _api: bearer, sudo token and body password are not in argv', () => {
    const r = run(
      `source "${TEAMS}" >/dev/null 2>&1 || true
       _api POST /api/teams '{"name":"t","governancePassword":"${PASSWORD}"}' >/dev/null`,
      { AIMAESTRO_SUDO_TOKEN: SUDO },
    )
    expect(r.status).toBe(0)
    const argv = rd('argv.txt')
    for (const s of [TOKEN, SUDO, PASSWORD]) expect(argv).not.toContain(s)
    expect(rd('config.txt')).toContain(`Authorization: Bearer ${TOKEN}`)
    expect(rd('config.txt')).toContain(`X-Sudo-Token: ${SUDO}`)
    expect(rd('stdin.txt')).toContain(PASSWORD)
  })

  // TRDD-ZD9R8LEF increment 4A (aa, ab, ac): aimaestro-teams.sh _api goes through _aim_curl, so a failing config renderer
  // or a CR/LF credential is refused BEFORE curl runs. `_api` is called directly (not a verb) so no earlier common.sh call
  // can refuse first and make the zero-calls assertions pass vacuously. Its own counting curl logs one line per call.
  const teamsTree = (renderer: string) => {
    const tree = mkdtempSync(path.join(work, 'teams-tree-'))
    spawnSync('cp', ['-R', path.join(REPO, 'scripts', 'shell-helpers'), path.join(tree, 'shell-helpers')])
    spawnSync('cp', [TEAMS, path.join(tree, 'aimaestro-teams.sh')])
    if (renderer) writeFileSync(path.join(tree, 'shell-helpers', 'common.sh'), `\n${renderer}\n`, { flag: 'a' })
    return path.join(tree, 'aimaestro-teams.sh')
  }

  const teamsApi = (teams: string, shell: string, env: Record<string, string>, exec?: string[]) => {
    const cbin = mkdtempSync(path.join(work, 'cbin-'))
    const calls = path.join(cbin, 'calls.txt')
    // 'CALL ' prefix: $* holds the embedded newline of -w, which would otherwise split one call into two lines.
    writeFileSync(path.join(cbin, 'curl'), `#!/bin/bash\nargs="$*"\nprintf 'CALL %s\\n' "\${args//$'\\n'/ }" >> "${calls}"\nprintf '{}\\n200'\n`)
    chmodSync(path.join(cbin, 'curl'), 0o755)
    const base: NodeJS.ProcessEnv = { ...process.env }
    delete base.AIMAESTRO_SESSION_FILE
    // exec: run the copied script as a process with these argv (the real CLI dispatch); otherwise source it and call _api by hand.
    const argv = exec ? [teams, ...exec] : ['-c', `source "${teams}" >/dev/null\n_api GET /api/teams >/dev/null || echo "rc=$?"`]
    const r = spawnSync(shell, argv, {
      encoding: 'utf8',
      timeout: 20_000,
      env: { ...base, PATH: `${cbin}:${process.env.PATH}`, TMPDIR: work, HOME: mkdtempSync(path.join(work, 'home-')),
        AIMAESTRO_API_BASE: 'http://127.0.0.1:1', AIMAESTRO_SESSION: '', ...env },
    })
    const recorded = existsSync(calls) ? readFileSync(calls, 'utf8').split('\n').filter(l => l.startsWith('CALL ')) : []
    return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', calls: recorded }
  }

  // TRDD-ZD9R8LEF box 8: the static (k) only proves the guard line exists. The sourced run proves the guard fires before
  // _api is reached when the script is sourced; the executed run (the copied script as a process, verb 'list') proves the
  // CLI exits 2 with the reinstall message before its dispatch reaches _api. The (ac) control and the clean executed run use the same harnesses unmodified and
  // record one call, so an exit of 2 here cannot be an earlier failure.
  it('(k2) a common.sh without _aim_curl makes aimaestro-teams.sh exit 2 before any curl call', () => {
    for (const shell of SHELLS) {
      const r = teamsApi(teamsTree('unset -f _aim_curl'), shell, { AID_AUTH: TOKEN })
      expect(r.status, shell).toBe(2)
      expect(r.stderr, shell).toContain('older than aimaestro-teams.sh — reinstall the scripts')
      expect(r.calls, shell).toEqual([])
      const ok = teamsApi(teamsTree(''), shell, { AID_AUTH: TOKEN })
      expect(ok.status, shell).toBe(0)
      expect(ok.calls, shell).toHaveLength(1)
      expect(ok.calls[0], shell).toContain('/api/teams')
      const ex = teamsApi(teamsTree('unset -f _aim_curl'), shell, { AID_AUTH: TOKEN }, ['list'])
      expect(ex.status, shell).toBe(2)
      expect(ex.stderr, shell).toContain('older than aimaestro-teams.sh — reinstall the scripts')
      expect(ex.calls, shell).toEqual([])
      expect(ex.stderr, shell).not.toContain('command not found')
      expect(ex.stderr, shell).not.toContain('auth-config refusal')
      const exOk = teamsApi(teamsTree(''), shell, { AID_AUTH: TOKEN }, ['list'])
      expect(exOk.status, shell).toBe(0)
      expect(exOk.calls, shell).toHaveLength(1)
      expect(exOk.calls[0], shell).toContain('/api/teams')
    }
  })

  it('(ac) positive control: a clean credential makes exactly one curl call, to /api/teams', () => {
    for (const shell of SHELLS) {
      const r = teamsApi(teamsTree(''), shell, { AID_AUTH: TOKEN })
      expect(r.stderr, shell).toBe('')
      expect(r.calls, shell).toHaveLength(1)
      expect(r.calls[0], shell).toContain('/api/teams')
    }
  })
  it('(aa) aimaestro-teams.sh _api: a failing config renderer is refused before curl runs', () => {
    for (const shell of SHELLS) {
      const r = teamsApi(teamsTree('_curl_cfg_lines() { return 1; }'), shell, { AID_AUTH: TOKEN })
      // Calls first: under a neuter a recorded call must show up as the /api/teams request, not just a nonzero count.
      expect(r.calls, shell).toEqual([])
      expect(r.stdout, shell).toMatch(/rc=[1-9]/)
      expect(r.stderr, shell).toContain('could not build the curl auth config')
    }
  })
  it('(ab) aimaestro-teams.sh _api: LF or bare CR in the bearer is refused before curl runs', () => {
    for (const shell of SHELLS) {
      for (const bad of ['tok\nurl = "http://evil.example/"', 'tok\rurl = "http://evil.example/"']) {
        const r = teamsApi(teamsTree(''), shell, { AID_AUTH: bad })
        expect(r.calls, `${shell} ${JSON.stringify(bad)}`).toEqual([])
        expect(r.stdout, shell).toMatch(/rc=[1-9]/)
        expect(r.stderr, shell).toContain('auth credential contains a newline')
      }
    }
  })
  it('agent-helper.sh _build_auth_args: bearer is in a config file, not argv, and the file is gone after exit', () => {
    const r = run(
      `source "${HELPER}" >/dev/null 2>&1 || true
       declare -a a=(); _build_auth_args a
       curl -s --max-time 5 "\${a[@]}" http://127.0.0.1:1/x >/dev/null`,
    )
    expect(r.status).toBe(0)
    expect(rd('argv.txt')).not.toContain(TOKEN)
    expect(rd('config.txt')).toContain(`Authorization: Bearer ${TOKEN}`)
    // EXIT trap removed the private dir (TMPDIR is `work`).
    expect(readdirSync(work).filter(n => n.startsWith('aim-auth.'))).toEqual([])
  })

  // Harness: build the auth args, then call curl ONLY when the build succeeded (as a careful caller would).
  const AUTH_HARNESS = `source "${HELPER}" >/dev/null 2>&1 || true
       declare -a a=(); _build_auth_args a; rc=$?; echo rc=$rc
       if [ $rc -eq 0 ]; then curl -s --max-time 5 "\${a[@]+"\${a[@]}"}" http://127.0.0.1:1/x >/dev/null; fi`

  // Fresh TMPDIR per case, plus a case-private counting curl in front of the shared fake: the shared fake
  // OVERWRITES argv.txt on every call, so only a per-call line in calls.txt can count calls.
  const authRun = (aid: string, shell: string) => {
    for (const f of ['argv.txt', 'config.txt']) rmSync(path.join(work, f), { force: true })
    const tmp = mkdtempSync(path.join(work, 'auth-tmp-'))
    const cbin = mkdtempSync(path.join(work, 'auth-bin-'))
    const calls = path.join(cbin, 'calls.txt')
    writeFileSync(path.join(cbin, 'curl'), `#!/bin/bash\necho call >> "${calls}"\nexec "${bin}/curl" "$@"\n`)
    chmodSync(path.join(cbin, 'curl'), 0o755)
    const r = run(AUTH_HARNESS, { AID_AUTH: aid, TMPDIR: tmp, PATH: `${cbin}:${bin}:${process.env.PATH}` }, shell)
    const callCount = existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n').length : 0
    return { tmp, callCount, ...r }
  }
  // Pinned here: the refusal message and rc=1. "No curl call" and "no aim-auth.* dir" are guaranteed by the
  // harness itself (curl runs only on rc 0; the EXIT trap removes the dir), so they are not asserted.
  it('(ad) agent-helper.sh _build_auth_args: LF in AID_AUTH is refused with the message and rc 1', () => {
    for (const shell of SHELLS) {
      const r = authRun('tok\nurl = "http://evil.example/"', shell)
      expect(r.out, shell).toContain('Error: AID_AUTH contains a newline; refusing to build a curl config')
      expect(r.out, shell).toContain('rc=1')
    }
  })

  it('(ae) agent-helper.sh _build_auth_args: bare CR in AID_AUTH is refused with the message and rc 1', () => {
    for (const shell of SHELLS) {
      const r = authRun('tok\rurl = "http://evil.example/"', shell)
      expect(r.out, shell).toContain('Error: AID_AUTH contains a newline; refusing to build a curl config')
      expect(r.out, shell).toContain('rc=1')
    }
  })

  it('(af) positive control: a clean AID_AUTH still writes the config and makes exactly one curl call', () => {
    for (const shell of SHELLS) {
      const r = authRun(TOKEN, shell)
      expect(r.out, shell).toContain('rc=0')
      expect(readdirSync(r.tmp), `${shell}: no aim-auth.* dir left in the case-private TMPDIR`).toEqual([])
      expect(r.out, shell).not.toContain('refusing')
      expect(r.callCount, shell).toBe(1)
      expect(rd('config.txt'), shell).toContain(`Authorization: Bearer ${TOKEN}`)
    }
  })
  it('agent-helper.sh _build_auth_args inside $(...) does not run the parent EXIT trap in the subshell', () => {
    for (const shell of ['/bin/bash', 'bash']) {
      const r = spawnSync(shell, ['-c', `trap 'echo PARENT_TRAP' EXIT
source "${HELPER}" >/dev/null 2>&1 || true
out=$( declare -a arr=(); _build_auth_args arr; printf 'ID' )
echo "[$out]"`], {
        encoding: 'utf8',
        timeout: 20_000,
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: work, AID_AUTH: TOKEN },
      })
      const stdout = r.stdout ?? ''
      expect(stdout, shell).toContain('[ID]\n')
      expect(stdout.split('PARENT_TRAP').length - 1, shell).toBe(1)
      expect(stdout.trimEnd().endsWith('PARENT_TRAP'), shell).toBe(true)
    }
  })

})
