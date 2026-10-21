/**
 * ai-maestro#183 — `trddgrep edit` cannot DELETE a line, so a blank line has no content
 * to match and no verb can remove it.
 *
 * THE DEFECT. `edit` replaces TEXT WITHIN a line, so a line leaves the document only
 * when its text is replaced by the empty string — which requires `--expect` to match
 * that line's whole content. A BLANK line has no content, so the only text comparand
 * that can match one is the empty one, and the empty one is refused: the repo's own
 * CAS-defeat guard, added after a PRRD GOLDEN rule was corrupted by exactly this
 * operation. A whitespace comparand (`--expect " "`) does not match a truly empty line
 * either, and its refusal surfaced as `STALE` — MISLEADING, because the line had not
 * changed; the comparand simply could not match a blank. And `trddgrep fix` has no
 * whitespace repair (MD012 is markdownlint's rule, not a trddgrep finding), so a card
 * carrying two consecutive blank lines could not be repaired by ANY verb.
 *
 * THE FIX — a COMPARAND, not an operation. `--expect-blank` names the OTHER comparand:
 * the line must carry NO CONTENT. Its predicate is `line.trim() === ''`, which matches
 * ONLY a blank line, so the staleness check keeps its teeth and blocks on every line
 * that HAS content. The empty-`--expect` guard is NOT weakened: the two comparands are
 * distinguishable AT THE GUARD'S OWN LEVEL (lib/pillar/edit.ts), not merely at the call
 * site, and the empty guard's refusal message is unchanged.
 *
 * WHAT IS PINNED HERE, through the REAL CLI (an exit code and an on-disk layout are
 * contracts of the binary — nothing that imports the library can observe either):
 *
 *   1. a card with TWO CONSECUTIVE blank lines is repaired, and the repair is verified
 *      by reading the card back — the line is GONE, not emptied;
 *   2. a NON-blank line is NOT matched by the blank comparand — the new path cannot be
 *      used to delete arbitrary content, and it refuses with a message that says
 *      "BLANK", not the misleading "expected to contain: \"\"";
 *   3. the empty-`--expect` guard still refuses, with its EXACT message;
 *   4. the STALE behaviour on a genuinely-changed line still refuses, and a blank
 *      comparand against a line that has since become prose refuses too.
 *
 * CONTAINMENT: `$HOME` is redirected per spawn, exactly as in the sibling CLI suite.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

// Spawns the real CLI (one process per case); at vitest's 5_000 default this times out
// under full-suite CPU load — the same reason its siblings raise the limit.
vi.setConfig({ testTimeout: 60_000 })

import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawnSync } from 'child_process'

const REPO = process.cwd()
let fix: string
let fakeHome: string

function runCli(...args: string[]): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(
    process.execPath,
    ['--import', 'tsx', path.join('scripts', 'trddgrep.mjs'), ...args, '--design-dir', path.join(fix, 'design')],
    {
      cwd: REPO,
      encoding: 'utf-8',
      env: { ...process.env, TRDD_DEBUG: '', NO_COLOR: '1', HOME: fakeHome },
    },
  )
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

const TRDD_ID = 'BLANKLN1'
const cardFile = () =>
  path.join(fix, 'design', 'tasks', 'TRDD-20260101_000000+0100-BLANKLN1-x.md')

/**
 * A card with a RUN OF BLANK LINES between two sections — the shape the issue reports.
 * The line numbers below are the fixture's own, and the test asserts on them, so a
 * change to the fixture's shape must be a deliberate change to the test.
 */
const CARD_LINES = [
  '---', // 1
  'trdd-id: BLANKLN1', // 2
  'title: a card with a run of blank lines', // 3
  'column: todo', // 4
  'created: 2026-01-01T00:00:00+0100', // 5
  'updated: 2026-01-01T00:00:00+0100', // 6
  'current-owner: t', // 7
  'task-type: bugfix', // 8
  '---', // 9
  '', // 10
  '# a card with a run of blank lines', // 11
  '', // 12
  '', // 13  <-- the second of the two consecutive blanks
  '## H', // 14
  '', // 15
  'BODY', // 16
  '', // 17
]
const BLANK_LINE = 13 // the SECOND blank of the run — deleting it is the repair

function seedCard(): void {
  fs.mkdirSync(path.join(fix, 'design', 'tasks'), { recursive: true })
  fs.writeFileSync(cardFile(), CARD_LINES.join('\n'), 'utf-8')
}

const cardLines = (): string[] => fs.readFileSync(cardFile(), 'utf-8').split('\n')

beforeEach(() => {
  fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'blank-home-'))
  fix = fs.mkdtempSync(path.join(os.tmpdir(), 'blank-fix-'))
  fs.mkdirSync(path.join(fix, 'design', 'tasks'), { recursive: true })
})
afterEach(() => {
  fs.rmSync(fakeHome, { recursive: true, force: true })
  fs.rmSync(fix, { recursive: true, force: true })
})

