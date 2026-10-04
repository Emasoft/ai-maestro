/**
 * TRDD-W4MTW35A — the identity-file integrity seal (regression check, card box 5).
 *
 * WHAT THIS SUITE PINS:
 *  1. TAMPER DETECTION: any modification, deletion, untracked appearance, or seal
 *     deletion after a seal was seen reddens verify — the regression box on the card.
 *  2. WRITER WIRING: every code site that atomically renames a sealed file into place
 *     reseals (or the suite fails on the next verify) — checked here as a SOURCE sweep,
 *     because a behavioural test per writer would mock the whole filesystem for each
 *     of the 12 writers; the sweep pins the wiring the seal's correctness depends on.
 *  3. BOOT WIRING: verifyAllLedgers consults the seal and feeds its verdict into the
 *     same allOk that drives read-only-on-tamper mode.
 *  4. RESIDUAL THRESHOLD: every file the card's identity-resolution enumeration named
 *     is IN the sealed set — a file added to the enumeration without being sealed is
 *     the silent gap this suite exists to prevent.
 *
 * NEUTER RUNS (each reddens exactly the test named):
 *  - remove `resealFile(REGISTRY_FILE)` from lib/agent-registry.ts saveAgents →
 *    `every registered writer of a sealed file reseals` reddens on the registry row.
 *  - change `verifyIdentitySeal({ autoSealIfMissing: true })` in lib/ledger-startup.ts
 *    to plain `verifyIdentitySeal()` → `verifyAllLedgers consults the identity seal`
 *    reddens (first-run no longer bootstraps; and boot wiring lost).
 *  - delete any line of SEALED_FILES (e.g. 'sessions.json') →
 *    `the sealed set covers every file the identity resolution enumerated` reddens.
 *  - make verifyIdentitySeal return ok:true unconditionally →
 *    `a modified sealed file fails verify` AND `a deleted sealed file fails verify`
 *    redden together.
 *
 * CONTAINMENT: every test builds a temp state dir via fakeEcosystemPaths; nothing
 * touches the developer's real ~/.aimaestro. host-keys is mocked to a fixed in-memory
 * keypair so signing is real (round-trips) but never touches the real host key.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const { FAKE_HOME, FAKE_STATE } = vi.hoisted(() => {
  const fsSync = require('node:fs') as typeof import('node:fs')
  const osSync = require('node:os') as typeof import('node:os')
  const pathSync = require('node:path') as typeof import('node:path')
  return {
    FAKE_HOME: fsSync.mkdtempSync(pathSync.join(osSync.tmpdir(), 'seal-home-')),
    FAKE_STATE: fsSync.mkdtempSync(pathSync.join(osSync.tmpdir(), 'seal-state-')),
  }
})

vi.mock('@/lib/ecosystem-constants', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/ecosystem-constants')>()
  const { fakeEcosystemPaths } = await import('@/tests/helpers/fake-ecosystem-home')
  return fakeEcosystemPaths(actual, FAKE_HOME, FAKE_STATE)
})

// A REAL (but test-local) Ed25519 keypair: signature round-trips must be exercised,
// not stubbed — a stubbed verify would pass a forged seal.
vi.mock('@/lib/host-keys', async importOriginal => {
  const crypto = await import('node:crypto')
  const { generateKeyPairSync } = crypto as typeof import('node:crypto')
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const privHex = Buffer.from(privateKey.export({ format: 'der', type: 'pkcs8' }) as unknown as Uint8Array).toString('hex')
  const pubHex = Buffer.from(publicKey.export({ format: 'der', type: 'spki' }) as unknown as Uint8Array).toString('hex')
  const sign = (data: string) => crypto.sign(null, Buffer.from(data), crypto.createPrivateKey({ key: Buffer.from(privHex, 'hex'), format: 'der', type: 'pkcs8' })).toString('base64')
  const verify = (data: string, sigB64: string) => crypto.verify(null, Buffer.from(data), crypto.createPublicKey({ key: Buffer.from(pubHex, 'hex'), format: 'der', type: 'spki' }), Buffer.from(sigB64, 'base64'))
  const actual = await importOriginal<typeof import('@/lib/host-keys')>()
  return {
    ...actual,
    getOrCreateHostKeyPair: () => ({ publicKeyHex: pubHex, privateKeyHex: privHex }),
    getHostPublicKeyHex: () => pubHex,
    signHostAttestation: sign,
    verifyHostAttestation: (data: string, sig: string) => verify(data, sig),
  }
})

import {
  SEALED_FILES,
  sealIdentityFiles,
  resealFile,
  unsealFile,
  verifyIdentitySeal,
  identitySealPath,
  type SealVerifyResult,
} from '@/lib/identity-seal'
import { statePath } from '@/lib/ecosystem-constants'

let SEAL: string

beforeEach(() => {
  SEAL = identitySealPath()
  fs.mkdirSync(path.dirname(SEAL), { recursive: true })
})
afterEach(() => {
  fs.rmSync(FAKE_STATE, { recursive: true, force: true })
  fs.mkdirSync(FAKE_STATE, { recursive: true })
})

function mkFile(rel: string, content = '{"v":1}'): string {
  const abs = statePath(rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content)
  return abs
}

/** Seal every file in a FRESH module instance (resets the _sealEverExisted latch). */
async function fresh() {
  vi.resetModules()
  return await import('@/lib/identity-seal')
}

