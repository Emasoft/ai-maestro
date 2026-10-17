import { describe, it, expect, vi, afterEach } from 'vitest'

/**
 * `POST /api/v1/auth/token` — malformed JSON body (TRDD-X5MVYUTO).
 *
 * A JSON.parse error message quotes part of the body, so the route must answer
 * 400 without logging anything on that path. Collaborators are stubbed because
 * the malformed path returns before any of them is reached.
 */

vi.mock('@/lib/rate-limit', () => ({
  checkAndRecordAttempt: () => ({ allowed: true }),
  resetRateLimit: () => {},
}))
vi.mock('@/lib/aid-token', () => ({
  verifyNonceProofWithPublicKeyHex: () => ({ valid: false }),
  issueGovernanceToken: async () => ({}),
}))
vi.mock('@/lib/aid-nonce', () => ({ consumeNonce: () => ({ ok: true }) }))
vi.mock('@/lib/amp-keys', () => ({ loadKeyPair: () => null }))
vi.mock('@/lib/team-registry', () => ({ loadTeams: () => [] }))

const FAKE_SECRET = 'p' + 'x'.repeat(30)

function makeRawReq(rawBody: string): Request {
  return new Request('http://localhost/api/v1/auth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: rawBody,
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/v1/auth/token — malformed JSON body', () => {
  it('an unparseable body returns 400 invalid_request', async () => {
    const { POST } = await import('@/app/api/v1/auth/token/route')

    const res = await POST(makeRawReq(`{"proof":${FAKE_SECRET}`))

    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('invalid_request')
    expect(json.message).toBe('Request body must be valid JSON')
  })

  it('an unparseable body writes nothing to the console', async () => {
    const spies = [
      vi.spyOn(console, 'error').mockImplementation(() => {}),
      vi.spyOn(console, 'warn').mockImplementation(() => {}),
      vi.spyOn(console, 'log').mockImplementation(() => {}),
    ]
    const { POST } = await import('@/app/api/v1/auth/token/route')

    await POST(makeRawReq(`{"proof":${FAKE_SECRET}`))

    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
