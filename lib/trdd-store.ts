/**
 * TRDD-KJQZEYXW — TRDD-file corpus store.
 *
 * Read / search / edit the git-tracked TRDD corpus under a project's
 * `design/{proposals,tasks,archived,refused}/*.md`, and perform the folder
 * lifecycle transitions the `aimaestro-trdd-approval.md` DEP overlay defines:
 *   - promote  proposal → planned   (git mv proposals/ → tasks/)
 *   - refuse   proposal → refused    (column edit only — refused STAYS in
 *              proposals/, editable and re-proposable; owner ruling 2026-09-24,
 *              TRDD-MQE5D28T: "i would prefer to not have a refusal folder")
 *   - archive  → completed|cancelled|superseded (git mv → archived/)
 *   - advance  column edit within tasks/ or proposals/ (no folder move)
 *
 * PARSING uses gray-matter (robust YAML). WRITING is line-based on purpose: the
 * TRDD frontmatter is "grep-first" (one field per line, flow-style lists, bare
 * kebab enums) and re-serializing the whole block via a YAML emitter would
 * reorder keys / quote strings / block-style the lists and break that contract.
 * So every mutation touches only the exact line(s) it changes and appends the
 * `## Approval log` line at EOF (the log is the last section by convention).
 *
 * This module never commits. It stages the full transition — the rename AND the
 * content edit — and leaves the caller to commit, matching the overlay's protocol
 * (edit, git mv, commit).
 */
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { TRDD_KIND, TRDD_ZONES, splitTrddFilename, trddIdFromFilename, trddSlugFromTitle, type TrddZone } from './pillar/kinds'
import { assertCorpusRoot, listDocuments, readDocument, walkDocuments } from './pillar/store'
import { validateTrddFieldEdits } from './trdd-edit-guard'
import { VALID_COLUMNS, expectedZone, TIER_TO_REQUIREMENT, TERMINAL_DONE, isDefinitiveCard, isParkedByOtherForm, statusForZone } from './trdd-vocabulary'
import { archivedWriteRefusal, candidateFrontmatter, introducedViolations } from './pillar/trdd-candidate'
import { acceptanceBoxes } from './trdd-body'
import { withJsonLock } from './json-io'
import { documentLockKey, atomicWriteSync } from './pillar/edit'

/**
 * The ONE local-offset stamp for the TRDD corpus: `%Y-%m-%dT%H:%M:%S±HHMM`.
 *
 * It lives HERE, in the module that performs every dated write (`updated:`,
 * `approval-datetime:`, and the `## Approval log` prose line), rather than in
 * `trdd-create.ts` where the implementation used to be private. That is not a
 * preference — `trdd-create` already imports FROM this module, so exporting it the
 * other way would close an import cycle (TRDD-S13L6R9R).
 *
 * It takes a Date so it is (a) unit-testable without mocking the clock and (b) usable
 * to CONVERT an existing instant, which is what a format backfill needs: the repair
 * must preserve the moment a card was written, never substitute `now`. The corpus
 * sorts on `updated:`, so stamping `now` during a format pass would silently reorder
 * the board — the exact damage `trdd-doctor.ts:1399-1421` records having already
 * caused once.
 *
 * NOT `toISOString()`: that yields UTC `Z` with milliseconds, which the rule does not
 * admit and the corpus does not use. Converting from `Z` truncates to the second; the
 * format has no sub-second slot and never has.
 */
export function isoLocal(d: Date = new Date()): { iso: string; stamp: string } {
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  const offMin = -d.getTimezoneOffset() // getTimezoneOffset is inverted (UTC − local)
  const sign = offMin >= 0 ? '+' : '-'
  const abs = Math.abs(offMin)
  const off = `${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`
  const date = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  const time = `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  return {
    iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${off}`,
    stamp: `${date}_${time}${off}`,
  }
}

export { SHIPPED }

import { SHIPPED } from './trdd-vocabulary'

// Re-exported so this module's PUBLIC API is unchanged by the move to lib/pillar/:
// every existing caller imports TrddZone / TRDD_ZONES from here, and the proof the
// shared seam fits is that trdd-store's own tests pass unchanged.
export { TRDD_ZONES, type TrddZone }

export interface ParsedTrdd {
  id: string
  zone: TrddZone
  filePath: string
  column: string
  title: string
  frontmatter: Record<string, unknown>
  body: string
  /**
   * Set when the frontmatter could not be PARSED, carrying the parser's own reason
   * (TRDD-5XJWR473). Distinct from `frontmatter: {}`, which legitimately means "parsed
   * fine, no fields" — see `PillarDocument.parseError` for why conflating the two let
   * the auto-fixer duplicate fields on every run.
   *
   * `column` and `title` are `''` here, exactly as for a field-less card, so ANY caller
   * that writes based on their absence MUST check this first.
   */
  parseError?: string
}

export interface TrddSummary {
  id: string
  zone: TrddZone
  column: string
  title: string
  filePath: string
  updated: string | null
  priority: unknown
}

export interface SearchOpts {
  column?: string
  id?: string
  keyword?: string
  zone?: TrddZone
}

export type TrddResult =
  | { ok: true; id: string; from?: TrddZone; to?: TrddZone; column?: string; filePath: string; created?: boolean }
  | { ok: false; error: string; status: number }

// The default corpus is the SERVER's own repo (process.cwd() is the project root
// when the custom Next.js server runs). Routes may point at another agent's
// `<workdir>/design` instead.
export function defaultDesignDir(): string {
  return corpusRootFor(defaultDesignDirFor(), TRDD_KIND)
}

import { defaultDesignDirFor } from "./pillar/kinds"

import { corpusRootFor } from "./pillar/kinds"

/**
 * Fail loudly when the corpus ROOT itself is absent or unreadable.
 *
 * `listTrddFiles` below deliberately tolerates a missing ZONE — a fresh project
 * has no `archived/` yet, and that is not an error. The cost of that tolerance is
 * that a completely wrong `designDir` yields three empty zones and a confident
 * "0 findings". This guard is what separates "the corpus is clean" from "you are
 * not where you think you are", and any caller that GATES on a scan must call it
 * first. Without it, `greptrdd validate` run from the wrong directory reported a
 * clean corpus and exited 0 — a write gate that passed because it read nothing.
 */
export function assertDesignDir(designDir: string): void {
  assertCorpusRoot(designDir, TRDD_KIND)
}

// The v1/v2 filename grammar moved to `lib/pillar/kinds.ts` (TRDD_KIND). It is the
// TRDD's answer to the one question each pillar answers differently — where a
// record's id lives — so it belongs with the other two answers, not here. Aliased
// so the rest of this module reads unchanged.
const idFromFilename = trddIdFromFilename

// gray-matter (js-yaml) auto-parses an ISO-8601 frontmatter value into a JS Date.
// Normalize such a value back to an ISO string for the summary; leave a plain
// string as-is; anything else → null.
function toIsoOrNull(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString()
  if (typeof v === 'string') return v
  return null
}

/**
 * Every TRDD file in one zone, v1 and v2 filename shapes alike.
 *
 * A MISSING zone is legal and yields `[]` — a fresh project has no `archived/`.
 * ANY OTHER read failure THROWS, and that distinction is the whole point.
 *
 * This used to be `catch { return [] }`, which made an unreadable directory and
 * an empty one the same answer. A permissions fault, a broken mount, or simply
 * the wrong working directory all read as "there is nothing here" — silently,
 * because the failure mode of a missing input is not an error, it is a SILENCE,
 * and silence reads as zero. That is ai-maestro#96 L2 (*a parser with a silent
 * `continue` is a data-loss engine*) in the corpus reader that every pillar tool,
 * the board, the graph and the write gate are built on.
 *
 * An empty result must be PROVABLY empty, never merely unread.
 */
export function listTrddFiles(designDir: string, zone: TrddZone): string[] {
  return listDocuments(designDir, TRDD_KIND, zone)
}

export function parseTrddFile(filePath: string, zone: TrddZone): ParsedTrdd | null {
  // A name that is not a TRDD is not an error — it is not a card. (Distinct from a
  // READ failure, which `readDocument` throws on; two shapes, two behaviours.)
  const id = idFromFilename(path.basename(filePath))
  if (!id) return null
  const doc = readDocument(filePath, TRDD_KIND, zone)
  if (!doc) return null
  const data = doc.frontmatter
  return {
    id,
    zone,
    filePath,
    column: typeof data.column === 'string' ? data.column : '',
    title: typeof data.title === 'string' ? data.title : '',
    frontmatter: data,
    body: doc.body,
    // Propagated, not swallowed: a card whose YAML does not parse reaches every caller
    // looking exactly like one that merely lacks fields, and the auto-fixer used to
    // "repair" it by inserting duplicates of the fields sitting unparsed below.
    ...(doc.parseError ? { parseError: doc.parseError } : {}),
  }
}

/** Find one TRDD by id across all four zones (case-insensitive), or null. */
export function findTrdd(designDir: string, id: string): ParsedTrdd | null {
  // `normalizeId`, not `toUpperCase`: it ALSO strips the `TRDD-` prefix, which is the
  // CANONICAL citation form the IND base defines ("Reference a TRDD as `TRDD-<id8>`").
  // Without it this resolved a bare id and 404'd on the very spelling every commit
  // subject, every frontmatter reference and every agent-to-agent message uses — while
  // `trddgrep edit TRDD-<id8>` resolved it fine, because the CLI goes through
  // `findRecord`, which normalizes. Two lookups disagreeing about what an id IS.
  // Strictly more permissive: a bare id normalizes to itself, so no caller loses.
  const want = TRDD_KIND.normalizeId(id)
  for (const zone of TRDD_ZONES) {
    for (const file of listTrddFiles(designDir, zone)) {
      if (idFromFilename(path.basename(file)) === want) {
        return parseTrddFile(file, zone)
      }
    }
  }
  return null
}

/** Read one TRDD by id (full frontmatter + body). */
export function readTrdd(designDir: string, id: string): ParsedTrdd | null {
  return findTrdd(designDir, id)
}

/** Search the corpus by column, id, free-text keyword (title + body), and/or zone. */
export function searchTrdds(designDir: string, opts: SearchOpts = {}): TrddSummary[] {
  const zones = opts.zone ? [opts.zone] : TRDD_ZONES
  const wantId = opts.id ? opts.id.toUpperCase() : null
  const kw = opts.keyword ? opts.keyword.toLowerCase() : null
  const out: TrddSummary[] = []

  // Iterates rather than collecting: only the small SUMMARIES accumulate, never the
  // bodies. The saving is modest at today's 298 cards — the corpus-sized win belongs
  // to the linter (EHT BQC8NQSW) — but routing the search through the seam's primary
  // read means `walkDocuments` is exercised by every one of this module's tests and
  // by the live corpus, instead of being an API the next phase merely hopes works.
  for (const zone of zones) {
    for (const doc of walkDocuments(designDir, TRDD_KIND, [zone])) {
      const id = idFromFilename(path.basename(doc.filePath))
      if (!id) continue
      if (wantId && id !== wantId) continue
      const fm = doc.frontmatter
      const column = typeof fm.column === 'string' ? fm.column : ''
      if (opts.column && column !== opts.column) continue
      const title = typeof fm.title === 'string' ? fm.title : ''
      if (kw) {
        const hay = `${title}\n${doc.body}`.toLowerCase()
        if (!hay.includes(kw)) continue
      }
      out.push({
        id,
        zone,
        column,
        title,
        filePath: doc.filePath,
        updated: toIsoOrNull(fm.updated),
        priority: fm.priority,
      })
    }
  }
  return out
}

