import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { createHash } from 'crypto'
import Database from 'better-sqlite3'
import {
  SCHEMA_DIGEST,
  SCHEMA_VERSION,
  migrate,
  openIndex,
  readHealLedger,
  IndexFaultError,
  type OpenOptions,
} from '../../lib/pillar/index-db'
import { deriveStructuralCanonical, deriveStructuralDigest } from '../../lib/pillar/index-schema-digest'

/**
 * TRDD-7KY62GNB step 2.3 — an index builder stamps its file with SCHEMA_DIGEST in
 * `PRAGMA application_id`, so an index built by a binary with DIFFERENT DDL is refused
 * (answered from the walk) and never deleted and rebuilt.
 *
 * Every fixture lives in a temp dir. The real $HOME and ~/.aimaestro are never touched.
 */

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

function openErrorWith(file: string, opts: OpenOptions): unknown {
  try {
    openIndex(file, opts).close()
  } catch (err) {
    return err
  }
  return undefined
}

describe('schema digest', () => {
  const memDigest = (build: (db: Database.Database) => void): number => {
    const db = new Database(':memory:')
    try {
      build(db)
      return deriveStructuralDigest(db)
    } finally {
      db.close()
    }
  }
  const migrated = (db: Database.Database) => migrate(db)

  it('SCHEMA_DIGEST equals the structural digest of a freshly migrated schema', () => {
    const digest = memDigest(migrated)
    expect(
      SCHEMA_DIGEST,
      `SCHEMA_DIGEST is ${SCHEMA_DIGEST} but the migrated schema derives ${digest}. If you did not change the schema this is derivation/SQLite drift — do NOT just update the literal; bump SCHEMA_VERSION with a (no-op) migration step.`,
    ).toBe(digest)
  })

  it('positive control: the canonical form holds 3 tables, 1 virtual table and 5 user indexes, and no fts5 shadow table', () => {
    const db = new Database(':memory:')
    migrate(db)
    const canonical = deriveStructuralCanonical(db)
    const parsed = JSON.parse(canonical) as {
      tables: Record<string, { virtualSql?: string; indexes: unknown[] }>
    }
    db.close()
    const names = Object.keys(parsed.tables)
    expect(names.sort()).toEqual(['edges', 'files', 'records', 'records_fts'])
    expect(names.filter((n) => parsed.tables[n].virtualSql !== undefined)).toEqual(['records_fts'])
    expect(names.reduce((n, t) => n + parsed.tables[t].indexes.length, 0)).toBe(5)
    for (const shadow of ['config', 'content', 'data', 'docsize', 'idx']) {
      expect(canonical, `shadow table records_fts_${shadow} must be excluded`).not.toContain(`records_fts_${shadow}`)
    }
  })

  it('two independent fresh migrate() runs give an equal digest', () => {
    expect(memDigest(migrated)).toBe(memDigest(migrated))
  })

  // A small fixture schema exercising every collected feature; each mutation overrides ONE part.
  interface Parts {
    parent: string
    table: string
    i1: string
    i2: string
    view: string
    trigger: string
    fts: string
  }
  const BASE: Parts = {
    parent: 'CREATE TABLE p (id INTEGER PRIMARY KEY)',
    table: `CREATE TABLE t (
      id INTEGER NOT NULL,
      x TEXT NOT NULL DEFAULT 'a',
      n INTEGER,
      CHECK (x <> 'a)b'),
      PRIMARY KEY (id),
      FOREIGN KEY (n) REFERENCES p(id)
    )`,
    i1: 'CREATE INDEX i1 ON t(x, n) WHERE n > 1',
    i2: 'CREATE INDEX i2 ON t(n)',
    view: 'CREATE VIEW v AS SELECT id FROM t',
    trigger: 'CREATE TRIGGER tr AFTER INSERT ON t BEGIN UPDATE t SET n = 1 WHERE id = NEW.id; END',
    fts: 'CREATE VIRTUAL TABLE f USING fts5(a, b)',
  }
  const built = (over: Partial<Parts>): number =>
    memDigest((db) => {
      const p = { ...BASE, ...over }
      for (const ddl of [p.parent, p.table, p.i1, p.i2, p.view, p.trigger, p.fts]) db.exec(ddl)
    })
  const baseDigest = built({})

  it('the fixture digest ignores whitespace, comments and redundant parentheses in the DDL', () => {
    const noisy = built({
      parent: 'CREATE   TABLE p (  id INTEGER PRIMARY KEY ) -- trailing comment',
      table: `CREATE TABLE t ( /* c1 */
        id   INTEGER   NOT NULL,
        x    TEXT NOT NULL DEFAULT ('a'),   -- why
        n    INTEGER,
        CHECK   (x   <>   'a)b'),
        PRIMARY KEY(id),
        FOREIGN KEY ( n ) REFERENCES p ( id )
      )`,
      i1: 'CREATE INDEX i1 ON t(x,n)   WHERE   n   >   1 /* partial */',
      trigger: 'CREATE TRIGGER tr AFTER INSERT ON t BEGIN\n  UPDATE t SET n = 1 WHERE id = NEW.id; -- c\nEND',
    })
    expect(noisy).toBe(baseDigest)
  })

  // DERIVATION PINS: dropping any of origin, partial, seqno, cid, name or the `key === 1` filter from
  // the index record changes nothing a SQL mutation can reach, so none of those is covered by a
  // mutation case below. They redden ONLY the equality test against SCHEMA_DIGEST, by design.
  const mutations: Array<[string, Partial<Parts>]> = [
    ['column type', { table: BASE.table.replace('n INTEGER', 'n TEXT') }],
    ['notnull', { table: BASE.table.replace('n INTEGER', 'n INTEGER NOT NULL') }],
    ['default', { table: BASE.table.replace("DEFAULT 'a'", "DEFAULT 'b'") }],
    ['pk', { table: BASE.table.replace('PRIMARY KEY (id),', '') }],
    ['added column', { table: BASE.table.replace('n INTEGER,', 'n INTEGER, extra TEXT,') }],
    ['index uniqueness', { i1: BASE.i1.replace('CREATE INDEX', 'CREATE UNIQUE INDEX') }],
    ['index column order', { i1: BASE.i1.replace('(x, n)', '(n, x)') }],
    ['index DESC', { i1: BASE.i1.replace('(x, n)', '(x DESC, n)') }],
    ['index collation', { i1: BASE.i1.replace('(x, n)', '(x COLLATE NOCASE, n)') }],
    ['partial WHERE', { i1: BASE.i1.replace('n > 1', 'n > 2') }],
    ['CHECK (with a paren inside a string literal)', { table: BASE.table.replace("'a)b'", "'a)c'") }],
    ['foreign key', { table: BASE.table.replace('REFERENCES p(id)', 'REFERENCES p(id) ON DELETE CASCADE') }],
    ['trigger', { trigger: BASE.trigger.replace('n = 1', 'n = 2') }],
    ['view', { view: BASE.view.replace('SELECT id', 'SELECT id, x') }],
    ['FTS tokenizer', { fts: "CREATE VIRTUAL TABLE f USING fts5(a, b, tokenize='porter')" }],
    ['added generated column', { table: BASE.table.replace('n INTEGER,', 'n INTEGER, g INTEGER GENERATED ALWAYS AS (1) VIRTUAL,') }],
    ['table-level UNIQUE constraint', { table: BASE.table.replace('PRIMARY KEY (id),', 'UNIQUE (x, n), PRIMARY KEY (id),') }],
    ['WITHOUT ROWID', { table: `${BASE.table} WITHOUT ROWID` }],
    ['STRICT', { table: `${BASE.table} STRICT` }],
    ['column made generated', { table: BASE.table.replace('n INTEGER,', 'n INTEGER GENERATED ALWAYS AS (1) VIRTUAL,') }],
  ]
  it.each(mutations)('recreating the schema with a different %s changes the digest', (_name, over) => {
    expect(built(over)).not.toBe(baseDigest)
  })

  it('running ANALYZE (which creates sqlite_stat1) does not change the digest', () => {
    const db = new Database(':memory:')
    try {
      migrate(db)
      const before = deriveStructuralDigest(db)
      db.exec('ANALYZE')
      const statTables = db.prepare("SELECT name FROM sqlite_master WHERE name = 'sqlite_stat1'").all()
      expect(statTables, 'positive control: ANALYZE must have created sqlite_stat1').toHaveLength(1)
      expect(deriveStructuralDigest(db)).toBe(before)
    } finally {
      db.close()
    }
  })

  it('the order of two UNIQUE constraints (SQLite-assigned autoindex names) does not change the digest', () => {
    const withUniques = (u: string) =>
      memDigest((db) => db.exec(`CREATE TABLE u (a INTEGER, b INTEGER, c INTEGER, ${u})`))
    expect(withUniques('UNIQUE (a, b), UNIQUE (c)')).toBe(withUniques('UNIQUE (c), UNIQUE (a, b)'))
  })

  it('expression indexes on lower(x) and upper(x) have different digests', () => {
    const exprDigest = (fn: string) => built({ i2: `CREATE INDEX i2 ON t(${fn}(x))` })
    expect(exprDigest('lower')).not.toBe(exprDigest('upper'))
    expect(exprDigest('lower')).toBe(exprDigest('lower'))
  })

  it('a same-named TEMP table (other columns, index, FK, WITHOUT ROWID) does not change the digest of the main table', () => {
    // Shapes differ between main T and temp T on every axis a main.-qualified PRAGMA reads, and the two
    // indexes share the NAME im, so each of table_xinfo, index_list, index_xinfo and foreign_key_list
    // resolves to the temp object when left unqualified, and each qualifier is load-bearing on its own.
    // main.table_list is pinned by the length-1 assertion below.
    const create = 'CREATE TABLE P (id INTEGER PRIMARY KEY); CREATE TABLE T (id INTEGER PRIMARY KEY, x TEXT, y TEXT); CREATE INDEX im ON T(x)'
    const plain = new Database(':memory:')
    const withTemp = new Database(':memory:')
    try {
      plain.exec(create)
      withTemp.exec(create)
      // SQLite does not check an FK parent at CREATE time and no rows are inserted, so this REFERENCES P(id) is never exercised
      // (better-sqlite3 enables foreign_keys by default); it exists only so foreign_key_list differs.
      withTemp.exec(
        'CREATE TEMP TABLE T (id INTEGER PRIMARY KEY, x TEXT, y TEXT, z TEXT, p INTEGER REFERENCES P(id)) WITHOUT ROWID; CREATE UNIQUE INDEX temp.im ON T(y, z)',
      )
      // TEMP triggers are excluded by construction: the digest reads sqlite_master (main's), never sqlite_temp_master.
      withTemp.exec('CREATE TEMP TRIGGER trt AFTER INSERT ON main.T BEGIN SELECT 1; END')
      // Proves the temp T exists, so the fixture is not vacuous.
      expect(withTemp.prepare('PRAGMA table_list("T")').all(), 'positive control: temp T exists beside main T').toHaveLength(2)
      expect(withTemp.prepare("PRAGMA main.table_list('T')").all(), 'main.table_list lists only the main T').toHaveLength(1)
      expect(deriveStructuralDigest(withTemp)).toBe(deriveStructuralDigest(plain))
    } finally {
      plain.close()
      withTemp.close()
    }
  })

  it('a TEMP trigger on a main table, alone, does not change the digest', () => {
    const create = 'CREATE TABLE T (id INTEGER PRIMARY KEY, x TEXT)'
    const plain = new Database(':memory:')
    const withTrigger = new Database(':memory:')
    try {
      plain.exec(create)
      withTrigger.exec(create)
      withTrigger.exec('CREATE TEMP TRIGGER trt AFTER INSERT ON main.T BEGIN SELECT 1; END')
      // Positive control: the temp trigger exists, so the equality below is not vacuous.
      expect(
        withTrigger.prepare("SELECT count(*) AS n FROM temp.sqlite_master WHERE type='trigger'").get(),
        'positive control: temp trigger exists',
      ).toEqual({ n: 1 })
      expect(deriveStructuralDigest(withTrigger)).toBe(deriveStructuralDigest(plain))
    } finally {
      plain.close()
      withTrigger.close()
    }
  })

  it('an expression index hashes its whole key list: plain-column case in (x, lower(y)) counts', () => {
    const exprDigest = (keys: string) =>
      memDigest((db) => db.exec(`CREATE TABLE t (x TEXT, y TEXT); CREATE INDEX ie ON t${keys}`))
    expect(exprDigest('(x, lower(y))')).not.toBe(exprDigest('(X, lower(y))'))
    // Positive control (not redundant): proves exprDigest is deterministic, so the inequality above is caused by the case change, not nondeterminism.
    expect(exprDigest('(x, lower(y))')).toBe(exprDigest('(x, lower(y))'))
  })

  it('a quoted identifier containing "CHECK (" yields no extracted CHECK clause', () => {
    const db = new Database(':memory:')
    try {
      // The unquoted DEFAULT (1) supplies the balanced parens that an unskipped quoted "CHECK (" would wrongly pair with.
      db.exec('CREATE TABLE q ("CHECK (" INTEGER DEFAULT (1))')
      const parsed = JSON.parse(deriveStructuralCanonical(db)) as { tables: { q: { checks: unknown[] } } }
      expect(parsed.tables.q.checks).toEqual([])
    } finally {
      db.close()
    }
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
    expect((err as IndexFaultError).fault.detail).toContain('(destructive: stop any other process using it first)')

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

  it('takeoverForeign rebuilds a foreign-builder index as ours and records a heal naming both stamps', () => {
    foreignFixture()
    const db = openIndex(db1, { takeoverForeign: true })
    expect(db.pragma('application_id', { simple: true })).toBe(SCHEMA_DIGEST)
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    db.close()
    const heals = readHealLedger(`${db1}.heal.json`)
    expect(heals).toHaveLength(1)
    expect(heals[0].reason).toContain(String(FOREIGN))
    expect(heals[0].reason).toContain(String(SCHEMA_DIGEST))
  })

  it('takeoverForeign against a file another handle holds BEGIN IMMEDIATE on is `busy` and deletes nothing', () => {
    foreignFixture()
    const bytes = createHash('sha256').update(fs.readFileSync(db1)).digest('hex')
    const holder = rawOpen(db1)
    holder.exec('BEGIN IMMEDIATE')
    try {
      const err = openErrorWith(db1, { takeoverForeign: true, busyTimeoutMs: 0 })
      expect(err).toBeInstanceOf(IndexFaultError)
      expect((err as IndexFaultError).fault.code).toBe('busy')
    } finally {
      holder.exec('ROLLBACK')
      holder.close()
    }
    expect(fs.existsSync(db1)).toBe(true)
    expect(createHash('sha256').update(fs.readFileSync(db1)).digest('hex')).toBe(bytes)
    expect(fs.existsSync(`${db1}.heal.json`)).toBe(false)
  })

  it('takeoverForeign deletes NOTHING when the path is swapped to a different file between open and lock (inode guard)', () => {
    foreignFixture()
    const replacement = `${db1}.new`
    openIndex(replacement).close()
    const r = rawOpen(replacement)
    r.pragma('journal_mode = DELETE')
    r.pragma(`application_id = ${FOREIGN}`)
    r.close()
    const replacementBytes = createHash('sha256').update(fs.readFileSync(replacement)).digest('hex')
    const err = openErrorWith(db1, {
      takeoverForeign: true,
      _takeoverBeforeLock: () => fs.renameSync(replacement, db1),
    })
    // The takeover declined (different inode); the normal open then refuses the new foreign file.
    expect((err as IndexFaultError).fault.code).toBe('foreign-builder')
    expect(createHash('sha256').update(fs.readFileSync(db1)).digest('hex')).toBe(replacementBytes)
    expect(fs.existsSync(`${db1}.heal.json`)).toBe(false)
  })

  it('takeover happens at most ONCE per openIndex: a foreign file recreated after the delete is refused, one ledger entry', () => {
    foreignFixture()
    const err = openErrorWith(db1, { takeoverForeign: true, _takeoverAfterDelete: () => foreignFixture() })
    expect((err as IndexFaultError).fault.code).toBe('foreign-builder')
    expect(readHealLedger(`${db1}.heal.json`)).toHaveLength(1)
    const raw = rawOpen(db1)
    expect(raw.pragma('application_id', { simple: true })).toBe(FOREIGN)
    raw.close()
  })

  // The pre-created sidecar is -shm, not -wal: SQLite itself opens a non-empty -wal beside a rollback-mode database and
  // removes it on close, which would make a vanished -wal indistinguishable from a takeover deletion.
  it('takeover whose main-file delete does not take effect throws a plain Error, records nothing and leaves the file and its -shm byte-identical (B3)', () => {
    foreignFixture()
    fs.writeFileSync(`${db1}-shm`, 'pre-existing shm bytes')
    const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex')
    const mainBefore = sha(db1)
    const shmBefore = sha(`${db1}-shm`)
    const err = openErrorWith(db1, { takeoverForeign: true, _takeoverNuke: () => {} })
    expect(err).toBeInstanceOf(Error)
    expect(err).not.toBeInstanceOf(IndexFaultError)
    expect((err as Error).message).toContain('untouched')
    expect((err as Error).message).toContain('nothing was recorded')
    expect(fs.existsSync(`${db1}.heal.json`)).toBe(false)
    expect(sha(db1)).toBe(mainBefore)
    expect(sha(`${db1}-shm`)).toBe(shmBefore)
  })

  it('takeover that deletes the main file but cannot delete a sidecar throws a plain Error naming it and "by hand", main file gone, no ledger entry', () => {
    foreignFixture()
    // The remover itself CREATES the survivor (a -wal written during the delete pass): planting one beforehand would
    // let SQLite open, replay or delete it when the probe opens, so the branch would not be reached deterministically.
    const survivor = `${db1}-wal`
    const err = openErrorWith(db1, {
      takeoverForeign: true,
      _takeoverNuke: (p) => {
        if (p === survivor) fs.writeFileSync(p, 'wal bytes')
        else fs.rmSync(p, { force: true })
      },
    })
    expect(err).toBeInstanceOf(Error)
    expect(err).not.toBeInstanceOf(IndexFaultError)
    expect((err as Error).message).toContain(survivor)
    expect((err as Error).message).toContain('by hand')
    expect(fs.existsSync(db1)).toBe(false)
    expect(fs.existsSync(survivor)).toBe(true)
    expect(fs.existsSync(`${db1}.heal.json`)).toBe(false)
  })

  // A newer index must never be taken over (exempted set is exactly foreign-builder).
  it('takeoverForeign never takes over a NEWER index: still a downgrade, file untouched', () => {
    foreignFixture(SCHEMA_VERSION + 1)
    const err = openErrorWith(db1, { takeoverForeign: true })
    expect(err).toBeInstanceOf(IndexFaultError)
    expect((err as IndexFaultError).fault.code).toBe('downgrade')
    // Content, not bytes: the open path's applyPragmas already switches a newer index to WAL (pre-existing, see openIndex).
    const raw = new Database(db1, { readonly: true, fileMustExist: true })
    expect(raw.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION + 1)
    expect(raw.pragma('application_id', { simple: true })).toBe(FOREIGN)
    raw.close()
    expect(fs.existsSync(`${db1}.heal.json`)).toBe(false)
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
