/**
 * TRDD-YNZO5DX4 — a `decision:` BLOCKER must have a legal, non-mangling spelling.
 *
 * THE BUG. A card can be blocked for a reason that is not another card: a DECISION that
 * has not been made. There was no legal way to spell that. `blocked-by: [decision:…]`
 * was rewritten to the fake card id `DECISION` and the card was then reported
 * GRAPH-UNKNOWN-BLOCKER for naming a blocker that does not exist; the only alternative,
 * `blocked-by: []`, was rejected with BLOCKED-WITHOUT-BLOCKER. The one spelling that
 * named the reason was destroyed, and the one spelling that was empty was refused.
 *
 * WHAT THIS FILE PINS, and each is a claim that can FAIL:
 *
 *  1. The classifier has a `decision` class — the ref is not mangled, not resolved as a
 *     card id, and produces no graph edge.
 *  2. No GRAPH-UNKNOWN-BLOCKER for a decision.
 *  3. A decision never auto-clears: it is not a release signal, and the card stays
 *     blocked even when every card-blocker behind it is terminal.
 *  4. `blocked-by: []` on a blocked card STILL reports BLOCKED-WITHOUT-BLOCKER. That
 *     rule is correct as written; the fix is that the decision spelling now WORKS, so
 *     the empty case is no longer the only option.
 *  5. A MALFORMED decision ref fails OPEN — the card stays blocked, and the malformation
 *     is REPORTED, never auto-cleared and never silently accepted.
 *  6. The write-time gate and the corpus linter AGREE: the same ref, driven through
 *     both, gives the same verdict. A lint rule and a write gate that disagree about one
 *     ref is the exact failure class this repo keeps fixing.
 *  7. The ref ROUND-TRIPS: a card written with a decision blocker reads back with the
 *     same ref, byte-identical.
 *
 * FALSIFICATION IS THE POINT. Every check here is made to fire on a synthetic corpus; a
 * check that has never been seen to fail is indistinguishable from `return []`.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
  checkTrddInvariants,
  classifyBlockerRef,
  localRefList,
  externalRefList,
  decisionRefList,
  type TrddNode,
  type ViolationKind,
} from '@/lib/trdd-graph'
import { lintCorpus } from '@/lib/trdd-doctor'
import { validateTrddFieldEdits } from '@/lib/trdd-edit-guard'
import { parseTrddFile } from '@/lib/trdd-store'

let tmp: string

/** A well-formed v2 card. Every fixture is this, minus exactly one thing. */
function good(id: string, over: Record<string, string> = {}): string {
  const fm: Record<string, string> = {
    'trdd-id': id,
    title: `Title for ${id}`,
    column: 'dev',
    created: '2026-01-01T00:00:00+0100',
    updated: '2026-01-01T00:00:00+0100',
    npt: '[]',
    eht: '[]',
    'blocked-by': '[]',
    assignee: 'someone',
    'created-by': 'someone',
    'min-approval-requirement': 'none',
    status: 'tasked',
    ...over,
  }
  return `---\n${Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n# TRDD-${id} — Title for ${id}\n\nbody\n`
}

function write(zone: string, name: string, content: string) {
  const dir = path.join(tmp, zone)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, name), content, 'utf8')
}

const idsOf = (r: ReturnType<typeof lintCorpus>, rule: string) =>
  r.findings.filter((f) => f.rule === rule).map((f) => f.id)
const sevOf = (r: ReturnType<typeof lintCorpus>, rule: string) =>
  r.findings.filter((f) => f.rule === rule).map((f) => f.severity)

/** A minimal graph node; each test perturbs exactly one thing. */
function node(id: string, over: Partial<TrddNode> = {}): TrddNode {
  return {
    id,
    zone: 'tasks',
    filePath: `tasks/TRDD-20260709_102705+0200-${id}-x.md`,
    column: 'complete',
    derived: false,
    hasDerivedField: true,
    derivedKind: null,
    parent: null,
    npt: [],
    eht: [],
    blockedBy: [],
    externalBlockers: [],
    supersedes: [],
    supersededBy: [],
    decisionBlockers: [],
    ...over,
  }
}

