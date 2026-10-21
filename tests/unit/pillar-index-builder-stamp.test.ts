import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { createHash } from 'crypto'
import Database from 'better-sqlite3'
import { SCHEMA_DIGEST, SCHEMA_VERSION, openIndex, IndexFaultError } from '../../lib/pillar/index-db'

/**
 * TRDD-7KY62GNB step 2.3 — an index builder stamps its file with SCHEMA_DIGEST in
 * `PRAGMA application_id`, so an index built by a binary with DIFFERENT DDL is refused
 * (answered from the walk) and never deleted and rebuilt.
 *
 * Every fixture lives in a temp dir. The real $HOME and ~/.aimaestro are never touched.
 */

const INDEX_DB_SOURCE = fileURLToPath(new URL('../../lib/pillar/index-db.ts', import.meta.url))
const MARK_OPEN = '// <schema-digest-source>'
const MARK_CLOSE = '// </schema-digest-source>'

/**
 * The digest derivation, the single source of truth for SCHEMA_DIGEST. Takes every line
 * between each marker pair, trims it, collapses internal whitespace runs to one space,
 * drops blank lines and lines starting with `//`, joins the kept lines with '\n' in file
 * order, sha256s the result, and keeps the first 31 bits (first 8 hex digits >>> 1), with 0 mapped to 1.
 */
function deriveSchemaDigest(source: string): { digest: number; blockChars: number[] } {
  const blocks: string[][] = []
  let open: string[] | null = null
  for (const line of source.split('\n')) {
    const t = line.trim()
    if (t === MARK_OPEN) {
      open = []
      blocks.push(open)
      continue
    }
    if (t === MARK_CLOSE) {
      open = null
      continue
    }
    if (open) open.push(line)
  }
  const kept = blocks.map((lines) =>
    lines.map((l) => l.trim().replace(/\s+/g, ' ')).filter((l) => l !== '' && !l.startsWith('//')),
  )
  const hex = createHash('sha256').update(kept.flat().join('\n')).digest('hex')
  const digest = parseInt(hex.slice(0, 8), 16) >>> 1 || 1
  return { digest, blockChars: kept.map((k) => k.join('\n').length) }
}

/** A stamp that a different builder could write: our digest with one bit flipped. */
const FOREIGN = SCHEMA_DIGEST ^ 1

let tmp: string
let db1: string

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pillar-stamp-'))
  db1 = path.join(tmp, 'idx.sqlite')
})
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true })
})

function rawOpen(file: string): Database.Database {
  return new Database(file, { fileMustExist: true })
}

/** Make `db1` a valid index that a different builder stamped, in rollback-journal mode. */
function foreignFixture(userVersion?: number): string {
  openIndex(db1).close()
  const raw = rawOpen(db1)
  raw.pragma('journal_mode = DELETE')
  if (userVersion !== undefined) raw.pragma(`user_version = ${userVersion}`)
  raw.pragma(`application_id = ${FOREIGN}`)
  const journal = raw.pragma('journal_mode', { simple: true }) as string
  raw.close()
  return journal
}

function openError(file: string): unknown {
  try {
    openIndex(file)
  } catch (err) {
    return err
  }
  return undefined
}

describe('schema digest', () => {
  it('SCHEMA_DIGEST equals the digest derived from the schema source between its markers', () => {
    const { digest, blockChars } = deriveSchemaDigest(fs.readFileSync(INDEX_DB_SOURCE, 'utf8'))
    // Positive control: the markers were found, and each block carries real schema text.
    expect(blockChars.length).toBeGreaterThanOrEqual(2)
    expect(Math.min(...blockChars)).toBeGreaterThan(200)
    expect(
      SCHEMA_DIGEST,
      `SCHEMA_DIGEST is ${SCHEMA_DIGEST} but the schema source derives ${digest}: set SCHEMA_DIGEST = ${digest} in lib/pillar/index-db.ts`,
    ).toBe(digest)
  })
})

describe('index builder stamp', () => {
  it('a freshly created index is stamped with SCHEMA_DIGEST', () => {
    const db = openIndex(db1)
    expect(db.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
    db.close()
  })

  it('an unstamped index is adopted and keeps its rows', () => {
    openIndex(db1).close()
    const raw = rawOpen(db1)
    raw.prepare(
      "INSERT INTO files (path, kind, zone, identity, indexed_at) VALUES ('a.md', 'trdd', 'tasks', 'x', 1)",
    ).run()
    raw.pragma('application_id = 0')
    raw.close()

    const db = openIndex(db1)
    expect(db.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
    expect(db.prepare('SELECT COUNT(*) AS n FROM files').get()).toEqual({ n: 1 })
    db.close()
  })

  it('a foreign stamp is refused: the file, its stamp, its journal mode and its heal ledger are untouched', () => {
    const journalBefore = foreignFixture()
    const ledger = `${db1}.heal.json`

    const err = openError(db1)
    expect(err).toBeInstanceOf(IndexFaultError)
    expect((err as IndexFaultError).fault.code).toBe('foreign-builder')

    expect(fs.existsSync(db1)).toBe(true)
    const raw = rawOpen(db1)
    expect(raw.pragma('application_id', { simple: true })).toBe(FOREIGN)
    expect(raw.pragma('journal_mode', { simple: true })).toBe(journalBefore)
    raw.close()
    expect(fs.existsSync(ledger)).toBe(false)
  })

  it('a foreign stamp at an older user_version is migrated into this lineage and re-stamped', () => {
    foreignFixture(3)
    const raw0 = rawOpen(db1)
    raw0.prepare(
      "INSERT INTO files (path, kind, zone, identity, indexed_at) VALUES ('a.md', 'trdd', 'tasks', 'x', 1)",
    ).run()
    raw0.close()

    const db = openIndex(db1)
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    expect(db.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
    // The v4 and v5 ladder steps clear files/records/edges/records_fts for re-derivation, so the
    // inserted row does not survive the migration.
    expect(db.prepare('SELECT COUNT(*) AS n FROM files').get()).toEqual({ n: 0 })
    db.close()
  })

  it('a file stamped SCHEMA_DIGEST at an older user_version is migrated and stays stamped SCHEMA_DIGEST', () => {
    openIndex(db1).close()
    const raw = rawOpen(db1)
    raw.pragma('user_version = 3')
    raw.close()

    const db = openIndex(db1)
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    expect(db.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
    db.close()
  })

  it('g: a foreign stamp on a NEWER schema is a downgrade, not a foreign builder', () => {
    foreignFixture(SCHEMA_VERSION + 1)
    const tablesQuery = "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    const probe = new Database(db1, { readonly: true, fileMustExist: true })
    const tablesBefore = probe.prepare(tablesQuery).all()
    probe.close()

    const err = openError(db1)
    expect(err).toBeInstanceOf(IndexFaultError)
    expect((err as IndexFaultError).fault.code).toBe('downgrade')

    const raw = new Database(db1, { readonly: true, fileMustExist: true })
    expect(raw.pragma('user_version', { simple: true }), 'a newer index keeps its user_version').toBe(SCHEMA_VERSION + 1)
    expect(raw.pragma('application_id', { simple: true }), 'a newer index keeps its foreign stamp').toBe(FOREIGN)
    expect(raw.prepare(tablesQuery).all(), 'a newer index keeps its table list').toEqual(tablesBefore)
    raw.close()
  })
})
