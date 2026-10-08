// THE VALIDATE-THEN-BACKUP ORDERING (TRDD-1GGQ4HWY box 69).
//
// A rotation must never clobber the last-known-good live credential unless the new candidate
// PROVED itself first, and the `-livebak` mirror must be written only AFTER a successful live
// write. Two guards, four tests:
//
//   (a1)/(a2) PROBE-BEFORE-ROTATE — an alternate whose usage probe fails (429, or 200 with
//             unknown windows) is EXCLUDED from selection (tick.ts candidate loop): autoRotate
//             returns false and the prior live slot is untouched.
//   (b)       MIRROR-AFTER-WRITE — a successful rotation mirrors the SAME NEW blob into
//             `-livebak` (live.ts writeLiveBlob → liveBackupWrite, after the live write).
//   (c)       FAIL-CLOSED — a FAILED live write throws LiveKeychainWriteError and leaves
//             `-livebak` holding the PRIOR good blob.
//
// Scenario (c) reachability and its ONE honest limit. A real locked-keychain denial was tried
// first (`security lock-keychain` on the temp keychain): from inside the vitest process the
// update does not answer a fast denial — it stalls into runSecurity's 10 s timeout (a GUI
// unlock prompt in a headless context), which is a hang, not a measurable refusal, and it held
// the Node event loop for 10 s. So (c) uses the repo's own E-layer denial seam — the denied
// latch (safe-storage.setKeychainDenied), the same mechanism tests/unit/oauth-rotator-tick.test.ts
// uses to make security ops fail — applied to the REAL keychain ops (no function mocks: every
// spawn still goes through runSecurity). With the latch set, the live write fails closed, the
// throw is LiveKeychainWriteError, and both the live slot and the mirror keep the prior blob.
// A mutation that moved the mirror write BEFORE the live write is NOT fully discriminated by
// (c): on a denied keychain both writes fail, so no public-surface fixture can make the mirror
// succeed while the live write fails. The mirror-update guard is pinned by (b)+(c) against the
// DELETE-mirror mutation (neuter record in the header of each run's report).
//
// 0-IMPACT / R16: the harness uses the REAL macOS keychain E-layer — but a TEMPORARY keychain,
// created and deleted per test, with every rotator `security` op confined to it by the repo's
// own test seam JANITOR_ROTATOR_KEYCHAIN (test-only, TRDD-CC9PY337). The login keychain is
// never addressed: containment is asserted in beforeEach via keychainScopeArgs(), and failing
// to create the temp keychain aborts the suite rather than falling back. HOME and
// JANITOR_GLOBAL_STATE_DIR point at a temp dir (latch, cooldown store, state.json, beacon all
// contained). macOS-only by construction: no `security` ⇒ beforeEach fails loudly.

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { autoRotate, type TickDeps } from '@/lib/oauth-rotator/tick'
import {
  writeLiveBlob,
  readLiveBlob,
  readLivePrimary,
  liveBackupRead,
  LiveKeychainWriteError,
} from '@/lib/oauth-rotator/live'
import {
  loadState,
  saveState,
  writeSlot,
  fingerprint,
  type RotatorState,
  type CredentialBlob,
} from '@/lib/oauth-rotator/slots'
import {
  keychainScopeArgs,
  keychainDeniedLatched,
  clearKeychainDenied,
  setKeychainDenied,
} from '@/lib/oauth-rotator/safe-storage'

const ENV_KEYS = [
  'HOME',
  'USER',
  'CLAUDE_SAFE_STORAGE_BACKEND',
  'CLAUDE_PLUGIN_DATA',
  'JANITOR_GLOBAL_STATE_DIR',
  'JANITOR_ROTATOR_KEYCHAIN',
  'AIM_ROTATOR_ALLOW_LEGACY_ROOT',
] as const

let saved: Record<string, string | undefined>
let tmpDir: string
let kcPath: string
let kcPassword: string

/** Run a `security` subcommand, returning its exit status (or -1 when it could not spawn). */
function sec(args: string[]): number {
  const r = spawnSync('security', args, { encoding: 'utf8' })
  return r.status ?? -1
}

