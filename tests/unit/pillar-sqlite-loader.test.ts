import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { createHash } from 'crypto'
import { spawnSync, execFileSync } from 'child_process'
import { openIndex, indexPath, corpusKeyFor } from '@/lib/pillar/index-db'
import { runIndexVerifySweep, runIndexVerifyTick } from '@/lib/pillar/index-verify'
import { loadSqlite, SqliteUnavailableError, _setSqliteLoaderForTesting } from '@/lib/pillar/sqlite-loader'

/**
 * TRDD-65ECACCW — an unavailable better-sqlite3 (package missing, or package present with no native binary)
 * is a LOAD failure, never index damage: no heal record, no deletion of a healthy index, and the CLIs still
 * answer from the walk. Not covered by any test here: scripts/reap-pillar-index.mjs and scripts/pillars-lint.mjs.
 */

const REPO = process.cwd()
let tmp: string
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const healFiles = (dir: string) => fs.readdirSync(dir).filter((f) => f.endsWith('.heal.json'))

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-sqlite-loader-'))
})
afterEach(() => {
  _setSqliteLoaderForTesting(null)
  fs.rmSync(tmp, { recursive: true, force: true })
})

function seedCorpus(root: string) {
  fs.mkdirSync(path.join(root, 'tasks'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'tasks', 'TRDD-20260101_000000+0100-LAZYSQL1-x.md'),
    [
      '---',
      'trdd-id: LAZYSQL1',
      'title: A card for the lazy sqlite loader test',
      'column: dev',
      'created: 2026-01-01T00:00:00+0100',
      'updated: 2026-01-01T00:00:00+0100',
      'assignee: someone',
      'created-by: someone',
      'min-approval-requirement: none',
      'npt: []',
      'eht: []',
      'blocked-by: []',
      '---',
      '',
      '# TRDD-LAZYSQL1',
      '',
      'body',
      '',
    ].join('\n'),
  )
}

const failing = () => {
  _setSqliteLoaderForTesting(() => {
    throw new Error('Could not locate the bindings file (test seam)')
  })
}

// Verbatim Node 26 ABI-mismatch message (home path anonymised): the reason is on lines 2-4, not line 1.
const ABI_MSG =
  "The module '/Users/someone/proj/node_modules/better-sqlite3/build/Release/better_sqlite3.node'\nwas compiled against a different Node.js version using\nNODE_MODULE_VERSION 127. This version of Node.js requires\nNODE_MODULE_VERSION 147. Please try re-compiling or re-installing\nthe module (for instance, using `npm rebuild` or `npm install`)."

