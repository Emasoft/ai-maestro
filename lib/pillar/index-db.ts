/**
 * TRDD-L55IYKL4 — the pillar index: schema, migration ladder, and the safety core.
 *
 * This is the "stronger safety mechanisms for the indexer db" the USER asked for,
 * ported from memgrep's hard-won contract — with the two deviations the 10⁵ target
 * forces (see `freshness.ts`) and one addition the reference join forces (edges).
 *
 * THE INDEX IS DERIVED, THEREFORE DISPOSABLE. Every row here is reconstructible from
 * markdown on disk, and that is precisely what earns the right to self-heal by
 * deleting the file. An index is an ACCELERATOR, NEVER AN AUTHORITY: no answer may
 * exist only here, because anything that did would make a rebuild lossy and the
 * self-heal a data-loss bug.
 *
 * THE ONE MISTAKE THIS FILE EXISTS TO NOT REPEAT (janitor#123): a missing column
 * means two different things. If `user_version < SCHEMA_VERSION` the DB is merely
 * BEHIND THE LADDER and the repair is to migrate — rebuilding is destructive and
 * wrong. If `user_version == SCHEMA_VERSION` and the column is still missing, a
 * migration LIED and the DB is genuinely damaged. Reporting the first as damage is
 * how a healthy index gets nuked; every shape check below is therefore PAIRED with
 * the version stamp before it is allowed to name anything damage.
 */
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import type Database from 'better-sqlite3'
import { loadSqlite, SqliteUnavailableError } from './sqlite-loader'

/**
 * A SHIPPED version is IMMUTABLE. Adding a column always takes a NEW number and a
 * new ladder step — editing an existing step means two machines that both report
 * the same `user_version` disagree about their shape, which no validate can detect.
 */
import { corpusIdentity } from '../corpus-identity'

export const SCHEMA_VERSION = 5

/**
 * The stamp this binary writes into `PRAGMA application_id` (see openIndex): the first 31 bits of
 * sha256 over the STRUCTURE of the schema SQLite builds after `migrate()`, as derived by
 * `deriveStructuralDigest` (lib/pillar/index-schema-digest.ts, called only by
 * tests/unit/pillar-index-builder-stamp.test.ts). A literal, never computed at load.
 *
 * It hashes, over non-shadow, non-sqlite_* tables only (the fts5 shadow tables are excluded):
 *  - columns: name, type, notnull, default, pk, hidden (table_xinfo; hidden 2/3 are GENERATED columns);
 *  - per ordinary table: wr (WITHOUT ROWID) and strict (table_list);
 *  - indexes except origin 'pk': unique, origin, partial, and key columns with seqno, cid, desc,
 *    collation; origin 'c' (CREATE INDEX) indexes by name, origin 'u' (UNIQUE constraint) indexes
 *    WITHOUT their SQLite-assigned sqlite_autoindex_* name, ordered by their key columns;
 *  - foreign keys (foreign_key_list);
 *  - normalized text of partial-index WHERE clauses, CHECK clauses, triggers, views and the
 *    virtual-table SQL.
 * Not hashed: rootpage, the CREATE SQL of ordinary tables, user_version, row content.
 *
 * Comments and whitespace in this TypeScript source cannot change it. Inside the SQL, comments and
 * the AMOUNT of whitespace (one space vs several, line breaks) cannot either — runs are collapsed,
 * not removed, so adding whitespace where there was none (`(x` vs `( x`) DOES change it, as do
 * other textual edits inside the WHERE/CHECK/trigger/view/virtual-table SQL (case, quoting, option
 * order). The key-list text of an expression index (a key with cid -2) is hashed the same
 * textual way (case, quoting); that is the WHOLE key list, so the quoting/case of PLAIN columns in a
 * mixed list like (x, lower(y)) also counts.
 *
 * The digest covers the MAIN schema only: temp objects, including TEMP triggers on main tables, are
 * connection-scoped and excluded.
 *
 * KNOWN LIMIT: row derivation (the MIGRATIONS run bodies, REQUIRED_TABLES) is NOT covered. Two
 * builders with identical DDL but different re-derivation at the same SCHEMA_VERSION share a stamp;
 * that distinction is SCHEMA_VERSION's job. Also NOT covered: column-level COLLATE, AUTOINCREMENT
 * and ON CONFLICT clauses, because no pragma exposes them and the CREATE SQL of ordinary tables is
 * deliberately not hashed. Also NOT covered: the expression of a generated column (only VIRTUAL vs
 * STORED, via hidden, is hashed), and PRIMARY KEY DESC / COLLATE (they live only in the origin 'pk'
 * index, which is filtered).
 *
 * WHY a bump is needed: after first publish, any change to the derivation or the DDL requires a
 * SCHEMA_VERSION bump, which means appending a (possibly no-op) ladder step, because MIGRATIONS is
 * append-only — bumping the constant alone makes migrate() fail on a missing step.
 *
 * CONSEQUENCE OF CHANGING THE DIGEST: changing this literal without bumping SCHEMA_VERSION, or any edit
 * that changes the structural digest (e.g. a cosmetic edit to an expression-index key), strands every
 * existing v5 index as `foreign-builder` until `trddgrep index-verify --repair --take-over-foreign` is run per corpus. And two
 * different builders each running `--repair --take-over-foreign` on the same corpus will rebuild it back and forth.
 * A server running a stale `.next` bundle is itself an older builder, so a takeover while it runs ping-pongs
 * until the server is rebuilt.
 */
export const SCHEMA_DIGEST = 1281849066

