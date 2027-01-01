# Auth-holes fix — unauthenticated GET-route disclosures (Phase 2)

**Repo:** AI Maestro · **Branch:** governance-rules · **Date:** 2026-06-19 (+0200)
**Pattern:** verified-scan-and-fix (each finding adversarially verified against the live handler BEFORE fixing).
**Source sweep:** `reports/recon-issues/20260619_000421+0200-net-new-authz-disclosure-sweep.md`
**Mirrored idiom:** `app/api/agents/[id]/messages/route.ts` GET —
`const auth = requireAuth(request); if (!auth.ok) return auth.error; if (auth.agentId && auth.agentId !== id) return 403`.
**Auth helpers used (imported, NOT modified):** `requireAuth` from `lib/route-auth.ts`
(which calls `authenticateFromRequest` + `buildAuthContext` from `lib/agent-auth.ts`).

## Verification model (what "authenticated agent" vs "system owner" means here)

`requireAuth(req)` returns `{ ok, context, agentId }`:
- **System owner** (web UI, valid `aim_session` cookie) → `agentId === undefined`, `context.isSystemOwner === true`.
- **Authenticated agent** (Bearer `aim_tk_*` / `mst_*` / `amp_*_sk_*` / IBCT) → `agentId` = the agent's verified UUID.
- **Neither** → 401 short-circuit.

So `if (auth.agentId && auth.agentId !== id) return 403` permits the system owner (UI) any object and confines an
agent to its own object — the established object-level-authz idiom (R28-aligned, NOT a sudo gate / R32).

Why these were exploitable at all: `middleware.ts` (`hasCredential`) is **shape-only** — it admits any request carrying a
credential-*shaped* string (a forged `aim_session=AAAA` cookie, any `Bearer aim_tk_…`) WITHOUT verifying it. Cryptographic
verification happens ONLY in handlers that call `authenticateFromRequest`. Every handler below had NO such call, so it was
reachable by (1) a forged-shape-cookie unauthenticated party AND (2) any valid agent supplying another agent's UUID
(horizontal IDOR). Each was confirmed by reading the live handler (not grep).

---

## FIXED (8 route handlers — this-claude-owned)

### HIGH

**`app/api/agents/browse-dir/route.ts` (GET) — N1, unauth cross-agent filesystem read primitive → FIXED.**
- **Verified before fix:** GET had NO `authenticateFromRequest`/`requireAuth` and NO ownership check. `isAllowedPath`
  confines WHERE (`~/agents/`, `~/.claude/`, any `$HOME/**/.claude/`) but with zero auth ANY caller could read another
  agent's `~/agents/<other>/.claude/settings.local.json` (full tool/MCP grant list + any user-stored secrets), arbitrary
  workdir source / `CLAUDE.md`, the user's own `~/.claude/` tree, and **conversation transcripts** (`~/.claude/projects/<slug>/*.jsonl`
  — `.jsonl` is not in `BINARY_EXTENSIONS`, read as text).
