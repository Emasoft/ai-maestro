/**
 * TRDD-L55IYKL4 — what each of the three pillars IS, on disk.
 *
 * The three corpora look alike from a distance and are not. Measured, not assumed
 * (TRDD-L55IYKL4 finding F2):
 *
 *   TRDD  many files across 4 zone dirs   unit = one FILE     id in the FILENAME
 *   SPEC  6 files in design/specs/        unit = one CLAUSE   id in the BODY
 *   PRRD  ONE file, design/requirements/  unit = one BULLET   id in the LINE
 *
 * So the axis they differ on is not "where are the files" — it is **how many
 * records a document yields, and where the id lives**. A descriptor keyed on
 * "zones + filename grammar" fits exactly one of the three; forcing PRRD into
 * "a corpus of one zone holding one file" would be an abstraction over 1.5
 * consumers that Phase 3 would have to tear out.
 *
 * The generalization that fits all three: A CORPUS IS A SET OF DOCUMENTS, AND
 * EACH DOCUMENT YIELDS ONE OR MORE RECORDS. TRDD is the 1:1 case.
 *
 * DECLARATION vs CITATION is a first-class distinction here, not a detail. A spec
 * clause is DECLARED line-anchored in backticks (`` `3P-KAN-06` **name** — … ``)
 * and CITED anywhere in prose. Conflating them is what would make the Phase-4 DAG
 * lint flag the 18 provenance mentions that NPT LXLK7XGX catalogued — a wall of
 * false positives, which is how a linter gets routed around.
 */

import path from 'path'
import { corpusIdentity } from '@/lib/corpus-identity'

export type PillarName = 'trdd' | 'prrd' | 'spec'

/**
 * How a document yields records — the ONE axis the three pillars differ on.
 *
 * `per-document` never scans the body, so the TRDD path costs exactly what it
 * costs today. `per-line` scans, but only for the declaration pattern.
 */
export type RecordSource =
  /** One record per document; the id is in the FILENAME. (TRDD) */
  | { mode: 'per-document'; idFromFilename: (fileName: string) => string | null }
  /** N records per document; each DECLARATION line yields one. (PRRD, SPEC) */
  | {
      mode: 'per-line'
      declarationRe: RegExp
      idFromMatch: (m: RegExpExecArray) => string
      /**
       * Declaration-vs-citation discriminator (TRDD-IG1MMYFA). A LINE-LEADING
       * citation (`` `AIO-RULE-01` is the only path. ``) matches `declarationRe`
       * exactly like the real declaration does, so when several lines of ONE
       * document match for the SAME normalized id, only one may yield a record:
       * the first line that ALSO matches this pattern (the bold-named declaration
       * form), else the first matching line. Measured on the live corpus: the
       * bold form wins for `AIO-RULE-01` (:91 over the :328 citation) and
       * `GOV-INV-16` (:2047 over the EARLIER :1387 citation — which is why
       * first-occurrence alone is not enough), and single-occurrence unnamed
       * declarations (`RP-SKILL-MENU-01`) still yield. Absent → every match
       * yields (PRRD keeps duplicates VISIBLE so the lint can report them).
       */
      preferDeclaration?: RegExp
    }

export interface PillarKind {
  name: PillarName
  /**
   * Noun used in error messages — "no TRDD corpus at …". Callers gate on these
   * strings (the CLIs and their tests), so it is part of the contract, not decor.
   */
  label: string
  /**
   * Where this pillar's corpus root sits UNDER the project's `design/` dir. `''`
   * means `design/` itself.
   *
   * It lives here because two consumers already needed it and one of them had
   * hardcoded its own copy (`scripts/pillars-lint.mjs` carried a
   * `{trdd: designDir, spec: designDir/specs, prrd: designDir/requirements}`
   * literal). A second consumer copying that literal is the moment the two start
   * drifting — and a CLI pointed at the wrong root does not fail, it reports a
   * confident "0 records" about a corpus it never read.
   */
  corpusSubdir: string
  /**
   * Zone subdirectories under the corpus root, in scan order. `''` means the root
   * itself — which is how a zone-less pillar (PRRD) and a flat one (SPEC) fit the
   * same walk without a special case.
   */
  zones: readonly string[]
  /** Is this filename one of this pillar's documents? */
  isDocument(fileName: string): boolean
  source: RecordSource
  /** Canonical id form, for comparison across a citation and a declaration. */
  normalizeId(raw: string): string
  /** Matches a CITATION of this pillar's ids anywhere in prose. NOT the declaration. */
  citationRe: RegExp
}

