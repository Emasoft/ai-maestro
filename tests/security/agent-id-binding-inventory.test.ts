/**
 * TRDD-91TLL7DW — GENERATED inventory of every Next route handler and headless route-table entry
 * that takes an agent or session id from the request: id source, caller check, binding, verdict.
 *
 * The snapshot file next to this test is generated. Update it with `vitest run <this file> -u`
 * only AFTER reading the diff: a changed row means a handler was added, removed, or its binding
 * or caller check changed, and that deserves a deliberate look. The verdict column comes from the
 * REVIEWED_UNBOUND ledgers in tests/helpers/agent-id-binding-scan.ts (the same scan the ledger
 * test uses), so nothing is maintained twice and the inventory cannot drift from the coverage test.
 *
 * callerCheck 'none' means the HANDLER makes no authentication call. In headless mode every /api/* request
 * outside HEADLESS_AUTH_WHITELIST is already credential-validated by the router's semantic gate (TRDD-8Q5EVGV1)
 * before the handler runs; full mode has no such gate (TRDD-8J8J174D), so a full-mode 'none' row is genuinely
 * reachable with any credential-shaped header.
 */
import { describe, it, expect } from 'vitest'
import { nextHandlers, headlessHandlers } from '../helpers/agent-id-binding-scan'

describe('TRDD-91TLL7DW — agent-id binding inventory', () => {
  it('matches the generated inventory snapshot', async () => {
    /** One line per handler: mode | key | idSource | callerCheck | binding | verdict */
    const rows = [...nextHandlers(), ...headlessHandlers()].sort(
      (a, b) => (a.mode < b.mode ? -1 : a.mode > b.mode ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    )
    expect(
      rows.filter(r => r.verdict === 'UNLEDGERED').map(r => r.key),
      'an unbound handler is missing from the reviewed ledger',
    ).toEqual([])
    const text =
      rows
        .map(h => [h.mode, h.key, h.idSource, h.callerCheck, h.binding ?? '-', h.verdict].join(' | '))
        .join('\n') + '\n'
    await expect(text).toMatchFileSnapshot('./agent-id-binding-inventory.snap.txt')
  })
})