const kinds = (nodes: TrddNode[]): ViolationKind[] => checkTrddInvariants(nodes).map((v) => v.kind)

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-decblk-'))
  for (const z of ['proposals', 'tasks', 'archived']) fs.mkdirSync(path.join(tmp, z), { recursive: true })
})
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }))

// ═══════════════ 1. THE CLASSIFIER ═══════════════

describe('the classifier has a `decision` class (TRDD-YNZO5DX4)', () => {
  it('classifies a decision ref as `decision` — not local, not external', () => {
    expect(classifyBlockerRef('decision:owner')).toBe('decision')
    // Case-insensitive on the KIND, like every other sanctioned spelling.
    expect(classifyBlockerRef('DECISION:owner')).toBe('decision')
    expect(classifyBlockerRef('Decision:owner')).toBe('decision')
  })

  it('classifies a decision ref carrying SPACES as `decision` — the text is a free-form reason', () => {
    // The quoted flow-list form: `blocked-by: ["decision: owner must choose"]`.
    expect(classifyBlockerRef('"decision: owner must choose"')).toBe('decision')
    expect(classifyBlockerRef('decision: owner must choose')).toBe('decision')
  })

  it('a decision ref is NOT a local id and NOT an external issue', () => {
    // The regression this pins: `decision:owner` fell through to the local path, was
    // sliced to `DECISION` by normalizeTrddRef, and the card was reported for naming
    // a card that does not exist.
    expect(classifyBlockerRef('decision:owner')).not.toBe('local')
    expect(classifyBlockerRef('decision:owner')).not.toBe('external-issue')
    // The sanctioned shapes are unchanged.
    expect(classifyBlockerRef('gh:Emasoft/ai-maestro#145')).toBe('external-issue')
    expect(classifyBlockerRef('amama:TRDD-LT5N2JA4')).toBe('cross-project')
    expect(classifyBlockerRef('TRDD-AAAA1111')).toBe('local')
  })

  it('a MALFORMED decision ref is still classified as `decision` — so it is reported, not dropped', () => {
    // `decision:` with no text names nobody. It must NOT be a local id (that would
    // report it as a missing card) and NOT be silently ignored (that would leave the
    // card parked on nothing).
    expect(classifyBlockerRef('decision:')).toBe('decision')
    expect(classifyBlockerRef('"decision:"')).toBe('decision')
  })

  it('a NEAR-MISS spelling is NOT a decision — a typo stays a local id and still errors', () => {
    // The discriminator is the EXACT `decision:` kind, never a fuzzy "contains a colon".
    // A catch-all class would accept `decison:owner` as a decision and silently never
    // clear it — the malformation would read as a legitimate blocker forever.
    expect(classifyBlockerRef('decison:owner')).toBe('local')
    expect(classifyBlockerRef('decisions:owner')).toBe('local')
  })
})

// ═══════════════ 2. THE PARTITION ═══════════════

describe('the three ref lists partition the field exactly', () => {
  it('a decision ref is in the decision list and NOWHERE else', () => {
    expect(decisionRefList(['decision:owner'])).toEqual(['decision:owner'])
    // NOT mangled: it must not appear as a card id.
    expect(localRefList('blocked-by', ['decision:owner'])).toEqual([])
    // NOT an external blocker: a decision is human-only, which is a different class.
    expect(externalRefList(['decision:owner'])).toEqual([])
  })

  it('the three lists together account for every ref, with none in two', () => {
    const refs = ['TRDD-AAAA1111', 'gh:Emasoft/ai-maestro#145', 'amama:TRDD-LT5N2JA4', 'decision:owner']
    const local = localRefList('blocked-by', refs)
    const external = externalRefList(refs)
    const decisions = decisionRefList(refs)
    expect(local).toEqual(['AAAA1111'])
    expect(external).toEqual(['gh:Emasoft/ai-maestro#145', 'amama:TRDD-LT5N2JA4'])
    expect(decisions).toEqual(['decision:owner'])
    // Every input landed in exactly one bucket.
    expect(local.length + external.length + decisions.length).toBe(refs.length)
  })

  it('the decision ref is kept RAW — the spelling IS the information', () => {
    expect(decisionRefList(['decision:owner must choose'])).toEqual(['decision:owner must choose'])
  })
})

// ═══════════════ 3. THE GRAPH ═══════════════

