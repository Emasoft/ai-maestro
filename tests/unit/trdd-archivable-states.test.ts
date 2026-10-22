/**
 * The archivable-state set lives in a pure module so the standalone trddgrep CLI can
 * import it without the harness closure. These tests pin four things: the set's
 * members, that the route-side export is the SAME object (one definition), that
 * trddgrep's archive verb loads trdd-verb-decision only inside the verified-agent branch,
 * and that the route-side decideTrddVerb is the SAME function (re-export identity).
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { ARCHIVABLE_STATES } from '@/lib/trdd-archivable-states'
import { ARCHIVABLE_STATES as AUTHZ_ARCHIVABLE_STATES } from '@/lib/trdd-authz'
import { decideTrddVerb as authzDecide } from '@/lib/trdd-authz'
import { decideTrddVerb as verbDecide } from '@/lib/trdd-verb-decision'

describe('trdd-archivable-states', () => {
  it('(a) the archivable set is exactly completed, cancelled and superseded', () => {
    expect([...ARCHIVABLE_STATES].sort()).toEqual(['cancelled', 'completed', 'superseded'])
  })

  it('(b) trdd-authz re-exports the SAME set object, not a copy', () => {
    expect(AUTHZ_ARCHIVABLE_STATES).toBe(ARCHIVABLE_STATES)
  })

  it('(c) trddgrep imports trdd-verb-decision only after the verified-aid branch opens', () => {
    const lines = readFileSync(new URL('../../scripts/trddgrep.mjs', import.meta.url), 'utf8').split('\n')
    const importIdx = lines.findIndex((l) => l.includes("import('../lib/trdd-verb-decision.ts')"))
    const aidIdx = lines.findIndex((l) => l.includes("if (who.source === 'aid')"))
    // Positive control: both needles were found, so the ordering check below is not vacuous.
    expect(importIdx).toBeGreaterThanOrEqual(0)
    expect(aidIdx).toBeGreaterThanOrEqual(0)
    expect(lines.filter((l) => l.includes("import('../lib/trdd-verb-decision.ts')"))).toHaveLength(1)
    // Proves only "after the if line", not "inside the branch".
    expect(importIdx).toBeGreaterThan(aidIdx)

    // WHY: the old needle's toHaveLength(1) on trdd-authz also caught an early or second
    // import of it; this keeps that guarantee after the split, for every import form.
    // [^`'"\n] keeps the match on one line: an apostrophe in prose ("trdd-authz.ts's own") must not pair with a quote lines away.
    const AUTHZ_RE = /[`'"][^`'"\n]*\btrdd-authz(\.[cm]?[jt]s)?[`'"]/
    expect(AUTHZ_RE.test("import('../lib/trdd-authz.ts')")).toBe(true)
    expect(AUTHZ_RE.test("from '../lib/trdd-authz'")).toBe(true)
    expect(AUTHZ_RE.test('import(`../lib/trdd-authz.ts`)')).toBe(true)
    expect(AUTHZ_RE.test("import('../lib/trdd-authz.js')")).toBe(true)
    expect(AUTHZ_RE.test("path.join(dir, 'trdd-authz.ts')")).toBe(true)
    expect(lines.join('\n')).not.toMatch(AUTHZ_RE)
  })

  it('(d) the route path re-exports decideTrddVerb from trdd-verb-decision, not a copy', () => {
    expect(authzDecide).toBe(verbDecide)
  })
})