// ── line-based frontmatter writers (preserve the grep-first format) ──────────

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Raised by {@link setFrontmatterField} when the content has no usable `---` frontmatter
 *  block, so a caller can report the failure instead of writing an unchanged file. */
export class NoFrontmatterError extends Error {
  constructor(reason: string) {
    super(`cannot set a frontmatter field: ${reason}`)
    this.name = 'NoFrontmatterError'
  }
}

/**
 * Set (or insert) a single `field: value` line inside the `---` frontmatter.
 *
 * THROWS rather than returning the content unchanged when there is no frontmatter to edit.
 * The previous silent `return content` was indistinguishable from a successful edit at every
 * call site — `advanceColumn`/`editTrdd`/`editAt` all write the buffer and return `{ok:true,
 * column}` unconditionally — so a card the writer could not parse was reported as moved while
 * its `column:` on disk never changed. A no-op that reports success is the worst outcome here:
 * the board, the API and the CLI all agree on a transition that did not happen.
 *
 * The `\r?` in the fence match is the reason this was reachable at all in practice. Splitting
 * on '\n' leaves a trailing CR on every line of a CRLF-authored TRDD, so `lines[0]` was
 * `'---\r'` and the strict `=== '---'` comparison rejected the whole file. CRLF is an
 * anticipated input elsewhere in this pillar (`trdd-doctor.ts` matches `\r?\n`), so those
 * cards were silently unwritable. Inserted lines inherit the file's own line ending so a CRLF
 * document does not acquire one stray LF-only line.
 */
export function setFrontmatterField(content: string, field: string, value: string): string {
  const lines = content.split('\n')
  const isFence = (line: string | undefined): boolean => line !== undefined && line.trimEnd() === '---'
  if (!isFence(lines[0])) {
    throw new NoFrontmatterError('the document does not open with a `---` fence')
  }
  let end = -1
  for (let i = 1; i < lines.length; i++) {
    if (isFence(lines[i])) {
      end = i
      break
    }
  }
  if (end === -1) {
    throw new NoFrontmatterError('the opening `---` fence is never closed')
  }

  // Preserve the document's own line ending on any line this function writes.
  const eol = lines[0].endsWith('\r') ? '\r' : ''
  const re = new RegExp(`^${escapeRe(field)}:`)
  for (let i = 1; i < end; i++) {
    if (re.test(lines[i])) {
      lines[i] = `${field}: ${value}${eol}`
      return lines.join('\n')
    }
  }
  // Not present — insert just before the closing fence.
  lines.splice(end, 0, `${field}: ${value}${eol}`)
  return lines.join('\n')
}

/** Remove a `field:` line from the frontmatter, if present (no-op otherwise). */
export function removeFrontmatterField(content: string, field: string): string {
  const lines = content.split('\n')
  const isFence = (l: string | undefined): boolean => l !== undefined && l.trimEnd() === '---'
  if (!isFence(lines[0])) return content
  const re = new RegExp(`^${escapeRe(field)}:`)
  for (let i = 1; i < lines.length && !isFence(lines[i]); i++) {
    if (re.test(lines[i])) {
      lines.splice(i, 1)
      break
    }
  }
  return lines.join('\n')
}

/**
 * Append one entry to the `## Approval log` section, creating the section at EOF
 * when it does not exist.
 *
 * The log is the LAST section by convention, but convention is not a guarantee:
 * a TRDD may carry `## Notes and lessons learned` after it, and at least one in
 * this corpus does. Appending at end-of-file would then file the approval entry
 * under whatever section happens to be last — silently, since both are prose. So
 * the entry is inserted at the end of the log's OWN section (before the next `## `
 * heading), after its last non-blank line so the blank separator survives.
 */
export function appendApprovalLog(content: string, logLine: string): string {
  return appendToSection(content, '## Approval log', logLine)
}

/**
 * Append one line to the END of a named `## ` section, creating the section at EOF when
 * it does not exist (TRDD-I8UC56GZ — this is `appendApprovalLog` generalized, and that
 * function is now a one-line wrapper so there is one implementation, not two).
 *
 * WHY IT EXISTS AS A VERB. Appending to a section had no tool, so the workaround was
 * `edit --at-line N --expect <some existing line> --replace <that same line + the new
 * text>` — a line number and a whole line of context standing in for "put this at the end
 * of that section". It is CAS-guarded and therefore safe, but it is a proxy operation,
 * and it was performed four times in the session that wrote this. The heading is the
 * address the caller actually means.
 *
 * The insertion point is the section's own end, backing up over trailing blanks, NOT
 * end-of-file: a TRDD may carry `## Notes and lessons learned` after its log, and at
 * least one in this corpus does, so appending at EOF would silently file the entry under
 * whatever section happens to be last.
 */
/**
 * The `## STATE` heading, matched loosely enough to accept the real spellings this corpus
 * carries (measured 2026-09-24 across `design/`, `.claude/local/design/` and the janitor
 * plugin's own `design/`: `## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative;
 * supersedes the body) — <date>` and ~19 sibling variants, all of them `## ⏵? STATE`
 * followed by a space, an em dash, or end of line) while refusing every near-miss: `##
 * STATE-notes`, `## Statement of work`, and `### STATE` (heading level 3) must NOT match
 * (#167). Anchored at line start; STATE must be followed by anything that is not a word
 * character or a hyphen, so a heading that merely STARTS WITH the same five letters is a
 * different heading, not an alias hit. Shared with `show`'s STATE-block extraction in
 * scripts/trddgrep.mjs so the two only ever agree by construction.
 */
// #167 follow-up: `(?![\w-])` alone only excludes a word char or hyphen DIRECTLY after
// "STATE" — it does not exclude "STATE UPDATE" (a real, later, non-canonical heading;
// see design/archived/TRDD-20260826_044718+0200-3GU9V70H-…), whose "STATE" is followed
// by a space then a word. Real STATE files carry only "STATE" bare, or "STATE — <rest>"
// (mixed-case, `⏵` optional). The trailing lookahead pins that: after "STATE", once
// optional spaces are skipped, the line must either end or continue with an em dash —
// never another word — so "STATE UPDATE" no longer matches the alias.
export const STATE_HEADING_SOURCE = String.raw`^##[ \t]*⏵?[ \t]*STATE(?![\w-])(?![ \t]+\w)`

/** True when `heading` (with or without a `## ` prefix) is exactly the bare word "state" —
 * the one heading callers may address by name instead of its dated, marker-carrying text. */
function isStateAlias(heading: string): boolean {
  return heading.replace(/^##\s*/, '').trim().toLowerCase() === 'state'
}

/** Every `## ` heading line in `content`, verbatim (for a "no such section" error message). */
export function existingSectionHeadings(content: string): string[] {
  return content.split('\n').filter((l) => /^##\s+\S/.test(l.trimEnd())).map((l) => l.trim())
}

/** Thrown by `appendToSection` when `opts.create` is `false` and the heading has no match. */
export class SectionNotFoundError extends Error {
  constructor(heading: string, existing: string[]) {
    super(`no section named "${heading}"; existing sections: ${existing.length ? existing.join(', ') : '(none)'}`)
    this.name = 'SectionNotFoundError'
  }
}

/** Locate the line index of `heading`'s `## ` section, honoring the STATE alias (#167).
 * Every other heading matches by exact text, case-insensitive — the STATE alias is the one
 * heading a caller may address without typing its dated, marker-carrying full text. */
function findHeadingLine(lines: string[], heading: string): number {
  if (isStateAlias(heading)) {
    const re = new RegExp(STATE_HEADING_SOURCE, 'i')
    return lines.findIndex((l) => re.test(l.trimEnd()))
  }
  const wanted = (heading.startsWith('## ') ? heading : `## ${heading}`).trim().toLowerCase()
  return lines.findIndex((l) => l.trim().toLowerCase() === wanted)
}

export function appendToSection(content: string, marker: string, logLine: string, opts?: { create?: boolean }): string {
  const create = opts?.create ?? true
  const lines = content.split('\n')
  const start = findHeadingLine(lines, marker)

  if (start === -1) {
    // #167 CLARIFICATION (review): this default (implicit creation) is UNCHANGED for every
    // existing library caller (`appendApprovalLog`, and anything else that never passes
    // `opts.create`) — `move`'s approval-log writes and the server's manage-trdd routes all
    // rely on it. Only the CLI `append` verb (via `appendTrddSection`) opts OUT by passing
    // `create: false`.
    if (!create) {
      throw new SectionNotFoundError(marker, existingSectionHeadings(content))
    }
    const sep = content.endsWith('\n') ? '' : '\n'
    const canonicalMarker = marker.startsWith('## ') ? marker : `## ${marker}`
    return `${content}${sep}\n${canonicalMarker}\n\n${logLine}\n`
  }

  // The section ends at the next `## ` heading, or at EOF.
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith('## ')) {
      end = i
      break
    }
  }
  // Back up over the section's trailing blank lines so the entry lands directly
  // under the last existing entry rather than after the separator.
  let insertAt = end
  while (insertAt > start + 1 && lines[insertAt - 1].trim() === '') insertAt--

  lines.splice(insertAt, 0, logLine)
  return lines.join('\n')
}

// ── mutations ────────────────────────────────────────────────────────────────

/**
 * Edit arbitrary frontmatter fields in place (no folder move); bumps `updated`.
 *
 * This is the ONE write funnel every caller (the API route, the CLI, every
 * lifecycle verb) shares, so it is where the validate-BEFORE-write gate lives
 * (TRDD-SCMPWF6R). The gate runs before the FIRST write — a refusal leaves the
 * file byte-identical, because nothing has touched it yet.
 *
 * That write is `atomicWriteSync` (tmp + rename), not `writeFileSync`, since
 * TRDD-7S27HJCS: an in-place truncate leaves a HALF-WRITTEN governance card if the
 * process dies between truncating and writing, and the lock this runs under does not
 * help — it stops two writers colliding, not one writer dying mid-write.
 */
export function editTrdd(
  designDir: string,
  id: string,
  fields: Record<string, string>,
  iso: string,
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
  const trdd = findTrdd(designDir, id)
  if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }

  // Validate the exact set of fields that will actually land on disk — including
  // `updated`, which this function always writes alongside the caller's edits, so
  // the guard's terminal-freeze exception for it (and its own date-shape check)
  // see the real write, not a partial view of it.
  const guard = validateTrddFieldEdits(
    { ...fields, updated: iso },
    trdd.frontmatter,
    (refId) => Boolean(findTrdd(designDir, refId)),
    trdd.zone,
  )
  if (!guard.ok) return { ok: false, error: guard.error, status: 400 }

  let content = fs.readFileSync(trdd.filePath, 'utf-8')
  for (const [k, v] of Object.entries(fields)) {
    content = setFrontmatterField(content, k, v)
  }
  content = setFrontmatterField(content, 'updated', iso)
  atomicWriteSync(trdd.filePath, content)
  return { ok: true, id: trdd.id, column: trdd.column, filePath: trdd.filePath }
  })
}

