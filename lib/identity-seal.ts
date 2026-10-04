/**
 * The identity-file integrity seal — TRDD-W4MTW35A safeguard.
 *
 * Every file the identity path consults (agents/registry.json, sessions.json, teams.json,
 * groups.json, governance.json, ...) is writable by the agent uid: every agent IS the file
 * owner, so the 600/644 split buys nothing. Rewriting the map, keeping the kernel honest,
 * yields any identity — the weakest link in the peer-credential design is the file, not the
 * syscall. This module makes the identity-bearing state AUTHENTICATED rather than
 * possession-protected: each sealed file is fingerprinted (sha256 + size + mode), the
 * fingerprint set is signed with the HOST signing key (lib/host-keys, the same Ed25519 key
 * the signed ledgers use), and the seal is VERIFIED on read. A file mutated outside a
 * legitimate writer no longer matches its seal, and verifyAllLedgers() (lib/ledger-startup)
 * flips the server into the same read-only-on-tamper mode a tampered ledger does — every
 * write route 503s until the operator reseals.
 *
 * THE HONEST CEILING (read before "hardening" this): on a shared-uid host the signing key
 * itself (~/.aimaestro/host-keys/private.hex, 0600) is readable by the same uid, so an
 * UNCONFINED agent could re-sign a forged seal. The seal is therefore tamper-EVIDENCE, not
 * containment — its value is (a) detection of every out-of-band write, (b) automatic
 * read-only lockdown on detection, and (c) it becomes fully strong the moment
 * TRDD-K4BEKT3L lands (root-owned server tree / host-keys), with zero further changes here.
 * The per-agent sandbox profile (lib/agent-sandbox-profile.ts) already denies the write
 * outright for confined agents; the two compose.
 *
 * SEAL-DELETION behaviour: a missing seal file at verify time is an ALARM (ok: false) once
 * this process has seen a seal — deleting the seal must not read as "nothing to check".
 * The one exception is FIRST-RUN bootstrap: verifyAllLedgers auto-seals when no seal has
 * ever existed (otherwise every fresh install would boot into read-only). An agent that
 * deletes the seal AND restarts the server re-blesses whatever is on disk — that residual
 * hole is the shared-uid ceiling above, not a bug to patch here.
 *
 * OPERATION — reseal after every LEGITIMATE write: each writer of a sealed file calls
 * resealFile() right after its atomic rename (grep `resealFile(` for the wired sites).
 * A writer that forgets to reseal produces a false tamper on the next verify — fail-closed
 * by construction, which is why the wiring is swept in tests/security/identity-seal.test.ts.
 * Manual re-seal (e.g. after an operator edits a file by hand):
 *   node --import tsx scripts/identity-seal.mjs seal
 */

import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { statePath } from '@/lib/ecosystem-constants'
import { signHostAttestation, getHostPublicKeyHex, verifyHostAttestation } from '@/lib/host-keys'

/** The seal file lives in the state dir. Injectable in every function for tests. */
export function identitySealPath(): string {
  return statePath('identity-seal.json')
}

/**
 * The identity-bearing set, from the card enumeration (2026-08-26) plus the credential
 * stores the identity path authenticates through. Path keys are RELATIVE TO THE STATE DIR
 * so the seal survives a relocated state dir. Deliberately excluded: chat-state, backups,
 * ledger archives, aid-recovery-cache.json (a derived rebuild artifact) and
 * security-config.enc (AES-GCM — tamper is detected at decrypt).
 */
