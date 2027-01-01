# Handoff: Codebase Audit + SCEN-014 + Responsive Layout

**Date:** 2026-04-10
**Branch:** `feature/team-governance`
**Last commit:** `1b3fc7ee` (fix: comprehensive codebase audit — 179 files, ~150 bugs fixed)
**Uncommitted:** 4 files (P001 trust auto-accept + P002 AMP identity auto-init + MobileDashboard fixes)
**Build:** PASSES (`yarn build` clean, `npx tsc --noEmit` zero errors)
**Server:** PM2 `ai-maestro` running on port 23000

---

## What Was Done This Session

### 1. Codebase Audit (LLM Externalizer — 3-model ensemble)

Full codebase scan of 620 files using Gemini Flash + Grok 4.1 + Qwen 3.6. Two passes: initial scan + post-fix verification. ~80 spark agents dispatched across 14 batches.

**179 files modified, +2,890 / -1,541 lines** (committed in `1b3fc7ee`).

| Category | Fixes |
|----------|-------|
| Security (injection, XSS, SSRF, traversal, tabnabbing) | ~25 |
| Input validation (body, params, format checks) | ~30 |
| Error handling (try/catch, res.ok, empty catches, error leaks) | ~30 |
| Race conditions (AbortController, locks, atomic writes, timers) | ~20 |
| State management (isMountedRef, stale closures, loading) | ~15 |
| Functionality bugs (paste, messages, optional chaining, deps) | ~15 |
| Dead code / deprecation (UnifiedAgent→Agent, .alias→.name, unused imports) | ~20 |

Key fixes: execSync→execFileSync across scripts, shellSafe path traversal guard, PTY spawn lock, terminal paste \r→\n, AbortController in 15+ hooks, meeting registry data loss prevention, plugin-builder activeOps double-increment, file-lock double-release, host-guarantor AMP proposal.

### 2. Scenario File Improvements

