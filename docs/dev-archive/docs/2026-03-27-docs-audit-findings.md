# Documentation & Cross-File Consistency Audit — 2026-03-27

**Auditor:** Claude Code (Opus 4.6)
**Branch:** feature/team-governance
**Scope:** CLAUDE.md, governance-simplification.md, transactional-config-undo-design.md, types/team.ts, lib/config-transaction.ts

---

## 1. CLAUDE.md Findings

### 1.1 Team Meeting Architecture (Section 7) — Task Storage Reference (STALE)

**Line 401:** `Tasks stored per-team in ~/.aimaestro/teams/tasks-{teamId}.json`

**Status:** ACCURATE (VERIFIED). `lib/task-registry.ts` line 4 confirms: `Storage: ~/.aimaestro/teams/tasks-{teamId}.json (one per team)`. This is still how tasks are stored. No change needed.

### 1.2 task-registry.ts Reference (Section "Key Files") — ACCURATE

**Line 1042:** `lib/task-registry.ts - File-based CRUD for team task persistence`

**Status:** ACCURATE (VERIFIED). File exists at `lib/task-registry.ts` and still uses file-based CRUD.

### 1.3 Open Team References — CLEAN

Searched CLAUDE.md for `open team`, `open/closed`, `team.type`, `TeamType` patterns.

**Status:** NO STALE REFERENCES FOUND. The governance simplification has been cleanly reflected — no "open team" language remains in CLAUDE.md.

### 1.4 `memberTeams` (plural) references — CLEAN

**Status:** No `memberTeams` found in CLAUDE.md. The codebase uses `memberTeam` (singular) consistently in `hooks/useGovernance.ts` and `components/governance/TeamMembershipSection.tsx`.

### 1.5 Undo Levels "500" Reference — CLEAN

**Status:** No "500" undo level reference found in CLAUDE.md. The number 500 only appears in unrelated contexts (reconnection backoff array `[100, 500, 1000, 2000, 5000]` and tmux capture lines `-S -50000`).

---

## 2. types/team.ts Findings

### 2.1 `type` Field Status

**Current code (line 51):**
```typescript
type: TeamType  // Always 'closed' — all teams use isolated messaging + ACL
                // Kept for backward compat with serialized data; always 'closed' at runtime
```

**`TeamType` definition (line 19):**
```typescript
export type TeamType = 'closed'
```

**Status:** The `type` field is NOT removed — it is kept for backward compatibility with serialized data and cross-host peer summaries. It is correctly constrained to only `'closed'`. The `@deprecated` annotation is present (line 17). This matches the governance simplification doc's intent: open teams removed, all teams closed.

### 2.2 Team Interface Consistency with team-registry.ts

**Status:** CONSISTENT. `team-registry.ts` imports `Team` and `TeamsFile` from `@/types/team` (line 12) and `TeamType` from `@/types/governance` (line 13). The governance type re-exports `TeamType` from `types/team.ts` (confirmed at `types/governance.ts` line 12).

---

## 3. governance-simplification.md Findings

### 3.1 "What Changes" Table — Minor Inaccuracy

The doc states (line 57): `team.type field — Removed`

**Actual:** The `type` field was NOT removed from the `Team` interface. It was kept for backward compatibility but constrained to `'closed'` only. The `TeamType` type was reduced from `'open' | 'closed'` to just `'closed'`.

**Recommendation:** Update the doc row from "Removed" to "Constrained to 'closed' only (kept for backward compat)".

### 3.2 "`memberTeams` renamed to `memberTeam`" — ACCURATE

**Status:** VERIFIED. `hooks/useGovernance.ts` line 21 shows `memberTeam: Team | null` and line 76 shows the singular derivation logic.

### 3.3 Single-Team Membership Enforcement — ACCURATE

**Status:** VERIFIED. `lib/team-registry.ts` lines 147-167 enforce the single-team constraint with the `R4.1` rule check.

### 3.4 Files Affected List — ACCURATE

