/**
 * THE RECORDED-SUCCESSOR EXEMPTION IN THE FLOCK COMPLETION GATE.
 *
 * The flock gate (lib/trdd-graph.ts::checkTrddInvariants) reports `falseComplete` when a
 * completion-CLAIMING parent (column `complete` and its family) still has an OPEN child
 * in its flock (npt/eht). ONE child is exempt: the parent's RECORDED SUCCESSOR — a
 * different line of work the parent knowingly handed over, declared in the corpus's own
 * supersession fields, never in body prose.
 *
 * The exemption is decided by `isRecordedSuccessor` (lib/trdd-vocabulary.ts), whose own
 * docstring is the authority:
 *
 *     isRecordedSuccessor(parentId, childId, parentSupersededBy, childSupersedes)
 *       === parentSupersededBy.includes(childId) || childSupersedes.includes(parentId)
 *
 * This file pins that semantics on a REAL on-disk corpus (no mocks of the code under
 * test) and, just as importantly, pins where the exemption must NOT reach: a one-sided
 * claim about a THIRD card, a claim naming a card that does not exist, and a card that
 * lists ITSELF. An exemption that leaked into any of those would silently switch the
 * completion gate off for real open work.
 *
 * The six behaviours below are asserted against the REAL violation list the graph
 * produces for the fixture on disk.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { checkTrddInvariants, loadTrddGraph, type TrddViolation } from '@/lib/trdd-graph'
import { isRecordedSuccessor } from '@/lib/trdd-vocabulary'

let root: string
let designDir: string

describe('the flock completion gate and the recorded-successor exemption', () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-successor-'))
    designDir = path.join(root, 'design')
    for (const z of ['proposals', 'tasks', 'archived']) {
      fs.mkdirSync(path.join(designDir, z), { recursive: true })
    }
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  /** Write one card into a zone, with the given frontmatter lines. */
  const write = (zone: string, id: string, frontmatter: string) => {
    fs.writeFileSync(
      path.join(designDir, zone, `TRDD-20261020_194000+0200-${id}-x.md`),
      `---\ntrdd-id: ${id}\ntitle: ${id} title\ncreated: 2026-10-20T19:40:00+0200\nupdated: 2026-10-20T19:40:00+0200\n${frontmatter}---\n\n# ${id} body\n\n## Acceptance\n- [x] done\n`,
      'utf8',
    )
  }

  /** The REAL violation list the graph produces for the fixture on disk. */
  const graphViolations = (): TrddViolation[] => checkTrddInvariants(loadTrddGraph(designDir))

  /** The completion-gate violations reported against one card. */
  const falseCompleteOn = (id: string): TrddViolation[] =>
    graphViolations().filter((v) => v.kind === 'falseComplete' && v.id === id)

  /** A child card in `dev` that is properly derived from the given parent. */
  const child = (id: string, parentId: string, extra = ''): string =>
    `column: dev\nderived: true\nderived-kind: eht\nparent-trdd: ${parentId}\n${extra}`

  it('PARENT-SIDE: a parent that declares `superseded-by: [child]` does not get a falseComplete violation for that open child', () => {
    write('tasks', 'SUCPAR01', 'column: complete\neht: [SUCCLD01]\nsuperseded-by: [SUCCLD01]\n')
    write('tasks', 'SUCCLD01', child('SUCCLD01', 'SUCPAR01'))
    expect(falseCompleteOn('SUCPAR01')).toEqual([])
  })

  it('CHILD-SIDE: a child that declares `supersedes: [parent]` — with the parent NOT listing it — does not get a falseComplete violation for that open child', () => {
    write('tasks', 'SUCPAR02', 'column: complete\neht: [SUCCLD02]\n')
    write('tasks', 'SUCCLD02', child('SUCCLD02', 'SUCPAR02', 'supersedes: [SUCPAR02]\n'))
    expect(falseCompleteOn('SUCPAR02')).toEqual([])
  })

  it('NO DECLARATION: an open child with no supersession record on either side DOES get a falseComplete violation', () => {
    write('tasks', 'SUCPAR03', 'column: complete\neht: [SUCCLD03]\n')
    write('tasks', 'SUCCLD03', child('SUCCLD03', 'SUCPAR03'))
    const violations = falseCompleteOn('SUCPAR03')
    expect(violations).toHaveLength(1)
    // The violation names the open child that fired it.
    expect(violations[0].detail).toContain('SUCCLD03')
  })

  it('THIRD CARD: a parent whose `superseded-by` names a DIFFERENT card does not exempt its open flock child', () => {
    write('tasks', 'SUCPAR04', 'column: complete\neht: [SUCCLD04]\nsuperseded-by: [SUOTHER1]\n')
    write('tasks', 'SUCCLD04', child('SUCCLD04', 'SUCPAR04'))
    // SUOTHER1 exists, but it is not the flock child — the claim is about a third card.
    write('tasks', 'SUOTHER1', 'column: dev\n')
    const violations = falseCompleteOn('SUCPAR04')
    expect(violations).toHaveLength(1)
    expect(violations[0].detail).toContain('SUCCLD04')
  })

  it('NON-EXISTENT CARD: a `superseded-by` naming a card that does not exist creates no exemption and does not crash the gate', () => {
    write('tasks', 'SUCPAR05', 'column: complete\neht: [SUCCLD05]\nsuperseded-by: [SUGHOST1]\n')
    write('tasks', 'SUCCLD05', child('SUCCLD05', 'SUCPAR05'))
    // The gate must not throw on the dangling reference.
    const violations = falseCompleteOn('SUCPAR05')
    expect(violations).toHaveLength(1)
    expect(violations[0].detail).toContain('SUCCLD05')
    // A dangling `superseded-by` is a CORPUS defect, but it is the doctor's rule, not the
    // graph's: lib/trdd-doctor.ts (the `superseded-by` / `supersedes` DANGLING-REF block)
    // owns it, because trdd-graph does not walk those two fields.
  })

  it('SELF-LISTED CHILD: a card that lists ITSELF in its own eht is not exempted as its own successor, and the self-relation is not silently ignored', () => {
    write('tasks', 'SUCPSELF', 'column: complete\neht: [SUCPSELF]\n')
    // The successor predicate alone does not cover a self-pair: it needs an EXPLICIT
    // declaration, and a card listing itself has declared nothing.
    expect(isRecordedSuccessor('SUCPSELF', 'SUCPSELF', [], [])).toBe(false)
    // The completion gate's own behaviour: the self-listed child is the card itself, in a
    // terminal column, so it is never an OPEN child and the gate does not fire.
    expect(falseCompleteOn('SUCPSELF')).toEqual([])
    // The graph's SEPARATE rule is what keeps the self-relation from being silent: the
    // graph reports a `cycle` for a card that claims the other side of the same edge.
    const cycles = graphViolations().filter((v) => v.kind === 'cycle' && v.id === 'SUCPSELF')
    expect(cycles).toHaveLength(1)
  })
})
