/**
 * TRDD-SCMPWF6R — validate-before-write gate for the TRDD corpus.
 *
 * `lib/trdd-store.ts::editTrdd` is the ONE funnel every write path in the system
 * goes through (the API route, the CLI, every lifecycle verb). Before this gate,
 * that function checked nothing but string-ness of each value — `edit --set
 * column=not-started` succeeded, and the corpus went from clean to carrying 158
 * cards with NO `column:` at all, discovered only later by `greptrdd validate`.
 * This module is the fix: refuse the write BEFORE it lands, so corruption is
 * impossible rather than merely detectable after the fact.
 *
 * IMPORTS THE VOCABULARY LEAF ONLY (`lib/trdd-vocabulary.ts`). `editTrdd` lives in
 * `lib/trdd-store.ts` and calls this module; `lib/trdd-graph.ts` (which owns the
 * richer id-resolution helpers `normalizeTrddRef`/`refList`) itself imports
 * `trdd-store.ts` to read the corpus. Importing trdd-graph from here would close a
 * cycle (store → guard → graph → store), so the handful of ref-parsing lines this
 * gate needs are re-derived locally instead — the grammar (what counts as a valid
 * column, a valid authority rung, …) stays a SINGLE source of truth in the leaf;
 * only the trivial string-shape parsing (strip `TRDD-`, split a flow-style list)
 * is duplicated, and it is trivial precisely so that duplication cannot drift.
 *
 * The one piece of "does this id exist" knowledge this gate needs (`resolveId`) is
 * INJECTED by the caller instead — `trdd-store.ts::editTrdd` passes
 * `(id) => Boolean(findTrdd(designDir, id))`, which is the only place `findTrdd`
 * needs to be in scope at all.
 */
import {
  VALID_COLUMNS,
  isDefinitiveCard,
  AUTHORITY_RANK,
  V1_STATUS_TO_COLUMN,
  expectedZone,
  TRDD_STATUSES,
  statusForZone,
  splitFlowList,
  isDecisionBlocker,
  parseDecisionBlocker,
  decisionBlockerViolation,
} from './trdd-vocabulary'
import type { TrddZone } from './pillar/kinds'
import { archivedWriteRefusal, WRITE_ONCE_FIELDS, RECORD_ONLY_FIELDS, recordOnlyRefusal } from './pillar/trdd-candidate'

export type EditGuardResult = { ok: true } | { ok: false; error: string }

/** Frontmatter fields that carry a TRDD-id reference (bare or flow-style list). */
const REF_FIELDS = ['blocked-by', 'npt', 'eht', 'parent-trdd', 'supersedes', 'superseded-by'] as const

/** Frontmatter fields whose value must be an ISO-8601 date. */
const DATE_FIELDS = ['created', 'updated', 'approval-datetime'] as const

/**
 * A FINISHED card not yet archived is frozen (IND base §12, kept by TRDD-MQE5D28T D5) —
 * nothing may edit its body or frontmatter except these two fields, which is exactly
 * why `editTrdd` always writes `updated` alongside whatever the caller asked for. An
 * ARCHIVED card has no carve-out at all (D8): `archivedWriteRefusal` refuses it first.
 */
const FROZEN_ALLOWED_FIELDS = new Set(['updated', 'superseded-by'])

/** Strip a `TRDD-` prefix, upcase, and take the first 8 chars — the corpus-wide join key. */
function normalizeRef(ref: string): string {
  return ref.trim().replace(/^TRDD-/i, '').toUpperCase().slice(0, 8)
}

/**
 * Parse a frontmatter reference VALUE — either a bare scalar (`parent-trdd: L55IYKL4`)
 * or a flow-style list (`blocked-by: [TRDD-ABCD1234, TRDD-EFGH5678]`) — into its
 * normalized ids. `[]` / `null` / empty ⇒ no references.
 */
function parseRefList(raw: string): string[] {
  return splitFlowList(raw)
    .filter((s) => !isDecisionBlocker(s))
    .map(normalizeRef)
    .filter(Boolean)
}

