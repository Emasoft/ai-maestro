# AI Maestro Script Layer — ARCHITECTURE + INTEGRITY-COMPATIBILITY Audit

**Scope:** `scripts/*.sh` (→ `~/.local/bin`), the UNTRUSTED convenience wrapper layer. The
SERVER (`app/api/**` + `lib/` + `services/`) is the only real security boundary.
**Date:** 2026-06-16 · **Branch:** governance-rules · all claims verified against source (`file:line`).

**Dimension:** ARCHITECTURE (shortcomings, inefficiency, scatter, SSOT) + INTEGRITY-COMPATIBILITY
(single canonical hashable source? self-mutating files? per-machine state outside executables?).

**Layer tags:** **L1** = future code-signing/hash-scan (closes file *tampering*); **L2** = server
authority (must be solid NOW — agent can bypass any script and curl the API with its own AID_AUTH);
**both** = needs L1 hardening AND a solid L2 server control.

**Integrity verdict up front (GOOD):** the repo's `scripts/` is the **single canonical source** —
exactly one git-tracked copy of each script (`git ls-files` shows one `amp-send.sh`, one
`aimaestro-agent.sh`, one `shell-helpers/common.sh`); `install-messaging.sh` deploys them via plain
`cp` (`install-messaging.sh:570,639`), byte-identical to the repo. **No script mutates itself or
another ai-maestro file at runtime** (grep for self-`>`/`sed -i *.sh`/`tee *.sh` returned nothing —
only `.zshrc`/`.bashrc` PATH edits, which are not ai-maestro files). **Per-machine/runtime state lives
OUTSIDE the executables** (resolved at runtime via `$HOME/...`, env vars, `~/.aimaestro/hosts.json`).
So the layer is broadly Layer-1-compatible — with ONE stray hardcoded-path byte-fork (A-08).

---

## Findings