export type IndexFaultCode =
  /** DB newer than this binary. The repair is the OPPOSITE one: upgrade the code. */
  | 'downgrade'
  /** SQLite says the file is corrupt. */
  | 'corrupt'
  /** Shape is wrong AND the version stamp says it should not be. */
  | 'shape'
  /** FTS content disagrees with its index. */
  | 'fts-parity'
  /** Rows referencing a file that is no longer in `files`. */
  | 'orphan'
  /** Behind the ladder — NOT damage. Migrate, do not rebuild. */
  | 'behind'
  /**
   * Another process holds the write lock. CONTENTION, NOT DAMAGE: the index is
   * healthy and IN USE, so the repair is to retry or answer from the walk — never
   * to rebuild. See NEVER_HEALED, and `syncIndex` for who takes that lock.
   */
  | 'busy'
  /**
   * Another binary built this index with DIFFERENT DDL: its `application_id` stamp is not this
   * binary's SCHEMA_DIGEST. CONTENTION OF BUILDERS, NOT DAMAGE — the file is healthy for the
   * binary that wrote it, so the repair is to answer from the walk and never to rebuild or
   * migrate it. See NEVER_HEALED.
   */
  | 'foreign-builder'

export interface IndexFault {
  code: IndexFaultCode
  detail: string
}

export type ValidateResult = { ok: true } | { ok: false; faults: IndexFault[] }

// ── schema ───────────────────────────────────────────────────────────────────

interface Migration {
  to: number
  name: string
  run: (db: Database.Database) => void
}

/**
 * APPEND-ONLY. Never edit a step that has shipped; add the next number instead.
 */
const MIGRATIONS: readonly Migration[] = [
  {
    to: 1,
    name: 'initial: files, records, edges, fts',
    run: (db) => {
      db.exec(`
        CREATE TABLE files (
          path       TEXT PRIMARY KEY,
          kind       TEXT NOT NULL,
          zone       TEXT NOT NULL,
          identity   TEXT NOT NULL,
          indexed_at INTEGER NOT NULL
        );

        -- A record is what a document YIELDS: one for a TRDD, N for a PRRD/SPEC.
        -- The primary key includes path on purpose. A duplicate id across two files
        -- is a LINT FINDING the corpus must be able to report, so the schema must
        -- store it rather than reject it — a constraint violation here would make
        -- the index refuse to describe a corpus the linter exists to describe.
        CREATE TABLE records (
          kind  TEXT NOT NULL,
          id    TEXT NOT NULL,
          path  TEXT NOT NULL,
          line  INTEGER,
          col   TEXT,
          title TEXT,
          PRIMARY KEY (kind, id, path)
        );
        CREATE INDEX records_by_id ON records(kind, id);
        CREATE INDEX records_by_path ON records(path);

        -- THE REASON THIS INDEX EXISTS AT ALL (TRDD-CTEQX0ZA F1). Validating a
        -- corpus is a JOIN, not a scan: every blocked-by / npt / eht / parent-trdd /
        -- superseded-by must resolve. Storing documents alone would leave that cost
        -- untouched — O(N x refs x lookup), and with an uncached lookup, quadratic.
        -- Pre-resolved edges turn it into one indexed join.
        CREATE TABLE edges (
          src_kind TEXT NOT NULL,
          src_id   TEXT NOT NULL,
          field    TEXT NOT NULL,
          dst_kind TEXT NOT NULL,
          dst_id   TEXT NOT NULL,
          path     TEXT NOT NULL
        );
        CREATE INDEX edges_by_src ON edges(src_kind, src_id);
        CREATE INDEX edges_by_dst ON edges(dst_kind, dst_id);
        CREATE INDEX edges_by_path ON edges(path);

        CREATE VIRTUAL TABLE records_fts USING fts5(id, title, body);
      `)
    },
  },
  {
    to: 2,
    name: 'records_fts carries path UNINDEXED so a changed file can be evicted',
    run: (db) => {
      // v1's FTS had no way to say "drop the rows belonging to this file", so an
      // incremental sync could delete a record and leave its text searchable
      // forever — a deleted card still answering queries. UNINDEXED keeps `path`
      // out of the match vocabulary while making it a usable DELETE predicate.
      db.exec(`
        DROP TABLE IF EXISTS records_fts;
        CREATE VIRTUAL TABLE records_fts USING fts5(id, title, body, path UNINDEXED);
        DELETE FROM files;
      `)
      // Dropping the FTS discards derived content, so the FRESHNESS record must go
      // with it. Leaving `files` populated would make the next sync see no delta and
      // never repopulate the index it just emptied — a migration that silently
      // installs permanent staleness, which is worse than the gap it closed.
    },
  },
  {
    to: 3,
    name: 'records carries priority, so the board can sort without reading the corpus',
    run: (db) => {
      // ALTER, not DROP+CREATE: `records_by_id` and `records_by_path` hang off this
      // table, and recreating it would silently take both indexes with it — turning
      // the join this whole file exists for back into a scan, with nothing failing.
      //
      // Then clear ALL FOUR TABLES TOGETHER. Clearing `files` alone is the trap: the
      // delta in `freshness.ts` computes `removed` from the INDEXED set, so an empty
      // `files` means an empty `removed`, and every live file re-enters as `added`
      // (evict+reinsert — correct). But rows in records/edges/records_fts belonging
      // to files DELETED from the corpus while the index sat at v2 are never evicted
      // and survive forever as phantom records answering queries for cards that no
      // longer exist. v2's own comment warns about the mirror image of this; same
      // class, one level down.
      db.exec(`
        ALTER TABLE records ADD COLUMN priority TEXT;
        DELETE FROM records;
        DELETE FROM edges;
        DELETE FROM records_fts;
        DELETE FROM files;
      `)
    },
  },
  {
    to: 4,
    name: 'normalizeTrddRef no longer folds a v1 derived-task slug into its parent id (#166)',
    run: (db) => {
      // NO SHAPE CHANGE — every REQUIRED_TABLES column is unchanged at v4. This step
      // exists purely to force a full re-derivation: `edges` rows were written by
      // `index-build.ts` through `normalizeTrddRef`, and a card whose `npt:`/`eht:`
      // held a v1-era derived-task slug (`TRDD-<id8>-npt-<slug>`) had that slug
      // FOLDED into its own parent's id, so `syncIndex` persisted a phantom self-edge
      // that the fixed function no longer produces. `freshness.ts` is per-FILE
      // content identity (git blob sha / stat) — it cannot see a pure CODE change,
      // so an index built under the old logic serves the old, wrong edge FOREVER for
      // any file whose content never changes again. Same trap the v2 migration's own
      // comment names for `files` alone: clear all four tables TOGETHER (not just
      // `edges`) so `freshness.ts` computes every live file as `added` and nothing
      // for a since-deleted file survives as a phantom record.
      db.exec(`
        DELETE FROM records;
        DELETE FROM edges;
        DELETE FROM records_fts;
        DELETE FROM files;
      `)
    },
  },
  {
    to: 5,
    name: 'normalizeTrddRef v1-slug regex narrowed to hex, closing the v2-base36 misclassification the v4 migration missed (#166 follow-up)',
    run: (db) => {
      // Same shape-unchanged, force-re-derivation step as v4, needed again because
      // the LIVE-INSTALLED CLI kept building indexes with the broad `[A-Z0-9]{8}`
      // form of `V1_DERIVED_SLUG_RE` between the v4 migration landing (commit
      // 163bc07cf) and this fix (commit c3155e8ea): a v2 base36 card whose
      // filename slug happens to start with `npt-`/`eht-` was wrongly treated as an
      // unfoldable v1 artifact and lost its edge. `freshness.ts` keys on file
      // content, not on which regex built the row, and this ladder has no way to
      // tell WHEN a given v4 index was built — only that it sits at v4 — so the
      // bump is a blanket, unconditional re-derivation of every v4 index, not a
      // targeted one: harmless for an index that was never affected (it just
      // re-derives the same correct edges), necessary for the ones that were.
      // Clear all four tables together, as v2/v3/v4 do, so no phantom record
      // survives for a file deleted while the index sat at v4.
      db.exec(`
        DELETE FROM records;
        DELETE FROM edges;
        DELETE FROM records_fts;
        DELETE FROM files;
      `)
    },
  },
]