/**
 * Move a TRDD file between zone folders, preferring `git mv` (history-preserving).
 * Reports whether the rename went through git, because only then is the file in
 * the index and only then may its post-move edit be staged (see `stageMovedFile`).
 */
function moveZone(
  designDir: string,
  from: ParsedTrdd,
  toZone: TrddZone,
): { toPath: string; tracked: boolean } {
  const toDir = path.join(designDir, toZone)
  fs.mkdirSync(toDir, { recursive: true })
  const toPath = path.join(toDir, path.basename(from.filePath))
  const projectRoot = path.dirname(designDir)
  try {
    execFileSync('git', ['mv', from.filePath, toPath], { cwd: projectRoot, stdio: 'pipe' })
    return { toPath, tracked: true }
  } catch {
    // Untracked file, or not a git repo — plain rename still moves it (no data loss).
    fs.renameSync(from.filePath, toPath)
    return { toPath, tracked: false }
  }
}

/**
 * Re-stage a file that `git mv` moved and `editAt` then rewrote.
 *
 * `git mv` renames the INDEX ENTRY: it carries over the blob already staged for
 * the old path (HEAD's, since nothing was staged) and never re-reads the working
 * tree. Every lifecycle verb below moves BEFORE it edits, so the content change
 * lands in the working tree only — unstaged, by construction, on every call. A
 * caller that then commits the index records a `rename (100%)` carrying none of
 * the edit. That has bitten this corpus three times; the durable fix belongs here,
 * not in the discipline of whoever commits next.
 *
 * Only ever called when `git mv` succeeded, so this updates an entry git already
 * tracks. It must never begin tracking a file git was not following: an untracked
 * TRDD is an anomaly for the caller to notice, not for this module to silently
 * resolve by adding it to someone's next commit. `git add -u` ENFORCES THAT BY
 * CONSTRUCTION — it updates only paths git already tracks, and REFUSES (exit 128,
 * "pathspec did not match any file(s) known to git") on a path it does not — so the
 * guarantee does not rest on the caller's discipline. A plain `git add` would have
 * STARTED tracking such a file, which is exactly what the invariant forbids.
 *
 * THE FAILURE IS REPORTED, NOT SWALLOWED. It used to be swallowed HERE, which made
 * the compensation written for it unreachable: the one caller that HAS an undo (the
 * title rename) wraps this call in a try whose catch reverses the rename, and a
 * swallowed `git add` failure never reached that catch — so the half-applied state
 * the catch exists to prevent (the card renamed and carrying the new content while
 * the index held the OLD blob at the NEW path) was precisely what the failure
 * produced. The caller decides what a failure means: the rename path treats it as
 * fatal and undoes the rename; the zone-move paths have no undo for the index and
 * keep their existing behaviour.
 *
 * Returns true when the file is staged, false when the `git add` failed.
 */
function stageMovedFile(designDir: string, filePath: string): boolean {
  try {
    execFileSync('git', ['add', '-u', '--', filePath], {
      cwd: path.dirname(designDir),
      stdio: 'pipe',
    })
    return true
  } catch {
    return false
  }
}

/**
 * The new filename for a card whose TITLE changed — the identifying part of the name
 * preserved VERBATIM, only the slug tail re-derived from the new title.
 *
 * Returns null when the card's current name is not a TRDD filename the grammar
 * recognises. That is not a shape a card can have (the store resolves cards through
 * the same grammar), but a rename that cannot preserve the identifying part must not
 * guess one — the caller refuses instead, because a wrong id segment would make the
 * card unreachable by every id-based query while still being on disk.
 */
function renamedTrddPath(trdd: ParsedTrdd, newTitle: string): string | null {
  const base = path.basename(trdd.filePath)
  const parts = splitTrddFilename(base)
  if (!parts) return null
  const slug = trddSlugFromTitle(newTitle)
  const nextName = `${parts.prefix}${slug}.md`
  return path.join(path.dirname(trdd.filePath), nextName)
}

/**
 * Sync a card's BODY H1 to its new title.
 *
 * WHY. The create path writes the body's first line as `# <title>`
 * (`lib/trdd-create.ts`), so a card's H1 and its frontmatter title are two statements of
 * the same thing. When `set <id> title …` rewrote only the frontmatter, the card's
 * heading kept saying the OLD title — and a reader who opens the card sees the heading,
 * not the frontmatter. Renaming the FILE alone would have left the same defect in a
 * new place: the name says the new title, the heading says the old one.
 *
 * WHAT IT MATCHES, and why not more. The H1 is rewritten ONLY when it is EXACTLY
 * `# <the previous title>` — the shape the create path mints. A card whose heading is a
 * DIFFERENT sentence (40 of the live corpus prefix the id: `# TRDD-8e8be91a — Upstream
 * AMP Sync …`; many more are a summary the author wrote) is left ALONE: an author's
 * prose heading is not a mirror of the title, and rewriting it would destroy prose.
 *
 * THE FIGURES BELOW ARE A MEASUREMENT, NOT A CONSTANT. Over the 766 cards in
 * `design/{tasks,proposals,archived}` on 2026-10-20: 367 carry a first non-blank body
 * line that is EXACTLY `# <title>`, and 399 carry one that is not — of those 399, 259
 * open with a `# ` in another shape, 137 with a `## ` section, and 3 with neither a
 * heading nor a blank line. The two shapes are distinguishable, so the rule is decidable
 * rather than a guess. THE CORPUS GROWS, SO THESE NUMBERS DRIFT: they are dated on
 * purpose, and a reader who counts a different number is looking at a LATER corpus, not
 * at a wrong measurement. Re-derive them from the corpus, not from this comment.
 *
 * A card that opens with a `## ` section (137 of the 399 above) is left alone too: there
 * is nothing to sync, and inventing a heading would change the card's structure rather
 * than its title. "NO H1 AT ALL" IS A DIFFERENT STATE, AND IT IS NOT ONE THIS CORPUS
 * HAS: every one of the 766 cards measured opens with a non-blank line, so the count of
 * cards with no first non-blank body line is ZERO.
 */
function syncBodyH1(content: string, oldTitle: string, newTitle: string): string {
  if (!oldTitle || oldTitle === newTitle) return content
  const end = content.indexOf('\n---', 4)
  if (!content.startsWith('---') || end < 0) return content
  const body = content.slice(end + 4)
  // The first NON-BLANK line of the body, and its offset in the original string.
  const lines = body.split('\n')
  let idx = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === '') continue
    idx = i
    break
  }
  if (idx < 0) return content
  if (lines[idx] !== `# ${oldTitle}`) return content
  lines[idx] = `# ${newTitle}`
  return content.slice(0, end + 4) + lines.join('\n')
}

/**
 * Rename a card's file IN PLACE, preferring `git mv` so the history follows the card.
 *
 * SHARES `moveZone`'s MECHANISM (the same `git mv`, the same plain-rename fallback)
 * because a SECOND rename path with a second predicate is exactly how two paths drift
 * apart. It does NOT share its hazard profile, and that difference is load-bearing:
 * `moveZone`'s target is a ZONE DIRECTORY (no card filename can collide with a
 * directory path), while THIS target is a card FILENAME.
 *
 * SO `git mv`'s REFUSAL TO OVERWRITE IS PRESERVED HERE. `git mv` refuses a destination
 * that already exists — a safety property — and a catch-all fallback would convert
 * that refusal into a POSIX rename, which REPLACES the destination. The two uses have
 * opposite safety profiles, so sharing the mechanism must not share the hazard only one
 * of them has: a destination-exists failure REFUSES here, and only the genuine
 * "not a git repo / untracked file" case falls back to the plain rename.
 *
 * The plain fallback re-checks the destination's existence, because the caller's
 * pre-check is not ATOMIC with this call: between them a peer could create the
 * destination, and a rename that overwrites it would destroy a card.
 */
function renameTrddFile(
  designDir: string,
  fromPath: string,
  toPath: string,
): { tracked: boolean } {
  const projectRoot = path.dirname(designDir)
  try {
    execFileSync('git', ['mv', fromPath, toPath], { cwd: projectRoot, stdio: 'pipe' })
    return { tracked: true }
  } catch (err) {
    const stderr = String((err as { stderr?: unknown })?.stderr ?? '')
    if (/destination exists/i.test(stderr)) {
      throw new Error(`the destination ${path.basename(toPath)} already exists — refusing to overwrite it`)
    }
    // Not a git repo, or the file is untracked: a plain rename still moves it (no data
    // loss). It must not OVERWRITE either — see the note above.
    if (fs.existsSync(toPath)) {
      throw new Error(`the destination ${path.basename(toPath)} already exists — refusing to overwrite it`)
    }
    fs.renameSync(fromPath, toPath)
    return { tracked: false }
  }
}

/**
 * Reverse a {@link renameTrddFile}. Called when the content write that was supposed to
 * follow the rename failed, or when the index re-stage that was supposed to follow the
 * content write failed, so the card does not carry a NEW title under its OLD name (or,
 * worse, a NEW title with no name at all).
 *
 * IT RESTORES THE BYTES TOO, NOT ONLY THE PATH. The content write lands in the
 * WORKING TREE before the index re-stage runs, so undoing the PATH alone would leave
 * the card sitting under its old name while its frontmatter and its H1 already carry
 * the new title — a half-applied card in a different shape, and the exact state the
 * rename path's own comment forbids. `originalContent` is the pre-operation bytes; when
 * it is supplied they are written back after the path is restored, so the card ends up
 * byte-identical to how it started.
 *
 * The bytes are restored ONLY IF THE FILE ACTUALLY MOVED BACK. The reversal itself is
 * best-effort — the same reason {@link undoMoveZone} is — and when it fails the card is
 * still at the new path; writing the old bytes to the old path then would leave TWO
 * cards where there was one, which is worse than the half-applied card.
 *
 * Best-effort by construction, for the same reason {@link undoMoveZone} is: if the
 * reversal itself fails there is nothing further this process can do, and the ORIGINAL
 * error is the one worth propagating.
 */
function undoRenameTrddFile(
  designDir: string,
  fromPath: string,
  toPath: string,
  tracked: boolean,
  originalContent?: string,
): void {
  const projectRoot = path.dirname(designDir)
  try {
    if (tracked) execFileSync('git', ['mv', toPath, fromPath], { cwd: projectRoot, stdio: 'pipe' })
    else fs.renameSync(toPath, fromPath)
  } catch {
    try {
      fs.renameSync(toPath, fromPath)
    } catch {
      /* nothing left to try — the caller's error is the real failure */
    }
  }
  // The bytes go back with the path — see the note above. A card restored to its old
  // PATH while carrying its new TITLE is still a half-applied card.
  if (originalContent !== undefined && fs.existsSync(fromPath)) {
    try {
      atomicWriteSync(fromPath, originalContent)
    } catch {
      /* the path is restored; the caller's error is the real failure */
    }
  }
}

