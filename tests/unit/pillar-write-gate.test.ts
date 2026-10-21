import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { createHash } from 'crypto'
import { spawnSync } from 'child_process'
import {
  writeRefusal,
  WRITE_VERBS,
  WRITE_VERB_FLAGS,
  gatedWritesFor,
  gatedSetFor,
  isPathInsideCheckout,
  type PillarWriteTool,
} from '@/lib/pillar/write-gate'

/**
 * TRDD ai-maestro#161 phase a + ai-maestro#169 — the corpus-scoped write gate for
 * trddgrep/prrdgrep/specgrep.
 *
 * Two layers: the pure `writeRefusal` predicate (unit, in-process) and the three CLIs that
 * call it (subprocess — an exit code and a byte-identical file are contracts of the BINARY,
 * not of the library `lib/pillar/cli.ts` exports). The subprocess half MUST run W's own
 * `cli.ts`, never a copy elsewhere on the machine, which is why the loader and tsconfig are
 * both pinned to this checkout's own absolute paths rather than resolved from `cwd`.
 *
 * ai-maestro#169 EXTENDED the gate: every verb that mutates a card is now refused outside
 * the checkout (`new`, `set`, `append`, `check-box`, `move`, `archive` joined `fix` and
 * `edit`), and `index-verify --repair` — a READ verb until that flag turns it into a write
 * of the derived index — is refused too. The layers below are the three that matter:
 *
 *   1. the PREDICATE (pure, plain strings): every gated verb refuses from outside, and
 *      every read verb never does;
 *   2. the BINARY (subprocess): each mutating verb exits non-zero AND leaves the corpus
 *      byte-identical — a refusal that still mutated something is a FAILURE, not a pass;
 *   3. the WORKTREE case: a linked worktree of THIS repo lives outside the main checkout
 *      and must still be allowed, because it is the same repository (ai-maestro#169 named
 *      this shape and the cwd-prefix heuristic alone would revoke the write verbs there).
 */

