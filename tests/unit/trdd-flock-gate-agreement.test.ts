/**
 * THE LINTER AND THE WRITE GATE MUST AGREE ON WHAT "TERMINAL" MEANS (ai-maestro#174).
 *
 * The flock gate (the corpus linter) and the write-time freeze (the write gate) both
 * answer "is this card finished?", and a card that one calls finished while the other
 * calls open is a card the board cannot describe truthfully. This file drives the SAME
 * card through BOTH and asserts they agree — once per shape the fix distinguishes.
 *
 * THE TWO PREDICATES:
 *   - the LINTER's completion gate (`lib/trdd-graph.ts::checkTrddInvariants`) — a
 *     completion-CLAIMING parent (`COMPLETION_CLAIMING_COLUMNS`) whose flock is open.
 *   - the WRITE gate's freeze (`lib/trdd-edit-guard.ts::validateTrddFieldEdits`) — a
 *     DEFINITIVE card (`isDefinitiveCard`) whose body may not be edited.
 *
 * WHY THEY MAY DIFFER ON A SUPERSEDED CARD, AND WHY THAT IS NOT A DISAGREEMENT: the
 * freeze's notion is `isDefinitiveCard` (IND base §12), which INCLUDES `superseded` — a
 * superseded card's body IS frozen, it is history. The flock gate's PARENT side does NOT
 * include it, because a superseded card does not CLAIM completion; supersession is
 * designed to leave work behind. Two different questions, two different answers, both
 * correct. What this file pins is that neither answer is wrong ABOUT THE OTHER's
 * question — and that a card the linter calls a false completion is a card the write
 * gate treats as finished-in-name-only, i.e. the two are consistent, not contradictory.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { validateTrddFieldEdits } from '@/lib/trdd-edit-guard'
import { findTrdd } from '@/lib/trdd-store'
import { lintCorpus } from '@/lib/trdd-doctor'

let designDir: string

describe('the linter and the write gate agree on the flock gate\'s shapes', () => {
  beforeEach(() => {
    designDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-flock-agree-'))
    for (const z of ['proposals', 'tasks', 'archived']) fs.mkdirSync(path.join(designDir, z), { recursive: true })
  })
  afterEach(() => {
    fs.rmSync(designDir, { recursive: true, force: true })
  })

  const file = (id: string) => `TRDD-20260709_102705+0200-${id}-x.md`

  /** Write a card into a zone with the given frontmatter lines. */
  const write = (zone: string, id: string, frontmatter: string) => {
    const dir = path.join(designDir, zone)
    fs.writeFileSync(
      path.join(dir, file(id)),
      `---\ntrdd-id: ${id}\ntitle: ${id} title\ncreated: 2026-07-09T10:27:08+0200\nupdated: 2026-07-09T10:27:08+0200\n${frontmatter}---\n\n# ${id} — body\n\n## Acceptance\n- [x] done\n`,
      'utf8',
    )
  }

  /** The linter's verdict: does the corpus report GRAPH-FALSE-COMPLETE for this card? */
  const linterSaysFalseComplete = (id: string): boolean =>
    lintCorpus(designDir).findings.some((f) => f.rule === 'GRAPH-FALSE-COMPLETE' && f.id === id)

  /** The write gate's verdict: is this card's body frozen (i.e. definitive)? */
  const writeGateFreezes = (id: string, zone: 'tasks' | 'archived'): boolean => {
    const card = findTrdd(designDir, id)
    const r = validateTrddFieldEdits({ title: 'a different title' }, card?.frontmatter ?? {}, () => true, zone)
    return !r.ok && /definitive/.test(r.error)
  }

  it('a completion-claiming parent with an OPEN child: the linter calls it a false completion AND the write gate freezes it — the two agree the card is finished-in-name-only', () => {
    write('tasks', 'AGREEAAA', 'column: complete\neht: [AGREEKID]\n')
    write('tasks', 'AGREEKID', 'column: dev\nderived: true\nderived-kind: eht\nparent-trdd: AGREEAAA\n')
    expect(linterSaysFalseComplete('AGREEAAA')).toBe(true)
    expect(writeGateFreezes('AGREEAAA', 'tasks')).toBe(true)
  })

  it('a SUPERSEDED parent: the linter does NOT call it a false completion, and the write gate still freezes its body — two different questions, two correct answers', () => {
    write('archived', 'AGREEAAA', 'column: superseded\nstatus: archived\neht: [AGREEKID]\n')
    write('tasks', 'AGREEKID', 'column: dev\nderived: true\nderived-kind: eht\nparent-trdd: AGREEAAA\n')
    // The linter's answer: a superseded card does not CLAIM completion, so the
    // completion gate does not apply to it.
    expect(linterSaysFalseComplete('AGREEAAA')).toBe(false)
    // The write gate's answer: a superseded card's body is DEFINITIVE (IND base §12),
    // so it is frozen — it is history.
    expect(writeGateFreezes('AGREEAAA', 'archived')).toBe(true)
  })

  it('a parent whose child is its RECORDED SUCCESSOR: the linter does not call it a false completion', () => {
    write('tasks', 'AGREEAAA', 'column: complete\neht: [AGREEKID]\nsuperseded-by: [AGREEKID]\n')
    write('tasks', 'AGREEKID', 'column: dev\nderived: true\nderived-kind: eht\nparent-trdd: AGREEAAA\n')
    expect(linterSaysFalseComplete('AGREEAAA')).toBe(false)
  })
})
