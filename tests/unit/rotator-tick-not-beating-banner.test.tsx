// @vitest-environment jsdom
/**
 * RotatorTickNotBeatingBanner (TRDD-XQ0E1EZ0) — the SEPARATE banner for "the rotator is armed
 * but not beating". Renders ONLY on `tickArmed && tickNextAction === null`; silent otherwise.
 *
 * The signal exists because RotatorReauthBanner cannot separate armed-but-dead from never-armed
 * (both arrive as `tickNextAction: null` — TRDD-CVQJNW3A's residue named this mechanism). This
 * component is the other half of that separation: null + armed is an alarm HERE, never there.
 *
 * NEUTERS, RUN 2026-10-09 (all three MEASURED, output pasted not retyped):
 *
 *   (a) drop the `status?.tickArmed &&` conjunct (render on null nextAction alone)
 *       → 2 red (cases 2, 6 — never-armed and missing-field), 4 pass. The component degrades
 *         into an alarm on every never-armed install — exactly the failure the conjunct exists
 *         to prevent. The never-armed and missing-field shapes are what hold it in place.
 *
 *   (b) drop the `tickNextAction === null` conjunct (render on tickArmed alone)
 *       → 2 red (cases 3, 5 — armed+healthy and armed+reauth-needed), 4 pass. A beating tick
 *         would carry a permanent false banner. The two ARMED-with-verdict cases are what hold
 *         it in place; case 1 (armed+null) passes through it, as it must.
 *
 *   (c) delete the `if (!response.ok) return` guard
 *       → 1 red (case 4, whose fixture body WOULD render the alarm behind ok:false — the
 *         same load-bearing-fixture discipline as rotator-reauth-banner.test.tsx case 4).
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import RotatorTickNotBeatingBanner from '@/components/RotatorTickNotBeatingBanner'

const HEADLINE = 'OAuth rotator is armed but not beating'

const okJson = (data: unknown) => ({ ok: true, json: async () => data })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('RotatorTickNotBeatingBanner', () => {
  it('armed + null verdict: renders the alarm — the combination this banner exists for', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okJson({ tickNextAction: null, tickArmed: true })))

    render(<RotatorTickNotBeatingBanner />)

    expect(await screen.findByText(HEADLINE)).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('never-armed (tickArmed false) + null verdict: SILENT — the R16 default must not alarm', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okJson({ tickNextAction: null, tickArmed: false })))

    const { container } = render(<RotatorTickNotBeatingBanner />)

    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled())
    expect(container.textContent).toBe('')
    expect(screen.queryByText(HEADLINE)).toBeNull()
  })

  it('armed + healthy verdict: SILENT — the tick is beating and deciding', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okJson({ tickNextAction: 'rotating', tickArmed: true })))

    const { container } = render(<RotatorTickNotBeatingBanner />)

    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled())
    expect(container.textContent).toBe('')
    expect(screen.queryByText(HEADLINE)).toBeNull()
  })

  it('non-ok response: SILENT even when the body would otherwise render', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 403,
        json: async () => ({ tickNextAction: null, tickArmed: true }),
      }))
    )

    const { container } = render(<RotatorTickNotBeatingBanner />)

    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled())
    expect(container.textContent).toBe('')
    expect(screen.queryByText(HEADLINE)).toBeNull()
  })

  it('reauth-needed while armed: SILENT — the sibling banner owns that verdict, no double alarm', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => okJson({ tickNextAction: 'reauth-needed', tickArmed: true }))
    )

    const { container } = render(<RotatorTickNotBeatingBanner />)

    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled())
    expect(container.textContent).toBe('')
    expect(screen.queryByText(HEADLINE)).toBeNull()
  })

  it('missing tickArmed field (pre-deploy client against post-deploy route): SILENT, not alarmed', async () => {
    // A stale client sees a body without `tickArmed` — undefined, which must not satisfy the
    // truthiness check and fire the alarm on a route that may simply be older than the UI.
    vi.stubGlobal('fetch', vi.fn(async () => okJson({ tickNextAction: null })))

    const { container } = render(<RotatorTickNotBeatingBanner />)

    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled())
    expect(container.textContent).toBe('')
    expect(screen.queryByText(HEADLINE)).toBeNull()
  })
})
