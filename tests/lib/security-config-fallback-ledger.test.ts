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
})