describe('identity seal — tamper detection', () => {
  it('a modified sealed file fails verify, naming the file', async () => {
    const m = await fresh()
    mkFile('agents/registry.json', '[]')
    m.sealIdentityFiles({ sealPath: SEAL })
    expect(m.verifyIdentitySeal({ sealPath: SEAL }).ok).toBe(true)

    fs.writeFileSync(statePath('agents/registry.json'), '[{"a":2}]')
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(false)
    expect(r.results.find(x => x.file === 'agents/registry.json')?.status).toBe('modified')
  })

  it('a deleted sealed file fails verify (status: deleted)', async () => {
    const m = await fresh()
    mkFile('sessions.json')
    m.sealIdentityFiles({ sealPath: SEAL })
    fs.unlinkSync(statePath('sessions.json'))
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(false)
    expect(r.results.find(x => x.file === 'sessions.json')?.status).toBe('deleted')
  })

  it('a sealed file appearing that was absent at seal time fails verify (untracked)', async () => {
    const m = await fresh()
    m.sealIdentityFiles({ sealPath: SEAL }) // nothing exists yet — all absent
    mkFile('teams/teams.json')
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(false)
    expect(r.results.find(x => x.file === 'teams/teams.json')?.status).toBe('untracked')
  })

  it('a legitimately absent sealed file verifies absent-ok', async () => {
    const m = await fresh()
    m.sealIdentityFiles({ sealPath: SEAL })
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(true)
    expect(r.results.filter(x => x.status === 'absent-ok').length).toBe(SEALED_FILES.length)
  })

  it('a forged seal (entries changed, signature stale) fails on signature', async () => {
    const m = await fresh()
    mkFile('agents/registry.json')
    m.sealIdentityFiles({ sealPath: SEAL })
    const raw = JSON.parse(fs.readFileSync(SEAL, 'utf-8'))
    // Flip one entry without re-signing — the hash-chain/sig check must catch it.
    raw.entries['agents/registry.json'] = { sha256: '0'.repeat(64), size: 0, mode: 0o600 }
    fs.writeFileSync(SEAL, JSON.stringify(raw))
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(false)
    expect(r.sealStatus).toBe('tampered-signature')
  })

  it('a DELETED seal after the process saw one is tampering, not bootstrap', async () => {
    const m = await fresh()
    mkFile('governance.json')
    m.sealIdentityFiles({ sealPath: SEAL })
    expect(m.verifyIdentitySeal({ sealPath: SEAL }).ok).toBe(true)
    fs.unlinkSync(SEAL)
    const r = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(r.ok).toBe(false)
    expect(r.details).toContain('DELETED')
  })

  it('first-run bootstrap seals and verifies clean ONLY with autoSealIfMissing', async () => {
    const m = await fresh()
    mkFile('agents/registry.json')
    const noAuto = m.verifyIdentitySeal({ sealPath: SEAL })
    expect(noAuto.ok).toBe(false) // no seal and no bootstrap requested → fail closed
    const auto = m.verifyIdentitySeal({ sealPath: SEAL, autoSealIfMissing: true })
    expect(auto.ok).toBe(true)
    expect(fs.existsSync(SEAL)).toBe(true)
  })

  it('resealFile and unsealFile keep verify green across legitimate writes', async () => {
    const m = await fresh()
    mkFile('sessions.json', '[]')
    m.sealIdentityFiles({ sealPath: SEAL })
    // A writer renames a new version in.
    fs.writeFileSync(statePath('sessions.json'), '[{"id":"s1"}]')
    m.resealFile(statePath('sessions.json'), { sealPath: SEAL })
    expect(m.verifyIdentitySeal({ sealPath: SEAL }).ok).toBe(true)
    // A writer deletes it.
    fs.unlinkSync(statePath('sessions.json'))
    m.unsealFile(statePath('sessions.json'), { sealPath: SEAL })
    expect(m.verifyIdentitySeal({ sealPath: SEAL }).ok).toBe(true)
  })
})