describe('a decision blocker carries no graph edge and is never an unknown blocker', () => {
  it('a card blocked on a decision reports decisionBlocker, NOT unknownBlocker', () => {
    const nodes = [node('DECBLK01', { column: 'blocked', decisionBlockers: ['decision:owner'] })]
    const vs = checkTrddInvariants(nodes)
    expect(vs.map((v) => v.kind)).toContain('decisionBlocker')
    // THE REGRESSION: this was `unknownBlocker` — the card was reported for naming a
    // blocker that does not exist, when the blocker it named is a human decision.
    expect(vs.map((v) => v.kind)).not.toContain('unknownBlocker')
    // And the detail names the decision, so a reader knows WHO owes it.
    expect(vs.find((v) => v.kind === 'decisionBlocker')?.detail).toContain('owner')
  })

  it('a MALFORMED decision ref is reported as malformedDecisionBlocker — never silently accepted', () => {
    const nodes = [node('DECBLK02', { column: 'blocked', decisionBlockers: ['decision:'] })]
    const vs = checkTrddInvariants(nodes)
    expect(vs.map((v) => v.kind)).toContain('malformedDecisionBlocker')
    expect(vs.map((v) => v.kind)).not.toContain('decisionBlocker')
    expect(vs.map((v) => v.kind)).not.toContain('unknownBlocker')
  })

  it('a decision blocker on a NON-blocked card still reports blockedNotBlocked', () => {
    // A decision IS a blocker, so a card carrying one is parked and must say so.
    const nodes = [node('DECBLK03', { column: 'dev', decisionBlockers: ['decision:owner'] })]
    expect(kinds(nodes)).toContain('blockedNotBlocked')
  })
})

// ═══════════════ 4 & 5. THE LINTER ═══════════════

describe('the corpus linter (TRDD-YNZO5DX4)', () => {
  it('a decision-blocked card is NOT reported GRAPH-UNKNOWN-BLOCKER', () => {
    write('tasks', 'TRDD-20260101_000000+0100-DECBLK01-x.md',
      good('DECBLK01', { column: 'blocked', 'blocked-by': '[decision:owner]', 'pre-block-column': 'dev' }))
    const r = lintCorpus(tmp)
    expect(idsOf(r, 'GRAPH-UNKNOWN-BLOCKER')).toEqual([])
    // The decision is reported under its OWN rule, as a WARN — the blocker is real, the
    // graph just carries no edge for it (the same contract a `gh:` blocker has).
    expect(idsOf(r, 'GRAPH-DECISION-BLOCKER')).toEqual(['DECBLK01'])
    expect(sevOf(r, 'GRAPH-DECISION-BLOCKER')).toEqual(['warn'])
  })

  it('a decision-blocked card is NOT reported BLOCKER-UNRESOLVED — a decision is not a missing card', () => {
    write('tasks', 'TRDD-20260101_000000+0100-DECBLK04-x.md',
      good('DECBLK04', { column: 'blocked', 'blocked-by': '[decision:owner]', 'pre-block-column': 'dev' }))
    // The live symptom: the ref was mangled to `DECISION`, and the linter reported a
    // card naming a blocker that resolves to no card in any zone.
    expect(idsOf(lintCorpus(tmp), 'BLOCKER-UNRESOLVED')).toEqual([])
  })

  it('a decision-blocked card is NOT reported BLOCKED-WITHOUT-BLOCKER — the decision IS the blocker', () => {
    write('tasks', 'TRDD-20260101_000000+0100-DECBLK05-x.md',
      good('DECBLK05', { column: 'blocked', 'blocked-by': '[decision:owner]', 'pre-block-column': 'dev' }))
    expect(idsOf(lintCorpus(tmp), 'BLOCKED-WITHOUT-BLOCKER')).toEqual([])
  })

  it('a decision NEVER auto-clears — a card whose card-blocker is terminal is still blocked', () => {
    // The card-blocker is done; the DECISION is not. A decision is human-only and never
    // auto-clears, so the card must NOT be reported RELEASED.
    write('archived', 'TRDD-20260101_000000+0100-DONE0001-x.md', good('DONE0001', { column: 'complete' }))
    write('tasks', 'TRDD-20260101_000000+0100-DECBLK06-x.md',
      good('DECBLK06', { column: 'blocked', 'blocked-by': '[TRDD-DONE0001, decision:owner]', 'pre-block-column': 'dev' }))
    const r = lintCorpus(tmp)
    expect(idsOf(r, 'BLOCKER-RELEASED')).toEqual([])
    // And the pending decision is named, so a reader knows why it is still parked.
    expect(idsOf(r, 'BLOCKER-DECISION-PENDING')).toEqual(['DECBLK06'])
  })

  it('a MALFORMED decision ref is REPORTED and the card stays blocked — it fails OPEN', () => {
    write('tasks', 'TRDD-20260101_000000+0100-DECBLK07-x.md',
      good('DECBLK07', { column: 'blocked', 'blocked-by': '["decision:"]', 'pre-block-column': 'dev' }))
    const r = lintCorpus(tmp)
    // REPORTED — a malformed predicate is never silently accepted.
    expect(idsOf(r, 'GRAPH-MALFORMED-DECISION-BLOCKER')).toEqual(['DECBLK07'])
    // FAIL OPEN — never released, never auto-cleared. The card stays parked, and the
    // pending-decision finding says it is MALFORMED rather than naming a decision
    // somebody owes.
    expect(idsOf(r, 'BLOCKER-RELEASED')).toEqual([])
    expect(idsOf(r, 'BLOCKER-DECISION-PENDING')).toEqual(['DECBLK07'])
    const f = r.findings.find((x) => x.rule === 'BLOCKER-DECISION-PENDING')
    expect(f?.message).toMatch(/MALFORMED/)
  })

  it('`blocked-by: []` on a blocked card STILL reports BLOCKED-WITHOUT-BLOCKER — that rule is CORRECT', () => {
    // The fix is that the decision spelling now WORKS, so the empty case is no longer
    // the only option. The empty case itself must keep failing: a card blocked on
    // nothing is a card that is silently abandoned.
    write('tasks', 'TRDD-20260101_000000+0100-EMPTYL01-x.md',
      good('EMPTYL01', { column: 'blocked', 'blocked-by': '[]', 'pre-block-column': 'dev' }))
    const r = lintCorpus(tmp)
    expect(idsOf(r, 'BLOCKED-WITHOUT-BLOCKER')).toEqual(['EMPTYL01'])
    expect(sevOf(r, 'BLOCKED-WITHOUT-BLOCKER')).toEqual(['error'])
  })
})