/**
 * Run `fn` holding the TRDD's identity lock (TRDD-D7KVF4HQ).
 *
 * WHY EVERY VERB BELOW IS ASYNC. Design folders are symlinked between agents
 * working the same project, so N agents in N processes edit one corpus, and until
 * this landed nothing serialised them. The cross-process lock (`withJsonLock`, a
 * `mkdir` lock DIRECTORY) is async, and `lib/file-lock.ts::withLock` — the sync-ish
 * alternative — is a PROCESS-LOCAL Map+Set that its own header (REG-MIN-05)
 * documents as no protection against exactly this. A sync `mkdirSync` spin-wait was
 * considered and REJECTED: it blocks the Node event loop for the whole process, and
 * three of these callers are server route handlers.
 *
 * WHY THE LOCK WRAPS THE WHOLE VERB, `findTrdd` INCLUDED. A lifecycle transition is
 * find → `git mv` → edit → stage, and those must be ONE atomic unit: a peer that
 * moves the card between our find and our move leaves us editing a path that no
 * longer holds it. Locking only the write would serialise the harmless half.
 *
 * WHY THE KEY IS THE ID AND NOT THE PATH. The verb MOVES the file, so a path-keyed
 * lock is taken on `proposals/X.md` by one writer and `tasks/X.md` by another — two
 * locks, zero exclusion, both looking correct from inside. See `documentLockKey`.
 */
/**
 * The lock key for one TRDD, from any spelling of its id.
 *
 * EXPORTED so a test can compare it against the one `trddgrep edit` computes through
 * `documentLockKeyFor`. That comparison cannot be written any other way: an expectation
 * that RE-IMPLEMENTS the normalization passes with the normalization deleted (measured —
 * the first version of that test did exactly this and its neuter reddened nothing).
 *
 * NORMALIZE, or the key depends on how the CALLER happened to spell the id. Lookups here
 * are case-INSENSITIVE and legacy lowercase ids are permanently valid (the IND base: they
 * are cited in immutable commit subjects, and were measured at 76% of one live board), so
 * `abcd1234` and `ABCD1234` reach the SAME card and without this produce two lock
 * directories. That also makes this byte-identical to the CLI's key, which is what stops
 * `trddgrep edit` and the API routes from racing on one document.
 *
 * ⚠ THE CASE VARIANT IS INVISIBLE ON macOS AND REAL ON LINUX. APFS is case-INSENSITIVE, so
 * `mkdir .trdd-lock-abcd1234` beside an existing `.trdd-lock-ABCD1234` returns EEXIST and
 * the two keys accidentally collide into one working lock — verified with a bare `mkdir`.
 * On ext4 they are two directories and two writers proceed at once. So a behavioural test
 * of this on a dev Mac cannot fail, and its passing says nothing about CI. That is why the
 * guard is pinned on the KEY rather than on an observed block.
 */
export function trddLockKey(designDir: string, id: string): string {
  return documentLockKey(designDir, 'trdd', TRDD_KIND.normalizeId(id))
}

/**
 * EXPORTED so a CALLER can widen the critical section to include the DECISION that
 * authorised the write (TRDD-6D6SQNI6) — the verbs below lock their own write, which
 * does not cover an authorization computed before the verb was ever called.
 *
 * Nesting this is safe, and that is a MEASURED fact rather than a reading: `withJsonLock`
 * is reentrant through an `AsyncLocalStorage` held-set keyed on the exact lock-key string,
 * and `trddLockKey` NORMALIZES the id — so an outer acquisition here and the inner one
 * inside every verb collapse to one string and the inner call runs directly instead of
 * waiting on a lock its own chain already holds. Measured both arms: a nested re-acquire
 * completes, and a SIBLING async context on the same key blocks until release (without
 * that second arm, the first passes just as well against a lock that excludes nobody).
 */
export function withTrddLock<T>(designDir: string, id: string, fn: () => T | Promise<T>): Promise<T> {
  return withJsonLock(trddLockKey(designDir, id), async () => fn())
}


/**
 * The on-touch migration the approval rules mandate: `approval-tier: N` (retired) →
 * `min-approval-requirement: <title>` (TRDD-I8UC56GZ).
 *
 * WHY ON TOUCH AND NOT IN `trddgrep fix`. The rule says migrate "on next touch, never in
 * a mass rewrite", and `fix` is exactly a mass rewrite — it sweeps the whole corpus. So
 * the migration lives on the WRITE paths instead: a card being transitioned is, by
 * definition, being touched. 82 cards carried the legacy field at the time this landed
 * and they migrate one at a time, as work reaches them, which is what the rule asks for.
 *
 * It REFUSES the ambiguous case rather than guessing. Both fields present and
 * DISAGREEING is `APPROVAL-FIELD-CONFLICT`, an ERROR the doctor marks non-autofixable
 * precisely because picking a side silently would hand two readers different required
 * approvers for the same card; an undecodable number is left for a human. Only the two
 * unambiguous shapes are rewritten: a lone legacy number, and a pair that already agree.
 *
 * `updated:` is deliberately NOT bumped by this — it changes no fact the card asserts,
 * only the spelling of one, and the board sorts on `updated:`.
 */
export function migrateLegacyApprovalTier(content: string): { content: string; migrated: string | null } {
  const end = content.indexOf('\n---', 4)
  if (!content.startsWith('---') || end < 0) return { content, migrated: null }
  const head = content.slice(0, end)
  const tierLine = head.match(/^approval-tier:[ \t]*(.*)$/m)
  if (!tierLine) return { content, migrated: null }
  const decoded = TIER_TO_REQUIREMENT[tierLine[1].trim()]
  if (!decoded) return { content, migrated: null }
  const declared = (head.match(/^min-approval-requirement:[ \t]*(.*)$/m)?.[1] ?? '').trim()
  if (declared && declared !== decoded) return { content, migrated: null }

  // Drop the legacy line, keeping the rest of the block byte-identical.
  let next = content.replace(/^approval-tier:[ \t]*.*\n/m, '')
  if (!declared) next = setFrontmatterField(next, 'min-approval-requirement', decoded)
  return { content: next, migrated: decoded }
}

function editAt(filePath: string, edits: Array<[string, string]>, logLine: string): void {
  let content = fs.readFileSync(filePath, 'utf-8')
  content = migrateLegacyApprovalTier(content).content
  for (const [k, v] of edits) content = setFrontmatterField(content, k, v)
  content = appendApprovalLog(content, logLine)
  atomicWriteSync(filePath, content)
}

/**
 * Reverse a {@link moveZone}. Called only when the edit that was supposed to follow it
 * failed, so the card does not stay in a zone whose column it never got.
 *
 * Best-effort by construction: if the reversal itself fails there is nothing further this
 * process can do, and the ORIGINAL error is the one worth propagating.
 */
function undoMoveZone(designDir: string, fromPath: string, toPath: string, tracked: boolean): void {
  const projectRoot = path.dirname(designDir)
  try {
    if (tracked) execFileSync('git', ['mv', toPath, fromPath], { cwd: projectRoot, stdio: 'pipe' })
    else fs.renameSync(toPath, fromPath)
  } catch {
    // `git mv` can refuse for reasons a plain rename does not care about; the file being
    // back in its old zone matters more than the index entry, which a later status shows.
    try {
      fs.renameSync(toPath, fromPath)
    } catch {
      /* nothing left to try — the caller's error is the real failure */
    }
  }
}

/**
 * `editAt` on a file `moveZone` has ALREADY moved — restoring the move if the edit throws.
 *
 * Every lifecycle verb moves the file BEFORE rewriting its frontmatter, and
 * `setFrontmatterField` now THROWS on a card with no usable `---` fence — a shape that
 * demonstrably occurs, since `trdd-doctor` carries a repair for it ("added a full
 * frontmatter (was: none)"). Without this compensation the throw escaped the lock AND the
 * route (no try/catch at `approve/route.ts:67`): the API 500'd, and the card was left in
 * the NEW zone still declaring its OLD column, with the rename staged. Every retry then
 * failed the zone guard — "Only a proposal can be approved; X is in tasks" — permanently,
 * so a merely malformed card became unrecoverable without a hand edit.
 *
 * A partial mutation that reports failure is recoverable; one that leaves the store in a
 * state no retry can reach is not.
 */
function editAfterMove(
  designDir: string,
  originalPath: string,
  newPath: string,
  tracked: boolean,
  edits: Array<[string, string]>,
  logLine: string,
): void {
  try {
    editAt(newPath, edits, logLine)
  } catch (err) {
    undoMoveZone(designDir, originalPath, newPath, tracked)
    throw err
  }
}

/**
 * The retired `approval-tier: N` decoded to the ladder title, for the LOG LINE
 * only (never written as a card field). An absent requirement emits nothing — the
 * log records what the card DECLARED, not the authz default of `manager`.
 */
const LEGACY_TIER_LABEL: Record<string, string> = { '0': 'none', '1': 'chief-of-staff', '2': 'manager', '3': 'user' }
function minApprovalSuffix(fm: Record<string, unknown>): string {
  const raw = fm['min-approval-requirement']
  let label = typeof raw === 'string' ? raw.trim() : ''
  if (!label) {
    const legacy = fm['approval-tier']
    const key = typeof legacy === 'number' ? String(legacy) : typeof legacy === 'string' ? legacy.trim() : ''
    label = LEGACY_TIER_LABEL[key] ?? ''
  }
  return label ? ` (min-approval-requirement: ${label})` : ''
}

/**
 * The columns that assert NO RULING HAS HAPPENED YET — the mirror of the doctor's own
 * `PENDING_COLUMNS` (lib/trdd-doctor.ts). A card in one of these carries `approved:
 * false`, and that is CORRECT: it says the work is not authorized yet.
 *
 * WHY IT IS DECLARED HERE AND NOT IMPORTED. The doctor imports the STORE, so a
 * store -> doctor import would close the cycle; the doctor imports its copy from
 * `lib/trdd-vocabulary.ts` (the leaf both can import) for exactly that reason. This
 * constant is the store's own use of the same rule, and the two are kept in step by
 * the test that asserts the approval record is never written on a pending column.
 */
const PENDING_COLUMNS: ReadonlySet<string> = new Set(['proposal', 'superseded'])

