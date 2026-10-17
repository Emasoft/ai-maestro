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
printf '{}\\n200'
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

function run(harness: string, env: Record<string, string> = {}) {
  const r = spawnSync('bash', ['-c', harness], {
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
// Measured 2026-10-17 over scripts/*.sh (common.sh excluded): the other scripts still splat.
const OTHER_SCRIPTS_CEILING = 67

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
  it('(k) aimaestro-teams.sh refuses to run against a common.sh without _curl_cfg_lines', () => {
    const lines = nonComment(TEAMS)
    const src = lines.findIndex(l => /source "\$\{SCRIPT_DIR\}\/shell-helpers\/common\.sh"/.test(l))
    const guard = lines.findIndex(l => /declare -F _curl_cfg_lines >\/dev\/null \|\|/.test(l))
    expect(src).toBeGreaterThanOrEqual(0)
    expect(guard).toBeGreaterThan(src)
  })
})
const rd = (f: string) => readFileSync(path.join(work, f), 'utf8')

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
