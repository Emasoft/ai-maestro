# 6-Title Governance Model Consistency Audit
**Date:** 2026-03-29
**Scope:** Full AI Maestro codebase
**Target model:** 6 titles — MANAGER, CHIEF-OF-STAFF, ARCHITECT, ORCHESTRATOR, INTEGRATOR, MEMBER
**No 'programmer' as a title** (programmer-agent is a role-plugin only)

---

## Summary

| Category | Count | Files |
|---|---|---|
| Stale incomplete title union types (missing arch/orch/int) | 5 | types, components, API |
| GovernanceTitle comment missing architect+integrator | 2 | types/governance.ts, types/agent.ts |
| VALID_REQUESTED_BY_ROLES missing new titles | 1 | API route |
| README.md says "exactly three titles" | 1 | README.md |
| README.md TITLE row missing architect/orchestrator/integrator | 1 | README.md |
| README.md programmer in ROLE examples (context: fine/fine) | 2 | README.md (role-plugin names, not titles — OK) |
| CLAUDE.md Governance Title→Role-Plugin binding table missing ARCH/ORC/INT→MEMBER mapping | 1 | CLAUDE.md |
| **Total actionable issues** | **11** | |

---

## Issue 1 — `types/governance.ts` line 15: Comment lists only 4 titles

**File:** `~/ai-maestro/types/governance.ts`
**Line:** 15
**Current:**
```
GovernanceTitle is the governance-level title: 'manager' | 'chief-of-staff' | 'orchestrator' | 'member'.
```
**Problem:** Comment is missing `architect` and `integrator`. Lists only 4 titles.
**Fix:** Update comment to:
```
GovernanceTitle is the governance-level title: 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member'.
```

---

## Issue 2 — `types/agent.ts` line 217 and lines 445-446: Comment says only 3 titles

**File:** `~/ai-maestro/types/agent.ts`
**Line 217 (AgentData.role field comment):**
```typescript
role?: AgentRole  // Messaging role: 'manager' | 'chief-of-staff' | 'member' (default: 'member')
```
**Problem:** Inline comment lists only 3 titles; missing architect, orchestrator, integrator.
**Fix:**
```typescript
role?: AgentRole  // Messaging role: 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' (default: 'member')
```

**Lines 444-446 (JSDoc block):**
```
* - TITLE = manager | chief-of-staff | member (controls permissions)
```
**Problem:** JSDoc comment again lists only 3 titles.
**Fix:**
```
* - TITLE = manager | chief-of-staff | architect | orchestrator | integrator | member (controls permissions)
```

Also within that same JSDoc block (lines ~447-452), the individual title descriptions mention only manager, chief-of-staff, orchestrator, member. The comments for `architect` and `integrator` are missing.
**Fix:** Add descriptions for `architect` and `integrator` in the JSDoc, e.g.:
```
* - architect: Senior technical authority. Can propose designs, architecture decisions.
* - integrator: System integrator. Responsible for cross-service wiring and deployment coordination.
```

---

## Issue 3 — `app/api/v1/governance/requests/route.ts` line 33: Validation set missing new titles

**File:** `~/ai-maestro/app/api/v1/governance/requests/route.ts`
**Line:** 33
**Current:**
```typescript
const VALID_REQUESTED_BY_ROLES = new Set(['manager', 'chief-of-staff', 'member'])
```
**Problem:** This set validates the `requestedByRole` field on governance requests. With the 6-title model, ARCHITECT, ORCHESTRATOR, and INTEGRATOR agents should also be able to file governance requests. The current validation will reject their requests with an error.
**Fix:**
```typescript
const VALID_REQUESTED_BY_ROLES = new Set(['manager', 'chief-of-staff', 'architect', 'orchestrator', 'integrator', 'member'])
```

---

## Issue 4 — `app/page.tsx` line 1085: Type cast missing new titles

**File:** `~/ai-maestro/app/page.tsx`
**Line:** 1085
**Current:**
```typescript
title: agent.role as 'manager' | 'chief-of-staff' | 'member' | undefined,
```
**Problem:** Type cast is missing `'architect' | 'orchestrator' | 'integrator'`. Agents with those titles will have their title cast to `undefined` effectively, breaking the AgentProfilePanel display.
**Fix:**
```typescript
title: agent.role as 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | undefined,
```
Note: `AgentInfo.title` in `components/agent-profile/shared.tsx` (Issue 5) must also be fixed first, or this cast will cause a TypeScript error.