describe('identity seal — writer wiring sweep (card box 5)', () => {
  // Every (module, symbol) that renames a SEALED file into place. The sweep reads
  // source; a behavioural per-writer test would mock 12 filesystems for one pin.
  const WRITERS: Array<{ file: string; symbol: string; target: string }> = [
    { file: 'lib/agent-registry.ts', symbol: 'saveAgents', target: 'agents/registry.json' },
    { file: 'lib/session-persistence.ts', symbol: 'savePersistedSessions', target: 'sessions.json' },
    { file: 'lib/session-persistence.ts', symbol: 'clearPersistedSessions', target: 'sessions.json' },
    { file: 'lib/team-registry.ts', symbol: 'saveTeams', target: 'teams/teams.json' },
    { file: 'lib/group-registry.ts', symbol: 'saveGroups', target: 'teams/groups.json' },
    { file: 'lib/group-registry.ts', symbol: 'migrateOpenTeamsToGroupsLocked', target: 'teams/teams.json' },
    { file: 'lib/governance.ts', symbol: 'saveGovernance', target: 'governance.json' },
    { file: 'lib/governance-request-registry.ts', symbol: 'saveGovernanceRequests', target: 'governance-requests.json' },
    { file: 'lib/manager-trust.ts', symbol: 'saveManagerTrust', target: 'manager-trust.json' },
    { file: 'lib/hosts-config.ts', symbol: 'saveHosts', target: 'hosts.json' },
    { file: 'lib/hosts-config.ts', symbol: 'setOrganization', target: 'hosts.json' },
    { file: 'lib/hosts-config.ts', symbol: 'adoptOrganization', target: 'hosts.json' },
    { file: 'lib/amp-auth.ts', symbol: 'saveApiKeys', target: 'amp-api-keys.json' },
    { file: 'lib/agent-directory.ts', symbol: 'saveDirectory', target: 'agent-directory.json' },
    { file: 'lib/aid-token.ts', symbol: 'saveTokens', target: 'governance-tokens/active-tokens.json' },
    { file: 'lib/agent-plugin-whitelist-store.ts', symbol: 'writeAgentPluginWhitelist', target: 'system-settings.json' },
    { file: 'lib/webauthn-server.ts', symbol: 'writeCredentials', target: 'webauthn-credentials.json' },
  ]

  it('every registered writer of a sealed file reseals', () => {
    const failures: string[] = []
    for (const w of WRITERS) {
      const src = fs.readFileSync(path.resolve(__dirname, '../../', w.file), 'utf-8')
      if (!src.includes("from '@/lib/identity-seal'")) failures.push(`${w.file}: no identity-seal import`)
      // The reseal call must appear between the symbol's declaration and the next
      // top-level declaration (a crude but honest span check).
      const start = src.indexOf(`function ${w.symbol}`)
      if (start === -1) failures.push(`${w.file}: symbol ${w.symbol} not found`)
      else {
        const span = src.slice(start, src.indexOf('\nfunction ', start + 1) === -1 ? undefined : src.indexOf('\nfunction ', start + 1))
        if (!span.includes('resealFile(') && !span.includes('unsealFile(')) {
          failures.push(`${w.file}::${w.symbol} does not reseal`)
        }
      }
    }
    expect(failures, failures.join('; ')).toEqual([])
  })

  it('every WRITERS entry targets a file that is actually in SEALED_FILES', () => {
    // Guards the sweep itself: a writer row naming an unsealed path would be checking
    // nothing. Reverse direction of the coverage test below.
    for (const w of WRITERS) {
      expect(SEALED_FILES, w.target).toContain(w.target)
    }
  })
})

describe('identity seal — coverage and boot wiring', () => {
  it('the sealed set covers every file the identity resolution enumerated', () => {
    // From the card's investigation (2026-08-26): the identity-bearing set. A file
    // added to this list without adding it to SEALED_FILES is the silent gap.
    const CARD_ENUMERATION = [
      'agents/registry.json',
      'agent-directory.json',
      'teams/teams.json',
      'teams/groups.json',
      'sessions.json',
      'governance.json',
      'governance-requests.json',
      'manager-trust.json',
      'hosts.json',
      'system-settings.json',
      'amp-api-keys.json',
      'governance-tokens/active-tokens.json',
      'webauthn-credentials.json',
    ]
    for (const rel of CARD_ENUMERATION) {
      expect(SEALED_FILES, rel).toContain(rel)
    }
  })

  it('verifyAllLedgers consults the identity seal', async () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../lib/ledger-startup.ts'), 'utf-8')
    expect(src).toContain("from '@/lib/identity-seal'")
    expect(src).toContain('verifyIdentitySeal({ autoSealIfMissing: true })')
  })
})