export interface ColumnSpec {
  name: string
  /** Ladder version that introduced this COLUMN. */
  since: number
}
export interface TableSpec {
  name: string
  /** Ladder version that introduced this TABLE. */
  since: number
  cols: readonly ColumnSpec[]
}

const at = (since: number, ...names: string[]): ColumnSpec[] => names.map((name) => ({ name, since }))

/**
 * The shape every version is required to have — versioned PER COLUMN, not per table.
 *
 * Per-column is not pedantry: janitor#123's actual bug was a column-granular skew
 * (`atoms` missing `status`, added in v6, on a DB still at v5). A per-TABLE `since`
 * cannot express that at all — the table exists, so the check would demand every
 * column of the newest version from a DB that legitimately predates them, and report
 * a healthy behind-DB as damaged. That is the exact bug, one level down.
 */
export const REQUIRED_TABLES: readonly TableSpec[] = [
  { name: 'files', since: 1, cols: at(1, 'path', 'kind', 'zone', 'identity', 'indexed_at') },
  {
    name: 'records',
    since: 1,
    cols: [...at(1, 'kind', 'id', 'path', 'line', 'col', 'title'), { name: 'priority', since: 3 }],
  },
  { name: 'edges', since: 1, cols: at(1, 'src_kind', 'src_id', 'field', 'dst_kind', 'dst_id', 'path') },
]

/**
 * Shape faults ONLY — never a verdict about the version stamp.
 *
 * Anything introduced AFTER `ver` is legitimately absent and is skipped, so whatever
 * this returns is real damage even on a behind DB. Keeping "damaged" and "behind"
 * orthogonal is what the earlier ternary got wrong: it made them alternatives, when
 * a DB can be behind without damage (the common case), damaged without being behind,
 * or both.
 *
 * The spec stays injectable for the tests that need a shape this corpus does not
 * have — but as of v3 the REAL spec exercises this too: `records.priority` is the
 * first column with `since > 1`, so "a genuine v2 index is healthy, and the same
 * index at v3 without that column is damaged" is now a statement about the shipped
 * ladder rather than about a synthetic fixture. Until v3 there was no such column,
 * and a guard exercised only by an injected spec is a guard for a bug we already
 * shipped once, verified against something other than the thing that shipped.
 */
export function checkShape(
  db: Database.Database,
  ver: number,
  tables: readonly TableSpec[] = REQUIRED_TABLES,
): IndexFault[] {
  const faults: IndexFault[] = []
  for (const t of tables) {
    if (t.since > ver) continue
    const cols = tableColumns(db, t.name)
    if (!cols) {
      faults.push({
        code: 'shape',
        detail: `table ${t.name} (introduced at v${t.since}) is missing from a v${ver} index`,
      })
      continue
    }
    const missing = t.cols.filter((c) => c.since <= ver && !cols.includes(c.name))
    if (missing.length) {
      faults.push({
        code: 'shape',
        detail: `table ${t.name} is missing column(s) ${missing.map((c) => c.name).join(', ')} introduced at or before v${ver}`,
      })
    }
  }
  return faults
}

/** Column-granular for the same reason as REQUIRED_TABLES: `path` arrived at v2. */
const FTS_COLUMNS: readonly ColumnSpec[] = [
  { name: 'id', since: 1 },
  { name: 'title', since: 1 },
  { name: 'body', since: 1 },
  { name: 'path', since: 2 },
]

// ── open ─────────────────────────────────────────────────────────────────────

export function indexPath(stateDir: string, corpusKey: string): string {
  return path.join(stateDir, `${corpusKey}.sqlite`)
}

/**
 * Where THIS host keeps the index for a given corpus.
 *
 * Outside the corpus, always. The index is derived, gitignored server state; writing
 * it under `design/` would put a binary that self-heals by deleting itself inside the
 * git-tracked tree it indexes — and `greptrdd validate` would then lint its own cache.
 * Precedent: `lib/kanban-index.ts` writes to `statePath('kanban-index', …)`.
 *
 * The key is a readable slug PLUS a hash of the resolved path, because slugs collide
 * where it matters most: every agent workdir and every LOCAL corpus is called
 * `design`, so a slug alone would silently make N corpora share one index. The path
 * is realpath-resolved first so the symlinked and canonical forms of one corpus do
 * not get two indexes (the same trap that killed the git fast path in freshness.ts).
 */
