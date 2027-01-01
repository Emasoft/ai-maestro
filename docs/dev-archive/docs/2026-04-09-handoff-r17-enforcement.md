# Handoff: R17 Core Plugin Enforcement + AIO Pipeline Architecture

**Date:** 2026-04-09
**Branch:** `feature/team-governance`
**Last commit:** `a543cd4f` (feat: implement remaining SCEN-012 proposals P004, P006, P007)
**Build:** PASSES (`yarn build` clean, `npx tsc --noEmit` zero errors)
**Server:** PM2 `ai-maestro` running on port 23000

---

## What Was Done This Session

### 1. R17 Governance Rules (docs/GOVERNANCE-RULES.md v3.4.0)

Added R17 — Mandatory Core Plugin Installation — the most comprehensive governance rule:

- **R17.A (R17.1–R17.13):** Every agent must have `ai-maestro-plugin` installed with `--scope local`. Non-Claude clients get a converted version via Universal Plugin IR.
- **R17.B (R17.14–R17.18):** Core plugin CANNOT be uninstalled, disabled, or user-scoped. Server forcefully re-enables if found disabled.
- **R17.C (R17.19–R17.21):** Auto-update on version bump. Marketplace auto-registered on startup.
- **R17.D (R17.22–R17.23):** Directory trust auto-accept on first launch (sends Enter to pre-selected option).
- **R9 rewritten:** Clarified AUTONOMOUS vs team agent behavior. Added R9.12 (agents always visible in dashboard regardless of MANAGER status).
- **16 invariants** (was 13): added core-plugin-presence, core-plugin-protection, core-plugin-currency.

### 2. InstallElement AIO (services/element-management-service.ts)

22-gate pipeline — single entry point for ALL plugin/marketplace/element operations:

- **14 pre-gates (G00–G13):** Atomic validation (one check per gate), path security, R17 core plugin guard, role-plugin guard, idempotency, marketplace registration, client-type detection, Universal Plugin IR conversion
- **EXE:** CLI install with fallback to direct settings.local.json write
- **8 post-gates (PG01–PG08):** Verify read-back, registry flags, scope consistency (R17.17), title-plugin binding repair (calls ChangeTitle AIO), defense-in-depth (recursive InstallElement), team composition check (R12), duplicate scope detection, restart notification

### 3. SendMessage AIO (services/send-message-service.ts)

10-gate pipeline consolidating 4 scattered message services:

- **8 pre-gates:** Sender/recipient validation, agent resolution, R6 communication graph, team isolation
- **EXE:** Delegates to `sendFromUI()` in lib/message-send.ts
- **2 post-gates:** Delivery verification, tmux notification logging
- Callers updated: `messages-service.ts`, `agents-messaging-service.ts`, `config-notification-service.ts`

### 4. R17 Enforcement Chain (6 enforcement points)

```
CreateAgent G11 → InstallElement AIO
wakeAgent R17 gate → InstallElement AIO (blocks wake with 503 on failure)
createSession → InstallElement AIO (defense-in-depth, PROPOSAL-001)
Periodic enforcement (5min) → InstallElement AIO (PROPOSAL-003)
Startup audit → flag corePluginMissing + re-enable disabled
UI PluginsTab → "core" label (no uninstall button)
ChangePlugin G01b → rejects uninstall/disable API requests
```

### 5. Other Changes