/** The `decision:` entries of a frontmatter reference VALUE — the human-only blockers. */
function decisionRefsFrom(raw: string): string[] {
  return splitFlowList(raw).filter((s) => isDecisionBlocker(s))
}

/** Same parse, applied to whatever value ALREADY sits in frontmatter (array, string, or absent). */
function refsFromCurrentValue(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v
      .filter((x) => !isDecisionBlocker(x))
      .map((x) => normalizeRef(String(x)))
      .filter(Boolean)
  }
  if (typeof v === 'string') return parseRefList(v)
  return []
}

/** The `decision:` entries ALREADY sitting in frontmatter (array, string, or absent). */
function decisionRefsFromCurrentValue(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x) => isDecisionBlocker(x)).map((x) => String(x).trim())
  if (typeof v === 'string') return decisionRefsFrom(v)
  return []
}

/** The effective column of a merged (current ∪ edit) frontmatter, applying the v1 `status:` fallback. */
function effectiveColumn(fm: Record<string, unknown>): string {
  const col = fm['column']
  if (typeof col === 'string' && col.trim()) return col.trim()
  const status = fm['status']
  if (typeof status === 'string') {
    const mapped = V1_STATUS_TO_COLUMN[status.trim().toLowerCase()]
    if (mapped) return mapped
  }
  return ''
}

function isIsoDate(raw: string): boolean {
  if (!raw.trim()) return false
  const d = new Date(raw)
  return !Number.isNaN(d.getTime())
}

/**
 * Validate a set of frontmatter field EDITS against a TRDD's CURRENT frontmatter,
 * refusing anything that would leave the card in a state the corpus grammar forbids.
 *
 * `fields` is the exact `{name: value}` map about to be written (every value a
 * plain string, per the line-based grep-first writer's own contract) — INCLUDING
 * `updated`, since `editTrdd` always writes it alongside the caller's edits and the
 * terminal-freeze rule below must see that it is present.
 *
 * `current` is the card's frontmatter BEFORE this edit (`ParsedTrdd.frontmatter`).
 *
 * `resolveId` answers "does a TRDD with this 8-char id exist anywhere in the
 * corpus?" — injected so this module never needs to read the filesystem itself.
 */