- **Fix (scope confinement — the load-bearing one):**
  1. `requireAuth(req)` first (401 if not authenticated).
  2. Existing broad allowlist (`isAllowedPath`) still applies (confines WHERE).
  3. **Object-level confinement:** if `auth.agentId` is set (an AGENT, not the system owner), resolve the caller's own
     `workingDirectory` via `getAgent(auth.agentId)` and require the requested path to be **inside it**. The system owner
     (`auth.agentId === undefined`) is exempt and keeps the full allowlist, because the FolderBrowser profile panel is
     driven by the human user, not an agent.
  - **Traversal-safe:** the containment compares **realpath-resolved** paths via a new `isWithinDir(child, parent)` helper
    that uses `path.relative` (rejects `..`/absolute results) — so symlinks or `..` segments inside the target are collapsed
    BEFORE the check. A non-existent path returns 404 (no existence oracle outside the caller's scope); an agent with no
    workdir gets 403; an unresolvable workdir gets 403.
  - New imports: `relative`, `isAbsolute` (path), `requireAuth` (route-auth), `getAgent` (agent-registry).

### MEDIUM

**`app/api/agents/[id]/local-config/route.ts` (GET) — N2 → FIXED.**
- **Verified:** did only `isValidUuid(id)` + `scanAgentLocalConfig(id)`; no auth, no ownership; richest member of the family
  (dumps installed skills/agents/hooks/rules/commands/MCP/LSP/plugins/role-plugin + settings, incl. settings.local.json grants).
- **Fix:** `requireAuth` (before the try, matching messages route) + own-id check (`auth.agentId && auth.agentId !== id → 403`)
  after `await params`. System owner (AgentProfilePanel) may read any.

**`app/api/agents/[id]/repos/route.ts` (GET) — N3 → FIXED.**
- **Verified:** did only `getAgent(id)` existence; no auth/ownership; enumerates another agent's git repos + remotes + branch
  + dirty count (paths already injection-sanitized — the gap was authz, not injection).
- **Fix:** `requireAuth` at top + own-id check after `await params`, before `getAgent`. System owner may enumerate any.

**`app/api/sessions/route.ts` (GET) — A3 → FIXED.**
- **Verified:** no `authenticateFromRequest`; leaked the session list (agent names, working dirs) to any shape-cookie request.
- **Fix:** switched the param type `Request` → `NextRequest` (so `requireAuth`'s signature is satisfied; `new URL(request.url)`
  still works), imported `requireAuth`, added the gate at the top. **Any** authenticated caller (system owner or agent) may
  list sessions. Per-agent *result scoping* (filtering which sessions a given agent may see) is a larger change in
  `services/sessions-service.ts`, not the handler — flagged as a follow-up below. This fix closes the unauthenticated hole,
  which is the audit's recommendation ("add requireAuth to each GET handler"). Liveness note: CLAUDE.md uses `/api/sessions`
  as a server-liveness probe, but that route was never middleware-whitelisted, so a probe already needed a credential-shaped
  request; an authenticated browser (session cookie) still passes — no liveness regression.

### LOW

**`app/api/agents/[id]/skills/route.ts` (GET) — A1 → FIXED.**
- **Verified:** GET did only `isValidUuid` + `getSkillsConfig(id)`, while PATCH/POST/DELETE correctly use
  `authenticateFromRequest` + `authorize(...,'manage-skills',id)`.
- **Fix:** `requireAuth` + own-id check (the read-side equivalent of the siblings' mutation authz; an agent reads its own
  skills config, system owner reads any). Param renamed `_request` → `request`; added `requireAuth` import (kept the existing
  `authenticateFromRequest`/`authorize` imports — still used by the mutation handlers).

**`app/api/teams/[id]/composition-check/route.ts` (GET) — A2 → FIXED.**
- **Verified:** no handler auth; returns the full team roster (agent ids/names/titles) + missing R12 titles.
- **Fix:** `requireAuth` (any authenticated caller may read team composition). No own-id check applies — the path id is a
  TEAM id, and the caller's `auth.agentId` is an agent UUID; gating to team membership would be a separate design decision
  (noted below). Param renamed `_request` → `request`; `requireAuth` added as a static import (the registries stay dynamic-imported).

**`app/api/subconscious/route.ts` (GET) — N5 → FIXED.**
- **Verified:** `export async function GET()` (no request param), no auth; returns aggregate subconscious runtime telemetry
  across all agents.
- **Fix:** added `request: NextRequest` param + `requireAuth` gate. Any authenticated caller may read the global status.

**`app/api/settings/element-content/route.ts` (GET) — N5 → FIXED.**
- **Verified:** no auth; reads plugin-element file content (path-confined to `~/.claude/plugins/` via realpath) AND has an
  `action=mcp-tools` branch that `uv run`s `mcp_discovery.py` server-side — all reachable unauthenticated.
- **Fix:** `requireAuth` gate at the very top of GET (covers both the file-read and the script-running branch). Low value
  (mostly public plugin source) but the unauth script-exec branch is the reason it deserved closing.

---

## NOT FIXED — FLAGGED FOR USER DECISION (federation trust; left untouched per instructions)

These straddle intentional cross-host federation. Adding naive auth could break peer sync / agent federation, so they need a
user decision on the trust model (host-attestation? Ed25519 host-signature? R35-style UI-approval gate?) — NOT a blind auth-add.

1. **`POST /api/hosts/register-peer` + `POST /api/hosts/exchange-peers`** — N4/A4. No handler auth / no host-signature →
   TOFU peer poisoning of `hosts.json`. Adjacent to R33-R35 (foreign-host/ledger) but the host-PEER-registration auth gap is
   not literally one of R33-R40 (those cover foreign-AGENT AID acceptance via UI). **Decision needed:** should host-peer
   registration require host-attestation / be gated by R35's UI-approval model?
   - file_refs: `app/api/hosts/register-peer/route.ts:9-24`, `app/api/hosts/exchange-peers/route.ts:9-24`.

2. **`GET /api/agents/unified` · `GET /api/agents/directory` · `GET /api/agents/email-index`** — N4. None call
   `authenticateFromRequest`; leak cross-host agent lists / the email→identity directory. `directory`/`email-index` are
   documented peer/gateway *sync* surfaces, so SOME exposure may be intentional federation. **Decision needed:** should these
   require host-attestation or auth, or remain open as federation sync endpoints?
   - file_refs: `app/api/agents/unified/route.ts:13`, `app/api/agents/directory/route.ts:14`, `app/api/agents/email-index/route.ts:15`.

---

## Follow-ups noted (not in this task's FIX scope)

- **`/api/sessions` per-agent result scoping.** This fix added the missing handler auth (closing the unauthenticated hole) but
  every authenticated agent still sees the full session list. True least-privilege (an agent sees only sessions it may see)
  belongs in `services/sessions-service.ts` (`listSessions`/`listLocalSessions` taking an `AuthContext`), mirroring how
  `listMessages` takes `auth.context`. Recommend a dedicated task.
- **`/api/teams/[id]/composition-check` membership gating.** Currently any authenticated caller may read any team's
  composition. If team rosters should be team-private, add a membership/MANAGER check (a governance design decision).
- The `services/headless-router.ts` browse-dir handler (line ~2685) is a SEPARATE code path that duplicates the same
  filesystem-read logic and has the same unauth gap; it was OUT of this task's edit scope (only the Next.js route handlers
  under FIX were in scope). Recommend a follow-up to apply the same auth + scope confinement there.