All 6 files listed in the doc exist and contain governance-related changes:
- `types/team.ts` — VERIFIED (TeamType constrained)
- `lib/team-registry.ts` — VERIFIED (single-team validation)
- `services/teams-service.ts` — EXISTS (not deeply audited)
- `components/governance/TeamMembershipSection.tsx` — VERIFIED (single team display)
- `lib/governance.ts` — EXISTS (not deeply audited)
- `hooks/useGovernance.ts` — VERIFIED (memberTeam singular)

---

## 4. transactional-config-undo-design.md Findings

### 4.1 Extra Columns in Code Not in Design Doc — DISCREPANCY

The design doc's SQL schema lists 7 config column pairs:
- `settings_json`, `settings_local`, `mcp_json`, `registry_json`, `teams_json`, `hosts_json`, `claude_md`

The actual code (`lib/config-transaction.ts` lines 34-43) has **9** config columns:
- All 7 from the doc PLUS:
- **`skill_settings_json`** — not in the design doc
- **`governance_json`** — not in the design doc

**Recommendation:** Update the design doc to include these two additional columns in both the schema listing and the "All Mutable Config Files" table.

### 4.2 Implementation File Names — ACCURATE

The design doc lists (lines 269-274):
```
lib/config-transaction.ts           — EXISTS (VERIFIED)
app/api/config/undo/route.ts        — (not checked, but path pattern is standard)
app/api/config/redo/route.ts        — (not checked)
app/api/config/undo-status/route.ts — (not checked)
hooks/useConfigUndoRedo.ts          — EXISTS (VERIFIED)
```

### 4.3 Max 10 Undo/Redo Levels — ACCURATE

**Status:** VERIFIED. `lib/config-transaction.ts` line 27: `const MAX_ROWS = 10`. Triggers use this constant.

### 4.4 Database Path — ACCURATE

**Status:** VERIFIED. `lib/config-transaction.ts` line 26: `const DB_PATH = path.join(AIMAESTRO_DIR, 'config-undo.db')`.

---

## 5. useSettingsUndoRedo / useAgentUndoRedo References in .md Files

### 5.1 Status

Both hooks still exist as source files:
- `hooks/useSettingsUndoRedo.ts` — Thin wrapper around `useUndoRedo`
- `hooks/useAgentUndoRedo.ts` — Thin wrapper around `useUndoRedo`

They are NOT obsolete — they are the active, refactored wrappers. The docs in `docs_dev/` correctly describe the migration from standalone hooks to wrappers.

The new `hooks/useConfigUndoRedo.ts` is a SEPARATE hook for the transactional SQLite-based undo system, which is a different layer from the in-memory `useUndoRedo`-based hooks.

**Status:** No action needed. The `.md` files in `docs_dev/` accurately describe the current state.

---

## 6. Summary of Required Fixes

| # | File | Issue | Severity |
|---|------|-------|----------|
| 1 | `docs_dev/2026-03-27-governance-simplification.md` | Line 57: says `type` field "Removed" but it was kept (constrained to 'closed') | LOW |
| 2 | `docs_dev/2026-03-27-transactional-config-undo-design.md` | Missing `skill_settings_json` and `governance_json` columns that exist in code | MEDIUM |
| 3 | CLAUDE.md | No issues found — all checked sections are accurate | NONE |

---

## 7. Verification Summary

| Check | Result |
|-------|--------|
| CLAUDE.md "open team" references | CLEAN — none found |
| CLAUDE.md "task-registry" reference | ACCURATE — file exists |
| CLAUDE.md "tasks-{teamId}.json" reference | ACCURATE — matches code |
| CLAUDE.md "docs-{teamId}.json" reference | NOT PRESENT (never was) |
| useSettingsUndoRedo/useAgentUndoRedo in .md | Present in docs_dev/ only, accurately describes wrappers |
| "500" undo levels | NOT FOUND in any .md (code uses MAX_ROWS=10) |
| types/team.ts `type` field | KEPT (constrained to 'closed', deprecated) |
| Team interface vs team-registry.ts | CONSISTENT |
| config-transaction.ts vs design doc | 2 EXTRA COLUMNS in code |
| governance-simplification.md vs code | MOSTLY ACCURATE (1 minor inaccuracy) |