/**
 * THE APPROVAL RECORD, when a transition NAMES an approver (ai-maestro#181).
 *
 * `approved:` / `approval-judge:` / `approval-datetime:` are ONE record, not three
 * fields: the doctor's APPROVAL-NO-JUDGE rule reads an approval nobody can attribute
 * as a broken record, and a record with no datetime says the ruling happened at no
 * particular moment. They are written together, or not at all.
 *
 * WHY IT IS NOT ALWAYS WRITTEN. Three guards, all load-bearing:
 *
 *  - NO APPROVER NAMED ⇒ no record. The trigger is the PRESENCE of an approver, never
 *    the destination column. A move that names nobody has nobody to record, and a card
 *    whose own authority already covers it is a self-mandate that needs no round-trip.
 *    (A tool that filled the field in from the destination column would stamp an
 *    approval nobody gave — the exact forge this repo keeps refusing.)
 *
 *  - A PENDING COLUMN ⇒ no record. `approved: false` is CORRECT on a card that says
 *    nobody has ruled yet, so writing `true` there would trade one contradiction for
 *    another.
 *
 *  - ALREADY APPROVED ⇒ the existing record STANDS. A card approved on 2026-01-01 and
 *    advanced next month keeps the judge and the date of THAT approval: rewriting them
 *    would erase the only record of who actually ruled. This only ever fills a record
 *    that is absent or pending, and never overwrites one that exists.
 */
function approvalRecordEdits(
  approval: { judge: string; datetime: string } | undefined,
  fm: Record<string, unknown> | undefined,
  column: string,
): Array<[string, string]> {
  if (!approval) return []
  // A card in a PENDING column asserts that nobody has ruled on it yet — `approved:
  // false` IS the correct value there (the doctor's PENDING_COLUMNS set). Writing
  // `approved: true` onto one would claim a ruling that the column says has not
  // happened, which is a NEW contradiction rather than the repair of one. So the
  // record is only ever written on a card that is past the pending columns.
  if (PENDING_COLUMNS.has(column)) return []
  // An existing approval STANDS. A card approved on 2026-01-01 and advanced next
  // month keeps the judge and the date of THAT approval: rewriting them would erase
  // the only record of who actually ruled. This only ever fills a record that is
  // absent or pending.
  const current = fm?.['approved']
  if (current === true || current === 'true') return []
  return [
    ['approved', 'true'],
    ['approval-judge', approval.judge],
    ['approval-datetime', approval.datetime],
  ]
}

/** APPROVE / PROMOTE a proposal → planned (git mv proposals/ → tasks/). */
export function promoteTrdd(
  designDir: string,
  id: string,
  opts: { approver: string; rationale?: string; iso: string; approvalToken?: string | null },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
  const trdd = findTrdd(designDir, id)
  if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
  if (trdd.zone !== 'proposals') {
    return { ok: false, error: `Only a proposal can be approved; ${trdd.id} is in ${trdd.zone}`, status: 409 }
  }
  const { toPath: newPath, tracked } = moveZone(designDir, trdd, 'tasks')
  // Record the card's approval requirement by its TITLE, never the retired numeric
  // tier (MANAGER ruling ai-maestro#65-B1/#69; ai-maestro#66 Q9 — the read side
  // lib/trdd-authz.ts already speaks the title ladder; this is the write side).
  const reqStr = minApprovalSuffix(trdd.frontmatter)

  // The APPROVAL RECORD the governance rules define (`approved:` / `approval-judge:`
  // / `approval-datetime:`), plus `approval-token:` — the id of the host-signed,
  // ledger-anchored token that makes the decision VERIFIABLE rather than merely
  // written down (ai-maestro#47). Every one of these fields is forgeable prose on
  // its own; the token is the one thing that is not, and it is what a reader should
  // check. The prose stays because humans read it.
  const fields: Array<[string, string]> = [
    ['column', 'planned'],
    ['updated', opts.iso],
    ['approved', 'true'],
    ['approval-judge', opts.approver],
    ['approval-datetime', opts.iso],
    // status: tasked — the card now lives in design/tasks/ (owner ruling, TRDD-MQE5D28T);
    // always overwritten here, unlike refuseTrdd/advanceColumn's "only if missing", because
    // a promote is the one transition that actually CHANGES which zone-status applies.
    ['status', statusForZone('tasks')],
  ]
  if (opts.approvalToken) fields.push(['approval-token', opts.approvalToken])

  editAfterMove(
    designDir,
    trdd.filePath,
    newPath,
    tracked,
    fields,
    `- ${opts.iso} — APPROVED by ${opts.approver}${reqStr}. ${opts.rationale ?? 'promoted proposal → planned'}.` +
      (opts.approvalToken
        ? ` Verifiable: approval-token ${opts.approvalToken} (aimaestro-trdd.sh verify ${trdd.id}).`
        : ''),
  )
  if (tracked) stageMovedFile(designDir, newPath)
  return { ok: true, id: trdd.id, from: 'proposals', to: 'tasks', column: 'planned', filePath: newPath }
  })
}

/**
 * REFUSE a proposal → column `refused`. NO folder move: `refused` is metadata, not
 * a zone (owner ruling 2026-09-24, TRDD-MQE5D28T) — the card stays in `proposals/`,
 * where it remains editable and may be re-proposed (`trddgrep move <id> proposal`)
 * or, at its author's own decision, archived. Neither MANAGER nor COS may archive
 * it — only the author.
 */
export function refuseTrdd(
  designDir: string,
  id: string,
  opts: { approver: string; reason?: string; iso: string },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
  const trdd = findTrdd(designDir, id)
  if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
  if (trdd.zone !== 'proposals') {
    return { ok: false, error: `Only a proposal can be refused; ${trdd.id} is in ${trdd.zone}`, status: 409 }
  }
  const reqStr = minApprovalSuffix(trdd.frontmatter)
  const fields: Array<[string, string]> = [['column', 'refused'], ['updated', opts.iso]]
  // status: proposed only when ABSENT — refuse never moves the card out of proposals/, so
  // an already-correct status is left alone (setFrontmatterField would happily overwrite a
  // value someone hand-corrected; there is nothing here that needs correcting).
  if (!trdd.frontmatter?.status) fields.push(['status', statusForZone('proposals')])
  editAt(
    trdd.filePath,
    fields,
    `- ${opts.iso} — REFUSED by ${opts.approver}${reqStr}. ${opts.reason ?? 'refused at proposal gate'}.`,
  )
  return { ok: true, id: trdd.id, from: 'proposals', to: 'proposals', column: 'refused', filePath: trdd.filePath }
  })
}

/**
 * Strip a `TRDD-` prefix, upcase, and take the first 8 chars — the corpus-wide join key.
 * Re-derived locally (not imported from `./trdd-graph`) to avoid a store→graph→store
 * cycle: `trdd-graph.ts` imports THIS module to read the corpus (same reason
 * `trdd-edit-guard.ts` re-derives its own trivial ref-parsing instead of importing it).
 */
function normalizeBlockerRef(ref: string): string {
  return ref.trim().replace(/^TRDD-/i, '').toUpperCase().slice(0, 8)
}

/** Parsed `blocked-by:` value (array or scalar string) → normalized ids, `[]` on empty/null. */
function blockedByRefs(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => normalizeBlockerRef(String(x))).filter(Boolean)
  if (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null') return [normalizeBlockerRef(v)]
  return []
}

// This module's private day-part-read and other-park-form helpers MOVED to
// lib/trdd-vocabulary.ts's `frontmatterDay` and `isParkedByOtherForm` (TRDD-4P798U6P). They
// were re-derived here as private copies because this module imports FROM `trdd-doctor.ts`
// (the other-park-form check mirrored the doctor's own PARKED predicate from TRDD-CV5KDCB7),
// so importing the doctor's versions back would have closed a store->doctor->store cycle;
// both now live in the leaf vocabulary module both files already import from, so there is
// exactly one copy of each.

/**
 * ADVANCE an in-flight TRDD's column WITHIN ITS CURRENT ZONE (no folder move); bumps
 * `updated`. Works from `tasks/` for any column (the usual case), and from
 * `proposals/` for EXACTLY ONE target — `column: 'proposal'` — which is how a
 * `refused` card is RE-PROPOSED (owner ruling 2026-09-24, TRDD-MQE5D28T: `refused`
 * is metadata, not a folder, so moving off it is an in-place column edit like any
 * other, never a zone move). A proposals/ card requesting any OTHER column is
 * refused outright, not merely deferred to the `wantZone` check below — see the
 * comment at that guard for why.
 */