// ═══════════════ 6. THE WRITE GATE AGREES WITH THE LINTER ═══════════════

describe('the write-time gate and the linter AGREE (TRDD-YNZO5DX4)', () => {
  const ISO = '2026-01-01T00:00:00+0100'
  const baseFm = () => ({ column: 'blocked', 'blocked-by': '[decision:owner]', 'pre-block-column': 'dev' })
  const resolveNone = () => false
  const resolveAll = () => true

  it('the gate ACCEPTS a well-formed decision blocker', () => {
    // The gate used to resolve every `blocked-by` entry as a CARD id, so
    // `decision:owner` became `DECISION` and the write was refused for naming a card
    // that does not exist — while the linter accepted it. A gate and a linter that
    // disagree about one ref is the exact failure class this repo keeps fixing.
    const r = validateTrddFieldEdits({ 'blocked-by': '[decision:owner]', updated: ISO }, baseFm(), resolveNone, 'tasks')
    expect(r.ok).toBe(true)
  })

  it('the gate ACCEPTS a decision blocker whose text carries spaces', () => {
    const r = validateTrddFieldEdits(
      { 'blocked-by': '["decision: owner must choose"]', updated: ISO },
      baseFm(),
      resolveNone,
      'tasks',
    )
    expect(r.ok).toBe(true)
  })

  it('the gate REFUSES a MALFORMED decision blocker — the same shape the linter reports', () => {
    const r = validateTrddFieldEdits({ 'blocked-by': '["decision:"]', updated: ISO }, baseFm(), resolveNone, 'tasks')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/decision/i)
  })

  it('the gate still REFUSES an unknown CARD id — a decision is the only non-card spelling', () => {
    const r = validateTrddFieldEdits({ 'blocked-by': '[ZZZZ9999]', updated: ISO }, baseFm(), resolveNone, 'tasks')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/ZZZZ9999/)
  })

  it('the gate still REFUSES a non-empty blocked-by on a non-blocked card — a decision counts', () => {
    const r = validateTrddFieldEdits(
      { 'blocked-by': '[decision:owner]', updated: ISO },
      { ...baseFm(), column: 'dev' },
      resolveNone,
      'tasks',
    )
    expect(r.ok).toBe(false)
  })

  it('the SAME ref, through BOTH, gives the SAME verdict — the disagreement check', () => {
    // The cross-check, stated as a comparison rather than two separate assertions: the
    // linter's verdict on a ref and the gate's verdict on the same ref must agree, or
    // one of them is wrong and a write that the linter blesses is refused (or worse).
    const cases: Array<{ ref: string; linterOk: boolean; gateOk: boolean }> = [
      { ref: '[decision:owner]', linterOk: true, gateOk: true },
      { ref: '["decision: owner must choose"]', linterOk: true, gateOk: true },
      { ref: '["decision:"]', linterOk: false, gateOk: false },
      { ref: '[ZZZZ9999]', linterOk: false, gateOk: false },
    ]
    for (const c of cases) {
      write('tasks', 'TRDD-20260101_000000+0100-AGREEC01-x.md',
        good('AGREEC01', { column: 'blocked', 'blocked-by': c.ref, 'pre-block-column': 'dev' }))
      // The linter's verdict on a ref: a ref it does not accept as a legal blocker is
      // one it REPORTS — as an unknown blocker (a mangled card id) or as a malformed
      // decision ref. A legal decision blocker is reported under its own WARN rule,
      // which is not a rejection.
      const lr = lintCorpus(tmp)
      const lintOk = !idsOf(lr, 'GRAPH-UNKNOWN-BLOCKER').includes('AGREEC01') &&
        !idsOf(lr, 'GRAPH-MALFORMED-DECISION-BLOCKER').includes('AGREEC01')
      const gate = validateTrddFieldEdits(
        { 'blocked-by': c.ref, updated: ISO },
        { ...baseFm(), 'blocked-by': '[]' },
        resolveNone,
        'tasks',
      )
      expect(lintOk, `linter verdict for ${c.ref}`).toBe(c.linterOk)
      expect(gate.ok, `gate verdict for ${c.ref}`).toBe(c.gateOk)
      // The two must never disagree.
      expect(lintOk).toBe(gate.ok)
      fs.rmSync(path.join(tmp, 'tasks'), { recursive: true, force: true })
      fs.mkdirSync(path.join(tmp, 'tasks'), { recursive: true })
    }
    expect(resolveAll).toBeDefined()
  })
})

