// @vitest-environment jsdom
/**
 * ChatView send refusal (TRDD-TJRFVZRC): a 409 agent_not_ready from POST /chat must stay visible
 * (not erased by the next poll, which clears `error` at its start) and must restore the typed text.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, waitFor, cleanup, fireEvent, act } from '@testing-library/react'
import ChatView from '@/components/ChatView'
import type { Agent } from '@/types/agent'

const REFUSAL = "agent_not_ready: the agent's client is not running"

describe('ChatView send refusal', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ success: false, error: REFUSAL }), { status: 409 })
      }
      return new Response(JSON.stringify({ success: true, messages: [] }), { status: 200 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('keeps the refusal and the typed text after the next poll', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    render(<ChatView agent={{ id: 'a1' } as Agent} isActive />)
    const box = (await screen.findByRole('textbox')) as HTMLTextAreaElement
    fireEvent.change(box, { target: { value: 'hello' } })
    await act(async () => { fireEvent.keyDown(box, { key: 'Enter' }) })
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    const get = globalThis.fetch as ReturnType<typeof vi.fn>
    const before = get.mock.calls.filter(c => c[1]?.method !== 'POST').length
    await act(async () => { vi.advanceTimersByTime(2000) })
    await waitFor(() => expect(get.mock.calls.filter(c => c[1]?.method !== 'POST').length).toBeGreaterThan(before))
    // let the poll's response be consumed and React flush, so a poll that cleared the notice would already show
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(screen.getByText(REFUSAL)).toBeTruthy()
    expect(box.value).toBe('hello')
  })
  // The API returns a capped window, so on a long thread the count never grows: the new message replaces the oldest.
  // Timestamps differ because ChatView only re-renders a poll whose length or last timestamp changed.
  it('drops the refusal when a capped window shifts to a new last message', async () => {
    const msg = (uuid: string, timestamp: string, text: string) => ({ type: 'assistant', uuid, timestamp, message: { content: text } })
    let polled: unknown[] = [msg('m1', '2026-01-01T00:00:00Z', 'first reply')]
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ success: false, error: REFUSAL }), { status: 409 })
      }
      return new Response(JSON.stringify({ success: true, messages: polled }), { status: 200 })
    }))
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    render(<ChatView agent={{ id: 'a1' } as Agent} isActive />)
    const box = (await screen.findByRole('textbox')) as HTMLTextAreaElement
    await waitFor(() => expect(screen.getByText('first reply')).toBeTruthy())
    fireEvent.change(box, { target: { value: 'hello' } })
    await act(async () => { fireEvent.keyDown(box, { key: 'Enter' }) })
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    polled = [msg('m2', '2026-01-01T00:00:05Z', 'second reply')]
    await act(async () => { vi.advanceTimersByTime(2000) })
    await waitFor(() => expect(screen.getByText('second reply')).toBeTruthy())
    expect(screen.queryByText(REFUSAL)).toBeNull()
  })
})
