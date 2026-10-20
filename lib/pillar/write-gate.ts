/**
 * TRDD-write-gate — the corpus-scoped write refusal for trddgrep/prrdgrep/specgrep
 * (ai-maestro#161 phase a; extended to every mutating verb by ai-maestro#169).
 *
 * The prior gate lived in `scripts/pillar-cli` as a bash argv scan, keyed on the process's
 * CWD. Two failures that made it unreliable rather than merely narrow: it never saw
 * `prrdgrep add` (a bash regex that only knew `edit`/`fix`), and a search PATTERN containing
 * the word "edit" (`trddgrep "edit the rotator"`) could be misread as the verb. Both are
 * symptoms of scanning argv text instead of asking the tool what it actually parsed.
 *
 * This gate is asked AFTER each tool has already parsed its own verb — so it never
 * re-implements argv parsing, and "is this a write?" is answered from the same `cmd` the
 * tool is about to dispatch on, not a second guess at it.
 *
 * PURE, deliberately (no `fs`, no `git`). `cwd` and `root` are supplied ALREADY RESOLVED by
 * the caller — each entry point (`scripts/trddgrep.mjs`, `scripts/prrdgrep.mjs`,
 * `scripts/specgrep.mjs`) computes `root` as the realpath of the parent of the `scripts/`
 * dir IT lives in, and `cwd` as the realpath of `process.cwd()`, both via
 * `fs.realpathSync.native`. The git identity, when one is needed, is resolved by the entry
 * point too (`lib/pillar/git-identity.ts`) and handed in as a plain string. Keeping this
 * module I/O-free is what makes it testable with plain strings and no filesystem fixture.
 *
 * "Inside" means `cwd === root` or `cwd` starts with `root + path.sep` — the checkout the
 * running tool ships in, keyed on WHERE THE CALLER IS RUNNING FROM, never on the corpus it
 * was asked to write to (`--design-dir` can point anywhere; a caller sitting outside the
 * checkout and aiming at a corpus INSIDE it is still refused, and the reverse is still
 * allowed — see the CWD-keying discriminator test).
 *
 * AND, since ai-maestro#169, the same git COMMON DIR as the checkout — which is what a
 * LINKED WORKTREE of this repo satisfies. The prefix heuristic alone read every worktree
 * as a stranger, because a worktree lives OUTSIDE the main checkout, and that would have
 * revoked the write verbs from a workflow this repo actively uses. The git identity is
 * resolved by the ENTRY POINT (which may shell out) and handed in here, so this module
 * stays fs-free and git-free.
 */
import path from 'path'

export type PillarWriteTool = 'trddgrep' | 'prrdgrep' | 'specgrep'

/**
 * What a gated write WRITES: the corpus itself, or the derived index beside it.
 *
 * The distinction is not cosmetic — it is what the refusal message says, and a message
 * that misnames the target tells the reader the wrong thing about what the refusal
 * protected.
 */
export type WriteTarget = 'corpus' | 'index'

/** One gated write: the name to print, and what it writes. */
export interface GatedWrite {
  /** How the write is named in the refusal — a verb, or `verb --flag`. */
  label: string
  target: WriteTarget
}

/**
 * Verbs that REWRITE the corpus, per tool — derived from what each tool ACTUALLY does,
 * not from its help text.
 *
 * trddgrep (`scripts/trddgrep.mjs`), all of which mutate a card:
 *   · `fix`     — the doctor's mechanically-derivable repairs (`lib/trdd-doctor.ts`).
 *   · `edit`    — AT LINE N REPLACE X WITH Y, under the document lock.
 *   · `new`     — mints a card (`lib/trdd-create.ts`).
 *   · `set`     — one frontmatter field (`lib/trdd-store.ts`).
 *   · `append`  — one line into a named section.
 *   · `check-box` — ticks an acceptance box by ordinal.
 *   · `move`    — the column edit AND the zone `git mv`, as ONE operation.
 *   · `archive` — the terminal move, which authorizes the caller before it writes and is
 *     IRREVERSIBLE (an archived card can never be un-archived).
 *
 * prrdgrep / specgrep (`lib/pillar/cli.ts`): `edit`, and — prrdgrep only — `add`. The two
 * are per-line pillars with no `new`/`set`/`move`/`archive` verb at all, so their lists are
 * SHORT ON PURPOSE: a verb that does not exist for a tool is never listed for it, and the
 * refusal message is BUILT from these lists, so an invented verb would produce a message
 * naming a command the tool does not have.
 */
export const WRITE_VERBS: Record<PillarWriteTool, readonly string[]> = {
  trddgrep: ['fix', 'edit', 'new', 'set', 'append', 'check-box', 'move', 'archive'],
  prrdgrep: ['edit', 'add'],
  specgrep: ['edit'],
}

/**
 * FLAGS that turn a read-shaped verb into a write, per tool.
 *
 * `trddgrep index-verify` alone is a pure read: it opens the index read-only
 * (`fileMustExist: true`, `ROLLBACK` never `COMMIT`) and reports a verdict. With
 * `--repair` it calls `syncIndex`, which REWRITES the SQLite index. The verb alone
 * therefore cannot decide the question and the flag is what makes the difference — so the
 * flag travels with the verb into the gate, and the gate is asked about the thing that is
 * actually about to happen.
 *
 * The shape is kept general so a second such verb is a one-line addition rather than a
 * second mechanism.
 */
export const WRITE_VERB_FLAGS: Partial<
  Record<PillarWriteTool, Record<string, ReadonlyArray<{ flag: string; target: WriteTarget }>>>
> = {
  trddgrep: {
    'index-verify': [{ flag: '--repair', target: 'index' }],
  },
}

