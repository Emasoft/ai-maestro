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
 * WHAT EACH HALF IS PINNED BY — and why that distinction is the point of this file:
 *
 *   * The EXEMPTION cases (PARENT-SIDE, CHILD-SIDE) pin the exemption's EXISTENCE.
 *     They redden when the predicate is neutered to `return false`.
 *
 *   * The NEGATIVE cases (NO DECLARATION, THIRD CARD, NON-EXISTENT CARD, and the
 *     SELF-LISTED pair) pin the exemption's SCOPE. Asserting only "no falseComplete
 *     violation appeared" is NEAR-VACUOUS for them: it holds both when the exemption is
 *     correctly scoped AND when the exemption is dead or wildly over-broad — and an
 *     over-broad exemption silently switches the completion gate off for real open work.
 *     So each negative case ALSO asserts the PREDICATE DIRECTLY, with the arguments the
 *     graph would actually pass for that pair, and those assertions are what redden when
 *     the predicate is neutered to `return true` (over-broad). The graph-level assertion
 *     is kept alongside them because it pins the END-TO-END effect (the gate really does
 *     still fire for a real open child), which the predicate assertion alone does not.
 *
 * EACH CASE IS SPLIT INTO A "(GATE)" TEST AND A "(PREDICATE)" TEST, deliberately. In one
 * test, a neuter stops at the FIRST failing assertion — so the graph-level failure would
 * consume the run and the predicate assertion would sit UNREACHED behind it, never
 * exercised. Split, each assertion is reached on its own, and each names in its comment
 * the IMPLEMENTATION CHANGE that would redden it.
 *
 * ONE KNOWN DIVERGENCE is pinned as such, in an `it.fails`: a card that names ITSELF in
 * `supersedes:` IS answered true by production `isRecordedSuccessor` (the two ids are the
 * same string), while the predicate's own docstring says the relation is "a DIFFERENT
 * line of work". The `it.fails` keeps the divergence VISIBLE — green while the divergence
 * stands, red the moment production is corrected — and is inert in the flock gate, where
 * a self-child can never be OPEN.
 *
 * The behaviours below are asserted against the REAL violation list the graph produces
 * for the fixture on disk.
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

  it('PARENT-SIDE (GATE): a parent that declares `superseded-by: [child]` does not get a falseComplete violation for that open child', () => {
    write('tasks', 'SUCPAR01', 'column: complete\neht: [SUCCLD01]\nsuperseded-by: [SUCCLD01]\n')
    write('tasks', 'SUCCLD01', child('SUCCLD01', 'SUCPAR01'))
    expect(falseCompleteOn('SUCPAR01')).toEqual([])
  })

  it('PARENT-SIDE (PREDICATE): a parent whose own `superseded-by: [child]` names the child IS a recorded successor', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: the
    // parent's own `superseded-by` names the flock child — the PARENT-SIDE spelling of
    // the relation. The exemption fires.
    //
    // A SEPARATE test from the graph-level one on purpose: in one test a neuter stops at
    // the FIRST failing assertion, so the graph-level failure would consume the run and
    // this existence pin would never be reached.
    //
    // REDDENED BY: the exemption being DEAD (a body that never answers true for this
    // shape) — the graph-level assertion above alone would not localise that.
    expect(isRecordedSuccessor('SUCPAR01', 'SUCCLD01', ['SUCCLD01'], [])).toBe(true)
  })

  it('CHILD-SIDE (GATE): a child that declares `supersedes: [parent]` — with the parent NOT listing it — does not get a falseComplete violation for that open child', () => {
    write('tasks', 'SUCPAR02', 'column: complete\neht: [SUCCLD02]\n')
    write('tasks', 'SUCCLD02', child('SUCCLD02', 'SUCPAR02', 'supersedes: [SUCPAR02]\n'))
    expect(falseCompleteOn('SUCPAR02')).toEqual([])
  })

  it('CHILD-SIDE (PREDICATE): a one-sided `supersedes: [parent]` on the CHILD IS a recorded successor', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: the
    // parent's `superseded-by` is EMPTY and the child's own `supersedes` names the
    // parent — the CHILD-SIDE spelling of the same relation. The exemption fires.
    //
    // A SEPARATE test from the graph-level one on purpose: in one test a neuter stops at
    // the FIRST failing assertion, so the graph-level failure would consume the run and
    // this existence pin would never be reached.
    //
    // REDDENED BY: the exemption being DEAD (a body that never answers true for this
    // shape) — the graph-level assertion above alone would not localise that.
    expect(isRecordedSuccessor('SUCPAR02', 'SUCCLD02', [], ['SUCPAR02'])).toBe(true)
  })

  it('NO DECLARATION (GATE): an open child with no supersession record on either side DOES get a falseComplete violation', () => {
    write('tasks', 'SUCPAR03', 'column: complete\neht: [SUCCLD03]\n')
    write('tasks', 'SUCCLD03', child('SUCCLD03', 'SUCPAR03'))
    const violations = falseCompleteOn('SUCPAR03')
    expect(violations).toHaveLength(1)
    // The violation names the open child that fired it.
    expect(violations[0].detail).toContain('SUCCLD03')
  })

  it('NO DECLARATION (PREDICATE): a pair with NO supersession record on either side is NOT a recorded successor', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: NEITHER
    // side declares a supersession, so neither list names the other card. An undeclared
    // pair is not a recorded successor — this is the positive control for the whole
    // exemption, and the two exemption tests are the negative one.
    //
    // A SEPARATE test from the graph-level one on purpose: in one test a neuter stops at
    // the FIRST failing assertion, so the graph-level failure would consume the run and
    // this scope pin would never be reached.
    //
    // REDDENED BY: an exemption broadened to answer true for any pair, or one that
    // granted when EITHER list was non-empty regardless of WHICH card it named. (A DEAD
    // exemption leaves this line green — the two exemption tests pin the exemption's
    // EXISTENCE; this one pins its SCOPE.)
    expect(isRecordedSuccessor('SUCPAR03', 'SUCCLD03', [], [])).toBe(false)
  })

  it('THIRD CARD (GATE): a parent whose `superseded-by` names a DIFFERENT card does not exempt its open flock child', () => {
    write('tasks', 'SUCPAR04', 'column: complete\neht: [SUCCLD04]\nsuperseded-by: [SUOTHER1]\n')
    write('tasks', 'SUCCLD04', child('SUCCLD04', 'SUCPAR04'))
    // SUOTHER1 exists, but it is not the flock child — the claim is about a third card.
    write('tasks', 'SUOTHER1', 'column: dev\n')
    const violations = falseCompleteOn('SUCPAR04')
    expect(violations).toHaveLength(1)
    expect(violations[0].detail).toContain('SUCCLD04')
  })

  it('THIRD CARD (PREDICATE): a `superseded-by` naming a DIFFERENT card is NOT a recorded successor of the flock child', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: the
    // parent's `superseded-by` names SUOTHER1 — a real card, but a DIFFERENT one from
    // the flock child SUCCLD04. The exemption names the CHILD; this list names somebody
    // else, so the child is still an open obligation.
    //
    // A SEPARATE test from the graph-level one on purpose: in one test a neuter stops at
    // the FIRST failing assertion, so the graph-level failure would consume the run and
    // this scope pin would never be reached.
    //
    // REDDENED BY: an exemption broadened to answer true for any pair, or one that
    // granted on the mere PRESENCE of a `superseded-by` entry instead of on WHICH card it
    // names. (A DEAD exemption leaves this line green — the two exemption tests pin the
    // exemption's EXISTENCE; this one pins its SCOPE.)
    expect(isRecordedSuccessor('SUCPAR04', 'SUCCLD04', ['SUOTHER1'], [])).toBe(false)
  })

  it('NON-EXISTENT CARD (GATE): a `superseded-by` naming a card that does not exist creates no exemption and does not crash the gate', () => {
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

  it('NON-EXISTENT CARD (PREDICATE): a `superseded-by` naming a card that does not exist is NOT a recorded successor of the flock child', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: the
    // parent's `superseded-by` names SUGHOST1 — a card that does not exist — and the
    // child's own id is SUCCLD05, which that list does not name. A dangling ref is
    // not a grant: the exemption names the CHILD, and this list names somebody else.
    //
    // This is a SEPARATE test from the graph-level one on purpose. In one test, a neuter
    // stops at the FIRST failing assertion — the graph-level one would consume the
    // failure and the predicate assertion would never run, so the scope pin would sit
    // UNREACHED behind it. Split, each assertion is reached on its own.
    //
    // REDDENED BY: an exemption broadened to answer true for any pair, or one that
    // granted on the mere PRESENCE of a `superseded-by` entry instead of on WHICH card
    // it names. (A DEAD exemption leaves this line green — the two exemption tests pin
    // the exemption's EXISTENCE; this one pins its SCOPE.)
    expect(isRecordedSuccessor('SUCPAR05', 'SUCCLD05', ['SUGHOST1'], [])).toBe(false)
  })

  it('SELF-LISTED CHILD (PREDICATE): a card that lists ITSELF in its own eht, with no supersession declared, is NOT its own recorded successor', () => {
    // The PREDICATE, with the arguments the graph ACTUALLY passes for this pair: the card
    // names itself as its own flock child and declares NO supersession on either side. A
    // pair that was never declared is not a recorded successor. An exemption broadened to
    // answer true for any pair would answer true here and redden THIS line — the line
    // that localises the failure to the predicate instead of to the graph's symptom.
    //
    // REDDENED BY: an exemption broadened to answer true for any pair. (A DEAD exemption
    // leaves this line green — the two exemption tests pin the exemption's EXISTENCE;
    // this one pins its SCOPE.)
    expect(isRecordedSuccessor('SUCPSELF', 'SUCPSELF', [], [])).toBe(false)
  })

  it('SELF-LISTED CHILD (GATE): a card that lists ITSELF in its own eht does not get a falseComplete violation, and the self-relation is not silently ignored', () => {
    write('tasks', 'SUCPSELF', 'column: complete\neht: [SUCPSELF]\n')
    // The completion gate's own behaviour — and this is a property of the COLUMN, not of
    // the self-reference: the self-listed child IS the parent, so it carries the parent's
    // own column (`complete`), which is terminal, so it is never an OPEN child and the
    // gate does not fire. The shape a review asked for — a parent that is its own OPEN
    // child — is NOT EXPRESSIBLE in the current model: the gate's parent side requires a
    // completion-claiming column (every one of which is terminal-done) and the child side
    // requires a NON-terminal column, and a self-child shares the parent's column. The
    // reachable form of the same question is the next test.
    expect(falseCompleteOn('SUCPSELF')).toEqual([])
    // The graph's SEPARATE rule is what keeps the self-relation from being silent. The
    // cycle rule is a TWO-NODE rule ("n.id and c.parent each claim the other as a
    // child") — but here there IS no "other": the card names ITSELF in its own eht, so
    // it is simultaneously the claiming parent and the claimed child, and the two-node
    // rule degenerates into a SELF-LOOP. (The violation's detail string still reads
    // "each claim the other as a child" — the two-node wording applied to the degenerate
    // self case.)
    const cycles = graphViolations().filter((v) => v.kind === 'cycle' && v.id === 'SUCPSELF')
    expect(cycles).toHaveLength(1)
  })

  it('SELF-ENTRY IS NOT COUNTED AMONG THE OPEN CHILDREN (GATE): a completion-claiming card that lists ITSELF in its own eht fires the gate for its OTHER open child only', () => {
    // The REACHABLE form of the self-reference question: the gate fires, and the
    // violation names ONLY the genuinely open child. If the self-entry were counted as
    // an open child, the open-children list would carry the parent's own id as well —
    // which is what this assertion denies. (It is still, in the last step, a property of
    // the column: a self-child inherits the parent's terminal column and is therefore
    // never open. The self-reference cannot be made open in the current model.)
    write('tasks', 'SUCSELF2', 'column: complete\neht: [SUCSELF2, SUCCLD07]\n')
    write('tasks', 'SUCCLD07', child('SUCCLD07', 'SUCSELF2'))
    const violations = falseCompleteOn('SUCSELF2')
    expect(violations).toHaveLength(1)
    expect(violations[0].detail).toContain('SUCCLD07')
    // The self-entry is NOT in the open-children list.
    expect(violations[0].detail).not.toContain('SUCSELF2')
  })

  it.fails('SELF-DECLARED SUCCESSOR (KNOWN DIVERGENCE — production answers true): a card that names ITSELF in `supersedes:` is not a recorded successor of itself', () => {
    // The DOCUMENTED behaviour, asserted as documented. `isRecordedSuccessor`'s own
    // docstring calls the relation "a DIFFERENT line of work the parent knowingly handed
    // over" — a card cannot be its own successor, and a card naming ITSELF in
    // `supersedes:` has certified nothing.
    //
    // PRODUCTION DIVERGES: lib/trdd-vocabulary.ts::isRecordedSuccessor computes
    // `childSupersedes.includes(parentId)`, and in the self-pair the two are the same
    // string, so it answers TRUE. The divergence is INERT in the flock gate (a self-child
    // is never OPEN — the gate's parent side needs a completion-claiming column, all of
    // them terminal-done, and the child side needs a non-terminal one, and a self-child
    // shares the parent's column), so no live violation depends on it. It is still a hole
    // in the predicate's surface semantics, and this `it.fails` keeps it VISIBLE: the
    // wrapper is GREEN while the divergence stands and turns RED the moment production is
    // corrected — at which point it becomes a plain `it`.
    expect(isRecordedSuccessor('SUCPSELF', 'SUCPSELF', [], ['SUCPSELF'])).toBe(false)
  })
})