export function corpusKeyFor(corpusRoot: string): string {
  const real = corpusIdentity(corpusRoot)
  const slug =
    path
      .basename(path.dirname(real))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'corpus'
  const hash = createHash('sha256').update(real).digest('hex').slice(0, 12)
  return `${slug}-${hash}`
}

/**
 * How long a writer WAITS for another process's write lock before giving up.
 *
 * Chosen against the two measured cases, not as a round number. A WARM sync holds the
 * lock for the freshness probe plus a small write — 0.59 s of it is the probe at 10⁵
 * (TRDD-31LJK1CX) — so a second writer comfortably gets in and the common case never
 * degrades. A COLD build holds it for the entire parse, far longer than any tolerable
 * wait, so the second writer times out and its caller answers from the WALK instead —
 * which is both correct AND faster than waiting (`board --no-index` walks 10⁵ in
 * ~8 s). Raising this to cover a cold build would trade a fast correct answer for a
 * slow one; that is why it is not raised.
 */
export const DEFAULT_BUSY_TIMEOUT_MS = 5000

/**
 * Is this SQLite declining to wait any longer, rather than reporting damage?
 *
 * Matched on a PREFIX because there is more than one: `SQLITE_BUSY` is the plain lock
 * timeout, `SQLITE_BUSY_SNAPSHOT` is a deferred transaction that read before it wrote
 * and lost the race (and `busy_timeout` does NOT cover that one — which is why
 * `syncIndex` begins IMMEDIATE), and `SQLITE_LOCKED*` is the same situation inside one
 * connection. Every one means "come back later"; none means the file is wrong.
 */
export function isBusyError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null | undefined)?.code
  return (
    typeof code === 'string' &&
    (code.startsWith('SQLITE_BUSY') || code.startsWith('SQLITE_LOCKED'))
  )
}

function applyPragmas(db: Database.Database, busyTimeoutMs: number): void {
  // busy_timeout FIRST: without it `journal_mode = WAL` silently fails to take when
  // another process holds the lock, and the DB quietly stays in rollback-journal
  // mode — the setting looks applied and is not.
  db.pragma(`busy_timeout = ${Math.max(0, Math.floor(busyTimeoutMs))}`)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('foreign_keys = ON')
}

/**
 * The foreign stamp on this open index, or null when it is not foreign. ONE predicate for both
 * `openIndex` (which refuses) and `verifyIndexFile` (which reports): a stamp that is neither 0 (unstamped)
 * nor SCHEMA_DIGEST, at EXACTLY our schema version. A newer version is a `downgrade` and an older one is
 * migrated, so neither is foreign. Reads two pragmas and writes nothing.
 */
export function foreignBuilderStamp(db: Database.Database): number | null {
  const stamp = db.pragma('application_id', { simple: true }) as number
  return stamp !== 0 && stamp !== SCHEMA_DIGEST && currentVersion(db) === SCHEMA_VERSION ? stamp : null
}
function currentVersion(db: Database.Database): number {
  const rows = db.pragma('user_version') as Array<{ user_version: number }>
  return rows[0]?.user_version ?? 0
}

/**
 * Run the ladder from whatever version the DB is at, up to SCHEMA_VERSION.
 *
 * Each step is its own transaction, the stamp is written INSIDE that transaction,
 * and the result is re-validated AT THAT VERSION before commit. A step that half-
 * applies and still stamps is precisely the state that makes `validate` report
 * "damage" on a DB nothing damaged — so the stamp and the shape must land or fail
 * together.
 */
export function migrate(db: Database.Database): void {
  const from = currentVersion(db)
  if (from > SCHEMA_VERSION) {
    throw new IndexFaultError({
      code: 'downgrade',
      detail: `index is at user_version ${from} but this binary knows ${SCHEMA_VERSION} — upgrade the code; do NOT rebuild, a newer index is not a broken one`,
    })
  }
  for (const m of MIGRATIONS.filter((x) => x.to > from)) {
    const tx = db.transaction(() => {
      m.run(db)
      // `pragma` is not parameterizable; `m.to` comes from the literal ladder above,
      // never from input.
      db.pragma(`user_version = ${m.to}`)
      const v = validateAt(db, m.to)
      if (!v.ok) {
        throw new Error(
          `migration ${m.to} (${m.name}) left the index invalid: ${v.faults.map((f) => `${f.code}: ${f.detail}`).join('; ')}`,
        )
      }
    })
    try {
      // BEGIN IMMEDIATE, not the default deferred BEGIN: take the write lock up
      // front rather than discovering the conflict halfway through a schema change,
      // when the partial work has to be unwound under contention.
      tx.immediate()
    } catch (err) {
      // A BUSY here is ANOTHER PROCESS migrating the same index — not a migration
      // that lied. The generic wrap below stringifies the error and so ERASES
      // `err.code`, which is exactly what made the two indistinguishable to
      // `openIndex` and got a healthy, in-use index deleted (see NEVER_HEALED).
      if (isBusyError(err)) {
        throw new IndexFaultError({
          code: 'busy',
          detail: `another process holds the write lock while migrating this index to v${m.to} and it did not free within busy_timeout — retry; this is contention, NOT damage`,
        })
      }
      throw new Error(`pillar index migration to v${m.to} failed: ${(err as Error).message}`)
    }
  }
}

export class IndexFaultError extends Error {
  readonly fault: IndexFault
  constructor(fault: IndexFault) {
    super(`${fault.code}: ${fault.detail}`)
    this.name = 'IndexFaultError'
    this.fault = fault
  }
}

// ── validate ─────────────────────────────────────────────────────────────────

function tableColumns(db: Database.Database, table: string): string[] | null {
  const rows = db.pragma(`table_info(${table})`) as Array<{ name: string }>
  return rows.length ? rows.map((r) => r.name) : null
}