export interface WriteGateOpts {
  /** The realpath of `process.cwd()` at the moment the tool started. */
  cwd: string
  /** The realpath of the checkout root the running tool ships in. */
  root: string
  /**
   * The git COMMON DIR of the checkout the tool ships in — `git rev-parse
   * --git-common-dir`, resolved by the entry point and already realpath'd. Two paths
   * with the same common dir are the SAME repository: the main checkout and every
   * LINKED WORKTREE of it. This is what makes the gate worktree-safe (ai-maestro#169).
   */
  gitCommonDir?: string
  /**
   * The git COMMON DIR of the CALLER's cwd, resolved the same way. The gate compares
   * the two: equal ⇒ the caller is inside this repository, in this checkout or in one of
   * its worktrees.
   */
  cwdGitCommonDir?: string
  /**
   * The flags the caller parsed, when the verb's write-ness depends on one (see
   * `WRITE_VERB_FLAGS`).
   */
  flags?: readonly string[]
  env?: NodeJS.ProcessEnv
}

/**
 * The cwd-prefix half of the inside test — exported because the ENTRY POINT needs it
 * too, to decide whether resolving the git identity is worth a subprocess at all. ONE
 * definition, used in two places, so the two cannot drift.
 */
export function isPathInsideCheckout(cwd: string, root: string): boolean {
  return cwd === root || cwd.startsWith(root + path.sep)
}

/**
 * The gated writes for this tool+verb+flags — EMPTY when nothing is gated.
 *
 * Exported so the refusal message and the test suite read the SAME list the gate decides
 * on. A message that names a different set than the one enforced is a defect this
 * module's own history records: the old message said "new set append check-box move are
 * not gated" — true when written, false the moment the gate grew, and never updated.
 */
export function gatedWritesFor(
  tool: PillarWriteTool,
  verb: string,
  flags?: readonly string[],
): readonly GatedWrite[] {
  const verbs = WRITE_VERBS[tool]
  if (!verbs) return []
  if (verbs.includes(verb)) return [{ label: verb, target: 'corpus' }]
  // A read-shaped verb becomes a write only through a flag that says so.
  const byFlag = WRITE_VERB_FLAGS[tool]?.[verb]
  if (byFlag && flags) {
    for (const entry of byFlag) {
      if (flags.includes(entry.flag)) {
        return [{ label: `${verb} ${entry.flag}`, target: entry.target }]
      }
    }
  }
  return []
}

/**
 * EVERY gated write for a tool — what the refusal message lists. Derived from the two
 * tables above, so the message can never name a verb the gate does not enforce, nor omit
 * one it does.
 */
export function gatedSetFor(tool: PillarWriteTool): readonly GatedWrite[] {
  const out: GatedWrite[] = (WRITE_VERBS[tool] ?? []).map((verb) => ({ label: verb, target: 'corpus' }))
  const byFlag = WRITE_VERB_FLAGS[tool] ?? {}
  for (const [verb, entries] of Object.entries(byFlag)) {
    for (const entry of entries) {
      out.push({ label: `${verb} ${entry.flag}`, target: entry.target })
    }
  }
  return out
}

/**
 * `null` when the write is allowed; a refusal message otherwise.
 *
 * `AIM_PILLAR_ALLOW_WRITE=1` is the one escape hatch, matching the
 * pillar-CLI usage rule's documented override. It is checked FIRST and it lifts EVERY
 * gated verb and flag alike — one hatch, no per-verb exceptions.
 */
export function writeRefusal(tool: PillarWriteTool, verb: string, opts: WriteGateOpts): string | null {
  const gated = gatedWritesFor(tool, verb, opts.flags)
  if (gated.length === 0) return null
  const env = opts.env ?? process.env
  if (env.AIM_PILLAR_ALLOW_WRITE === '1') return null

  if (isInsideCheckout(opts)) return null

  const label = `'${gated[0].label}'`
  const target = gated[0].target
  const verbText = gated.length > 1 ? 'rewrite' : 'rewrites'
  const gatedList = gatedSetFor(tool).map((g) => g.label).join(', ')
  return [
    `${tool}: ${label} ${verbText} the ${target} and is disabled outside the ai-maestro checkout.`,
    `  Gated here: ${gatedList}.`,
    `  The query surface (board, next, why, show, lint, validate, env) works everywhere.`,
    `  Deliberate? AIM_PILLAR_ALLOW_WRITE=1 ${tool} ...`,
  ].join('\n')
}

/**
 * Is the caller inside the checkout this tool ships in?
 *
 * Two independent answers, and the gate is SATISFIED by EITHER:
 *
 *  1. The cwd-prefix heuristic — `cwd === root` or `cwd` under `root + path.sep`. This
 *     is the original test and it is still right for the ordinary case.
 *  2. The GIT IDENTITY — the same `gitCommonDir` as the checkout. This is what a
 *     LINKED WORKTREE of this repo satisfies: its cwd is outside the main checkout, so
 *     the prefix test fails, but it is the same repository and the same corpus family,
 *     and refusing every write there would revoke the write verbs from a workflow this
 *     repo actively uses (ai-maestro#169 named this exact shape).
 *
 * The git answer is DELIBERATELY not "some repository": it is the same COMMON DIR,
 * which is exactly what a worktree shares with its main checkout and exactly what a
 * DIFFERENT repository (a fork, a clone, an unrelated project) does not.
 */
function isInsideCheckout(opts: WriteGateOpts): boolean {
  if (isPathInsideCheckout(opts.cwd, opts.root)) return true
  const { gitCommonDir, cwdGitCommonDir } = opts
  if (!gitCommonDir || !cwdGitCommonDir) return false
  return cwdGitCommonDir === gitCommonDir
}
