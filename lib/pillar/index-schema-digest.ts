/**
 * TRDD-7KY62GNB step 2.3 — the STRUCTURAL schema digest: a hash of the schema SQLite actually
 * builds after `migrate()`, not of the TypeScript text that builds it. Only tests call this; the
 * runtime keeps the literal SCHEMA_DIGEST in index-db.ts, so there is no load-time cost.
 *
 * What is hashed: per non-shadow, non-sqlite_* table its columns (table_xinfo incl. `hidden`, so
 * generated columns count), wr/strict (table_list), indexes (index_list minus origin 'pk', with
 * index_xinfo key rows; origin 'u' UNIQUE-constraint indexes are hashed WITHOUT their
 * SQLite-assigned name), foreign keys, and the normalized text of partial-index WHERE clauses,
 * CHECK clauses, triggers, views and virtual-table SQL. Not hashed: rootpage, the CREATE SQL of
 * ordinary tables (ALTER rewrites it), user_version, row content.
 */
import { createHash } from 'crypto'
import type Database from 'better-sqlite3'

interface Scan {
  /** Whitespace/comment-normalized text; string literals and quoted identifiers kept verbatim. */
  text: string
  /** For each char of `text`: true when it is inside a quoted region. */
  quoted: boolean[]
}

const CLOSERS: Record<string, string> = { "'": "'", '"': '"', '`': '`', '[': ']' }

/** Strip /* *\/ and -- comments and collapse whitespace, but only OUTSIDE quoted regions. */
function normalize(sql: string): Scan {
  let text = ''
  const quoted: boolean[] = []
  const push = (c: string, q: boolean) => {
    text += c
    quoted.push(q)
  }
  let i = 0
  while (i < sql.length) {
    const c = sql[i]
    const closer = CLOSERS[c]
    if (closer) {
      push(c, true)
      i++
      while (i < sql.length) {
        push(sql[i], true)
        if (sql[i] === closer) {
          // A doubled closer is an escaped literal char ('' "" ``), except for [ ] which has none.
          if (c !== '[' && sql[i + 1] === closer) {
            push(sql[i + 1], true)
            i += 2
            continue
          }
          i++
          break
        }
        i++
      }
      continue
    }
    if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2)
      i = end === -1 ? sql.length : end + 2
      push(' ', false)
      continue
    }
    if (c === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i)
      i = end === -1 ? sql.length : end
      push(' ', false)
      continue
    }
    push(c, false)
    i++
  }
  // Collapse whitespace runs outside quotes, then trim.
  let out = ''
  const outQ: boolean[] = []
  for (let k = 0; k < text.length; k++) {
    if (!quoted[k] && /\s/.test(text[k])) {
      if (out.length === 0 || (out[out.length - 1] === ' ' && !outQ[outQ.length - 1])) continue
      out += ' '
      outQ.push(false)
    } else {
      out += text[k]
      outQ.push(quoted[k])
    }
  }
  while (out.endsWith(' ') && !outQ[outQ.length - 1]) {
    out = out.slice(0, -1)
    outQ.pop()
  }
  return { text: out, quoted: outQ }
}

/** Every `CHECK (...)` clause body, found with a quote-aware paren-balanced scan. */
function extractChecks(s: Scan): string[] {
  const found: string[] = []
  const re = /\bCHECK\s*\(/gi
  const { text, quoted } = s
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (quoted[m.index]) continue
    const open = m.index + m[0].length - 1
    let depth = 0
    for (let k = open; k < text.length; k++) {
      if (quoted[k]) continue
      if (text[k] === '(') depth++
      else if (text[k] === ')' && --depth === 0) {
        found.push(text.slice(open, k + 1))
        re.lastIndex = k
        break
      }
    }
  }
  return found
}

/** The text after the last depth-0, unquoted WHERE of a CREATE INDEX statement, or null. */
function extractWhere(s: Scan): string | null {
  const { text, quoted } = s
  const re = /\bWHERE\b/gi
  let last = -1
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (quoted[m.index]) continue
    let depth = 0
    for (let k = 0; k < m.index; k++) {
      if (quoted[k]) continue
      if (text[k] === '(') depth++
      else if (text[k] === ')') depth--
    }
    if (depth === 0) last = m.index + m[0].length
  }
  return last === -1 ? null : text.slice(last).trim()
}

/** The first parenthesised group (the key list) of a CREATE INDEX statement, or null. */
function extractKeyList(s: Scan): string | null {
  const { text, quoted } = s
  const open = text.split('').findIndex((c, k) => c === '(' && !quoted[k])
  if (open === -1) return null
  let depth = 0
  for (let k = open; k < text.length; k++) {
    if (quoted[k]) continue
    if (text[k] === '(') depth++
    else if (text[k] === ')' && --depth === 0) return text.slice(open, k + 1)
  }
  return null
}

function canon(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canon)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, canon(o[k])]))
  }
  return v
}

interface MasterRow {
  type: string
  name: string
  tbl_name: string
  sql: string | null
}

