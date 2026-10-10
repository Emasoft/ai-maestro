/**
 * Unit tests for lib/security-config.ts — SUDO-03 sessionAuth TTL clamp.
 *
 * A tampered encrypted config (or a crafted PATCH body) must not be able to
 * push sudoTokenTtlSeconds / sessionTtlDays out of their safe ranges. The
 * clamp runs on the DECRYPT path (defense-in-depth alongside the PATCH Zod
 * schema), so we round-trip a tampered config through save → unlock and assert
 * the loaded values are clamped.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import fs from 'fs'

// security-config.ts computes CONFIG_PATH = join(getStateDir(), 'security-config.enc')
// at module-load time, so getStateDir MUST be mocked before the import below.
// vi.mock is hoisted above module init, so the tmp dir is created inside
// vi.hoisted (which runs before the hoisted mock factory).
const { TMP_DIR } = vi.hoisted(() => {
  const osMod = require('os') as typeof import('os')
  const pathMod = require('path') as typeof import('path')
  const fsMod = require('fs') as typeof import('fs')
  return { TMP_DIR: fsMod.mkdtempSync(pathMod.join(osMod.tmpdir(), 'aim-secconf-')) }
})
vi.mock('@/lib/ecosystem-constants', () => ({
  getStateDir: () => TMP_DIR,
}))

// The real emitter signs into the host ledger; the fallback record is asserted at that seam.
const { mockEmit } = vi.hoisted(() => ({ mockEmit: vi.fn() }))
vi.mock('@/lib/ledger-emit', () => ({
  emitAgentOp: (...a: unknown[]) => mockEmit(...a),
}))

import {
  unlockSecurityConfig,
  saveSecurityConfig,
  loadSecurityConfig,
  lockSecurityConfig,
  resetSecurityConfigCache,
  getSecurityDefaults,
} from '@/lib/security-config'

const PASSWORD = 'test-governance-password'

afterAll(() => {
  try {
    fs.rmSync(TMP_DIR, { recursive: true, force: true })
  } catch {
    /* best effort */
  }
})

beforeAll(() => {
  // Establish an unlocked baseline so saveSecurityConfig can encrypt with PASSWORD.
  unlockSecurityConfig(PASSWORD)
})

describe('clampConfig — sessionAuth (SUDO-03)', () => {
  it('clamps sudoTokenTtlSeconds=99999 down to 600 on load', () => {
    const tampered = getSecurityDefaults()
    tampered.sessionAuth.sudoTokenTtlSeconds = 99999
    saveSecurityConfig(tampered, PASSWORD)

    // Force a real decrypt-from-disk: clear caches then unlock again.
    lockSecurityConfig()
    resetSecurityConfigCache()
    const ok = unlockSecurityConfig(PASSWORD)
    expect(ok).toBe(true)
    expect(loadSecurityConfig().sessionAuth.sudoTokenTtlSeconds).toBe(600)
  })

  it('clamps sudoTokenTtlSeconds=1 up to 10 on load', () => {
    const tampered = getSecurityDefaults()
    tampered.sessionAuth.sudoTokenTtlSeconds = 1
    saveSecurityConfig(tampered, PASSWORD)

    lockSecurityConfig()
    resetSecurityConfigCache()
    expect(unlockSecurityConfig(PASSWORD)).toBe(true)
    expect(loadSecurityConfig().sessionAuth.sudoTokenTtlSeconds).toBe(10)
  })

  it('clamps sessionTtlDays out-of-range values into [1, 90]', () => {
    const tooBig = getSecurityDefaults()
    tooBig.sessionAuth.sessionTtlDays = 9999
    saveSecurityConfig(tooBig, PASSWORD)
    lockSecurityConfig()
    resetSecurityConfigCache()
    unlockSecurityConfig(PASSWORD)
    expect(loadSecurityConfig().sessionAuth.sessionTtlDays).toBe(90)

    const tooSmall = getSecurityDefaults()
    tooSmall.sessionAuth.sessionTtlDays = 0
    saveSecurityConfig(tooSmall, PASSWORD)
    lockSecurityConfig()
    resetSecurityConfigCache()
    unlockSecurityConfig(PASSWORD)
    expect(loadSecurityConfig().sessionAuth.sessionTtlDays).toBe(1)
  })

  it('leaves an in-range sudoTokenTtlSeconds untouched', () => {
    const sane = getSecurityDefaults()
    sane.sessionAuth.sudoTokenTtlSeconds = 120
    saveSecurityConfig(sane, PASSWORD)
    lockSecurityConfig()
    resetSecurityConfigCache()
    unlockSecurityConfig(PASSWORD)
    expect(loadSecurityConfig().sessionAuth.sudoTokenTtlSeconds).toBe(120)
  })
})

