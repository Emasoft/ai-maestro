/**
 * The archivable-state set lives in a pure module so the standalone trddgrep CLI can
 * import it without the harness closure. These tests pin three things: the set's
 * members, that the route-side export is the SAME object (one definition), and that
 * trddgrep's archive verb loads trdd-authz only inside the verified-agent branch.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { ARCHIVABLE_STATES } from '@/lib/trdd-archivable-states'
import { ARCHIVABLE_STATES as AUTHZ_ARCHIVABLE_STATES } from '@/lib/trdd-authz'

describe('trdd-archivable-states', () => {
  it('(a) the archivable set is exactly completed, cancelled and superseded', () => {
    expect([...ARCHIVABLE_STATES].sort()).toEqual(['cancelled', 'completed', 'superseded'])
  })

  it('(b) trdd-authz re-exports the SAME set object, not a copy', () => {
    expect(AUTHZ_ARCHIVABLE_STATES).toBe(ARCHIVABLE_STATES)
  })

  it('(c) trddgrep imports trdd-authz only after the verified-aid branch opens', () => {
    const lines = readFileSync(new URL('../../scripts/trddgrep.mjs', import.meta.url), 'utf8').split('\n')
    const importIdx = lines.findIndex((l) => l.includes("import('../lib/trdd-authz.ts')"))
    const aidIdx = lines.findIndex((l) => l.includes("if (who.source === 'aid')"))
    // Positive control: both needles were found, so the ordering check below is not vacuous.
    expect(importIdx).toBeGreaterThanOrEqual(0)
    expect(aidIdx).toBeGreaterThanOrEqual(0)
    expect(lines.filter((l) => l.includes("import('../lib/trdd-authz.ts')"))).toHaveLength(1)
    expect(importIdx).toBeGreaterThan(aidIdx)
  })
})