- All 13 scenarios: rewrote `description` fields as user stories (not jargon)
- Added `client:` field (claude/codex/gemini/[mixed]) to all 13 + rules
- Added `interhosts: false` field to all 13 + rules
- Added `device: desktop` field to all 13 + rules
- Rules: added device emulation how-to section (smartphone/tablet/desktop presets, CDP tools, what works/doesn't)
- Created **SCEN-014**: Manager-orchestrated poem translation on smartphone viewport

### 3. SCEN-014 Execution (Partial — Phase 0-3 passed, Phase 4 blocked)

Executed on iPhone 14 viewport (390×844, 3x, mobile+touch). Found and fixed 4 bugs:

| Bug | Description | Status |
|-----|-------------|--------|
| BUG-001 | MobileDashboard missing "Create Agent" button | **FIXED** — added wizard + empty state button |
| BUG-002 | MobileDashboard missing profile panel/agent drawer | **FIXED** — added agent drawer (all agents), profile button, AgentProfilePanel overlay |
| BUG-003 | Trust auto-accept skipped for wizard-created agents | **FIXED** (P001) — extracted `handleTrustAutoAccept()`, wired into `createSession()` |
| BUG-004 | AMP 403 on freshly initialized agents | **FIXED** (P002) — enhanced `initAgentAMPHome()` with 3-tier key resolution + config auto-completion |

Blocked at Phase 4 (AMP message delivery) — the P002 fix needs testing.

### 4. Improvement Proposals (from 11th-HOUR analysis)

| # | Priority | Description | Status |
|---|----------|-------------|--------|
| P001 | P0 | Trust auto-accept in createSession | **IMPLEMENTED** (uncommitted) |
| P002 | P0 | AMP identity auto-init for new agents | **IMPLEMENTED** (uncommitted) |
| P003 | P1 | Responsive desktop layout instead of separate MobileDashboard | **DOCUMENTED** (not implemented) |
| P004 | P1 | Server as AMP guarantor for its own agents (host re-signing) | **DOCUMENTED** (not implemented) |
| P005 | P1 | New SCEN-015 for AMP end-to-end messaging | **NOT CREATED** |

---

## CRITICAL: Responsive Layout Refactor (P003)

### The Problem

`page.tsx` has `if (isMobile) return <MobileDashboard>` which renders a completely separate component for phone viewports. This component was originally monitoring-only and drops governance features. BUG-001 and BUG-002 band-aided this by adding overlays, but the fundamental architecture is wrong.

### The Rule

**ALL functionality MUST be accessible on ALL viewports.** No button, menu, dialog, or action may be removed or become inaccessible when the layout switches to mobile. An authenticated MAESTRO user on a phone must be able to do everything a desktop user can:
- Create/delete/wake/hibernate agents
- Assign/change governance titles
- Create/manage teams
- Send/receive AMP messages
- View/edit agent profile (overview, config, advanced, danger zone)
- Access settings (marketplaces, webhooks, hosts, cemetery)
- Use kanban boards
- Transfer agents between hosts

If a feature exists on desktop, it MUST exist on mobile — adapted to the viewport, never removed.

### The Approach

Replace `if (isMobile) return <MobileDashboard>` with responsive CSS on the desktop layout:

| Desktop (≥1024px) | Tablet (768-1023px) | Phone (<768px) |
|-------------------|---------------------|----------------|
| Sidebar always visible | Sidebar as slide-in drawer (hamburger) | Sidebar as slide-in drawer + bottom tab bar |
| Profile panel as side panel | Profile panel as side panel | Profile panel as full-screen overlay |
| Terminal + profile side by side | Terminal fills width | Terminal fills screen |
| Header with full controls | Header with full controls | Compact header (agent name + action icons) |
| Settings as page | Settings as page | Settings as full-screen overlay |

### MobileDashboard Patterns to Preserve

These patterns from MobileDashboard are GOOD and must survive the refactor:

1. **`100dvh` + `-webkit-fill-available`** for Safari iOS safe areas
2. **Bottom tab bar** (Agent/Messages/Work/Hosts) as primary mobile navigation
3. **Agent drawer** — slide-up sheet showing ALL agents with status + title (not just online)
4. **Full-screen overlays** for modals (wizard, profile, conversations) — no split panels on phone
5. **Terminal/Chat floating toggle** — compact pill top-right
6. **44px+ touch targets** with rounded corners
7. **`pointer: coarse` media query** awareness for touch-friendly sizing

### Verification Scenario Required

**Create SCEN-015 (or SCEN-016): Mobile Feature Parity Audit.** This scenario must:
1. Emulate iPhone 14 viewport
2. Walk through EVERY governance feature on mobile:
   - Login
   - Create agent (wizard all 7 steps)
   - Assign title (MANAGER, MEMBER, ORCHESTRATOR, ARCHITECT)
   - Create team
   - Add agents to team
   - Open kanban board, create task, drag task
   - Send AMP message
   - Check AMP inbox
   - Open settings (each tab)
   - Transfer agent dialog
   - Export agent
   - Delete agent (Danger Zone)
   - Purge cemetery
3. Screenshot every step
4. Any feature that's missing or inaccessible = FAIL
5. The scenario MUST pass before the responsive refactor is considered complete

---

## Pending Work

### Must Commit (4 files uncommitted)
- `components/MobileDashboard.tsx` — wizard, agent drawer, profile panel
- `services/agents-core-service.ts` — extracted `handleTrustAutoAccept()`
- `services/sessions-service.ts` — calls trust auto-accept after session creation
- `lib/amp-inbox-writer.ts` — enhanced AMP identity auto-init

### Must Implement
- **P003**: Responsive layout refactor (major — needs dedicated session)
- **P004**: Host guarantor for AMP (server re-signs with host key for local agents)
- **P005**: SCEN-015 AMP end-to-end messaging scenario
- **SCEN-016**: Mobile feature parity audit scenario (verifies P003)

### Must Re-test
- **SCEN-014**: Re-run from Phase 4 after P001+P002+P004 are working
- Trust auto-accept: verify it fires on wizard-created agents
- AMP identity: verify freshly created agents can send/receive messages

### Scenario Test Artifacts
- Screenshots: `tests/scenarios/screenshots/SCEN-014/` (18 screenshots)
- Report: `tests/scenarios/reports/SCEN-014_20260410.report.md`
- Proposals: `tests/scenarios/reports/scenario_proposed-improvements_014_20260410.md`
- State backups: `tests/scenarios/state-backups/poem-translation-mobile_*/`
- Test agents still running: `scen14-manager`, `scen14-poet`, `scen14-translator` (need manual cleanup)

---

## Key Files Modified This Session

| File | What Changed |
|------|-------------|
| `components/MobileDashboard.tsx` | Added AgentCreationWizard, AgentProfilePanel overlay, agent drawer (all agents), PlusCircle+User buttons in header |
| `services/agents-core-service.ts` | Extracted `handleTrustAutoAccept()` as shared function, wakeAgent calls it |
| `services/sessions-service.ts` | `createSession()` now calls `handleTrustAutoAccept()` after session start |
| `lib/amp-inbox-writer.ts` | Enhanced `initAgentAMPHome()` with 3-tier Ed25519 key resolution |
| `tests/scenarios/SCEN-014_*.scen.md` | New scenario (37 steps, 11 phases, smartphone mode) |
| `tests/scenarios/SCENARIOS_TESTS_RULES.md` | Added `client`, `interhosts`, `device` fields + device emulation how-to |
| All 13 SCEN files | Added `client:`, `interhosts:`, `device:` fields, rewrote descriptions |
| 179 source files | Codebase audit fixes (committed in 1b3fc7ee) |