export const SEALED_FILES: readonly string[] = [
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

export interface SealFingerprint {
  sha256: string
  size: number
  mode: number
}

/** `null` entry = the file is ABSENT and that absence is sealed. */
export type SealEntry = SealFingerprint | null

export interface IdentitySealFile {
  version: 1
  sealedAt: string
  entries: Record<string, SealEntry>
  signature: string
}

export type SealFileStatus =
  | 'ok'
  | 'modified'
  | 'deleted'
  | 'untracked'
  | 'absent-ok'
  | 'unreadable'

export interface SealVerifyResult {
  ok: boolean
  sealStatus: 'verified' | 'missing' | 'tampered-signature' | 'unreadable'
  results: Array<{ file: string; status: SealFileStatus }>
  details: string
}

function fingerprint(absPath: string): SealFingerprint | null {
  try {
    const buf = fs.readFileSync(absPath)
    const stat = fs.statSync(absPath)
    return {
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      size: buf.length,
      mode: stat.mode & 0o777,
    }
  } catch {
    return null
  }
}

/** Canonical string that is signed — entries in SEALED_FILES declaration order, so the
 *  signature is deterministic across reseals that change nothing. */
function canonicalEntries(entries: Record<string, SealEntry>): string {
  const ordered: Record<string, SealEntry> = {}
  for (const rel of SEALED_FILES) {
    if (rel in entries) ordered[rel] = entries[rel]
  }
  return JSON.stringify({ version: 1, entries: ordered })
}

function readSeal(sealPath: string): IdentitySealFile | null {
  try {
    return JSON.parse(fs.readFileSync(sealPath, 'utf-8')) as IdentitySealFile
  } catch {
    return null
  }
}

function writeSeal(entries: Record<string, SealEntry>, sealPath: string): void {
  const dir = path.dirname(sealPath)
  fs.mkdirSync(dir, { recursive: true })
  const payload: Omit<IdentitySealFile, 'signature'> = {
    version: 1,
    sealedAt: new Date().toISOString(),
    entries,
  }
  const signature = signHostAttestation(canonicalEntries(entries))
  const seal: IdentitySealFile = { ...payload, signature }
  const tmp = `${sealPath}.tmp.${process.pid}.${Date.now()}`
  fs.writeFileSync(tmp, JSON.stringify(seal, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, sealPath)
}

/**
 * Seal every identity file at its CURRENT content. First-run bootstrap and the operator's
 * manual re-seal both land here. Existing entries for files not in this call are preserved
 * (absent stays absent) — sealing never resurrects or widens coverage silently.
 */
export function sealIdentityFiles(opts: { files?: readonly string[]; sealPath?: string } = {}): void {
  const sealPath = opts.sealPath ?? identitySealPath()
  const existing = readSeal(sealPath)?.entries ?? {}
  const entries: Record<string, SealEntry> = {}
  for (const rel of SEALED_FILES) {
    if (opts.files && !opts.files.includes(rel)) {
      if (rel in existing) entries[rel] = existing[rel]
      continue
    }
    entries[rel] = fingerprint(statePath(rel))
  }
  writeSeal(entries, sealPath)
}

/**
 * Reseal ONE file after a legitimate writer renamed it into place. Best-effort by design:
 * a failed reseal throws nothing (the write already happened) but leaves the seal
 * disagreeing with disk, so the next verify fails closed and the log names the cause.
 */
export function resealFile(absPath: string, opts: { sealPath?: string } = {}): void {
  try {
    const sealPath = opts.sealPath ?? identitySealPath()
    const seal = readSeal(sealPath)
    const entries: Record<string, SealEntry> = seal?.entries ?? {}
    const rel = toRel(absPath)
    if (!rel) {
      console.error('[identity-seal] resealFile: path outside the state dir, not sealed:', absPath)
      return
    }
    entries[rel] = fingerprint(absPath)
    writeSeal(entries, sealPath)
  } catch (err) {
    console.error(
      '[identity-seal] RESEAL FAILED — the next verify will fail closed (read-only) until a manual re-seal:',
      err instanceof Error ? err.message : err,
    )
  }
}

/** Map an absolute path back to its SEALED_FILES rel key, or null when outside the state dir. */
function toRel(absPath: string): string | null {
  const norm = absPath.replace(/\/+$/, '')
  for (const rel of SEALED_FILES) {
    if (norm === statePath(rel) || norm.endsWith('/' + rel)) return rel
  }
  return null
}

/** Record that a sealed file was legitimately DELETED (e.g. clearPersistedSessions). */
export function unsealFile(absPath: string, opts: { sealPath?: string } = {}): void {
  try {
    const sealPath = opts.sealPath ?? identitySealPath()
    const seal = readSeal(sealPath)
    if (!seal) return
    const rel = toRel(absPath)
    if (!rel || !(rel in seal.entries)) return
    seal.entries[rel] = null
    writeSeal(seal.entries, sealPath)
  } catch (err) {
    console.error('[identity-seal] UNSEAL FAILED:', err instanceof Error ? err.message : err)
  }
}

// Module-state: has this process ever SEEN a seal? A seal that existed and then vanished is
// an alarm, not a bootstrap (see the SEAL-DELETION note in the header).
let _sealEverExisted = false

/**
 * Verify the seal against the disk. Fail-closed on every shape that is not a clean match:
 * unreadable seal, bad signature, any modified/deleted/untracked file. Pass
 * autoSealIfMissing ONLY from boot (verifyAllLedgers) so a fresh install bootstrap-seals
 * instead of booting read-only.
 */
export function verifyIdentitySeal(
  opts: { files?: readonly string[]; sealPath?: string; autoSealIfMissing?: boolean } = {},
): SealVerifyResult {
  const sealPath = opts.sealPath ?? identitySealPath()
  const seal = readSeal(sealPath)

  if (!seal) {
    if (!_sealEverExisted && opts.autoSealIfMissing) {
      sealIdentityFiles({ files: opts.files, sealPath })
      _sealEverExisted = true
      return {
        ok: true,
        sealStatus: 'verified',
        results: [],
        details: '[identity-seal] first-run bootstrap: sealed current contents',
      }
    }
    return {
      // FAIL CLOSED both ways: a seal we saw before is gone (deletion is tampering),
      // and a seal that never existed cannot attest anything — only the boot path's
      // autoSeal bootstrap turns absence into a verified-clean start.
      ok: false,
      sealStatus: _sealEverExisted ? 'tampered-signature' : 'missing',
      results: [],
      details: _sealEverExisted
        ? '[identity-seal] SEAL FILE DELETED mid-run — treated as tampering (fail-closed)'
        : '[identity-seal] no seal file — pass autoSealIfMissing from boot to bootstrap',
    }
  }

  _sealEverExisted = true

  // Signature first, over the seal's OWN canonicalized content — a forged entries map with
  // a stale signature dies here before any file comparison matters.
  let signatureOk = false
  try {
    signatureOk = verifyHostAttestation(canonicalEntries(seal.entries), seal.signature, getHostPublicKeyHex())
  } catch {
    signatureOk = false
  }
  if (!signatureOk) {
    return {
      ok: false,
      sealStatus: 'tampered-signature',
      results: [],
      details: '[identity-seal] seal signature INVALID — the seal itself was forged or corrupted',
    }
  }

  const results: SealVerifyResult['results'] = []
  let ok = true
  for (const rel of SEALED_FILES) {
    if (opts.files && !opts.files.includes(rel)) continue
    const sealed = seal.entries[rel]
    const fp = fingerprint(statePath(rel))
    if (fp === null && sealed === null) {
      results.push({ file: rel, status: 'absent-ok' })
      continue
    }
    if (fp === null && sealed !== null) {
      ok = false
      results.push({ file: rel, status: 'deleted' })
      continue
    }
    if (fp !== null && sealed === null) {
      ok = false
      results.push({ file: rel, status: 'untracked' })
      continue
    }
    if (!sealed || !fp || sealed.sha256 !== fp.sha256 || sealed.size !== fp.size || sealed.mode !== fp.mode) {
      ok = false
      results.push({ file: rel, status: 'modified' })
      continue
    }
    results.push({ file: rel, status: 'ok' })
  }

  return {
    ok,
    sealStatus: 'verified',
    results,
    details: ok
      ? '[identity-seal] all sealed identity files verified'
      : '[identity-seal] TAMPER: ' +
        results
          .filter(r => r.status !== 'ok' && r.status !== 'absent-ok')
          .map(r => `${r.file} (${r.status})`)
          .join(', '),
  }
}
