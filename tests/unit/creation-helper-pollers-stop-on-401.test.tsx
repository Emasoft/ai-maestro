// @vitest-environment jsdom
/**
 * TRDD-8J8J174D — toml-preview is owner-only (enforceSystemOwner), and every 401 it
 * answers counts toward the kill-switch lockdown (20 consecutive failures). The two
 * 5 s pollers must therefore STOP on 401/403 instead of polling an expired session
 * into a system-wide lockdown. Control: a 200 keeps polling.
 */
import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'
import HaephestosEmbeddedView from '@/components/HaephestosEmbeddedView'
import type { Agent } from '@/types/agent'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/TerminalView', () => ({ default: () => null }))
vi.mock('@/components/HaephestosLeftPanel', () => ({ default: () => null }))
// Haephestos embeds the panel, which polls the same route: stub it there so the
// signal poller's call count is its own. The panel test imports the real module.
vi.mock('@/components/TomlPreviewPanel', () => ({ default: () => null }))

const agent = { id: 'haephestos', name: 'haephestos', session: { status: 'online' } } as unknown as Agent

describe('creation-helper pollers stop on 401/403 (TRDD-8J8J174D)', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const tomlCalls = (needle: string) =>
    fetchMock.mock.calls.filter(c => String(c[0]).includes('/toml-preview') && String(c[0]).includes(needle)).length
  const respond = (status: number) => (url: string) =>
    Promise.resolve(
      String(url).includes('/toml-preview')
        ? ({ ok: status === 200, status, json: async () => ({ exists: false, content: '' }) } as Response)
        : ({ ok: true, status: 200, json: async () => ({}) } as Response),
    )

  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  for (const status of [401, 403]) {
    it(`HaephestosEmbeddedView signal poller issues no further polls after ${status}`, async () => {
      fetchMock.mockImplementation(respond(status))
      render(React.createElement(HaephestosEmbeddedView, { agent }))
      await act(async () => { await vi.advanceTimersByTimeAsync(5_000) })
      expect(tomlCalls('creation-signal')).toBe(1)
      await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
      expect(tomlCalls('creation-signal')).toBe(1)
    })
  }

  it('HaephestosEmbeddedView signal poller keeps polling on 200 (control)', async () => {
    fetchMock.mockImplementation(respond(200))
    render(React.createElement(HaephestosEmbeddedView, { agent }))
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(tomlCalls('creation-signal')).toBeGreaterThan(3)
  })

  describe('TomlPreviewPanel', () => {
    const load = async () => (await vi.importActual<typeof import('@/components/TomlPreviewPanel')>('@/components/TomlPreviewPanel')).default

    for (const status of [401, 403]) {
      it(`issues no further toml-preview polls after ${status}`, async () => {
        const Panel = await load()
        fetchMock.mockImplementation(respond(status))
        render(React.createElement(Panel, { tomlPath: '/x/profile.toml' }))
        await act(async () => { await vi.advanceTimersByTimeAsync(0) })
        expect(tomlCalls('profile.toml')).toBe(1)
        await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
        expect(tomlCalls('profile.toml')).toBe(1)
      })
    }

    it('keeps polling on 200 with exists:false (control)', async () => {
      const Panel = await load()
      fetchMock.mockImplementation(respond(200))
      render(React.createElement(Panel, { tomlPath: '/x/profile.toml' }))
      await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
      expect(tomlCalls('profile.toml')).toBeGreaterThan(3)
    })
  })
})
