/**
 * ai-maestro#181 — a card archived with `approved: false` can never be corrected.
 *
 * THE DEFECT. `trddgrep move <id> complete --approver <title>` records the ruling in the
 * card's Approval log ("— COMPLETE by user.") but never writes the approval RECORD
 * (`approved:` / `approval-judge:` / `approval-datetime:`). `approved: true` was written by
 * exactly ONE path in the whole store — `promoteTrdd` — and neither `advanceColumn` nor
 * `archiveTrdd`, the two verbs a `move` to a terminal column reaches, wrote it. So a card
 * whose approver DID rule kept saying `approved: false`; and once the card was archived,
 * the archived-card immutability guard refused every later write, so the contradiction was
 * frozen in and no verb could ever repair it. The doctor then reported
 * `APPROVAL-UNAPPROVED-IN-WORK-ZONE` on a card whose approver had in fact ruled.
 *
 * WHAT IS PINNED HERE, through the REAL CLI (the exit code and the on-disk card are
 * contracts of the binary — nothing that imports the library can observe either):
 *
 *   1. a move that NAMES an approver writes the whole record — `approved: true`, the
 *      judge, and the datetime — on the card it moves, INCLUDING when the move archives
 *      the card (the record must land BEFORE the archive freeze);
 *   2. a move that names NOBODY leaves `approved:` exactly as it was — the trigger is the
 *      PRESENCE of the `--approver` flag, never the destination column. A card that
 *      already carries an approval keeps its own judge and date;
 *   3. the archived-card immutability guard still refuses every OTHER field on an
 *      archived card — the fix does not become a way around the freeze.
 *
 * CONTAINMENT: `$HOME` is redirected per spawn, exactly as in the sibling CLI suites —
 * the index-backed subcommands resolve state under `homedir()`, and a subprocess never
 * sees a `vi.mock`.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// Spawns the real CLI (one process per case); at vitest's 5_000 default this times out
// under full-suite CPU load — the same reason its siblings raise the limit.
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
  const m = path.basename(file).match(/^TRDD-\d{8}_\d{6}[+-]\d{4}-([A-Za-z0-9]{8})-/)
  return m ? m[1].toUpperCase() : ''
}

/**
 * A card in `tasks/`, hand-written so the test controls the EXACT approval state it
 * starts from. `approved` is `undefined` (no field at all) unless given.
 */
function writeCard(
  zone: 'tasks' | 'archived',
  id: string,
  name: string,
  column: string,
  opts: { approved?: string; judge?: string; datetime?: string; checked?: boolean } = {},
): string {
  const dir = path.join(design, zone)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, name)
  const lines = [
    '---',
    `trdd-id: ${id}`,
    'title: an approval-record fixture',
    `column: ${column}`,
    `status: ${zone === 'archived' ? 'archived' : 'tasked'}`,
    'created: 2026-01-01T00:00:00+0100',
    'updated: 2026-01-01T00:00:00+0100',
    'created-by: main-agent@fixture-project',
    'current-owner: main-agent@fixture-project',
    'task-type: infra',
    'min-approval-requirement: user',
    'scope: project',
    'project-id: fixture-project',
  ]
  if (opts.approved !== undefined) lines.push(`approved: ${opts.approved}`)
  if (opts.judge !== undefined) lines.push(`approval-judge: ${opts.judge}`)
  if (opts.datetime !== undefined) lines.push(`approval-datetime: ${opts.datetime}`)
  lines.push(
    '---',
    '',
    '# an approval-record fixture',
    '',
    '## Acceptance',
    opts.checked === false ? '- [ ] the one promise' : '- [x] the one promise',
    '',
    '## Approval log',
    '',
  )
  fs.writeFileSync(file, lines.join('\n'), 'utf-8')
  return file
}

/** The 1-based line number of the card's H1 — computed, so a fixture that grows a
 * frontmatter field does not silently point the raw-edit verb at another line. */
function h1Line(file: string): number {
  const lines = fs.readFileSync(file, 'utf-8').split('\n')
  const i = lines.findIndex((l) => l.startsWith('# an approval-record fixture'))
  if (i < 0) throw new Error('no H1 in ' + file)
  return i + 1
}
/** The frontmatter field, or null when the card carries no such field. */
function field(file: string, name: string): string | null {
  const text = fs.readFileSync(file, 'utf-8')
  const m = text.match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'm'))
  return m ? m[1].trim() : null
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-181-'))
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

