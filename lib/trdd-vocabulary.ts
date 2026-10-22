/**
 * TRDD-SCMPWF6R — the TRDD corpus grammar, as a LEAF module.
 *
 * Every constant here previously lived in `lib/trdd-graph.ts` or `lib/trdd-doctor.ts`,
 * each of which imports `lib/trdd-store.ts` (to read the corpus). The new write-time
 * gate (`lib/trdd-edit-guard.ts`) is called FROM `trdd-store.ts::editTrdd`, so if the
 * gate imported the grammar from either of those two files it would close a cycle:
 * store → guard → graph/doctor → store. Moving the grammar here — importing nothing
 * but `@/types/task` — breaks the cycle and gives the linter, the graph, and the
 * write gate ONE shared vocabulary instead of three copies that could each drift.
 *
 * `lib/trdd-graph.ts` and `lib/trdd-doctor.ts` re-export these same names so every
 * existing importer keeps compiling unchanged — the move is invisible to them.
 */
import { DEFAULT_STATUSES } from '../types/task'
import type { TrddZone } from './pillar/kinds'

/**
 * v1 TRDDs predate `column:` and carry a six-value `status:` instead. The IND base
 * says tools accept both and apply this mapping read-only. Without it a v1 file
 * reads as column `''`, which is in neither TERMINAL_DONE nor `blocked` — so the
 * day a v1 TRDD becomes someone's child, its parent would be reported as a false
 * completion for a child that finished years ago.
 */
export const V1_STATUS_TO_COLUMN: Readonly<Record<string, string>> = {
  'not-started': 'backburner',
  'in-progress': 'dev',
  completed: 'complete',
  failed: 'failed',
  blocked: 'blocked',
  superseded: 'superseded',
  // Not one of the six documented v1 values — a hand-written v2 folder-lifecycle
  // state in a v1 `status:` field. It is in the corpus (TRDD-1d4ea74e, the
  // package-manager migration the USER declined), and an unmapped status reads as
  // column '', which puts the card on no board at all. Map what exists, not what
  // the enum says should exist.
  cancelled: 'cancelled',
}

/** Columns the flock gate treats as done (IND base: complete|published|live|superseded). */
export const TERMINAL_DONE: ReadonlySet<string> = new Set([
  'complete',
  'completed',
  'published',
  'live',
  'superseded',
])

/**
 * The columns that ASSERT THE WORK WAS FINISHED — the flock gate's PARENT side.
 *
 * WHY THIS IS A SECOND SET, and not `TERMINAL_DONE`. The rule (aimaestro-trdd-approval.md,
 * § "A parent is COMPLETE only when its whole flock is") gates ONE column:
 *
 *     column: complete   requires  every id in (npt: ∪ eht:) sits in a terminal column
 *                              (complete | published | live | superseded)
 *
 * Those are TWO different lists, and the implementation had collapsed them into one
 * (`TERMINAL_DONE` used for both sides of the rule):
 *
 *   - the CHILD's list — the columns a child may sit in and still count as done. It
 *     INCLUDES `superseded`: a replaced child is finished, never open. That half was
 *     already right, and it stays right.
 *   - the PARENT's list — the columns that CLAIM the work was finished and are therefore
 *     gated on the flock. It does NOT include `superseded`: a superseded card is closed as
 *     REPLACED, never claims completion, and supersession is DESIGNED to leave work behind
 *     (ai-maestro#174, janitor#320).
 *
 * Using one set for both made a `superseded` parent trigger a completion gate it does not
 * belong to — the divergence between the rule as WRITTEN and the rule as IMPLEMENTED. This
 * constant is the fix: the parent side is the completion-claiming set, the child side stays
 * `TERMINAL_DONE`.
 */
export const COMPLETION_CLAIMING_COLUMNS: ReadonlySet<string> = new Set([
  'complete',
  'completed',
  'published',
  'live',
])


/**
 * Is this CHILD still OPEN, for the flock gate?
 *
 * OPEN means: not in an archived zone, and not in a terminal-done column. The
 * `TERMINAL_DONE` half is the rule's own list — `complete | published | live |
 * superseded` — so a SUPERSEDED child counts as DONE, exactly as the rule says
 * (ai-maestro-trdd-approval.md, § "A parent is COMPLETE only when its whole flock is":
 * "every id in (npt: ∪ eht:) sits in a terminal column (complete | published | live |
 * superseded)").
 *
 * The zone half is D2 (TRDD-MQE5D28T): an archived card keeps whatever column it had, so
 * the column alone no longer says "open" — an archived `dev` card is definitive history.
 */
export function isFlockChildOpen(column: string, zone: string): boolean {
  return zone !== 'archived' && !TERMINAL_DONE.has(column)
}

