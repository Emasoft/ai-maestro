import { describe, it, expect } from 'vitest'
import { redactSecrets } from '../../lib/redact-secrets.mjs'

describe('redactSecrets (TRDD-X5MVYUTO)', () => {
  it('redacts AID_AUTH=<value>', () => {
    // the value goes, the label stays
    const v = 'x'.repeat(40)
    const out = redactSecrets(`AID_AUTH=${v} next`)
    expect(out).toBe('AID_AUTH=[redacted] next')
  })

  it('redacts aim_tk_ tokens', () => {
    // governance token body is dropped
    const v = 'a1'.repeat(20)
    const out = redactSecrets(`tok aim_tk_${v}`)
    expect(out).not.toContain(v)
    expect(out).toContain('aim_tk_[redacted]')
  })

  it('redacts amp_live_sk_ keys', () => {
    // AMP key body is dropped
    const v = 'b2'.repeat(32)
    const out = redactSecrets(`key=amp_live_sk_${v}`)
    expect(out).not.toContain(v)
    expect(out).toContain('amp_live_sk_[redacted]')
  })

  it('redacts Bearer tokens', () => {
    // case-insensitive scheme, token dropped
    const v = 'c3'.repeat(20)
    const out = redactSecrets(`Authorization: bearer ${v}`)
    expect(out).not.toContain(v)
    expect(out).toContain('Bearer [redacted]')
  })

  it('redacts aim_session cookie values', () => {
    // value stops at the semicolon
    const v = 'd4'.repeat(20)
    const out = redactSecrets(`Cookie: aim_session=${v}; other=1`)
    expect(out).toBe('Cookie: aim_session=[redacted]; other=1')
  })

  it('redacts a multi-line PEM private key block', () => {
    // whole block replaced, surrounding text kept
    const body = 'QUJD'.repeat(10)
    const pem = `-----BEGIN OPENSSH PRIVATE KEY-----\n${body}\n${body}\n-----END OPENSSH PRIVATE KEY-----`
    const out = redactSecrets(`before\n${pem}\nafter`)
    expect(out).toBe('before\n[redacted private key]\nafter')
  })

  it('scrubs an execFile-style failure message', () => {
    // the argv secret is absent from the message
    const v = 'z'.repeat(40)
    const out = redactSecrets(`Command failed: tmux new-session -d -s agent-x -e AID_AUTH=${v} -c /tmp`)
    expect(out).not.toContain(v)
    expect(out).toContain('AID_AUTH=[redacted]')
  })

  it('returns text without secrets unchanged', () => {
    // no false rewrites
    const s = 'Error: ENOENT open /tmp/file\n    at foo (bar.js:1:2)'
    expect(redactSecrets(s)).toBe(s)
  })

  it('accepts a non-string (Error object)', () => {
    // String() coercion happens first
    const v = 'y'.repeat(40)
    const out = redactSecrets(new Error(`boom AID_AUTH=${v}`))
    expect(out).toBe('Error: boom AID_AUTH=[redacted]')
  })
})
