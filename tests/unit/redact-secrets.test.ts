import { describe, it, expect } from 'vitest'
import util from 'node:util'
import { redactSecrets, renderRedacted, formatCrashEntry } from '../../lib/redact-secrets.mjs'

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

  it('redacts a Claude OAuth access token (sk-ant-oat01-)', () => {
    // access-token body is dropped
    const v = 'a'.repeat(40)
    const out = redactSecrets('tok sk-ant-oat01-' + v + ' end')
    expect(out).toBe('tok sk-ant-[redacted] end')
  })

  it('redacts a Claude OAuth refresh token (sk-ant-ort01-)', () => {
    // refresh-token body is dropped
    const v = 'b'.repeat(40)
    const out = redactSecrets('tok sk-ant-ort01-' + v + ' end')
    expect(out).toBe('tok sk-ant-[redacted] end')
  })

  it('redacts a Claude key with a multi-letter kind word (sk-ant-admin01-)', () => {
    // a kind word longer than four letters is still a key
    const out = redactSecrets('tok sk-ant-admin01-' + 'c'.repeat(40) + ' end')
    expect(out).toBe('tok sk-ant-[redacted] end')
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

  it('renderRedacted returns the fixed fallback when render throws', () => {
    // the scrub must not be able to kill the crash handler
    const out = renderRedacted('x', () => {
      throw new Error('hostile')
    })
    expect(out).toBe('[CRASH-GUARD] value could not be rendered')
  })

  it('renderRedacted returns the redacted render otherwise', () => {
    // normal path scrubs the rendered text
    const v = 'q'.repeat(40)
    const out = renderRedacted(v, (x: string) => `cmd AID_AUTH=${x}`)
    expect(out).toBe('cmd AID_AUTH=[redacted]')
  })

  it('renderRedacted survives util.inspect throwing (custom inspect that throws)', () => {
    // a [util.inspect.custom] that throws makes util.inspect throw, so the catch path is exercised
    const hostile = {
      [util.inspect.custom]() {
        throw new Error('custom inspect')
      }
    }
    // positive control: the input really makes util.inspect throw
    expect(() => util.inspect(hostile)).toThrow()
    expect(renderRedacted(hostile, util.inspect)).toBe('[CRASH-GUARD] value could not be rendered')
  })

  it('redacts the util.inspect single-quote form AID_AUTH: \'<value>\'', () => {
    // key/value form with single quotes
    const v = 'k'.repeat(40)
    expect(redactSecrets(`{ AID_AUTH: '${v}' }`)).toBe("{ AID_AUTH: '[redacted]' }")
  })

  it('redacts the double-quote form AID_AUTH: "<value>"', () => {
    // key/value form with double quotes
    const v = 'k'.repeat(40)
    expect(redactSecrets(`{ AID_AUTH: "${v}" }`)).toBe('{ AID_AUTH: "[redacted]" }')
  })

  it('redacts the JSON form "AID_AUTH":"<value>"', () => {
    // JSON.stringify output, with and without spaces around the colon
    const v = 'j'.repeat(40)
    expect(redactSecrets(`{"AID_AUTH":"${v}"}`)).toBe('{"AID_AUTH":"[redacted]"}')
    expect(redactSecrets(`{"AID_AUTH" : "${v}"}`)).toBe('{"AID_AUTH":"[redacted]"}')
  })

  it('redacts the backtick form AID_AUTH: `<value>`', () => {
    // util.inspect uses backticks when the value contains both quote kinds
    const v = 'b'.repeat(20) + `'"` + 'b'.repeat(20)
    expect(redactSecrets(`{ AID_AUTH: \`${v}\` }`)).toBe('{ AID_AUTH: `[redacted]` }')
  })

  it('renderRedacted survives a null-prototype object whose coercion throws', () => {
    // template coercion of Object.create(null) throws, so the fallback path is taken
    // positive control: the input really makes coercion throw
    expect(() => `${Object.create(null)}`).toThrow()
    expect(renderRedacted(Object.create(null), (e: unknown) => `${e}`)).toBe(
      '[CRASH-GUARD] value could not be rendered'
    )
  })

  it('formatCrashEntry builds header, redacted value and the blank-line separator', () => {
    // success path: exact entry text
    const v = 'm'.repeat(40)
    const out = formatCrashEntry('[T] Unhandled rejection:', new Error(`boom AID_AUTH=${v}`))
    const firstFrameFree = out.split('\n    at ')[0]
    expect(firstFrameFree).toBe('[T] Unhandled rejection:\nError: boom AID_AUTH=[redacted]')
    expect(out.endsWith('\n\n')).toBe(true)
    expect(out).not.toContain(v)
    expect(formatCrashEntry('[T] x:', 'plain AID_AUTH=' + v)).toBe('[T] x:\nplain AID_AUTH=[redacted]\n\n')
  })

  it('formatCrashEntry keeps header and separator when the value cannot be rendered', () => {
    // a throwing toString with no stack must not take the header down with it
    const hostile = {
      toString() {
        throw new Error('x')
      }
    }
    const out = formatCrashEntry('[T] Uncaught exception (uncaughtException):', hostile)
    expect(out.startsWith('[T] Uncaught exception (uncaughtException):\n')).toBe(true)
    expect(out).toContain('[CRASH-GUARD] value could not be rendered')
    expect(out.endsWith('\n\n')).toBe(true)
  })
})