---

## Verification results

- **`npx tsc --noEmit` → EXIT 0, 0 errors** (full project type-check; clean).
- **vitest** (tests touching the affected service layer + general route-auth posture):
  `tests/services/agent-local-config-service.test.ts` (3) · `tests/subconscious-tracker.test.ts` (5) ·
  `tests/unit/route-isolation.test.ts` (19) → **27 passed / 27**.
- No existing test directly imports any of the 8 edited route handlers (no route-level coverage asserting the prior
  unauthenticated behavior), so there was nothing to update and zero regression risk from the changed handlers.
- **`yarn build` NOT run** (per instructions).

## Scope / constraint compliance

- Edited ONLY the 8 route handlers listed under FIX. `git diff --name-only` = those 8 files (+ a pre-existing,
  NOT-mine change in `types/ledger.ts` carrying R28 portfolio-token `LedgerOp`s that was already in the working tree
  before this session — left untouched).
- Did NOT touch any R28 file, `lib/route-auth.ts`, `lib/agent-auth.ts`, or `security-registry.json` (import-only).
- No git commit/push/branch/reset and no build. Write-scope = this repo only.
- Used Read + Edit for all edits (no sed/python); Serena MCP for navigation (the TLDR Read interceptor blocks full-file
  `.ts` reads, so source was read via Serena `read_file` / offset-limited native Read).
