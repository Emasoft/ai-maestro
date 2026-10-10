import type { JsonPatch } from './json-patch'

/**
 * LedgerOp — the taxonomy of recorded operations.
 *
 * The three legacy values (`create` / `update` / `delete`) are retained
 * for backward compatibility with ledger entries written before the
 * per-op extension (2026-04-20, TRDD-eac02238). New entries SHOULD use
 * the operation-specific names so a state-restore tool can replay
 * operations in order.
 *
 * The set is intentionally additive. `verify()` does NOT enum-check
 * `op` — it only validates hash chain + signature — so a newer ledger
 * file with an op the current binary doesn't know is still verifiable.
 * However, callers SHOULD stick to the declared taxonomy so that
 * external audit tools can group events.
 */
export type LedgerOp =
  // ── Legacy / generic (pre-extension) ─────────────────────────
  | 'create' | 'update' | 'delete'
  // ── Agent lifecycle ──────────────────────────────────────────
  | 'create_agent' | 'delete_agent'
  | 'change_title' | 'change_plugin' | 'change_client'
  | 'change_team' | 'change_name' | 'change_folder'
  | 'change_avatar' | 'change_cli_args' | 'change_model'
  | 'change_metadata'
  | 'install_element' | 'change_skill' | 'change_agent_def'
  | 'change_command' | 'change_rule' | 'change_output_style'
  | 'change_mcp' | 'change_lsp' | 'change_hook'
  | 'send_message'
  // ── R9.13 enforcement (TRDD-c7a81642) ────────────────────────
  | 'hibernate_role_missing' | 'hibernate_role_missing_at_boot'
  | 'wake' | 'hibernate'
  // ── R42.7 daemon fleet restart (TRDD-QZL828OD) ───────────────
  /** The server-as-daemon restarted a harness agent after a global change it just
   *  applied. Declared rather than left to the open taxonomy because R42.7(e) makes
   *  the audit trail part of the grant: an unattended fan-out has to be groupable by
   *  an external audit tool, not just technically verifiable. */
  | 'fleet_restart'
  // ── R42.8 blocked-prompt unblock (TRDD-AODXPI5E) ─────────────
  /** A MANAGER or CHIEF-OF-STAFF answered the pending prompt a STALLED agent was blocked
   *  on. Declared rather than left to the open taxonomy for the same reason `fleet_restart`
   *  is: R42.8(h) makes the audit trail PART OF THE GRANT. R42 revokes cross-agent drive
   *  outright, and this is its single carve-out — so the one class of cross-agent keystroke
   *  the system still permits has to be groupable by an external audit tool, not merely
   *  verifiable. An exception nobody can enumerate after the fact is indistinguishable from
   *  the rule never having held.
   *
   *  Carries an EMPTY diff on purpose: an unblock mutates no registry field. Its audit value
   *  is entirely in WHO did it TO WHOM and WHEN — the authAction/authAgentId/authActor
   *  triple — which is the same shape `send_message` already uses. */
  | 'unblock_prompt'
  // ── Team lifecycle ───────────────────────────────────────────
  | 'create_team' | 'delete_team' | 'update_team'
  // ── Group lifecycle ──────────────────────────────────────────
  | 'create_group' | 'delete_group' | 'update_group'
  // ── Governance ───────────────────────────────────────────────
  | 'set_password' | 'set_manager' | 'set_user' | 'set_avatar'
  // ── Cemetery ─────────────────────────────────────────────────
  | 'archive_agent' | 'purge_cemetery'
  // ── Marketplace ──────────────────────────────────────────────
  | 'add_marketplace' | 'remove_marketplace' | 'update_marketplace'
  // ── System tracker (TRDD-7123d51a §9 follow-up, #242) ────────
  /**
   * Emitted by `lib/system-tracker.ts` when a client binary version
   * changes between scans. The diff carries { old, new, client } on a
   * path like `/system/clientVersions/<client>`.
   */
  | 'change_client_version'
  // ── Portfolio / secure-enclave tokens (R28) ──────────────────
  /**
   * The host-signed portfolio ledger chain (R34 anchor). `issue` records a
   * mint, `consume` a one-shot approval spend, `revoke` an explicit/cascade
   * revocation. Appended to a SEPARATE ledger (portfolios.ledger.json), never
   * the agent-registry ledger.
   */
  | 'issue_portfolio_token' | 'consume_portfolio_token' | 'revoke_portfolio_token'
  // ── Identity / AID lifecycle (R33/R34/R35/R40) ───────────────
  /**
   * The host-signed AID-association chain (R34.1 anchor). These ops record the
   * binding between an Ed25519 fingerprint and an agent (or the foreign-host
   * approval that re-issued a fresh native AID). Appended to the SAME
   * agents/registry.json ledger as create_agent, so a single chain proves both
   * the agent's existence and its identity. `verify()` does not enum-check `op`,
   * so adding these is additive — existing ledger files verify byte-for-byte.
   *
   * - aid_associate       — binds a fingerprint → agentId. THE row R34.1 searches for.
   * - aid_reissue         — a foreign AID retired, a new native AID minted under MAESTRO sudo (R34.2).
   * - aid_approve_foreign — MAESTRO approved a foreign agent/user AID for this host (R35.2).
   * - aid_revoke          — an AID association revoked (compromise / agent delete) — recovery must honor it.
   * - foreign_user_grant  — R40.2 MANAGER-scoped per-command grant to a foreign user.
   * - foreign_user_revoke — R40.2 revoke of such a grant.
   */
  | 'aid_associate' | 'aid_reissue' | 'aid_approve_foreign' | 'aid_revoke'
  | 'foreign_user_grant' | 'foreign_user_revoke'
  // ── Plugin install records (TRDD-FHBGF0WG / TRDD-AQTGAY60) ───
  /**
   * Surgery on `~/.claude/plugins/installed_plugins.json`, the file that records WHERE each
   * plugin is installed. It is mutated on every local uninstall and on agent deletion, and
   * until now none of that reached the ledger — so a state-restore could put an agent's
   * registry row back and leave its plugin installs unrecoverable.
   *
   * - remove_plugin_records  — local records taken out. `value` carries the FULL removed
   *   records, which is what makes the op revertible: restoring is re-adding that value.
   * - restore_plugin_records — those records put back. **The revert is itself recorded**, so
   *   the chain shows both directions and no mutation of this file escapes the ledger.
   */
  | 'remove_plugin_records' | 'restore_plugin_records'
  // ── Settings-file watcher (TRDD-MN0Q1IA2 items 8+9) ──────────
  /**
   * A `settings.json` / `settings.local.json` changed on disk — global, an agent workdir, or a
   * workspace decoded from a transcript. Emitted by `lib/settings-watcher.ts` with
   * `authActor: 'system'`, since no user or agent request initiated it: the watcher OBSERVES a
   * write that already happened, whoever made it. That is the point — a change nobody recorded
   * is exactly the one worth having in the chain.
   *
   * The diff carries FINGERPRINTS ONLY (`{sha256, size}` before/after) on a path like
   * `/settings/<absolute file path>` — never file contents. A settings file legitimately holds an
   * `env` block and tokens, and this ledger is signed and long-lived, so recording the values
   * would republish the secrets it is meant to protect. A digest proves the change and detects
   * tampering while revealing nothing; widening it to carry values is a separate decision with a
   * separate threat model.
   */
  | 'change_settings_file'
  // ── Security-config load fallback (TRDD-ADM0CHTJ) ────────────
  /**
   * The stored encrypted security config held a non-numeric field or a non-object section and
   * the loader fell back to the defaults. Emitted by `lib/security-config.ts` with
   * `authActor: 'system'`. The diff names the field/section only, NEVER the stored value.
   */
  | 'security_config_fallback'