/**
 * How much of the index to check. TRDD-4VCXRHAY.
 *
 * `structural` is METADATA-ONLY and stays flat as the corpus grows: the version
 * stamp, `PRAGMA table_info`, and two indexed orphan counts — 3 ms at 10 000 cards.
 * `full` adds the two checks that SCAN THE WHOLE INDEX: SQLite's `integrity_check`
 * walks every b-tree page (367 ms at 10 000) and the FTS parity form walks the
 * entire inverted index against its content (304 ms).
 */
export type ValidateDepth = 'structural' | 'full'

/**
 * Validate the index AS IF it were at `expectVersion`, cheapest check first.
 *
 * NON-HEALING BY CONSTRUCTION. An observer must not repair what it measures: a
 * validate that silently fixed things would make a recurring corruption invisible
 * to the very tool asking whether corruption recurs.
 *
 * WHY DEPTH EXISTS AT ALL (TRDD-4VCXRHAY, measured). Running the full pass on every
 * open made the SAFETY MECHANISM the scaling wall: answering a graph query over
 * 10 000 cards costs 11 ms, and the open in front of it cost 666 ms, of which 671
 * were these two scans. At 10⁵ that projects to ~7 s on every invocation, so the
 * index was slower than the walk it replaced at every size measured.
 *
 * The split is a SCHEDULE change, not a weakening. A read cannot corrupt what it
 * does not write, so paying for these scans per read is paying continuously to
 * detect an event reads cannot cause — while every moment that CAN introduce it
 * (create, each migration step, every heal) still runs the full pass.
 */
