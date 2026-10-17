import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { execFileSync } from 'child_process'
import {
  parseTrddFile,
  listTrddFiles,
  assertDesignDir,
  findTrdd,
  searchTrdds,
  editTrdd,
  promoteTrdd,
  refuseTrdd,
  advanceColumn,
  archiveTrdd,
  setFrontmatterField,
  appendApprovalLog,
  appendTrddSection,
  checkTrddBox,
  setTrddField,
  isoLocal,
  STATE_HEADING_SOURCE,
} from '@/lib/trdd-store'
import { withJsonLock } from '@/lib/json-io'
import { documentLockKey } from '@/lib/pillar/edit'

let designDir: string
const ISO = '2026-07-09T13:00:00.000Z'

function writeProposal(
  id: string,
  slug: string,
  column = 'proposal',
  extra = '',
  root = designDir,
): string {
  const dir = path.join(root, 'proposals')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `TRDD-20260709_102705+0200-${id}-${slug}.md`)
  fs.writeFileSync(
    file,
    `---
trdd-id: ${id}
title: ${slug} title
column: ${column}
approval-tier: 2
created: 2026-07-09T10:27:08+0200
updated: 2026-07-09T10:27:08+0200
${extra}---

# ${id} — body

Some searchable content about widgets.

## Approval log
`,
  )
  return file
}

function writeTask(id: string, slug: string, column = 'dev', root = designDir, extra = ''): string {
  const dir = path.join(root, 'tasks')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `TRDD-20260709_102705+0200-${id}-${slug}.md`)
  fs.writeFileSync(
    file,
    `---
trdd-id: ${id}
title: ${slug} title
column: ${column}
created: 2026-07-09T10:27:08+0200
updated: 2026-07-09T10:27:08+0200
${extra}---

# ${id} — body

## Approval log
`,
  )
  return file
}

/** A card already living in archived/ — for the in-place archived → superseded tests. */
function writeArchived(id: string, slug: string, column: string, root = designDir): string {
  const dir = path.join(root, 'archived')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `TRDD-20260709_102705+0200-${id}-${slug}.md`)
  fs.writeFileSync(
    file,
    `---
trdd-id: ${id}
title: ${slug} title
column: ${column}
created: 2026-07-09T10:27:08+0200
updated: 2026-07-09T10:27:08+0200
---

# ${id} — body

## Acceptance
- [x] the one thing this card promised

## Approval log
`,
  )
  return file
}

it('advanceColumn out of blocked stays blocked when the sole blocker is superseded, not shipped', async () => {
  // Pins lib/trdd-store.ts:792 (blockedByRefs(...).filter(!SHIPPED.has(...))).
  // SHIPPED excludes `superseded` (replaced, not shipped); TERMINAL_DONE
  // wrongly includes it and would let this card leave `blocked`.
  writeTask('SUPR0001', 'the-replaced-blocker', 'superseded')
  const id = 'SUPB0001'
  writeTask(
    id,
    'the-blocked-task',
    'blocked',
    designDir,
    'blocked-by: [TRDD-SUPR0001]\npre-block-column: dev\n',
  )
  const r = await advanceColumn(designDir, id, 'dev', { iso: ISO, approver: 'orch' })
  expect(r.ok).toBe(false)
  const t = findTrdd(designDir, id)!
  expect(t.column).toBe('blocked')
  expect(t.frontmatter['blocked-by']).not.toEqual([])
})

it('advanceColumn out of blocked clears blocked-by when the sole blocker is complete (positive control)', async () => {
  // Positive control for the guard above: a `complete` blocker DOES count as
  // shipped, so the card must actually clear. Proves the refusal in the
  // sibling test is not merely "always blocked" no matter what.
  writeTask('DONX0002', 'the-real-blocker', 'complete')
  const id = 'CTRL0002'
  writeTask(
    id,
    'the-blocked-task',
    'blocked',
    designDir,
    'blocked-by: [TRDD-DONX0002]\npre-block-column: dev\n',
  )
  const r = await advanceColumn(designDir, id, 'dev', { iso: ISO, approver: 'orch' })
  expect(r.ok).toBe(true)
  const t = findTrdd(designDir, id)!
  expect(t.column).toBe('dev')
  expect(t.frontmatter['blocked-by']).toEqual([])
})

it('archiveTrdd out of blocked refuses to complete when the sole blocker is superseded, not shipped', async () => {
  // Pins lib/trdd-store.ts:1168 -- the same SHIPPED-vs-TERMINAL_DONE
  // distinction as advanceColumn, but on the archive path. The card needs a
  // checked-off checklist so the terminal-column checklist gate (a SEPARATE
  // rule) doesn't refuse first and mask the blocker-check swap under test.
  writeTask('SUPR0003', 'the-replaced-blocker', 'superseded')
  const id = 'SUPB0003'
  const filePath = writeTask(
    id,
    'the-blocked-task',
    'blocked',
    designDir,
    'blocked-by: [TRDD-SUPR0003]\npre-block-column: dev\n',
  )
  const raw = fs.readFileSync(filePath, 'utf-8')
  fs.writeFileSync(filePath, raw.replace('## Approval log', '## Acceptance\n\n- [x] done\n\n## Approval log'))
  const r = await archiveTrdd(designDir, id, { approver: 'manager', state: 'complete', iso: ISO })
  expect(r.ok).toBe(false)
  const t = findTrdd(designDir, id)!
  expect(t.column).toBe('blocked')
})

beforeEach(() => {
  designDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-store-'))
})
afterEach(() => {
  fs.rmSync(designDir, { recursive: true, force: true })
})

describe('trdd-store parse + search', () => {
  it('parses a TRDD file and extracts the 8-char id from the filename', () => {
    const f = writeProposal('ABCD1234', 'sample-slug')
    const t = parseTrddFile(f, 'proposals')
    expect(t).not.toBeNull()
    expect(t!.id).toBe('ABCD1234')
    expect(t!.zone).toBe('proposals')
    expect(t!.column).toBe('proposal')
    expect(t!.title).toBe('sample-slug title')
    expect(t!.frontmatter['approval-tier']).toBe(2)
  })

  it('searches by column, by id, and by free-text keyword', () => {
    writeProposal('AAAA0001', 'widgets-one')
    writeTask('BBBB0002', 'other-two', 'dev')

    expect(searchTrdds(designDir, { column: 'proposal' }).map((t) => t.id)).toEqual(['AAAA0001'])
    expect(searchTrdds(designDir, { id: 'bbbb0002' }).map((t) => t.id)).toEqual(['BBBB0002']) // case-insensitive
    // keyword hits the body of the proposal fixture ("widgets") but not the task fixture.
    expect(searchTrdds(designDir, { keyword: 'widgets' }).map((t) => t.id)).toEqual(['AAAA0001'])
    expect(searchTrdds(designDir, { zone: 'tasks' }).map((t) => t.id)).toEqual(['BBBB0002'])
  })

  // v1 filenames carry no timestamp segment. Matching only the v2 shape made ten
  // real TRDDs unreachable — `readTrdd('70a521d9')` 404'd on a file CLAUDE.md
  // cites by name, and `searchTrdds` under-reported the corpus without saying so.
  it('finds a v1 filename with a full-UUID tail', () => {
    const dir = path.join(designDir, 'tasks')
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(
      path.join(dir, 'TRDD-70a521d9-5641-4a11-975f-2ca6f5bd9b0c-remove-rag-memory.md'),
      '---\ntrdd-id: 70a521d9-5641-4a11-975f-2ca6f5bd9b0c\ntitle: v1 uuid\ncolumn: complete\n---\nbody\n',
    )
    expect(findTrdd(designDir, '70a521d9')!.id).toBe('70A521D9')
  })

  it('finds a v1 filename with a bare 8-hex id and no uuid tail', () => {
    const dir = path.join(designDir, 'tasks')
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'TRDD-80557822-comm-graph-downstream-sync.md'), '# no frontmatter\n')
    expect(findTrdd(designDir, '80557822')!.id).toBe('80557822')
  })

  it('does not mistake a v2 timestamp for a v1 hex id', () => {
    // `20260709` is eight valid hex chars. The v2 shape must win, or every v2
    // TRDD would be filed under the id `20260709`.
    writeTask('CCCC0003', 'timestamp-vs-hex', 'dev')
    expect(searchTrdds(designDir, { zone: 'tasks' }).map((t) => t.id)).toEqual(['CCCC0003'])
  })
})