- **Session auth:** 7-day lifetime (was 24h). In-memory — `pm2 restart` clears sessions (security).
- **LoginGate:** 30s periodic session validity check (detects expired cookie after restart).
- **Trust auto-accept:** Fuzzy matcher (P004) — matches "trust" + "folder/directory/workspace" + selector. Logs warning on fuzzy-only match.
- **Wake error modal (P007):** Expandable/collapsable with HTTP status, full error body, stack trace, copy button. Replaces `alert()`.
- **PluginsTab "core" label:** `ai-maestro-plugin` shows blue "core" text instead of X uninstall button.
- **`corePluginMissing` flag:** Added to `Agent` type + `UpdateAgentRequest`. Set/cleared by all enforcement points.
- **`handleStartSession` fix:** Now calls `POST /api/agents/{id}/wake` instead of `POST /api/sessions/create` (BUG-001 from SCEN-012).
- **make-all-in-one skill v0.2.0:** Updated with gate naming convention (G##/EXE/PG##), atomic gates, variant-specific gates, protected resource pattern, idempotency, 22-gate real-world example. Fully universal — no project-specific references.

### 6. SCEN-012 Scenario Test Results

**Claude run: ALL PASS** (34 steps, 7 phases)
- Plugin auto-installed at creation (G11 → InstallElement)
- Config tab: "core" label, no uninstall button
- Disabled plugin re-enabled on restart
- Removed plugin reinstalled on wake (23 InstallElement gates)
- Trust auto-accept confirmed in wake log
- BUG-001 found + fixed (Start Session bypassed wakeAgent)

**Codex run: ALL PASS** (abbreviated — creation + Config tab verification)
- Client detected as "Codex CLI"
- Plugin installed with `ai-maestro-plugin@ai-maestro-plugins: true`
- Config tab: "core" label confirmed for Codex agent

### 7. Improvement Proposals (ALL 7 IMPLEMENTED)

| # | Proposal | Commit |
|---|----------|--------|
| P001 | Route Start Session through wakeAgent | `2e1e0ae6` |
| P002 | Defense-in-depth R17 in createSession | `116016fa` |
| P003 | Periodic enforcement uses InstallElement AIO | `116016fa` |
| P004 | Fuzzy trust prompt matcher | `a543cd4f` |
| P005 | Agent non-functional while corePluginMissing | `116016fa` |
| P006 | SCEN-013 Codex variant scenario file | `a543cd4f` |
| P007 | Expandable error modal with stack trace | `a543cd4f` |

---

## Commits This Session (5 total)

```
a543cd4f feat: implement remaining SCEN-012 proposals (P004, P006, P007)
116016fa fix: implement SCEN-012 improvement proposals (P001-P003, P005)
2e1e0ae6 fix: route Start Session button through wakeAgent R17 gate
5d46d8cc feat: R17 core plugin enforcement + InstallElement/SendMessage AIO pipelines
338bb0ca (previous session) fix: remove deleteAgents from teams DELETE route handler
```

---

## Pending Work

### CRITICAL: Review SCEN-012 Codex Run Proposals (11th-HOUR)

The Codex run of SCEN-012 was abbreviated (creation + Config tab verification). A full 34-step Codex scenario run using SCEN-013 has NOT been executed yet. The scenario file exists (`tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md`) but needs:

1. **Full execution** of all 34 steps with Codex client
2. **Cross-client conversion verification** — confirm `convertAndStorePlugin()` + `emitForClient()` are actually called for Codex agents (check server logs for G13 variant gate)
3. **Codex trust prompt** — Codex may have a different trust prompt than Claude. The fuzzy matcher should handle it, but it needs verification.
4. **Disable/re-enable/remove tests** — repeat Phase 4 + Phase 6 with the Codex agent to verify the periodic enforcement and wakeAgent R17 gate work for non-Claude clients
5. **11th-HOUR analysis** — produce improvement proposals specific to Codex client behavior

### AIO Migration (Ongoing)

The exploration agent identified these scattered mutation paths NOT yet using AIO:

| Route | Current State | Priority |
|-------|--------------|----------|
| POST /api/settings/marketplaces | Inline execSync for CLI | P1 — create ManageMarketplace AIO |
| DELETE /api/agents/cemetery | Inline fs.unlinkSync | P2 — route through DeleteAgent |
| POST /api/agents/docker/create | Delegates to createDockerAgent (not AIO) | P2 |
| PATCH /api/config | Inline updateSystemSettings | P3 |

### Other Pending

- **PROPOSAL-001 completion:** `POST /api/sessions/create` route should redirect to `POST /api/agents/{id}/wake` or be removed. Currently `createSession` has R17 defense-in-depth but is still a second code path.
- **corePluginMissing badge:** Add warning icon to sidebar agent cards when flag is true (P005 visual indicator).
- **Push to fork:** All commits are local — `git push` needed.
- **Version bump:** `./scripts/bump-version.sh patch` before PR.

---

## Key Files Modified

| File | What Changed |
|------|-------------|
| `docs/GOVERNANCE-RULES.md` | R17 (23 rules), R9 rewrite, 16 invariants |
| `services/element-management-service.ts` | InstallElement AIO (22 gates), ChangePlugin G01b |
| `services/send-message-service.ts` | NEW — SendMessage AIO (10 gates) |
| `services/agents-core-service.ts` | wakeAgent R17 gate, trust auto-accept |
| `services/sessions-service.ts` | R17 defense-in-depth in createSession |
| `services/messages-service.ts` | Delegates to SendMessage AIO |
| `services/agents-messaging-service.ts` | Delegates to SendMessage AIO |
| `services/config-notification-service.ts` | Delegates to SendMessage AIO |
| `server.mjs` | Startup R17 audit, periodic enforcement via InstallElement |
| `app/page.tsx` | handleStartSession→wakeAgent, wake error modal |
| `components/agent-profile/PluginsTab.tsx` | "core" label for ai-maestro-plugin |
| `components/LoginGate.tsx` | 30s periodic session check |
| `lib/session-auth.ts` | 7-day lifetime |
| `types/agent.ts` | corePluginMissing field |
| `scripts/bump-version.sh` | Auto-update plugin from marketplace |
| `scripts/register-agent-from-session.mjs` | R17 plugin install after registration |
| `~/.claude/skills/make-all-in-one/` | v0.2.0 — universal gate architecture |
