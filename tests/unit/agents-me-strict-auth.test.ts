/**
 * DELETE and PATCH /api/v1/agents/me stay STRICT AMP-key auth (TRDD-YJUIFOLO).
 *
 * ai-maestro#46 widened ONLY GET (getAgentSelf) to fall back to authenticateAgent for the
 * server-issued mst_* / aim_tk_* credentials. These tests prove the widening did not leak to
 * the mutating verbs. lib/amp-auth runs REAL: an mst_/aim_tk_ header fails isValidApiKeyFormat
 * (prefix + length) in validateApiKey BEFORE any key-file read, so no real $HOME state is touched.
 * Mocked: authenticateAgent (spy), the registry, and DeleteAgent (a destructive pipeline).
 * Only the positive control stubs authenticateRequest (the AMP key store is a file under the
 * real state dir), for that one call.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { mockAmpAuth, mockAgentAuth, mockRegistry, mockEms, mockKeys } = vi.hoisted(() => ({
  mockAmpAuth: { authenticateRequest: vi.fn() },
  mockAgentAuth: { authenticateAgent: vi.fn(), buildAuthContext: vi.fn() },
  mockRegistry: {
    loadAgents: vi.fn(() => []),
    createAgent: vi.fn(),
    getAgent: vi.fn(),
    getAgentByName: vi.fn(),
    getAgentByNameAnyHost: vi.fn(),
    updateAgent: vi.fn(),
    deleteAgent: vi.fn(),
    markAgentAsAMPRegistered: vi.fn(),
    checkMeshAgentExists: vi.fn(),
    getAMPRegisteredAgents: vi.fn(() => []),
  },
  mockEms: { DeleteAgent: vi.fn(), ChangeMetadata: vi.fn() },
  mockKeys: {
    saveKeyPair: vi.fn(), loadKeyPair: vi.fn(), calculateFingerprint: vi.fn(),
    verifySignature: vi.fn(), generateKeyPair: vi.fn(),
  },
}))

// Real authenticateRequest by default; only the positive control overrides it.
vi.mock('@/lib/amp-auth', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/amp-auth')>()
  mockAmpAuth.authenticateRequest.mockImplementation((...a: Parameters<typeof actual.authenticateRequest>) => actual.authenticateRequest(...a))
  return { ...actual, authenticateRequest: (...a: Parameters<typeof actual.authenticateRequest>) => mockAmpAuth.authenticateRequest(...a) }
})
vi.mock('@/lib/agent-auth', () => ({
  authenticateAgent: (...a: unknown[]) => mockAgentAuth.authenticateAgent(...a),
  buildAuthContext: (...a: unknown[]) => mockAgentAuth.buildAuthContext(...a),
}))
vi.mock('@/lib/agent-registry', () => mockRegistry)
vi.mock('@/lib/amp-keys', () => mockKeys)
vi.mock('@/services/element-management-service', () => ({
  DeleteAgent: (...a: unknown[]) => mockEms.DeleteAgent(...a),
  ChangeMetadata: (...a: unknown[]) => mockEms.ChangeMetadata(...a),
}))
vi.mock('@/lib/messageQueue', () => ({ resolveAgentIdentifier: vi.fn() }))
vi.mock('@/lib/hosts-config-server.mjs', () => ({
  getSelfHostId: vi.fn(() => 'local'),
  getSelfHost: vi.fn(() => ({ id: 'local', name: 'local', url: 'http://localhost:23000' })),
  getHostById: vi.fn(),
  isSelf: vi.fn(() => true),
  getOrganization: vi.fn(() => 'test-org'),
}))

import { DELETE, PATCH } from '@/app/api/v1/agents/me/route'
import { NextRequest } from 'next/server'

function req(method: 'DELETE' | 'PATCH', auth: string, body?: unknown): NextRequest {
  return new NextRequest(new URL('http://localhost:23000/api/v1/agents/me'), {
    method,
    headers: { Authorization: auth, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

let realAuth: (...a: unknown[]) => unknown

beforeEach(async () => {
  vi.clearAllMocks()
  // The server-issued credential WOULD resolve an agent if anything consulted the broad stack.
  mockAgentAuth.authenticateAgent.mockReturnValue({ agentId: 'agent-1' })
  mockRegistry.getAgent.mockReturnValue({ id: 'agent-1', name: 'probe', metadata: {} })
  mockEms.DeleteAgent.mockResolvedValue({ success: true })
  mockEms.ChangeMetadata.mockResolvedValue({ success: true })
  if (!realAuth) {
    const actual = await vi.importActual<typeof import('@/lib/amp-auth')>('@/lib/amp-auth')
    realAuth = actual.authenticateRequest as (...a: unknown[]) => unknown
  }
  mockAmpAuth.authenticateRequest.mockImplementation((...a: unknown[]) => realAuth(...a))
})

describe('/api/v1/agents/me mutating verbs stay strict', () => {
  it('DELETE with an mst_* session secret is 401 and reaches neither DeleteAgent nor authenticateAgent', async () => {
    /** The GET widening must not let a server-issued session secret self-deregister an agent. */
    const res = await DELETE(req('DELETE', 'Bearer mst_session_secret'))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe('unauthorized')
    expect(mockEms.DeleteAgent).not.toHaveBeenCalled()
    expect(mockAgentAuth.authenticateAgent).not.toHaveBeenCalled()
  })

  it('DELETE with an aim_tk_* AID token is 401 and DeleteAgent is never called', async () => {
    /** Same refusal for the other server-issued credential kind. */
    const res = await DELETE(req('DELETE', 'Bearer aim_tk_some_token'))
    expect(res.status).toBe(401)
    expect(mockEms.DeleteAgent).not.toHaveBeenCalled()
  })

  it('PATCH with an mst_* session secret is 401, never consults authenticateAgent, and updates nothing', async () => {
    /** updateAgentSelf must keep refusing the credential getAgentSelf now accepts. */
    const res = await PATCH(req('PATCH', 'Bearer mst_session_secret', { alias: 'hijacked' }))
    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe('unauthorized')
    expect(mockAgentAuth.authenticateAgent).not.toHaveBeenCalled()
    expect(mockRegistry.updateAgent).not.toHaveBeenCalled()
    expect(mockEms.ChangeMetadata).not.toHaveBeenCalled()
  })

  it('positive control: DELETE with a credential the AMP authenticator accepts calls DeleteAgent once', async () => {
    /** Proves the 401s above come from the strict auth, not from a broken route. */
    mockAmpAuth.authenticateRequest.mockReturnValueOnce({ authenticated: true, agentId: 'agent-1', address: 'amp:probe@local' })
    const res = await DELETE(req('DELETE', 'Bearer amp_live_sk_valid'))
    expect(res.status).toBe(200)
    expect(mockEms.DeleteAgent).toHaveBeenCalledTimes(1)
    expect(mockEms.DeleteAgent.mock.calls[0][0]).toBe('agent-1')
    expect(mockAgentAuth.authenticateAgent).not.toHaveBeenCalled()
  })
})
