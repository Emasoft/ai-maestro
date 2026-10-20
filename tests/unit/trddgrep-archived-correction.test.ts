import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// Spawns the real CLI (one process per case); at vitest's 5_000 default this times out under
// full-suite CPU load, the same reason its siblings raise the limit.
vi.setConfig({ testTimeout: 60_000 })
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'

/**
 * ai-maestro#179 — through the REAL `trddgrep` binary: an archived card accepts the ONE
 * correction IND rule 12 permits (a body line that FALSELY and MACHINE-VERIFIABLY contradicts
 * the card's terminal `column:`), and refuses everything else.
 *
 * WHY THE CLI AND NOT THE LIBRARY: the issue was an OPERATOR's dead end — three verbs, three
 * refusals, and no way to tell from the error text whether the card was frozen or the change
 * did not qualify. The refusal TEXT and the exit code are part of the contract, so they are
 * pinned here, not in a unit test.
 *
 * THE DISCRIMINATION is the load-bearing part. Every near-miss below must be REFUSED, and the
 * positive control (a tasks/ card) is paired with each so a refusal cannot pass by being an
 * earlier, unrelated failure.
 *
 * `AIM_PILLAR_ALLOW_WRITE=1` is the tool-level write gate, a DIFFERENT guard from the archive
 * guard — and it must NOT become a bypass. The card's immutability is not a tool-level
 * permission.
 */

const REPO = process.cwd()
let fakeHome: string
let fix: string
const designDir = () => path.join(fix, 'design')

function runCli(args: string[], env: Record<string, string> = {}): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(process.execPath, ['--import', 'tsx', path.join('scripts', 'trddgrep.mjs'), '--design-dir', designDir(), ...args], {
    cwd: REPO,
    encoding: 'utf-8',
    env: { ...process.env, TRDD_DEBUG: '', NO_COLOR: '1', HOME: fakeHome, ...env },
  })
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

/**
 * An archived card whose body carries `**Status:** <claimValue>` at line CLAIM_LINE.
 *
 * The claim line is at a KNOWN line number so the edit can address it exactly — the CLI's
 * whole contract is "AT LINE N REPLACE X WITH Y", and a test that addressed a line by
 * searching for it would be testing something the tool does not do.
 */
const CLAIM_LINE = 16
/** The H1 line — a plain-prose line with no pipeline-state claim. */
const HEADING_LINE = 14

function card(zone: 'archived' | 'tasks', id: string, column: string, claimValue: string): string {
  const dir = path.join(designDir(), zone)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `TRDD-20260101_000000+0100-${id}-x.md`)
  fs.writeFileSync(
    file,
    [
      '---',
      `trdd-id: ${id}`,
      'title: a correction fixture',
      `column: ${column}`,
      `status: ${zone === 'archived' ? 'archived' : 'tasked'}`,
      'created: 2026-01-01T00:00:00+0100',
      'updated: 2026-01-01T00:00:00+0100',
      'created-by: main-agent@fixture',
      'current-owner: t',
      'assignee: t',
      'task-type: bugfix',
      '---',
      '',
      '# a correction fixture',
      '',
      `**Status:** ${claimValue}`,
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
  fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-corr-home-'))
  fix = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-corr-fix-'))
})
afterEach(() => {
  fs.rmSync(fakeHome, { recursive: true, force: true })
  fs.rmSync(fix, { recursive: true, force: true })
})

const ALLOW = { AIM_PILLAR_ALLOW_WRITE: '1' }