export function advanceColumn(
  designDir: string,
  id: string,
  column: string,
  opts: {
    iso: string
    note?: string
    approver?: string
    clearBlocker?: boolean
    verdictToken?: string | null
    /**
     * THE APPROVAL RECORD TO WRITE, when a judge was NAMED (ai-maestro#181).
     *
     * DISTINCT FROM `approver`, and the distinction is the whole fix. `approver` is
     * the identity of whoever ACTED — the "by" in the Approval-log line — and it
     * DEFAULTS to `main-agent@<project-id>` on a machine with no agent registry, so
     * it cannot answer "was a judge named?". This option is set ONLY by a caller that
     * received a judge BY NAME (the CLI's `--approver` flag); its absence means "no
     * ruling was named", and no approval record is written.
     *
     * It is an OPTION rather than a derived value so the HTTP routes and the
     * dedicated `archive` verb keep their current behaviour by construction: they
     * pass no judge, so they write no record. A rule inferred from the destination
     * column would have changed their behaviour without anyone deciding that.
     */
    approval?: { judge: string }
  },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
  const trdd = findTrdd(designDir, id)
  if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
  // A proposals/ card may advance through THIS verb for exactly one transition —
  // re-proposing (column -> 'proposal', e.g. off `refused`) — never any other column.
  // A wider "any column, from proposals/" gate would let a column whose
  // `expectedZone` is `null` (a genuine case: `complete` with `release-via:
  // publish|deploy` intentionally has NO zone constraint) slip straight past the
  // `wantZone` check below and land `column: complete` on a card still physically
  // sitting in `proposals/` — reachable for real via `/api/trdd/[id]/promote`,
  // which calls this function with a caller-supplied column and no zone check of
  // its own. Naming the one legal proposals/ transition here, rather than trusting
  // the `wantZone` check alone, closes that hole at its source.
  const proposalsReproposeOnly = trdd.zone === 'proposals' && column === 'proposal'
  if (trdd.zone !== 'tasks' && !proposalsReproposeOnly) {
    return { ok: false, error: `Only an open (tasks/) TRDD can be advanced, or a proposals/ card re-proposed to column 'proposal'; ${trdd.id} is in ${trdd.zone}`, status: 409 }
  }
  // TRDD-ISGUYYLN: moving OUT of `blocked` used to leave `blocked-by:` populated, so the
  // board invariant (`blocked-by` non-empty <=> `column: blocked`) broke the instant the
  // card left. This verb owns BOTH halves of that transition — set the column AND clear
  // the reason — the same way every other advanceColumn caller expects. Refuse by default
  // when a named blocker is still open or unresolvable (moving on would assert the card is
  // workable when it is not); `clearBlocker` is the explicit override.
  let clearBlockedBy = false
  if (trdd.column === 'blocked' && column !== 'blocked') {
    const refs = blockedByRefs(trdd.frontmatter?.['blocked-by'])
    if (refs.length > 0) {
      if (opts.clearBlocker) {
        clearBlockedBy = true
      } else {
        const stillOpen = refs.filter((ref) => {
          const blocker = findTrdd(designDir, ref)
          return !blocker || !SHIPPED.has(blocker.column)
        })
        if (stillOpen.length > 0) {
          return {
            ok: false,
            error: `Cannot leave blocked — still open or unresolvable: ${stillOpen.join(', ')} (use --clear-blocker to override)`,
            status: 409,
          }
        }
        clearBlockedBy = true
      }
    }
  }
  // THE COLUMN IS VALIDATED HERE, not only in the callers (TRDD-I8UC56GZ). This verb
  // never moves folders, so an unvalidated column reaches disk two ways that both look
  // like success: a value outside the ratified vocabulary, and a terminal value that
  // belongs in archived/ and would sit in tasks/ instead — the ZONE-MISMATCH the doctor
  // reports as an ERROR. Guarding the store rather than the CLI covers the HTTP callers
  // for free, which is the whole reason it is here and not in trddgrep.
  if (!VALID_COLUMNS.includes(column)) {
    return { ok: false, error: `Invalid column "${column}" — not one of the ratified values`, status: 400 }
  }
  const wantZone = expectedZone(column, trdd.frontmatter ?? {})
  if (wantZone && wantZone !== trdd.zone) {
    return {
      ok: false,
      error: `Column "${column}" belongs in design/${wantZone}/, not ${trdd.zone}/ — advance does not move folders; use the promote/refuse/archive verb for that transition`,
      status: 409,
    }
  }
  // TRDD-1G8FBSKZ: entering `blocked` must be EARNED — 3P-KAN-06 makes `blocked-by`
  // non-empty <=> `column: blocked`, and the move-in side enforced nothing, so a
  // card could park with `blocked-by: []` and no restore point (measured: committed
  // that way after an empty-variable parse, then flagged BLOCKED-NO-RESTORE-POINT by
  // the doctor). Sibling of the ISGUYYLN block above, which owns the EXIT side of
  // this same invariant on this same function.
  let setPreBlockColumn = ''
  if (column === 'blocked') {
    const enteringRefs = blockedByRefs(trdd.frontmatter?.['blocked-by'])
    const now = new Date()
    const todayDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    if (enteringRefs.length === 0 && !isParkedByOtherForm(trdd.frontmatter ?? {}, todayDay)) {
      return {
        ok: false,
        error:
          '3P-KAN-06: cannot move into blocked — `blocked-by` is empty and no other park form ' +
          '(a future `review-after:`, or a `hub-blocked`/`fleet-ask` label) is present. ' +
          'Set `blocked-by` (or one of those) first, then move.',
        status: 409,
      }
    }
    // A card already blocked (re-parking after an edit) keeps its existing restore
    // point — never overwrite a non-empty `pre-block-column` with the column it is
    // ALREADY in (`blocked`), which would erase the real place to put it back.
    if (trdd.column !== 'blocked') {
      const existing = String(trdd.frontmatter?.['pre-block-column'] ?? '').trim()
      if (existing === '') {
        setPreBlockColumn = trdd.column
      }
    }
  }
  let content = fs.readFileSync(trdd.filePath, 'utf-8')
  // The same on-touch migration `editAt` runs — advanceColumn writes its own frontmatter
  // rather than going through it, and a migration that fires on three of the four
  // transition verbs is the drift this repo keeps finding in pairs of near-identical paths.
  content = migrateLegacyApprovalTier(content).content
  content = setFrontmatterField(content, 'column', column)
  content = setFrontmatterField(content, 'updated', opts.iso)
  // THE APPROVAL RECORD, WHEN A JUDGE WAS NAMED (ai-maestro#181).
  //
  // `opts.approval` is set ONLY by a caller that was given a judge BY NAME — the
  // CLI's `--approver` flag. It is deliberately NOT `opts.approver`: that one is the
  // identity of whoever ACTED (the "by" in the Approval-log line), and on a machine
  // with no agent registry it DEFAULTS to `main-agent@<project-id>` even when nobody
  // named a judge. Deriving the record from it would stamp an approval nobody gave —
  // on every plain `move <id> complete` — and the field would then assert a ruling
  // that never happened. The gate is the FLAG.
  //
  // WHY IT MATTERS ON A WORKING COLUMN TOO. `approved: false` on a card in a working
  // column is ITSELF a lint finding (APPROVAL-UNAPPROVED-IN-WORK-ZONE: the card sits in
  // the authorized-work set while asserting nobody approved it). A move that names a
  // judge and leaves the field at `false` manufactures exactly that contradiction — and
  // on a move to a terminal column the archive FREEZES it, so no verb can ever repair
  // it (the defect the card records).
  for (const [k, v] of approvalRecordEdits(
    opts.approval ? { judge: opts.approval.judge, datetime: opts.iso } : undefined,
    trdd.frontmatter,
    column,
  )) {
    content = setFrontmatterField(content, k, v)
  }
  // status: tasked (or, on the sole proposals/ transition this verb allows —
  // re-proposing back to column 'proposal' — status: proposed), only when the card
  // does not already carry one; advanceColumn never changes zone, so an existing
  // status is never wrong for this move and is left untouched.
  if (!trdd.frontmatter?.status) {
    content = setFrontmatterField(content, 'status', statusForZone(trdd.zone))
  }
  if (setPreBlockColumn) {
    content = setFrontmatterField(content, 'pre-block-column', setPreBlockColumn)
  }
  let clearNote = ''
  if (clearBlockedBy) {
    content = setFrontmatterField(content, 'blocked-by', '[]')
    if (trdd.frontmatter?.['pre-block-column'] !== undefined) {
      content = setFrontmatterField(content, 'pre-block-column', '')
    }
    clearNote = opts.clearBlocker
      ? ' Cleared blocked-by (--clear-blocker override).'
      : ' Cleared blocked-by (all blockers terminal).'
  }
  // TRDD-06G43RK2: a review verdict carries its own host-signed token, written in the SAME
  // edit as the column so the card can never show the move without its proof (or the reverse).
  // WHY it is removed otherwise: a token vouches for the ONE move it recorded; left on the card
  // after a later non-verdict move it would outlive that move and read as a stale proof.
  content = opts.verdictToken
    ? setFrontmatterField(content, 'verdict-token', opts.verdictToken)
    : removeFrontmatterField(content, 'verdict-token')
  if (opts.note || opts.approver) {
    const who = opts.approver ? ` by ${opts.approver}` : ''
    content = appendApprovalLog(
      content,
      (
        `- ${opts.iso} — column → ${column}${who}. ${opts.note ?? ''}${clearNote}`.trimEnd() +
        (opts.verdictToken ? ` Verifiable: verdict-token ${opts.verdictToken} (aimaestro-trdd.sh verify ${trdd.id}).` : '')
      ),
    )
  }
  atomicWriteSync(trdd.filePath, content)
  return { ok: true, id: trdd.id, column, filePath: trdd.filePath }
  })
}

/**
 * The columns that live in `design/archived/`, per `expectedZone`.
 *
 * `complete` is HERE (TRDD-I8UC56GZ). It was missing, and the gap was silent: a caller
 * asking for `complete` on a `release-via: none` card could only reach `advanceColumn`,
 * which never moves folders — so the card sat terminal in `design/tasks/`, which IS the
 * definition of open work, and the open count became a lie. The alternative the shape
 * invited was worse: renaming `complete` → `completed` on the way in, the dual write
 * 3P-ZON-05 was amended to kill after it was measured drifting 232 times fleet-wide.
 *
 * `expectedZone` remains the arbiter of WHETHER a given card archives — `complete` with
 * `release-via: publish` still has stages ahead of it and stays in tasks/. This list is
 * only which column VALUES the archive verb will write.
 */
export type ArchiveState = 'complete' | 'completed' | 'cancelled' | 'superseded' | 'published' | 'live'

/**
 * The archive states that assert the work was FINISHED, and so must prove it with a
 * complete acceptance checklist. `cancelled` and `superseded` are exempt, matching the
 * linter exactly: open boxes are what those columns MEAN, and demanding a finished
 * checklist from abandoned or overtaken work would make honest closure impossible.
 */
const CHECKLIST_GATED_STATES: ReadonlySet<string> = new Set(['complete', 'completed', 'published', 'live'])


/**
 * SET one frontmatter field, under the document lock, through the same candidate gate
 * `trddgrep edit` is judged by (TRDD-I8UC56GZ).
 *
 * WHY THIS EXISTS. Before it, changing a field meant `trddgrep edit --at-line N --expect
 * … --replace …` — a LINE NUMBER standing in for the field you meant. The staleness
 * guard makes that safe against a moved line, but nothing makes it safe against a field
 * that is simply ABSENT: the card this very session hand-authored was patched twice with
 * a regex anchored on a `created-by:` line it did not have, both inserts failed SILENTLY,
 * and the card then claimed a state it did not carry. `setFrontmatterField` inserts a
 * missing field rather than matching nothing, so the no-op shape cannot occur.
 *
 * `column` is REFUSED here on purpose. A column change is half of a transition — the
 * other half is the zone `git mv` — and a verb that wrote one without the other is how a
 * card ends terminal in the OPEN zone. `moveTrdd` owns that, and pointing at it is more
 * use than performing half of it.
 *
 * `bump` defaults TRUE: a field set changes what the card ASSERTS, and the board sorts on
 * `updated:`. A mechanical repair (a re-spelling that changes no fact) passes false, the
 * same mechanical/semantic split the doctor's fixer already reports.
 */