// ── TRDD ─────────────────────────────────────────────────────────────────────

// v2 — TRDD-<YYYYMMDD_HHMMSS±HHMM>-<ID8>-<slug>.md. The timestamp itself may contain
// a `-` (negative GMT offset), so the id is extracted positionally, never by splitting.
//
// THE STAMP SEGMENT IS WRITTEN ONCE. Every pattern that has to recognise a v2 name is
// BUILT from `TRDD_V2_STAMP`: the id-extraction pattern below, the split in
// `splitTrddFilename`, and the "v2-SHAPED but not v2-matching" guard. A second copy of
// the grammar is a second dialect, and its failure mode is a DISAGREEMENT rather than a
// crash: a name the id-extraction pattern accepts and the split pattern does not makes
// the two functions read DIFFERENT cards out of the SAME filename, and the rename path
// trusts them to agree.
const TRDD_V2_STAMP = 'TRDD-\\d{8}_\\d{6}[+-]\\d{4}-'

// GROUP 1 = the stamp segment · GROUP 2 = the id · GROUP 3 = the slug. ONE pattern
// serves BOTH consumers: `trddIdFromFilename` reads the id, `splitTrddFilename` reads
// the prefix (group 1 + group 2 + the separator) and the slug.
const TRDD_V2_FILENAME_RE = new RegExp(`^(${TRDD_V2_STAMP})([A-Za-z0-9]{8})-(.+)\\.md$`)

// The "v2-SHAPED but not v2-matching" guard — the same stamp source, so it cannot drift
// from the pattern above. No `i` flag, deliberately: the v2 name is uppercase, and a
// lowercase `trdd-20260101_…` is not a v2 name (it never was, and making it one would
// hand the v1 branch a stamp to read as an id).
const TRDD_V2_SHAPE_RE = new RegExp(`^${TRDD_V2_STAMP}`)

// v1 — TRDD-<uuid|8hex>-<slug>.md, no timestamp segment. SEVEN of these exist and ALL
// SEVEN carry live frontmatter (measured 2026-10-20 over `design/`); matching only v2
// made every one invisible to the store. Both tails occur, so the uuid remainder is
// optional. A v2 name cannot reach this pattern: its 8 leading digits are followed by
// `_`, never `-`. v2 is tried first regardless.
//
// GROUP 1 = the prefix · GROUP 2 = the id · GROUP 3 = the slug — the same one-source
// shape as the v2 pattern, and for the same reason: `trddIdFromFilename` and
// `splitTrddFilename` must never read different cards out of the same filename.
const TRDD_V1_FILENAME_RE =
  /^(TRDD-([0-9a-f]{8})(?:-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?-)(.+)\.md$/i

export function trddIdFromFilename(name: string): string | null {
  const v2 = name.match(TRDD_V2_FILENAME_RE)
  if (v2) return v2[2].toUpperCase()
  const v1 = name.match(TRDD_V1_FILENAME_RE)
  return v1 ? v1[2].toUpperCase() : null
}

/**
 * The slug a card's TITLE derives into — the ONE derivation, shared by the create path
 * (`lib/trdd-create.ts`, which mints the name) and the rename path (`lib/trdd-store.ts`,
 * which keeps it in step when the title changes). Two copies of this expression are two
 * grammars, and a card minted by one and renamed by the other would carry a filename no
 * reader could derive from its title.
 *
 * The shape is the one the create path has always used: lowercased, every run of
 * non-alphanumerics collapsed to a single dash, no leading or trailing dash, at most 60
 * characters, and `untitled` for a title that carries no alphanumerics at all.
 */
export function trddSlugFromTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled'
}