/**
 * Is this CHILD the parent's RECORDED SUCCESSOR — a different line of work the parent
 * knowingly handed over, rather than an unfinished hole the parent opened?
 *
 * The relationship is read from the corpus's OWN supersession fields, never from body
 * prose: `superseded-by:` (on the parent, naming what replaced it) or `supersedes:` (on
 * the child, naming what it replaces). Both spellings mean the same relation, and both
 * are carried by the corpus today (ai-maestro#174, janitor#320).
 *
 * WHY A SUCCESSOR IS NOT AN UNFINISHED CHILD: the parent's own change is done; the
 * successor is where the work CONTINUES. Holding the parent open for it would assert
 * that the parent never finished, which is the opposite of what a terminal parent says.
 *
 * This is the ONLY exemption the flock gate takes beyond the rule's own terminal list,
 * and it is deliberately narrow: it needs an EXPLICIT, corpus-recorded declaration. A
 * child with no such declaration is an open obligation and still fires.
 */
export function isRecordedSuccessor(
  parentId: string,
  childId: string,
  parentSupersededBy: readonly string[],
  childSupersedes: readonly string[],
): boolean {
  return parentSupersededBy.includes(childId) || childSupersedes.includes(parentId)
}

/**
 * Columns whose body is DEFINITIVE (IND base trdd-design-tasks.md step 12): every
 * `TERMINAL_DONE` column PLUS the terminal-but-not-shipped folder state `cancelled`.
 * `refused` is DELIBERATELY NOT here (owner ruling 2026-09-24, TRDD-MQE5D28T): a
 * refused proposal "remains in the proposals and can be edited and improved and
 * proposed again to the manager" — it is OPEN, not frozen, until its author archives
 * it. `failed` is DELIBERATELY excluded from this set too — a `failed` card in
 * design/tasks/ stays OPEN for retry.
 *
 * Owner rulings (2026-09-24), quoted verbatim because they are the whole reason
 * this is a two-part rule (column ∪ zone) rather than a flat column set:
 *
 *   1. "of course they stays open for retry. they can only marked as filed on an
 *      express MANAGER or CHIEF-OF-STAFF decision. Or, outside the harness, by a
 *      user or main agent decision."
 *   2. "failed in tasks -> retry / failed in archived -> frozen/ended (wrong road,
 *      never try again, lesson learned)"
 *   3. "frozen is an ambiguous term. it could suggest that the trdd can be
 *      unfrozen in the future. but if the MANAGER or the CHIEF-OF-STAFF archive a
 *      failed card, that card must never be tried anymore. so use another
 *      terminology."
 *   4. "why ended? don't we have failed? just failed in archived -> definitive"
 *
 * So `failed` is definitive only once it is ARCHIVED — `isDefinitiveCard` below
 * is the one predicate that adds that zone half; nothing should test
 * `DEFINITIVE_COLUMNS.has(column)` alone for a card that might be `failed`.
 */
export const DEFINITIVE_COLUMNS: ReadonlySet<string> = new Set([
  'complete',
  'completed',
  'superseded',
  'published',
  'live',
  'cancelled',
])

/**
 * Is this card's body DEFINITIVE (IND base §12 freeze)? True when the column is
 * in `DEFINITIVE_COLUMNS`, OR when the card's zone is `archived` — the zone half
 * is what makes a `failed` card definitive once archived while leaving a `failed`
 * card in `tasks/` open for retry (owner ruling 2026-09-24; see `DEFINITIVE_COLUMNS`
 * above). `refused` is neither: it is a column value that stays in `proposals/`
 * (never its own zone) and is never frozen by this predicate — a refused card is
 * open and editable until its author moves it to `archived/`.
 */
export function isDefinitiveCard(column: string, zone: TrddZone): boolean {
  return DEFINITIVE_COLUMNS.has(column) || zone === 'archived'
}


// Cards that actually SHIPPED — a hold on a dependency clears only when the dependency
// really landed. `superseded` is terminal but means the dependency was never satisfied,
// so a card blocked by a superseded dependency must stay blocked.
export const SHIPPED: ReadonlySet<string> = new Set([
  'complete', 'completed', 'published', 'live',
])

/** The 22 ratified kanban columns, plus the lifecycle values that bracket them. */
export const BRACKET_COLUMNS = ['proposal', 'planned', 'refused', 'completed', 'cancelled'] as const
export const VALID_COLUMNS: readonly string[] = [...DEFAULT_STATUSES, ...BRACKET_COLUMNS]

