/**
 * TRDD-7KY62GNB step 2.3 — the STRUCTURAL schema digest: a hash of the schema SQLite actually
 * builds after `migrate()`, not of the TypeScript text that builds it. Only tests call this; the
 * runtime keeps the literal SCHEMA_DIGEST in index-db.ts, so there is no load-time cost.
 *
 * What is hashed: per non-shadow table its columns (table_xinfo minus `hidden`; hidden columns
 * skipped, being SQLite-version-sensitive), user indexes (index_list minus pk/autoindex, with
 * index_xinfo key rows), foreign keys, and the normalized text of partial-index WHERE clauses,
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
  const tables = rows.filter((r) => r.type === 'table' && !isShadow(r.name)).map((r) => r.name).sort()

  const out: Record<string, unknown> = {}
  for (const t of tables) {
    const q = JSON.stringify(t)
    const isVt = vts.includes(t)
    const entry: Record<string, unknown> = {}
    const tableScan = normalize(sqlOf(t))
    if (isVt) {
      entry.virtualSql = tableScan.text
    } else {
      entry.cols = (db.prepare(`PRAGMA table_xinfo(${q})`).all() as Array<Record<string, unknown>>)
        .filter((c) => c.hidden === 0)
        .map((c) => ({ name: c.name, type: c.type, notnull: c.notnull, dflt: c.dflt_value, pk: c.pk }))
      entry.checks = extractChecks(tableScan)
      entry.fks = (db.prepare(`PRAGMA foreign_key_list(${q})`).all() as Array<Record<string, unknown>>).map((f) => ({
        table: f.table, from: f.from, to: f.to, on_update: f.on_update, on_delete: f.on_delete, match: f.match, seq: f.seq,
      }))
    }
    entry.indexes = (db.prepare(`PRAGMA index_list(${q})`).all() as Array<Record<string, unknown>>)
      .filter((i) => i.origin !== 'pk' && !String(i.name).startsWith('sqlite_autoindex_'))
      .sort((a, b) => (String(a.name) < String(b.name) ? -1 : 1))
      .map((i) => ({
        name: i.name,
        unique: i.unique,
        origin: i.origin,
        partial: i.partial,
        where: i.partial ? extractWhere(normalize(sqlOf(String(i.name)))) : null,
        cols: (db.prepare(`PRAGMA index_xinfo(${JSON.stringify(i.name)})`).all() as Array<Record<string, unknown>>)
          .filter((x) => x.key === 1)
          .map((x) => ({ seqno: x.seqno, cid: x.cid, name: x.name, desc: x.desc, coll: x.coll })),
      }))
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
