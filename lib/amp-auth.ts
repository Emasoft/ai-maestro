/**
 * AMP Authentication & API Key Management
 *
 * Handles API key generation, validation, and management for AMP protocol.
 * Keys are stored hashed for security.
 *
 * Key format: amp_<environment>_<type>_<random>
 * Example: amp_live_sk_abc123def456...
 */

import fs from 'fs'
import path from 'path'
import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import type { AMPApiKeyRecord, AMPKeyRotationResponse, AMPErrorCode } from './types/amp'
// SF-004: File locking for read-modify-write operations
import { withLock } from '@/lib/file-lock'
import { getStateDir } from '@/lib/ecosystem-constants'

const AIMAESTRO_DIR = getStateDir()
const API_KEYS_FILE = path.join(AIMAESTRO_DIR, 'amp-api-keys.json')

import { resealFile } from '@/lib/identity-seal'

// Key format constants
const KEY_PREFIX_LIVE = 'amp_live_sk_'
const KEY_PREFIX_TEST = 'amp_test_sk_'
const KEY_LENGTH = 32 // 32 random bytes = 64 hex chars

// Grace period for old keys after rotation (24 hours)
const KEY_ROTATION_GRACE_PERIOD_MS = 24 * 60 * 60 * 1000

// ============================================================================
// Storage Helpers
// ============================================================================

/**
 * Ensure the AIMaestro directory exists
 */
function ensureDir(): void {
  if (!fs.existsSync(AIMAESTRO_DIR)) {
    fs.mkdirSync(AIMAESTRO_DIR, { recursive: true, mode: 0o700 })
  }
}

// CC-P4-006: In-memory cache for API keys to avoid reading the file on every auth request.
// Invalidated on write (saveApiKeys) and expires after TTL.
const API_KEYS_CACHE_TTL_MS = 30_000 // 30 seconds
let _apiKeysCache: AMPApiKeyRecord[] | null = null
let _apiKeysCacheTimestamp = 0

/**
 * Internal: Load API keys and return the raw cache reference.
 * Used only by validateApiKey for in-place last_used_at mutation (SF-039).
 * All other callers MUST use loadApiKeys() which returns a defensive copy (SF-037).
 */
function _loadApiKeysRaw(): AMPApiKeyRecord[] {
  const now = Date.now()
  if (_apiKeysCache !== null && (now - _apiKeysCacheTimestamp) < API_KEYS_CACHE_TTL_MS) {
    return _apiKeysCache
  }

  ensureDir()

  if (!fs.existsSync(API_KEYS_FILE)) {
    _apiKeysCache = []
    _apiKeysCacheTimestamp = now
    return _apiKeysCache
  }

  try {
    const data = fs.readFileSync(API_KEYS_FILE, 'utf-8')
    _apiKeysCache = JSON.parse(data) as AMPApiKeyRecord[]
    _apiKeysCacheTimestamp = now
    return _apiKeysCache
  } catch (error) {
    console.error('[AMP Auth] Failed to load API keys:', error)
    // SF-027: Cache the empty result on error to avoid re-reading a corrupt file on every call
    _apiKeysCache = []
    _apiKeysCacheTimestamp = Date.now()
    return []
  }
}

/**
 * Load all API key records (uses in-memory cache with TTL).
 * SF-037: Returns a defensive shallow copy so external mutations cannot corrupt the cache.
 */
function loadApiKeys(): AMPApiKeyRecord[] {
  return [..._loadApiKeysRaw()]
}

/**
 * Save API key records
 * NT-031: Uses atomic write (temp + rename) to prevent file corruption on crash
 */
function saveApiKeys(keys: AMPApiKeyRecord[]): void {
  ensureDir()

  try {
    const tmpFile = API_KEYS_FILE + `.tmp.${process.pid}`
    fs.writeFileSync(tmpFile, JSON.stringify(keys, null, 2), { mode: 0o600 })
    fs.renameSync(tmpFile, API_KEYS_FILE)
    // TRDD-W4MTW35A: AMP keys authenticate agents — reseal.
    resealFile(API_KEYS_FILE)
    // CC-P4-006: Eagerly populate cache so next read picks up fresh data
    _apiKeysCache = keys
    _apiKeysCacheTimestamp = Date.now()
  } catch (error) {
    console.error('[AMP Auth] Failed to save API keys:', error)
    throw new Error('Failed to save API key')
  }
}

// ============================================================================
// Key Hashing
// ============================================================================