export function validateAt(
  db: Database.Database,
  expectVersion: number,
  depth: ValidateDepth = 'full',
): ValidateResult {
  const faults: IndexFault[] = []
  const ver = currentVersion(db)

  // 1. Downgrade — cheapest, and the one whose repair is the opposite of every other.
  if (ver > expectVersion) {
    return {
      ok: false,
      faults: [{ code: 'downgrade', detail: `user_version ${ver} > expected ${expectVersion}` }],
    }
  }

  // 2. Integrity — if SQLite says the file is corrupt, nothing below is meaningful.
  //    FULL ONLY: a whole-file b-tree walk. Skipping it does not leave the read path
  //    blind — SQLite raises on genuinely damaged pages at query time, and `openIndex`
  //    treats a throw as a heal trigger.
  if (depth === 'full') {
    try {
      const integrity = db.pragma('integrity_check') as Array<{ integrity_check: string }>
      if (integrity[0]?.integrity_check !== 'ok') {
        return {
          ok: false,
          faults: [{ code: 'corrupt', detail: integrity.map((r) => r.integrity_check).join('; ') }],
        }
      }
    } catch (err) {
      // `integrity_check` does not always come back as a row saying "not ok" — on
      // badly damaged pages SQLite THROWS `SQLITE_CORRUPT` out of the pragma itself.
      // Letting that propagate turns a DETECTED, healable fault into an exception
      // the caller has to guess the meaning of; it is the same fault either way.
      return { ok: false, faults: [{ code: 'corrupt', detail: (err as Error).message }] }
    }
  }

  // 3. Shape — DAMAGE ONLY. Everything introduced after `ver` is skipped, so a fault
  //    here is real damage even on a behind DB, and behind-ness is judged separately
  //    in step 4. Making the two ORTHOGONAL is the janitor#123 fix: as alternatives
  //    they cannot express "behind AND damaged", and the cheap reading — treat a
  //    missing column as damage — deletes a healthy index.
  const shape = checkShape(db, ver)
  if (shape.length) return { ok: false, faults: shape }

  // 4. Behind the ladder. NOT damage: the repair is to migrate, never to rebuild.
  if (ver < expectVersion) {
    return {
      ok: false,
      faults: [
        {
          code: 'behind',
          detail: `user_version ${ver} < ${expectVersion} — migrate; this is NOT damage`,
        },
      ],
    }
  }

  // 5. FTS column set, then 6. FTS content parity.
  const ftsCols = tableColumns(db, 'records_fts')
  if (!ftsCols) {
    return { ok: false, faults: [{ code: 'shape', detail: 'records_fts is missing' }] }
  }
  const ftsMissing = FTS_COLUMNS.filter((c) => c.since <= ver && !ftsCols.includes(c.name))
  if (ftsMissing.length) {
    return {
      ok: false,
      faults: [
        {
          code: 'shape',
          detail: `records_fts missing column(s) ${ftsMissing.map((c) => c.name).join(', ')}`,
        },
      ],
    }
  }
  // THE FTS PARITY CHECK IS RETIRED (TRDD-7CHUK1AZ). It used to run here, FULL only,
  // and it was the more expensive of the two scans.
  //
  // It is gone because nothing populates `records_fts` any more, and a parity check
  // over a table that is always empty is satisfied by construction — it would pass
  // whatever happened, which is the exact shape of a gate that passes because it read
  // nothing. Keeping it would have cost the scan AND reported reassurance it had not
  // earned; that is strictly worse than not checking.
  //
  // The SHAPE check above still asserts `records_fts` exists with its v2 columns, so
  // the schema is still guarded. If a consumer is ever built and the INSERT in
  // index-build.ts comes back, this parity check MUST come back with it — the two are
  // one decision, and the reason to prefer this `('integrity-check', 1)` PARITY form
  // over the bare `('integrity-check')` is recorded here so it is not re-litigated:
  // the bare form verifies the b-tree only, so it passes on an emptied index and
  // certifies exactly the corruption worth catching.

  // 7. Orphans — rows pointing at a file no longer indexed. Last because it is the
  //    only check that scans rows rather than metadata.
  for (const t of ['records', 'edges'] as const) {
    const row = db
      .prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE path NOT IN (SELECT path FROM files)`)
      .get() as { n: number }
    if (row.n > 0) {
      faults.push({ code: 'orphan', detail: `${row.n} row(s) in ${t} reference an unindexed file` })
    }
  }

  // The stamp needs no check of its own here: `ver > expectVersion` returned at
  // step 1 and `ver < expectVersion` at step 4, so by this line they are equal.
  return faults.length ? { ok: false, faults } : { ok: true }
}

/**
 * The FULL pass. The strong name stays on the strong check, deliberately — a caller
 * that types `validate` gets everything, and the cheap variant has to be asked for.
 *
 * This is what runs at every STATE TRANSITION: inside each migration step (see
 * `migrate`), and after a heal. It is also the entry point for a scheduled or
 * on-demand verifier — and the expensive half NEEDS such a caller, because a check
 * nobody runs is a check that does not exist.
 */
export function validate(db: Database.Database): ValidateResult {
  return validateAt(db, SCHEMA_VERSION, 'full')
}

/**
 * The CHEAP pass — what a READ path may afford. Metadata-only, so it stays flat as
 * the corpus grows, and it still catches every STRUCTURAL fault: a DB from a newer
 * binary, a missing table or column, a lying migration, rows orphaned from `files`.
 */
export function validateStructural(db: Database.Database): ValidateResult {
  return validateAt(db, SCHEMA_VERSION, 'structural')
}

// ── heal ledger ──────────────────────────────────────────────────────────────

export interface HealEvent {
  at: string
  reason: string
  faults: string[]
}

const HEAL_LEDGER_MAX = 50

/**
 * Append a heal event, bounded and atomically rewritten.
 *
 * A self-heal that leaves no trace is worse than no self-heal: it RACES THE OBSERVER
 * AND WINS, so a corruption that recurs daily looks like a healthy index to anything
 * that inspects only current state. The ledger is what makes "it healed again" a
 * fact somebody can find.
 */
export function recordHeal(ledgerFile: string, ev: HealEvent, max = HEAL_LEDGER_MAX): void {
  let events: HealEvent[] = []
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(ledgerFile, 'utf-8'))
    if (Array.isArray(parsed)) events = parsed as HealEvent[]
  } catch {
    // Absent or unreadable ledger — a heal must never fail because its own audit
    // trail could not be read. Start a fresh one and keep going.
  }
  events.push(ev)
  if (events.length > max) events = events.slice(events.length - max)
  const tmp = `${ledgerFile}.tmp`
  fs.mkdirSync(path.dirname(ledgerFile), { recursive: true })
  fs.writeFileSync(tmp, JSON.stringify(events, null, 2))
  fs.renameSync(tmp, ledgerFile)
}

export function readHealLedger(ledgerFile: string): HealEvent[] {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(ledgerFile, 'utf-8'))
    return Array.isArray(parsed) ? (parsed as HealEvent[]) : []
  } catch {
    return []
  }
}

// ── open + self-heal ─────────────────────────────────────────────────────────

export interface OpenOptions {
  /** Never delete; throw instead. The observer path. */
  readonly noHeal?: boolean
  /** Where heal events are appended. Defaults to `<db>.heal.json`. */
  readonly ledgerFile?: string
  /** Injectable for tests. Defaults to `new Date().toISOString()`. */
  readonly now?: () => string
  /**
   * How hard to check an ALREADY-CURRENT index. Defaults to `structural` because
   * this is the READ path (TRDD-4VCXRHAY). A scheduled verifier passes `full`.
   * It does not weaken the transitions: `migrate` validates each step in full
   * regardless, so a freshly created or freshly migrated index is always fully
   * checked before this option is ever consulted.
   */
  readonly verify?: ValidateDepth
  /**
   * How long to wait for another process's write lock. Defaults to
   * DEFAULT_BUSY_TIMEOUT_MS. Injectable so a contention test does not have to spend
   * the real timeout to reach the busy path — and so a caller that KNOWS it is behind
   * a long cold build can choose to wait rather than degrade.
   */
  readonly busyTimeoutMs?: number
  /**
   * ONLY `trddgrep index-verify --repair --take-over-foreign` passes this. A `foreign-builder` index (another binary's DDL at our
   * schema version) is then TAKEN OVER: write lock, ledger entry, delete, rebuild as ours. It exempts exactly
   * `foreign-builder` from NEVER_HEALED — never `downgrade`, never `busy`.
   */
  readonly takeoverForeign?: boolean
  /** TEST-ONLY seam: called between the takeover probe's open and its BEGIN IMMEDIATE, so a test can swap the file. Never set in production. */
  readonly _takeoverBeforeLock?: () => void
  /** TEST-ONLY seam: called after the takeover deleted the file and before the rebuild, so a test can recreate a foreign file at the path (the once-only case). */
  readonly _takeoverAfterDelete?: () => void
  /** TEST-ONLY seam: replaces each file deletion in the takeover (a test makes it a no-op). Never set in production; no CLI flag reaches it. */
  readonly _takeoverNuke?: (path: string) => void
}

/**
 * The faults whose repair is NOT a rebuild. Healing either one DESTROYS a healthy index.
 *
 * ONE set rather than a condition per site, because "is this healable?" was being
 * decided in two places and they had already drifted apart: the throw path knew about
 * `downgrade` and the validate path knew about `downgrade`, while NEITHER knew about
 * `busy` — so a second process migrating the same index landed in the generic heal
 * branch and `nuke`d the file the first process was still writing. On POSIX that
 * unlink succeeds against an open file, so the first writer went on writing into an
 * unlinked inode and reported success with its entire build gone, while the ledger
 * recorded "damage" that was only contention — the precise false alarm the ledger
 * exists to make impossible.
 */
const NEVER_HEALED: ReadonlySet<IndexFaultCode> = new Set(['downgrade', 'busy', 'foreign-builder'])

/**
 * `--repair --take-over-foreign` takeover of a `foreign-builder` index. Everything before the delete is a precondition:
 *
 *  · the WRITE LOCK is taken on the existing file first, and a busy lock surfaces as the `busy` fault with
 *    the file UNTOUCHED. POSIX `unlink` succeeds against another process's open handle, so deleting without
 *    the lock lets that process go on writing into an unlinked inode and report success — the incident
 *    NEVER_HEALED exists for.
 *  · ORDER: the probe (BEGIN IMMEDIATE) stays open THROUGH the delete, then is rolled back and closed BEFORE the
 *    replacement is created (see the ORDER note in the body).
 *  · WHAT THIS PROVES: BEGIN IMMEDIATE proves only that there is no concurrent WRITER; open readers are orphaned
 *    by the unlink. WAL mode has no reader-proof lock.
 *  · the path is re-stat'd AFTER the lock and must still be the inode we opened (a replaced file is left alone);
 *    a swap between that stat and the unlink is a residual microsecond window.
 *  · the main file is deleted FIRST and checked; only then the sidecars, all four checked absent before the heal
 *    is recorded. Any survivor throws a plain Error and records nothing.
 *  · only `foreign-builder` is taken over (`foreignBuilderStamp` requires our exact schema version), so a
 *    newer index still falls through to `downgrade` and is never deleted.
 *  · the stamp is NOT reset in place: that would put OUR digest on ANOTHER builder's DDL. The file is deleted
 *    and rebuilt by the normal `attempt`, which stamps it ours.
 *
 * A file that cannot be read as a database is left to the normal open path. That path is pre-existing: it nukes
 * the file WITHOUT a lock, and this function does not change that.
 */
function takeOverForeign(
  file: string,
  ledger: string,
  now: () => string,
  busyMs: number,
  seams: { beforeLock?: () => void; remove?: (path: string) => void } = {},
): void {
  const before = statOrNull(file)
  if (before === null) return
  const probe = new (loadSqlite())(file, { fileMustExist: true })
  try {
    probe.pragma(`busy_timeout = ${Math.max(0, Math.floor(busyMs))}`)
    seams.beforeLock?.() // test-only seam: lets a test swap the file between open and lock
    try {
      probe.exec('BEGIN IMMEDIATE')
    } catch (err) {
      if (isBusyError(err)) throw busyFault(busyMs)
      // Not readable as a database. This path is PRE-EXISTING behaviour and unchanged here: the normal open path
      // then nukes the file WITHOUT any lock. Takeover adds no protection for it.
      return
    }
    let stamp: number | null
    try {
      stamp = foreignBuilderStamp(probe)
    } catch (err) {
      if (isBusyError(err)) throw busyFault(busyMs)
      probe.exec('ROLLBACK')
      return
    }
    const after = statOrNull(file)
    // WHY: the path may no longer name the file we locked. If another process replaced the index between our open
    // and the lock, we hold the OLD inode while the delete would remove the NEW file at the path, which may have
    // an open writer: the NEVER_HEALED incident. This narrows that to a residual window between this second stat
    // and the unlink (microseconds); it does not close it.
    if (stamp === null || after === null || after.ino !== before.ino || after.dev !== before.dev) {
      probe.exec('ROLLBACK')
      return
    }
    const remove = seams.remove ?? ((p: string) => fs.rmSync(p, { force: true }))
    // MAIN FILE FIRST. If it survives, no sidecar is deleted: removing a WAL under a surviving main file would
    // destroy committed pages of an index we failed to replace.
    remove(file)
    if (fs.existsSync(file)) {
      probe.exec('ROLLBACK')
      throw new Error(`${file}: could not delete the foreign-builder index; the index is untouched and nothing was recorded`)
    }
    const sidecars = [`${file}-wal`, `${file}-shm`, `${file}-journal`]
    for (const s of sidecars) remove(s)
    const survivors = sidecars.filter((s) => fs.existsSync(s))
    if (survivors.length > 0) {
      probe.exec('ROLLBACK')
      const left = survivors.join(', ')
      throw new Error(
        `${file}: deleted the index but could not delete ${left}; remove them by hand before using this index again — a leftover -wal or -journal may be applied to the rebuilt database; nothing was recorded`,
      )
    }
    recordHeal(ledger, {
      at: now(),
      reason: `takeover of a foreign-builder index requested by --repair --take-over-foreign: stamp ${stamp}, this binary ${SCHEMA_DIGEST}`,
      faults: [`foreign-builder: stamp ${stamp}, ours ${SCHEMA_DIGEST}`],
    })
    // ORDER: the probe is rolled back and CLOSED here, BEFORE the caller creates the replacement. SQLite removes
    // a connection's -wal/-journal BY PATH on close, so a probe closed after the new index exists could delete
    // the NEW index's sidecars. With nothing at the path yet, that cleanup finds nothing.
    probe.exec('ROLLBACK')
  } finally {
    try {
      probe.close()
    } catch {
      /* the original error is the one that matters */
    }
  }
}

function statOrNull(file: string): fs.Stats | null {
  try {
    return fs.statSync(file)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

const TAKEOVER_BUSY_TIMEOUT_MS = 250
function busyFault(busyMs: number): IndexFaultError {
  return new IndexFaultError({
    code: 'busy',
    detail: `another process holds the write lock on this index and it did not free within busy_timeout (${busyMs}ms) — retry or answer from the walk; this is contention, NOT damage`,
  })
}

/** Delete the index and its WAL sidecars. */
function nuke(file: string): void {
  // -wal and -shm carry committed pages. Deleting only the main file leaves SQLite
  // to reconstruct from a WAL belonging to a database that no longer exists.
  for (const f of [file, `${file}-wal`, `${file}-shm`, `${file}-journal`]) {
    try {
      fs.rmSync(f, { force: true })
    } catch {
      /* a file that is already gone is the desired state */
    }
  }
}

/**
 * Open the index, migrating and — unless `noHeal` — rebuilding on damage.
 *
 * The self-heal deletes and recreates. That is only defensible because every row is
 * DERIVED from markdown on disk; it would be a data-loss bug in a store that owned
 * anything. The NEVER_HEALED faults are the exceptions, and they are exceptions for
 * the same reason: their repair is not a rebuild. A `downgrade` DB is newer than this
 * binary; a `busy` DB is healthy and IN USE by another process.
 */
export function openIndex(file: string, opts: OpenOptions = {}): Database.Database {
  // WHY FIRST and outside every healing catch: a missing package/binary is NOT damage. Loaded inside the
  // heal try it was recorded as 'open failed' and nuked a healthy index (TRDD-65ECACCW). It propagates unchanged.
  loadSqlite()
  const ledger = opts.ledgerFile ?? `${file}.heal.json`
  const now = opts.now ?? (() => new Date().toISOString())
  // Takeover uses a 250 ms probe like the verifier, not the 5 s open timeout: an operator command says "busy, retry" quickly.
  if (opts.takeoverForeign) {
    takeOverForeign(file, ledger, now, opts.busyTimeoutMs ?? TAKEOVER_BUSY_TIMEOUT_MS, {
      beforeLock: opts._takeoverBeforeLock,
      remove: opts._takeoverNuke,
    })
    opts._takeoverAfterDelete?.()
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })

  const depth = opts.verify ?? 'structural'
  const busyMs = opts.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS
  const attempt = (): { db: Database.Database; result: ValidateResult } => {
    const db = new (loadSqlite())(file)
    try {
      // THE STAMP IS READ BEFORE ANYTHING WRITES. applyPragmas sets journal_mode = WAL, which is
      // persistent, so a foreign index at OUR schema version is declined before this binary writes to its file.
      // That refusal covers a foreign stamp at EXACTLY our schema version only: equal version and a different
      // stamp = a different builder. A NEWER version belongs to a newer tool: it falls through to migrate(),
      // which refuses it with `downgrade` (never healed: see NEVER_HEALED, which `openIndex` applies and which
      // `trddgrep index-verify --repair` goes through too). Its rows and schema are untouched,
      // but applyPragmas has already switched its journal to WAL; that write is pre-existing and NOT changed here.
      // An OLDER version is ASSUMED to be this lineage's past: MIGRATIONS is append-only, so every schema bump changes
      // SCHEMA_DIGEST, and refusing an older stamp would strand every index at the first schema change.
      // It is migrated below and re-stamped.
      // Known limit: an older-version file written by a DIVERGED builder (different DDL at an older version) cannot be told apart, and would be migrated and re-stamped as ours.
      const stamp = db.pragma('application_id', { simple: true }) as number
      const foreign = foreignBuilderStamp(db)
      if (foreign !== null) {
        throw new IndexFaultError({
          code: 'foreign-builder',
          detail: `index built by a binary with schema digest ${foreign}, this binary is ${SCHEMA_DIGEST} — answering from the walk; NOT damage; to replace it, run \`trddgrep index-verify --repair --take-over-foreign\` in that corpus (destructive: stop any other process using it first)`,
        })
      }
      applyPragmas(db, busyMs)
      // `migrate` runs the FULL pass inside each ladder step's transaction, so a
      // brand-new or just-migrated index has already been checked end to end by the
      // time control returns here. What is left to decide is how hard to re-check an
      // index that was ALREADY current — and that is a read, so it gets the cheap pass
      // unless a caller explicitly asks for more.
      migrate(db)
      // A stamp that is not SCHEMA_DIGEST here is 0 (a brand-new index, or a v5 index written before the
      // stamp existed) or an OLDER digest assumed to be of this same lineage (see the known limit above)
      // that the ladder has just migrated. It is
      // claimed only AFTER the ladder succeeded, so a failed migration never leaves a stamp on a half-built
      // file. SCHEMA_DIGEST is a literal constant, never input, so the interpolation is safe.
      if (stamp !== SCHEMA_DIGEST) db.pragma(`application_id = ${SCHEMA_DIGEST}`)
      return { db, result: validateAt(db, SCHEMA_VERSION, depth) }
    } catch (err) {
      // Close on the way out. Every caller of `attempt` either rethrows or heals, so a
      // handle leaked here outlives the failure — and on a `busy` throw the caller
      // DEGRADES AND KEEPS RUNNING, which makes the leak last the whole process. The
      // close is itself guarded: masking the real fault with a close error would trade
      // a diagnosable failure for a mysterious one.
      try {
        db.close()
      } catch {
        /* the original error is the one that matters */
      }
      throw err
    }
  }

  let db: Database.Database
  let result: ValidateResult
  try {
    ;({ db, result } = attempt())
  } catch (err) {
    // Both NEVER_HEALED faults arrive HERE rather than through `result` — `migrate`
    // throws them — so this line, not the one below, is what decides whether a
    // healthy index survives contention.
    if (err instanceof IndexFaultError && NEVER_HEALED.has(err.fault.code)) throw err
    // WHY (TRDD-65ECACCW): defence in depth. The top-of-function loadSqlite() guards by POSITION; this guards by CLASS,
    // so a future opener added inside the heal try cannot turn an unavailable better-sqlite3 into a heal record + nuke.
    if (err instanceof SqliteUnavailableError) throw err
    // A BUSY that did NOT come through `migrate` — `journal_mode = WAL` on a file not
    // yet in WAL needs a lock of its own, so two processes creating one index can race
    // here before any migration runs. BOTH translations are required and neither is
    // redundant: `migrate` wraps its failure into a plain Error, which ERASES `.code`
    // and makes it unreachable from this line, while this line catches the busy errors
    // `migrate` never sees. Guard the CONDITION, not the reporter.
    if (isBusyError(err)) {
      throw new IndexFaultError({
        code: 'busy',
        detail: `another process holds the write lock on this index and it did not free within busy_timeout (${busyMs}ms) — retry or answer from the walk; this is contention, NOT damage`,
      })
    }
    if (opts.noHeal) throw err
    recordHeal(ledger, { at: now(), reason: 'open failed', faults: [(err as Error).message] })
    nuke(file)
    ;({ db, result } = attempt())
    return db
  }

  if (result.ok) return db

  const unhealable = result.faults.find((f) => NEVER_HEALED.has(f.code))
  if (unhealable) {
    db.close()
    throw new IndexFaultError(unhealable)
  }
  if (opts.noHeal) {
    db.close()
    throw new IndexFaultError(result.faults[0])
  }

  db.close()
  recordHeal(ledger, {
    at: now(),
    reason: 'validate failed on open',
    faults: result.faults.map((f) => `${f.code}: ${f.detail}`),
  })
  nuke(file)
  const fresh = attempt()
  if (!fresh.result.ok) {
    fresh.db.close()
    throw new IndexFaultError(fresh.result.faults[0])
  }
  return fresh.db
}