/**
 * A TRDD filename, split into the part that IDENTIFIES the card and the SLUG TAIL that
 * the title derives.
  // GROUP 2 is the id in both patterns — the identifying groups come first so that
  // ONE pattern can serve the id-extraction AND the split (see `splitTrddFilename`).
 *
 * The identifying part is preserved VERBATIM when a card is renamed, and it is not the
 * same shape for a v2 and a v1 name:
 *
 *   v2 — `TRDD-<stamp>-<id8>-<slug>.md`  (the stamp may itself carry a `-`, so the id
 *        is taken POSITIONALLY, never by splitting on a dash)
 *   v1 — `TRDD-<id8>[-<uuid>]-<slug>.md`  (no stamp at all)
 *
 * Only the tail after the last identifying separator is the slug, so renaming a v1-era
 * card keeps its v1-era name SHAPE — the id stays exactly where the id-extraction
 * grammar finds it, and no reader has to learn a second filename dialect.
 *
 * A v2-SHAPED NAME IS NEVER CLAIMED BY THE v1 BRANCH. `TRDD-20260101_120000+0200-…`
 * begins with eight hex digits, so the v1 pattern would read `20260101` as an id and
 * the rest as the slug — and a rename built on that would DESTROY the stamp and the
 * real id. The v2 pattern is tried first and matches every well-formed v2 name, so this
 * is a guard against a MALFORMED v2 name, not against the normal case: such a name is
 * REFUSED (null) rather than mangled, because a card whose id segment is wrong is
 * unreachable by every id-based query while still being on disk.
 *
 * Returns null for a name that is not a TRDD filename at all — a shape no card can
 * carry, since the store only ever resolves cards through this same grammar.
 */
export function splitTrddFilename(name: string): { prefix: string; slug: string } | null {
  const v2 = name.match(TRDD_V2_FILENAME_RE)
  // The v2 prefix is RECONSTRUCTED from the captured groups (stamp + id + the
  // separator) rather than captured as one: the layout the pattern enforces makes the
  // two the same string, so nothing is lost, and the pattern stays the single source.
  if (v2) return { prefix: v2[1] + v2[2] + '-', slug: v2[3] }
  // v2-SHAPED but not v2-matching (a malformed id segment): refuse rather than let the
  // v1 branch read the stamp as the id.
  if (TRDD_V2_SHAPE_RE.test(name)) return null
  const v1 = name.match(TRDD_V1_FILENAME_RE)
  if (v1) return { prefix: v1[1], slug: v1[3] }
  return null
}

// The typed zone tuple lives HERE so `TRDD_KIND.zones` and the `TrddZone` union
 * ONE GRAMMAR, ONE SOURCE. The patterns used here are the SAME constants
 * `trddIdFromFilename` uses — `TRDD_V2_FILENAME_RE` and `TRDD_V1_FILENAME_RE` — not
 * look-alike copies of them. Two copies of a filename grammar are two dialects, and
 * the failure mode is not a crash but a DISAGREEMENT: a name the id-extraction pattern
 * accepts and the split pattern does not (or the reverse) makes the two functions read
 * DIFFERENT cards out of the SAME filename. The rename path depends on them AGREEING —
 * it derives the card's new name from the split and relies on the id-extraction to keep
 * the card reachable — so a divergence renames a card out from under its own id, and a
 * card whose id segment is wrong is unreachable by every id-based query while still
 * being on disk. The one pattern that is NOT shared — the "v2-SHAPED but not
 * v2-matching" guard — is built from the same `TRDD_V2_STAMP` source string, so it
 * cannot drift either.
 *
// cannot drift apart; `lib/trdd-store.ts` re-exports both as its public API.
//
// `refused` is DELIBERATELY NOT a zone (owner ruling 2026-09-24, quoted in full on
// TRDD-MQE5D28T): "i only asked for refused to be a metadata, not a folder … i would
// prefer to not have a refusal folder." A refused proposal stays IN `proposals/` —
// editable, and re-proposable — it is a COLUMN VALUE only. See `expectedZone` in
// `lib/trdd-vocabulary.ts` for where `column: refused` resolves to.
export type TrddZone = 'proposals' | 'tasks' | 'archived'
export const TRDD_ZONES: readonly TrddZone[] = ['proposals', 'tasks', 'archived']

