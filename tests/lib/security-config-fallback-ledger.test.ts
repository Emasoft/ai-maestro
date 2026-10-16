/**
 * Unmocked proof for TRDD-ADM0CHTJ: a security-config load fallback leaves a REAL signed-ledger
 * entry. os.homedir() is redirected to a temp dir before any lib module loads (same isolation as
 * tests/unit/portfolio-ledger.test.ts), so the ledger, the host key and the encrypted config all
 * live under the temp HOME; the developer's real ~/.aimaestro is never touched.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'

const TMP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'aim-secconf-ledger-'))

vi.mock('os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('os')>()
  return { ...actual, default: { ...actual, homedir: () => TMP_HOME }, homedir: () => TMP_HOME }
})

const PASSWORD = 'test-governance-password'
const BAD_VALUE = 'ZZ_BAD_VALUE_ZZ'
const LEDGER_FILE = path.join(TMP_HOME, '.aimaestro', 'agents', 'registry.ledger.json')

type LedgerModule = typeof import('@/lib/agent-registry')
let registryLedger: LedgerModule['registryLedger']

beforeAll(async () => {
  const hostKeys = await import('@/lib/host-keys')
  hostKeys.getOrCreateHostKeyPair()
  ;({ registryLedger } = await import('@/lib/agent-registry'))
})

type Cfg = Record<string, Record<string, unknown>>
type SecurityConfigModule = typeof import('@/lib/security-config')

// Seeds the stored encrypted config without unlocking first (saveSecurityConfig takes the password), so
// no seed-time fallback record exists; leaves the module locked with a cold cache.
function seed(sc: SecurityConfigModule, mutate: (cfg: Cfg) => void): void {
  const cfg = structuredClone(sc.getSecurityDefaults()) as unknown as Cfg
  mutate(cfg)
  sc.lockSecurityConfig()
  sc.resetSecurityConfigCache()
  sc.saveSecurityConfig(cfg as never, PASSWORD)
  sc.lockSecurityConfig()
  sc.resetSecurityConfigCache()
}

const fallbackEntries = () => registryLedger.getEntries().filter(e => e.op === 'security_config_fallback')
const count = () => fallbackEntries().length
// Lets any still-pending fire-and-forget ledger write land so a duplicate would be counted.
async function settle(): Promise<void> {
  await import('@/lib/ledger-emit')
  for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 300))
}

afterAll(() => {
  fs.rmSync(TMP_HOME, { recursive: true, force: true })
})

describe('security-config fallback -> real signed ledger', () => {
  it('records exactly one verifiable entry naming the key, never the stored value', async () => {
    const sc = await import('@/lib/security-config')
    sc.unlockSecurityConfig(PASSWORD)
    const cfg = sc.getSecurityDefaults() as unknown as Record<string, Record<string, unknown>>
    cfg.sessionAuth.sessionTtlDays = BAD_VALUE
    sc.saveSecurityConfig(cfg as never, PASSWORD)
    sc.lockSecurityConfig()
    sc.resetSecurityConfigCache()
    expect(sc.unlockSecurityConfig(PASSWORD)).toBe(true)

    await vi.waitFor(() => {
      expect(registryLedger.getEntries().some(e => e.op === 'security_config_fallback')).toBe(true)
    })

    // containment: the ledger under test lives in the temp HOME
    expect(LEDGER_FILE.startsWith(TMP_HOME)).toBe(true)
    expect(fs.existsSync(LEDGER_FILE)).toBe(true)

    const entries = registryLedger.getEntries().filter(e => e.op === 'security_config_fallback')
    expect(entries).toHaveLength(1)
    const entry = entries[0]
    expect(entry.diff.map(d => d.path)).toEqual(['/securityConfig/field/sessionTtlDays'])
    expect(entry.authActor).toBe('system')
    expect(fs.readFileSync(LEDGER_FILE, 'utf-8')).not.toContain(BAD_VALUE)
    expect(await registryLedger.verify()).toEqual({ ok: true })
  })

  /**
   * The record REPEATS on every login while the bad value stays stored (unlock never saves the cleaned config
   * back); accepted as the audit signal. This pins exactly one per unlock and none on reads, so a future
   * "record once" change must update it. settle() catches a still-pending second async write.
   */
  it('writes one record per unlock, none on reads', async () => {
    const sc = await import('@/lib/security-config')
    seed(sc, c => { c.sessionAuth.sessionTtlDays = BAD_VALUE })
    const before = count()

    expect(sc.unlockSecurityConfig(PASSWORD)).toBe(true)
    await vi.waitFor(() => expect(count()).toBe(before + 1))
    await settle()
    expect(count()).toBe(before + 1)

    for (let i = 0; i < 20; i++) sc.loadSecurityConfig()
    await settle()
    expect(count()).toBe(before + 1)

    sc.lockSecurityConfig()
    sc.resetSecurityConfigCache()
    expect(sc.unlockSecurityConfig(PASSWORD)).toBe(true)
    await vi.waitFor(() => expect(count()).toBe(before + 2))
    await settle()
    expect(count()).toBe(before + 2)

    expect(await registryLedger.verify()).toEqual({ ok: true })
  })

  /** Pins one record per bad field (two bad fields, one unlock -> exactly two, each naming its own key). */
  it('writes one record per bad field', async () => {
    const sc = await import('@/lib/security-config')
    seed(sc, c => {
      c.sessionAuth.sessionTtlDays = BAD_VALUE
      c.sessionAuth.sudoTokenTtlSeconds = BAD_VALUE
    })
    const before = count()

    expect(sc.unlockSecurityConfig(PASSWORD)).toBe(true)
    await vi.waitFor(() => expect(count()).toBe(before + 2))
    await settle()
    expect(count()).toBe(before + 2)

    const paths = fallbackEntries().slice(before).flatMap(e => e.diff.map(d => d.path)).sort()
    expect(paths).toEqual(['/securityConfig/field/sessionTtlDays', '/securityConfig/field/sudoTokenTtlSeconds'])
    expect(await registryLedger.verify()).toEqual({ ok: true })
  })

  /** Pins that a malformed SECTION records one section entry and no field entry. */
  it('writes one section record for a malformed section', async () => {
    const sc = await import('@/lib/security-config')
    seed(sc, c => { (c as Record<string, unknown>).sessionAuth = 'x' })
    const before = count()

    expect(sc.unlockSecurityConfig(PASSWORD)).toBe(true)
    await vi.waitFor(() => expect(count()).toBe(before + 1))
    await settle()
    expect(count()).toBe(before + 1)

    const paths = fallbackEntries().slice(before).flatMap(e => e.diff.map(d => d.path))
    expect(paths).toEqual(['/securityConfig/section/sessionAuth'])
    expect(await registryLedger.verify()).toEqual({ ok: true })
  })
})
