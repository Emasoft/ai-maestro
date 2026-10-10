// @vitest-environment jsdom
/**
 * MobileChatView send refusal (TRDD-TJRFVZRC): a 409 agent_not_ready from POST /chat must stay
 * visible (not erased by the next successful message poll) and must restore the typed text.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, waitFor, cleanup, fireEvent, act } from '@testing-library/react'
import MobileChatView from '@/components/MobileChatView'

const REFUSAL = "agent_not_ready: the agent's client is not running"
// the message list the mocked poll returns; a test sets it to simulate a new message arriving
let pollMessages: unknown[] = []

describe('MobileChatView send refusal', () => {
  beforeEach(() => {
    pollMessages = []
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ success: false, error: REFUSAL }), { status: 409 })
      }
      return new Response(JSON.stringify({ success: true, messages: pollMessages }), { status: 200 })
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  async function sendRefused() {
    render(<MobileChatView agentId="a1" agentName="Agent" />)
    const box = (await screen.findByRole('textbox')) as HTMLTextAreaElement
    fireEvent.change(box, { target: { value: 'hello' } })
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter' })
    })
    return box
  }

  it('shows the server refusal and restores the typed text', async () => {
    const box = await sendRefused()
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    expect(box.value).toBe('hello')
  })

  async function pollNow() {
    await act(async () => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
  }

  // The API returns a capped window, so on a long thread the count never grows: the new message replaces the oldest.
  it('drops the refusal when a capped window shifts to a new last message', async () => {
    pollMessages = [{ type: 'assistant', uuid: 'm1', message: { role: 'assistant', content: 'first reply' } }]
    await sendRefused()
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    expect(screen.getByText('first reply')).toBeTruthy()
    pollMessages = [{ type: 'assistant', uuid: 'm2', message: { role: 'assistant', content: 'second reply' } }]
    await pollNow()
    await waitFor(() => expect(screen.getByText('second reply')).toBeTruthy())
    expect(screen.queryByText(REFUSAL)).toBeNull()
  })

  it('keeps the refusal when the poll returns the same last message again', async () => {
    pollMessages = [{ type: 'assistant', uuid: 'm1', message: { role: 'assistant', content: 'first reply' } }]
    await sendRefused()
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    pollMessages = [{ type: 'assistant', uuid: 'm1', message: { role: 'assistant', content: 'first reply' } }]
    await pollNow()
    expect(screen.getByText('first reply')).toBeTruthy()
    expect(screen.getByText(REFUSAL)).toBeTruthy()
  })
  it('keeps the refusal after a successful message poll', async () => {
    await sendRefused()
    await waitFor(() => expect(screen.getByText(REFUSAL)).toBeTruthy())
    const get = (globalThis.fetch as ReturnType<typeof vi.fn>)
    const before = get.mock.calls.filter(c => c[1]?.method !== 'POST').length
    // the 500 ms burst poll after a refusal never runs; force a visibility-triggered poll instead
    await act(async () => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(get.mock.calls.filter(c => c[1]?.method !== 'POST').length).toBeGreaterThan(before))
    // let the poll's response be consumed and React flush its state updates, so a poll that wrongly used setError would already have replaced the notice
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(screen.getByText(REFUSAL)).toBeTruthy()
  })
})
