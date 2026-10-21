/**
 * TRDD-7KY62GNB Step 1 — the pillar CLIs find the project's design/ by walking up from the cwd,
 * never crossing a git boundary. Real CLI subprocesses (trddgrep/prrdgrep/specgrep on PATH,
 * dispatching to this checkout), real git repos under a temp dir, no mocks. Requires the real
 * ~/.local/share/aimaestro/install-root pointer (copied into a fake HOME) and spawns the
 * trddgrep/prrdgrep/specgrep shims from PATH.
 */
import { spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { findDesignRoot } from '../../lib/pillar/design-root'

// realpath: macOS tmpdir is a symlink; GIT_CEILING_DIRECTORIES and the assertions compare strings.
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-design-root-')))
const HOME = path.join(TMP, 'home')
{
  // The CLI shim resolves the install from $XDG_DATA_HOME or $HOME/.local/share, so a fake HOME
  // needs the real pointer copied in (same technique as pillar-cli-e2e.test.ts).
  const realRoot = path.join(
    process.env.XDG_DATA_HOME ?? path.join(os.homedir(), '.local', 'share'),
    'aimaestro',
    'install-root',
  )
  const jailed = path.join(HOME, '.local', 'share', 'aimaestro')
  fs.mkdirSync(jailed, { recursive: true })
  fs.copyFileSync(realRoot, path.join(jailed, 'install-root'))
}
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

interface Result {
  code: number | null
  out: string
  err: string
}

function run(cmd: string, args: string[], cwd: string): Result {
  const env: NodeJS.ProcessEnv = { ...process.env, HOME, AID_AUTH: '', GIT_CEILING_DIRECTORIES: TMP }
  delete env.XDG_DATA_HOME
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd, env })
  // eslint-disable-next-line no-control-regex
  const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')
  return { code: r.status, out: strip(r.stdout ?? ''), err: strip(r.stderr ?? '') }
}

let counter = 0
function mkdir(...parts: string[]): string {
  const p = path.join(...parts)
  fs.mkdirSync(p, { recursive: true })
  return p
}
function gitInit(dir: string): void {
  const r = spawnSync('git', ['init', '-q', dir], { encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: TMP } })
  if (r.status !== 0) throw new Error(`git init failed: ${r.stderr}`)
}
function fixture(name: string): string {
  return mkdir(TMP, `${name}-${counter++}`)
}
/** Mint a real card in `designDir` (created if absent) and return its id. */
function card(designDir: string, title: string): string {
  for (const z of ['tasks', 'proposals', 'archived']) mkdir(designDir, z)
  const r = run(
    'trddgrep',
    ['--design-dir', designDir, 'new', '--title', title, '--task-type', 'docs', '--author', 'user'],
    TMP,
  )
  const m = r.out.match(/created\s+([A-Z0-9]{8})\b/)
  if (!m) throw new Error(`card creation failed: out=${r.out} err=${r.err}`)
  return m[1]
}
function repoWithCard(name: string): { repo: string; id: string } {
  const repo = fixture(name)
  gitInit(repo)
  return { repo, id: card(path.join(repo, 'design'), `card of ${name}`) }
}
function envLines(r: Result): Record<string, string> {
  const o: Record<string, string> = {}
  for (const l of r.out.split('\n')) {
    const i = l.indexOf('=')
    if (i > 0) o[l.slice(0, i)] = l.slice(i + 1)
  }
  return o
}