// ═══════════════ 7. THE ROUND-TRIP ═══════════════

describe('a decision blocker ROUND-TRIPS (TRDD-YNZO5DX4)', () => {
  it('the ref reads back byte-identical from the parsed frontmatter', () => {
    // A card written with a decision blocker must read back with the SAME ref — the
    // whole point of the fix is that the spelling survives a write/read cycle.
    const file = path.join(tmp, 'tasks', 'TRDD-20260101_000000+0100-ROUNDTR1-x.md')
    fs.writeFileSync(file, good('ROUNDTR1', { column: 'blocked', 'blocked-by': '[decision:owner]', 'pre-block-column': 'dev' }), 'utf8')
    const parsed = parseTrddFile(file, 'tasks')
    expect(parsed).not.toBeNull()
    expect(decisionRefList(parsed!.frontmatter['blocked-by'])).toEqual(['decision:owner'])
    // And the raw value is untouched — nothing rewrote it.
    expect(JSON.stringify(parsed!.frontmatter['blocked-by'])).toContain('decision:owner')
  })

  it('a decision ref written as a SCALAR reads back as a decision, not a card id', () => {
    const file = path.join(tmp, 'tasks', 'TRDD-20260101_000000+0100-ROUNDTR2-x.md')
    fs.writeFileSync(file, good('ROUNDTR2', { column: 'blocked', 'blocked-by': 'decision:owner', 'pre-block-column': 'dev' }), 'utf8')
    const parsed = parseTrddFile(file, 'tasks')
    expect(decisionRefList(parsed!.frontmatter['blocked-by'])).toEqual(['decision:owner'])
    expect(localRefList('blocked-by', parsed!.frontmatter['blocked-by'])).toEqual([])
  })
})