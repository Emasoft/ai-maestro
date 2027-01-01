# Plugin Must-Fix Report — 2026-04-03

All 10 fixes applied and pushed sequentially across 5 repos.

---

## Fix 1: hooks.json missing 7 events (CRITICAL)

**Repo:** `Emasoft/ai-maestro-plugin` (`/tmp/ai-maestro-plugin`)
**File:** `hooks/hooks.json`
**Issue:** Only 3 events registered (Notification, Stop, SessionStart) while the hook script (`ai-maestro-hook.cjs`) handles 10 events. The 7 missing events were dead code — the script handled them but they were never dispatched by the harness.
**Fix:** Added all 7 missing events: StopFailure, SessionEnd, SubagentStart, SubagentStop, PreCompact, PostCompact, PermissionRequest. Each follows the same pattern as existing entries using `${CLAUDE_PLUGIN_ROOT}`.
**Version bump:** plugin.json 2.4.1 → 2.4.2
**Commit:** `9ad7972` — "fix: register all 10 hook events in hooks.json (7 were missing — dead code)"
**Pushed:** Yes

---

## Fix 2: report-generator sub-agent AMP contradiction

**Repo:** `Emasoft/ai-maestro-assistant-manager-agent` (`/tmp/role-validate/ai-maestro-assistant-manager-agent`)
**File:** `agents/amama-report-generator.md`
**Issue:** Line 18 declares AMP restriction ("You MUST NOT send AMP messages") but line 125 says "Check your inbox using the `agent-messaging` skill. Process all unread messages before proceeding." — a direct contradiction.
**Fix:** Replaced the contradicting line 125 with: "Request message data from the main agent (AMAMA). As a sub-agent, you MUST NOT use AMP directly — the main agent reads messages and passes relevant data to you."

---

## Fix 3: assistant-manager pyproject.toml version mismatch

**Repo:** Same as Fix 2
**File:** `pyproject.toml`
**Issue:** pyproject.toml had version 2.6.2, plugin.json had 2.6.7.
**Fix:** Updated pyproject.toml to 2.6.7 (matching plugin.json).
**Commit:** `d362ff3` — "fix: correct governance terminology, version sync, and communication rules" (combined with Fix 2)
**Pushed:** Yes

---

## Fix 4: ORCHESTRATOR 4-way version mismatch

**Repo:** `Emasoft/ai-maestro-orchestrator-agent` (`/tmp/role-fix/orchestrator`)
**Files:** plugin.json, pyproject.toml, agent.toml
**Issue:** plugin.json=1.6.5, pyproject.toml=1.6.7, agent.toml=1.5.3 — three different versions.
**Fix:** Unified all to 1.6.8 (above highest existing version, with patch bump for the changes).

---

## Fix 5: PROGRAMMER 4-way version mismatch

**Repo:** `Emasoft/ai-maestro-programmer-agent` (`/tmp/role-fix/programmer`)
**Files:** plugin.json, pyproject.toml
**Issue:** plugin.json=1.0.22, pyproject.toml=1.0.16. agent.toml has no version field.
**Fix:** Unified both to 1.0.23 (patch bump above plugin.json version).

---

## Fix 6: ORCHESTRATOR ROLE_BOUNDARIES.md wrong titles

**Repo:** Same as Fix 4
**File:** `docs/ROLE_BOUNDARIES.md`
**Issue:** AMOA listed as `[member]` instead of `[orchestrator]`, AMIA listed as `[member]` instead of `[integrator]`.
**Fix:** Changed hierarchy diagram, AMOA Scope line, and Session Naming table to use correct governance titles (orchestrator, integrator, architect instead of member).

---

## Fix 7: INTEGRATOR ROLE_BOUNDARIES.md wrong titles

**Repo:** `Emasoft/ai-maestro-integrator-agent` (`/tmp/role-fix/integrator`)
**File:** `docs/ROLE_BOUNDARIES.md`
**Issue:** AMOA and AMIA both listed as `Title: MEMBER` in the hierarchy diagram and summary table. Governance titles table lumped all non-COS roles under "member".
**Fix:** Updated hierarchy diagram (AMOA → ORCHESTRATOR, AMIA → INTEGRATOR), expanded governance titles table to show all 7 titles, fixed summary table governance title row.
**Version bump:** 1.2.7 → 1.2.8 (plugin.json + pyproject.toml)
**Commit:** `cc62632` — "fix: correct governance terminology, version sync, and communication rules"
**Pushed:** Yes

---

## Fix 8: PROGRAMMER ROLE_BOUNDARIES.md wrong title for AMOA

**Repo:** Same as Fix 5
**File:** `docs/ROLE_BOUNDARIES.md`
**Issue:** Agent-to-Role mapping table listed AMOA as `chief-of-staff` — should be `orchestrator`.
**Fix:** Changed AMOA role to `orchestrator`. Also fixed AMIA (`member` → `integrator`) and AMAA (`member` → `architect`).

---

## Fix 9: PROGRAMMER ROLE_BOUNDARIES.md open team reference

**Repo:** Same as Fix 5
**File:** `docs/ROLE_BOUNDARIES.md`
**Issue:** Team Types table still listed `open` team type. Open teams were removed in the governance simplification.
**Fix:** Replaced with note that all teams are closed. Removed `open` row, added note about groups as the replacement for lightweight collections.

---

## Fix 10: ORCHESTRATOR workflow diagram "reports to AMAMA"

**Repo:** Same as Fix 4
**File:** `docs/FULL_PROJECT_WORKFLOW.md`
**Issue:** Step 18 in the workflow diagram said "Reports to AMAMA" — AMOA should report to AMCOS (Chief-of-Staff), not directly to AMAMA.
**Fix:** Changed to "Reports to AMCOS (Chief-of-Staff)".
**Commit:** `ba40faf` — "fix: correct governance terminology, version sync, and communication rules" (combined with Fix 4+6)
**Pushed:** Yes

---

## Summary by Repo

| Repo | Fixes | Commit | Version |
|------|-------|--------|---------|
| ai-maestro-plugin | #1 | `9ad7972` | 2.4.1 → 2.4.2 |
| ai-maestro-assistant-manager-agent | #2, #3 | `d362ff3` | pyproject 2.6.2 → 2.6.7 |
| ai-maestro-orchestrator-agent | #4, #6, #10 | `ba40faf` | unified → 1.6.8 |
| ai-maestro-programmer-agent | #5, #8, #9 | `55390f1` | unified → 1.0.23 |
| ai-maestro-integrator-agent | #7 | `cc62632` | 1.2.7 → 1.2.8 |

All pushes completed sequentially (never parallel). All JSON validated. No data loss.