/** The canonical JSON the digest hashes. Exposed for tests (positive control, shadow absence). */
export function deriveStructuralCanonical(db: Database.Database): string {
  const rows = db.prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name').all() as MasterRow[]
  const sqlOf = (name: string) => rows.find((r) => r.name === name)?.sql ?? ''
  const vts = rows.filter((r) => r.type === 'table' && r.sql && /^CREATE VIRTUAL TABLE/i.test(r.sql)).map((r) => r.name)
  const isShadow = (n: string) => vts.some((v) => n.startsWith(`${v}_`))
  // sqlite_* tables (sqlite_stat1 after ANALYZE, sqlite_sequence) are created by SQLite at runtime, not by our DDL.
  const tables = rows
    .filter((r) => r.type === 'table' && !isShadow(r.name) && !r.name.startsWith('sqlite_'))
    .map((r) => r.name)
    .sort()

  const out: Record<string, unknown> = {}
  for (const t of tables) {
    const q = JSON.stringify(t)
    const isVt = vts.includes(t)
    const entry: Record<string, unknown> = {}
    const tableScan = normalize(sqlOf(t))
    if (isVt) {
      entry.virtualSql = tableScan.text
    } else {
      // hidden is hashed: hidden=1 only occurs in virtual tables (handled above), so the only
      // non-zero values here are 2/3 = GENERATED columns, a real schema change.
      entry.cols = (db.prepare(`PRAGMA main.table_xinfo(${q})`).all() as Array<Record<string, unknown>>).map((c) => ({
        name: c.name, type: c.type, notnull: c.notnull, dflt: c.dflt_value, pk: c.pk, hidden: c.hidden,
      }))
      // WITHOUT ROWID / STRICT change the storage and typing rules and are invisible to table_xinfo.
      // Every PRAGMA below is qualified with main.: an unqualified one resolves a same-named TEMP table first.
      // Observed with the bundled SQLite (3.51.3) and pinned by the temp-table test: PRAGMA main.table_list lists only
      // main's tables (pillar-index-builder-stamp.test.ts); the schema === 'main' filter below is belt-and-braces.
      const opts = (db.prepare(`PRAGMA main.table_list(${q})`).all() as Array<Record<string, unknown>>).find((r) => r.schema === 'main' && r.name === t)
      entry.wr = opts?.wr
      entry.strict = opts?.strict
      entry.checks = extractChecks(tableScan)
      entry.fks = (db.prepare(`PRAGMA main.foreign_key_list(${q})`).all() as Array<Record<string, unknown>>).map((f) => ({
        table: f.table, from: f.from, to: f.to, on_update: f.on_update, on_delete: f.on_delete, match: f.match, seq: f.seq,
      }))
    }
    entry.indexes = (db.prepare(`PRAGMA main.index_list(${q})`).all() as Array<Record<string, unknown>>)
      .filter((i) => i.origin !== 'pk')
      .map((i) => {
        const cols = (db.prepare(`PRAGMA main.index_xinfo(${JSON.stringify(i.name)})`).all() as Array<Record<string, unknown>>)
          .filter((x) => x.key === 1)
          .map((x) => ({ seqno: x.seqno, cid: x.cid, name: x.name, desc: x.desc, coll: x.coll }))
        // origin 'u' (UNIQUE constraint) indexes carry a SQLite-assigned sqlite_autoindex_<table>_<n> name
        // that depends on constraint ORDER in the CREATE text, so it is neither hashed nor sorted on.
        const named = i.origin === 'c'
        // Expression keys (cid -2) have no column name, so the key-list text is the only thing that
        // distinguishes lower(x) from upper(x). The key is ABSENT otherwise so plain indexes hash as before.
        const hasExpr = cols.some((c) => c.cid === -2)
        const expr = hasExpr ? extractKeyList(normalize(sqlOf(String(i.name)))) : undefined
        return {
          sortKey: `${i.origin}:${named ? String(i.name) : JSON.stringify(canon(cols))}`,
          rec: {
            name: named ? i.name : null,
            unique: i.unique,
            origin: i.origin,
            partial: i.partial,
            where: i.partial ? extractWhere(normalize(sqlOf(String(i.name)))) : null,
            cols,
            ...(hasExpr ? { expr } : {}),
          },
        }
      })
      .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0))
      .map((x) => x.rec)
    out[t] = entry
  }
  const extras = rows
    .filter((r) => r.type === 'trigger' || r.type === 'view')
    .map((r) => ({ type: r.type, name: r.name, tbl: r.tbl_name, sql: normalize(r.sql ?? '').text }))
  return JSON.stringify(canon({ tables: out, extras }))
}

/** 31-bit structural digest of the schema `db` currently holds (run `migrate()` first). */
export function deriveStructuralDigest(db: Database.Database): number {
  const hex = createHash('sha256').update(deriveStructuralCanonical(db)).digest('hex')
  return (parseInt(hex.slice(0, 8), 16) >>> 1) || 1
}
