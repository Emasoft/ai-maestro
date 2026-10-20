/**
 * ai-maestro#171 — `trddgrep set <id> title …` must RENAME the card's file to carry the
 * new title's slug.
 *
 * THE BUG. The create path derives a card's filename slug from its title
 * (`lib/trdd-create.ts` → `trddSlugFromTitle`), so the name and the title say the same
 * thing. `set <id> title …` rewrote the frontmatter and left the OLD slug in the file
 * name, so every card whose title had ever been changed carried a filename that
 * described a title it no longer had. Nothing detected it: the id is extracted
 * POSITIONALLY from the filename (`TRDD_V2_FILENAME_RE`), so the card stayed reachable,
 * and no lint rule ties the slug to the title, so the doctor stayed quiet.
 *
 * WHAT IS PINNED HERE, through the REAL CLI (the exit code and the on-disk layout are
 * contracts of the binary — nothing that imports the library can observe either):
 *
 *   1. the file is renamed, keeping its stamp and id EXACTLY and re-deriving only the
 *      slug tail from the new title;
 *   2. the card is still findable by its id after the rename;
 *   3. a NON-title `set` renames nothing;
 *   4. a colliding target name is REFUSED and nothing changes;
 *   5. a card in `archived/` still refuses `set` outright — the rename must not become
 *      a way around the immutability gate;
 *   6. the rename goes through `git mv`, so the history follows the card.
 *
 * CONTAINMENT: `$HOME` is redirected per spawn, exactly as in the sibling CLI suite —
 * the index-backed subcommands resolve state under `homedir()`, and a subprocess never
 * sees a `vi.mock`.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// Spawns the real CLI (one process per case); at vitest's 5_000 default this times out
// under full-suite CPU load — the same reason its sibling raises the limit.
vi.setConfig({ testTimeout: 60_000 })

import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync, execFileSync } from 'child_process'

const REPO = process.cwd()
let root: string
let design: string
let fakeHome: string

function cliWith(extraEnv: Record<string, string>, ...args: string[]): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(
    process.execPath,
    ['--import', 'tsx', path.join('scripts', 'trddgrep.mjs'), ...args, '--design-dir', design],
    {
      cwd: REPO,
      encoding: 'utf-8',
      env: { ...process.env, TRDD_DEBUG: '', NO_COLOR: '1', HOME: fakeHome, AID_AUTH: '', USER: 'os-login-sentinel', ...extraEnv },
    },
  )
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}
const cli = (...args: string[]) => cliWith({}, ...args)

const git = (...a: string[]) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf-8' })

/** The single card in a zone, or '' — the tests never hardcode a minted id. */
function only(zone: string): string {
  const dir = path.join(design, zone)
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('TRDD-')) : []
  return files.length === 1 ? path.join(dir, files[0]) : ''
}
const idOf = (file: string) => {
  const base = path.basename(file)
  // v2: `TRDD-<stamp>-<id8>-<slug>.md` — strip the stamp, take the id.
  const v2 = base.match(/^TRDD-\d{8}_\d{6}[+-]\d{4}-([A-Za-z0-9]{8})-/)
  if (v2) return v2[1].toUpperCase()
  // v1: `TRDD-<id8>[-<uuid>]-<slug>.md` — no stamp.
  const v1 = base.match(/^TRDD-([0-9a-f]{8})(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?-/i)
  return v1 ? v1[1].toUpperCase() : ''
}

/** The stamp + id prefix of a name — the part a rename must preserve VERBATIM. */
const prefixOf = (file: string) => path.basename(file).replace(/^((?:TRDD-\d{8}_\d{6}[+-]\d{4}-)[A-Za-z0-9]{8}-).*\.md$/, '$1')

/** A hand-written card, so the test controls the EXACT name the rename must transform. */
function writeCard(
  zone: 'tasks' | 'archived',
  id: string,
  name: string,
  title: string,
  column: string,
  h1?: string,
): string {
  const dir = path.join(design, zone)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, name)
  fs.writeFileSync(
    file,
    [
      '---',
      `trdd-id: ${id}`,
      `title: ${title}`,
      `column: ${column}`,
      `status: ${zone === 'archived' ? 'archived' : 'tasked'}`,
      'created: 2026-01-01T00:00:00+0100',
      'updated: 2026-01-01T00:00:00+0100',
      'created-by: main-agent@fixture-project',
      'current-owner: main-agent@fixture-project',
      'task-type: infra',
      '---',
      '',
      h1 ?? `# ${id} — body`,
      '',
      '## Acceptance',
      '- [x] the one promise',
      '',
      '## Approval log',
      '',
    ].join('\n'),
    'utf-8',
  )
  return file
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'trddgrep-rename-'))
  design = path.join(root, 'design')
  fakeHome = path.join(root, 'home')
  fs.mkdirSync(fakeHome)
  for (const z of ['proposals', 'tasks', 'archived']) {
    fs.mkdirSync(path.join(design, z), { recursive: true })
  }
  fs.mkdirSync(path.join(design, 'requirements'), { recursive: true })
  fs.writeFileSync(path.join(design, 'requirements', 'PRRD.md'), '---\nproject-id: fixture-project\n---\n\n# PRRD\n')
  git('init', '-q', '.')
  git('config', 'user.email', 't@example.invalid')
  git('config', 'user.name', 'test')
})
afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