---

## Issue 5 — `components/agent-profile/shared.tsx` line 26: AgentInfo type missing new titles

**File:** `~/ai-maestro/components/agent-profile/shared.tsx`
**Line:** 26
**Current:**
```typescript
title?: 'manager' | 'chief-of-staff' | 'member'
```
**Problem:** The `AgentInfo` interface's `title` field only accepts 3 titles. This is the prop type used by `AgentProfilePanel` in `app/page.tsx`. Agents with ARCHITECT, ORCHESTRATOR, or INTEGRATOR titles will have their title silently truncated.
**Fix:**
```typescript
title?: 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member'
```
Better fix: Use the canonical type instead of the inline union:
```typescript
import type { AgentRole } from '@/types/agent'
// ...
title?: AgentRole
```

---

## Issue 6 — `components/AgentConfigPanel.tsx` line 25: AgentConfigDraft.role missing new titles

**File:** `~/ai-maestro/components/AgentConfigPanel.tsx`
**Line:** 25
**Current:**
```typescript
role?: 'manager' | 'chief-of-staff' | 'member'
```
**Problem:** The `AgentConfigDraft` interface (used for agent creation via Haephestos) only allows 3 titles for `role`. ARCHITECT, ORCHESTRATOR, and INTEGRATOR cannot be selected when creating a new agent.
**Fix:**
```typescript
role?: 'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member'
```
Better fix: Use `AgentRole` from `types/agent.ts`:
```typescript
import type { AgentRole } from '@/types/agent'
// ...
role?: AgentRole
```

---

## Issue 7 — `README.md` line 47: TITLE row examples missing 3 titles

**File:** `~/ai-maestro/README.md`
**Line:** 47
**Current:**
```markdown
| **TITLE** | ALL-CAPS kebab | Governance level — defines the scope of authority | `MANAGER`, `CHIEF-OF-STAFF`, `MEMBER` |
```
**Problem:** The examples column only shows 3 of the 6 titles.
**Fix:**
```markdown
| **TITLE** | ALL-CAPS kebab | Governance level — defines the scope of authority | `MANAGER`, `CHIEF-OF-STAFF`, `ARCHITECT`, `ORCHESTRATOR`, `INTEGRATOR`, `MEMBER` |
```

---

## Issue 8 — `README.md` lines 62-66: "exactly three titles" says wrong count, missing 3 titles

**File:** `~/ai-maestro/README.md`
**Lines:** 62-66
**Current:**
```markdown
### TITLE

The governance title determines what an agent is authorized to do within the AI Maestro governance system. There are exactly three titles:

- **MANAGER** — ...
- **CHIEF-OF-STAFF** — ...
- **MEMBER** — Default title. Standard agent with no special governance privileges.
```
**Problem:** States "exactly three titles" and only lists 3. Missing ARCHITECT, ORCHESTRATOR, INTEGRATOR.
**Fix:** Update the count and add the 3 missing titles with their descriptions:
```markdown
### TITLE

The governance title determines what an agent is authorized to do within the AI Maestro governance system. There are exactly six titles:

- **MANAGER** — Global singleton. Manages agents and approves GovernanceRequests. Only one per host.
- **CHIEF-OF-STAFF** — Leads ONE closed team. Scoped to own team only. All destructive operations require MANAGER approval.
- **ARCHITECT** — Senior technical authority within a team. Can propose and approve architecture decisions.
- **ORCHESTRATOR** — Primary kanban manager for a team. Coordinates task assignment and pipeline flow.
- **INTEGRATOR** — System integrator. Responsible for cross-service wiring and deployment coordination.
- **MEMBER** — Default title. Standard agent with no special governance privileges.
```

---

## Issue 9 — `README.md` line 195: programmer-agent listed as role-plugin (this is OK — context clarification)

**File:** `~/ai-maestro/README.md`
**Line:** 195
**Current:**
```markdown
- **6 local-scope role-plugins** (installed on-demand per agent): `architect-agent`, `orchestrator-agent`, `programmer-agent`, `chief-of-staff`, `assistant-manager-agent`, `tester-agent` — from the local roles marketplace
```
**Status:** NOT a bug — `programmer-agent` here is a **role-plugin name**, not a governance title. This is correct usage.
**No change needed.**

