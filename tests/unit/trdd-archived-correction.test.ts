import { describe, it, expect } from 'vitest'
import { bodyClaimVerdict } from '@/lib/trdd-vocabulary'
import { archivedCorrectionVerdict, archivedEditRefusal } from '@/lib/pillar/trdd-candidate'
import { bodyStateClaimLines, parseBodyStateClaimLine } from '@/lib/trdd-body'

/**
 * ai-maestro#179 — IND rule 12's ONE narrow exception to the terminal freeze.
 *
 * The rule: "a FALSELY, MACHINE-VERIFIABLY contradicting body line MAY be removed". Before
 * this, no verb could express it, so a card that froze a false fact was unfixable by any
 * sanctioned route (the `edit`, `move` and `append` verbs all refused, and
 * `AIM_PILLAR_ALLOW_WRITE=1` does not reach the archive guard — it is a DIFFERENT guard from
 * the tool-level write gate).
 *
 * WHAT IS PINNED HERE, and why each one earns its place:
 *  - the THREE verdicts, because a bool cannot carry the distinction the rule draws: a
 *    contradiction is removable, an agreeing duplicate is not, and an unprovable claim is not;
 *  - the DISCRIMINATION, because a check that accepts everything is not a check. Every
 *    near-miss is a case the check MUST reject, and each rejection names WHY;
 *  - the DIFF shape, because the exception covers ONE line, and a check that only looked at
 *    the document (not at what the edit touched) would let a multi-line rewrite through;
 *  - the REPLACEMENT, because the rule permits REMOVING the false line or CORRECTING it —
 *    not replacing a frozen card's line with arbitrary prose.
 *
 * The CLI-level end of the same behaviour — the refusal TEXT an operator reads, and
 * `AIM_PILLAR_ALLOW_WRITE=1` not being a bypass — is pinned in
 * `tests/unit/trddgrep-archived-correction.test.ts`.
 */

const claim = (value: string): string => `**Status:** ${value}`

describe('bodyClaimVerdict — the ONE machine-verifiability predicate', () => {
  it('CONTRADICTS when the claim names a DIFFERENT pipeline position', () => {
    // `not-started` is in the v1 map and maps to `backburner`, so the contradiction is one a
    // machine proves rather than infers. This is the janitor#139 ruling's own example.
    expect(bodyClaimVerdict('Not started', 'complete')).toBe('contradicts')
    expect(bodyClaimVerdict('In progress', 'complete')).toBe('contradicts')
    expect(bodyClaimVerdict('dev', 'complete')).toBe('contradicts')
  })

  it('AGREES when the claim names the SAME position `column:` owns', () => {
    expect(bodyClaimVerdict('Complete', 'complete')).toBe('agrees')
    // The v1 spelling: `completed` maps to `complete`, so a card whose `column:` is
    // `complete` beside a body claim of `Completed` AGREES. Judging it a contradiction
    // would make the tool misreport a card that is telling the truth.
    expect(bodyClaimVerdict('Completed', 'complete')).toBe('agrees')
    expect(bodyClaimVerdict('Completed', 'completed')).toBe('agrees')
    // The one accepted inflection: `done` beside a terminal column.
    expect(bodyClaimVerdict('Done', 'complete')).toBe('agrees')
  })

  it('is UNPROVABLE for a claim that names no known pipeline position', () => {
    // The ruling's own exclusion clause, twice over: the line ADDS CONTEXT, and it CANNOT BE
    // MECHANICALLY PROVEN FALSE — "Implemented" names an ACTION that can predate the column.
    expect(bodyClaimVerdict('Implemented 2026-04-20 (tests shipped in task #250)', 'complete')).toBe('unprovable')
    expect(bodyClaimVerdict('Shipped last week', 'complete')).toBe('unprovable')
    // A leading clause the vocabulary does not know proves nothing.
    expect(bodyClaimVerdict('banana', 'complete')).toBe('unprovable')
  })

  it('is UNPROVABLE when there is no claim or no column to judge it against', () => {
    expect(bodyClaimVerdict('', 'complete')).toBe('unprovable')
    expect(bodyClaimVerdict('Not started', '')).toBe('unprovable')
  })

  it('reads the LEADING clause, so a trailing explanation does not hide the contradiction', () => {
    expect(bodyClaimVerdict('Not started — deferred until the API lands', 'complete')).toBe('contradicts')
    expect(bodyClaimVerdict('DONE — Phases 0-8 landed', 'complete')).toBe('agrees')
  })
})