export function setTrddField(
  designDir: string,
  id: string,
  field: string,
  value: string,
  opts: { iso: string; bump?: boolean } = { iso: isoLocal().iso },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
    const trdd = findTrdd(designDir, id)
    if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
    // G3 (D8): checked before anything else, so no field of an archived card can land.
    const archived = archivedWriteRefusal(trdd.zone, `to set \`${field}:\``)
    if (archived) return { ok: false, status: 409, error: archived }
    if (field === 'column') {
      return {
        ok: false,
        status: 409,
        error: 'refusing to set `column:` directly — a column change is half of a transition, and writing it without the zone `git mv` is how a card ends terminal in the OPEN zone. Use `trddgrep move <id> <column>`',
      }
    }
    // A newline in the value would write ARBITRARY frontmatter — `parent: "X\nmandate:
    // true"` forges the exact approval record the zone routing exists to gate. The same
    // guard createTrdd carries, for the same reason, on the other write path.
    if (/[\r\n\u0000-\u001f]/.test(value) || /[\r\n\u0000-\u001f:\s]/.test(field)) {
      return { ok: false, status: 400, error: 'field and value must be one line, and a field name carries no colon or whitespace' }
    }
    // ONE read, held as `before`. The first version re-read the file for the gate's
    // "before" side — harmless inside the lock (no other writer) but it made the
    // comparison look like it might be against a different state than the one edited.
    const before = fs.readFileSync(trdd.filePath, 'utf-8')
    let content = migrateLegacyApprovalTier(before).content
    content = setFrontmatterField(content, field, value)
    if (opts.bump !== false) content = setFrontmatterField(content, 'updated', opts.iso)

    // THE SAME GATE, on the same bytes, inside the same lock. A setter that skipped it
    // would be a second write path with a second (absent) predicate — the drift this
    // card exists to remove.
    // WHAT THIS GATE DOES AND DOES NOT COVER, stated because "the same gate as edit" is
    // true and easy to over-read. It is the same PREDICATE, and that predicate polices
    // seven things: column, a pipeline value in status:, trdd-id shape, a colon in title,
    // the three ISO date fields, and min-approval-requirement. `set` can write ANY field,
    // so `severity: not-a-severity` lands — measured. Field-value vocabularies beyond
    // those seven are the doctor's to report, not this gate's to refuse.
    //
    // The "before" side is POST-migration, so a violation the migration itself introduced
    // would be invisible here. It cannot happen today — the migration only ever writes a
    // decoded ladder title, which the predicate accepts — so this is a latent coupling
    // worth naming, not a defect.
    const violations = introducedViolations(
      candidateFrontmatter(before.split('\n')),
      candidateFrontmatter(content.split('\n')),
      trdd.zone,
    )
    if (violations.length) {
      return { ok: false, status: 409, error: `refusing the set — it would introduce: ${violations.join('; ')}` }
    }


    // ── THE RENAME (ai-maestro#171) ────────────────────────────────────────────────────
    //
    // WHY A TITLE WRITE RENAMES THE FILE. The card's filename carries a slug derived
    // from its title, and the create path derives it that way (`lib/trdd-create.ts`,
    // `trddSlugFromTitle`). `set <id> title …` rewrote the frontmatter and left the OLD
    // slug in the name, so the file no longer said what the card said — a reader, a
    // `ls`, and the create path's own derivation all disagreed. The id is extracted
    // POSITIONALLY from the filename (`TRDD_V2_FILENAME_RE`), so changing only the slug
    // tail cannot change the id: the card stays reachable by the id it always had.
    //
    // THE THREE STATEMENTS OF THE TITLE ARE ONE UNIT: the FILENAME's slug, the
    // FRONTMATTER's `title:`, and the BODY's H1. The create path mints all three from
    // the title, so a title write that updates only one of them leaves the card saying
    // two different things. The H1 is synced only when it is exactly `# <old title>`
    // (the shape the create path writes) — an author's own prose heading is not a
    // mirror of the title and is left alone. See `syncBodyH1`.
    //
    // ONLY FOR `title`. Every other field is metadata about the card, and a card whose
    // name changed because its `severity` changed would be a card nobody could find.
    //
    // THE COLLISION IS REFUSED, NEVER OVERWRITTEN. The guard is on the FULL TARGET PATH
    // (the card's own prefix — stamp and id8 — plus the new slug), not on the slug
    // alone: the id8 is part of the filename prefix, so two cards titled alike get two
    // DIFFERENT paths and coexist harmlessly. What the guard actually protects against
    // is a file already sitting at the exact target path — a stray artefact, or a second
    // card carrying the SAME stamp and id8 (a duplicate id, which the corpus should
    // never hold but which a hand-made fixture does). Overwriting would destroy
    // whatever is there. Refusing changes NOTHING: the refusal happens before the first
    // write, so the card keeps its old name, its old title, and its old bytes.
    //
    // ATOMIC WITH THE CONTENT WRITE. The rename happens FIRST, and everything that
    // follows — the content write AND the index re-stage — is compensated by undoing
    // the rename if it throws. The same find → move → edit → compensate shape
    // {@link editAfterMove} uses for the zone moves. The inverse order (write the
    // content, then rename) would leave a card with the NEW title under the OLD name if
    // the rename failed, which is precisely the half-applied state this must never
    // produce.
    //
    // NOT ENFORCED ON THE `edit` VERB — a KNOWN GAP, named so the next reader does not
    // assume the invariant is corpus-wide. `trddgrep edit` can rewrite a body H1 (or
    // anything else) and does not rename the file, so a card edited that way can carry
    // a heading that disagrees with its filename. Widening the rename to `edit` is a
    // SCOPE CHANGE beyond this fix (an `edit` may touch any line, and deciding which of
    // those is "the title" is a different question); it is recorded here rather than
    // silently left for someone to discover.
    let renamedTo: string | null = null
    let renameTracked = false
    if (field === 'title') {
      const target = renamedTrddPath(trdd, value)
      if (!target) {
        return {
          ok: false,
          status: 409,
          error: `refusing to rename ${trdd.id} — its filename is not a TRDD filename the slug grammar recognises, so the identifying part cannot be preserved`,
        }
      }
      if (target !== trdd.filePath) {
        if (fs.existsSync(target)) {
          return {
            ok: false,
            status: 409,
            error: `refusing to rename ${trdd.id} — ${path.basename(target)} already exists in design/${trdd.zone}/; nothing was changed`,
          }
        }
        try {
          renameTracked = renameTrddFile(designDir, trdd.filePath, target).tracked
        } catch (err) {
          return {
            ok: false,
            status: 409,
            error: `refusing to rename ${trdd.id} — ${(err as Error).message}`,
          }
        }
        renamedTo = target
        // The H1 travels with the rename: the card's heading must not keep saying the
        // title the filename and the frontmatter have both moved past.
        content = syncBodyH1(content, trdd.title ?? '', value)
      }
    }

    try {
      atomicWriteSync(renamedTo ?? trdd.filePath, content)
      // The `git mv` renamed the INDEX ENTRY: it carries over the blob already staged
      // for the old path and never re-reads the working tree. The content write above
      // landed in the WORKING TREE only, so without this the index would record a
      // rename carrying none of the edit — the same defect `stageMovedFile` exists for.
      //
      // INSIDE the compensated region, deliberately, AND ITS FAILURE REACHES THE CATCH.
      // A `git add` that fails (a lock, a concurrent writer) would otherwise leave the
      // card renamed and carrying the new content while the index held the OLD blob at
      // the NEW path — a half-applied state the comment above says this must never
      // produce. So the failure is RAISED, not swallowed: `stageMovedFile` REPORTS it
      // (it used to swallow it HERE, which is what made this compensation unreachable
      // for the one failure it was written for), and the throw below lands in the catch
      // that reverses the rename.
      if (renamedTo && renameTracked) {
        if (!stageMovedFile(designDir, renamedTo)) {
          throw new Error(
            `could not stage the renamed card ${path.basename(renamedTo)} — the index would otherwise hold the OLD blob at the NEW path`,
          )
        }
      }
    } catch (err) {
      // The bytes go back with the path: `before` is the card as it was before this
      // verb touched it, so the undo restores a card that is byte-identical to how it
      // started — not one that kept its old name and its new title.
      if (renamedTo) undoRenameTrddFile(designDir, trdd.filePath, renamedTo, renameTracked, before)
      throw err
    }
    return { ok: true, id: trdd.id, column: trdd.column ?? '', filePath: renamedTo ?? trdd.filePath }
  })
}


/**
 * APPEND a line to a named `## ` section of a card's body, under the document lock.
 *
 * Body-only by construction: it never touches frontmatter, so the candidate gate has
 * nothing to judge and is not run — a gate that "passed" every body edit would be
 * decoration, and claiming one would be worse than having none. What IS enforced is the
 * heading shape and the one-line rule, because a `text` carrying a newline could open a
 * `---` fence and everything after it would read as a second frontmatter block.
 *
 * `updated:` is bumped by default for the same reason `set` bumps it: prose appended to a
 * card changes what the card asserts, and the board sorts on `updated:`.
 *
 * #167: this is the CLI `append` verb's backing function, and it — alone among callers of
 * `appendToSection` — defaults to `create: false`. An unmatched heading used to silently
 * append a brand-new `## <heading>` at EOF, so `append <id> STATE "x"` on a card whose
 * heading is `## ⏵ STATE — READ THIS FIRST ON RESUME` (no exact-text match) minted a
 * duplicate `## STATE` section instead of erroring — observed 4 times in one session. The
 * caller now must pass `--create` to opt back into that. Creating a NEW section on a
 * terminal-column card is refused too (IND base §12 freezes the body), except for
 * `## Approval log`, which is append-only and exempt from the freeze.
 */
export function appendTrddSection(
  designDir: string,
  id: string,
  heading: string,
  text: string,
  opts: { iso: string; bump?: boolean; create?: boolean },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
    const trdd = findTrdd(designDir, id)
    if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
    // G2 (D8): an archived card takes no append at all — not even to `## Approval log`,
    // whose exemption below is IND rule 12's carve-out for a finished card NOT yet archived.
    const archived = archivedWriteRefusal(trdd.zone, 'the append')
    if (archived) return { ok: false, status: 409, error: archived }
    const marker = heading.startsWith('## ') ? heading : `## ${heading}`
    if (/[\r\n\u0000-\u001f]/.test(text) || /[\r\n\u0000-\u001f]/.test(heading)) {
      return { ok: false, status: 400, error: 'the heading and the text must each be one line — a newline here could open a second `---` fence and everything after it would read as frontmatter' }
    }
    let content = fs.readFileSync(trdd.filePath, 'utf-8')
    const willCreate = findHeadingLine(content.split('\n'), heading) === -1
    if (willCreate && !opts.create) {
      return {
        ok: false,
        status: 400,
        error: `no section named "${heading}"; existing sections: ${existingSectionHeadings(content).join(', ') || '(none)'} — pass --create to add it`,
      }
    }
    // The `## Approval log` heading is append-only and explicitly exempt from the
    // definitive-card freeze (IND base §12) — every other heading is ordinary body
    // prose, so creating one on a card whose body is otherwise definitive would be
    // the freeze's exact violation. Uses `isDefinitiveCard` (owner ruling
    // 2026-09-24), not the narrower flock-done TERMINAL_DONE: a `failed` card in
    // design/tasks/ is OPEN for retry and becomes definitive only once archived —
    // see the comment on `DEFINITIVE_COLUMNS`/`isDefinitiveCard` in trdd-vocabulary.ts.
    const isApprovalLog = heading.replace(/^##\s*/, '').trim().toLowerCase() === 'approval log'
    if (willCreate && !isApprovalLog && isDefinitiveCard(trdd.column, trdd.zone)) {
      return {
        ok: false,
        status: 409,
        error: `refusing to create "## ${heading.replace(/^##\s*/, '')}" on a definitive card (column: ${trdd.column} in design/${trdd.zone}/) — only "## Approval log" may be created here`,
      }
    }
    content = appendToSection(content, marker, text, { create: true })
    if (opts.bump !== false) content = setFrontmatterField(content, 'updated', opts.iso)
    atomicWriteSync(trdd.filePath, content)
    return { ok: true, id: trdd.id, column: trdd.column ?? '', filePath: trdd.filePath, created: willCreate }
  })
}

/**
 * TICK (or untick) the Nth acceptance checkbox of a card, addressed by ORDINAL rather
 * than by line number.
 *
 * The line-number route works and is CAS-guarded — `edit --at-line 68 --expect '- [ ]'`
 * — but the caller must first FIND line 68, and the number it finds is a proxy for "the
 * first unchecked box". The terminal-column gate counts these boxes, so getting one wrong
 * is not cosmetic: it is the difference between a card that may archive and one that may
 * not.
 *
 * Fenced code is skipped, exactly as `countAcceptanceBoxes` skips it, so the ordinals
 * this verb accepts and the ones the gate counts are the same ordinals.
 */
