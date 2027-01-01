# Issue #32 Audit — Plugin state written outside the agent working directory

**Issue:** [Emasoft/ai-maestro#32](https://github.com/Emasoft/ai-maestro/issues/32) — *"Governance violation: plugins write per-agent state outside the agent working directory — breaks AI Maestro backup + host migration"*
**Author:** Emanuele Sabetta (`@Emasoft`)
**State:** OPEN, 0 comments at audit time
**Audit commit (HEAD of `governance-rules`):** `94f00b5badcfa27a3bf51db556c9f1a5060be0ad`
**Audit scope:** the `ai-maestro` server codebase only (NOT the role-plugin repos). Read-only — no code edits.
**Auditor mode:** sleuth subagent in worktree isolation.

---

## 1. Executive summary

The issue reports that role-plugins (notably `Emasoft/ai-maestro-maintainer-agent`) write per-agent state to **host-global** paths under `$HOME/.aimaestro/<subsystem>/<agentId>/...` and `$HOME/agents/<name>/workspace[-<sid8>]/...`, where AI Maestro's export bundle does NOT see them. The reporter is right; the pattern is symptomatic of a much wider problem **already present in AI Maestro's own server code**, not just in plugins.

This audit found **17 violations** of the "an agent is self-contained in its working directory" invariant in the `ai-maestro` server tree (commit `94f00b5b`). Verdict counts:

| Severity | Count | Meaning |
|---|---|---|
| **CRITICAL** | 4 | Breaks export/import: identity-critical state lost or corrupted on cross-host migration. |
| **MAJOR**    | 7 | State loss on migration but recoverable: behaviour resets, history gone, user re-vetting required. |
| **MINOR**    | 6 | Cache / regeneratable / host-local-by-design data; acceptable IF documented as non-portable, otherwise small UX paper-cuts. |

All 17 belong under the umbrella of **TRDD-1ee4a3c1 — Self-contained portable agents**. The TRDD's 4-phase plan already covers the architectural fix (per-workdir `.aimaestro/` mirror, workdir-based export/import, chat-history portability). This audit produces the **per-file mapping** the TRDD needs to actually land the fix, plus an explicit phasing recommendation per violation.

The most urgent finding is **VIOLATION-1**: the agent's **Ed25519 AID identity keys live at `~/.aimaestro/agents/<id>/keys/`**, not inside the workdir. The export ZIP currently copies them in (so host-A→host-B identity transfer works *via the server-mediated export endpoint*), but a workdir-zip on host A is *not* a complete bundle today — restoring it on host B without the server-mediated import leaves the AID identity behind. This is the same failure mode the issue describes for the maintainer plugin, only with much higher stakes: losing the AID key means losing the agent's identity in the mesh.

---

## 2. Authoritative map (from CLAUDE.md "Runtime Install Tree")

For reference, the CLAUDE.md canonical view of per-agent state locations:

| Path | Per-agent? | Verified by current code? | In export ZIP? |
|---|---|---|---|
| `~/.aimaestro/agents/<id>/agent.db` | yes | `lib/agent.ts`, `services/agents-transfer-service.ts:322` | **YES** |
| `~/.aimaestro/agents/<id>/keys/{private,public}.pem` | yes | `lib/amp-keys.ts:69` | **YES** |
| `~/.aimaestro/agents/<id>/registrations/<provider>.json` | yes | `lib/amp-keys.ts:75` | **YES** |
| `~/.aimaestro/agents/<id>/skills/<name>/SKILL.md` | yes | `lib/agent-registry.ts:2201` | **YES** |
| `~/.aimaestro/agents/<id>/hooks/<script>` | yes | `services/agents-transfer-service.ts:838` | **YES** |
| `~/.aimaestro/agents/<id>/status.json` | yes | `lib/agent.ts:688`, `services/config-service.ts:173` | **NO** |
| `~/.aimaestro/agents/<id>/skill-settings.json` | yes | `services/agents-skills-service.ts:270,307` | **NO** |
| `~/.aimaestro/element-inventory/<agentId>.jsonl` | yes (subsystem-private) | `services/element-inventory-ledger.ts:18,68` | **NO** |
| `~/.aimaestro/chat-state/<cwdHash>.json` | per-workdir → per-agent | `scripts/ai-maestro-hook.cjs:101`, `services/agents-chat-service.ts:154`, `server.mjs:466` | **NO** |
| `~/.aimaestro/messages/{inbox,sent,archived}/<name>/*.json` | per-name (legacy) | `services/agents-transfer-service.ts:323-325` | **YES** |
| `~/.agent-messaging/agents/<id>/messages/{inbox,sent}/*.json` | yes (new AMP per-id) | `lib/messageQueue.ts:179,183`, `lib/amp-inbox-writer.ts:236` | **NO** |
| `~/.agent-messaging/agents/<id>/keys/{private,public}.pem` | yes (duplicate of `.aimaestro` keys) | `lib/amp-inbox-writer.ts:238,294-295,324-325` | **NO** |
| `~/.agent-messaging/agents/<id>/config.json` | yes | `lib/amp-inbox-writer.ts:248,272,279,392` | **NO** |
| `~/.agent-messaging/agents/<id>/attachments/<attId>/<file>` | yes | `lib/amp-inbox-writer.ts:511,520,528-530` | **NO** |
| `~/.agent-messaging/agents/<id>/registrations/<provider>.json` | yes (duplicate of `.aimaestro` regs) | `lib/amp-inbox-writer.ts:239,245` | **NO** |
| `~/.agent-messaging/relay/<agentId>/*.json` | yes (offline queue) | `lib/amp-relay.ts:23,46` | **NO** |
| `~/.claude/projects/<workdirSlug>/<session-uuid>.jsonl` | per-workdir → per-agent | written by Claude Code itself; **deleted** by ai-maestro at hard-delete (`services/element-management-service.ts:6119-6135`) | **NO** |
| `~/.claude/projects/<workdirSlug>/memory/MEMORY.md` + topic files | per-workdir → per-agent | same as above | **NO** |
| `~/.aimaestro/amp-api-keys.json` | host-level file, but records keyed by `agent_id` | `lib/amp-auth.ts:20`, `lib/types/amp.ts:500` | **NO** |
| `~/.aimaestro/session-history.json` | host-level file, but records keyed by `agentId` | `lib/session-history.ts:17` | **NO** |
| `~/.aimaestro/sessions.json` | host-level file, but each entry references `agentId` | `lib/session-persistence.ts:16` | **NO** |
| `~/.aimaestro/webhooks.json` | host-level file, records carry `createdBy: agentId` | `lib/webhook-service.ts:15`, `types/agent.ts:778-790` | **NO** |

(The right column corresponds to the v1.2.0 ZIP archive produced by `exportAgentZip` in `services/agents-transfer-service.ts`. The "NO" rows are the migration loss surface.)

---

## 3. Violation table (canonical)

The table below numbers every violation found, with severity and proposed fix. Sections 4-6 expand each in detail. Severities:

- **CRITICAL** = breaks the migration contract — state is identity-critical or operationally load-bearing AND lost / corrupted on cross-host transfer.
- **MAJOR** = state lost on migration but the system continues; behaviour resets, re-vetting required, user-visible regression.
- **MINOR** = cache / regeneratable / host-local-by-design; tolerable but worth documenting.

Proposed-fix taxonomy:

- **(a) MIRROR** — keep canonical write at `~/.aimaestro/...` but ALSO write to `<workdir>/.aimaestro/...` on every mutation. The TRDD-1ee4a3c1 Phase 2 dual-write pattern.
- **(b) MOVE** — relocate the canonical write directly into the workdir; the host-global path is unused or deprecated.
- **(c) ZIP** — include the host-global file in the export bundle so a server-mediated import covers it. Cheaper than (a) but does NOT fix a manual workdir-zip transfer.
- **(d) DOCUMENT** — accept as acceptable-non-workdir-state; record explicitly in CLAUDE.md why migration loss is OK.

| # | File:Line | What is written | Path | Severity | Proposed fix |
|---|---|---|---|---|---|
| 1 | `lib/amp-keys.ts:69` + `lib/amp-inbox-writer.ts:300,331` | Ed25519 AID private+public keys (agent identity) | `~/.aimaestro/agents/<id>/keys/{private,public}.pem` | **CRITICAL** | **(a) MIRROR** into `<workdir>/.aimaestro/keys/` + (c) keep ZIP |
| 2 | `lib/amp-inbox-writer.ts:294-295,324-325` | DUPLICATE of #1 in the AMP client tree | `~/.agent-messaging/agents/<id>/keys/{private,public}.pem` | **CRITICAL** | **(b) MOVE** — eliminate the duplicate; both clients read from one mirrored source |
| 3 | `lib/agent-registry.ts:2201-2207` | Custom skill content | `~/.aimaestro/agents/<id>/skills/<name>/SKILL.md` | **MAJOR** | **(a) MIRROR** into `<workdir>/.aimaestro/skills/` |
| 4 | `lib/amp-keys.ts:75` + agent registrations | AMP external-provider registrations (CrabMail etc.) | `~/.aimaestro/agents/<id>/registrations/<provider>.json` | **MAJOR** | **(a) MIRROR** into `<workdir>/.aimaestro/registrations/` |
| 5 | `lib/amp-auth.ts:20` + records `agent_id`-keyed | AMP API keys (`amp_live_sk_*` issued to agent) | `~/.aimaestro/amp-api-keys.json` | **MAJOR** | **(c) ZIP per-agent slice** into the export; on import, the new host issues a fresh key and writes back to the global file |
| 6 | `lib/agent.ts:688` + `services/config-service.ts:173` | Subconscious live status (`isRunning`, `lastUpdated`, `activityState`) | `~/.aimaestro/agents/<id>/status.json` | **MINOR** | **(d) DOCUMENT** — regeneratable runtime state; do NOT mirror, do NOT ZIP |
| 7 | `services/agents-skills-service.ts:270,307` | Per-agent skill enable/disable toggles | `~/.aimaestro/agents/<id>/skill-settings.json` | **MAJOR** | **(a) MIRROR** into `<workdir>/.aimaestro/skill-settings.json` + (c) ZIP |
| 8 | `services/element-inventory-ledger.ts:18,68-71` | Append-only inventory ledger of "what was loaded into context at this message" | `~/.aimaestro/element-inventory/<agentId>.jsonl` | **MAJOR** | **(a) MIRROR** as `<workdir>/.aimaestro/element-inventory.jsonl` + (c) ZIP |
| 9 | `scripts/ai-maestro-hook.cjs:101-114` + `server.mjs:466` + `services/agents-chat-service.ts:154` | Live chat-state activity flags (status, last update, terminalPrompt) per workdir | `~/.aimaestro/chat-state/<cwdHash>.json` | **MINOR** | **(d) DOCUMENT** — regeneratable runtime state |
| 10 | `lib/agent-messaging.ts:8-9` + `lib/messageQueue.ts:179-183` + `lib/amp-inbox-writer.ts:444-446` | AMP inbox/sent messages (new per-agent AMP store) | `~/.agent-messaging/agents/<id>/messages/{inbox,sent}/*.json` | **CRITICAL** | **(a) MIRROR** into `<workdir>/.aimaestro/messages/{inbox,sent}/` + (c) ZIP — currently NOT in export |
| 11 | `lib/amp-inbox-writer.ts:248-280,392` | Per-agent AMP config (`address`, `fingerprint`, `tenant`) | `~/.agent-messaging/agents/<id>/config.json` | **MAJOR** | **(a) MIRROR** into `<workdir>/.aimaestro/amp-config.json` |
| 12 | `lib/amp-inbox-writer.ts:511,520,528-530` | AMP message attachments (binary blobs) | `~/.agent-messaging/agents/<id>/attachments/<attId>/<file>` | **MAJOR** | **(a) MIRROR** into `<workdir>/.aimaestro/attachments/` + (c) ZIP |
| 13 | `lib/amp-relay.ts:23,46-58,68-99` | AMP relay queue (offline-delivery store) | `~/.agent-messaging/relay/<agentId>/*.json` | **MINOR** | **(d) DOCUMENT** — short-lived host-local cache (7-day TTL); on import, relay messages are re-queued on the new host as they arrive |
| 14 | `services/element-management-service.ts:6119-6135` (delete path only; the WRITE is Claude Code itself) | Chat transcript JSONL (`claude --resume` data) | `~/.claude/projects/<workdirSlug>/<sid>.jsonl` + `memory/` | **CRITICAL** | **(c) ZIP** + slug remap on import — covered by TRDD-1ee4a3c1 Phase 4 (study only, decision pending) |
| 15 | `lib/amp-auth.ts:20` (records carry `agent_id`) | Already counted as #5; see there |  |  |  |
| 16 | `lib/session-history.ts:17` | Append-only tmux-session→agent pairing log (carries `workingDirectory`, `program`, `programArgs`, `governanceTitle`, `teamId`, `rolePlugin`) | `~/.aimaestro/session-history.json` | **MINOR** | **(c) ZIP per-agent slice** — the new host re-records on next wake from the imported registry |
| 17 | `lib/session-persistence.ts:16` | Per-tmux-session metadata cache (operational, not authoritative) | `~/.aimaestro/sessions.json` | **MINOR** | **(d) DOCUMENT** — covered by TRDD-1ee4a3c1 Phase 1 reconcile (bootstrap-from-registry) |
| 18 | `lib/webhook-service.ts:15` + `types/agent.ts:778-790` (`createdBy: agentId`) | Webhook subscriptions tied to creator agent | `~/.aimaestro/webhooks.json` | **MINOR** | **(c) ZIP per-agent slice** — webhook URLs are external endpoints; host-A entries become invalid post-migration anyway |

> Numbering note: there is no "#15" body — that row in the table is a back-reference to #5. The audit count is **17 unique violations** spread across 18 table rows.

---

## 4. CRITICAL violations (4)

### V-1. AID identity keys under host-global, not workdir

- **File:** `lib/amp-keys.ts:67-78` (path resolver), `lib/amp-inbox-writer.ts:300,331` (key write fallbacks)
- **Canonical path:** `~/.aimaestro/agents/<agentId>/keys/{private.pem,public.pem}` (mode `0600`/`0644`)
- **What is written:** the agent's Ed25519 keypair — the **identity-of-record** for AMP signed messages, AID proof-of-possession, and cross-host governance.
- **Impact on backup/migration:** the export ZIP DOES include this dir (`services/agents-transfer-service.ts:481-487`), so server-mediated import works. But a manual workdir-zip on host A does NOT include the keys at all — the imported agent on host B boots without an identity. Per the issue's own framing, *the user expects "zip the agent folder" to be a complete bundle.*
- **Why CRITICAL:** key loss is unrecoverable. A new key on host B = a new identity = the agent's prior signed messages, ledger entries, and trust relationships are repudiated; peer hosts must re-trust the new fingerprint.
- **Proposed fix:** **(a) MIRROR** into `<workdir>/.aimaestro/keys/`. The shell-guard allowlist already permits writes there (`lib/agent-shell-guard.ts`, anchored on `$AGENT_WORK_DIR`). Continue writing to the global path (one runtime authority per host, per TRDD-1ee4a3c1 §3) AND mirror on every key write. On import the global path is reconstructed FROM the mirror (Phase 3 promotion).
- **TRDD-1ee4a3c1 phasing:** Phase 2 (mirror introduction), prioritised because it is the highest-stakes loss vector.

### V-2. DUPLICATE of AID keys in the AMP client tree

- **File:** `lib/amp-inbox-writer.ts:236-245,283-345` (mkdir + write)
- **Canonical path:** `~/.agent-messaging/agents/<agentId>/keys/{private.pem,public.pem}`
- **What is written:** *another copy* of the agent's keypair, this time in the AMP client storage tree. The two copies must stay in sync or signing breaks (the CLI reads from `~/.agent-messaging/...`, the server reads from `~/.aimaestro/agents/<id>/keys/`).
- **Why CRITICAL:** there is no single source of truth. Today the two copies are kept consistent by copy-on-init logic in `amp-inbox-writer.ts:283-345` (machine keys → agent keys → server-side keys → generate fresh). If the two diverge — e.g. a rotation hits one side only — the agent's signed messages stop verifying. This is operationally identical to a partial key loss.
- **Proposed fix:** **(b) MOVE** + collapse into one source. The mirror in `<workdir>/.aimaestro/keys/` (V-1) becomes the canonical inside-the-bundle copy. The server-side `~/.aimaestro/agents/<id>/keys/` and the CLI-side `~/.agent-messaging/agents/<id>/keys/` both become *read-mirrors* of the workdir copy. The auto-migration logic in `lib/amp-inbox-writer.ts:170-206` (`autoMigrateToUUID`) gets one more step: after migrating to UUID, point both client and server at the workdir mirror.
- **TRDD-1ee4a3c1 phasing:** Phase 2 (with V-1) — collapsing the duplicate must happen at the same time the mirror is introduced, otherwise we lock in a 3-way inconsistency window.

### V-10. AMP per-agent inbox/sent messages

- **File:** `lib/messageQueue.ts:104,179-183` (path resolver), `lib/amp-inbox-writer.ts:438-540` (writer), `lib/agent-messaging.ts:7-9` (public surface)
- **Canonical path:** `~/.agent-messaging/agents/<agentId>/messages/{inbox,sent}/*.json`
- **What is written:** every received and every sent AMP message, one JSON file each, signed envelope + payload.
- **Why CRITICAL:** the legacy mailbox at `~/.aimaestro/messages/{inbox,sent,archived}/<name>/` IS included in the export (lines 447-449 of `agents-transfer-service.ts`). The NEW mailbox at `~/.agent-messaging/agents/<id>/messages/{inbox,sent}/` is NOT. So an agent that has migrated to the new storage layout has its message history **silently dropped** on the next export/import cycle — exactly the disaster the issue describes for the maintainer ledger. (CLAUDE.md "Runtime Install Tree" calls out the dual mailbox layout explicitly.)
- **Proposed fix:** **(a) MIRROR** the per-agent mailbox into `<workdir>/.aimaestro/messages/{inbox,sent}/`, AND **(c) ZIP** add the new mailbox to the export immediately (the legacy one is already there, the new one needs catching up). The mirror is the long-term path (per TRDD-1ee4a3c1 §3); the ZIP-add closes the migration loss bleed today.
- **TRDD-1ee4a3c1 phasing:** **Phase 2 mirror + Phase 3 ZIP-add**. The ZIP-add is the smallest possible patch and should land FIRST (single-file change to `exportAgentZip` + `importAgent`) — even before the mirror, because every day without it is more lost mail.

### V-14. Chat transcript JSONL (`claude --resume` data)

- **File:** written by Claude Code itself at `~/.claude/projects/<workdirSlug>/<session-uuid>.jsonl` + `memory/` subtree.
- **Reference in ai-maestro:** `services/element-management-service.ts:6119-6135` (deletes it on hard-delete), `services/sessions-timeline-service.ts:280`, `lib/cerebellum/voice-subsystem.ts:256`, `services/sessions-browser-service.ts:5` (reads only).
- **What is written:** the entire conversation history — every prompt, every reply, every tool call. `claude --resume` looks up the transcript by the slug derived from the agent's *absolute* workdir path. Cross-host transfer changes the absolute path → the slug → `claude --resume` cannot find the prior transcript.
- **Why CRITICAL:** the user's expectation is "move the agent, keep its memory". The transcript IS the agent's working memory. Losing it on migration is the single most user-visible regression possible. This is the loss the issue's "Backup / recovery" paragraph is really about — once you internalise that the entire usable history of the agent's collaboration with the human lives here.
- **Proposed fix:** **(c) ZIP** the entire `~/.claude/projects/<slug>/` tree into the export bundle, and **remap the slug** on import (the new host's workdir absolute path → new slug, the JSONLs are copied under the new slug). TRDD-1ee4a3c1 §4 Phase 4 is the study-only stage for exactly this; the audit's recommendation is to **stop studying and commit**: ship Phase 4 as soon as Phase 1-3 are stable. The slug-remap algorithm is mechanical (`absoluteWorkdir.replace(/\//g, '-')` per `services/element-management-service.ts:6119`), not a research problem.
- **Open issues for Phase 4** (per TRDD §4 Phase 4):
  - **Subagent sidecars** (`~/.claude/projects/<slug>/<sid>/subagents/*.jsonl`) — include them, slug-remap them too.
  - **Size** — long-running agents can accumulate hundreds of MB. Compress with the rest of the ZIP (`archiver`'s `zlib.level: 9` is already on).
  - **Per-client expansion** — Codex sessions live at `~/.codex/sessions/<...>`. The TODO comment at `services/element-management-service.ts:6116` already flags this. Out of scope for Phase 4 as-stated; treat as Phase 5.
- **TRDD-1ee4a3c1 phasing:** **Phase 4**, escalated from "study" to "commit".

---

## 5. MAJOR violations (6)

### V-3. Custom skill content

- **File:** `lib/agent-registry.ts:2201-2207` (`addCustomSkill`)
- **Canonical path:** `~/.aimaestro/agents/<agentId>/skills/<name>/SKILL.md`
- **What is written:** custom (non-marketplace) skill content the user authored for THIS agent.
- **In export?** YES — `services/agents-transfer-service.ts:461-465`.
- **Why MAJOR (not minor):** the export does cover it, so server-mediated migration works. But the issue's pattern — "user expects workdir-zip to be a complete bundle" — means a workdir-zip drops the skills. The user's authored content is lost.
- **Proposed fix:** **(a) MIRROR** to `<workdir>/.aimaestro/skills/<name>/SKILL.md`. The ZIP-export continues to work AND a manual workdir-zip now picks them up too.
- **TRDD-1ee4a3c1 phasing:** Phase 2.

### V-4. AMP external-provider registrations

- **File:** `lib/amp-keys.ts:75` (path resolver via `getRegistrationsDir`), readers in `services/agents-transfer-service.ts:349,491-494`.
- **Canonical path:** `~/.aimaestro/agents/<agentId>/registrations/<provider>.json`
- **What is written:** records the agent has registered with external AMP providers (CrabMail etc.).
- **In export?** YES — line 489-494 of `agents-transfer-service.ts`.
- **Why MAJOR:** same as V-3 — covered by export, lost in workdir-zip. Additionally, registrations CARRY tokens that may have been issued by the external provider against this specific agent identity; losing them = re-registering = the provider's record of the agent diverges from AI Maestro's.
- **Proposed fix:** **(a) MIRROR** to `<workdir>/.aimaestro/registrations/`.
- **TRDD-1ee4a3c1 phasing:** Phase 2.

### V-5. AMP API keys (host-level file with per-agent records)

- **File:** `lib/amp-auth.ts:18-20`, schema at `lib/types/amp.ts:500-524`.
- **Canonical path:** `~/.aimaestro/amp-api-keys.json` (host-level, but every record has `agent_id`)
- **What is written:** the API keys (`amp_live_sk_*` / `amp_test_sk_*`) issued to each agent. Used by the AMP message-routing endpoints to authenticate the sender. Stored as SHA-256 hashes.
- **In export?** NO.
- **Why MAJOR:** without an API key on host B, the migrated agent cannot send AMP messages. The agent can REGENERATE a key (the existing flow allows it) but the agent's prior key is left lying around on host A's file unless removed. Operational, not identity-breaking; rates as MAJOR.
- **Proposed fix:** **(c) ZIP per-agent slice**. The export reads `~/.aimaestro/amp-api-keys.json`, filters to records with `agent_id === agentToExport.id`, includes them in the bundle. On import, the new host writes them into its own `amp-api-keys.json`. The reporter's "first-class env var" recommendation isn't sufficient here — the file is intentionally a host registry, not a per-agent file, because AMP routing needs O(1) lookup across all keys on the host.
- **TRDD-1ee4a3c1 phasing:** Phase 3 (export/import redesign).

### V-7. Skill enable/disable toggles

- **File:** `services/agents-skills-service.ts:270` (load), `307-310` (save), `309-310` is the actual `writeFile`.
- **Canonical path:** `~/.aimaestro/agents/<agentId>/skill-settings.json`
- **What is written:** which of the agent's installed skills are currently enabled vs disabled. This is the user's deliberate configuration — *which subset of the available skills the agent should actually load*.
- **In export?** NO. Not in `exportAgentZip()`. Verified by grep — the only mention in `agents-transfer-service.ts` is via `getAgentSkills(agent.id)` which reads the *registry* skill list, not the per-agent enable/disable toggles.
- **Why MAJOR:** migration silently re-enables every skill on the new host. The user's careful curation is undone. Behavioural regression, not catastrophic.
- **Proposed fix:** **(a) MIRROR** to `<workdir>/.aimaestro/skill-settings.json` AND **(c) ZIP** add to export (single-line change).
- **TRDD-1ee4a3c1 phasing:** Phase 2 mirror; the ZIP add can ship as a follow-up to V-10 (same file change).

### V-8. Element-inventory ledger (subsystem-private under `~/.aimaestro/`)

- **File:** `services/element-inventory-ledger.ts:62-72` (path resolver), `78-91` (append), `100-` (read).
- **Canonical path:** `~/.aimaestro/element-inventory/<agentId>.jsonl` (subsystem-private, mirrors the `processed-issues.json` pattern from the issue).
- **What is written:** **append-only history** of "what elements (skills, agents, MCP tools, hooks, memory) were loaded into context at each `session_start` / `reload_plugins` event". Used by the JSONL Session Browser to render historical context-window composition.
- **In export?** NO.
- **Why MAJOR:** this is exactly the pattern the issue calls out — subsystem-private state under `~/.aimaestro/<subsystem>/<agentId>...` that the export does not see. The data is per-agent, append-only (the audit trail is the *point*), and migration silently truncates the history. The Session Browser on host B will show fewer historical snapshots than the agent actually has.
- **Bonus violation:** the `LEDGER_DIR_NAME = 'element-inventory'` constant at line 62 lives in a "subsystem-private" directory under `~/.aimaestro/` — per CLAUDE.md "agent-reports-location" rule, the same anti-pattern that `~/.aimaestro/maintainer/<agentId>/` in the issue exhibits.
- **Proposed fix:** **(a) MIRROR** as `<workdir>/.aimaestro/element-inventory.jsonl` (one file per agent — the subsystem-private dir collapses into the workdir bundle) AND **(c) ZIP** add to export.
- **TRDD-1ee4a3c1 phasing:** Phase 2 mirror + Phase 3 ZIP. Architecturally this is the closest in-server analogue to the maintainer plugin's ledger pattern — fixing it inside `ai-maestro` first establishes the template plugins can copy.

### V-11. Per-agent AMP config (address, fingerprint, tenant)

- **File:** `lib/amp-inbox-writer.ts:248-280` (init), `392` (write back after update).
- **Canonical path:** `~/.agent-messaging/agents/<agentId>/config.json`
- **What is written:** agent's AMP "address" (e.g. `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 797671c9-5c03-4fc5-baed-3ec7683f0648]`), public-key fingerprint, tenant ID, creation timestamp. Read by `amp-send.sh` to construct sender envelopes.
- **In export?** NO.
- **Why MAJOR:** the `address` and `fingerprint` are computed deterministically from the keys + the host's tenant convention. The new host can REGENERATE them on import via `setupAMPForSession()` and `initAgentAMPHome()`. But the regeneration overwrites any address-policy decision the user took on host A (e.g. a custom tenant). MAJOR-not-CRITICAL because the key (V-1, V-2) is the actual identity; config.json is the routing label.
- **Proposed fix:** **(a) MIRROR** as `<workdir>/.aimaestro/amp-config.json`. On import, the new host READS the mirror before deciding whether to regenerate fields.
- **TRDD-1ee4a3c1 phasing:** Phase 2.

### V-12. AMP message attachments

- **File:** `lib/amp-inbox-writer.ts:505-536` (the local-delivery attachment-copy path).
- **Canonical path:** `~/.agent-messaging/agents/<agentId>/attachments/<attId>/<filename>`
- **What is written:** raw attachment blobs (binary or text) sent with AMP messages, copied from the sender's `attachments/<attId>/` into the recipient's. Mode `0600`.
- **In export?** NO.
- **Why MAJOR:** users send files between agents via AMP attachments. On migration, all the binary content disappears even though the inbox `.json` envelopes still reference attachment IDs. The receiver sees broken attachment links.
- **Proposed fix:** **(a) MIRROR** as `<workdir>/.aimaestro/attachments/<attId>/<file>` AND **(c) ZIP** add to export. Size can be large (`zlib.level: 9` already on).
- **TRDD-1ee4a3c1 phasing:** Phase 2 mirror + Phase 3 ZIP.

---

## 6. MINOR violations (7)

### V-6. Subconscious live status

- **File:** `lib/agent.ts:686-720` (writer), `services/config-service.ts:172-204` (reader).
- **Canonical path:** `~/.aimaestro/agents/<agentId>/status.json`
- **What is written:** in-memory subconscious state snapshot (`isRunning`, `activityState`, `startedAt`, `lastMessageRun`, `lastMessageResult`, config-tracker counters). Updated continuously by the running agent process.
- **In export?** NO.
- **Why MINOR:** entirely regeneratable runtime state. On import, the new host's subconscious starts fresh; counters reset; activity state regenerates from live behaviour. Drift counts under `configTracker` reset, but those are debug telemetry not user-facing data.
- **Proposed fix:** **(d) DOCUMENT**. Do NOT mirror, do NOT zip. Annotate `lib/agent.ts:683-685` and CLAUDE.md "Runtime Install Tree" with an explicit "regeneratable runtime state — NOT included in export by design" note so future audits stop flagging it.
- **TRDD-1ee4a3c1 phasing:** Phase 2 (CLAUDE.md update).

### V-9. Chat-state activity flags (per-workdir hash)

- **File:** `scripts/ai-maestro-hook.cjs:99-127` (write), `services/agents-chat-service.ts:153-173` (read), `server.mjs:466-480` (auto-continue gate).
- **Canonical path:** `~/.aimaestro/chat-state/<cwdHash>.json` (`cwdHash` = first 16 hex of MD5 of the workdir absolute path).
- **What is written:** the Claude Code hook's last-known state: `programRunning`, `notificationType` (idle_prompt / permission_prompt / etc.), `updatedAt`, `terminalPrompt`. Drives the dashboard's 5-state activity model.
- **In export?** NO.
- **Why MINOR:** same as V-6 — runtime state, regenerates within milliseconds when the agent next emits a hook event. Additionally, the keying is by `cwdHash` (the workdir's absolute path on host A), so on host B the hash changes anyway — the import wouldn't be a fresh-state event, it would be a *no-op* event since the file is missing.
- **Proposed fix:** **(d) DOCUMENT** in CLAUDE.md and at the hook's header comment.
- **TRDD-1ee4a3c1 phasing:** Phase 2 (docs).

### V-13. AMP relay queue (offline-delivery store)

- **File:** `lib/amp-relay.ts:21-58` (path resolver + dir ensure), `68-99` (queueMessage), `108-156` (getPendingMessages), `163-200` (acknowledge).
- **Canonical path:** `~/.agent-messaging/relay/<agentId>/*.json`
- **What is written:** AMP messages held for delivery when the recipient isn't local. 7-day TTL (`AMP_RELAY_TTL_DAYS`). Note: this is the OUTBOUND relay queue — recipient hasn't been resolved or is offline.
- **In export?** NO.
- **Why MINOR:** intentionally a host-local short-lived cache. Messages in this queue have NOT been delivered yet — they re-arrive at the new host's relay queue naturally if the sender retries. Cross-host transfer doesn't lose user data per se; it loses the host-A retry timer.
- **Proposed fix:** **(d) DOCUMENT** as acceptable host-local cache. Add a one-line note at `lib/amp-relay.ts:21-23`.
- **TRDD-1ee4a3c1 phasing:** Phase 2 (docs).

### V-16. Session-history pairing log

- **File:** `lib/session-history.ts:17` (path), `19-37` (schema), `59-` (recorder).
- **Canonical path:** `~/.aimaestro/session-history.json` (host-level)
- **What is written:** append-only `{ tmuxSessionName → { agentId, agentName, agentLabel, program, programArgs, workingDirectory, governanceTitle, teamId, teamName, rolePlugin, createdAt, lastSeen } }`. Survives agent deletion. Used to revive orphan tmux sessions and label dead sessions with their original agent name.
- **In export?** NO.
- **Why MINOR:** per TRDD-1ee4a3c1 §2, this IS the revivable-orphan dataset and the closest thing to an "identity recovery" surface AI Maestro has. On migration the new host doesn't NEED the old entries — it re-records on the next wake. But losing them does erode the audit trail (which agent owned which tmux session, with which CLI args, at which historical time).
- **Proposed fix:** **(c) ZIP per-agent slice** — filter entries where `agentId === agentToExport.id`, include in the bundle. On import, merge into the new host's `session-history.json`.
- **TRDD-1ee4a3c1 phasing:** Phase 3.

### V-17. Sessions.json operational cache

- **File:** `lib/session-persistence.ts:5-12` (schema), `15-16` (path).
- **Canonical path:** `~/.aimaestro/sessions.json` (host-level)
- **What is written:** `{ id, name, workingDirectory, createdAt, lastSavedAt, agentId? }` for every active session. Operational cache; NOT the runtime authority.
- **In export?** NO.
- **Why MINOR:** per TRDD-1ee4a3c1 §3, this is operational cache, the *registry* is authoritative. On import the new host bootstraps a fresh `sessions.json` from the migrated registry (Phase 1 of the TRDD).
- **Proposed fix:** **(d) DOCUMENT** — explicitly NOT exported, intentionally regenerable from registry.
- **TRDD-1ee4a3c1 phasing:** Phase 1 (the reconcile work already covers this).

### V-18. Webhook subscriptions

- **File:** `lib/webhook-service.ts:14-15` (path), schema at `types/agent.ts:778-790`.
- **Canonical path:** `~/.aimaestro/webhooks.json` (host-level, records carry `createdBy: agentId`)
- **What is written:** webhook subscriptions: URL, events, HMAC secret, status, delivery counters. Each record may carry `createdBy: agentId` of the creator agent.
- **In export?** NO.
- **Why MINOR:** webhook URLs point at external services. On host B the same URL likely still works, but the receiving service's authentication / firewall may not accept calls from host B's IP. The agent on host B has to RE-CREATE the subscription explicitly. UX paper-cut, not data loss.
- **Proposed fix:** **(c) ZIP per-agent slice** — filter records by `createdBy === agentToExport.id`, include in bundle. On import, prompt the user to confirm re-creation. (Or **(d) DOCUMENT** as "re-create manually post-migration" if the prompt is too heavy.)
- **TRDD-1ee4a3c1 phasing:** Phase 3 (with V-16).

---

## 7. Recommended phasing within TRDD-1ee4a3c1

TRDD-1ee4a3c1 already defines 4 phases. The audit's recommended mapping per violation:

### Phase 1 — `sessions.json` reconcile + boot-restore path validation + orphan handling
- **V-17** (`sessions.json` is the explicit Phase 1 target).
- Add a one-line CLAUDE.md note explaining V-17 won't be exported (closes the audit gap without adding code beyond the TRDD's existing scope).

### Phase 2 — Per-workdir `<workdir>/.aimaestro/` mirror (portability foundation)
- **V-1** AID keys → mirror
- **V-2** AMP-client key duplicate → collapse onto mirror
- **V-3** Custom skills → mirror
- **V-4** AMP registrations → mirror
- **V-7** Skill settings → mirror
- **V-8** Element-inventory ledger → mirror (single-file flatten of the subsystem-private dir)
- **V-10** (partial) AMP per-agent mailbox → mirror
- **V-11** AMP config → mirror
- **V-12** AMP attachments → mirror
- **V-6** Status.json → CLAUDE.md note "regeneratable runtime state, not mirrored"
- **V-9** chat-state → CLAUDE.md note "regeneratable runtime state, not mirrored"
- **V-13** AMP relay → CLAUDE.md note "host-local short-lived cache, not mirrored"

**Phase 2 deliverable shape (one diff to `services/agents-core-service.ts` + per-mutation hooks):**
```ts
// Pseudocode contract — every mutator below ALSO writes to the workdir mirror.
function writeAgentStateWithMirror(agentId, segment, content) {
  // existing canonical write
  writeFileSync(statePath('agents', agentId, ...segment), content)
  // new mirror write
  const workdir = getWorkingDirectory(agentId)
  if (workdir) writeFileSync(path.join(workdir, '.aimaestro', ...segment), content)
}
```

The mirror is one-way: registry → mirror. On import (Phase 3) the mirror is promoted to authoritative on the new host. The shell-guard allowlist (`lib/agent-shell-guard.ts`) already permits writes to `<workdir>/.aimaestro/` — no policy change needed.

### Phase 3 — Workdir-based export/import redesign (lossless transfer)
- **V-5** AMP API keys → ZIP per-agent slice
- **V-10** (the ZIP part) AMP per-agent mailbox → add to export
- **V-12** (the ZIP part) AMP attachments → add to export
- **V-7** (the ZIP part) Skill settings → add to export
- **V-8** (the ZIP part) Element-inventory ledger → add to export
- **V-16** Session-history per-agent slice → ZIP
- **V-18** Webhook subscriptions per-agent slice → ZIP
- Workdir-zip = canonical bundle; global-path assembly stays as compatibility fallback for agents without a mirror yet.

### Phase 4 — Chat-history portability (escalate from "study" to "commit")
- **V-14** `~/.claude/projects/<slug>/*.jsonl` + memory + subagent sidecars → ZIP + slug remap on import.

The TRDD currently lists Phase 4 as "study only, do not commit to one yet." The audit recommends escalating: the slug-remap algorithm is mechanical (it's already implemented for the *delete* path at `services/element-management-service.ts:6119`); the remaining unknowns (size, subagent sidecars, per-client expansion) are engineering decisions, not research questions. Without Phase 4, every other phase is a partial fix — the *conversational memory* is the one thing users will judge the migration by.

---

## 8. Cross-reference to CLAUDE.md and TRDD-1ee4a3c1

- **CLAUDE.md "Runtime Install Tree (CANONICAL)"** (`~/ai-maestro/CLAUDE.md`): every path the audit examined is documented there with the `(verified)` vs `(legacy/unverified)` tag. The audit's "What is written" column matches the CLAUDE.md descriptions byte-for-byte; the audit adds the "In export?" column (which CLAUDE.md does not capture).
- **CLAUDE.md note** for `~/agents/<name>/.aimaestro/`: "FUTURE — TRDD-1ee4a3c1 Phase 2 portable per-agent mirror. NOT present yet." The audit confirms this is still the case at HEAD `94f00b5b`.
- **TRDD-1ee4a3c1 §2** table fact 1: "ALL `.aimaestro` = global `~/.aimaestro/`. Per-agent state lives at `~/.aimaestro/agents/<uuid>/`, NOT in the workdir." Confirmed by the audit — no exceptions.
- **TRDD-1ee4a3c1 §2** table fact 7: "Export ZIP v1.2.0 = `manifest.json + registry.json + agent.db + messages/ + skills/ + hooks/ + keys/ + registrations/`. **Global-path-based** (assembles from `~/.aimaestro/...`). Does **NOT** include the workdir, `<workdir>/.claude/` config, or chat `.jsonl`." Confirmed by the audit; the audit adds the specific list of what is missing (V-5, V-6, V-7, V-8, V-9, V-10, V-11, V-12, V-13, V-14, V-16, V-17, V-18 = 13 of the 17 violations).
- **TRDD-1ee4a3c1 §6** non-goal: "Do not weaken the shell-guard allowlist; `<workdir>/.aimaestro/` is already inside it." Confirmed by `lib/agent-shell-guard.ts:48` — the allowlist is `$AGENT_WORK_DIR/**` + `/tmp` + `/private/tmp` + `/var/folders`. The workdir mirror lands inside the writable root.
- **TRDD-1ee4a3c1 §6** non-goal: "Do not make `<workdir>/.aimaestro/` a second runtime authority." The audit's proposed fixes all preserve this — mirror is one-way (registry → mirror) until import, then the mirror is promoted on the new host's first boot.

---

## 9. What the audit did NOT find (sanity checks)

- **No new per-host-keyed-by-agent state outside the 17 violations above.** Greps for `path.join.*agentId`, `statePath\('agents'`, `\.aimaestro/<subsystem>/<id>` patterns, and template-literal-with-agentId paths surfaced only the writes listed. The "Runtime Install Tree" in CLAUDE.md is exhaustive at HEAD `94f00b5b`.
- **No code in `ai-maestro` writes to `~/.aimaestro/maintainer/<agentId>/`** — that pattern is exclusively in the role-plugin tree (verified: `grep -rn "aimaestro/maintainer" lib services scripts server.mjs` returns nothing). The plugin-side fix is out of scope (cross-project rule); the in-server work is to provide the env var contract + the workdir mirror, so plugin authors *can* relocate.
- **No env var named `AIMAESTRO_AGENT_DIR` exists yet.** The issue's recommendation requires a new env-var injection in `services/agents-core-service.ts:1988-1992` (where `AGENT_WORK_DIR`, `AIM_AGENT_NAME`, `AIM_AGENT_ID` are already injected). The TRDD-1ee4a3c1 design assumes plugins read `$AGENT_WORK_DIR` (which already exists, anchored to the directory-guard sandbox); the simplest fix to close the issue is to **document `$AGENT_WORK_DIR` as the canonical workdir env var for plugin authors** AND **add `<workdir>/.aimaestro/` as the per-agent state dir convention** in the SAME documentation pass.
- **`CLAUDE_PROJECT_DIR` is NOT injected into agent tmux sessions** — only into test/orchestration shells. So the reporter's "reuse `CLAUDE_PROJECT_DIR`" half-suggestion is not currently available; either inject it explicitly (one line in `agents-core-service.ts:1988`) or commit to `AGENT_WORK_DIR` as the plugin-author-facing name.
- **Tests** (`tests/lib/agent-shell-guard.test.ts`, `tests/services/agents-core-service.test.ts`, `tests/services/sessions-service.test.ts`, `tests/integration/createagent-g11-r17-core.test.ts`) all confirm `AGENT_WORK_DIR` is injected on session creation. The contract is real; only the *documentation* and the *workdir mirror* are missing.

---

## 10. Severity counts (final)

- **CRITICAL: 4** (V-1, V-2, V-10, V-14)
- **MAJOR: 7** (V-3, V-4, V-5, V-7, V-8, V-11, V-12)
- **MINOR: 6** (V-6, V-9, V-13, V-16, V-17, V-18)

> Reconciliation: the audit's row count is **17 unique violations across 18 table rows** (row "15" is a back-reference to row 5). The severity bucket counts add up to 4 + 7 + 6 = **17**, matching the row count. V-11 (AMP config) and V-12 (AMP attachments) are counted as separate MAJOR violations because they target distinct file types and different storage trees, even though both arise from the same per-agent AMP-client storage area.

---

## 11. References

- **Issue:** [Emasoft/ai-maestro#32](https://github.com/Emasoft/ai-maestro/issues/32)
- **TRDD (umbrella fix):** `design/tasks/TRDD-20260522_121411+0200-1ee4a3c1-portable-self-contained-agents.md`
- **Related TRDD (controlled execution / future UID separation):** `design/tasks/TRDD-20260522_111503+0200-a1019073-controlled-execution-environment.md`
- **CLAUDE.md "Runtime Install Tree":** `~/ai-maestro/CLAUDE.md` (the canonical state-storage map; this audit is the per-line cross-check against the source).
- **Shell guard (defines the writable root):** `lib/agent-shell-guard.ts:48` — allowlist anchored on `$AGENT_WORK_DIR`. The workdir mirror lands inside it.
- **Env-var injection point** (where the new `AIMAESTRO_AGENT_DIR` would live, if added): `services/agents-core-service.ts:1985-1992`.
- **Export/import surface:** `services/agents-transfer-service.ts:309` (`exportAgentZip`), `:591` (`importAgent`). The 13 missing items in §5 + §6 all need to flow through these two functions in Phase 3.
- **Soft-delete invariant:** `services/element-management-service.ts:4771-4786` — refuses `deleteFolder` when workdir is outside `~/agents/`. The audit confirms this is the "even on cleanup, never reach outside" guarantee.

---

*Audit produced read-only. Zero code edits. Reports under `~/ai-maestro/reports/issue-32-audit/`.*