/**
 * Where a card with NO `column:` lands (spec 3P-TRDD-11, `PRRD G11.1`, USER 2026-08-23).
 *
 * It used to be a flat `todo`. That was correct while `design` sat AFTER `todo` — the card
 * landed at the head of the work queue and the next agent had to evaluate it. In 3.0.0
 * `design` moved BEFORE `todo`, so `todo` now asserts *approved AND designed*, and inserting
 * it would have the repairer manufacture two claims nobody made. Hence three-way, keyed on
 * what the card can actually prove about itself:
 *
 *   not approved            → `backburner`          (G3.1: backburner IS "not yet approved")
 *   approved, no design yet → `design`              (it needs designing before it can queue)
 *   approved, design present→ `design_ai_review`    (the design exists; it needs reviewing)
 *
 * ONE definition, called by every insertion site. The lint message and the two `--fix` sites
 * each used to spell `todo` by hand, which is three copies of a rule and two chances to drift
 * — and a `--fix` that repairs a shape the lint never described is the worst asymmetry a fix
 * pipeline can have, because the report is the only thing a human reads before running it.
 *
 * DELIBERATELY conservative on `approved:`: only a literal `true` counts. `false`, `rejected`,
 * absent, or unparseable all mean "cannot prove approval", and the safe landing for that is
 * `backburner` — a card parked one column early costs a move, a card queued as approved when
 * it was not is a false claim on the board.
 */
export function defaultColumnForMissing(fm: Record<string, unknown>): string {
  const truthy = (v: unknown) => v === true || String(v ?? '').trim().toLowerCase() === 'true'
  if (!truthy(fm['approved'])) return 'backburner'
  return truthy(fm['design-included']) ? 'design_ai_review' : 'design'
}

/**
 * Does this value name a point in the PIPELINE — in either the v2 or the v1 spelling?
 *
 * The one predicate for "a column value is sitting where it should not be". The linter,
 * `fixCorpus`, and the write gate MUST share it: the linter and fixer disagreed once (the
 * lint checked only `VALID_COLUMNS` while the fixer also accepted the v1 map), which made
 * the fixer repair a shape the linter never reported — the worst asymmetry a fix pipeline
 * can have, because the report is the only thing a human reviews before running `--fix`.
 *
 * Why it must key on the VALUE and never on the field name: `status:` is NOT a retired
 * duplicate of `column:` (USER ruling 2026-07-30). It carries a different aspect, and the
 * pillar specs already use it that way (`status: normative`). A pipeline value in it is
 * provably v1 residue; anything else is the field doing its own job.
 */
export function isPipelineStateValue(raw: string): boolean {
  const key = raw.trim().toLowerCase()
  if (!key) return false
  return Boolean(V1_STATUS_TO_COLUMN[key]) || VALID_COLUMNS.includes(key)
}


/**
 * Does a body's pipeline-state claim CONTRADICT the card's `column:` in a way a MACHINE can
 * prove?
 *
 * THE PREDICATE BEHIND IND rule 12's one narrow exception to the terminal freeze: "a FALSELY,
 * MACHINE-VERIFIABLY contradicting body line MAY be removed". Two consumers, one predicate:
 * the corpus linter (which reports the claim) and the archived-card write gate (which decides
 * whether a caller may correct it). A linter and a fixer keyed on two predicates is the drift
 * this repo has already been bitten by twice (the sibling rule shipped with a lint that
 * accepted one vocabulary and a fixer that accepted two).
 *
 * Three verdicts, because a BOOL cannot carry the distinction the rule draws:
 *
 *  - `contradicts` — the claim names a pipeline position, and that position is a DIFFERENT
 *    one from `column:`. A machine proves this: both sides are drawn from one vocabulary
 *    (the ratified column set and the v1 `status:` map), so "not-started beside `column:
 *    complete`" is arithmetic, not interpretation. This is the ONLY case rule 12 permits
 *    removing.
 *  - `agrees` — the claim names the SAME position `column:` already owns. Not a contradiction;
 *    a redundant second copy. Rule 12 does not permit removing it from a frozen card (the
 *    freeze protects the duplicate too), and the linter reports it as a WARN, not an error.
 *  - `unprovable` — the claim is not a pipeline position at all, or names one the vocabulary
 *    cannot map ("Implemented 2026-04-20 (tests shipped in task #250)"). Such a line ADDS
 *    CONTEXT, and "cannot be mechanically proven false" is the ruling's own exclusion clause.
 *    Never removable, never a contradiction.
 *
 * WHY A CLAIM THAT NAMES NO KNOWN POSITION IS NOT A CONTRADICTION. "Implemented" names an
 * ACTION, not a pipeline position: it can legitimately predate the column, and a date follows
 * the verb. A tool that called it false would be guessing which of two states the card is in —
 * the one thing 3P-TRDD-10 forbids. The comparison is therefore against the LEADING clause
 * only, and a leading clause the vocabulary does not know is `unprovable`, never
 * `contradicts`.
 */