describe('clampConfig — non-finite-number values fall back to the default', () => {
  const reload = (mutate: (cfg: Record<string, Record<string, unknown>>) => void) => {
    const cfg = getSecurityDefaults() as unknown as Record<string, Record<string, unknown>>
    mutate(cfg)
    saveSecurityConfig(cfg as never, PASSWORD)
    lockSecurityConfig()
    resetSecurityConfigCache()
    expect(unlockSecurityConfig(PASSWORD)).toBe(true)
    return loadSecurityConfig()
  }

  // NaN and Infinity serialise to null in JSON, so they reach the loader as null.
  for (const bad of ['7', 'abc', null, NaN, Infinity, -Infinity, {}, true]) {
    it(`sessionTtlDays=${String(bad)} loads as the default 7`, () => {
      expect(reload(c => { c.sessionAuth.sessionTtlDays = bad }).sessionAuth.sessionTtlDays).toBe(7)
    })
  }

  it('sudoTokenTtlSeconds and other clamped numerics get the same treatment', () => {
    const cfg = reload(c => {
      c.sessionAuth.sudoTokenTtlSeconds = 'x'
      c.killSwitch.maxConsecutiveAuthFailures = null
    })
    expect(cfg.sessionAuth.sudoTokenTtlSeconds).toBe(60)
    expect(cfg.killSwitch.maxConsecutiveAuthFailures).toBe(20)
  })

  it('the warning names the field and not its value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      reload(c => { c.sessionAuth.sessionTtlDays = 'SECRET-VALUE' })
      const msgs = warn.mock.calls.map(a => a.join(' ')).join('\n')
      expect(msgs).toContain('sessionTtlDays')
      expect(msgs).not.toContain('SECRET-VALUE')
    } finally {
      warn.mockRestore()
    }
  })

  it('a valid number still clamps', () => {
    expect(reload(c => { c.sessionAuth.sessionTtlDays = 500 }).sessionAuth.sessionTtlDays).toBe(90)
  })

  // A whole SECTION that is not a plain object used to skip every clamp and replace the default
  // section, leaving its fields undefined (NaN lifetime) or unreadable.
  for (const bad of ['x', null, [], 42]) {
    it(`sessionAuth=${JSON.stringify(bad)} loads the default section`, () => {
      const cfg = reload(c => { (c as Record<string, unknown>).sessionAuth = bad })
      expect(cfg.sessionAuth.sessionTtlDays).toBe(7)
      expect(cfg.sessionAuth.sudoTokenTtlSeconds).toBe(60)
    })
  }

  it('every object-valued section is covered, and the warning names the section, not its value', () => {
    const defaults = getSecurityDefaults() as unknown as Record<string, unknown>
    const names = Object.keys(defaults).filter(k => defaults[k] && typeof defaults[k] === 'object')
    expect(names).toEqual(expect.arrayContaining(['keyRotation', 'argon2', 'ibct', 'killSwitch', 'sessionAuth']))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      for (const name of names) {
        const cfg = reload(c => { (c as Record<string, unknown>)[name] = 'SECRET-VALUE' }) as unknown as Record<string, unknown>
        expect(cfg[name], name).toEqual(defaults[name])
      }
      const msgs = warn.mock.calls.map(a => a.join(' ')).join('\n')
      for (const name of names) expect(msgs).toContain(`"${name}"`)
      expect(msgs).not.toContain('SECRET-VALUE')
    } finally {
      warn.mockRestore()
    }
  })

  it('a non-numeric field leaves a ledger record naming the key, never the value', async () => {
    mockEmit.mockClear()
    reload(c => { c.sessionAuth.sessionTtlDays = 'SECRET-VALUE' })
    await vi.waitFor(() => expect(mockEmit).toHaveBeenCalledTimes(1))
    const [op, diff, auth] = mockEmit.mock.calls[0]
    expect(op).toBe('security_config_fallback')
    expect(JSON.stringify(diff)).toContain('sessionTtlDays')
    expect(JSON.stringify(mockEmit.mock.calls[0])).not.toContain('SECRET-VALUE')
    expect(auth).toMatchObject({ actor: 'system' })
  })

  it('a malformed section leaves a ledger record naming the section, never the value', async () => {
    mockEmit.mockClear()
    reload(c => { (c as Record<string, unknown>).sessionAuth = 'SECRET-VALUE' })
    await vi.waitFor(() => expect(mockEmit).toHaveBeenCalledTimes(1))
    const [op, diff] = mockEmit.mock.calls[0]
    expect(op).toBe('security_config_fallback')
    expect(JSON.stringify(diff)).toContain('/section/sessionAuth')
    expect(JSON.stringify(mockEmit.mock.calls[0])).not.toContain('SECRET-VALUE')
  })

  it('a failing ledger write does not stop the config from loading', async () => {
    mockEmit.mockImplementationOnce(() => { throw new Error('ledger down') })
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(reload(c => { c.sessionAuth.sessionTtlDays = 'x' }).sessionAuth.sessionTtlDays).toBe(7)
      await vi.waitFor(() => expect(err).toHaveBeenCalled())
    } finally {
      err.mockRestore()
    }
  })

  it('an empty-object section keeps every default field (deep merge)', async () => {
    // Loaded values are identical whether {} is merged or dropped, so the discriminating
    // assertion is that a valid (empty) object triggers no fallback warning or ledger record.
    mockEmit.mockClear()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const cfg = reload(c => { (c as Record<string, unknown>).sessionAuth = {} })
      expect(cfg.sessionAuth).toEqual(getSecurityDefaults().sessionAuth)
      expect(warn).not.toHaveBeenCalled()
      await new Promise(r => setTimeout(r, 50)) // let a (wrongly) scheduled lazy import settle
      expect(mockEmit).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