describe('trddgrep set title renames the card (ai-maestro#171)', () => {
  it('renames the file to the new title\'s slug, keeping the stamp and id verbatim', () => {
    const before = writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('set', 'AAAABBBB', 'title', 'A completely different title')
    expect(r.status).toBe(0)

    // The old name is GONE, and the new one carries the title's slug.
    expect(fs.existsSync(before)).toBe(false)
    const after = only('tasks')
    expect(path.basename(after)).toBe('TRDD-20260101_120000+0200-AAAABBBB-a-completely-different-title.md')

    // The identifying part — stamp AND id — is preserved EXACTLY; only the slug tail moved.
    expect(prefixOf(after)).toBe(prefixOf(before))
    expect(idOf(after)).toBe('AAAABBBB')

    // The frontmatter title is what the slug now says.
    expect(fs.readFileSync(after, 'utf-8')).toMatch(/^title: A completely different title$/m)
  })


  it('the BODY H1 follows the new title — the three statements of the title are one unit', () => {
    // The create path mints the body's first line as `# <title>`, so the filename's
    // slug, the frontmatter's `title:` and the body's H1 are three statements of the
    // same thing. Updating two of the three leaves the card saying two different
    // things — and the H1 is what a reader actually SEES.
    writeCard(
      'tasks', 'AAAABBBB',
      'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md',
      'The Original Title Here', 'dev',
      '# The Original Title Here',
    )
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('set', 'AAAABBBB', 'title', 'A Completely New Title')
    expect(r.status).toBe(0)
    const after = only('tasks')
    expect(path.basename(after)).toBe('TRDD-20260101_120000+0200-AAAABBBB-a-completely-new-title.md')
    const text = fs.readFileSync(after, 'utf-8')
    expect(text).toMatch(/^title: A Completely New Title$/m)
    expect(text).toMatch(/^# A Completely New Title$/m)
    expect(text).not.toMatch(/The Original Title Here/)
  })

  it("an author's own PROSE heading is left alone — it is not a mirror of the title", () => {
    // 259 of the live corpus carry an H1 that is NOT `# <title>` (40 of them prefix the
    // id, the rest are a sentence the author wrote). Rewriting those would destroy prose
    // on a title change, so only the create path's exact shape is synced.
    writeCard(
      'tasks', 'AAAABBBB',
      'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md',
      'The Original Title Here', 'dev',
      '# TRDD-AAAABBBB — the author wrote this heading themselves',
    )
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('set', 'AAAABBBB', 'title', 'A Completely New Title')
    expect(r.status).toBe(0)
    const text = fs.readFileSync(only('tasks'), 'utf-8')
    expect(text).toMatch(/^# TRDD-AAAABBBB — the author wrote this heading themselves$/m)
    expect(text).toMatch(/^title: A Completely New Title$/m)
  })

  it('a v1-era card (no stamp) renames while keeping its v1 name SHAPE', () => {
    // The v1 filename shape is `TRDD-<id8>[-<uuid>]-<slug>.md` — there is no stamp, so
    // the prefix/slug boundary is genuinely ambiguous (the id8 and the slug are both
    // dash-separated) and the v1 branch of the splitter is what has to get it right.
    // The card must keep its v1-era SHAPE: renaming it into a v2 shape would teach
    // readers a second dialect and would change its id segment.
    writeCard(
      'tasks', 'A1B2C3D4',
      'TRDD-a1b2c3d4-the-original-slug-here.md',
      'the original slug here', 'dev',
      '# the original slug here',
    )
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('set', 'A1B2C3D4', 'title', 'A Completely New Title')
    expect(r.status).toBe(0)
    const after = only('tasks')
    expect(path.basename(after)).toBe('TRDD-a1b2c3d4-a-completely-new-title.md')
    // The id segment is unchanged — VERBATIM, in the card's own lowercase v1 spelling —
    // and the card is still reachable by it.
    expect(path.basename(after)).toMatch(/^TRDD-a1b2c3d4-/)
    expect(idOf(after)).toBe('A1B2C3D4')
    const shown = cli('show', 'A1B2C3D4')
    expect(shown.status).toBe(0)
    expect(shown.stdout).toMatch(/a-completely-new-title/)
  })
  it('the card is still found by its id after the rename', () => {
    writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')
    expect(cli('set', 'AAAABBBB', 'title', 'A completely different title').status).toBe(0)

    const shown = cli('show', 'AAAABBBB')
    expect(shown.status).toBe(0)
    expect(shown.stdout).toMatch(/AAAABBBB/)
    expect(shown.stdout).toMatch(/a-completely-different-title/)
  })

  it('the rename is staged as a RENAME by git, so the history follows the card', () => {
    writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')
    expect(cli('set', 'AAAABBBB', 'title', 'A completely different title').status).toBe(0)

    // `git mv` renames the INDEX ENTRY; the content edit lands in the working tree only,
    // so the staged diff must name the NEW path (and the old one as a deletion) — a
    // missing re-stage would leave the index carrying a rename with none of the edit.
    const staged = git('diff', '--cached', '--name-status')
    // `R` — git recognises it as a RENAME, not a delete plus an add, so the card's
    // history follows it.
    expect(staged).toMatch(/^R\d+\s/m)
    expect(staged).toMatch(/the-original-slug-here/)
    expect(staged).toMatch(/a-completely-different-title/)
  })

  it('the CLI prints the NEW path', () => {
    writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')
    const r = cli('set', 'AAAABBBB', 'title', 'A completely different title')
    expect(r.status).toBe(0)
    expect(r.stdout).toMatch(/a-completely-different-title\.md/)
    expect(r.stdout).not.toMatch(/the-original-slug-here\.md/)
    // The printed path is the path that EXISTS — a print of the new name while the card
    // still sits under the old one would be a lie the reader cannot check without `ls`.
    // The CLI prints it RELATIVE to its cwd, so the check is on the basename: the printed
    // file name must be the one on disk in the corpus.
    const printed = r.stdout
      .split('\n')
      .map((l) => l.replace(/\u001b\[[0-9;]*m/g, '').trim())
      .find((l) => l.endsWith('.md'))
    expect(printed).toBeTruthy()
    expect(path.basename(printed!)).toBe(path.basename(only('tasks')))
    expect(fs.existsSync(path.join(design, 'tasks', path.basename(printed!)))).toBe(true)
  })

  it('a NON-title set renames nothing', () => {
    const before = writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('set', 'AAAABBBB', 'severity', 'high')
    expect(r.status).toBe(0)
    expect(only('tasks')).toBe(before)
    expect(path.basename(before)).toBe('TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md')
  })

  it('a colliding target name is REFUSED and nothing changes', () => {
    const card = writeCard('tasks', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-0-original.md', 'the original slug here', 'dev')
    // A DIFFERENT card already sitting on the name the new title would derive. The slug
    // carries the title only — the id is not part of it — so this collision is reachable.
    const decoy = writeCard('tasks', 'DDDDDDDD', 'TRDD-20260101_120000+0200-AAAABBBB-a-completely-different-title.md', 'a decoy', 'dev')
    git('add', '-A')
    git('commit', '-qm', 'seed')
    const decoyBefore = fs.readFileSync(decoy, 'utf-8')
    const cardBefore = fs.readFileSync(card, 'utf-8')

    const r = cli('set', 'AAAABBBB', 'title', 'A completely different title')
    expect(r.status).toBe(2)
    expect(r.stderr).toMatch(/already exists/)
    // NEITHER file changed, and the card kept its old name.
    expect(fs.readFileSync(decoy, 'utf-8')).toBe(decoyBefore)
    expect(fs.readFileSync(card, 'utf-8')).toBe(cardBefore)
    expect(fs.existsSync(card)).toBe(true)
  })

  it('a card in archived/ still refuses `set` outright — the rename is not a way around it', () => {
    const file = writeCard('archived', 'AAAABBBB', 'TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md', 'the original slug here', 'complete')
    git('add', '-A')
    git('commit', '-qm', 'seed')
    const before = fs.readFileSync(file, 'utf-8')

    const r = cli('set', 'AAAABBBB', 'title', 'A completely different title')
    expect(r.status).toBe(2)
    expect(r.stderr).toMatch(/archived cards are immutable/)
    // Byte-identical, and still under its OLD name — nothing was renamed.
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
    expect(path.basename(file)).toBe('TRDD-20260101_120000+0200-AAAABBBB-the-original-slug-here.md')
  })
})