export type BodyClaimVerdict = 'contradicts' | 'agrees' | 'unprovable'

/**
 * The normalized leading clause of a body state claim.
 *
 * Every real claim in this corpus carries an explanation ("Not started — deferred until…",
 * "DONE — Phases 0-8 landed in…"), so a whole-line key can never equal a column value: the
 * first cut of the sibling rule made agreement unreachable, and with it the WARN severity and
 * the only auto-repairable case. The leading clause is everything before the first dash,
 * parenthesis or period.
 */
function bodyClaimKey(claim: string): string {
  return claim
    .split(/\s+[—–]\s+|\s+-\s+|[.(]/)[0]
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
}

/**
 * The ONE verdict function for a body state claim against a card's `column:`.
 *
 * Two spellings are accepted for the claim's leading clause, and only two, because they are
 * the two we can PROVE: the column vocabulary itself and the v1 map (`V1_STATUS_TO_COLUMN`).
 * There is deliberately NO synonym table — "Done" beside `column: completed` reads as
 * agreement to a human and cannot be proven by a tool, so it is `unprovable` here, exactly as
 * the sibling rule leaves it undecidable. Inventing the synonyms would be the tool guessing at
 * which of two states a card is in.
 *
 * The ONE inflection accepted beyond the two vocabularies: `done` beside a terminal column.
 * It is not a synonym guess — it is the plain past participle of the terminal set itself, and
 * every reader (human or machine) reads `**Status:** Done` on a `column: completed` card as
 * agreement. Classifying that as a CONTRADICTION would be the tool misreporting, not the tool
 * being careful. Deliberately NOT extended to `implemented` / `shipped` / `fixed`, which name
 * an ACTION rather than the pipeline position and can legitimately predate the column.
 */
export function bodyClaimVerdict(claim: string, column: string): BodyClaimVerdict {
  if (!claim || !column) return 'unprovable'
  const key = bodyClaimKey(claim)
  // The ONE inflection accepted beyond the two vocabularies: `done` beside a terminal column.
  // It is not a synonym guess — it is the plain past participle of the terminal set itself, and
  // every reader (human or machine) reads `**Status:** Done` on a `column: completed` card as
  // agreement. Classifying that as a CONTRADICTION would be the tool misreporting, not the tool
  // being careful. Deliberately NOT extended to `implemented` / `shipped` / `fixed`, which name
  // an ACTION rather than the pipeline position and can legitimately predate the column.
  if (key === 'done') {
    return TERMINAL_DONE.has(column) ? 'agrees' : 'unprovable'
  }
  // A claim that names NO known pipeline position proves nothing: the ruling's own exclusion
  // clause covers exactly this ("never a line that … cannot be mechanically proven false").
  const inV1 = V1_STATUS_TO_COLUMN[key] !== undefined
  const inVocab = VALID_COLUMNS.includes(key)
  if (!inV1 && !inVocab) return 'unprovable'
  // TWO positions the claim may name, and BOTH must be honoured: the column vocabulary spells
  // it (`complete`), and the v1 `status:` map spells it (`completed` → `complete`). A card whose
  // `column:` is `completed` beside a body claim of `Completed` AGREES, and the map alone would
  // have called it a contradiction.
  if (key === column || V1_STATUS_TO_COLUMN[key] === column) return 'agrees'
  return 'contradicts'
}

/** Working columns — a card here is OPEN. `failed` is OPEN too: it is retryable. */
export const WORKING_COLUMNS = DEFAULT_STATUSES.filter(
  (c) => !['complete', 'published', 'live', 'superseded'].includes(c),
).concat('planned')

/** The authority ladder. A mandate is valid only if the issuer sits at or above the floor. */
export const AUTHORITY_RANK: Record<string, number> = {
  none: 0,
  orchestrator: 1,
  'chief-of-staff': 2,
  manager: 3,
  user: 4,
  maestro: 4, // the human owner, as this project names them
}

/**
 * The DEPRECATED `approval-tier:` decoded to the ladder rung it always meant. The overlay
 * retired the number because reading `2` required a lookup to learn it said "MANAGER"; the
 * field survives only as a read-alias on legacy cards, and is never written on a new one.
 *
 * This decodes against AUTHORITY_RANK above rather than carrying its own ordering — two
 * hand-maintained ladders is the footgun one level up, and the whole point of the migration
 * was to have ONE spelling per rung.
 */
export const TIER_TO_REQUIREMENT: Record<string, string> = {
  '0': 'none',
  '1': 'chief-of-staff',
  '2': 'manager',
  '3': 'user',
}

/**
 * Which zone a column belongs in. `null` means the column implies no constraint.
 *
 * MOVED HERE from `lib/trdd-doctor.ts` (TRDD-I8UC56GZ) so the write-time gate can ask
 * it without importing the 1725-line doctor — which imports `trdd-store` and
 * `trdd-graph`, and would put a corpus walker behind every write. It is pure grammar:
 * a column and one frontmatter field in, a zone out, no filesystem. The doctor
 * re-exports it, so every existing importer is unchanged.
 *
 * `import type` for TrddZone on purpose: `lib/pillar/kinds.ts` imports only `path`, so
 * even a value import would be acyclic — but the type is all this needs, and an erased
 * import cannot become the seam through which the leaf grows a dependency.
 */
export function expectedZone(column: string, fm: Record<string, unknown>): TrddZone | null {
  if (column === 'proposal') return 'proposals'
  // `refused` is a COLUMN, not a zone (owner ruling 2026-09-24) — a refused card
  // stays in `proposals/`, editable and re-proposable, until its author archives it.
  if (column === 'refused') return 'proposals'
  if (['completed', 'cancelled', 'superseded', 'published', 'live'].includes(column)) return 'archived'
  // `complete` is terminal ONLY when the TRDD ships nothing further. With
  // `release-via: publish|deploy` it still has publish/deploy stages ahead of it,
  // so it legitimately stays OPEN in design/tasks/.
  if (column === 'complete') {
    const via = String(fm['release-via'] ?? 'none').trim()
    return via === 'none' || via === '' ? 'archived' : null
  }
  if (WORKING_COLUMNS.includes(column)) return 'tasks'
  return null
}

/**
 * The DAY part of a frontmatter date, as `YYYY-MM-DD`, or `''` when there is none.
 *
 * Handles BOTH shapes on purpose. A YAML reader may hand back an ISO string or a parsed
 * `Date` depending on its timestamp settings, and which one it is here is not something a
 * rule should silently depend on: `String(someDate)` yields `"Fri Jul 31 2026 …"`, whose
 * first ten characters are not a date at all, so a string-only reader would compare garbage
 * and quietly grandfather every card forever. Both branches are pinned by tests rather than
 * one being assumed and the other left as dead code.
 *
 * MOVED HERE from `lib/trdd-doctor.ts` (TRDD-4P798U6P). `lib/trdd-store.ts` needed this same
 * day-part logic inside `advanceColumn`'s entry gate and could not import it — the doctor
 * imports FROM the store, so store -> doctor would close a cycle — so it re-derived a
 * byte-identical private copy under its own name. One copy here, imported by both,
 * removes the chance of the two silently drifting apart.
 */
export function frontmatterDay(v: unknown): string {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10)
  return String(v ?? '').trim().match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
}