describe('trdd-store pure writers preserve the grep-first format', () => {
  it('setFrontmatterField replaces an existing line and inserts a missing one', () => {
    const src = '---\ntrdd-id: X\ncolumn: proposal\n---\nbody\n'
    const replaced = setFrontmatterField(src, 'column', 'planned')
    expect(replaced).toContain('column: planned')
    expect(replaced).not.toContain('column: proposal')
    const inserted = setFrontmatterField(src, 'superseded-by', '[Y]')
    expect(inserted).toContain('superseded-by: [Y]')
    // inserted just before the closing fence, still one-field-per-line
    expect(inserted.split('\n').filter((l) => l === '---')).toHaveLength(2)
  })

  it('appendApprovalLog appends under an existing section, or creates it', () => {
    const withSection = 'body\n\n## Approval log\n'
    expect(appendApprovalLog(withSection, '- line one')).toContain('## Approval log\n- line one')
    const without = 'body only\n'
    const created = appendApprovalLog(without, '- line one')
    expect(created).toContain('## Approval log')
    expect(created).toContain('- line one')
  })

  it('appendApprovalLog keeps the entry INSIDE its section when the log is not last', () => {
    // The log is the last section "by convention" — but at least one TRDD in the
    // real corpus carries `## Notes and lessons learned` after it. Appending at
    // end-of-file would file an approval entry under the notes, silently, since
    // both sections are prose. Every lifecycle verb (promote/refuse/advance/
    // archive) routes through here, so the mistake would be corpus-wide.
    const content = [
      'body',
      '',
      '## Approval log',
      '',
      '- 2026-01-01 — OLD ENTRY.',
      '',
      '## Notes and lessons learned',
      '',
      '[^1]: the why',
      '',
    ].join('\n')

    const out = appendApprovalLog(content, '- 2026-07-10 — NEW ENTRY.')

    // Presence before order — `indexOf(a) < indexOf(b)` passes when a is absent (-1 < n).
    expect(out).toContain('- 2026-07-10 — NEW ENTRY.')
    expect(out).toContain('## Notes and lessons learned')
    expect(out).toContain('- 2026-01-01 — OLD ENTRY.')

    expect(out.indexOf('- 2026-01-01 — OLD ENTRY.')).toBeLessThan(out.indexOf('- 2026-07-10 — NEW ENTRY.'))
    expect(out.indexOf('- 2026-07-10 — NEW ENTRY.')).toBeLessThan(out.indexOf('## Notes and lessons learned'))

    // the notes section is carried through untouched, footnote and all
    expect(out).toContain('[^1]: the why')
    // and the blank separator before the next heading survives
    expect(out).toContain('- 2026-07-10 — NEW ENTRY.\n\n## Notes and lessons learned')
  })

  it('appendApprovalLog handles a header with no entries yet, followed by another section', () => {
    const content = 'body\n\n## Approval log\n\n## Notes and lessons learned\n\nnote\n'
    const out = appendApprovalLog(content, '- first')
    expect(out).toContain('## Approval log\n- first')
    expect(out.indexOf('- first')).toBeLessThan(out.indexOf('## Notes and lessons learned'))
    expect(out).toContain('note')
  })
})

/**
 * appendTrddSection (#167) — the CLI `append` verb's backing function. `appendApprovalLog`
 * above (a plain `appendToSection` caller) is untouched: it still creates implicitly,
 * because it never passes `opts.create`. These tests are for the verb-specific opt-in and
 * the terminal-column exemption, which have no other coverage — the CLI-spawn tests in
 * tests/unit/trddgrep-new-and-move.test.ts pin the same behavior through the binary.
 */
/**
 * The regex directly, no card/CLI machinery — synthetic headings only (never a real card's
 * heading text; this repo is public). Measured 2026-09-24 across design/,
 * .claude/local/design/, and the janitor plugin's design/: every real STATE heading found
 * is one of the first three matching cases below (`## ⏵ STATE — ...`, plain `## STATE`,
 * mixed-case `## State`) — anchored, so `### STATE` (a level-3 heading) must not match either.
 */
describe('STATE_HEADING_SOURCE (#167)', () => {
  const re = () => new RegExp(STATE_HEADING_SOURCE, 'i')
  it.each([
    ['## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-01-01', true],
    ['## STATE', true],
    ['## State', true],
    // En dash (owner-directive fix): the old lookahead required `[ \t]*(?:—|\n|$)`
    // directly after STATE, which a colon or an opening paren already satisfied via
    // `\n`/`$` only when nothing else followed — these three shapes are real,
    // measured spellings in the corpus (2026-09-24 sweep across design/,
    // .claude/local/design/, and the janitor plugin's design/) that the tightened
    // regex must keep matching.
    ['## STATE – x', true],
    ['## STATE: x', true],
    ['## STATE (note)', true],
    ['## STATE\r', true],
    ['## STATE-notes', false],
    ['## Statement of work', false],
    ['### STATE', false],
    ['## ⏵ STATE UPDATE — x', false],
  ])('%s -> %s', (line, expected) => {
    expect(re().test(line)).toBe(expected)
  })

  it('matches a bare `## STATE` as the very last line, with no trailing newline', () => {
    // `findHeadingLine` (the only real caller) tests this regex PER LINE, never
    // against the whole file text — so the fixture here is the last line alone,
    // exactly as `content.split('\n')` would hand it over.
    const lastLine = 'some text\n## STATE'.split('\n').at(-1)!
    expect(re().test(lastLine)).toBe(true)
  })
})

