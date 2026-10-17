import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { NextRequest } from 'next/server'

/**
 * `POST /api/auth/login` — malformed JSON body (TRDD-X5MVYUTO, census G-B1).
 *
 * A JSON.parse error message quotes part of the body, which on this route is
 * the password, so the route must answer 400 without logging that message.
 * `$HOME` is stubbed before any import because governance computes its file
 * path at module load.
 */

// V8 quotes only a short window of the body in its SyntaxError, so a leak shows as a run of the secret, not all of it.
const FAKE_SECRET = 'p' + 'x'.repeat(30)
const LEAKED_FRAGMENT = 'x'.repeat(8)

function makeRawReq(rawBody: string): NextRequest {
  return new NextRequest('http://localhost/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: rawBody,
  })
}

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'aim-login-malformed-'))
  vi.stubEnv('HOME', dir)
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  rmSync(dir, { recursive: true, force: true })
})

async function loadRoute() {
  return (await import('@/app/api/auth/login/route')).POST
}

describe('POST /api/auth/login — malformed JSON body', () => {
  it('an unparseable body returns 400 "Invalid JSON body"', async () => {
    const POST = await loadRoute()

    const res = await POST(makeRawReq(`{"password":${FAKE_SECRET}`))

    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('Invalid JSON body')
  })

  it('an unparseable body never writes any part of it to the console', async () => {
    const spies = [
      vi.spyOn(console, 'error').mockImplementation(() => {}),
      vi.spyOn(console, 'warn').mockImplementation(() => {}),
      vi.spyOn(console, 'log').mockImplementation(() => {}),
    ]
    const POST = await loadRoute()

    await POST(makeRawReq(`{"password":${FAKE_SECRET}`))

    // Primary check: the malformed path returns before any logging, so nothing is written at all.
    // The fragment checks below are secondary because V8's quoted window can change across Node versions.
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()

    const logged = spies.flatMap((s) => s.mock.calls.map((c) => c.map(String).join(' ')))
    expect(logged.some((line) => line.includes(LEAKED_FRAGMENT))).toBe(false)
    expect(logged.some((line) => line.includes(FAKE_SECRET))).toBe(false)
  })

  it('positive control: a well-formed body with a wrong password reaches the 401 path', async () => {
    const POST = await loadRoute()

    const res = await POST(makeRawReq(JSON.stringify({ password: FAKE_SECRET })))

    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe('Invalid password')
  })
})