/**
 * Does this card carry a park justification OTHER than `column === 'blocked'` or a
 * non-empty `blocked-by:` — both of which every caller checks separately, because one is
 * the very column the caller may be deciding to enter and the other already has its own
 * parsed-refs list? A FUTURE `review-after:`, or a `hub-blocked`/`fleet-ask` label.
 *
 * MOVED HERE from `lib/trdd-store.ts`'s own private other-park-form helper (TRDD-4P798U6P). The
 * store needed the doctor's PARKED predicate (TRDD-CV5KDCB7 in `lib/trdd-doctor.ts`) inside
 * `advanceColumn`'s entry gate and could not import it for the same store->doctor cycle
 * reason `frontmatterDay` above states, so it re-derived a private copy of this half too.
 * Two copies of one predicate is exactly the shape `.claude/rules/lessons-verification.md`
 * warns about (a linter and its own `--fix` drifted apart this way): the doctor decides what
 * counts as parked when it LINTS, the store decides separately when it GATES entry into
 * `blocked`, and the first time a fourth park form is added to only one of the two copies,
 * the tool either refuses a park the lint would accept or accepts one the lint later flags.
 *
 * `todayDay` is a parameter rather than computed inside this function so every caller uses
 * the exact local calendar day it already computed for its own message or log line — this
 * function constructs no `Date` of its own, so there is only one `new Date()` per caller to
 * reason about, not two that could read a different instant.
 *
 * `parkReason` returns WHICH form holds (first match wins, in the order below) so a caller
 * that prints "parked because X" prints the reason this predicate decided on, instead of
 * re-deriving one from the same fields — a second copy of the inputs is the drift this
 * extraction exists to remove. `isParkedByOtherForm` is the boolean view of the same call.
 */
export type ParkReason = 'review-after' | 'hub-blocked' | 'fleet-ask'

