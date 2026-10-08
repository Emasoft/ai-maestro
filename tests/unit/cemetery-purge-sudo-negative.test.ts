import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

/**
 * TRDD-A50RC5G8 — full-mode DELETE /api/agents/cemetery (purge) is classified "strict"
 * in security-registry.json: an owner who has not presented a fresh X-Sudo-Token must be
 * refused 403 BEFORE the archive file is unlinked. The REAL route handler runs and the
 * REAL requireSudoToken guard runs (unmocked); only the identity bridge
 * (authenticateFromRequest), the sudo token store (verifyAndConsumeSudoToken), the
 * user-authority flag and the state dir are replaced — the exact harness shape of
 * tests/unit/cemetery-route-owner-check.test.ts. buildAuthContext stays REAL.
 *
 * The headless twin is covered by tests/unit/headless-delegated-strict-routes.test.ts;
 * this file pins the full-mode handler itself.
 */
const m = vi.hoisted(() => ({
  auth: vi.fn() as import('vitest').Mock<(...a: any[]) => any>,
  modelOn: vi.fn(() => false),
}))
const tmp = vi.hoisted(() => {
  const fs = require('node:fs'); const os = require('node:os'); const p = require('node:path')
  return { dir: fs.realpathSync(fs.mkdtempSync(p.join(os.tmpdir(), 'cem-purge-'))) as string }
})

vi.mock('@/lib/sudo-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/sudo-auth')>()
  return {
    ...actual,
    verifyAndConsumeSudoToken: (t: string | null, ...r: never[]) =>
      t === 'good-token'
        ? { ok: true }
        : (actual.verifyAndConsumeSudoToken as (...a: unknown[]) => unknown)(t, ...r),
  }
})
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: (r: NextRequest) => m.auth(r) }
})
vi.mock('@/lib/governance', async (orig) => ({
  ...(await orig<object>()),
  isUserAuthorityModelEnabled: () => m.modelOn(),
}))
vi.mock('@/lib/agent-registry', async (orig) => ({ ...(await orig<object>()), listAgents: () => [] }))
vi.mock('@/lib/ecosystem-constants', async (orig) => {
  const actual = await orig<typeof import('@/lib/ecosystem-constants')>()
  const { join } = await import('node:path')
  return { ...actual, statePath: (...p: string[]) => join(tmp.dir, ...p) }
})

import { DELETE } from '@/app/api/agents/cemetery/route'

const FILE = 'ghost-export-2026-01-01T00-00-00.zip'
/** No agentId ⇒ the REAL buildAuthContext computes isSystemOwner = true (model OFF). */
const OWNER = {}

const call = (headers: Record<string, string> = {}) =>
  DELETE(
    new NextRequest('http://localhost:23000/api/agents/cemetery', {
      method: 'DELETE',
      body: JSON.stringify({ filename: FILE }),
      headers: { 'content-type': 'application/json', ...headers },
    }),
  )

const archivePath = () => tmp.dir + '/cemetery/' + FILE
const archiveExists = async () => (await import('node:fs')).existsSync(archivePath())

beforeEach(async () => {
  m.auth.mockReset()
  m.modelOn.mockReset()
  m.modelOn.mockReturnValue(false)
  const { mkdirSync, writeFileSync } = await import('node:fs')
  mkdirSync(tmp.dir + '/cemetery', { recursive: true })
  writeFileSync(archivePath(), 'ZIPBYTES-MARKER')
})

describe('TRDD-A50RC5G8 — DELETE /api/agents/cemetery purge sudo gate (full mode, real guard)', () => {
  it('PIN — owner auth WITHOUT a sudo token is refused 403 sudo_required/missing and the archive SURVIVES', async () => {
    /** The gate whose deletion this pin exists to catch (NEUTER 2 reddens here) */
    m.auth.mockReturnValue(OWNER)
    const res = await call()
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({
      error: 'sudo_required',
      reason: 'missing',
      route: 'DELETE /api/agents/cemetery',
    })
    expect(await archiveExists()).toBe(true)
  })

  it('POSITIVE CONTROL — the same owner WITH an accepted token purges: 200 and the archive is consumed', async () => {
    /** Proves the refusal above is the sudo arm deciding, not a broken purge path */
    m.auth.mockReturnValue(OWNER)
    const res = await call({ 'x-sudo-token': 'good-token' })
    expect(res.status).toBe(200)
    expect(await archiveExists()).toBe(false)
  })
})