export function validateTrddFieldEdits(
  fields: Record<string, string>,
  current: Record<string, unknown>,
  resolveId: (id: string) => boolean,
  zone: TrddZone,
): EditGuardResult {
  // ── archived (D8) — checked BEFORE the definitive-card freeze, because the freeze's
  // two carve-outs (`updated`, `superseded-by`) belong to a FINISHED card not yet archived
  // (D5), never to an archived one. Moving this below the freeze would let them through. ──
  const archived = archivedWriteRefusal(zone, 'the field edit')
  if (archived) return { ok: false, error: archived }

  // ── identity and approval-record fields (#168) — the same rule the CLI gates apply,
  // judged on the API side without a string-vs-parsed comparison: a write-once field may
  // be written only while the card lacks it, a record-only field never. ──
  for (const field of WRITE_ONCE_FIELDS) {
    const was = current[field]
    if (field in fields && was !== undefined && was !== null && String(was).trim() !== '') {
      return { ok: false, error: `"${field}" is write-once — the card already carries it, and it may not be changed` }
    }
  }
  for (const field of RECORD_ONLY_FIELDS) {
    if (field in fields) {
      return { ok: false, error: recordOnlyRefusal(field) }
    }
  }

  // ── status is the life stage (owner ruling 2026-09-24) — one of three values, and the
  // one this card's folder implies; the linter reports anything else as an ERROR. ──
  if ('status' in fields) {
    const s = fields['status'].trim()
    if (!(TRDD_STATUSES as readonly string[]).includes(s) || s !== statusForZone(zone)) {
      return {
        ok: false,
        error: `"status" value "${fields['status']}" is not this card's life stage — a card in design/${zone}/ carries status: ${statusForZone(zone)}`,
      }
    }
  }

  // ── definitive-card freeze (IND base §12) — checked on the CURRENT column
  // AND CURRENT zone, never the resultant ones: a definitive card's whole point is
  // that nothing may move it. Uses `isDefinitiveCard` (owner ruling 2026-09-24), not
  // the narrower flock-done TERMINAL_DONE: a `failed` card in design/tasks/ is OPEN
  // for retry and becomes definitive only once archived — see the comment on
  // `DEFINITIVE_COLUMNS`/`isDefinitiveCard` in trdd-vocabulary.ts. ──
  const currentColumn = effectiveColumn(current)
  if (isDefinitiveCard(currentColumn, zone)) {
    for (const field of Object.keys(fields)) {
      if (!FROZEN_ALLOWED_FIELDS.has(field)) {
        return {
          ok: false,
          error: `TRDD is definitive (column "${currentColumn}" in design/${zone}/) — never reopened or retried; only "updated" and "superseded-by" may be edited, not "${field}"`,
        }
      }
    }
  }

  // ── the resultant merged frontmatter — what the card will read AFTER this write ──
  const merged: Record<string, unknown> = { ...current, ...fields }

  // ── column must be present and in the ratified vocabulary ──
  const resultColumn = effectiveColumn(merged)
  if (!resultColumn) {
    return {
      ok: false,
      error: `this write would leave "column" ABSENT — every TRDD must carry a column from the ratified set [${VALID_COLUMNS.join(', ')}]`,
    }
  }
  if ('column' in fields && !VALID_COLUMNS.includes(resultColumn)) {
    return {
      ok: false,
      error: `"column" value "${fields['column']}" is not in the ratified vocabulary [${VALID_COLUMNS.join(', ')}]`,
    }
  }

  // ── the resultant column must agree with the ZONE this card lives in (TRDD-5MN01NO8) ──
  // `editTrdd` never moves the file, so a column whose `expectedZone` disagrees with
  // `zone` would produce the same inert card TRDD-MWKCBLQN closed on the mint path —
  // e.g. `column: proposal` written onto a card sitting in `design/tasks/`. Reuse
  // `expectedZone` (the single arbiter `createTrdd`/`advanceColumn`/the doctor already
  // share) rather than a second column→zone table.
  // The exemption is load-bearing: this rule exists to stop an edit CREATING a
  // zone/column contradiction, never to freeze a card already in one. Without it, a
  // pre-existing ZONE-MISMATCH card becomes harder to edit than before this guard
  // existed — any edit bundling an UNCHANGED `column` with the fields a repair needs
  // would 400, and the error would point at promote/refuse/archive, which is not the
  // verb that fixes an already-mismatched card (the doctor's remedy is `git mv`).
  // A no-op re-write of the same value cannot make the state worse.
  //
  // The predicate is the EFFECTIVE column (`currentColumn`/`resultColumn`, both already
  // computed above via `effectiveColumn`), never the presence of a `column` FIELD — a
  // write of `status:` alone changes the effective column exactly as a `column:` write
  // does (v1 fallback), and keying on the field name let it skip this check entirely.
  const columnChanged = resultColumn !== currentColumn
  if (columnChanged) {
    const wantZone = expectedZone(resultColumn, merged)
    if (wantZone && wantZone !== zone) {
      return {
        ok: false,
        error: `"column" value "${resultColumn}" belongs in design/${wantZone}/, but this TRDD is in design/${zone}/ — edit does not move folders; use the promote/refuse/archive verb for that transition`,
      }
    }
  }

  // ── blocked-by non-empty ⟺ column: blocked (IND base) ──
  const resultBlockedBy =
    'blocked-by' in fields ? parseRefList(fields['blocked-by']) : refsFromCurrentValue(current['blocked-by'])
  // A `decision:` ref IS a blocker — it is why the card is parked — so it counts here
  // exactly like a card id. A card blocked on a pending human decision is blocked, and
  // the rule that a non-empty `blocked-by` requires `column: blocked` applies to it.
  const resultDecisions =
    'blocked-by' in fields
      ? decisionRefsFrom(fields['blocked-by'])
      : decisionRefsFromCurrentValue(current['blocked-by'])
  const resultAllBlockers = [...resultBlockedBy, ...resultDecisions]
  if (resultAllBlockers.length > 0 && resultColumn !== 'blocked') {
    return {
      ok: false,
      error: `"blocked-by" is non-empty ([${resultAllBlockers.join(', ')}]) but the resulting column is "${resultColumn}" — blocked-by non-empty requires column: blocked`,
    }
  }
  if (resultAllBlockers.length === 0 && resultColumn === 'blocked' && 'column' in fields) {
    return {
      ok: false,
      error: `column is being set to "blocked" but "blocked-by" would be empty — column: blocked requires a non-empty blocked-by`,
    }
  }

  // ── a MALFORMED decision ref is refused (TRDD-YNZO5DX4) ──
  //
  // `decision:` with no text after the colon names nobody, so it records no reason the
  // card is blocked. The IND base rule says a malformed predicate MUST FAIL OPEN — stay
  // blocked — and a malformed one that is ACCEPTED is a card parked on nothing, which is
  // exactly the silent abandonment BLOCKED-WITHOUT-BLOCKER exists to catch. So the write
  // is refused here, and the linter reports the same shape on a card that already carries
  // one. The two agree because they read the SAME grammar.
  {
    // The SHARED predicate — the same `decisionBlockerViolation` the `set` verb's gate
    // calls, so the two write paths cannot disagree about one ref (one of them already
    // did: the `edit` gate refused a malformed decision ref while `set` accepted it).
    const raw = 'blocked-by' in fields
      ? fields['blocked-by']
      : (typeof current['blocked-by'] === 'string' ? current['blocked-by'] : '')
    const violation = decisionBlockerViolation('blocked-by', raw)
    if (violation) return { ok: false, error: violation }
  }

  // ── every referenced TRDD id must resolve in the corpus ──
  for (const field of REF_FIELDS) {
    if (!(field in fields)) continue
    for (const ref of parseRefList(fields[field])) {
      if (!resolveId(ref)) {
        return {
          ok: false,
          error: `"${field}" references TRDD-${ref}, which does not resolve to any TRDD in the corpus`,
        }
      }
    }
  }

  // ── mandate authority: a self-issued mandate above your rank is a forged approval ──
  const mandateRaw = merged['mandate']
  const mandateIsTrue = mandateRaw === true || mandateRaw === 'true'
  if (mandateIsTrue) {
    const byRaw = String(merged['mandated-by'] ?? '').trim().toLowerCase()
    const floorRaw = String(merged['min-approval-requirement'] ?? 'none').trim().toLowerCase()
    const rankBy = AUTHORITY_RANK[byRaw === 'self' ? 'none' : byRaw]
    const rankFloor = AUTHORITY_RANK[floorRaw]
    if (rankBy === undefined || rankFloor === undefined) {
      return {
        ok: false,
        error: `mandate names an authority the ladder does not know (mandated-by="${byRaw}", min-approval-requirement="${floorRaw}") — the legal ladder is [${Object.keys(AUTHORITY_RANK).join(', ')}]`,
      }
    }
    if (rankBy < rankFloor) {
      return {
        ok: false,
        error: `mandate: true issued by "${byRaw}" (rank ${rankBy}) on a TRDD whose floor is "${floorRaw}" (rank ${rankFloor}) — that is not an approval, it is a forged one`,
      }
    }
  }

  // ── date fields parse as ISO-8601, and "updated" is never in the future ──
  for (const field of DATE_FIELDS) {
    if (!(field in fields)) continue
    const raw = fields[field]
    if (!isIsoDate(raw)) {
      return { ok: false, error: `"${field}" value "${raw}" does not parse as an ISO-8601 date` }
    }
    if (field === 'updated' && new Date(raw).getTime() > Date.now()) {
      return { ok: false, error: `"updated" value "${raw}" is in the future — never type a timestamp, read the clock` }
    }
  }

  return { ok: true }
}