export const TRDD_KIND: PillarKind = {
  name: 'trdd',
  label: 'TRDD',
  // The zone dirs sit directly under `design/`, so the corpus root IS the design dir.
  corpusSubdir: '',
  zones: TRDD_ZONES,
  isDocument: (n) => n.endsWith('.md') && trddIdFromFilename(n) !== null,
  source: { mode: 'per-document', idFromFilename: trddIdFromFilename },
  normalizeId: (raw) => raw.trim().replace(/^TRDD-/i, '').toUpperCase(),
  citationRe: /\bTRDD-([A-Z0-9]{8})\b/g,
}

// ── SPEC ─────────────────────────────────────────────────────────────────────

// A clause is DECLARED line-anchored in backticks: `3P-KAN-06` **name** — prose.
//
// GRAMMAR RE-DERIVED FROM A FULL-CORPUS MEASUREMENT (TRDD-IG1MMYFA, 2026-08-15 — every
// line-leading backtick token across design/specs/*.md inventoried and classified; the
// previous `{2,4}-{2,8}-\d{2}` shape was measured on ONE file and under-matched 44 live
// clauses). Families measured: `3P-XXX-NN` `AIO-XXXX-NN` `GOV-XXX-NN` `STS-XXX-NN`
// (three segments) · `TERM-NN` `COMM-NN` `TITLES-NN` `PERM-NN` `OVERVIEW-NN` `BND-NN`
// (two segments) · `RP-SKILL-MENU-NN` (four) · `RP-ASSISTANT-NN` (9-char middle) ·
// `STS-R0.1`-style (dotted tail) · `RP-TOML-SHAPE` (word tail, no digits). The covering
// shape: ALL-CAPS dash-joined segments — first segment 2+ alnum, one or more further
// segments (dots allowed past the first).
//
// DELIBERATELY EXCLUDED, both measured in the same inventory: single-segment dotted
// governance-rule ids (`R17.1`, `G1.1`, `R41.enf-token`) — those are GOVERNANCE-RULES.md's
// namespace, CITED by governance-spec, not declared as spec clauses (no dash → no match);
// and template meta-tokens (`STS-<FAMILY>-NN` — the `<` breaks the segment class).
const SPEC_DECLARATION_RE = /^`([A-Z0-9]{2,}(?:-[A-Z0-9.]{1,10})+)`/

