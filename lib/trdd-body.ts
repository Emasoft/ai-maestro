/**
 * TRDD-I8UC56GZ — the acceptance-checklist walker, as a LEAF module.
 *
 * There were TWO of these. `countAcceptanceBoxes` in `lib/trdd-doctor.ts` decides whether
 * a card may enter a terminal column; `checkTrddBox` in `lib/trdd-store.ts` decides which
 * box the caller's ordinal N addresses. They were written from each other by READING, and
 * they had already diverged in two ways before the first release:
 *
 *   - the doctor's starts AFTER the frontmatter; the store's started at line 0, so a
 *     `- [ ]` above the closing fence would have shifted every ordinal by one;
 *   - the doctor's returns NOTHING for a card whose frontmatter never closes (it cannot
 *     tell body from head, so it declines to guess); the store's would have walked the
 *     whole malformed file and ticked something.
 *
 * Either divergence produces the same user-visible failure: a caller ticks box N, the
 * gate counts a different box N, and the card sits un-archivable with every visible box
 * ticked. Two implementations of one predicate is the exact drift this card exists to
 * remove — so there is now one, and both callers derive from it.
 *
 * A leaf on purpose: `trdd-doctor` imports `trdd-store`, so anything shared between them
 * that is not a leaf closes a cycle. This module imports nothing.
 */

/**
 * Where the body starts: after the closing `---`, or line 0 when there is no frontmatter
 * at all. `null` means the frontmatter OPENS and never closes — the one case where body
 * and head cannot be told apart, and the honest answer is to decline rather than guess.
 */
export function bodyStartIndex(lines: readonly string[]): number | null {
  if (lines[0]?.trimEnd() !== '---') return 0
  const close = lines.findIndex((l, i) => i > 0 && l.trimEnd() === '---')
  return close === -1 ? null : close + 1
}


/**
 * A pipeline-state claim found in a card's BODY — 3P-TRDD-10's second source of truth.
 *
 * ONE walker, TWO consumers: the corpus linter (which reports the claim against the card's
 * `column:`) and the archived-card write gate (which decides whether a caller may CORRECT a
 * machine-verifiably false claim on a frozen card). They must agree on WHERE a claim is, so
 * there is one walker and one exclusion set.
 */
export interface BodyStateClaim {
  /** 0-based index into the ORIGINAL lines array — what a writer needs to rewrite it. */
  index: number
  /** The raw claimed value, trimmed. */
  claim: string
}

/**
 * EVERY pipeline-state claim in the body, in document order.
 *
 * Matches `**Status:** X`, `**Column:** X`, and a line-initial `Status:` / `Column:`.
 *
 * Two exclusions, both of them the difference between a rule and a nuisance:
 *  - FENCED CODE is skipped. A rule that scans bodies for a pattern matches its OWN
 *    documentation: the TRDD that specifies this rule quotes `**Status:**` several times, so a
 *    naive implementation flags the card that defines it. Same self-match trap as a source
 *    scanner flagging its own pattern table.
 *  - BLOCKQUOTED lines (`> …`) are skipped — a quoted example or a relayed report is
 *    evidence, not the card's own claim.
 *
 * `index` is an index into the ORIGINAL lines array (0-based), so a writer can rewrite exactly
 * the line the rule matched — a literal string-replace would hit a fenced copy earlier in the
 * file, i.e. the self-match trap again, one layer down in the fixer.
 *
 * The fence handling is a TOGGLE, not a strip-by-regex: an unclosed fence then makes the rest
 * of the file fenced, which is the conservative direction (no claim found → nothing flagged,
 * nothing corrected). The regex form would have re-exposed the tail.
 *
 * An unclosed frontmatter block yields NO claims: body and head cannot be told apart then, and
 * the honest answer is to decline rather than guess.
 */
export function bodyStateClaimLines(lines: readonly string[]): BodyStateClaim[] {
  const start = bodyStartIndex(lines)
  if (start === null) return []
  const claims: BodyStateClaim[] = []
  let inFence = false
  for (let i = start; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence || /^\s*>/.test(line)) continue
    const claim = parseBodyStateClaimLine(line)
    if (claim !== null) claims.push({ index: i, claim })
  }
  return claims
}

/**
 * The claimed value on ONE line, or null when the line makes no pipeline-state claim.
 *
 * Matches `**Status:** X`, `**Column:** X`, and a line-initial `Status:` / `Column:`.
 *
 * ONE matcher, shared by the walker below and by the archived-card correction gate — a
 * second regex for the same shape is a second answer to "is this line a claim", and the
 * two answers would eventually disagree about which line a write is allowed to touch.
 */
export function parseBodyStateClaimLine(line: string | undefined): string | null {
  if (line === undefined) return null
  const m = line.match(/^\s*(?:\*\*(?:Status|Column):\*\*|(?:Status|Column):)\s*(\S.*)$/i)
  return m ? (m[1] ?? '').trim() : null
}

export interface AcceptanceBox {
  /** 0-based index into the ORIGINAL lines array — what a writer needs to rewrite it. */
  index: number
  /** The character between the brackets: ' ' open, or x/X/~ closed. */
  mark: string
  /** The line split around the mark, so a caller can rewrite only the mark. */
  prefix: string
  suffix: string
}

/**
 * Every acceptance checkbox in the body, in document order.
 *
 * Fenced code is skipped: a card that DOCUMENTS a checkbox in an example is not making a
 * promise, and counting it would make the terminal gate unsatisfiable by construction.
 */
export function acceptanceBoxes(lines: readonly string[]): AcceptanceBox[] {
  const start = bodyStartIndex(lines)
  if (start === null) return []
  const boxes: AcceptanceBox[] = []
  let inFence = false
  for (let i = start; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = line.match(/^(\s*[-*]\s\[)([ xX~])(\].*)$/)
    if (!m) continue
    boxes.push({ index: i, mark: m[2], prefix: m[1], suffix: m[3] })
  }
  return boxes
}

/** The gate's view: how many boxes, and how many still open. */
export function countAcceptanceBoxes(body: string): { total: number; open: number } {
  const boxes = acceptanceBoxes(body.split('\n'))
  return { total: boxes.length, open: boxes.filter((b) => b.mark === ' ').length }
}