| id | title | severity | file:line | evidence | server_enforced | layer | remediation |
|---|---|---|---|---|---|---|---|
| A-01 | `skill install --scope user` writes `~/.claude/skills/` 100% client-side — no API, bypasses server skill-governance entirely (violates "AI Maestro never installs user-scope" IRON rule) | CRITICAL | scripts/agent-skill.sh:282-284, 305-369 (whole `cmd_skill_install`) | `target_dir="$HOME/.claude/skills/$skill_name"` then `unzip`/`cp -r` directly to disk; the function NEVER calls the API — gated only by the bypassable local `scan_skill_security` pattern-grep (agent-skill.sh:365, def `agent-core.sh:77`). Server DOES have the policy (`ChangePlugin` G08 blocks user-scope core-plugin install, `services/element-management-service.ts:508-511`), but the CLI route around it means the server never sees the install. | **no** (no API call at all) | both | L2: move skill-install through a server `ChangeSkill`/skills route that owns the user-scope decision (the server already rejects user-scope for plugins; mirror it for skills). The CLI must POST, not write `~/.claude/`. L1: once signed, the script can't be tampered, but L2 is the real fix — a signed script still bypasses the server here. |
| A-02 | AMP local (`.local`) message delivery writes recipient's inbox directly, bypassing server comm-graph (`validateMessageRoute`) | HIGH | scripts/amp-send.sh:486-536; scripts/amp-helper.sh:1106-1243 (`save_to_inbox`) | When recipient is on the same machine, amp-send writes straight into `~/.agent-messaging/agents/<name>/inbox/` via `save_to_inbox`. `save_to_inbox` (amp-helper.sh:1106+) only verifies the Ed25519 *signature* (amp-helper.sh:1168-1178) — it never calls `validateMessageRoute`. Remote/federated delivery DOES go through `/api/v1/route` which enforces the comm-graph (`services/amp-service.ts:1212`); local delivery skips it. So the title-based "who-can-message-whom" governance is unenforced for same-host messages. | **no** (FS write, server not in path) | both | L2: route ALL deliveries (including same-host) through `POST /api/v1/route` so `validateMessageRoute` always runs; OR have a local-delivery server endpoint that enforces the comm-graph before writing the inbox. L1: signing stops tamper but a signed script still bypasses the graph — L2 needed. |
| A-03 | Base-URL SSOT fragmentation: 4 different env-var names for the same API base across the script families | MEDIUM | scripts/shell-helpers/common.sh:68-77 (`AIMAESTRO_API_BASE`); scripts/amp-helper.sh:252 (`AMP_MAESTRO_URL`); scripts/amp-kanban-create-task.sh:133 + ~12 siblings (`AIMAESTRO_API`); scripts/test-amp-routing.sh:36 (`AMP_API_URL`) | `grep -hoE` over the tree counts: `AIMAESTRO_API` 39, `AMP_MAESTRO_URL` 15, `AIMAESTRO_API_BASE` 8, `AMP_API_URL` 1 — four names, no single source. `common.sh` has the proper `get_api_base()` (env override → `get_self_host_url`), but the entire `amp-*` family and `aid-*` family do NOT source `common.sh` (only 5 scripts do: agent-helper, aimaestro-hook/governance/teams, index-all-agents) and instead each hardcode `API="${AIMAESTRO_API:-http://localhost:23000}"`. A host-URL override set one way is ignored by the other family. | n/a (client config) | L1 (consistency only; not a security control) | Make `common.sh::get_api_base()` the single base-URL resolver; source `common.sh` from `amp-helper.sh`/`aid-helper.sh`; collapse `AMP_MAESTRO_URL`/`AIMAESTRO_API`/`AMP_API_URL` to one canonical env name with the others as deprecated aliases. |
| A-04 | Auth-args construction duplicated inline 21× instead of using the canonical `get_auth_args`/`api_query` from common.sh | MEDIUM | scripts/shell-helpers/common.sh:25-28, 197-200, 247-250, 400-403 (4× inside the helper that DEFINES `get_auth_args`!); plus scripts/agent-core.sh, scripts/agent-session.sh, scripts/agent-helper.sh:786-789 | `grep` for the literal `Authorization: Bearer $AID_AUTH` builder yields 21 hits across 4 files; `common.sh:382-388` already exports `get_auth_args` and `:393-429 api_query` auto-injects the Bearer. The duplication means an auth-policy change (e.g. add `X-Agent-Id`, switch header name, add retry) must be edited in ~21 places — drift-prone and the source of the bare-curl bugs below. | n/a (defence-in-depth header) | L1 (consistency; server is the real gate) | Replace every inline `_auth_args=(-H "Authorization: Bearer $AID_AUTH")` with `get_auth_args` / route through `api_query`. One helper = one place to change auth. |
| A-05 | Mis-wired AMP helpers issue mutating `/api/teams/*` + `/api/agents/*` calls with NO Authorization header | MEDIUM | scripts/amp-kanban-create-task.sh:189-192 (POST tasks, no auth); scripts/amp-create-repo.sh:116 (POST repos, bare `curl -sf`); also amp-kanban-list/move/archive, amp-project-info/repos, amp-team-members, amp-task-blocked/done (all `API="${AIMAESTRO_API:-…}"` + bare curl) | The kanban POST sends only `-H "Content-Type: application/json"` (amp-kanban-create-task.sh:191) — no Bearer. Server routes DO enforce (`teams/[id]/tasks/route.ts:65 authenticateFromRequest`, per inv-routes §5) and `middleware.ts` has no localhost exemption, so these 401/403 for an agent. The control HOLDS server-side; the scripts are simply non-functional for an agent without a browser cookie — an inconsistency that also masks A-04. | **yes** (server route auth holds; script under-authenticated) | both | L1: these are part of the same "use `get_auth_args`" cleanup (A-04). L2 already solid (route auth). The fix is consistency, not a new server control. |
| A-06 | Hook re-fetches the FULL `GET /api/agents` registry on every fire to resolve one cwd→agent | MEDIUM | scripts/aimaestro-hook.sh:61-72 (`_resolve_agent_by_cwd`) → called by `cmd_activity`/`notify`/`check-messages` (aimaestro-hook.sh:123, et al.) | `_resolve_agent_by_cwd` does `curl … "${base}/api/agents"` (the whole host's agent list) then filters client-side with jq by `startswith`. Claude Code fires this hook on every activity/notification event, so each fire pulls the entire registry. The server already exposes `GET /api/agents/by-name/[name]` and `GET /api/agents?q=` (inv-routes §1), and a cwd-keyed lookup would be O(1) server-side. At N agents this is O(N) JSON per hook fire. | **yes** (read is auth-gated) | both | L2: add a server `GET /api/agents/resolve?cwd=…` (server owns the at-or-below-workdir match — it's governance-adjacent: which agent a hook acts as). L1: signing doesn't help efficiency; the win is moving the resolution server-side. |
| A-07 | `GET /api/sessions` has no handler-level crypto auth — leaks session metadata to a forged-cookie caller; inconsistent with `GET /api/agents` | MEDIUM | app/api/sessions/route.ts:16 (no `authenticateFromRequest`/`enforceAuth`); contrast app/api/agents/route.ts (CC-GOV-008 handler auth) — per inv-routes §4 ⚠ | Handler relies SOLELY on `middleware.ts` `hasCredential()` which is a regex SHAPE check (`middleware.ts:62`), not a crypto verify — a syntactically-valid fake `aim_session=` cookie passes. Leaks agent names + workdirs. Not a mutation, not an identity-trust escalation, but an inconsistent metadata-read gate that a script (or anything) on the box can hit. | **partial** (middleware shape-check only; no handler verify) | L2 | L2: add `authenticateFromRequest` to the `GET /api/sessions` handler, matching `GET /api/agents`. Pure server fix; the script layer is irrelevant here. |
| A-08 | Stray hardcoded upstream-author path `~` in a canonical script — non-portable AND a per-fork byte divergence under future signing | LOW | scripts/index-all-agents.sh:64 | `if [ "$workingDir" = "~" ]; then … SKIPPED` — a machine-specific value baked into a tracked executable. On any other machine the "skip home dir" guard silently never fires; and once files are code-signed/hashed (L1), anyone who "fixes" this line forks the canonical hash. (The two `~/...openssl` paths in aid-helper.sh:33 / amp-helper.sh:37 are a legit cross-distro allowlist fallback, not a fork risk.) | n/a (client utility) | both | L1: removing this guarantees one canonical hashable byte-stream. L2 n/a. Fix: derive "is this just the home dir" from `$HOME` (e.g. `[ "$workingDir" = "$HOME" ]`), never a literal username. |
| A-09 | `_init_self_host` probes a hardcoded `127.0.0.1:23000` for the identity endpoint, ignoring `AIMAESTRO_API_BASE` | LOW | scripts/shell-helpers/common.sh:30 | `curl … "http://127.0.0.1:23000/api/hosts/identity"` is hardcoded even though the same file's `get_api_base` (common.sh:68) honors `AIMAESTRO_API_BASE`. A non-default-port / remote-bound deployment can't bootstrap self-host through the override. Same pattern in the standalone copies import-agent.sh:24, list-agents.sh:13, export-agent.sh:18, index-all-agents.sh:14. Minor because 23000 is the documented default port and self-host is local. | n/a (client bootstrap) | L1 (consistency) | Have `_init_self_host` honor `AIMAESTRO_API_BASE`/`AIMAESTRO_PORT` before falling back to the 23000 default; reuse it in the four standalone scripts (which currently re-implement self-host probing — minor scatter). |