describe('appendTrddSection (#167 — CLI append verb backing function)', () => {
  it('refuses an unmatched heading when create is not requested, leaving the file untouched', async () => {
    const id = 'NOSEC001'
    const file = writeTask(id, 'no-section', 'dev')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await appendTrddSection(designDir, id, '## Nonexistent Heading', '- x', { iso: isoLocal().iso })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.error).toMatch(/no section named "## Nonexistent Heading"/)
      expect(r.error).toMatch(/existing sections:/)
    }
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('creates the section, and reports `created: true`, only when create is requested', async () => {
    const id = 'CREATE01'
    writeTask(id, 'create-me', 'dev')
    const r = await appendTrddSection(designDir, id, '## New Section', '- x', { iso: isoLocal().iso, create: true })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.created).toBe(true)
  })

  it('appending to an EXISTING section reports `created: false`, whether or not create was passed', async () => {
    const id = 'MATCH001'
    writeTask(id, 'match-me', 'dev')
    const r = await appendTrddSection(designDir, id, '## Approval log', '- x', { iso: isoLocal().iso, create: true })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.created).toBe(false)
  })

  it('the STATE alias matches a real STATE heading and does NOT match `## STATE-notes`', async () => {
    // A synthetic heading mirroring the real convention (measured 2026-09-24 across
    // design/, .claude/local/design/ and the janitor plugin's design/) — never a real
    // card's heading text, since this repo is public.
    const id = 'STATE001'
    const file = writeTask(id, 'state-card', 'dev')
    fs.appendFileSync(
      file,
      '\n## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-01-01\n\n- prior\n\n## STATE-notes\n\n- unrelated\n',
    )
    const hit = await appendTrddSection(designDir, id, 'STATE', '- new', { iso: isoLocal().iso })
    expect(hit.ok).toBe(true)
    if (hit.ok) expect(hit.created).toBe(false)
    const text = fs.readFileSync(file, 'utf-8')
    expect(text).toMatch(/- prior\n- new/)
    expect(text).not.toMatch(/## STATE-notes\n\n- unrelated\n- new/)
  })

  // D8 INVERTED this test's fixture (was: an ARCHIVED complete card, where the Approval-log
  // exemption was allowed). The exemption is IND rule 12's carve-out for a finished card NOT
  // yet archived (D5): here a `complete` card with release-via publish, which stays in tasks/.
  it('--create is refused on a finished (not archived) card for any heading except `## Approval log`', async () => {
    const id = 'FROZEN01'
    const file = path.join(designDir, 'tasks', `TRDD-20260709_102705+0200-${id}-frozen.md`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    // Deliberately built WITHOUT `## Approval log` — `writeArchived`/`writeTask` always
    // include it, and the exemption is only observable on a card that lacks the section.
    fs.writeFileSync(
      file,
      `---\ntrdd-id: ${id}\ntitle: frozen title\ncolumn: complete\nrelease-via: publish\ncreated: 2026-07-09T10:27:08+0200\nupdated: 2026-07-09T10:27:08+0200\n---\n\n# ${id} — body\n`,
    )
    const before = fs.readFileSync(file, 'utf-8')
    const refused = await appendTrddSection(designDir, id, '## Some New Heading', '- x', { iso: isoLocal().iso, create: true })
    expect(refused.ok).toBe(false)
    if (!refused.ok) {
      expect(refused.status).toBe(409)
      expect(refused.error).toMatch(/definitive card \(column: complete/)
      expect(refused.error).toMatch(/Approval log/)
    }
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)

    const allowed = await appendTrddSection(designDir, id, 'Approval log', '- entry', { iso: isoLocal().iso, create: true })
    expect(allowed.ok).toBe(true)
    if (allowed.ok) expect(allowed.created).toBe(true)
    expect(fs.readFileSync(file, 'utf-8')).toMatch(/## Approval log\n\n- entry/)
  })

  // D8 INVERTED this test (was: a `cancelled` card in archived/ still took an `## Approval
  // log` append). An archived card takes NO append — not to a new section, not to the
  // Approval log, not to an existing section — and the file stays byte-identical (G2).
  it.each(['cancelled', 'complete', 'failed', 'dev'])('every append is refused on an archived %s card, Approval log included (D8)', async (column) => {
    const id = `ARC${column.slice(0, 5).toUpperCase()}`.padEnd(8, '0').slice(0, 8)
    const file = writeArchived(id, `archived-${column}`, column)
    const before = fs.readFileSync(file, 'utf-8')
    for (const [heading, create] of [['## Some New Heading', true], ['Approval log', true], ['Acceptance', false]] as const) {
      const r = await appendTrddSection(designDir, id, heading, '- x', { iso: isoLocal().iso, create })
      expect(r.ok).toBe(false)
      if (!r.ok) {
        expect(r.status).toBe(409)
        expect(r.error).toMatch(/archived cards are immutable/)
      }
    }
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
    expect(findTrdd(designDir, id)!.zone).toBe('archived')
  })

  // Positive control for the G2 refusal above: the same append on the same column in tasks/
  // succeeds, so the refusal is the zone rule and not an earlier, unrelated failure.
  it('an append to an existing section on a tasks/ card succeeds (positive control for G2)', async () => {
    const id = 'ARCCTRL1'
    writeTask(id, 'append-control', 'dev')
    const r = await appendTrddSection(designDir, id, 'Approval log', '- x', { iso: isoLocal().iso })
    expect(r.ok).toBe(true)
  })

  // Owner ruling (2026-09-24, TRDD-MQE5D28T): "it remains in the proposals and can
  // be edited and improved and proposed again to the manager" — a refused proposal
  // is OPEN, not frozen. It lives in proposals/ (never its own zone), so `--create`
  // must succeed there exactly as on any other open proposal.
  it('--create is allowed on a refused card in proposals/ (open, editable, re-proposable)', async () => {
    const id = 'REFOPEN1'
    const file = path.join(designDir, 'proposals', `TRDD-20260709_102705+0200-${id}-refused-open.md`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(
      file,
      `---\ntrdd-id: ${id}\ntitle: refused open title\ncolumn: refused\ncreated: 2026-07-09T10:27:08+0200\nupdated: 2026-07-09T10:27:08+0200\n---\n\n# ${id} — body\n`,
    )
    const r = await appendTrddSection(designDir, id, '## Some New Heading', '- x', { iso: isoLocal().iso, create: true })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.created).toBe(true)
  })

  // Owner ruling (2026-09-24): "of course they stays open for retry" — a `failed`
  // card in design/tasks/ is OPEN, so `--create` may add any new section there.
  it('--create is allowed on a failed card in tasks/ (open for retry)', async () => {
    const id = 'FAILOPEN'
    const file = path.join(designDir, 'tasks', `TRDD-20260709_102705+0200-${id}-failed-open.md`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(
      file,
      `---\ntrdd-id: ${id}\ntitle: failed open title\ncolumn: failed\ncreated: 2026-07-09T10:27:08+0200\nupdated: 2026-07-09T10:27:08+0200\n---\n\n# ${id} — body\n`,
    )
    const r = await appendTrddSection(designDir, id, '## Some New Heading', '- x', { iso: isoLocal().iso, create: true })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.created).toBe(true)
  })

  // Owner ruling (2026-09-24): "failed in archived -> definitive (wrong road, never
  // try again, lesson learned)" — the same column becomes definitive once archived.
  it('--create is refused on a failed card in archived/ (definitive)', async () => {
    const id = 'FAILDONE'
    const file = path.join(designDir, 'archived', `TRDD-20260709_102705+0200-${id}-failed-done.md`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(
      file,
      `---\ntrdd-id: ${id}\ntitle: failed done title\ncolumn: failed\ncreated: 2026-07-09T10:27:08+0200\nupdated: 2026-07-09T10:27:08+0200\n---\n\n# ${id} — body\n`,
    )
    const r = await appendTrddSection(designDir, id, '## Some New Heading', '- x', { iso: isoLocal().iso, create: true })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      // D8: refused by the archived-zone rule (G2), which runs before the D5 freeze.
      expect(r.error).toMatch(/archived cards are immutable/)
    }
  })
})

describe('checkTrddBox / setTrddField refuse an ARCHIVED card (D8, step 5 G1/G3)', () => {
  it('checkTrddBox is refused on an archived card, file byte-identical', async () => {
    const file = writeArchived('ARCBOX01', 'boxed', 'complete')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await checkTrddBox(designDir, 'ARCBOX01', 1, { iso: isoLocal().iso, check: false })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toMatch(/archived cards are immutable/)
    }
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('setTrddField is refused on an archived card, file byte-identical', async () => {
    const file = writeArchived('ARCSET01', 'set-me', 'complete')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await setTrddField(designDir, 'ARCSET01', 'severity', 'high', { iso: isoLocal().iso })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/archived cards are immutable/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('positive control: the same set lands on a tasks/ card', async () => {
    writeTask('LIVESET1', 'set-me', 'dev')
    const r = await setTrddField(designDir, 'LIVESET1', 'severity', 'high', { iso: isoLocal().iso })
    expect(r.ok).toBe(true)
  })

  it('setTrddField refuses rewriting created-by (write-once, #168), file byte-identical', async () => {
    const file = writeTask('LIVESET2', 'owned', 'dev', designDir, 'created-by: main-agent@fixture\n')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await setTrddField(designDir, 'LIVESET2', 'created-by', 'someone-else', { iso: isoLocal().iso })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/created-by: is write-once/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
  })

  it('setTrddField refuses writing an approval-record field (#168)', async () => {
    writeTask('LIVESET3', 'judged', 'dev')
    const r = await setTrddField(designDir, 'LIVESET3', 'approval-judge', 'manager', { iso: isoLocal().iso })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/approval-judge: is written only/)
  })

  // TRDD-2G1AR7BB: the CLI (`setTrddField`) and the API (`editTrdd`) must agree that `mandated-by`
  // is record-only — same reason text, file untouched — while an ordinary field still writes.
  it.each(['self', 'none', 'manager', 'nonsense-rank'])(
    'setTrddField refuses mandated-by=%s with the record-only reason, file byte-identical',
    async (value) => {
      const file = writeTask('LIVESET5', 'mandated', 'dev')
      const before = fs.readFileSync(file, 'utf-8')
      const r = await setTrddField(designDir, 'LIVESET5', 'mandated-by', value, { iso: isoLocal().iso })
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error).toMatch(/mandated-by: is written only by the create\/approve code paths/)
      expect(fs.readFileSync(file, 'utf-8')).toBe(before)
    },
  )

  it('editTrdd refuses mandated-by with the SAME record-only reason, file byte-identical; severity still writes', async () => {
    const file = writeTask('EDITMB01', 'mandated', 'dev')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await editTrdd(designDir, 'EDITMB01', { 'mandated-by': 'manager' }, ISO)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/mandated-by: is written only by the create\/approve code paths/)
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
    const ok = await editTrdd(designDir, 'EDITMB01', { severity: 'HIGH' }, ISO)
    expect(ok.ok).toBe(true)
  })

  it('setTrddField refuses a status that disagrees with the folder', async () => {
    writeTask('LIVESET4', 'staged', 'dev')
    const r = await setTrddField(designDir, 'LIVESET4', 'status', 'proposed', { iso: isoLocal().iso })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/belongs in design\/proposals\//)
  })
})

describe('trdd-store lifecycle transitions', () => {
  it('editTrdd edits a field in place and bumps updated (no folder move)', async () => {
    const id = 'EDIT0001'
    writeTask(id, 'edit-me', 'dev')
    const r = await editTrdd(designDir, id, { severity: 'HIGH' }, ISO)
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('tasks') // unmoved
    expect(t.frontmatter.severity).toBe('HIGH')
    // gray-matter re-parses the ISO `updated:` value into a Date, so verify the
    // writer emitted the exact line rather than comparing the parsed Date to a string.
    expect(fs.readFileSync(t.filePath, 'utf-8')).toContain(`updated: ${ISO}`)
    expect(new Date(t.frontmatter.updated as Date).toISOString()).toBe(ISO)
  })

  it('promote moves a proposal → tasks/, sets column=planned, logs APPROVED', async () => {
    const id = 'PROM0001'
    writeProposal(id, 'promote-me')
    const r = await promoteTrdd(designDir, id, { approver: 'manager', rationale: 'looks good', iso: ISO })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.from).toBe('proposals')
      expect(r.to).toBe('tasks')
    }
    // old location empty, new location holds it with column=planned + log line
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('tasks')
    expect(t.column).toBe('planned')
    const raw = fs.readFileSync(t.filePath, 'utf-8')
    // The fixture carries legacy `approval-tier: 2`, which the write side decodes to
    // the TITLE vocabulary (ai-maestro#66 Q9) — never the retired `(tier 2)`.
    expect(raw).toContain('APPROVED by manager (min-approval-requirement: manager)')
    expect(fs.existsSync(path.join(designDir, 'proposals', path.basename(t.filePath)))).toBe(false)
  })

  it('promote refuses a non-proposal (409)', async () => {
    const id = 'PROM0002'
    writeTask(id, 'already-open', 'dev')
    const r = await promoteTrdd(designDir, id, { approver: 'm', iso: ISO })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.status).toBe(409)
  })

  it('refuse sets column=refused and stays in proposals/ — NO folder move (owner ruling 2026-09-24)', async () => {
    const id = 'REFU0001'
    const originalPath = writeProposal(id, 'refuse-me')
    const r = await refuseTrdd(designDir, id, { approver: 'manager', reason: 'out of scope', iso: ISO })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.from).toBe('proposals')
      expect(r.to).toBe('proposals')
      expect(r.filePath).toBe(originalPath)
    }
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('proposals')
    expect(t.column).toBe('refused')
    expect(t.filePath).toBe(originalPath)
    expect(fs.readFileSync(t.filePath, 'utf-8')).toContain('REFUSED by manager')
  })

  it('a refused card can be re-proposed via advanceColumn (in-zone, no folder move)', async () => {
    const id = 'REFU0002'
    const originalPath = writeProposal(id, 're-propose-me')
    const refused = await refuseTrdd(designDir, id, { approver: 'manager', reason: 'needs rework', iso: ISO })
    expect(refused.ok).toBe(true)
    const r = await advanceColumn(designDir, id, 'proposal', { iso: ISO, approver: 'author', note: 'reworked' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('proposals')
    expect(t.column).toBe('proposal')
    expect(t.filePath).toBe(originalPath)
  })

  it('advanceColumn advances an open task in place (no move)', async () => {
    const id = 'ADVN0001'
    writeTask(id, 'advance-me', 'dev')
    const r = await advanceColumn(designDir, id, 'testing', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('tasks')
    expect(t.column).toBe('testing')
  })

  // Review finding on TRDD-MQE5D28T: generalizing advanceColumn to work FROM
  // proposals/ must not become "any column, from proposals/" — a column whose
  // `expectedZone` is null (e.g. `complete` with `release-via: publish`, which
  // intentionally has no zone constraint) would otherwise slip past the
  // `wantZone` check and land `column: complete` on a card still physically in
  // `proposals/`, reachable for real via POST /api/trdd/[id]/promote (which calls
  // this function with a caller-supplied column and no zone check of its own).
  it('advanceColumn refuses any proposals/ column except the re-propose target', async () => {
    const id = 'PRP00001'
    writeProposal(id, 'no-shortcuts', 'proposal', 'release-via: publish\n')
    const r = await advanceColumn(designDir, id, 'complete', { iso: ISO, approver: 'x' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/only.*tasks.*re-proposed to column 'proposal'/i)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('proposals')
    expect(t.column).toBe('proposal')
  })

  // TRDD-ISGUYYLN: leaving `blocked` used to leave `blocked-by:` populated, breaking the
  // board invariant (`blocked-by` non-empty <=> `column: blocked`).
  it('advanceColumn out of blocked clears blocked-by + pre-block-column when every blocker is terminal', async () => {
    writeTask('DONE0001', 'the-blocker', 'complete')
    writeTask(
      'BLKD0001',
      'leaving-blocked',
      'blocked',
      designDir,
      'blocked-by: [TRDD-DONE0001]\npre-block-column: dev\n',
    )
    const r = await advanceColumn(designDir, 'BLKD0001', 'planned', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'BLKD0001')!
    expect(t.column).toBe('planned')
    expect(t.frontmatter['blocked-by']).toEqual([])
    expect(t.frontmatter['pre-block-column']).toBeFalsy()
  })

  it('advanceColumn out of blocked REFUSES (409) while a blocker is still open, and writes nothing', async () => {
    writeTask('OPEN0001', 'still-open', 'dev')
    writeTask('BLKD0002', 'leaving-blocked-early', 'blocked', designDir, 'blocked-by: [TRDD-OPEN0001]\n')
    const before = fs.readFileSync(findTrdd(designDir, 'BLKD0002')!.filePath, 'utf-8')
    const r = await advanceColumn(designDir, 'BLKD0002', 'planned', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toContain('OPEN0001')
    }
    const t = findTrdd(designDir, 'BLKD0002')!
    expect(t.column).toBe('blocked')
    expect(fs.readFileSync(t.filePath, 'utf-8')).toBe(before)
  })

  it('advanceColumn --clear-blocker (clearBlocker: true) overrides a still-open blocker', async () => {
    writeTask('OPEN0002', 'still-open-2', 'dev')
    writeTask('BLKD0003', 'leaving-blocked-forced', 'blocked', designDir, 'blocked-by: [TRDD-OPEN0002]\n')
    const r = await advanceColumn(designDir, 'BLKD0003', 'planned', { iso: ISO, approver: 'orch', clearBlocker: true })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'BLKD0003')!
    expect(t.column).toBe('planned')
    expect(t.frontmatter['blocked-by']).toEqual([])
  })

  it('advanceColumn out of blocked REFUSES (409) when a blocked-by ref does not resolve at all', async () => {
    writeTask('BLKD0004', 'leaving-blocked-dangling', 'blocked', designDir, 'blocked-by: [TRDD-GHOST999]\n')
    const r = await advanceColumn(designDir, 'BLKD0004', 'planned', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toContain('GHOST999')
    }
  })

  it('advanceColumn on a card NOT in blocked leaves an existing blocked-by untouched', async () => {
    writeTask('NORM0001', 'not-blocked', 'dev', designDir, 'blocked-by: [TRDD-OPEN0001]\n')
    const r = await advanceColumn(designDir, 'NORM0001', 'testing', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'NORM0001')!
    expect(t.column).toBe('testing')
    expect(t.frontmatter['blocked-by']).toEqual(['TRDD-OPEN0001'])
  })

  // TRDD-1G8FBSKZ: moving INTO `blocked` used to enforce nothing — a card could park
  // with `blocked-by: []` and no `pre-block-column`, violating 3P-KAN-06 and leaving
  // the doctor's BLOCKED-NO-RESTORE-POINT with no restore point to point at. Sibling
  // of the ISGUYYLN block above, which owns the EXIT side of the same invariant.
  it('advanceColumn into blocked REFUSES (409) with empty blocked-by and no other park form, and writes nothing', async () => {
    const f = writeTask('ENTR0001', 'entering-blocked-unjustified', 'dev', designDir)
    const before = fs.readFileSync(f, 'utf-8')
    const r = await advanceColumn(designDir, 'ENTR0001', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toContain('3P-KAN-06')
    }
    expect(fs.readFileSync(f, 'utf-8')).toBe(before)
    const t = findTrdd(designDir, 'ENTR0001')!
    expect(t.column).toBe('dev')
  })

  it('advanceColumn into blocked with a non-empty blocked-by succeeds and writes pre-block-column = the column left', async () => {
    writeTask('ENTR0002', 'entering-blocked-justified', 'dev', designDir, 'blocked-by: [TRDD-OPEN0005]\n')
    const r = await advanceColumn(designDir, 'ENTR0002', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ENTR0002')!
    expect(t.column).toBe('blocked')
    expect(t.frontmatter['pre-block-column']).toBe('dev')
  })

  it('advanceColumn into blocked with a future review-after (no blocked-by) is accepted as a valid park form', async () => {
    writeTask('ENTR0003', 'entering-blocked-review-after', 'testing', designDir, 'review-after: 2099-01-01\n')
    const r = await advanceColumn(designDir, 'ENTR0003', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ENTR0003')!
    expect(t.column).toBe('blocked')
    expect(t.frontmatter['pre-block-column']).toBe('testing')
  })

  // TRDD-4P798U6P: one fixture per "other" park form in THIS suite too, so a per-form
  // neuter of the shared `parkReason` (lib/trdd-vocabulary.ts) reds that form's case in
  // the store as well as in the doctor — the proof that the gate routes through the shared
  // predicate for every form, not only for review-after.
  it('advanceColumn into blocked with a hub-blocked label (no blocked-by) is accepted as a valid park form', async () => {
    writeTask('ENTR0005', 'entering-blocked-hub-label', 'dev', designDir, 'labels: [governance, hub-blocked]\n')
    const r = await advanceColumn(designDir, 'ENTR0005', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    expect(findTrdd(designDir, 'ENTR0005')!.column).toBe('blocked')
  })

  it('advanceColumn into blocked with a fleet-ask label (no blocked-by) is accepted as a valid park form', async () => {
    writeTask('ENTR0006', 'entering-blocked-fleet-label', 'dev', designDir, 'labels: [fleet-ask]\n')
    const r = await advanceColumn(designDir, 'ENTR0006', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    expect(findTrdd(designDir, 'ENTR0006')!.column).toBe('blocked')
  })

  it('advanceColumn into blocked keeps an existing non-empty pre-block-column (re-park never overwrites the real restore point)', async () => {
    writeTask(
      'ENTR0004',
      're-entering-blocked',
      'dev',
      designDir,
      'blocked-by: [TRDD-OPEN0006]\npre-block-column: testing\n',
    )
    const r = await advanceColumn(designDir, 'ENTR0004', 'blocked', { iso: ISO, approver: 'orch' })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ENTR0004')!
    expect(t.frontmatter['pre-block-column']).toBe('testing')
  })

  // TRDD-XCQ9TDSK: `archiveTrdd` used to skip the leaving-`blocked` invariant that
  // TRDD-ISGUYYLN put into `advanceColumn` — a blocked card archiving straight to a
  // terminal (archived/) column left `blocked-by:` populated on a now-frozen card,
  // which `trddgrep validate` then reports as GRAPH-DANGLING-BLOCKER forever (a
  // terminal card's body is frozen, so nothing can repair it afterwards).
  function withChecklist(file: string): string {
    const content = fs.readFileSync(file, 'utf-8')
    fs.writeFileSync(file, content.replace('## Approval log', '## Acceptance\n\n- [x] done\n\n## Approval log'))
    return file
  }

  it('archiveTrdd out of blocked (blocked -> complete) clears blocked-by when every blocker is terminal', async () => {
    writeTask('DONE0002', 'the-blocker-2', 'complete')
    const f = writeTask(
      'BLKD0005',
      'archiving-blocked',
      'blocked',
      designDir,
      'blocked-by: [TRDD-DONE0002]\npre-block-column: dev\n',
    )
    withChecklist(f)
    const r = await archiveTrdd(designDir, 'BLKD0005', { approver: 'manager', state: 'complete', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'BLKD0005')!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('complete')
    expect(t.frontmatter['blocked-by']).toEqual([])
    expect(t.frontmatter['pre-block-column']).toBeFalsy()
    expect(fs.readFileSync(t.filePath, 'utf-8')).toContain('Cleared blocked-by (all blockers terminal)')
  })

  it('archiveTrdd out of blocked REFUSES (409) while a named blocker is still open, and writes nothing', async () => {
    writeTask('OPEN0003', 'still-open-3', 'dev')
    const f = writeTask('BLKD0006', 'archiving-blocked-early', 'blocked', designDir, 'blocked-by: [TRDD-OPEN0003]\n')
    withChecklist(f)
    const before = fs.readFileSync(f, 'utf-8')
    const r = await archiveTrdd(designDir, 'BLKD0006', { approver: 'manager', state: 'complete', iso: ISO })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toContain('OPEN0003')
    }
    const t = findTrdd(designDir, 'BLKD0006')!
    expect(t.zone).toBe('tasks')
    expect(t.column).toBe('blocked')
    expect(fs.readFileSync(t.filePath, 'utf-8')).toBe(before)
  })

  it('archiveTrdd --clear-blocker (clearBlocker: true) overrides a still-open blocker on blocked -> archived', async () => {
    writeTask('OPEN0004', 'still-open-4', 'dev')
    const f = writeTask('BLKD0007', 'archiving-blocked-forced', 'blocked', designDir, 'blocked-by: [TRDD-OPEN0004]\n')
    withChecklist(f)
    const r = await archiveTrdd(designDir, 'BLKD0007', {
      approver: 'manager',
      state: 'complete',
      iso: ISO,
      clearBlocker: true,
    })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'BLKD0007')!
    expect(t.zone).toBe('archived')
    expect(t.frontmatter['blocked-by']).toEqual([])
    expect(fs.readFileSync(t.filePath, 'utf-8')).toContain('Cleared blocked-by (--clear-blocker override)')
  })

  it('archive moves a task → archived/ with the terminal state + superseded-by', async () => {
    const id = 'ARCH0001'
    writeTask(id, 'archive-me', 'complete')
    const r = await archiveTrdd(designDir, id, {
      approver: 'manager',
      state: 'superseded',
      supersededBy: 'TRDD-NEWONE01',
      iso: ISO,
    })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('superseded')
    expect(t.frontmatter['superseded-by']).toEqual(['TRDD-NEWONE01'])
    expect(fs.readFileSync(t.filePath, 'utf-8')).toContain('SUPERSEDED by manager')
  })

  // TRDD-CFNN5M55: the default Approval-log reason must name the card's PREVIOUS column,
  // not read as a transition from 'archived'.
  it('archive default reason names the previous column (todo → complete)', async () => {
    // The checklist gate needs a ticked box before a card may be archived as complete.
    const file = writeTask('REAS0001', 'reason-default', 'todo', designDir, '')
    fs.writeFileSync(file, fs.readFileSync(file, 'utf-8').replace('## Approval log', '## Acceptance\n\n- [x] done\n\n## Approval log'))
    const r = await archiveTrdd(designDir, 'REAS0001', { approver: 'manager', state: 'complete', iso: ISO })
    expect(r.ok).toBe(true)
    const body = fs.readFileSync(findTrdd(designDir, 'REAS0001')!.filePath, 'utf-8')
    const line = body.split('\n').find((l) => l.includes('COMPLETE by manager'))
    expect(line).toBeDefined()
    expect(line?.startsWith(`- ${ISO} — COMPLETE by manager. `)).toBe(true)
    expect(line).toContain('archived as complete (from column todo)')
  })

  it('archive of a card with no column: line names the previous column as none', async () => {
    const file = writeTask('REAS0002', 'reason-no-column', 'todo', designDir, '')
    fs.writeFileSync(
      file,
      fs.readFileSync(file, 'utf-8').replace('column: todo\n', '').replace('## Approval log', '## Acceptance\n\n- [x] done\n\n## Approval log'),
    )
    const r = await archiveTrdd(designDir, 'REAS0002', { approver: 'manager', state: 'complete', iso: ISO })
    expect(r.ok).toBe(true)
    const body = fs.readFileSync(findTrdd(designDir, 'REAS0002')!.filePath, 'utf-8')
    const line = body.split('\n').find((l) => l.includes('COMPLETE by manager'))
    expect(line).toBeDefined()
    expect(line).toContain('archived as complete (from column none)')
  })
  // ARCHIVE AS-IS (TRDD-MQE5D28T D2): no `state` → the card keeps the column it had,
  // "photographed forever in the state it was when it was archived".
  it('archive as-is keeps column: dev, writes status: archived + updated, moves to archived/', async () => {
    writeTask('ASIS0001', 'as-is-dev', 'dev')
    const r = await archiveTrdd(designDir, 'ASIS0001', { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ASIS0001')!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('dev')
    expect(t.frontmatter['status']).toBe('archived')
    const text = fs.readFileSync(t.filePath, 'utf-8')
    expect(text).toContain(`updated: ${ISO}`)
    expect(text).toContain('ARCHIVED (column kept: dev) by manager')
  })

  it('a failed card archives as-is and stays column: failed (definitive)', async () => {
    writeTask('ASIS0002', 'as-is-failed', 'failed')
    const r = await archiveTrdd(designDir, 'ASIS0002', { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ASIS0002')!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('failed')
  })

  it('a blocked card archives as-is: blocked-by and pre-block-column kept, open blockers do not refuse', async () => {
    writeTask('OPEN0009', 'still-open-9', 'dev')
    writeTask('ASIS0003', 'as-is-blocked', 'blocked', designDir, 'blocked-by: [TRDD-OPEN0009]\npre-block-column: dev\n')
    const r = await archiveTrdd(designDir, 'ASIS0003', { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, 'ASIS0003')!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('blocked')
    expect(t.frontmatter['blocked-by']).toEqual(['TRDD-OPEN0009'])
    expect(t.frontmatter['pre-block-column']).toBe('dev')
  })

  it('archive as-is of a complete (release-via publish) card with an open box is refused, file untouched', async () => {
    const f = writeTask('ASIS0004', 'as-is-complete', 'complete', designDir, 'release-via: publish\n')
    fs.writeFileSync(f, fs.readFileSync(f, 'utf-8').replace('## Approval log', '## Acceptance\n\n- [ ] not done\n\n## Approval log'))
    const before = fs.readFileSync(f, 'utf-8')
    const r = await archiveTrdd(designDir, 'ASIS0004', { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.status).toBe(409)
    expect(fs.readFileSync(f, 'utf-8')).toBe(before)
  })

  it('archive WITH state: completed still rewrites the column (the D7 path — positive control)', async () => {
    withChecklist(writeTask('ASIS0005', 'with-state', 'dev'))
    const r = await archiveTrdd(designDir, 'ASIS0005', { approver: 'manager', state: 'completed', iso: ISO })
    expect(r.ok).toBe(true)
    expect(findTrdd(designDir, 'ASIS0005')!.column).toBe('completed')
  })

  // Owner ruling (2026-09-24, TRDD-MQE5D28T): "if the author decides to archive it,
  // it can be archived" — a refused proposal is OPEN (not terminal), so `archiveTrdd`
  // succeeds on it exactly like any other proposals/ card. `cancelled` needs no
  // acceptance checklist (CHECKLIST_GATED_STATES excludes it), so this stays a
  // one-field write.
  it('archive succeeds on a refused (open, not terminal) proposal', async () => {
    const id = 'ARCH0002'
    writeProposal(id, 'refused-already', 'refused')
    const r = await archiveTrdd(designDir, id, { approver: 'author', state: 'cancelled', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('archived')
    expect(t.column).toBe('cancelled')
  })

  // G9 (D8) — TRDD-MUB7NTRF's in-place archived → superseded rewrite is WITHDRAWN: it
  // overwrote the column an archived card was "photographed" in. The replacement records the
  // relation instead (`supersedes:` on the live card). These tests replace MUB7NTRF's seven,
  // which pinned the rewrite; every archive call on an archived card is now a 409, whatever
  // the state and whatever the column, and the file stays byte-identical.
  it.each([
    ['complete', 'superseded', 'OLDD0001'],
    ['completed', 'superseded', 'OLDD0002'],
    ['failed', 'superseded', 'OLDD0003'],
    ['complete', 'cancelled', 'OLDD0004'],
    ['dev', undefined, 'OLDD0005'],
  ] as const)('archive of an ARCHIVED %s card (state %s) is refused, file byte-identical (G9, D8)', async (column, state, id) => {
    const file = writeArchived(id, `old-${column}`, column)
    writeTask('NEWX0001', 'the-replacement', 'dev')
    const before = fs.readFileSync(file, 'utf-8')
    const r = await archiveTrdd(designDir, id, {
      approver: 'manager',
      ...(state ? { state } : {}),
      supersededBy: 'TRDD-NEWX0001',
      reason: 'a newer card replaces it',
      iso: ISO,
    })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.status).toBe(409)
      expect(r.error).toMatch(/already archived/)
      expect(r.error).toMatch(new RegExp(`supersedes: \\[${id}\\]`)) // points at the sanctioned route
    }
    expect(fs.readFileSync(file, 'utf-8')).toBe(before)
    expect(findTrdd(designDir, id)!.zone).toBe('archived')
  })
})

/**
 * The 3-stage `status:` life-stage field (owner ruling 2026-09-24, TRDD-MQE5D28T):
 * proposed | tasked | archived, one per zone. Every stage-change writer either sets it
 * unconditionally (promote, archive — the zone genuinely changes) or only when absent
 * (refuse, advanceColumn — the zone does not change, so an existing value is left alone).
 */
describe('trdd-store writers set `status:` on every stage change (TRDD-MQE5D28T)', () => {
  it('promote always overwrites status to tasked, even over a wrong existing value', async () => {
    const id = 'STAT0001'
    writeProposal(id, 'promote-status', 'proposal', 'status: archived\n')
    const r = await promoteTrdd(designDir, id, { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.frontmatter.status).toBe('tasked')
  })

  it('refuse sets status: proposed when absent', async () => {
    const id = 'STAT0002'
    writeProposal(id, 'refuse-status-missing')
    const r = await refuseTrdd(designDir, id, { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.frontmatter.status).toBe('proposed')
  })

  it('refuse leaves an existing status untouched', async () => {
    const id = 'STAT0003'
    writeProposal(id, 'refuse-status-present', 'proposal', 'status: proposed\n')
    const r = await refuseTrdd(designDir, id, { approver: 'manager', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.frontmatter.status).toBe('proposed')
    // the writer must not have rewritten the line (no spurious diff)
    expect((fs.readFileSync(t.filePath, 'utf-8').match(/^status:/gm) ?? []).length).toBe(1)
  })

  it('advanceColumn on a tasks/ card sets status: tasked when absent', async () => {
    const id = 'STAT0004'
    writeTask(id, 'advance-status-missing', 'dev')
    const r = await advanceColumn(designDir, id, 'testing', { iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.frontmatter.status).toBe('tasked')
  })

  it('advanceColumn leaves an existing status untouched', async () => {
    const id = 'STAT0005'
    writeTask(id, 'advance-status-present', 'dev', designDir, 'status: tasked\n')
    const r = await advanceColumn(designDir, id, 'testing', { iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.frontmatter.status).toBe('tasked')
    // matches the rigor of the sibling refuse test: a regression that always overwrote
    // (rather than skipping when present) could still leave the RIGHT value here by
    // coincidence (tasked -> tasked), so also rule out a duplicated `status:` line.
    expect((fs.readFileSync(t.filePath, 'utf-8').match(/^status:/gm) ?? []).length).toBe(1)
  })

  it('advanceColumn re-proposing (proposals/ -> column proposal) sets status: proposed when absent', async () => {
    const id = 'STAT0006'
    writeProposal(id, 're-propose-status', 'refused')
    const r = await advanceColumn(designDir, id, 'proposal', { iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('proposals')
    expect(t.frontmatter.status).toBe('proposed')
  })

  it('archive always sets status: archived on the move (cancelled, checklist-exempt)', async () => {
    const id = 'STAT0007'
    writeTask(id, 'archive-status', 'dev')
    const r = await archiveTrdd(designDir, id, { approver: 'manager', state: 'cancelled', iso: ISO })
    expect(r.ok).toBe(true)
    const t = findTrdd(designDir, id)!
    expect(t.zone).toBe('archived')
    expect(t.frontmatter.status).toBe('archived')
  })
})

/**
 * The suites above run in a plain tmpdir, where `git mv` fails and `moveZone`
 * falls back to `renameSync` — so the mv-then-edit staging bug is UNREACHABLE
 * there and no assertion in them could ever have caught it. It needs a real repo.
 *
 * The bug: `git mv` stages the rename by carrying over the blob already indexed
 * for the old path; `editAt` rewrites the file afterwards, leaving the content
 * change unstaged. A caller committing the index then records `rename (100%)`
 * with none of the edit — which is exactly what happened to the bulk archival
 * sweep (124b4e26, repaired by 4d523f4b).
 */
describe('trdd-store lifecycle transitions stage the file they moved (real git repo)', () => {
  let repoRoot: string
  let repoDesign: string

  // realpath: on macOS os.tmpdir() is a symlink (/var → /private/var) and git
  // rejects a path that resolves outside the repo it was told to work in.
  function git(...args: string[]): string {
    return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf-8', stdio: 'pipe' })
  }

  beforeEach(() => {
    repoRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-git-')))
    repoDesign = path.join(repoRoot, 'design')
    git('init', '-q')
    git('config', 'user.email', 'test@example.invalid')
    git('config', 'user.name', 'trdd-store test')
    git('config', 'commit.gpgsign', 'false')
    // This machine sets a GLOBAL core.hooksPath; a fresh repo inherits it and the
    // fixture's commits would run the user's real hooks. Point it at nothing.
    git('config', 'core.hooksPath', path.join(repoRoot, '.no-such-hooks'))
  })
  afterEach(() => {
    fs.rmSync(repoRoot, { recursive: true, force: true })
  })

  /** Everything the verbs changed is in the index; nothing is left behind. */
  function expectFullyStaged(expectedColumn: string) {
    // The porcelain line for a moved-and-edited file is `RM` — R for the staged
    // rename, M for the unstaged modification. `R ` alone means the edit landed.
    expect(git('status', '--porcelain', '--', 'design')).not.toMatch(/^RM/m)
    expect(git('diff', '--cached', '--', 'design')).toContain(`+column: ${expectedColumn}`)
    expect(git('diff', '--', 'design')).toBe('') // working tree == index
  }

  function seedAndCommit(write: () => void) {
    write()
    git('add', '--', 'design')
    git('commit', '-q', '-m', 'seed')
  }

  it('promoteTrdd stages the column edit, not just the rename', async () => {
    seedAndCommit(() => writeProposal('AAAA1111', 'promote-me', 'proposal', '', repoDesign))
    const r = await promoteTrdd(repoDesign, 'AAAA1111', { approver: 'MANAGER', iso: ISO })
    expect(r.ok).toBe(true)
    expectFullyStaged('planned')
    expect(git('diff', '--cached', '--', 'design')).toContain('APPROVED by MANAGER')
  })

  // `refuseTrdd` no longer `git mv`s (owner ruling 2026-09-24: `refused` is a column,
  // not a zone) — so the staging concern `expectFullyStaged` exists to catch (a `git
  // mv`'s content edit left unstaged behind an already-staged rename) cannot occur
  // here at all. It is a plain in-place edit, same shape as `advanceColumn`: the
  // working tree carries the change, unstaged, for the caller to commit.
  it('refuseTrdd edits the column in place with no git mv (working tree, unstaged)', async () => {
    seedAndCommit(() => writeProposal('BBBB2222', 'refuse-me', 'proposal', '', repoDesign))
    const r = await refuseTrdd(repoDesign, 'BBBB2222', { approver: 'MANAGER', iso: ISO })
    expect(r.ok).toBe(true)
    expect(git('status', '--porcelain', '--', 'design')).toMatch(/^ M/m)
    expect(git('diff', '--', 'design')).toContain('+column: refused')
  })

  it('archiveTrdd stages the column edit, not just the rename', async () => {
    // The ticked box is REQUIRED, not decoration (TRDD-I8UC56GZ): archiveTrdd now runs
    // the terminal checklist gate on the write primitive, so a card with no acceptance
    // checklist cannot reach `completed` at all. This test is about STAGING, so it hands
    // the gate a card that legitimately passes it rather than asserting around it.
    seedAndCommit(() => {
      const f = writeTask('CCCC3333', 'archive-me', 'complete', repoDesign)
      fs.appendFileSync(f, '\n## Acceptance\n\n- [x] done\n')
      return f
    })
    const r = await archiveTrdd(repoDesign, 'CCCC3333', { approver: 'm', state: 'completed', iso: ISO })
    expect(r.ok).toBe(true)
    expectFullyStaged('completed')
  })

  it('does not begin tracking a TRDD that git was not already following', async () => {
    // No `git add` — the file is untracked, so `git mv` fails and moveZone falls
    // back to renameSync. Staging it here would sneak an untracked file into
    // whatever the caller commits next. The move must still succeed.
    writeProposal('DDDD4444', 'untracked', 'proposal', '', repoDesign)
    const r = await promoteTrdd(repoDesign, 'DDDD4444', { approver: 'MANAGER', iso: ISO })
    expect(r.ok).toBe(true)
    expect(git('ls-files', '--', 'design')).toBe('')
    expect(git('diff', '--cached', '--', 'design')).toBe('')
    expect(fs.existsSync(path.join(repoDesign, 'tasks', 'TRDD-20260709_102705+0200-DDDD4444-untracked.md'))).toBe(true)
  })
})

/**
 * TRDD-7JK3NCV4 — an empty result must be PROVABLY empty, never merely unread.
 *
 * `listTrddFiles` used to be `catch { return [] }`, which made an unreadable zone
 * and an empty one the same answer — so a permissions fault, a broken mount, or
 * simply the wrong working directory all read as "there is nothing here", and the
 * write gate built on top exited 0 having scanned nothing.
 *
 * The unreadable cases below are provoked with ENOTDIR / EISDIR rather than
 * chmod, deliberately: those reproduce identically for every user INCLUDING root,
 * whereas a permissions fixture passes vacuously when the suite runs as root.
 */
describe('trdd-store fails loud instead of reporting an empty corpus', () => {
  it('assertDesignDir throws when the corpus root does not exist, and says what to do', () => {
    const missing = path.join(designDir, 'no-such-corpus')
    expect(() => assertDesignDir(missing)).toThrow(/no TRDD corpus at .*no-such-corpus/)
    expect(() => assertDesignDir(missing)).toThrow(/--design-dir/)
  })

  it('assertDesignDir throws when the corpus path is a file rather than a directory', () => {
    const notADir = path.join(designDir, 'design-is-a-file')
    fs.writeFileSync(notADir, 'not a directory')
    expect(() => assertDesignDir(notADir)).toThrow(/not a directory/)
  })

  it('assertDesignDir accepts a real directory (positive control — the guard is not always-throw)', () => {
    expect(() => assertDesignDir(designDir)).not.toThrow()
  })

  it('listTrddFiles returns [] for a MISSING zone — a fresh project has no archived/', () => {
    expect(listTrddFiles(designDir, 'archived')).toEqual([])
  })

  it('listTrddFiles THROWS when the zone cannot be read, naming the zone and the errno', () => {
    // A file where the zone directory belongs → ENOTDIR, not ENOENT.
    fs.writeFileSync(path.join(designDir, 'tasks'), 'this is not a directory')
    expect(() => listTrddFiles(designDir, 'tasks')).toThrow(/cannot read TRDD zone/)
    expect(() => listTrddFiles(designDir, 'tasks')).toThrow(/ENOTDIR/)
  })

  it('listTrddFiles still lists a readable zone (positive control)', () => {
    const file = writeProposal('EEEE5555', 'readable')
    expect(listTrddFiles(designDir, 'proposals')).toEqual([file])
  })

  it('parseTrddFile returns null when the file vanished mid-scan — a git mv race is benign', () => {
    const gone = path.join(designDir, 'tasks', 'TRDD-20260709_102705+0200-FFFF6666-gone.md')
    expect(parseTrddFile(gone, 'tasks')).toBeNull()
  })

  it('parseTrddFile THROWS on a read fault that is not ENOENT', () => {
    // The name passes idFromFilename, so this IS a TRDD by every check the store
    // makes — dropping it silently would delete a real card from every count.
    const dir = path.join(designDir, 'tasks', 'TRDD-20260709_102705+0200-AAAA7777-isdir.md')
    fs.mkdirSync(dir, { recursive: true })
    expect(() => parseTrddFile(dir, 'tasks')).toThrow(/cannot read TRDD/)
    expect(() => parseTrddFile(dir, 'tasks')).toThrow(/EISDIR/)
  })
})

/**
 * TRDD-D7KVF4HQ — the verb lock.
 *
 * Written because the NEUTER found nothing: replacing `withTrddLock`'s body with a
 * direct call left all 54 existing tests green, i.e. the lock was shipped UNPINNED.
 * Every existing test drives a single writer, and a single writer never contends.
 *
 * Not written as a race. Firing two verbs concurrently and asserting both survive
 * passes with the lock deleted, because whether the losing interleaving occurs is
 * the scheduler's choice.
 */
describe('the write verbs hold the document identity lock', () => {
  it('a verb cannot proceed while the document lock is held, and completes once released', async () => {
    const id = 'LOCK0001'
    writeProposal(id, 'lock-test')

    let done = false
    let release!: () => void
    const held = new Promise<void>((r) => { release = r })

    // Hold the identity key from a SIBLING async context — withJsonLock is
    // re-entrant via AsyncLocalStorage, so a contender started inside the holder
    // would inherit the held set, skip the lock, and pass whatever the code does.
    const holder = withJsonLock(documentLockKey(designDir, 'trdd', id), async () => { await held })

    const contender = promoteTrdd(designDir, id, { approver: 'manager', iso: ISO })
      .then(() => { done = true })

    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5))

    // The card must still be in proposals/: the lock wraps find -> git mv -> edit,
    // so a blocked verb has performed NO part of the transition. Asserting only
    // `done === false` would not distinguish "blocked before the move" from
    // "moved, then blocked before the edit" — which is the half-applied state the
    // atomicity clause exists to forbid.
    expect(done).toBe(false)
    expect(findTrdd(designDir, id)?.zone).toBe('proposals')

    release()
    await holder
    await contender

    // POSITIVE CONTROL: `false` above is equally satisfied by a contender that threw
    // or was never called. This is what proves it was merely WAITING.
    expect(done).toBe(true)
    expect(findTrdd(designDir, id)?.zone).toBe('tasks')
  })
})

describe('the verb lock and `trddgrep edit` key the SAME document identically (TRDD-D7KVF4HQ)', () => {
  /**
   * The two write paths to one TRDD are `lib/trdd-store.ts`'s verbs (what the API routes
   * call) and `trddgrep edit` (what a human or an agent calls). They must compute the
   * same lock directory or they exclude each other NOWHERE while both looking locked.
   *
   * They reach it by different routes — the verbs build the key from a raw caller id,
   * the CLI from a resolved record through `documentLockKeyFor` — so agreement is a
   * property to PIN, not one to assume. It did not hold when this was written: the verbs
   * keyed on the caller's spelling, so a lowercase legacy id (76% of one live board, and
   * permanently valid because it is cited in immutable commit subjects) took a different
   * lock from the same card's uppercase form.
   */
  it('the store key equals the CLI key for every spelling, via BOTH real code paths', async () => {
    // Both sides call the SHIPPED function — `trddLockKey` (what every write verb uses)
    // and `documentLockKeyFor` (what `trddgrep edit` uses). Neither is re-implemented
    // here, which is the whole point: the first version of this test computed the
    // expectation the same way the fix does and passed with the fix fully reverted.
    const { trddLockKey } = await import('@/lib/trdd-store')
    const { documentLockKeyFor } = await import('@/lib/pillar/edit')
    const { TRDD_KIND } = await import('@/lib/pillar/kinds')

    const id = 'LOCK0003'
    writeProposal(id, 'key-agreement')
    const found = findTrdd(designDir, id)!
    const cliKey = documentLockKeyFor(designDir, TRDD_KIND, { id: found.id, filePath: found.filePath })

    for (const spelling of [id, id.toLowerCase(), `TRDD-${id}`, `trdd-${id.toLowerCase()}`]) {
      expect(trddLockKey(designDir, spelling)).toBe(cliKey)
    }
  })

  it('a verb called with a PREFIXED id blocks on the lock the CLI would take', async () => {
    // BEHAVIOURAL, and it has to be. The first version asserted
    //   documentLockKey(dir, 'trdd', TRDD_KIND.normalizeId(spelling)) === cliKey
    // which RE-IMPLEMENTS the fix in the test instead of calling the code — it never
    // touched `withTrddLock` at all, so it passed with the fix fully reverted. The
    // neuter reddening NOTHING is what exposed it: an expectation computed the same way
    // the implementation computes it cannot detect that implementation changing.
    //
    // THE SPELLING IS `TRDD-`-PREFIXED, NOT LOWERCASE, AND THAT CHOICE IS LOAD-BEARING.
    // The behavioural version was written with the lowercase spelling first and STILL
    // passed under the neuter — because macOS APFS is case-INSENSITIVE, so
    // `mkdir .trdd-lock-lock0002` beside an existing `.trdd-lock-LOCK0002` returns
    // EEXIST and the two keys accidentally collide into one working lock. Verified with
    // a bare `mkdir` on this machine. The bug is therefore INVISIBLE on macOS for a
    // case-only difference and REAL on a case-sensitive filesystem (ext4, i.e. CI) —
    // exactly the shape that passes at home and breaks elsewhere. `TRDD-<id>` differs by
    // more than case, so it creates a genuinely separate lockdir on ANY filesystem.
    const { documentLockKeyFor } = await import('@/lib/pillar/edit')
    const { TRDD_KIND } = await import('@/lib/pillar/kinds')

    const id = 'LOCK0002'
    writeProposal(id, 'spelling-test')
    const found = findTrdd(designDir, id)!

    // The CLI's key, from a record it resolved off disk — the canonical spelling.
    const cliKey = documentLockKeyFor(designDir, TRDD_KIND, { id: found.id, filePath: found.filePath })

    let done = false
    let release!: () => void
    const held = new Promise<void>((r) => { release = r })
    const holder = withJsonLock(cliKey, async () => { await held })

    // The verb, called the way a legacy caller legitimately may — the citation form
    // `TRDD-<id8>`, which resolves to the same card and used to produce a second lock.
    const contender = promoteTrdd(designDir, `TRDD-${id}`, { approver: 'manager', iso: ISO })
      .then(() => { done = true })

    for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 5))
    expect(done).toBe(false)
    expect(findTrdd(designDir, id)?.zone).toBe('proposals')  // no half-applied transition

    release()
    await holder
    await contender

    // POSITIVE CONTROL: `false` above is equally satisfied by a contender that threw or
    // was never called. This proves it was merely WAITING on the CLI's key.
    expect(done).toBe(true)
    expect(findTrdd(designDir, id)?.zone).toBe('tasks')
  })
})

/**
 * TRDD-7S27HJCS — the store's writes are ATOMIC, and they preserve the document's mode.
 *
 * The bug. `editTrdd`, `editAt` and `advanceColumn` used a plain `fs.writeFileSync`, which
 * TRUNCATES the target and then writes — so a crash between those two steps leaves a truncated
 * or empty governance card. They ran under a lock imported from `lib/json-io.ts`, whose own
 * documented contract is "ATOMIC (tmp + rename)": the module borrowed the serialisation from an
 * atomic writer and then did not write atomically. A lock answers "can two writers collide";
 * atomicity answers "can ONE writer leave a half-file", and the second is the question a crash
 * asks.
 *
 * What is testable without a crash-injection seam is the half that matters: a write that FAILS
 * must leave the original byte-identical. A read-only DIRECTORY separates the two mechanisms
 * cleanly — POSIX needs write permission on the directory to create the temp entry, while an
 * in-place `writeFileSync` needs it only on the file, so the pre-fix code truncates and succeeds
 * exactly where the atomic version refuses.
 */
describe('the store writes atomically (TRDD-7S27HJCS)', () => {
  let dir: string
  let cardPath: string

  const CARD = [
    '---',
    'trdd-id: A7A7A7A7',
    'title: atomic write fixture',
    'column: dev',
    'created: 2026-01-01T00:00:00+0100',
    'updated: 2026-01-01T00:00:00+0100',
    '---',
    '',
    '# TRDD-A7A7A7A7 — atomic write fixture',
    '',
    'body',
    '',
  ].join('\n')

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trdd-atomic-'))
    for (const z of ['proposals', 'tasks', 'archived']) {
      fs.mkdirSync(path.join(dir, z), { recursive: true })
    }
    cardPath = path.join(dir, 'tasks', 'TRDD-20260101_000000+0100-A7A7A7A7-x.md')
    fs.writeFileSync(cardPath, CARD)
  })
  afterEach(() => {
    try {
      fs.chmodSync(path.join(dir, 'tasks'), 0o755)
    } catch {
      /* already writable */
    }
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('a successful edit lands, and leaves no temp file behind (the positive control)', async () => {
    // Without this, every assertion below is satisfied by a store that writes nothing at all.
    const r = await editTrdd(dir, 'A7A7A7A7', { priority: '1' }, ISO)
    expect(r.ok).toBe(true)
    expect(fs.readFileSync(cardPath, 'utf8')).toMatch(/^priority: 1$/m)
    expect(fs.readdirSync(path.join(dir, 'tasks'))).toEqual([path.basename(cardPath)])
  })

  it('PRESERVES the document mode — a rename carries the TEMP’s mode onto the target', async () => {
    // Measured on the async twin before this was fixed: a 0444 write-protected governance
    // document came back 0644 after one edit, i.e. the tool that edits rule files also quietly
    // unprotected them. 0644 is used rather than 0444 because the store must still be able to
    // write; what is asserted is that the mode is CARRIED, not defaulted.
    fs.chmodSync(cardPath, 0o600)
    await editTrdd(dir, 'A7A7A7A7', { priority: '2' }, ISO)
    expect(fs.statSync(cardPath).mode & 0o777).toBe(0o600)
  })

  it('a FAILED write leaves the original byte-identical', async () => {
    const before = fs.readFileSync(cardPath, 'utf8')
    fs.chmodSync(path.join(dir, 'tasks'), 0o555)

    // Non-vacuity guard that FAILS rather than skips: as root a chmod is advisory, and a
    // permissions fixture that silently did nothing would make the assertion below pass over a
    // write that simply succeeded.
    let fixtureHolds = false
    try {
      fs.writeFileSync(path.join(dir, 'tasks', 'probe'), 'x')
      fs.unlinkSync(path.join(dir, 'tasks', 'probe'))
    } catch {
      fixtureHolds = true
    }
    expect(fixtureHolds, 'the directory is still writable — running as root?').toBe(true)

    await editTrdd(dir, 'A7A7A7A7', { priority: '3' }, ISO).catch(() => undefined)

    // The pre-fix `writeFileSync` needs write permission only on the FILE, so it truncated and
    // succeeded here; the atomic form cannot create its temp entry and refuses instead.
    expect(fs.readFileSync(cardPath, 'utf8')).toBe(before)
  })
})