describe('SqliteUnavailableError message', () => {
  it('multi-line ABI-mismatch: keeps both version numbers and the basename, leaks no home path, one line', () => {
    const e = new SqliteUnavailableError(new Error(ABI_MSG))
    expect(e.message).toContain('NODE_MODULE_VERSION 127')
    expect(e.message).toContain('NODE_MODULE_VERSION 147')
    expect(e.message).toContain('better_sqlite3.node')
    expect(e.message).not.toContain('/Users/')
    expect(e.message).not.toContain('\n')
  })

  it('missing-package shape: drops the require-stack header and items', () => {
    const e = new SqliteUnavailableError(
      new Error("Cannot find module 'better-sqlite3'\nRequire stack:\n- /Users/someone/a/b.mjs\n- /Users/someone/c.js"),
    )
    expect(e.message).toContain("Cannot find module 'better-sqlite3'")
    expect(e.message).not.toContain('Require stack')
    expect(e.message).not.toContain('/Users/')
  })

  it('Windows path is redacted to its basename', () => {
    const e = new SqliteUnavailableError(new Error('C:\\Users\\someone\\proj\\better_sqlite3.node failed'))
    expect(e.message).not.toContain('someone')
    expect(e.message).toContain('better_sqlite3.node')
  })

  it('file: URL is redacted to its basename', () => {
    const e = new SqliteUnavailableError(
      new Error('failed to load file:///Users/someone/proj/node_modules/better-sqlite3/build/Release/better_sqlite3.node'),
    )
    expect(e.message).toContain('better_sqlite3.node')
    expect(e.message).not.toContain('/Users/someone')
  })

  it('Windows forward-slash drive path is redacted to its basename', () => {
    const e = new SqliteUnavailableError(new Error('failed to load C:/Users/someone/proj/better_sqlite3.node'))
    expect(e.message).toContain('better_sqlite3.node')
    expect(e.message).not.toContain('/Users/someone')
  })

  it('a slash inside a word ("22/25", "and/or") is not a path and stays byte-identical', () => {
    const e = new SqliteUnavailableError(new Error('requires Node 22/25 and/or newer'))
    expect(e.message).toContain('requires Node 22/25 and/or newer')
  })
})
describe('loadSqlite in-process', () => {
  it('real binding loads', () => {
    expect(typeof loadSqlite()).toBe('function')
  })

  it('openIndex with sqlite unavailable throws SqliteUnavailableError and leaves a real index untouched', () => {
    const idxDir = path.join(tmp, 'idx')
    const file = path.join(idxDir, 'corpus-aaaaaaaaaaaa.sqlite')
    openIndex(file).close() // real binding, real index
    const before = sha(file)
    failing()
    expect(() => openIndex(file)).toThrow(SqliteUnavailableError)
    expect(sha(file)).toBe(before)
    expect(healFiles(idxDir)).toEqual([])
  })

  it('a sweep aborts once with ONE unavailable result and writes no ledger', () => {
    const idxDir = path.join(tmp, 'idx')
    const a = path.join(idxDir, 'corpus-aaaaaaaaaaaa.sqlite')
    const b = path.join(idxDir, 'corpus-bbbbbbbbbbbb.sqlite')
    openIndex(a).close()
    openIndex(b).close()
    failing()
    const r = runIndexVerifySweep({ dir: idxDir })
    expect(r.verdicts.map((v) => v.state)).toEqual(['unavailable'])
    expect(r.recorded).toEqual([])
    expect(healFiles(idxDir)).toEqual([])
    const logs: string[] = []
    const t = runIndexVerifyTick({ dir: idxDir, log: (m) => logs.push(m) })
    expect(t?.verdicts.map((v) => v.state)).toEqual(['unavailable'])
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('better-sqlite3')
    expect(healFiles(idxDir)).toEqual([])
  })
})

function bundleTrddgrep(outDir: string): string {
  const out = path.join(outDir, 'trddgrep.mjs')
  execFileSync(
    path.join(REPO, 'node_modules', '.bin', 'esbuild'),
    [
      path.join(REPO, 'scripts', 'trddgrep.mjs'),
      '--bundle',
      '--format=esm',
      '--platform=node',
      '--target=node22',
      '--external:better-sqlite3',
      "--banner:js=import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
      `--outfile=${out}`,
      '--log-level=warning',
    ],
    { encoding: 'utf-8' },
  )
  expect(fs.statSync(out).size).toBeGreaterThan(100 * 1024) // positive control: a real bundle, not an empty one
  return out
}

function cleanEnv(home: string, idxDir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: home, AIM_PILLAR_INDEX_DIR: idxDir, TRDD_DEBUG: '' }
  delete env.NODE_PATH
  return env
}