export function parkReason(fm: Record<string, unknown>, todayDay: string): ParkReason | null {
  // NOT `asList`: that is the REFERENCE-field parser and drops every non-id token, so
  // `labels: [governance, fleet-ask]` reads as [] through it (measured: doctor test F5 red).
  const rawLabels = fm['labels']
  const labels = (Array.isArray(rawLabels)
    ? rawLabels.map(String)
    : String(rawLabels ?? '').replace(/^\s*\[|\]\s*$/g, '').split(','))
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean)
  const reviewAfter = frontmatterDay(fm['review-after'])
  if (reviewAfter !== '' && reviewAfter > todayDay) return 'review-after'
  if (labels.includes('hub-blocked')) return 'hub-blocked'
  if (labels.includes('fleet-ask')) return 'fleet-ask'
  return null
}

export function isParkedByOtherForm(fm: Record<string, unknown>, todayDay: string): boolean {
  return parkReason(fm, todayDay) !== null
}

/**
 * The 3-stage `status:` lifecycle field (owner ruling, TRDD-MQE5D28T, 2026-09-24):
 * "there is the 3 stage life metadata field in the frontmatter … status … enforced
 * to the 3 values by the trddgrep linter." This is a SEPARATE aspect from `column:`
 * (USER ruling 2026-07-30 — see `isPipelineStateValue` above): `column:` is the
 * pipeline position within a stage, `status:` is which of the three folders the
 * card's whole life-stage belongs to. A card in `design/tasks/` moves through many
 * columns (`dev`, `testing`, `ai_review`, …) while its `status:` stays `tasked` the
 * entire time.
 *
 * ONE mapping, keyed on `TrddZone`, so the linter, the fixer, and every writer
 * share it — the STATUS-HOLDS-COLUMN-VALUE lesson (a linter and its own `--fix`
 * drifted apart because each hand-copied the same rule) applies here just as much.
 */
export const TRDD_STATUSES = ['proposed', 'tasked', 'archived'] as const
export type TrddStatus = (typeof TRDD_STATUSES)[number]

const ZONE_TO_STATUS: Readonly<Record<TrddZone, TrddStatus>> = {
  proposals: 'proposed',
  tasks: 'tasked',
  archived: 'archived',
}

/** The `status:` value a card in this zone MUST carry. */
export function statusForZone(zone: TrddZone): TrddStatus {
  return ZONE_TO_STATUS[zone]
}

/**
 * THE IDENTITY GRAMMAR of a card's identity fields — `created-by`, `current-owner`,
 * `assignee`, `approval-judge` (ai-maestro#168). Owner ruling 2026-09-24, verbatim: "author
 * can only be a main agent from a specific project folder, or the user (rare, the user
 * delegate the writing of trdd to the main agent usually), or (when inside the ai-maestro
 * harness) an agent with a specific name and id."
 *
 *   `user`                         the human owner
 *   `main-agent@<project-id>`      a project's main agent, outside the harness — the id from
 *                                  the project's PRRD, never a path (a path leaks a home dir
 *                                  and differs per machine)
 *   `<agent-name>#<agent-uuid>`    a harness agent — the uuid is what RESOLVES (names can be
 *                                  reused after a hard delete); the name is for readers.
 *                                  `#` keeps it one plain YAML scalar with no colon.
 *
 * A session label, an OS login or a bare name is NOT a legal author: those are the values the
 * survey found on every corpus of the machine, which is what the ruling objects to. Legacy
 * values stay READABLE (archived cards are immutable) — `parseTrddIdentity` simply answers
 * null for them, and every consumer treats null as "no identity".
 */
export type TrddIdentity =
  | { kind: 'user' }
  | { kind: 'main-agent'; projectId: string }
  | { kind: 'agent'; name: string; uuid: string }

// The project-id shape is the one `readProjectId` (lib/trdd-create.ts) accepts from the PRRD.
const MAIN_AGENT_IDENTITY = /^main-agent@([A-Za-z0-9][A-Za-z0-9._-]*)$/
// Agent names may start with `_` (the registry holds `_aim-*` service agents); ids are UUIDs.
const AGENT_IDENTITY =
  /^([A-Za-z0-9_][A-Za-z0-9._-]*)#([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Parse an identity-field value; null for anything outside the grammar (legacy values included). */
export function parseTrddIdentity(raw: string): TrddIdentity | null {
  const v = raw.trim()
  if (v === 'user') return { kind: 'user' }
  const m = MAIN_AGENT_IDENTITY.exec(v)
  if (m) return { kind: 'main-agent', projectId: m[1] }
  const a = AGENT_IDENTITY.exec(v)
  if (a) return { kind: 'agent', name: a[1], uuid: a[2].toLowerCase() }
  return null
}

export function formatTrddIdentity(id: TrddIdentity): string {
  if (id.kind === 'user') return 'user'
  if (id.kind === 'main-agent') return `main-agent@${id.projectId}`
  return `${id.name}#${id.uuid}`
}