describe('the ONE claim walker', () => {
  it('finds a claim on every spelling, and skips fenced and quoted lines', () => {
    const lines = [
      '---',
      'trdd-id: AAAAAAAA',
      '---',
      '',
      '**Status:** Not started',
      '```',
      '**Status:** Fenced',
      '```',
      '> **Status:** Quoted',
      'Status: In progress',
    ]
    const found = bodyStateClaimLines(lines)
    expect(found.map((c) => c.claim)).toEqual(['Not started', 'In progress'])
    // The index is into the ORIGINAL array, so a writer can rewrite exactly the line matched.
    expect(found[0].index).toBe(4)
  })

  it('declines on an unclosed frontmatter block (body and head cannot be told apart)', () => {
    expect(bodyStateClaimLines(['---', 'trdd-id: AAAAAAAA', '**Status:** Not started'])).toEqual([])
  })

  it('parseBodyStateClaimLine agrees with the walker', () => {
    expect(parseBodyStateClaimLine('**Status:** Not started')).toBe('Not started')
    expect(parseBodyStateClaimLine('Column: dev')).toBe('dev')
    expect(parseBodyStateClaimLine('# a heading')).toBeNull()
  })
})

describe('archivedCorrectionVerdict — the exception, on the DIFF', () => {
  // The claim sits at index CLAIM_INDEX (line CLAIM_LINE, 1-based) of this document.
  const CLAIM_INDEX = 5
  const CLAIM_LINE = CLAIM_INDEX + 1
  const doc = (claimValue: string, extra: string[] = []): string[] => [
    '---',
    'trdd-id: AAAAAAAA',
    'column: complete',
    '---',
    '',
    claim(claimValue),
    ...extra,
  ]

  it('PERMITS a one-line CORRECTION of a contradicting claim', () => {
    const prev = doc('Not started')
    const next = [...prev]
    next[CLAIM_INDEX] = claim('Complete')
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(true)
    if (v.ok) expect(v.claim).toBe('Not started')
  })

  it('PERMITS a one-line REMOVAL of a contradicting claim (the rule\'s own words)', () => {
    const prev = doc('Not started')
    const next = [...prev]
    next[CLAIM_INDEX] = ''
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(true)
  })

  it('REFUSES a line that is not a pipeline-state claim at all', () => {
    const prev = doc('Not started')
    const next = [...prev]
    next[CLAIM_INDEX] = '# a heading'
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('not-a-claim')
  })

  it('REFUSES replacing the false line with ARBITRARY PROSE', () => {
    // The check that looks only at the OLD line would let this through: the false claim would
    // be gone, and so would the sentence. The rule permits REMOVING or CORRECTING the false
    // line — not rewriting a frozen card's line into anything at all.
    const prev = doc('Not started')
    const next = [...prev]
    next[CLAIM_INDEX] = '## A section header the author never wrote'
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('not-a-claim')
  })

  it('REFUSES replacing the false line with a claim that is ALSO false', () => {
    const prev = doc('Not started')
    const next = [...prev]
    next[CLAIM_INDEX] = claim('In progress')
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('not-a-claim')
  })

  it('REFUSES an AGREEING claim — a duplicate is not a contradiction', () => {
    const prev = doc('Complete')
    const next = [...prev]
    next[CLAIM_INDEX] = claim('Completed')
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('agrees')
  })

  it('REFUSES an UNPROVABLE claim — a line that merely disagrees in wording', () => {
    const prev = doc('Implemented 2026-04-20 (tests shipped)')
    const next = [...prev]
    next[CLAIM_INDEX] = claim('Complete')
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('unprovable')
  })

  it('REFUSES a multi-line edit — the exception covers exactly ONE body line', () => {
    const prev = doc('Not started', ['## Acceptance'])
    const next = [...prev]
    next[CLAIM_INDEX] = claim('Complete')
    next[CLAIM_INDEX + 1] = '## Acceptance (rewritten)'
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE, CLAIM_LINE + 1], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('not-a-claim')
  })

  it('REFUSES a no-op — an unchanged line is not a correction', () => {
    const prev = doc('Not started')
    const next = [...prev]
    const v = archivedCorrectionVerdict(prev, next, [CLAIM_LINE], 'complete')
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.reason).toBe('not-a-claim')
  })
})

describe('archivedEditRefusal — the message an operator reads', () => {
  it('names the exception and what the check WOULD need, when no claim is in play', () => {
    const msg = archivedEditRefusal(
      { ok: false, reason: 'not-a-claim', detail: 'line 6 carries no pipeline-state claim' },
      'complete',
    )
    expect(msg).toMatch(/archived cards are immutable/)
    expect(msg).toMatch(/ONE exception/)
    expect(msg).toMatch(/MACHINE-VERIFIABLY/)
    // It must say what the tool WOULD need to check, or an operator cannot act on it.
    expect(msg).toMatch(/exactly ONE body line/)
    expect(msg).toMatch(/column: complete/)
  })

  it('says the claim does not QUALIFY, and why, when a claim IS in play', () => {
    const msg = archivedEditRefusal(
      { ok: false, reason: 'unprovable', detail: 'the claim "Implemented" cannot be proven false' },
      'complete',
    )
    expect(msg).toMatch(/does not qualify/)
    expect(msg).toMatch(/cannot be proven false/)
    // The two cases are DISTINGUISHABLE — the whole point of the second message.
    const notClaim = archivedEditRefusal(
      { ok: false, reason: 'not-a-claim', detail: 'no claim' },
      'complete',
    )
    expect(msg).not.toBe(notClaim)
  })
})