beforeEach(() => {
  saved = {}
  for (const k of ENV_KEYS) saved[k] = process.env[k]
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aim-box69-'))
  process.env.HOME = tmpDir
  delete process.env.CLAUDE_PLUGIN_DATA
  delete process.env.AIM_ROTATOR_ALLOW_LEGACY_ROOT
  // REAL macOS backend on purpose (the mirror is keychain-only and inert under backend=none) —
  // but every op is confined to the temp keychain created below. Deleting the var is what keeps
  // detectBackend() honest if the developer's shell exported an override.
  delete process.env.CLAUDE_SAFE_STORAGE_BACKEND
  process.env.JANITOR_GLOBAL_STATE_DIR = tmpDir
  expect(process.env.NODE_ENV).toBe('test') // the test-only hatches are honored — assert the premise

  kcPath = path.join(tmpDir, 'box69.keychain')
  kcPassword = 'box69-' + Math.random().toString(36).slice(2)
  const credFile = path.join(os.homedir(), '.claude', '.credentials.json')
  if (!kcPath.startsWith(tmpDir)) throw new Error('refusing to run: keychain path escaped tmp')
  if (!credFile.startsWith(tmpDir)) {
    throw new Error('refusing to run: credentials path ' + credFile + ' escaped tmp ' + tmpDir)
  }
  // Fail fast — if the isolated keychain cannot exist, stop instead of touching the real one.
  if (sec(['create-keychain', '-p', kcPassword, kcPath]) !== 0) {
    throw new Error('refusing to run: could not create the isolated temp keychain (macOS `security` required)')
  }
  if (sec(['unlock-keychain', '-p', kcPassword, kcPath]) !== 0) {
    throw new Error('refusing to run: could not unlock the temp keychain')
  }
  process.env.JANITOR_ROTATOR_KEYCHAIN = kcPath
  // CONTAINMENT PROOF: every rotator security op appends exactly this scope — the temp keychain,
  // never the login one. Assert before any test-level op can run.
  expect(keychainScopeArgs()).toEqual([kcPath])
})

afterEach(() => {
  // The latch is per-test state and can outlive a failing test; clear it so a subsequent test's
  // ops spawn. Also keep the keychain UNLOCKED for teardown regardless of test outcome.
  clearKeychainDenied()
  try {
    sec(['unlock-keychain', '-p', kcPassword, kcPath])
  } catch {
    /* best-effort */
  }
  try {
    sec(['delete-keychain', kcPath])
  } catch {
    /* best-effort — the file is inside tmpDir and goes with the rm below */
  }
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  } catch {
    /* best-effort */
  }
})

const H8 = () => Date.now() + 8 * 3600 * 1000 // 8h ahead — never locally expired
const blob = (accessToken: string): CredentialBlob => ({
  claudeAiOauth: { accessToken, refreshToken: 'r', expiresAt: H8() },
})

/** A fetch stub keyed on the bearer accessToken (same shape as the tick suite's). */
function stubFetch(usageByToken: Record<string, { fh: number; sd: number } | number>): typeof fetch {
  return (async (url: unknown, init?: { headers?: Record<string, string> }) => {
    const u = String(url)
    const auth = init?.headers?.Authorization ?? init?.headers?.authorization ?? ''
    const tok = auth.replace('Bearer ', '')
    if (u.includes('/oauth/usage')) {
      const spec = usageByToken[tok]
      if (typeof spec === 'number') return new Response('{}', { status: spec })
      const body = spec
        ? { five_hour: { utilization: spec.fh }, seven_day: { utilization: spec.sd } }
        : {}
      return new Response(JSON.stringify(body), { status: 200 })
    }
    if (u.includes('/oauth/token')) {
      return new Response(JSON.stringify({ access_token: 'NEW', refresh_token: 'nr', expires_in: 28800 }), {
        status: 200,
      })
    }
    if (u.includes('/roles')) {
      return new Response(JSON.stringify({ organization_name: "x@x's Organization" }), { status: 200 })
    }
    return new Response('{}', { status: 404 })
  }) as unknown as typeof fetch
}

function seedLive(email: string, live: CredentialBlob): void {
  writeLiveBlob(live)
  const st: RotatorState = loadState()
  st.live_email = email
  st.live_fp = fingerprint(live)
  st.slots = st.slots ?? {}
  saveState(st)
}

function addSlot(email: string, b: CredentialBlob): void {
  writeSlot(email, b)
  const st = loadState()
  st.slots = st.slots ?? {}
  st.slots[email] = { captured_at: 'now', fp: fingerprint(b), expires_at: null, via: 'test' }
  saveState(st)
}

