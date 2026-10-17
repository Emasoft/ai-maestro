import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest'
import { NextRequest } from 'next/server'
import fs from 'fs'
import os from 'os'
import path from 'path'

/**
 * TRDD-F0NJBQ51 — POST and DELETE /api/vpn-chat/block are owner-only; GET stays authn-only.
 *
 * The guard is NOT mocked: the real enforceSystemOwner + real authenticateFromRequest run for the
 * no-credential case. Only the identity is injected (agent vs owner), and HOME is redirected to a
 * temp dir so the real ~/.aimaestro/vpn-chat is never touched.
 */

const mockAuthenticate = vi.fn()
vi.mock('@/lib/agent-auth', async (orig) => {
  const actual = await orig<typeof import('@/lib/agent-auth')>()
  return { ...actual, authenticateFromRequest: (...a: unknown[]) => mockAuthenticate(...a) }
})

const AGENT = { agentId: 'agent-1', governanceTitle: 'autonomous', teamId: null }
const OWNER = { agentId: undefined, governanceTitle: undefined, teamId: null, userTitle: 'maestro' }
const URL_ = 'http://localhost/api/vpn-chat/block'

const realHome = os.homedir()
const realDir = path.join(realHome, '.aimaestro', 'vpn-chat')
const realDirExistedBefore = fs.existsSync(realDir)
let savedHome: string | undefined
let tmpHome: string
let stateDir: string
let blocklistFile: string
let mod: typeof import('@/app/api/vpn-chat/block/route')
let log: typeof import('@/lib/vpn-chat-log')

function req(method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(URL_, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('TRDD-F0NJBQ51 — vpn-chat block route authorization', () => {
  beforeAll(async () => {
    savedHome = process.env.HOME
    tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'vpn-block-auth-'))
    process.env.HOME = tmpHome
    stateDir = path.join(tmpHome, '.aimaestro')
    blocklistFile = path.join(stateDir, 'vpn-chat', 'blocklist.json')
    // Import AFTER HOME is redirected: the blocklist path is derived from it.
    mod = await import('@/app/api/vpn-chat/block/route')
    log = await import('@/lib/vpn-chat-log')
  })
  afterAll(() => {
    if (savedHome === undefined) delete process.env.HOME
    else process.env.HOME = savedHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
    // The real home must be untouched by this suite.
    expect(fs.existsSync(realDir)).toBe(realDirExistedBefore)
  })
  beforeEach(async () => {
    fs.rmSync(path.join(stateDir, 'vpn-chat'), { recursive: true, force: true })
    mockAuthenticate.mockReset()
    const actual = await vi.importActual<typeof import('@/lib/agent-auth')>('@/lib/agent-auth')
    mockAuthenticate.mockImplementation((r) => actual.authenticateFromRequest(r as never))
  })

  it('a) agent DELETE of a listed user -> 403 and the blocklist file is byte-identical', async () => {
    /** Validates an authenticated non-owner cannot unblock: refused before any mutation */
    log.addBlock('u@h', stateDir)
    const before = fs.readFileSync(blocklistFile)
    mockAuthenticate.mockReturnValue(AGENT)
    const res = await mod.DELETE(req('DELETE', { userId: 'u@h' }, { authorization: 'Bearer tok' }))
    expect(res.status).toBe(403)
    expect(fs.readFileSync(blocklistFile).equals(before)).toBe(true)
    expect(log.getBlocklist(stateDir)).toContain('u@h')
  })

  it('b) agent POST of an unlisted user -> 403 and nothing is written', async () => {
    /** Validates an authenticated non-owner cannot block: refused before any mutation */
    mockAuthenticate.mockReturnValue(AGENT)
    const res = await mod.POST(req('POST', { userId: 'u@h' }, { authorization: 'Bearer tok' }))
    expect(res.status).toBe(403)
    expect(fs.existsSync(blocklistFile)).toBe(false)
    expect(log.getBlocklist(stateDir)).not.toContain('u@h')
  })

  it('c) no credential on DELETE -> 401', async () => {
    /** Validates the real authenticator refuses an unauthenticated unblock */
    const res = await mod.DELETE(req('DELETE', { userId: 'u@h' }))
    expect(res.status).toBe(401)
  })

  it('d) POSITIVE CONTROL — the owner can POST then DELETE', async () => {
    /** Validates the gate can say yes: owner block is listed, owner unblock removes it */
    mockAuthenticate.mockReturnValue(OWNER)
    const post = await mod.POST(req('POST', { userId: 'u@h' }, { authorization: 'Bearer tok' }))
    expect(post.status).toBe(200)
    expect(log.getBlocklist(stateDir)).toContain('u@h')
    const del = await mod.DELETE(req('DELETE', { userId: 'u@h' }, { authorization: 'Bearer tok' }))
    expect(del.status).toBe(200)
    expect(log.getBlocklist(stateDir)).not.toContain('u@h')
  })

  it('e) agent GET -> 200 with the blocked array', async () => {
    /** Validates reading the list stays available to any authenticated caller */
    log.addBlock('u@h', stateDir)
    mockAuthenticate.mockReturnValue(AGENT)
    const res = await mod.GET(req('GET', undefined, { authorization: 'Bearer tok' }))
    expect(res.status).toBe(200)
    expect((await res.json()).blocked).toEqual(['u@h'])
  })
})