describe('an archived card ACCEPTS the one permitted correction (IND rule 12)', () => {
  it('a contradicting pipeline-state claim is corrected to the true position', () => {
    const file = card('archived', 'CORRECT1', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(
      ['edit', 'CORRECT1', '--at-line', String(CLAIM_LINE), '--expect', '**Status:** Not started', '--replace', '**Status:** Complete'],
      ALLOW,
    )
    expect(r.status, r.stdout + r.stderr).toBe(0)
    const after = fs.readFileSync(file, 'utf-8')
    expect(after).not.toBe(before)
    expect(after).toMatch(/\*\*Status:\*\* Complete/)
    // The card is still archived, and still carries its column — the correction touched ONE
    // body line and nothing else.
    expect(fs.existsSync(file)).toBe(true)
    expect(after).toMatch(/^column: complete$/m)
  })

  it('the same correction on a tasks/ card succeeds too (positive control)', () => {
    const file = card('tasks', 'LIVECOR1', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(
      ['edit', 'LIVECOR1', '--at-line', String(CLAIM_LINE), '--expect', '**Status:** Not started', '--replace', '**Status:** Complete'],
      ALLOW,
    )
    expect(r.status, r.stdout + r.stderr).toBe(0)
    expect(fs.readFileSync(file, 'utf-8')).not.toBe(before)
  })
})

describe('an archived card REFUSES everything else — the near-misses', () => {
  // Each case: [label, claimValue, expect, replace, what the message must name]
  const nearMisses: Array<[string, string, string, string, RegExp]> = [
    [
      'an UNPROVABLE claim (it names an ACTION, so no machine can prove it false)',
      'Implemented 2026-04-20 (tests shipped in task #250)',
      '**Status:** Implemented 2026-04-20 (tests shipped in task #250)',
      '**Status:** Complete',
      /cannot be MACHINE-VERIFIABLY proven false/,
    ],
    [
      'an AGREEING claim (a duplicate, not a contradiction)',
      'Complete',
      '**Status:** Complete',
      '**Status:** Completed',
      /AGREES with/,
    ],
  ]

  it.each(nearMisses)('%s is refused, file byte-identical', (_label, claimValue, expectText, replaceText, message) => {
    const file = card('archived', 'NEARMIS1', 'complete', claimValue)
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(
      ['edit', 'NEARMIS1', '--at-line', String(CLAIM_LINE), '--expect', expectText, '--replace', replaceText],
      ALLOW,
    )
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(message)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('a plain prose edit is refused, and the message names what the check WOULD need', () => {
    const file = card('archived', 'PROSEED1', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(
      ['edit', 'PROSEED1', '--at-line', String(HEADING_LINE), '--expect', '# a correction fixture', '--replace', '# rewritten'],
      ALLOW,
    )
    expect(r.status).not.toBe(0)
    const msg = r.stdout + r.stderr
    expect(msg).toMatch(/archived cards are immutable/)
    // The message must say WHAT the tool would need in order to allow the change — otherwise
    // an operator concludes the escape hatch is broken (the issue's own complaint).
    expect(msg).toMatch(/exactly ONE body line/)
    expect(msg).toMatch(/column: complete/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('replacing the false line with arbitrary prose is refused', () => {
    const file = card('archived', 'PROSEED2', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(
      ['edit', 'PROSEED2', '--at-line', String(CLAIM_LINE), '--expect', '**Status:** Not started', '--replace', '## A header the author never wrote'],
      ALLOW,
    )
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(/arbitrary prose/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })
})

describe('the OTHER write verbs on an archived card are still closed', () => {
  it('append to the Approval log is refused, file byte-identical', () => {
    // The `## Approval log` exemption is IND rule 12's carve-out for a FINISHED card not yet
    // archived (D5). An ARCHIVED card has none of the carve-outs (D8) — and this fix does
    // not widen that. The one exception it adds is a BODY-LINE CORRECTION, not an append.
    const file = card('archived', 'APPEND01', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(['append', 'APPEND01', 'Approval log', 'late note'], ALLOW)
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('set of a frontmatter field is refused, file byte-identical', () => {
    const file = card('archived', 'SETFIEL1', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(['set', 'SETFIEL1', 'severity', 'high'], ALLOW)
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('check-box is refused, file byte-identical', () => {
    const file = card('archived', 'CHECKBX1', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    const r = runCli(['check-box', 'CHECKBX1', '1'], ALLOW)
    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })
})

describe('AIM_PILLAR_ALLOW_WRITE=1 is NOT a bypass of the archive freeze', () => {
  it('the tool-level write gate is a DIFFERENT guard, and the correction path needs it too', () => {
    // The correction is permitted by the RULE, not by the flag: without the flag the tool-level
    // write gate refuses the verb first (it gates `edit` outside the checkout), and with the
    // flag the ARCHIVE guard is the one that decides. The flag never opens the archive.
    const file = card('archived', 'BYPASS01', 'complete', 'Not started')
    const before = fs.readFileSync(file, 'utf-8')
    // With the flag, a NON-qualifying edit is still refused by the archive guard.
    const refused = runCli(
      ['edit', 'BYPASS01', '--at-line', String(HEADING_LINE), '--expect', '# a correction fixture', '--replace', '# rewritten'],
      ALLOW,
    )
    expect(refused.status).not.toBe(0)
    expect(refused.stdout + refused.stderr).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })
})