export function checkTrddBox(
  designDir: string,
  id: string,
  ordinal: number,
  opts: { iso: string; check?: boolean; bump?: boolean },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, () => {
    const trdd = findTrdd(designDir, id)
    if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
    // G1 (D8): ticking a box on an archived card would change the checklist the archive
    // transition was judged on — history, not a to-do list.
    const archived = archivedWriteRefusal(trdd.zone, 'to change a checkbox')
    if (archived) return { ok: false, status: 409, error: archived }
    const content = fs.readFileSync(trdd.filePath, 'utf-8')
    const lines = content.split('\n')
    const mark = opts.check === false ? ' ' : 'x'
    // ONE walker, shared with the terminal-column gate (lib/trdd-body.ts). The ordinal a
    // caller passes here and the count that gate makes are now the SAME traversal, so
    // they cannot drift into ticking one box while the gate counts another.
    const boxes = acceptanceBoxes(lines)
    const box = boxes[ordinal - 1]
    if (!box) {
      return { ok: false, status: 404, error: `no acceptance box ${ordinal} — the card has ${boxes.length} (fenced code is not counted, matching the terminal gate)` }
    }
    if (box.mark === mark) {
      return { ok: false, status: 409, error: `box ${ordinal} is already \`[${mark}]\` — refusing a write that changes nothing, because a no-op that reports success is how a card comes to claim a state it does not carry` }
    }
    lines[box.index] = `${box.prefix}${mark}${box.suffix}`
    let next = lines.join('\n')
    if (opts.bump !== false) next = setFrontmatterField(next, 'updated', opts.iso)
    atomicWriteSync(trdd.filePath, next)
    return { ok: true, id: trdd.id, column: trdd.column ?? '', filePath: trdd.filePath }
  })
}

/**
 * ARCHIVE a TRDD (git mv → archived/). Two modes (TRDD-MQE5D28T D2/D7):
 * - `state` given → the card is archived AS that finished column (the `move <id> completed` path).
 * - `state` omitted → ARCHIVE AS-IS: the column is kept byte-for-byte, because an archived card is
 *   "photographed forever in the state it was when it was archived" (owner ruling 2026-09-24).
 *   This is how a `failed` card is archived: it stays `failed`, now definitive.
 */
export function archiveTrdd(
  designDir: string,
  id: string,
  opts: {
    approver: string
    state?: ArchiveState
    reason?: string
    supersededBy?: string
    iso: string
    clearBlocker?: boolean
    /**
     * THE APPROVAL RECORD TO WRITE, when a judge was NAMED (ai-maestro#181).
     *
     * DISTINCT FROM `approver` — see `advanceColumn`'s own note. `approver` is who
     * ACTED and defaults to `main-agent@<project-id>` on a registry-free machine, so
     * it cannot answer "was a judge named?". This option is set ONLY by a caller that
     * received a judge BY NAME (the `move` verb's `--approver` flag).
     *
     * It is an OPTION so the dedicated `archive` verb and the HTTP archive route keep
     * their current behaviour by construction: they pass no judge, so they write no
     * record. (The dedicated `archive` verb DOES record an approver in its log line
     * and in the card's Approval log — that is a DIFFERENT fact from the approval
     * RECORD, and this fix does not change it.)
     */
    approval?: { judge: string }
  },
): Promise<TrddResult> {
  return withTrddLock(designDir, id, async () => {
  const trdd = findTrdd(designDir, id)
  if (!trdd) return { ok: false, error: 'TRDD not found', status: 404 }
  // `refused` is a column, not a zone — a refused proposal is OPEN (not terminal) and
  // archives through this same function like any other proposals/ or tasks/ card, once
  // its author decides to (owner ruling 2026-09-24). An ALREADY-archived card is refused
  // outright, with no exception (D8, G9). The in-place archived → superseded rewrite that
  // TRDD-MUB7NTRF added here is withdrawn: it overwrote the column an archived card was
  // "photographed" in. That a newer card replaces an archived one is recorded on the LIVE
  // replacement, as `supersedes:`.
  if (trdd.zone === 'archived') {
    return {
      ok: false,
      status: 409,
      error: `${trdd.id} is already archived — ${archivedWriteRefusal('archived', 'a second archive')}. To record that a newer card replaces it, set \`supersedes: [${trdd.id}]\` on the replacement`,
    }
  }
  // TRDD-XCQ9TDSK: `advanceColumn` (TRDD-ISGUYYLN) owns the leaving-`blocked`
  // invariant for every WORKING-column move, but a blocked card archiving straight
  // to a terminal column never went through it — `archiveTrdd` had no blocked-by
  // handling at all, so the card landed in archived/ still carrying `blocked-by:`,
  // and a terminal card's body is frozen (IND base step 12), so nothing could ever
  // repair it afterwards. `trddgrep validate` then raises GRAPH-DANGLING-BLOCKER on
  // a card no later edit can fix. Same contract as ISGUYYLN, copied rather than
  // shared (the card says extraction into a helper is not required): refuse while
  // a named blocker is still open or unresolvable, unless `clearBlocker` overrides;
  // otherwise clear it in THIS write, before the card leaves tasks/ for good.
  // The column the card will carry in archived/: the requested finished column, or — archive
  // as-is — the one it has now.
  const finalColumn = opts.state ?? trdd.column ?? ''
  let clearBlockedBy = false
  // Only when a finished column is REQUESTED: archiving a blocked card as-is is giving up on it,
  // so open blockers must not refuse it, and its blocked-by/pre-block-column are part of the
  // photograph (D2) — never cleared.
  if (opts.state && trdd.column === 'blocked') {
    const refs = blockedByRefs(trdd.frontmatter?.['blocked-by'])
    if (refs.length > 0) {
      if (opts.clearBlocker) {
        clearBlockedBy = true
      } else {
const stillOpen = refs.filter((ref) => {
          const blocker = findTrdd(designDir, ref)
          return !blocker || !SHIPPED.has(blocker.column)
        })
        if (stillOpen.length > 0) {
          return {
            ok: false,
            error: `Cannot leave blocked — still open or unresolvable: ${stillOpen.join(', ')} (use --clear-blocker to override)`,
            status: 409,
          }
        }
        clearBlockedBy = true
      }
    }
  }
  // THE CHECKLIST GATE, ON THE WRITE PRIMITIVE (TRDD-I8UC56GZ). It existed only as
  // `rejectIncompleteChecklist` in lib/trdd-authz.ts — which returns a `NextResponse`,
  // so it is reachable from the HTTP route and from nothing else. `trddgrep move` would
  // therefore have archived cards the API refuses, and it gated only the literal string
  // `completed`, never `complete`/`published`/`live`, which the linter treats as the same
  // terminal claim. Guarding the primitive covers every caller, present and future — the
  // lesson this repo learned the other way round when a per-call-site guard could not see
  // a compensation path that wrote through the same function.
  //
  // The doctor is imported LAZILY because it imports this module: a top-level import
  // would close the cycle, while a call-time one runs long after both are loaded. Only
  // the body-grammar counter is taken from it.
  //
  // Keyed on the FINAL column, not the request: a card archived as-is while `complete`
  // (release-via publish, so still in tasks/) still claims completion and must prove it.
  if (CHECKLIST_GATED_STATES.has(finalColumn)) {
    const { countAcceptanceBoxes } = await import('./trdd-doctor')
    const boxes = countAcceptanceBoxes(trdd.body ?? '')
    if (boxes.total === 0) {
      return {
        ok: false,
        status: 409,
        error: `${trdd.id} has NO acceptance checklist, so archiving it as '${finalColumn}' would record a completion that proves nothing: nothing states what the card promised or whether it delivered. Write the checklist first, then archive`,
      }
    }
    if (boxes.open > 0) {
      return {
        ok: false,
        status: 409,
        error: `${trdd.id} has ${boxes.open} of ${boxes.total} acceptance box(es) still unchecked — archiving it as '${finalColumn}' would be a false completion. Either the work is not done, or an obsolete box must be struck through with its reason (never silently ticked)`,
      }
    }
  }
  const { toPath: newPath, tracked } = moveZone(designDir, trdd, 'archived')
  // status: archived, written in the SAME edit that moves the card — before it becomes
  // archived and (per IND base step 12) frozen for good.
  // `column` is written ONLY when a finished column was requested; as-is keeps it untouched.
  const edits: Array<[string, string]> = [['updated', opts.iso], ['status', statusForZone('archived')]]
  if (opts.state) edits.unshift(['column', opts.state])
  // THE APPROVAL RECORD, WHEN THE MOVE NAMES AN APPROVER (ai-maestro#181).
  //
  // THE ORDER IS THE WHOLE POINT, and it is INHERENT rather than arranged: these fields
  // go into the SAME `edits` array that `editAfterMove` writes, in the SAME atomic write
  // that moves the card into design/archived/. So they land on disk together with the
  // move — the card is never observed in a state where it is archived but still says
  // `approved: false`, and the archive's freeze (IND rule 12 / D8) never has a
  // contradiction to freeze. A two-write implementation (move, then edit) would put the
  // card in archived/ BEFORE the record was written, and the second write would be
  // REFUSED by the archived-card immutability guard — reproducing the very defect this
  // fixes, one step later.
  //
  // The archive-immutability guard is NOT weakened: it refuses writes to a card that is
  // ALREADY archived, and this write is the archiving transition's own closing write,
  // which the guard's own contract exempts ("The archiving transition's own closing
  // write is not a verb that calls this").
  for (const [k, v] of approvalRecordEdits(
    opts.approval ? { judge: opts.approval.judge, datetime: opts.iso } : undefined,
    trdd.frontmatter,
    finalColumn,
  )) {
    edits.push([k, v])
  }
  if (opts.state === 'superseded' && opts.supersededBy) {
    edits.push(['superseded-by', `[${opts.supersededBy}]`])
  }
  let clearNote = ''
  if (clearBlockedBy) {
    edits.push(['blocked-by', '[]'])
    if (trdd.frontmatter?.['pre-block-column'] !== undefined) {
      edits.push(['pre-block-column', ''])
    }
    clearNote = opts.clearBlocker
      ? ' Cleared blocked-by (--clear-blocker override).'
      : ' Cleared blocked-by (all blockers terminal).'
  }
  editAfterMove(
    designDir,
    trdd.filePath,
    newPath,
    tracked,
    edits,
    opts.state
      // WHY (TRDD-CFNN5M55): the old default "archived → <state>" read as a column transition FROM
      // 'archived'; the card's previous column is trdd.column, so name it explicitly; an absent column prints 'none'.
      ? `- ${opts.iso} — ${opts.state.toUpperCase()} by ${opts.approver}. ${opts.reason ?? `archived as ${opts.state} (from column ${trdd.column || 'none'})`}.${clearNote}`
      : `- ${opts.iso} — ARCHIVED (column kept: ${finalColumn}) by ${opts.approver}. ${opts.reason ?? 'archived as-is — definitive'}.`,
  )
  if (tracked) stageMovedFile(designDir, newPath)
  return { ok: true, id: trdd.id, from: trdd.zone, to: 'archived', column: finalColumn, filePath: newPath }
  })
}