/**
 * Hash an API key for secure storage
 * Uses SHA-256 with a prefix to identify the hash type.
 * WARNING: Unsalted SHA-256 is acceptable for high-entropy API keys (256-bit random).
 * Do NOT reuse this function for lower-entropy secrets (passwords, PINs, etc.).
 * Phase 2: Migrate to HMAC-SHA256 with per-record salt (SF-054/SF-065).
 */
export function hashApiKey(apiKey: string): string {
  return 'sha256:' + createHash('sha256').update(apiKey).digest('hex')
}

/**
 * Compare a plain API key with a stored hash using constant-time comparison
 * to prevent timing attacks on hash values.
 */
export function verifyApiKeyHash(apiKey: string, storedHash: string): boolean {
  const computedHash = hashApiKey(apiKey)
  const a = Buffer.from(computedHash, 'utf8')
  const b = Buffer.from(storedHash, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// ============================================================================
// Key Generation
// ============================================================================

/**
 * Generate a new API key
 * Format: amp_live_sk_{random_hex}
 */
export function generateApiKey(isTest: boolean = false): string {
  const prefix = isTest ? KEY_PREFIX_TEST : KEY_PREFIX_LIVE
  const randomPart = randomBytes(KEY_LENGTH).toString('hex')
  return `${prefix}${randomPart}`
}

/**
 * Check if a string looks like a valid API key format
 */
export function isValidApiKeyFormat(apiKey: string): boolean {
  return (
    (apiKey.startsWith(KEY_PREFIX_LIVE) || apiKey.startsWith(KEY_PREFIX_TEST)) &&
    apiKey.length === KEY_PREFIX_LIVE.length + (KEY_LENGTH * 2)
  )
}

// ============================================================================
// Key Management
// ============================================================================

/**
 * Create a new API key for an agent
 * Returns the plain API key (shown ONLY ONCE to the user)
 */
export async function createApiKey(
  agentId: string,
  tenantId: string,
  address: string
): Promise<string> {
  // SF-004: Serialize read-modify-write on the API keys file
  return withLock('amp-api-keys', () => {
    const apiKey = generateApiKey()
    const keyHash = hashApiKey(apiKey)

    const record: AMPApiKeyRecord = {
      key_hash: keyHash,
      agent_id: agentId,
      tenant_id: tenantId,
      address,
      created_at: new Date().toISOString(),
      expires_at: null,
      status: 'active'
    }

    const keys = loadApiKeys()
    keys.push(record)
    saveApiKeys(keys)

    console.log(`[AMP Auth] Created API key for agent ${agentId.substring(0, 8)}... (${address})`)

    return apiKey
  }) // end withLock('amp-api-keys')
}

/**
 * Validate an API key and return the associated record
 * Returns null if invalid or expired
 */
// Debounce lastUsed writes: only save at most once per 60 seconds per key
const _lastUsedWriteTimestamps = new Map<string, number>()
const LAST_USED_WRITE_INTERVAL_MS = 60_000

export function validateApiKey(apiKey: string): AMPApiKeyRecord | null {
  if (!isValidApiKeyFormat(apiKey)) {
    return null
  }

  // SF-004: validateApiKey remains sync because lastUsed writes are debounced (60s),
  // making concurrent write conflicts extremely unlikely. The mutating functions
  // (createApiKey, rotateApiKey, revokeApiKey) use withLock for safety.
  //
  // SF-037: loadApiKeys() returns a defensive copy for external callers. For the
  // validation hot path we need the raw cache reference so last_used_at mutations
  // persist in the cache without cloning on every call.
  const keys = _loadApiKeysRaw()
  const keyHash = hashApiKey(apiKey)

  // SF-034: Iterate ALL keys to prevent timing side-channel from early-exit find().
  // Even though 256-bit entropy makes timing attacks impractical, constant-time iteration
  // is the correct pattern for credential validation.
  let record: AMPApiKeyRecord | null = null
  for (const k of keys) {
    const a = Buffer.from(k.key_hash, 'utf8')
    const b = Buffer.from(keyHash, 'utf8')
    const hashMatch = a.length === b.length && timingSafeEqual(a, b)
    const isValid = hashMatch &&
      k.status === 'active' &&
      (!k.expires_at || new Date(k.expires_at) > new Date())
    // Always evaluate every key; capture the first match without breaking
    if (isValid && record === null) {
      record = k
    }
  }

  if (record) {
    // SF-039: Intentionally mutates cached array in-place for last_used_at tracking.
    // The debounce below limits disk writes. The mutation avoids cloning the entire
    // array on every validation call (hot path).
    const now = Date.now()
    const lastWrite = _lastUsedWriteTimestamps.get(keyHash) || 0
    if (now - lastWrite > LAST_USED_WRITE_INTERVAL_MS) {
      record.last_used_at = new Date().toISOString()
      // MF-009: Wrap saveApiKeys in withLock to prevent concurrent cache mutation
      // Fire-and-forget: validation remains synchronous; the debounced write serializes on disk.
      // Must catch rejection -- `void` swallows it, hiding disk write failures.
      withLock('amp-api-keys', () => { saveApiKeys(keys) })
        .catch(err => console.error('[AMP-AUTH] Background save failed:', err))
      _lastUsedWriteTimestamps.set(keyHash, now)
    }
  }

  return record || null
}

/**
 * Get agent ID from API key
 * Convenience wrapper around validateApiKey
 */
export function getAgentIdFromApiKey(apiKey: string): string | null {
  const record = validateApiKey(apiKey)
  return record?.agent_id || null
}

/**
 * Extract API key from Authorization header
 * Supports "Bearer <token>" format
 */
export function extractApiKeyFromHeader(authHeader: string | null): string | null {
  if (!authHeader) return null

  if (authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }

  // Also accept raw key for convenience
  if (isValidApiKeyFormat(authHeader)) {
    return authHeader
  }

  return null
}

/**
 * Rotate an API key
 * Creates a new key and sets expiration on the old one
 */
export async function rotateApiKey(oldApiKey: string): Promise<AMPKeyRotationResponse | null> {
  // SF-004: Serialize read-modify-write on the API keys file
  return withLock('amp-api-keys', () => {
  const keys = loadApiKeys()
  const oldKeyHash = hashApiKey(oldApiKey)

  const oldRecord = keys.find(k => {
    // Use constant-time comparison for hash to prevent timing attacks
    const a = Buffer.from(k.key_hash, 'utf8')
    const b = Buffer.from(oldKeyHash, 'utf8')
    return a.length === b.length && timingSafeEqual(a, b) && k.status === 'active'
  })
  if (!oldRecord) {
    return null
  }

  // Create new key
  const newApiKey = generateApiKey()
  const newKeyHash = hashApiKey(newApiKey)

  const now = new Date()
  const graceExpiry = new Date(now.getTime() + KEY_ROTATION_GRACE_PERIOD_MS)

  // Update old key with expiration
  oldRecord.expires_at = graceExpiry.toISOString()

  // Create new key record
  const newRecord: AMPApiKeyRecord = {
    key_hash: newKeyHash,
    agent_id: oldRecord.agent_id,
    tenant_id: oldRecord.tenant_id,
    address: oldRecord.address,
    created_at: now.toISOString(),
    expires_at: null,
    status: 'active'
  }

  keys.push(newRecord)
  saveApiKeys(keys)

  console.log(`[AMP Auth] Rotated API key for agent ${oldRecord.agent_id.substring(0, 8)}...`)

  return {
    api_key: newApiKey,
    expires_at: null,
    previous_key_valid_until: graceExpiry.toISOString()
  }
  }) // end withLock('amp-api-keys')
}

/**
 * Revoke an API key
 */
export async function revokeApiKey(apiKey: string): Promise<boolean> {
  // SF-004: Serialize read-modify-write on the API keys file
  return withLock('amp-api-keys', () => {
  const keys = loadApiKeys()
  const keyHash = hashApiKey(apiKey)

  const record = keys.find(k => {
    // Use constant-time comparison for hash to prevent timing attacks
    const a = Buffer.from(k.key_hash, 'utf8')
    const b = Buffer.from(keyHash, 'utf8')
    return a.length === b.length && timingSafeEqual(a, b)
  })
  if (!record) {
    return false
  }

  record.status = 'revoked'
  saveApiKeys(keys)

  console.log(`[AMP Auth] Revoked API key for agent ${record.agent_id.substring(0, 8)}...`)

  return true
  }) // end withLock('amp-api-keys')
}

/**
 * The compensation half of a bulk revocation (R51 / TRDD-DQ6XN2VP).
 *
 * `restore` is a CLOSURE over the key hashes this call actually flipped, so a pipeline can undo the
 * revocation without ever HOLDING a key hash itself. That is deliberate: `getKeysForAgent` strips
 * `key_hash` for the same reason, and a rollback snapshot sitting in a pipeline's ctx is exactly the
 * kind of object that ends up in a log line or a report.
 */
export interface AMPKeyRevocation {
  /** How many ACTIVE keys this call flipped to 'revoked'. */
  count: number
  /**
   * Undo exactly THIS revocation and nothing else — only the keys this call flipped go back to
   * 'active'. Keys that were already revoked before the call stay revoked: a blanket "reactivate
   * every revoked key of this agent" would resurrect an old rotated-out key, which is a security
   * regression wearing a rollback's clothes. Idempotent, so it is safe to call after a partial run.
   * Returns how many it restored.
   */
  restore: () => Promise<number>
}

/**
 * Revoke all API keys for an agent, returning a handle that can undo it.
 *
 * The compensation lives HERE rather than in the caller because `loadApiKeys`/`saveApiKeys` are
 * module-private and every mutation runs under `withLock('amp-api-keys')`. Exporting the writers so
 * a pipeline could snapshot-and-restore from outside would bypass that serialization — a
 * concurrency regression, not a convenience (TRDD-DQ6XN2VP).
 */
export async function revokeAllKeysForAgentCompensable(agentId: string): Promise<AMPKeyRevocation> {
  // SF-004: Serialize read-modify-write on the API keys file
  const flipped = await withLock('amp-api-keys', () => {
    const keys = loadApiKeys()
    const hashes: string[] = []

    // Build NEW records instead of mutating in place. loadApiKeys returns a defensive copy of the
    // ARRAY but the record objects are shared with the module cache, so an in-place flip followed by
    // a failing saveApiKeys would leave the cache reporting keys as revoked that are still active on
    // disk. Copy-then-publish makes "the save threw" mean "nothing changed" — which is what lets a
    // gate's undo tolerate a run that threw part-way (Gate.undo, gate-transaction.ts).
    const next = keys.map((key) => {
      if (key.agent_id === agentId && key.status === 'active') {
        hashes.push(key.key_hash)
        return { ...key, status: 'revoked' as const }
      }
      return key
    })

    if (hashes.length > 0) {
      saveApiKeys(next)
      console.log(`[AMP Auth] Revoked ${hashes.length} key(s) for agent ${agentId.substring(0, 8)}...`)
    }

    return hashes
  }) // end withLock('amp-api-keys')

  return { count: flipped.length, restore: () => restoreRevokedKeys(flipped) }
}

/** Flip the named hashes back to 'active'. Module-private: the hashes never leave this file. */
async function restoreRevokedKeys(keyHashes: string[]): Promise<number> {
  if (keyHashes.length === 0) return 0

  return withLock('amp-api-keys', () => {
    const keys = loadApiKeys()
    const wanted = new Set(keyHashes)
    let restored = 0

    const next = keys.map((key) => {
      if (wanted.has(key.key_hash) && key.status === 'revoked') {
        restored++
        return { ...key, status: 'active' as const }
      }
      return key
    })

    if (restored > 0) {
      saveApiKeys(next)
      console.log(`[AMP Auth] Restored ${restored} revoked key(s) (rollback)`)
    }

    return restored
  }) // end withLock('amp-api-keys')
}

/**
 * Revoke all API keys for an agent.
 * Delegates to the compensable form so there is ONE implementation of the flip.
 */
export async function revokeAllKeysForAgent(agentId: string): Promise<number> {
  return (await revokeAllKeysForAgentCompensable(agentId)).count
}

/**
 * Clean up expired keys
 * Should be run periodically
 * SF-038: Wrapped in withLock to serialize read-modify-write on the API keys file
 */
export async function cleanupExpiredKeys(): Promise<number> {
  return withLock('amp-api-keys', () => {
  const keys = loadApiKeys()
  const now = new Date()
  let removedCount = 0

  const activeKeys = keys.filter(k => {
    if (k.status === 'revoked') {
      // Keep revoked keys for audit trail (could add retention policy)
      return true
    }

    if (k.expires_at && new Date(k.expires_at) < now) {
      removedCount++
      return false
    }

    return true
  })

  if (removedCount > 0) {
    saveApiKeys(activeKeys)
    console.log(`[AMP Auth] Cleaned up ${removedCount} expired key(s)`)
  }

  return removedCount
  }) // end withLock('amp-api-keys')
}

/**
 * Get all API keys for an agent (for admin/debugging)
 * Returns records without the actual key hashes exposed
 */
export function getKeysForAgent(agentId: string): Omit<AMPApiKeyRecord, 'key_hash'>[] {
  const keys = loadApiKeys()

  return keys
    .filter(k => k.agent_id === agentId)
    .map(({ key_hash, ...rest }) => rest)
}

// ============================================================================
// Middleware Helper
// ============================================================================

export interface AMPAuthResult {
  authenticated: boolean
  agentId?: string
  tenantId?: string
  address?: string
  error?: AMPErrorCode
  message?: string
}

/**
 * Authenticate a request using the Authorization header
 * Returns authentication result with agent info if valid
 */
export function authenticateRequest(authHeader: string | null): AMPAuthResult {
  const apiKey = extractApiKeyFromHeader(authHeader)

  if (!apiKey) {
    return {
      authenticated: false,
      error: 'unauthorized',
      message: 'Missing or invalid Authorization header'
    }
  }

  const record = validateApiKey(apiKey)

  if (!record) {
    return {
      authenticated: false,
      error: 'unauthorized',
      message: 'Invalid or expired API key'
    }
  }

  return {
    authenticated: true,
    agentId: record.agent_id,
    tenantId: record.tenant_id,
    address: record.address
  }
}

// ============================================================================
// Host Guarantor (P004)
// ============================================================================
//
// When a LOCAL agent's own Ed25519 signature fails verification (missing key
// file, stale key, clock skew, key rotation edge case), the server can vouch
// for the message by re-signing the canonical payload with its host key. The
// resulting envelope carries `guarantor_host_id` and a host-key signature in
// place of the agent signature.
//
// Security invariants:
//   1. Guarantor fallback is only allowed when the sender is in THIS host's
//      registry (cross-host impersonation is impossible — we'd have to ask
//      the other host to sign, and that host would refuse unless the agent
//      is actually theirs).
//   2. The host key is never shared; only the server can mint guarantor
//      signatures.
//   3. The recipient side can always distinguish guarantor-signed messages
//      (`guarantor_host_id` present) from direct agent signatures and may
//      choose to reject the former.
//   4. Cross-host delivery MUST NOT auto-accept a foreign guarantor claim —
//      the recipient host must fetch the claimed guarantor host's public key
//      and verify the signature against it.

/**
 * Check whether the server can guarantor-sign on behalf of a local agent.
 *
 * Returns true only if:
 *   - the sender exists in this host's agent registry, AND
 *   - the sender's hostId matches this host (they are local), AND
 *   - the host keypair is available on disk and usable.
 *
 * Does NOT perform any signing — that's `guarantorSignCanonical`.
 */
export async function canGuarantorSign(senderAgentId: string): Promise<boolean> {
  try {
    const { getAgent } = await import('@/lib/agent-registry')
    const agent = getAgent(senderAgentId)
    if (!agent) return false

    // Sender must be on this host — we never vouch for agents on other hosts.
    const { getSelfHostId } = await import('@/lib/hosts-config')
    const selfHostId = getSelfHostId()
    if (agent.hostId && selfHostId && agent.hostId.toLowerCase() !== selfHostId.toLowerCase()) {
      return false
    }

    // Host key must be available (getOrCreateHostKeyPair throws on failure).
    const { getHostPublicKeyHex } = await import('@/lib/host-keys')
    const pub = getHostPublicKeyHex()
    return typeof pub === 'string' && pub.length > 0
  } catch {
    return false
  }
}

/**
 * Sign a canonical payload string with the host key and return the base64
 * Ed25519 signature. Throws if the host key is unavailable.
 *
 * The caller is responsible for constructing the canonical string using the
 * same format as agent signatures — see `signatureData` construction in
 * `services/amp-service.ts` (from|to|subject|priority|in_reply_to|payloadHash).
 */
export async function guarantorSignCanonical(canonicalPayload: string): Promise<string> {
  const { signHostAttestation } = await import('@/lib/host-keys')
  return signHostAttestation(canonicalPayload)
}

/**
 * Verify a host-guarantor signature against a canonical payload.
 *
 * @param canonicalPayload The canonical payload that was signed (same format
 *                         the sender side produces).
 * @param signatureBase64  The host-key signature to verify.
 * @param hostPublicKeyHex The DER-SPKI hex public key of the claimed guarantor
 *                         host. For local verification, pass this host's own
 *                         public key. For cross-host, fetch from the peer
 *                         host's /api/v1/host-key endpoint.
 */
export async function verifyHostGuarantorSignature(
  canonicalPayload: string,
  signatureBase64: string,
  hostPublicKeyHex: string,
): Promise<boolean> {
  try {
    const { verifyHostAttestation } = await import('@/lib/host-keys')
    return verifyHostAttestation(canonicalPayload, signatureBase64, hostPublicKeyHex)
  } catch {
    return false
  }
}

/**
 * Convenience: return this host's id for stamping into `guarantor_host_id`.
 */
export async function getLocalHostIdForGuarantor(): Promise<string> {
  const { getSelfHostId } = await import('@/lib/hosts-config')
  return getSelfHostId()
}