describe('findDesignRoot via the real CLIs', () => {
  it('a: walks up from a deep subdirectory and names the walk-up on stderr', () => {
    const { repo, id } = repoWithCard('a')
    const deep = mkdir(repo, 'a', 'b', 'c')
    const r = run('trddgrep', ['show', id], deep)
    expect(r.code).toBe(0)
    expect(r.out).toContain(id)
    expect(r.err).toContain(`corpus ${path.join(repo, 'design')} (found by walk-up from ${deep})`)
  })

  it('b: a nested repo without design/ does not see the parent corpus', () => {
    const { repo, id } = repoWithCard('b')
    const nested = mkdir(repo, 'vendor', 'nested')
    gitInit(nested)
    const r = run('trddgrep', ['show', id], nested)
    expect(r.code).toBe(2)
    expect(r.err).toContain(`no design/ found from ${nested} up to git toplevel ${nested}`)
    expect(r.out).not.toContain(id)
    expect(r.err).not.toContain(path.join(repo, 'design'))
    // positive control: the same parent corpus IS reachable when named explicitly
    const ok = run('trddgrep', ['--design-dir', path.join(repo, 'design'), 'show', id], nested)
    expect(ok.code).toBe(0)
    expect(ok.out).toContain(id)
  })

  it('b2: a nested repo WITH its own design/ resolves its own card, from a subdirectory', () => {
    const { repo, id: parentId } = repoWithCard('b2')
    const nested = mkdir(repo, 'vendor', 'nested')
    gitInit(nested)
    const ownId = card(path.join(nested, 'design'), 'nested card')
    const sub = mkdir(nested, 'src', 'deep')
    const own = run('trddgrep', ['show', ownId], sub)
    expect(own.code).toBe(0)
    expect(own.out).toContain(ownId)
    expect(own.err).toContain(`corpus ${path.join(nested, 'design')} (found by walk-up`)
    const parent = run('trddgrep', ['show', parentId], sub)
    expect(parent.code).not.toBe(0)
    expect(parent.out).toContain('no TRDD with id')
    expect(parent.out).not.toContain('card of b2')
  })

  it('c: outside git nothing is walked', () => {
    const dir = fixture('c')
    const parentId = card(path.join(dir, 'design'), 'non-git card')
    const sub = mkdir(dir, 'sub')
    const r = run('trddgrep', ['show', parentId], sub)
    expect(r.code).toBe(2)
    expect(r.out).not.toContain(parentId)
    expect(r.err).toContain('no TRDD corpus at')
  })

  it('d: --design-dir wins over a walk-up that would find another corpus', () => {
    const { repo, id: idY } = repoWithCard('d-y')
    const other = fixture('d-x')
    const idX = card(path.join(other, 'design'), 'explicit corpus card')
    const sub = mkdir(repo, 'sub')
    const r = run('trddgrep', ['--design-dir', path.join(other, 'design'), 'show', idX], sub)
    expect(r.code).toBe(0)
    expect(r.out).toContain(idX)
    expect(r.err).not.toContain('found by walk-up')
    const miss = run('trddgrep', ['--design-dir', path.join(other, 'design'), 'show', idY], sub)
    expect(miss.code).not.toBe(0)
    expect(miss.out).toContain('no TRDD with id')
    expect(miss.out).not.toContain('card of d-y')
    expect(idY).toHaveLength(8)
  })

  it('e: env prints the exact corpus_rule per situation', () => {
    const { repo } = repoWithCard('e')
    const sub = mkdir(repo, 'sub')
    expect(envLines(run('trddgrep', ['env'], repo)).corpus_rule).toBe('cwd')
    expect(envLines(run('trddgrep', ['env'], sub)).corpus_rule).toBe('walk-up')
    expect(envLines(run('trddgrep', ['--design-dir', path.join(repo, 'design'), 'env'], sub)).corpus_rule).toBe('flag')
    const bare = fixture('e-bare')
    gitInit(bare)
    expect(envLines(run('trddgrep', ['env'], bare)).corpus_rule).toBe('not-found')
    const nogit = fixture('e-nogit')
    expect(envLines(run('trddgrep', ['env'], nogit)).corpus_rule).toBe('no-git')
    const local = mkdir(repo, '.claude', 'local', 'e-nodesign')
    expect(envLines(run('trddgrep', ['env'], local)).corpus_rule).toBe('local-scope')
    card(path.join(repo, '.claude', 'local', 'design'), 'e local card')
    expect(envLines(run('trddgrep', ['env'], path.join(repo, '.claude', 'local', 'design', 'tasks'))).corpus_rule).toBe('local-walk-up')
  })

  // f pins that the old per-ancestor skip stays REMOVED (a real LOCAL corpus at the start is used);
  // it does not pin the start guard itself: f4/f5 do.
  it('f: from repo/.claude/local the LOCAL-scope corpus is used, never the project design/', () => {
    const { repo, id: projectId } = repoWithCard('f')
    const localId = card(path.join(repo, '.claude', 'local', 'design'), 'local scope card')
    const local = path.join(repo, '.claude', 'local')
    const e = envLines(run('trddgrep', ['env'], local))
    expect(e.corpus).toBe(path.join(local, 'design'))
    expect(e.corpus_rule).toBe('cwd')
    const own = run('trddgrep', ['show', localId], local)
    expect(own.code).toBe(0)
    expect(own.out).toContain(localId)
    const leak = run('trddgrep', ['show', projectId], local)
    expect(leak.code).not.toBe(0)
    expect(leak.out).not.toContain('card of f')
    expect(leak.out).toContain('no TRDD with id')
  })

  it('f2: from repo/.claude/local/design/tasks the walk stops at .claude/local and the project design/ is not reached', () => {
    const { repo, id: projectId } = repoWithCard('f2')
    const localId = card(path.join(repo, '.claude', 'local', 'design'), 'local scope card')
    const deep = path.join(repo, '.claude', 'local', 'design', 'tasks')
    const own = run('trddgrep', ['show', localId], deep)
    expect(own.code).toBe(0)
    expect(own.out).toContain(localId)
    const r = run('trddgrep', ['show', projectId], deep)
    expect(r.code).not.toBe(0)
    expect(r.out).not.toContain('card of f2')
    expect(r.err).not.toContain(path.join(repo, 'design'))
    const ed = envLines(run('trddgrep', ['env'], deep))
    expect(ed.corpus).toBe(path.join(repo, '.claude', 'local', 'design'))
    expect(ed.corpus_rule).toBe('local-walk-up')
  })

  it('f3: new from repo/.claude/local/sub never writes into the project design/', () => {
    const { repo } = repoWithCard('f3')
    const sub = mkdir(repo, '.claude', 'local', 'sub')
    const count = (d: string): number =>
      fs.existsSync(d)
        ? fs.readdirSync(d, { withFileTypes: true }).reduce(
            (n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1),
            0,
          )
        : 0
    const before = count(path.join(repo, 'design'))
    expect(before).toBeGreaterThan(0)
    const r = run('trddgrep', ['new', '--title', 'leak probe', '--task-type', 'docs', '--author', 'user'], sub)
    expect(r.err).not.toContain(path.join(repo, 'design'))
    expect(r.err).not.toContain('found by walk-up')
    expect(count(path.join(repo, 'design'))).toBe(before)
    const leaked = ['proposals', 'tasks'].flatMap((z) => {
      const d = path.join(repo, 'design', z)
      return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.includes('leak-probe')) : []
    })
    expect(leaked).toEqual([])
  })

  it('f4: a start under .claude/local with NO local design/ never resolves the project design/', () => {
    const { repo, id: projectId } = repoWithCard('f4')
    const start = mkdir(repo, '.claude', 'local', 'x')
    const count = (d: string): number =>
      fs.readdirSync(d, { withFileTypes: true }).reduce(
        (n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1),
        0,
      )
    const before = count(path.join(repo, 'design'))
    const r = run('trddgrep', ['show', projectId], start)
    expect(r.code).toBe(2)
    expect(r.out).not.toContain(projectId)
    expect(r.err).toContain('is under .claude/local (LOCAL scope); no walk-up to the project design/')
    expect(r.err).not.toContain('up to git toplevel')
    const e = envLines(run('trddgrep', ['env'], start))
    expect(e.corpus_rule).toBe('local-scope')
    expect(e.corpus).toBe(path.join(repo, '.claude', 'local', 'design'))
    const localDesign = path.join(repo, '.claude', 'local', 'design')
    for (const z of ['tasks', 'proposals', 'archived']) mkdir(localDesign, z)
    const n = run('trddgrep', ['new', '--title', 'X', '--task-type', 'docs', '--author', 'user'], start)
    expect(n.code).toBe(0)
    expect(count(localDesign)).toBe(1)
    expect(fs.existsSync(path.join(start, 'design'))).toBe(false)
    expect(count(path.join(repo, 'design'))).toBe(before)
  })
  it('f5: a symlinked start into .claude/local (CLI cwd is the kernel realpath) never reaches the project design/', () => {
    const { repo, id: projectId } = repoWithCard('f5')
    const localDesign = path.join(repo, '.claude', 'local', 'design')
    card(localDesign, 'local scope card')
    const link = path.join(repo, 'shortcut')
    fs.symlinkSync(path.join(localDesign, 'tasks'), link)
    const before = fs.readdirSync(path.join(repo, 'design', 'tasks')).length
    const r = run('trddgrep', ['show', projectId], link)
    expect(r.code).not.toBe(0)
    expect(r.out).not.toContain('card of f5')
    expect(fs.readdirSync(path.join(repo, 'design', 'tasks')).length).toBe(before)
    // WHY local-walk-up and not local-scope: a spawned CLI's process.cwd() is the kernel realpath, so
    // the symlink is already resolved and the LEXICAL half fires. The realpath-only half (f6) is
    // reachable only by passing a symlinked start to findDesignRoot directly.
    expect(envLines(run('trddgrep', ['env'], link)).corpus_rule).toBe('local-walk-up')
  })

  it('f6: findDesignRoot on a symlinked start into .claude/local answers local-scope and does not walk', () => {
    const { repo } = repoWithCard('f6')
    const localDesign = path.join(repo, '.claude', 'local', 'design')
    card(localDesign, 'local scope card')
    const link = path.join(repo, 'shortcut')
    fs.symlinkSync(path.join(localDesign, 'tasks'), link)
    const found = findDesignRoot(link)
    expect(found.rule).toBe('local-scope')
    expect(found.boundary).toBeNull()
    expect(found.designDir).toBe(path.join(link, 'design'))
    // a repo that merely lives under some .claude/local keeps its normal walk-up
    const outer = mkdir(fixture('f6-outer'), '.claude', 'local', 'proj')
    gitInit(outer)
    card(path.join(outer, 'design'), 'outer project card')
    expect(findDesignRoot(mkdir(outer, 'sub')).rule).toBe('walk-up')
  })
  it('g: new from a subdirectory writes into the walk-up corpus, not <cwd>/design', () => {
    const { repo } = repoWithCard('g')
    const sub = mkdir(repo, 'sub')
    const r = run('trddgrep', ['new', '--title', 'made from sub', '--task-type', 'docs', '--author', 'user'], sub)
    expect(r.code).toBe(0)
    expect(r.err).toContain(`corpus ${path.join(repo, 'design')} (found by walk-up`)
    expect(fs.existsSync(path.join(sub, 'design'))).toBe(false)
    const files = ['proposals', 'tasks'].flatMap((z) => {
      const d = path.join(repo, 'design', z)
      return fs.existsSync(d) ? fs.readdirSync(d) : []
    })
    expect(files.some((f) => f.includes('made-from-sub'))).toBe(true)
  })

  it('g2: new in a repo with no design/ states how far the search went', () => {
    const repo = fixture('g2')
    gitInit(repo)
    const sub = mkdir(repo, 'sub')
    const r = run('trddgrep', ['new', '--title', 'nowhere', '--task-type', 'docs', '--author', 'user'], sub)
expect(r.code).toBe(2)
    expect(r.err).toContain(`no design/ found from ${sub} up to git toplevel ${repo}`)
    expect(fs.existsSync(path.join(sub, 'design'))).toBe(false)
  })

  it('h: prrdgrep env from a subdirectory reports walk-up', () => {
    const { repo } = repoWithCard('h')
    const e = envLines(run('prrdgrep', ['env'], mkdir(repo, 'a', 'b')))
    expect(e.corpus_rule).toBe('walk-up')
    expect(e.corpus).toBe(path.join(repo, 'design', 'requirements'))
  })

  it('h2: specgrep env from a subdirectory reports walk-up', () => {
    const { repo } = repoWithCard('h2')
    const e = envLines(run('specgrep', ['env'], mkdir(repo, 'a', 'b')))
    expect(e.corpus_rule).toBe('walk-up')
    expect(e.corpus).toBe(path.join(repo, 'design', 'specs'))
  })

  it('j: a directory literally named ..foo between cwd and the toplevel does not end the walk', () => {
    const { repo } = repoWithCard('j')
    const sub = mkdir(repo, '..foo', 'sub')
    const hit = findDesignRoot(sub)
    expect(hit.rule).toBe('walk-up')
    expect(hit.designDir).toBe(path.join(repo, 'design'))
  })
  it('i: reached through a symlink, the repo design/ still resolves and the walk stops at the repo', () => {
    // In-process on purpose: a child's process.cwd() is a kernel realpath, so a symlinked
    // spelling can only reach findDesignRoot when it is handed a path directly (library callers).
    const { repo, id } = repoWithCard('i')
    expect(id).toHaveLength(8)
    const link = path.join(TMP, `link-${counter++}`)
    fs.symlinkSync(repo, link)
    const prev = process.env.GIT_CEILING_DIRECTORIES
    process.env.GIT_CEILING_DIRECTORIES = TMP
    try {
      const hit = findDesignRoot(mkdir(link, 'x', 'y'))
      expect(hit.rule).toBe('walk-up')
      expect(hit.designDir).toBe(path.join(link, 'design'))
      // a design/ ABOVE the link must not be reached from a repo that has none
      const outer = fixture('i-outer')
      card(path.join(outer, 'design'), 'outer card')
      const inner = fixture('i-inner')
      gitInit(inner)
      const innerLink = path.join(outer, 'inner-link')
      fs.symlinkSync(inner, innerLink)
      const miss = findDesignRoot(mkdir(innerLink, 'p', 'q'))
      expect(miss.rule).toBe('not-found')
      expect(miss.designDir).not.toBe(path.join(outer, 'design'))
    } finally {
      if (prev === undefined) delete process.env.GIT_CEILING_DIRECTORIES
      else process.env.GIT_CEILING_DIRECTORIES = prev
    }
  })
})