/** The one-line human description of the grammar, for refusal messages. */
export const TRDD_IDENTITY_FORMS = '`user` | `main-agent@<project-id>` | `<agent-name>#<agent-uuid>`'

/**
 * The `decision:` BLOCKER spelling — a pending HUMAN decision, the one blocker kind that
 * is not another card and never resolves on its own.
 *
 * WHY IT LIVES HERE, IN THE LEAF MODULE. The IND base rule (`trdd-design-tasks.md`,
 * § `unblock-when:`) names `decision:` as the ONLY human-only predicate kind, and says a
 * malformed predicate MUST fail OPEN (stay blocked). The corpus linter
 * (`lib/trdd-doctor.ts`), the write-time gate (`lib/trdd-edit-guard.ts`) and the graph
 * (`lib/trdd-graph.ts`) must all AGREE on what a ref IS — a lint rule and a write gate
 * that disagree about one ref is the exact failure class this repo keeps fixing. The
 * graph imports the STORE, so the grammar cannot live there without closing
 * store -> graph -> store. `lib/trdd-vocabulary.ts` is the leaf all three can import.
 *
 * THE SPELLING. `decision:<who>` — a colon, then the person or role who owes the decision.
 * The text after the colon MAY contain spaces, so the value must be quoted in a YAML flow
 * list (`blocked-by: ["decision: owner must choose"]`); unquoted with a space it parses as
 * a MAP (`{decision: "owner must choose"}`), which the readers below also accept, so both
 * spellings work. A MALFORMED ref — `decision:` with no text after it — is NOT a decision
 * blocker: it is reported and the card stays blocked, never auto-cleared.
 *
 * WHY IT MUST NOT BE NORMALIZED. `normalizeTrddRef` slices a ref to its first 8 characters
 * and uppercases it — a join key, not a display string. Run over `decision:owner` it yields
 * `DECISION`, a fake card id, and the card is then reported GRAPH-UNKNOWN-BLOCKER for
 * naming a blocker that does not exist. A decision is not a card, so it must never reach
 * that join key at all: it is its own class, it is kept RAW, and it carries no graph edge.
 */
export const DECISION_BLOCKER_PREFIX = 'decision:'

/**
 * Strip the YAML QUOTES from a raw ref value, when it carries them.
 *
 * A flow-list entry is quoted when its text contains a space (`["decision: owner must
 * choose"]`), and the quotes are YAML SYNTAX — not part of the ref. A reader that keeps
 * them would see `"decision: owner must choose"` and never recognise the `decision:`
 * kind, so the spelling would be accepted by the writer and rejected by the reader.
 *
 * Only MATCHING outer quotes are stripped, and only one layer: a value that does not
 * start and end with the same quote character is returned unchanged.
 */
export function unquoteRef(raw: string): string {
  const s = raw.trim()
  if (s.length >= 2) {
    const first = s[0]
    if ((first === '"' || first === "'") && s[s.length - 1] === first) return s.slice(1, -1).trim()
  }
  return s
}

/**
 * A `decision:` ref and the text that follows the colon — or null when the ref is not a
 * decision ref at all. A decision ref with EMPTY text is MALFORMED, and the caller reports
 * it; it is not silently treated as a decision blocker.
 *
 * The `who` is the remainder, trimmed. A colon inside it (`decision: owner: the one`) is
 * fine — only the FIRST colon separates the kind from the text.
 */
export function parseDecisionBlocker(raw: unknown): { who: string } | null {
  // The YAML MAP form: `blocked-by: [decision: owner must choose]` parses as
  // `{decision: "owner must choose"}`, not as a string. The map form is the SAME
  // spelling — the same colon, the same kind — so it is read here too, or the
  // unquoted-with-a-space form would be the one spelling the tooling does not
  // understand.
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    const keys = Object.keys(obj)
    if (keys.length !== 1) return null
    const key = keys[0]
    if (key.toLowerCase() !== DECISION_BLOCKER_PREFIX.slice(0, -1)) return null
    const who = obj[key] === null || obj[key] === undefined ? '' : String(obj[key]).trim()
    return { who }
  }
  if (typeof raw !== 'string') return null
  const s = unquoteRef(raw)
  if (!s.toLowerCase().startsWith(DECISION_BLOCKER_PREFIX)) return null
  const who = s.slice(DECISION_BLOCKER_PREFIX.length).trim()
  // An EMPTY `who` is the MALFORMED shape, distinct from "not a decision ref at all".
  // Returned as `{ who: "" }` so the caller can report it as a malformation rather than
  // dropping it — a malformed predicate must fail OPEN, and silently dropping one would
  // leave a blocked card with an empty blocker list and no explanation.
  return { who }
}