const CHECKOUT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const LOADER_URL = pathToFileURL(path.join(CHECKOUT_ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs')).href
const TSCONFIG_PATH = path.join(CHECKOUT_ROOT, 'tsconfig.json')

function sha256(p: string): string {
  return createHash('sha256').update(fs.readFileSync(p)).digest('hex')
}

/** Every verb of a tool that MUST be refused outside the checkout. */
const TRDD_MUTATING_VERBS = ['fix', 'edit', 'new', 'set', 'append', 'check-box', 'move', 'archive'] as const
const PRRD_MUTATING_VERBS = ['edit', 'add'] as const
const SPEC_MUTATING_VERBS = ['edit'] as const

describe('writeRefusal — the pure predicate', () => {
  const root = '/repo/checkout'

  it('each write verb is refused outside the checkout', () => {
    for (const [tool, verbs] of Object.entries(WRITE_VERBS) as [PillarWriteTool, readonly string[]][]) {
      for (const verb of verbs) {
        const msg = writeRefusal(tool, verb, { cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })
        expect(msg, `${tool} ${verb}`).not.toBeNull()
        expect(msg).toContain(tool)
        expect(msg).toContain(verb)
      }
    }
  })

  it('EVERY trddgrep mutating verb is in the gated list (ai-maestro#169)', () => {
    // The regression this pins: `fix`/`edit` were gated and the other five were not, so
    // `set` and `move` — both HIGHER impact than `edit`, which at least carries
    // `--expect` — mutated a card with no refusal at all.
    for (const verb of TRDD_MUTATING_VERBS) {
      expect(WRITE_VERBS.trddgrep, `trddgrep ${verb}`).toContain(verb)
    }
    // The archive verb landed AFTER the gate was written (4bc408427, 2026-09-25) and
    // mutates a card irreversibly, so it must be gated too.
    expect(WRITE_VERBS.trddgrep).toContain('archive')
  })

  it('a verb that does not exist for a tool is not listed for it (ai-maestro#169)', () => {
    // prrdgrep and specgrep are per-line pillars: no `new`, no `set`, no `move`, no
    // `archive`. The refusal message is BUILT from these lists, so a verb that does not
    // exist for a tool would be a message naming a command the tool does not have.
    for (const verb of ['new', 'set', 'append', 'check-box', 'move', 'archive', 'fix']) {
      expect(WRITE_VERBS.prrdgrep, `prrdgrep ${verb}`).not.toContain(verb)
      expect(WRITE_VERBS.specgrep, `specgrep ${verb}`).not.toContain(verb)
    }
    expect(WRITE_VERBS.prrdgrep).toEqual([...PRRD_MUTATING_VERBS])
    expect(WRITE_VERBS.specgrep).toEqual([...SPEC_MUTATING_VERBS])
  })

  it('index-verify is refused ONLY with --repair — the flag is what makes it a write', () => {
    const withoutFlag = writeRefusal('trddgrep', 'index-verify', {
      cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })
    expect(withoutFlag).toBeNull()
    const withFlag = writeRefusal('trddgrep', 'index-verify', {
      cwd: '/somewhere/else', root, flags: ['--repair'], env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })
    expect(withFlag).not.toBeNull()
    expect(withFlag).toContain('index-verify --repair')
    // It writes the DERIVED INDEX, not the corpus — and the message says which, because a
    // message that misnames the target tells the reader the wrong thing.
    expect(withFlag).toContain('the index')
    expect(WRITE_VERB_FLAGS.trddgrep?.['index-verify']).toEqual([{ flag: '--repair', target: 'index' }])
  })

  it('the refusal message lists the gated verbs ACCURATELY (ai-maestro#169)', () => {
    // The old message said "new set append check-box move are not gated" — true when
    // written, FALSE the moment the gate grew, and never updated. A message that names a
    // different set than the one enforced is the defect this pins.
    const msg = writeRefusal('trddgrep', 'set', {
      cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })!
    expect(msg).not.toContain('are not gated')
    for (const verb of TRDD_MUTATING_VERBS) {
      expect(msg, `the message must name ${verb}`).toContain(verb)
    }
    expect(msg).toContain('index-verify --repair')
    // AND the per-tool half: a prrdgrep refusal must not name trddgrep's verbs.
    const prrdMsg = writeRefusal('prrdgrep', 'add', {
      cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })!
    expect(prrdMsg).toContain('add')
    expect(prrdMsg).toContain('edit')
    expect(prrdMsg).not.toContain('check-box')
    expect(prrdMsg).not.toContain('move')
  })

  it('the message and the gate read the SAME list (one source of truth)', () => {
    for (const tool of Object.keys(WRITE_VERBS) as PillarWriteTool[]) {
      const gated = gatedSetFor(tool).map((g) => g.label)
      // EVERY gated verb appears in the message's own list — the assertion is one
      // element at a time because a spread into `toContain` needs a tuple type, and a
      // test that cannot compile is a test that does not run.
      for (const verb of WRITE_VERBS[tool]) {
        expect(gated, `${tool} ${verb} must appear in the message list`).toContain(verb)
      }
      for (const verb of WRITE_VERBS[tool]) {
        expect(gatedWritesFor(tool, verb), `${tool} ${verb}`).toHaveLength(1)
      }
    }
  })

  it('is allowed when cwd equals root exactly', () => {
    expect(writeRefusal('trddgrep', 'edit', { cwd: root, root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })).toBeNull()
  })

  it('is allowed from a subdirectory of root', () => {
    expect(writeRefusal('trddgrep', 'edit', { cwd: path.join(root, 'scripts'), root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })).toBeNull()
  })

  it('is allowed with AIM_PILLAR_ALLOW_WRITE=1, even from outside — for EVERY gated verb', () => {
    // ONE hatch, no per-verb exceptions: the escape hatch that lifts `fix` must lift
    // `set` and `move` too, or an operator has to know which verbs happen to be gated.
    for (const tool of Object.keys(WRITE_VERBS) as PillarWriteTool[]) {
      for (const verb of WRITE_VERBS[tool]) {
        expect(
          writeRefusal(tool, verb, { cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: '1' } }),
          `${tool} ${verb}`,
        ).toBeNull()
      }
    }
    // …and for the flag-gated one.
    expect(
      writeRefusal('trddgrep', 'index-verify', {
        cwd: '/somewhere/else', root, flags: ['--repair'], env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: '1' },
      }),
    ).toBeNull()
  })

  it('a non-write verb is never refused, whatever the cwd', () => {
    for (const verb of ['board', 'next', 'why', 'unblocks', 'roots', 'show', 'lint', 'validate', 'doctor', 'env', 'help']) {
      expect(writeRefusal('trddgrep', verb, { cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } }), verb).toBeNull()
    }
    expect(writeRefusal('prrdgrep', 'list', { cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })).toBeNull()
    expect(writeRefusal('specgrep', 'show', { cwd: '/somewhere/else', root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })).toBeNull()
  })

  it('a sibling directory sharing the root as a PREFIX (not a path segment) is refused', () => {
    // Regression for the `cwd.startsWith(root)` bug without the trailing path.sep: without
    // it, `/repo/checkout-other` would satisfy the prefix check and be treated as inside.
    const msg = writeRefusal('trddgrep', 'edit', { cwd: `${root}-other`, root, env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined } })
    expect(msg).not.toBeNull()
    expect(isPathInsideCheckout(`${root}-other`, root)).toBe(false)
    expect(isPathInsideCheckout(path.join(root, 'scripts'), root)).toBe(true)
  })

  it('a LINKED WORKTREE of this repo is INSIDE — the same git common dir (ai-maestro#169)', () => {
    // The cwd-prefix heuristic alone reads a worktree as a stranger, because the worktree
    // lives OUTSIDE the main checkout. It is the SAME repository, and the repo uses it —
    // refusing every write there would revoke the write verbs from a live workflow.
    const common = '/repo/checkout/.git'
    const msg = writeRefusal('trddgrep', 'set', {
      cwd: '/private/tmp/wt-probe',
      root: '/repo/checkout',
      gitCommonDir: common,
      cwdGitCommonDir: common,
      env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })
    expect(msg).toBeNull()
  })

  it('a DIFFERENT repository is still refused, even with a git identity', () => {
    // `edit` — not `set` — because this test is about the GIT answer, and a verb that
    // the neuter removes from the list would make this test pass (or fail) for the
    // wrong reason: ungated means "no refusal at all", which is not what this test is
    // about. `edit` is in the list in every version of the gate.
    const msg = writeRefusal('trddgrep', 'edit', {
      cwd: '/somewhere/else',
      root: '/repo/checkout',
      gitCommonDir: '/repo/checkout/.git',
      cwdGitCommonDir: '/somewhere/else/.git',
      env: { ...process.env, AIM_PILLAR_ALLOW_WRITE: undefined },
    })
    expect(msg).not.toBeNull()
  })
})