---

## Issue 10 — `CLAUDE.md` Governance Title → Role-Plugin binding table (lines ~733-736): Missing ARCH/ORC/INT rows

**File:** `~/ai-maestro/CLAUDE.md`
**Lines:** ~733-736
**Current:**
```markdown
| Title | Required Plugin | Auto-installed? |
|-------|----------------|:---------------:|
| MANAGER | `ai-maestro-assistant-manager-agent` | Yes (locked) |
| CHIEF-OF-STAFF | `ai-maestro-chief-of-staff` | Yes (locked) |
| MEMBER | Any | No (user choice) |
```
**Problem:** The 3 new titles (ARCHITECT, ORCHESTRATOR, INTEGRATOR) are absent from the binding table.
**Fix:** Add the missing rows:
```markdown
| Title | Required Plugin | Auto-installed? |
|-------|----------------|:---------------:|
| MANAGER | `ai-maestro-assistant-manager-agent` | Yes (locked) |
| CHIEF-OF-STAFF | `ai-maestro-chief-of-staff` | Yes (locked) |
| ARCHITECT | `ai-maestro-architect-agent` (recommended) | No (user choice) |
| ORCHESTRATOR | `ai-maestro-orchestrator-agent` (recommended) | No (user choice) |
| INTEGRATOR | `ai-maestro-integrator-agent` (recommended) | No (user choice) |
| MEMBER | Any | No (user choice) |
```

---

## Issue 11 — `hooks/useGovernance.ts` line 61: Priority comment missing architect+integrator

**File:** `~/ai-maestro/hooks/useGovernance.ts`
**Line:** 61
**Current:**
```typescript
// Priority: manager > chief-of-staff > orchestrator > member
```
**Problem:** Comment is incomplete — architect and integrator are missing from the priority chain.
**Fix:** Update the priority comment to include all 6 titles in their authority order:
```typescript
// Priority: manager > chief-of-staff > architect > orchestrator > integrator > member
```

---

## Non-Issues (False Positives — Do Not Change)

The following occurrences look like stale references but are correct:

| Location | Why It's OK |
|---|---|
| `README.md` line 48: `programmer-agent` in ROLE examples | Plugin name, not a governance title |
| `README.md` line 195: `programmer-agent` in role-plugins list | Plugin name, not a governance title |
| `services/role-plugin-service.ts`: `ai-maestro-programmer-agent` | Plugin name constant, not a title |
| `components/agent-profile/RolePluginModal.tsx`: `DEFAULT_PROGRAMMER_PLUGIN` | Plugin name constant for MEMBER default |
| `components/AgentProfilePanel.tsx`: `ai-maestro-programmer-agent` | Plugin name comparison, not a title |
| `lib/role-attestation.ts` line 102: full 6-title list | Already correct |
| `services/cross-host-governance-service.ts` line 182: full 6-title list | Already correct |
| `types/agent.ts` line 457: `AgentRole` type | Already correct — has all 6 titles |
| `types/agent.ts` line 459: `VALID_GOVERNANCE_TITLES` | Already correct — has all 6 titles |
| `components/agent-profile/RoleTab.tsx` line 25 | Already has all 6 titles in union |
| `docs_dev/` audit files with "4-title" references | Historical audit docs — do not update |

---

## Priority Fix Order

1. **CRITICAL (runtime behavior bug):** Issue 3 — `VALID_REQUESTED_BY_ROLES` rejects architect/orchestrator/integrator governance requests
2. **HIGH (TypeScript type safety):** Issue 5 — `AgentInfo.title` in `shared.tsx` (causes silent type truncation)
3. **HIGH (TypeScript type safety):** Issue 4 — `app/page.tsx` cast (depends on Issue 5 fix)
4. **HIGH (TypeScript type safety):** Issue 6 — `AgentConfigDraft.role` (blocks agent creation for new titles)
5. **MEDIUM (stale comment):** Issues 1, 2, 11 — comment/JSDoc corrections in types and hooks
6. **LOW (documentation):** Issues 7, 8, 10 — README.md and CLAUDE.md documentation gaps