describe('trddgrep edit --expect-blank — the BLANK comparand (ai-maestro#183)', () => {
  it('deletes a blank line: the card is ONE LINE SHORTER, verified by reading it back', () => {
    // The positive control. Without it, every "it refuses" assertion below is satisfied
    // by a tool that refuses everything — which would pass while being useless.
    seedCard()
    const before = cardLines().length

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )

    expect(r.status).toBe(0)
    const after = cardLines()
    // The line is GONE, not emptied: an emptied line would leave the length unchanged.
    expect(after.length).toBe(before - 1)
    // The run of two blanks is now a run of ONE, and the section after it moved up.
    expect(after.slice(9, 13)).toEqual(['', '# a card with a run of blank lines', '', '## H'])
    // The content on either side of the removal is untouched.
    expect(after).toContain('BODY')
  })

  it('deletes EVERY line of a run, one edit at a time, and the card stays well-formed', () => {
    seedCard()
    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )
    expect(r.status).toBe(0)

    // The SECOND blank, now at line 12 (the first blank of the run moved up).
    const r2 = runCli(
      'edit', TRDD_ID,
      '--at-line', '12',
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )
    expect(r2.status).toBe(0)

    const after = cardLines()
    expect(after.slice(9, 13)).toEqual(['', '# a card with a run of blank lines', '## H', ''])
  })

  it('a NON-blank line is NOT matched by the blank comparand: exit 2, card byte-identical', () => {
    // The negative control that makes the new path a COMPARAND and not a licence. A
    // blank comparand that matched any line would be the very CAS defeat the
    // empty-`--expect` guard exists to prevent.
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', '14', // '## H' — a line WITH content
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )

    expect(r.status).toBe(2)
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })

  it('the refusal for a non-blank line says BLANK, not the misleading empty-comparand text', () => {
    // The issue records the misleading message as part of the defect: the old
    // `--expect " "` route refused with `expected to contain: " "`, which read as
    // "the line changed" when nothing had changed. The blank comparand names ITSELF.
    seedCard()
    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', '14',
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )
    expect(r.status).toBe(2)
    expect(r.stderr).toContain('STALE')
    expect(r.stderr).toContain('expected to be BLANK')
    expect(r.stderr).not.toContain('expected to contain: ""')
  })

  it('a blank comparand with a NON-empty --replace is refused: it may only DELETE', () => {
    // Otherwise `--expect-blank --replace "new text"` would write a line the caller
    // never read — the same class of blind write the empty-comparand guard prevents.
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect-blank',
      '--replace', 'INJECTED',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('--expect-blank')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })

  it('a blank comparand needs --allow-empty-replace, like every other empty replacement', () => {
    // The removal is opt-in TWICE: the comparand names the intent, and
    // --allow-empty-replace says "I mean it" — the same opt-in a failed `$(...)` must
    // not be able to satisfy by accident.
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect-blank',
      '--replace', '',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('--allow-empty-replace')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })

  it('a blank comparand aimed at a line that is NOT blank is refused; the card is byte-identical', () => {
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')
    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', '11', // the heading — has content
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )
    expect(r.status).toBe(2)
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })

  it('a batch that DELETES one line and EDITS another does not shift the second edit', () => {
    // A real deletion REMOVES a line, so every line after it moves up by one. The
    // second edit of the batch names a line in the CALLER'S ORIGINAL numbering, so
    // the batch must resolve every target against the document as it was READ — not
    // against a document the first edit has already shortened. A splicing
    // implementation would have edited the wrong line (or refused), and the caller
    // would have seen a corrupted card with a successful exit.
    seedCard()
    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE), // 13 — the blank, DELETED
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
      '--at-line', '16', // 'BODY' — in the ORIGINAL numbering
      '--expect', 'BODY',
      '--replace', 'BODY EDITED',
    )
    expect(r.status).toBe(0)
    const after = cardLines()
    expect(after).toContain('BODY EDITED')
    expect(after).not.toContain('BODY\n')
    // The deletion happened too: the card is one line shorter.
    expect(after.length).toBe(CARD_LINES.length - 1)
  })
})

describe('the empty-`--expect` CAS-defeat guard still refuses EXACTLY as before (ai-maestro#183)', () => {
  it('an empty --expect is refused with its original message, and the card is byte-identical', () => {
    // THE GUARD THAT MUST NOT BE WEAKENED. It exists because `--expect "" --replace
    // "anything goes. "` once prepended to a PRRD golden rule the caller had never
    // read, and reported a successful edit. The new comparand must not become a way
    // around it — so this refusal keeps its EXACT text, byte for byte.
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect', '',
      '--replace', '',
      '--allow-empty-replace',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('replaceAtLines: the expected text at line 13 is empty.')
    expect(r.stderr).toContain('An empty X matches every')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })

  it('a whitespace comparand still cannot match a blank line (the old route, unchanged)', () => {
    // The issue's second attempt. It still refuses — the fix does not make a
    // whitespace comparand work, it adds a comparand that says what it means.
    seedCard()
    const before = fs.readFileSync(cardFile(), 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect', ' ',
      '--replace', '',
      '--allow-empty-replace',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('STALE')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(before)
  })
})

describe('the STALE behaviour on a genuinely-changed line still refuses (ai-maestro#183)', () => {
  it('a text comparand that no longer matches refuses with STALE, and the card is byte-identical', () => {
    seedCard()
    // The card changed under the caller: line 11 no longer reads what was expected.
    const mutated = CARD_LINES.map((l, i) => (i === 10 ? '# a DIFFERENT heading' : l)).join('\n')
    fs.writeFileSync(cardFile(), mutated, 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', '11',
      '--expect', '# a card with a run of blank lines',
      '--replace', '# replaced',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('STALE')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(mutated)
  })

  it('a BLANK comparand against a line that has since become prose refuses too', () => {
    // The blank comparand is NOT a vacuous check: a line that was blank and now
    // carries content is a real change, and it must BLOCK.
    seedCard()
    const mutated = CARD_LINES.map((l, i) => (i === 12 ? 'now it has content' : l)).join('\n')
    fs.writeFileSync(cardFile(), mutated, 'utf-8')

    const r = runCli(
      'edit', TRDD_ID,
      '--at-line', String(BLANK_LINE),
      '--expect-blank',
      '--replace', '',
      '--allow-empty-replace',
    )

    expect(r.status).toBe(2)
    expect(r.stderr).toContain('STALE')
    expect(fs.readFileSync(cardFile(), 'utf-8')).toBe(mutated)
  })
})