export const SPEC_KIND: PillarKind = {
  name: 'spec',
  label: 'spec',
  corpusSubdir: 'specs',
  // Flat today. `proposals/` and `archived/` exist but are EMPTY (verified with
  // find(1) — an earlier glob-based count of mine said 65 and was meaningless).
  // They are listed so a spec that lands there is not silently invisible.
  zones: ['', 'proposals', 'archived'],
  isDocument: (n) => n.endsWith('.md') && n !== 'README.md',
  source: {
    mode: 'per-line',
    declarationRe: SPEC_DECLARATION_RE,
    idFromMatch: (m) => m[1].toUpperCase(),
    // The bold-named form `` `ID` **name** `` wins over a line-leading citation of the
    // same id; else first occurrence. See the RecordSource field's doc for the measured
    // cases that force exactly this rule.
    preferDeclaration: /^`[^`]+` \*\*/,
  },
  normalizeId: (raw) => raw.trim().toUpperCase(),
  // NOT widened alongside the declaration grammar, deliberately: the generic all-caps
  // dashed shape as a PROSE-WIDE citation matcher would claim `UTF-8`-class tokens and
  // flood the DAG lint with unresolvable "citations". Widening this is TRDD-IG1MMYFA's
  // open tail — it needs its own before/after `yarn pillars:lint` diff, not a ride-along.
  citationRe: /\b([A-Z0-9]{2,4}-[A-Z]{2,8}-\d{2})\b/g,
}

// ── PRRD ─────────────────────────────────────────────────────────────────────

// One file, and its records are bullet lines: `- **G1.2** — prose`. Verified against
// two real PRRDs in sibling repos (this repo has none yet — which is precisely why
// the shape had to be checked somewhere it exists rather than imagined).
//
// The number is globally unique across G and S; promote/demote flips ONLY the letter.
// So the canonical id is the NUMBER — `normalizeId` drops the letter, which is what
// makes a citation by number resolve regardless of the tier it currently sits in.
const PRRD_DECLARATION_RE = /^\s*-\s+\*\*([GS])(\d+\.\d+)\*\*/

export const PRRD_KIND: PillarKind = {
  name: 'prrd',
  label: 'PRRD',
  corpusSubdir: 'requirements',
  zones: [''],
  isDocument: (n) => n === 'PRRD.md',
  source: {
    mode: 'per-line',
    declarationRe: PRRD_DECLARATION_RE,
    // Keep the letter in the record id so a reader can see the tier; comparison
    // goes through normalizeId, which drops it.
    idFromMatch: (m) => `${m[1]}${m[2]}`,
  },
  normalizeId: (raw) => raw.trim().replace(/^PRRD\s+/i, '').replace(/^[GS]/i, ''),
  citationRe: /\bPRRD\s+([GS]\d+(?:\.\d+)?)\b/g,
}

export const PILLAR_KINDS: Record<PillarName, PillarKind> = {
  trdd: TRDD_KIND,
  prrd: PRRD_KIND,
  spec: SPEC_KIND,
}

/**
 * The design/ directory basename, and the one place `cwd + "/design"` is computed.
 *
 * Measured: seven call sites independently re-derived this default —
 * lib/pillar/cli.ts, lib/trdd-store.ts, scripts/pillars-lint.mjs, scripts/trdd-doctor.mjs,
 * scripts/trdd-watchdog.mjs, scripts/gen-trdd-fixture.mjs, and scripts/pillar-cli (bash,
 * cannot import this — its literal carries a comment pointing back here). Seven places
 * that must agree about one fact could disagree silently; this is the one source of truth.
 */
export const DESIGN_DIRNAME = 'design'

/** `<cwd>/design`, absolute. The default every CLI/script falls back to when no
 *  `--design-dir` was given. */
export function defaultDesignDirFor(cwd: string = process.cwd()): string {
  return path.join(cwd, DESIGN_DIRNAME)
}

/**
 * The three corpus scopes. The PATH is authoritative; a card's `scope:` field is a
 * lint target when the two disagree (ai-maestro#163).
 */
export type CorpusScope = 'project' | 'local' | 'user'

/**
 * This pillar's corpus root, given a `design/` dir.
 *
 * The ONE place the mapping lives. Every caller that resolves a pillar root — the
 * CLIs, the cross-pillar lint — goes through here, so a project that reorganises
 * `design/` changes one line rather than N literals that agree until they don't.
 *
 * project (default) — byte-identical to the pre-scope behaviour: designDir joined
 * with the kind's subdir, nothing else.
 *
 * local — <project-root>/.claude/local/design/<subdir> (gitignored, ai-maestro#163),
 * deriving project-root as designDir's parent, so every caller keeps passing the same
 * designDir it already computes for project scope.
 *
 * user — resolves like project. When the caller has already named the corpus there is
 * no group to look up, and refusing on that ground was a layering defect that made a
 * valid scope unreachable by the tools that must write it. WHO may use a given group
 * is access control, one layer up (ai-maestro#164).
 *
 * NOTE ON A GUARD THAT WAS HERE AND IS DELIBERATELY GONE. A version of this function
 * threw when a user-scope request resolved onto a non-user path. It was correct and it
 * was unreachable: the throw fires on a scope->path call, no caller passes 'user', and
 * the work that will create such callers has not landed. Its docstring was wrong three
 * times running, in the same direction, which is evidence of an unsettled contract
 * rather than a careless author — the shape of a user corpus is a decision that belongs
 * with groups (ai-maestro#164), not ahead of them. The KNOWLEDGE it carried survives as
 * isUserCorpusPath below, which is pure and which the scope classifier actually uses.
 * Re-introduce the throw in the commit that adds the first real `scope: 'user'` caller,
 * where it can be tested against a path something reaches.
 */
export function corpusRootFor(designDir: string, kind: PillarKind, scope: CorpusScope = 'project'): string {
  const base = scope === 'local' ? path.join(path.dirname(designDir), '.claude', 'local', 'design') : designDir
  return path.join(base, kind.corpusSubdir)
}

/** The path segment that marks a cross-project (user-scope) corpus. */
export const USER_SCOPE_SEGMENT = 'cross-projects-coordination'

/**
 * Is this path a cross-project (user-scope) corpus?
 *
 * PURE and I/O-FREE, deliberately. The tempting move is to route this through the
 * Step-0b corpus-identity helper so a symlinked corpus resolves to its true path — but
 * that helper answers "are these two paths the SAME corpus?", an identity question, and
 * it realpaths to do so. This is a CLASSIFICATION question, answerable from structure
 * alone. Using the identity helper here would drag `fs` into the pillar layer's most
 * depended-on module and make the verdict depend on whether the path exists yet, which
 * is non-determinism for free: a brand-new group's first card would classify one way
 * and every later call the other. Symlink-vs-realpath belongs at the WRITE site, which
 * already touches the filesystem and already handles ENOENT.
 */
export function isUserCorpusPath(p: string): boolean {
  const segs = path.resolve(p).split(path.sep)
  const i = segs.indexOf(USER_SCOPE_SEGMENT)
  // SHAPE, not mere presence: the segment alone names the groups CONTAINER, and a
  // container is not a corpus — minting there files cards one level above every group.
  //
  // The search starts at i + 2, not i + 1, and the difference is a real hole rather
  // than pedantry: from i + 1 a group literally NAMED 'design' satisfies the test at
  // <container>/design, which is container-plus-group with no corpus under it. A test
  // using a group called 'g' cannot see that, which is why the case is pinned below.
  //
  // 'design' is not required at a FIXED offset, because a group name is not established
  // to be a single path segment — the registry's validator constrains only character 0.
  return i >= 0 && segs.indexOf('design', i + 2) !== -1
}


/**
 * Which scope does this design dir denote?
 *
 * The NEAR-inverse of corpusRootFor, and the gap is load-bearing: corpusRootFor is
 * NOT injective on the path. It maps '/repo/design' to a project root OR a local root
 * depending on the SCOPE ARGUMENT, so no function of the path alone can undo it in
 * general. What this classifies is a path that is ALREADY a resolved corpus root,
 * which is what the CLI passes — it resolves an explicit --design-dir, or defaults to
 * <cwd>/design, before any call reaches here. Handing it a project design dir and
 * expecting 'local' back is a category error.
 *
 * TWO LOCAL LAYOUTS are recognised, and this is not future-proofing. The
 * post-migration root is <project-root>/.claude/local/design (ai-maestro#163); the
 * CURRENT root, holding all 22 local cards on this host today, is
 * <home>/.claude/projects/<slug>/design. Recognising only the first would classify
 * every existing local card as 'project' — writing the precise false claim this
 * function exists to prevent, across the entire population rather than at the edges.
 * Both stay until the migration has run and the old layout is empty.
 *
 * 'project' is the FALLBACK, deliberately, and it cannot be otherwise: project scope
 * has no distinguishing shape. It is the COMPLEMENT of the other two, and the rule
 * states that an absent scope means project. So this cannot 'fail closed' on an
 * unrecognised path without inverting the model. That asymmetry is exactly why the
 * lint matters more than the writer: a field derived from the path and never compared
 * against it carries no information at all.
 */
export function scopeOfDesignDir(designDir: string): CorpusScope {
  // ONE normalisation, HERE, because every caller persists this verdict. The classifier
  // was deliberately pure while its answer was computed and discarded; it now feeds both
  // the mint and the doctor's repair path, and two callers normalising differently is
  // not a risk of a bug, it IS one: the same card would classify 'local' through a
  // realpathed root and 'project' through a raw file path. The identity helper falls
  // back to the resolved path when the target does not exist, so a first mint into a
  // fresh corpus still works.
  const real = corpusIdentity(designDir)
  if (isUserCorpusPath(real)) return 'user'
  const segs = real.split(path.sep)
  for (let i = 0; i + 3 <= segs.length; i++) {
    if (segs[i] === '.claude' && segs[i + 1] === 'local' && segs[i + 2] === 'design') return 'local'
    if (segs[i] === '.claude' && segs[i + 1] === 'projects' && segs[i + 3] === 'design') return 'local'
  }
  return 'project'
}