---

## Cross-cutting assessment

### Architecture (SSOT + scatter)
- **Two helper "worlds" that don't share a base.** `common.sh` is the well-architected helper
  (`get_api_base`, `get_auth_args`, `api_query`, host resolution) and the four `aimaestro-*.sh`
  entry scripts + agent-helper source it. But the **entire `amp-*` family and `aid-*` family source
  `amp-helper.sh` instead** and re-implement base-URL + auth from scratch (A-03, A-04). This is the
  root of A-05 (bare-curl bugs) and A-09 (hardcoded probe). The clean target: `amp-helper.sh` and
  `aid-helper.sh` source `common.sh` for base-URL + auth, keeping only their domain logic.
- **`ecosystem-config.sh` is a proper shell SSOT** (mirrors `lib/ecosystem-constants.ts`) for
  marketplace/plugin constants — verified `scripts/ecosystem-config.sh:1-40`. No finding there.
- **No script duplication across plugin repos.** The core `ai-maestro-plugin` does NOT ship copies of
  `amp-*.sh`/`aid-*.sh` (it ships only its hook + memgrep/prrd scripts) — verified by scanning
  `~/.claude/plugins/cache/*ai-maestro-plugin*`. The script layer correctly lives in the main repo
  only; the "scattered-across-plugins" risk is NOT present for these scripts.

### Logic that belongs server-side (the L2 list)
A-01 (skill install) and A-02 (local AMP delivery) are the two operations the CLI performs **entirely
client-side, server-not-in-path**, each bypassing a governance control the server already implements
elsewhere. A-06 (cwd→agent resolution) and A-07 (`GET /api/sessions` auth) are smaller "belongs
server-side" items. These are the architecture findings that matter for L2: a perfectly-signed script
(L1) does NOT fix A-01/A-02 because the agent could equally bypass the script and write the files by
hand — only a server that owns the operation closes them.

### Integrity-compatibility for future scan-before-execute (L1)
- **PASS — single canonical source:** one tracked copy per script, `cp`-deployed byte-identical
  (verified). Hashable with no per-machine forks.
- **PASS — no self-mutation:** no script rewrites itself or another ai-maestro file at runtime (only
  shell-rc PATH edits, which are not ai-maestro files). A signed script's hash stays valid across runs.
- **PASS — runtime state externalized:** identity/host/config resolved at runtime from `$HOME`,
  env vars, `hosts.json` — not baked into the executable bytes.
- **ONE blemish — A-08:** the hardcoded `~` in `index-all-agents.sh:64` is the single
  machine-specific value in an executable; remove it for a clean canonical hash.

**Net:** the script layer is structurally ready for Layer-1 signing (one fix: A-08). The substantive
work is Layer-2: close A-01 and A-02 (governed operations that currently route around the server),
and the consolidation cleanup (A-03/A-04/A-05) that would also fix the bare-curl mis-wirings.