const liveToken = () => (readLiveBlob() as { claudeAiOauth: { accessToken: string } }).claudeAiOauth.accessToken

describe('validate-then-backup (TRDD-1GGQ4HWY box 69)', () => {
  describe('(a) probe-before-rotate — a candidate that fails its probe never rotates', () => {
    it('a1: probe answers 429 → excluded entirely; the prior live slot is untouched', async () => {
      seedLive('live@x', blob('LIVE'))
      addSlot('alt@x', blob('ALT'))
      // LIVE is near a limit (rotation wanted); ALT's probe answers a header-less 429 —
      // "genuinely maxed, drop it": not a candidate, not even a degraded fallback.
      const deps: TickDeps = { fetchImpl: stubFetch({ LIVE: { fh: 98, sd: 50 }, ALT: 429 }) }

      expect(await autoRotate(deps)).toBe(false)
      expect(loadState().live_email).toBe('live@x')
      expect(liveToken()).toBe('LIVE') // the last-known-good slot content is untouched
    })

    it('a2: probe answers 200 with UNKNOWN usage → excluded; the prior live slot is untouched', async () => {
      seedLive('live@x', blob('LIVE'))
      addSlot('alt@x', blob('ALT'))
      // ALT is omitted from the map, so its probe answers 200 with `{}` — five_hour/seven_day
      // structurally null: "unknown usage → not a safe target".
      const deps: TickDeps = { fetchImpl: stubFetch({ LIVE: { fh: 98, sd: 50 } }) }

      expect(await autoRotate(deps)).toBe(false)
      expect(loadState().live_email).toBe('live@x')
      expect(liveToken()).toBe('LIVE')
    })
  })

  describe('(b) mirror-after-write — a successful rotation mirrors the NEW blob into -livebak', () => {
    it('after a successful rotation -livebak holds the SAME NEW blob, not the prior one', async () => {
      const live = blob('LIVE')
      seedLive('live@x', live)
      addSlot('alt@x', blob('ALT'))
      // Pre-condition (asserted, not assumed): seeding populated the mirror with the PRIOR blob.
      expect(liveBackupRead()).toEqual(live)

      const deps: TickDeps = { fetchImpl: stubFetch({ LIVE: { fh: 98, sd: 50 }, ALT: { fh: 10, sd: 10 } }) }
      expect(await autoRotate(deps)).toBe(true)
      expect(loadState().live_email).toBe('alt@x')

      const nowLive = readLiveBlob() as { claudeAiOauth: { accessToken: string } }
      expect(nowLive.claudeAiOauth.accessToken).toBe('ALT')
      // The mirror holds the SAME NEW blob — the mirror-after-write contract.
      expect(liveBackupRead()).toEqual(nowLive)
      expect((liveBackupRead() as { claudeAiOauth: { accessToken: string } }).claudeAiOauth.accessToken).toBe('ALT')
    })
  })

  describe('(c) fail-closed — a failed live write leaves -livebak holding the PRIOR good blob', () => {
    it('denied keychain: writeLiveBlob throws LiveKeychainWriteError and the mirror keeps the prior blob', () => {
      const live = blob('LIVE')
      const candidate = blob('CANDIDATE')
      seedLive('live@x', live)
      expect(liveBackupRead()).toEqual(live) // prior good blob is mirrored

      // The E-layer refusal: every further `security` op fails closed via the denied latch
      // (the repo's own seam — no function mocks; the real spawns still route runSecurity).
      setKeychainDenied('box69: test-forced keychain denial', { quiet: true })
      expect(keychainDeniedLatched()).toBe(true) // the premise, asserted — not assumed
      expect(() => writeLiveBlob(candidate)).toThrow(LiveKeychainWriteError)

      // Clear the latch so the post-condition reads can spawn (while latched they return null
      // — an unreadable read must not masquerade as a post-condition; it would be vacuous).
      clearKeychainDenied()
      expect(keychainDeniedLatched()).toBe(false)

      // Nothing clobbered: live and mirror both still hold the PRIOR good blob.
      expect(liveToken()).toBe('LIVE')
      expect(readLivePrimary()).toEqual(live)
      expect(liveBackupRead()).toEqual(live)
    })
  })
})
