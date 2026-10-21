/**
 * TRDD-7KY62GNB Step 2.2 — one resolver decides where the pillar index lives.
 * The unit tests pin each rung of pillarIndexDir with an injected env and a temp home.
 * The subprocess test pins the wiring: a real trddgrep under a HOME that has no .aimaestro
 * indexes into the XDG cache rung and never creates ~/.aimaestro.
 */
import { spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { afterAll, describe, expect, it } from 'vitest'
import { pillarIndexDir } from '../../lib/pillar/state-dir'

// realpath: macOS tmpdir is a symlink, and the assertions compare strings.
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-state-dir-')))
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

let counter = 0
function freshHome(): string {
  const home = path.join(TMP, 'home-' + counter++)
  fs.mkdirSync(home, { recursive: true })
  return home
}

describe('pillarIndexDir rungs', () => {
  it('rung a: an absolute AIM_PILLAR_INDEX_DIR is returned resolved', () => {
    expect(pillarIndexDir({ AIM_PILLAR_INDEX_DIR: '/a/idx' }, freshHome())).toBe(path.resolve('/a/idx'))
  })

  it('a relative AIM_PILLAR_INDEX_DIR throws, and the message names the variable and its value', () => {
    expect(() => pillarIndexDir({ AIM_PILLAR_INDEX_DIR: 'rel/index' }, freshHome())).toThrow(
      'AIM_PILLAR_INDEX_DIR must be an absolute path, got "rel/index"',
    )
  })

  it('a relative PILLARS_INDEX_DIR throws, and the message names the variable and its value', () => {
    expect(() => pillarIndexDir({ PILLARS_INDEX_DIR: 'rel/idx' }, freshHome())).toThrow(
      'PILLARS_INDEX_DIR must be an absolute path, got "rel/idx"',
    )
  })

  it('rung b: PILLARS_INDEX_DIR is used when AIM_PILLAR_INDEX_DIR is unset', () => {
    expect(pillarIndexDir({ PILLARS_INDEX_DIR: '/var/pillars/idx' }, freshHome())).toBe(path.resolve('/var/pillars/idx'))
  })

  it('rung c: an existing <home>/.aimaestro directory selects <home>/.aimaestro/pillar-index', () => {
    const home = freshHome()
    fs.mkdirSync(path.join(home, '.aimaestro'))
    expect(pillarIndexDir({}, home)).toBe(path.join(home, '.aimaestro', 'pillar-index'))
  })

  it('rung d: with no .aimaestro directory the index goes under XDG_CACHE_HOME/3-pillars/pillar-index', () => {
    const xdg = path.join(TMP, 'xdg-' + counter++)
    expect(pillarIndexDir({ XDG_CACHE_HOME: xdg }, freshHome())).toBe(path.join(xdg, '3-pillars', 'pillar-index'))
  })

  it('a wins over b when both are set', () => {
    expect(pillarIndexDir({ AIM_PILLAR_INDEX_DIR: '/a/idx', PILLARS_INDEX_DIR: '/b/idx' }, freshHome())).toBe(
      path.resolve('/a/idx'),
    )
  })

  it('an empty AIM_PILLAR_INDEX_DIR falls through to PILLARS_INDEX_DIR', () => {
    expect(pillarIndexDir({ AIM_PILLAR_INDEX_DIR: '', PILLARS_INDEX_DIR: '/b/idx' }, freshHome())).toBe(
      path.resolve('/b/idx'),
    )
  })

  it('an empty XDG_CACHE_HOME falls back to <home>/.cache', () => {
    const home = freshHome()
    expect(pillarIndexDir({ XDG_CACHE_HOME: '' }, home)).toBe(path.join(home, '.cache', '3-pillars', 'pillar-index'))
  })

  it('a relative XDG_CACHE_HOME is ignored and falls back to <home>/.cache', () => {
    const home = freshHome()
    expect(pillarIndexDir({ XDG_CACHE_HOME: 'rel/x' }, home)).toBe(path.join(home, '.cache', '3-pillars', 'pillar-index'))
  })
})

describe('trddgrep index location, real subprocess', () => {
  it('a HOME with no .aimaestro indexes into the XDG cache and never creates ~/.aimaestro', () => {
    // Runs THIS checkout's scripts/trddgrep.mjs the way scripts/pillar-cli launches it: node with the
    // tsx loader from this checkout's node_modules, and the tsconfig pinned. Going through the
    // developer's installed launcher pointer would test whichever tree that pointer names.
    const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
    const tsxLoader = path.join(repoRoot, 'node_modules', 'tsx', 'dist', 'loader.mjs')
    const trddgrepMjs = path.join(repoRoot, 'scripts', 'trddgrep.mjs')

    const home = freshHome()
    const repo = path.join(TMP, 'repo-' + counter++)
    for (const z of ['tasks', 'proposals', 'archived']) fs.mkdirSync(path.join(repo, 'design', z), { recursive: true })
    const init = spawnSync('git', ['init', '-q', repo], { encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: TMP } })
    expect(init.status).toBe(0)

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: home,
      AID_AUTH: '',
      GIT_CEILING_DIRECTORIES: TMP,
      TSX_TSCONFIG_PATH: path.join(repoRoot, 'tsconfig.json'),
    }
    delete env.XDG_CACHE_HOME
    delete env.AIM_PILLAR_INDEX_DIR
    delete env.PILLARS_INDEX_DIR
    // The child inherits vitest's Node (process.execPath), not scripts/pin-node.sh.
    const run = (args: string[]) =>
      spawnSync(process.execPath, ['--import', pathToFileURL(tsxLoader).href, trddgrepMjs, ...args], {
        encoding: 'utf8',
        cwd: repo,
        env,
      })

    const created = run(['--design-dir', path.join(repo, 'design'), 'new', '--title', 'index location card', '--task-type', 'docs', '--author', 'user'])
    expect(created.status).toBe(0)

    const next = run(['next'])
    expect(next.status).toBe(0)
    expect(fs.existsSync(path.join(home, '.aimaestro'))).toBe(false)

    const cacheDir = path.join(home, '.cache', '3-pillars', 'pillar-index')
    const sqlite = fs.existsSync(cacheDir) ? fs.readdirSync(cacheDir).filter((f) => f.endsWith('.sqlite')) : []
    expect(sqlite.length).toBeGreaterThanOrEqual(1)
  })
})