/** Is this a `decision:` ref at all — well-formed OR malformed? */
export function isDecisionBlocker(raw: unknown): boolean {
  return parseDecisionBlocker(raw) !== null
}

/**
 * The RAW ref values of a reference field, before any normalization — the list every
 * reader of a `blocked-by:` value agrees on.
 *
 * WHY A SHARED OWNER. Three modules read a `blocked-by:` value: the graph
 * (`lib/trdd-graph.ts`), the corpus linter (`lib/trdd-doctor.ts`) and the write-time gate
 * (`lib/trdd-edit-guard.ts`, which cannot import the graph — store -> guard -> graph ->
 * store is a cycle). Each had its own idea of what a ref value IS, and a decision ref
 * read by two of them as a card id and by the third as text: the lint-versus-gate
 * disagreement this fix exists to end.
 *
 * A `decision:` ref is RECONSTRUCTED from the YAML map form
 * (`{decision: "owner must choose"}`) into the flat string `decision: owner must choose`,
 * so a reader sees the same spelling whichever YAML form the author used.
 */
export function refValues(v: unknown): string[] {
  const one = (x: unknown): string | null => {
    if (x === null || x === undefined) return null
    if (typeof x === 'string') {
      const s = x.trim()
      return s && s.toLowerCase() !== 'null' ? s : null
    }
    if (typeof x === 'object' && !Array.isArray(x)) {
      const obj = x as Record<string, unknown>
      const keys = Object.keys(obj)
      if (keys.length === 1 && keys[0].toLowerCase() === DECISION_BLOCKER_PREFIX.slice(0, -1)) {
        const who = obj[keys[0]] === null || obj[keys[0]] === undefined ? '' : String(obj[keys[0]]).trim()
        return `${DECISION_BLOCKER_PREFIX}${who}`
      }
      return null
    }
    return String(x).trim() || null
  }
  if (Array.isArray(v)) return v.map(one).filter((x): x is string => x !== null)
  const single = one(v)
  return single === null ? [] : [single]
}

/**
 * Split a RAW frontmatter ref value — the text a line-based writer put on the card — into
 * its entries. A flow-style list (`[a, b]`), a bare scalar (`a`), `[]` and `null`.
 *
 * The counterpart of `refValues` for the WRITE path, which sees text rather than parsed
 * YAML. QUOTES are stripped from every entry: they are YAML syntax, not part of the ref.
 *
 * A ref whose TEXT contains a comma is split in two. That is the documented constraint
 * of the predicate grammar (no comma inside one predicate), and a split entry is
 * reported as a malformed ref rather than silently accepted.
 */
export function splitFlowList(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '[]' || trimmed.toLowerCase() === 'null') return []
  const inner = trimmed.startsWith('[') && trimmed.endsWith(']') ? trimmed.slice(1, -1) : trimmed
  return inner
    .split(',')
    .map((s) => unquoteRef(s))
    .filter(Boolean)
}

/**
 * The VIOLATION a `decision:` ref carries, for a write-time gate — or null when the
 * value carries none.
 *
 * WHY A SHARED PREDICATE AND NOT ONE PER GATE. Two write paths judge a card's
 * frontmatter: `lib/trdd-edit-guard.ts` (the `edit` verb, through `editTrdd`) and
 * `lib/pillar/trdd-candidate.ts` (the `set` verb and the pillar edit guard). A lint
 * rule and a write gate that disagree about one ref is the exact failure class this
 * repo keeps fixing — and here the two gates ALREADY disagreed once: the `edit` path
 * refused a malformed decision ref while the `set` path accepted it, so the same ref
 * could be written by one verb and not the other. The predicate lives here, in the leaf
 * both import, so the verdict is ONE.
 *
 * A MALFORMED `decision:` ref — the colon with no text after it — names nobody, so it
 * records no reason the card is blocked. The IND base rule says a malformed predicate
 * MUST FAIL OPEN (stay blocked), and a malformed one that is ACCEPTED is a card parked
 * on nothing, which is exactly the silent abandonment BLOCKED-WITHOUT-BLOCKER exists to
 * catch. So the write is refused.
 */
export function decisionBlockerViolation(field: string, raw: string): string | null {
  if (field !== 'blocked-by') return null
  for (const entry of splitFlowList(raw)) {
    if (!isDecisionBlocker(entry)) continue
    const who = parseDecisionBlocker(entry)?.who ?? ''
    if (who === '') {
      return `"${field}" carries a MALFORMED decision ref (${JSON.stringify(entry)}) — no text after the colon, so it names nobody. Write \`decision:<who>\` (who owes the decision). A decision never auto-clears, so a malformed one leaves the card blocked forever`
    }
  }
  return null
}
