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
`)
  chmodSync(fake, 0o755)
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