/**
 * LedgerActor — who initiated the operation.
 *
 * - `user`   — human via UI (cookie-auth session).
 * - `agent`  — agent via API with AID proof-of-possession (Bearer token).
 * - `system` — internal (startup scan, PG04 auto-repair, subconscious tracker).
 */
export type LedgerActor = 'user' | 'agent' | 'system'

export interface LedgerEntry {
  seq: number
  ts: string
  prevHash: string
  op: LedgerOp
  path: string
  diff: JsonPatch
  signerHostId: string
  signerKeyFingerprint: string
  /**
   * Authorization context — optional, additive (TRDD-eac02238).
   *
   * Legacy v1 entries (written before 2026-04-20) do NOT carry these
   * fields. When absent, the field is OMITTED from the canonicalized
   * form so that old entries verify identically pre/post upgrade.
   *
   * `authAction` is a short machine-readable name of the authorization
   * check that passed (typically matches `op` but can differ for
   * higher-level pipelines that gate multiple ops).
   */
  authAction?: string
  /** The agent id that initiated this op (only set when authActor='agent'). */
  authAgentId?: string
  /** Who initiated the op — see {@link LedgerActor}. */
  authActor?: LedgerActor
  signature: string
}

/** Options for SignedLedger.append() — keeps call-site backward compatible. */
export interface AppendOptions {
  authAction?: string
  authAgentId?: string
  authActor?: LedgerActor
}

export interface LedgerFile {
  version: 1
  entries: LedgerEntry[]
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; seq: number; reason: string }

export interface LedgerStats {
  entryCount: number
  lastSeq: number
  lastTs: string
  rootHash: string
}