function run(bundle: string, cwd: string, env: NodeJS.ProcessEnv, args: string[]) {
  const r = spawnSync(process.execPath, [bundle, ...args], { cwd, env, encoding: 'utf-8' })
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

describe('bundled trddgrep with better-sqlite3 unavailable (subprocess)', () => {
  it('MISSING PACKAGE: board exits 0, matches --no-index byte for byte, falls back loudly, writes no heal file 🐌', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-sqlite-nopkg-'))
    try {
      const home = path.join(dir, 'home')
      const idxDir = path.join(dir, 'idx')
      fs.mkdirSync(home, { recursive: true })
      fs.mkdirSync(idxDir, { recursive: true })
      const corpus = path.join(dir, 'design')
      seedCorpus(corpus)
      const env = cleanEnv(home, idxDir)
      // hermeticity positive control: from this cwd and env the package really does not resolve
      const probe = spawnSync(process.execPath, ['-e', "require.resolve('better-sqlite3')"], { cwd: dir, env, encoding: 'utf-8' })
      expect(probe.status).not.toBe(0)
      expect(probe.stderr).toContain('Cannot find module')
      const bundle = bundleTrddgrep(dir)
      const withIdx = run(bundle, dir, env, ['board', '--design-dir', corpus])
      const walk = run(bundle, dir, env, ['board', '--no-index', '--design-dir', corpus])
      expect(withIdx.status).toBe(0)
      expect(walk.status).toBe(0)
      expect(withIdx.stdout).toBe(walk.stdout)
      expect(withIdx.stdout).toContain('LAZYSQL1')
      expect(withIdx.stderr).toContain('falling back to the corpus walk')
      expect(withIdx.stderr).not.toContain(REPO)
      expect(withIdx.stderr).not.toContain(dir)
      expect(healFiles(idxDir)).toEqual([])
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('MISSING PACKAGE: index-verify exits 2 with one short actionable stderr line, no heal file, no absolute path 🐌', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-sqlite-nopkg-iv-'))
    try {
      const home = path.join(dir, 'home')
      const idxDir = path.join(dir, 'idx')
      fs.mkdirSync(home, { recursive: true })
      fs.mkdirSync(idxDir, { recursive: true })
      const corpus = path.join(dir, 'design')
      seedCorpus(corpus)
      const env = cleanEnv(home, idxDir)
      const bundle = bundleTrddgrep(dir)
      const r = run(bundle, dir, env, ['index-verify', '--design-dir', corpus])
      expect(r.status).toBe(2)
      expect(r.stderr).toContain('better-sqlite3')
      expect(r.stderr).toContain('Node 22-25')
      // the cause's full message lists absolute paths (require stack / bindings tries): the message is joined to ONE line, paths redacted
      expect(r.stderr.trim().split('\n')).toHaveLength(1)
      expect(r.stderr).not.toContain(REPO)
      expect(r.stderr).not.toContain(dir)
      expect(healFiles(idxDir)).toEqual([])
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
  it('PACKAGE PRESENT, BINARY MISSING (the card bug): a real index is not nuked, no heal file, walk answers 🐌', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-sqlite-nobin-'))
    try {
      const home = path.join(dir, 'home')
      const idxDir = path.join(dir, 'idx')
      fs.mkdirSync(home, { recursive: true })
      const corpus = path.join(dir, 'design')
      seedCorpus(corpus)
      // JS packages only, WITHOUT build/ or deps/: no .node file anywhere.
      const nm = path.join(dir, 'node_modules')
      for (const pkg of ['better-sqlite3', 'bindings', 'file-uri-to-path']) {
        fs.cpSync(path.join(REPO, 'node_modules', pkg), path.join(nm, pkg), {
          recursive: true,
          filter: (src) => !['build', 'deps'].includes(path.basename(src)) || path.dirname(src) !== path.join(REPO, 'node_modules', 'better-sqlite3'),
        })
      }
      expect(fs.existsSync(path.join(nm, 'better-sqlite3', 'build'))).toBe(false)
      // Seed a REAL index at the exact path the bundle will use, with the real binding (in-process).
      const file = indexPath(idxDir, corpusKeyFor(corpus))
      openIndex(file).close()
      const before = sha(file)
      const env = cleanEnv(home, idxDir)
      const bundle = bundleTrddgrep(dir)
      const withIdx = run(bundle, dir, env, ['board', '--design-dir', corpus])
      const walk = run(bundle, dir, env, ['board', '--no-index', '--design-dir', corpus])
      expect(withIdx.status).toBe(0)
      expect(withIdx.stdout).toBe(walk.stdout)
      expect(withIdx.stderr).toContain('bindings file')
      expect(withIdx.stderr).toContain('falling back to the corpus walk')
      expect(withIdx.stderr).not.toContain(REPO)
      expect(withIdx.stderr).not.toContain(dir)
      expect(sha(file)).toBe(before)
      expect(healFiles(idxDir)).toEqual([])
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