describe('the CLIs enforce the gate as a subprocess (spawns THIS checkout, not any other)', () => {
  vi.setConfig({ testTimeout: 60_000 })

  let fakeHome: string
  let outsideCwd: string
  let fixtureRoot: string

  const PRRD_FIXTURE = [
    '---',
    'project-id: fixture',
    '---',
    '',
    '# Project rules',
    '',
    '## GOLDEN rules',
    '',
    '- **G1.1** — golden rule one.',
    '',
    '---',
    '',
    '## SILVER rules',
    '',
    '- **S2.1** — the silver rule under test.',
    '',
    '---',
    '',
  ].join('\n')

  const SPEC_FIXTURE = [
    '---',
    'spec-version: 1.0.0',
    '---',
    '',
    '`3P-AAA-01` **first** — the first clause.',
    '',
  ].join('\n')

  const trddDesignDir = () => path.join(fixtureRoot, 'trdd', 'design')
  const trddCardPath = () =>
    path.join(trddDesignDir(), 'tasks', 'TRDD-20260101_000000+0100-ZZWRTGT1-write-gate-probe.md')
  /**
   * The card's CURRENT path — by ID, not by the name it had when it was seeded.
   *
   * A `set title` write RENAMES the file (the slug follows the title, ai-maestro#171),
   * so the seeded path is stale the moment a title is written. Looking the card up by
   * its id finds it wherever the rename put it.
   */
  const trddCardPathById = (): string => {
    const dir = path.join(trddDesignDir(), 'tasks')
    const found = fs.readdirSync(dir).filter((f) => f.includes('ZZWRTGT1'))
    expect(found, 'the probe card must exist').toHaveLength(1)
    return path.join(dir, found[0])
  }
  const prrdDesignDir = () => path.join(fixtureRoot, 'prrd', 'design')
  const prrdFile = () => path.join(prrdDesignDir(), 'requirements', 'PRRD.md')
  const specDesignDir = () => path.join(fixtureRoot, 'spec', 'design')
  const specFile = () => path.join(specDesignDir(), 'specs', 'x-spec.md')

  function seedTrddCard() {
    for (const zone of ['proposals', 'tasks', 'archived']) {
      fs.mkdirSync(path.join(trddDesignDir(), zone), { recursive: true })
    }
    fs.writeFileSync(
      trddCardPath(),
      [
        '---',
        'trdd-id: ZZWRTGT1',
        'title: write gate probe',
        'column: dev',
        'created: 2026-01-01T00:00:00+0100',
        'updated: 2026-01-01T00:00:00+0100',
        'blocked-by: []',
        '---',
        '',
        '# write gate probe',
        '',
        'body line',
        '',
        '## Acceptance',
        '',
        '- [ ] first box',
        '- [ ] second box',
        '',
        '## Approval log',
        '',
      ].join('\n'),
      'utf-8',
    )
  }

  beforeEach(() => {
    fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'wgate-home-'))
    outsideCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'wgate-outside-'))
    fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wgate-fixture-'))
    fs.mkdirSync(path.join(prrdDesignDir(), 'requirements'), { recursive: true })
    fs.mkdirSync(path.join(specDesignDir(), 'specs'), { recursive: true })
    fs.writeFileSync(prrdFile(), PRRD_FIXTURE, 'utf-8')
    fs.writeFileSync(specFile(), SPEC_FIXTURE, 'utf-8')
    seedTrddCard()
  })
  afterEach(() => {
    fs.rmSync(fakeHome, { recursive: true, force: true })
    fs.rmSync(outsideCwd, { recursive: true, force: true })
    fs.rmSync(fixtureRoot, { recursive: true, force: true })
  })

  /**
   * `cwd` is the caller's PWD (kept outside the checkout for the refusal half of this
   * suite) — never confused with `--design-dir`, which points at the throwaway corpus
   * fixture and may be anywhere.
   *
   * The loader is an ABSOLUTE `file://` URL into THIS checkout's own `node_modules`, and
   * `TSX_TSCONFIG_PATH` pins the `@/…` alias to THIS checkout's `tsconfig.json` — a bare
   * `--import tsx` resolves relative to `cwd`, so from `outsideCwd` it would fail before
   * the gate ever ran, and without the pinned tsconfig `@/lib/...` could resolve to a
   * DIFFERENT (ungated) copy of `cli.ts` on the machine and pass vacuously.
   */
  function runCli(
    tool: string,
    args: string[],
    cwd: string,
    extraEnv: Record<string, string> = {},
  ): { status: number; stdout: string; stderr: string } {
    const { AIM_PILLAR_ALLOW_WRITE, ...cleanEnv } = process.env
    const r = spawnSync(
      process.execPath,
      ['--import', LOADER_URL, path.join(CHECKOUT_ROOT, 'scripts', `${tool}.mjs`), ...args],
      {
        cwd,
        encoding: 'utf-8',
        env: { ...cleanEnv, HOME: fakeHome, TSX_TSCONFIG_PATH: TSCONFIG_PATH, NO_COLOR: '1', AID_AUTH: '', ...extraEnv },
      },
    )
    return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
  }

  /**
   * A checksum over the WHOLE corpus tree — the fixture, not just the target card.
   *
   * `sha256` of one file would miss a verb that created a NEW card (`new`) or moved one
   * to another zone (`move`): the target's own path would simply be gone, and a checksum
   * of a file that no longer exists cannot be compared. The tree digest answers the
   * question that matters: did the refusal leave the corpus byte-identical?
   */
  function corpusDigest(dir: string): string {
    const out: string[] = []
    const walk = (d: string) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const p = path.join(d, entry.name)
        if (entry.isDirectory()) walk(p)
        else out.push(`${path.relative(dir, p)} ${sha256(p)}`)
      }
    }
    walk(dir)
    return createHash('sha256').update(out.join('\n')).digest('hex')
  }

  describe('refused from OUTSIDE the checkout — exit 2, refusal on stderr, corpus untouched', () => {
    it('trddgrep edit', () => {
      const before = sha256(trddCardPath())
      const r = runCli(
        'trddgrep',
        ['edit', 'ZZWRTGT1', '--at-line', '12', '--expect', 'body line', '--replace', 'CHANGED', '--design-dir', trddDesignDir()],
        outsideCwd,
      )
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'edit' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(sha256(trddCardPath())).toBe(before)
    })

    it('trddgrep fix <id>', () => {
      const before = sha256(trddCardPath())
      const r = runCli('trddgrep', ['fix', 'ZZWRTGT1', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'fix' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(sha256(trddCardPath())).toBe(before)
    })

    it('prrdgrep add', () => {
      const before = sha256(prrdFile())
      const r = runCli('prrdgrep', ['add', 'silver', 'a new rule', '--design-dir', prrdDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'add' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(sha256(prrdFile())).toBe(before)
    })

    it('specgrep edit', () => {
      const before = sha256(specFile())
      const r = runCli(
        'specgrep',
        [
          'edit',
          '3P-AAA-01',
          '--expect',
          '`3P-AAA-01` **first** — the first clause.',
          '--replace',
          '`3P-AAA-01` **first** — CHANGED.',
          '--design-dir',
          specDesignDir(),
        ],
        outsideCwd,
      )
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'edit' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(sha256(specFile())).toBe(before)
    })

    // ---- ai-maestro#169: the five verbs that were UNGATED, plus `archive`. ----
    //
    // Each one is asserted on BOTH halves: the exit code AND the corpus digest. A
    // refusal that still mutated something is a FAILURE, not a pass — and the digest is
    // over the whole tree, so a verb that created a card or moved one to another zone
    // cannot hide behind a checksum of a file that no longer exists.

    it('trddgrep set — was ungated, wrote an arbitrary frontmatter field', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli('trddgrep', ['set', 'ZZWRTGT1', 'title', 'NEWTITLE', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'set' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep append — was ungated, appended a line to a named section', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli(
        'trddgrep',
        ['append', 'ZZWRTGT1', '## Approval log', '- a line from outside', '--design-dir', trddDesignDir()],
        outsideCwd,
      )
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'append' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep check-box — was ungated, ticked an acceptance box', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli('trddgrep', ['check-box', 'ZZWRTGT1', '1', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'check-box' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep move — was ungated, relocated a card between lifecycle folders', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli('trddgrep', ['move', 'ZZWRTGT1', 'todo', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'move' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep new — was ungated, minted a card', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli(
        'trddgrep',
        ['new', '--title', 'minted from outside', '--task-type', 'infra', '--author', 'user', '--design-dir', trddDesignDir()],
        outsideCwd,
      )
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'new' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep archive — the irreversible terminal move', () => {
      const before = corpusDigest(trddDesignDir())
      const r = runCli('trddgrep', ['archive', 'ZZWRTGT1', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'archive' rewrites the corpus and is disabled outside the ai-maestro checkout")
      expect(corpusDigest(trddDesignDir())).toBe(before)
    })

    it('trddgrep index-verify --repair — rewrites the derived index, so it is gated', () => {
      const r = runCli('trddgrep', ['index-verify', '--repair', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.status).toBe(2)
      expect(r.stderr).toContain("'index-verify --repair' rewrites the index and is disabled outside the ai-maestro checkout")
    })

    it('trddgrep index-verify WITHOUT --repair is a read and is never refused', () => {
      const r = runCli('trddgrep', ['index-verify', '--design-dir', trddDesignDir()], outsideCwd)
      expect(r.stderr).not.toContain('disabled outside the ai-maestro checkout')
    })
  })

  describe('allowed from cwd = the checkout root, against a /tmp corpus — the write LANDS', () => {
    it('trddgrep edit', () => {
      const r = runCli(
        'trddgrep',
        ['edit', 'ZZWRTGT1', '--at-line', '12', '--expect', 'body line', '--replace', 'CHANGED', '--design-dir', trddDesignDir()],
        CHECKOUT_ROOT,
      )
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(trddCardPath(), 'utf-8')).toContain('CHANGED')
    })

    it('prrdgrep add silver "<text>"', () => {
      const r = runCli(
        'prrdgrep',
        ['add', 'silver', 'a new rule', '--design-dir', prrdDesignDir()],
        CHECKOUT_ROOT,
      )
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(prrdFile(), 'utf-8')).toContain('a new rule')
    })

    it('specgrep edit', () => {
      const r = runCli(
        'specgrep',
        [
          'edit',
          '3P-AAA-01',
          '--expect',
          '`3P-AAA-01` **first** — the first clause.',
          '--replace',
          '`3P-AAA-01` **first** — CHANGED.',
          '--design-dir',
          specDesignDir(),
        ],
        CHECKOUT_ROOT,
      )
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(specFile(), 'utf-8')).toContain('CHANGED')
    })

    // ---- ai-maestro#169: the newly gated verbs must still WORK inside the checkout. ----
    //
    // A gate that refuses everything is a gate nobody can work around, and the point of
    // the escape hatch is that the ordinary path needs none.

    it('trddgrep set', () => {
      const r = runCli('trddgrep', ['set', 'ZZWRTGT1', 'title', 'A NEW TITLE', '--design-dir', trddDesignDir()], CHECKOUT_ROOT)
      expect(r.status, r.stderr).toBe(0)
      // A TITLE write RENAMES the card's file (the slug follows the title —
      // ai-maestro#171), so the file is found by its ID, not by the path it had
      // before the write. Asserting on the old path would fail for a reason that has
      // nothing to do with the gate.
      expect(fs.readFileSync(trddCardPathById(), 'utf-8')).toContain('title: A NEW TITLE')
    })

    it('trddgrep append', () => {
      const r = runCli(
        'trddgrep',
        ['append', 'ZZWRTGT1', '## Approval log', '- an approval line', '--design-dir', trddDesignDir()],
        CHECKOUT_ROOT,
      )
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(trddCardPath(), 'utf-8')).toContain('- an approval line')
    })

    it('trddgrep check-box', () => {
      const r = runCli('trddgrep', ['check-box', 'ZZWRTGT1', '1', '--design-dir', trddDesignDir()], CHECKOUT_ROOT)
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(trddCardPath(), 'utf-8')).toContain('- [x] first box')
    })

    it('trddgrep move — the column edit AND the zone git mv, as ONE operation', () => {
      // The atomicity the fact names: the verb does both halves together, and gating it
      // must not change that. The card ends in tasks/ with the new column, not in one
      // place with the other.
      const r = runCli('trddgrep', ['move', 'ZZWRTGT1', 'todo', '--design-dir', trddDesignDir()], CHECKOUT_ROOT)
      expect(r.status, r.stderr).toBe(0)
      const text = fs.readFileSync(trddCardPath(), 'utf-8')
      expect(text).toMatch(/^column: todo$/m)
      expect(fs.existsSync(trddCardPath())).toBe(true)
    })

    it('trddgrep new', () => {
      const r = runCli(
        'trddgrep',
        ['new', '--title', 'minted inside', '--task-type', 'infra', '--author', 'user', '--design-dir', trddDesignDir()],
        CHECKOUT_ROOT,
      )
      expect(r.status, r.stderr).toBe(0)
      const minted = fs.readdirSync(path.join(trddDesignDir(), 'tasks')).filter((f) => f.includes('minted-inside'))
      expect(minted).toHaveLength(1)
    })
  })

  describe('AIM_PILLAR_ALLOW_WRITE=1 lifts EVERY gated verb from outside', () => {
    it('lifts trddgrep set — the escape hatch is not per-verb', () => {
      const r = runCli(
        'trddgrep',
        ['set', 'ZZWRTGT1', 'title', 'ALLOWED TITLE', '--design-dir', trddDesignDir()],
        outsideCwd,
        { AIM_PILLAR_ALLOW_WRITE: '1' },
      )
      expect(r.stderr).not.toContain('disabled outside the ai-maestro checkout')
      expect(r.status, r.stderr).toBe(0)
      expect(fs.readFileSync(trddCardPathById(), 'utf-8')).toContain('title: ALLOWED TITLE')
    })

    it('lifts trddgrep new', () => {
      const r = runCli(
        'trddgrep',
        ['new', '--title', 'minted with the hatch', '--task-type', 'infra', '--author', 'user', '--design-dir', trddDesignDir()],
        outsideCwd,
        { AIM_PILLAR_ALLOW_WRITE: '1' },
      )
      expect(r.stderr).not.toContain('disabled outside the ai-maestro checkout')
      expect(r.status, r.stderr).toBe(0)
      const minted = fs.readdirSync(path.join(trddDesignDir(), 'tasks')).filter((f) => f.includes('minted-with-the-hatch'))
      expect(minted).toHaveLength(1)
    })

    it('lifts trddgrep move', () => {
      const r = runCli(
        'trddgrep',
        ['move', 'ZZWRTGT1', 'todo', '--design-dir', trddDesignDir()],
        outsideCwd,
        { AIM_PILLAR_ALLOW_WRITE: '1' },
      )
      expect(r.stderr).not.toContain('disabled outside the ai-maestro checkout')
      expect(r.status, r.stderr).toBe(0)
    })

    it('lifts prrdgrep add', () => {
      const r = runCli(
        'prrdgrep',
        ['add', 'silver', 'a new rule', '--design-dir', prrdDesignDir()],
        outsideCwd,
        { AIM_PILLAR_ALLOW_WRITE: '1' },
      )
      expect(r.stderr).not.toContain('disabled outside the ai-maestro checkout')
    })
  })

  it('a SEARCH pattern containing the word "edit" is not misread as the verb, even from outside', () => {
    const r = runCli('trddgrep', ['--design-dir', trddDesignDir(), 'edit the rotator'], outsideCwd)
    expect(r.stderr).not.toContain('rewrites the corpus and is disabled')
  })

  // A generous timeout of its OWN: this test spawns the real CLI TWELVE times (six read
  // verbs, inside and outside), each one paying the full tsx + corpus-walk startup. The
  // file-level 60 s budget is not enough for twelve sequential spawns, and a test that
  // times out for TIME reasons is indistinguishable from one that fails for the reason it
  // exists — which is exactly the defect this repo's own lessons warn about.
  it('the READ verbs are never refused, inside or outside', { timeout: 180_000 }, () => {
    for (const verb of ['board', 'next', 'roots', 'lint', 'validate', 'env']) {
      const outside = runCli('trddgrep', [verb, '--design-dir', trddDesignDir()], outsideCwd)
      expect(outside.stderr, `${verb} from outside`).not.toContain('disabled outside the ai-maestro checkout')
      const inside = runCli('trddgrep', [verb, '--design-dir', trddDesignDir()], CHECKOUT_ROOT)
      expect(inside.stderr, `${verb} from inside`).not.toContain('disabled outside the ai-maestro checkout')
    }
  })
})