describe('a move that NAMES an approver writes the approval record (ai-maestro#181)', () => {
  it('writes approved/judge/datetime on a card moved to a TERMINAL column and archived', () => {
    // A proposal awaiting a `user` ruling — exactly the shape the defect report used:
    // minted with a `user` floor, so it sits in proposals/ with `approved: false`.
    const minted = cli('new', '--title', 'a card awaiting a user ruling', '--task-type', 'infra',
      '--author', 'main-agent@fixture-project', '--min-approval', 'user', '--authority', 'none',
      '--body', '## Acceptance' + '\n' + '- [x] the one promise')
    expect(minted.status, minted.stdout + minted.stderr).toBe(0)
    const id = idOf(only('proposals'))
    expect(id).not.toBe('')
    expect(field(only('proposals'), 'approved')).toBe('false')

    const r = cli('move', id, 'complete', '--approver', 'user', '--reason', 'the approver ruled')
    expect(r.status, r.stdout + r.stderr).toBe(0)

    // The card is ARCHIVED — this is the freeze the defect report says trapped it.
    const archived = only('archived')
    expect(archived).not.toBe('')
    expect(field(archived, 'column')).toBe('complete')

    // The record is there, and it is a WHOLE record: an approval nobody can attribute is
    // a broken record (the doctor's APPROVAL-NO-JUDGE rule), and a record with no datetime
    // says the ruling happened at no particular moment.
    expect(field(archived, 'approved')).toBe('true')
    expect(field(archived, 'approval-judge')).toBe('user')
    expect(field(archived, 'approval-datetime')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{4}$/)

    // The judge's identity is the CANONICAL spelling — `user` is the top rung of the
    // authority ladder; the deprecated `maestro` alias is never written.
    expect(field(archived, 'approval-judge')).not.toBe('maestro')
  })

  it('writes the record on an IN-PLACE advance too, not only on an archive', () => {
    const file = writeCard('tasks', 'INPLACE1', 'TRDD-20260101_000000+0100-INPLACE1-inplace.md', 'dev', { approved: 'false' })
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('move', 'INPLACE1', 'testing', '--approver', 'user')
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(field(file, 'approved')).toBe('true')
    expect(field(file, 'approval-judge')).toBe('user')
    expect(field(file, 'approval-datetime')).not.toBeNull()
  })
})

describe('a move that names NOBODY leaves the approval record alone (ai-maestro#181)', () => {
  it('leaves approved: false UNCHANGED on a card moved to a terminal column', () => {
    // The load-bearing half of the card's own risk note: "the risk is a move that DID NOT
    // have an approver now claiming one — so the 'without --approver' test above is
    // load-bearing, and the guard must be the presence of the flag, not the column being
    // moved to."
    const minted = cli('new', '--title', 'a card moved without an approver', '--task-type', 'infra',
      '--author', 'main-agent@fixture-project', '--min-approval', 'user', '--authority', 'none',
      '--body', '## Acceptance' + '\n' + '- [x] the one promise')
    expect(minted.status, minted.stdout + minted.stderr).toBe(0)
    const id = idOf(only('proposals'))

    const r = cli('move', id, 'complete', '--reason', 'no approver named')
    expect(r.status, r.stdout + r.stderr).toBe(0)

    const archived = only('archived')
    expect(archived).not.toBe('')
    expect(field(archived, 'approved')).toBe('false')
    expect(field(archived, 'approval-judge')).toBeNull()
    expect(field(archived, 'approval-datetime')).toBeNull()
  })

  it('leaves an EXISTING approval record standing — the judge and date of THAT ruling', () => {
    // Rewriting the record would erase the only record of who actually ruled. The move
    // fills a record that is absent or pending; it never overwrites one that exists.
    const file = writeCard('tasks', 'STANDING', 'TRDD-20260101_000000+0100-STANDING-standing.md', 'dev', {
      approved: 'true', judge: 'manager', datetime: '2026-01-01T00:00:00+0100',
    })
    git('add', '-A')
    git('commit', '-qm', 'seed')

    const r = cli('move', 'STANDING', 'testing', '--approver', 'user')
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(field(file, 'approved')).toBe('true')
    expect(field(file, 'approval-judge')).toBe('manager')
    expect(field(file, 'approval-datetime')).toBe('2026-01-01T00:00:00+0100')
  })
})

describe('the archived-card immutability guard still refuses every OTHER field (ai-maestro#181)', () => {
  // The fix writes the approval record on the card it is ARCHIVING, in the same atomic
  // write that moves the file. It must NOT become a way around the freeze: every other
  // write verb on an already-archived card is still refused, and the file stays
  // byte-identical.
  const verbs: Array<[string, (id: string, file: string) => string[], Record<string, string>]> = [
    ['check-box', (id) => ['check-box', id, '1'], {}],
    ['append', (id) => ['append', id, 'Approval log', 'late note'], {}],
    ['set', (id) => ['set', id, 'severity', 'high'], {}],
    // The line number of the H1 is COMPUTED from the card, not hardcoded: the fixture's
    // frontmatter grows by one line per approval field, so a fixed number would point at
    // a different line in the two cards this table drives.
    ['raw edit', (id, file) => ['edit', id, '--at-line', String(h1Line(file)), '--expect', '# an approval-record fixture', '--replace', '# rewritten'], { AIM_PILLAR_ALLOW_WRITE: '1' }],
  ]

  it.each(verbs)('%s is refused on an archived card, file byte-identical', (_label, args, env) => {
    const file = writeCard('archived', 'ARCHIVD1', 'TRDD-20260101_000000+0100-ARCHIVD1-frozen.md', 'complete',
      { approved: 'true', judge: 'user', datetime: '2026-01-01T00:00:00+0100' })
    const before = fs.readFileSync(file, 'utf-8')
    const r = cliWith(env, ...args('ARCHIVD1', file))
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it.each(verbs)('%s succeeds on a tasks/ card (positive control)', (_label, args, env) => {
    const file = writeCard('tasks', 'LIVECRD1', 'TRDD-20260101_000000+0100-LIVECRD1-live.md', 'dev', { checked: false })
    const before = fs.readFileSync(file, 'utf-8')
    const r = cliWith(env, ...args('LIVECRD1', file))
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(fs.readFileSync(file, 'utf-8')).not.toBe(before)
  })
})