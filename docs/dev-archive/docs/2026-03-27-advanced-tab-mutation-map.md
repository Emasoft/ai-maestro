# Advanced Tab — Non-Read-Only Actions (Mutation Map)

**Date:** 2026-03-27
**Scope:** Agent Profile Panel > Advanced tab (`topTab === 'advanced'`)
**Entry point:** `AgentProfilePanel.tsx:550-564` renders `<AgentProfile renderMode="advanced" />`
**Rendered sections:** Long-Term Memory Options, Metrics (read-only), Documentation, Danger Zone

---

## 1. Save Long-Term Memory Settings

| Field | Value |
|---|---|
| **Action** | Save memory skill settings (consolidation schedule, LLM provider, retention) |
| **Trigger** | "Save Changes" button in SkillsSection header (visible only when `hasChanges` is true) |
| **Component** | `SkillsSection.tsx:112-134` — `saveSettings()` |
| **Sub-controls** | Enable/disable toggle, schedule dropdown, hour dropdown, LLM provider dropdown, min confidence input, Ollama model input, Claude model input, short-term days input, prune toggle |
| **HTTP call** | `PUT /api/agents/${agentId}/skills/settings` with `{ settings }` body |
| **API route** | `app/api/agents/[id]/skills/settings/route.ts:39-80` |
| **Service** | `services/agents-skills-service.ts:284-316` — `saveSkillSettings()` |
| **Governance check** | `checkConfigGovernance(agentId, requestingAgentId, 'bulk-config')` |
| **Files modified (direct)** | `~/.aimaestro/agents/{agentId}/skill-settings.json` (created or overwritten) |
| **Files modified (indirect)** | None |

---

## 2. Edit Documentation — Description

| Field | Value |
|---|---|
| **Action** | Update agent documentation description field |
| **Trigger** | Typing in the "Description" textarea (debounced 300ms auto-save) |
| **Component** | `AgentProfile.tsx:1245-1253` — `EditableField` calling `updateDocField('description', value)` at line 1248 |
| **Handler** | `AgentProfile.tsx:351-359` — `updateDocField()` → `autoSave('documentation', newDoc)` |
| **HTTP call** | `PATCH /api/agents/${agentId}` with `{ documentation: { ...merged } }` |
| **API route** | `app/api/agents/[id]/route.ts:35-77` |
| **Service** | `services/agents-core-service.ts:700-741` — `updateAgentById()` → `lib/agent-registry.ts:521-607` — `updateAgent()` |
| **Transaction** | `beginTransaction()` creates undo snapshot in `lib/config-transaction.ts` (SQLite) |
| **Files modified (direct)** | `~/.aimaestro/agents/registry.json` |
| **Files modified (indirect)** | SQLite undo/redo database (via `config-transaction.ts`) |

---

## 3. Edit Documentation — Runbook URL

| Field | Value |
|---|---|
| **Action** | Update agent documentation runbook URL |
| **Trigger** | Typing in the "Runbook URL" input (debounced 300ms auto-save) |
| **Component** | `AgentProfile.tsx:1254-1261` — `EditableField` calling `updateDocField('runbook', value)` at line 1257 |
| **Handler** | Same as #2: `updateDocField()` → `autoSave('documentation', newDoc)` |
| **HTTP call** | `PATCH /api/agents/${agentId}` with `{ documentation: { ...merged } }` |
| **Files modified (direct)** | `~/.aimaestro/agents/registry.json` |
| **Files modified (indirect)** | SQLite undo/redo database |

---

## 4. Edit Documentation — Wiki URL

| Field | Value |
|---|---|
| **Action** | Update agent documentation wiki URL |
| **Trigger** | Typing in the "Wiki URL" input (debounced 300ms auto-save) |
| **Component** | `AgentProfile.tsx:1262-1269` — `EditableField` calling `updateDocField('wiki', value)` at line 1265 |
| **Handler** | Same as #2: `updateDocField()` → `autoSave('documentation', newDoc)` |
| **HTTP call** | `PATCH /api/agents/${agentId}` with `{ documentation: { ...merged } }` |
| **Files modified (direct)** | `~/.aimaestro/agents/registry.json` |
| **Files modified (indirect)** | SQLite undo/redo database |

---

## 5. Edit Documentation — Notes

| Field | Value |
|---|---|
| **Action** | Update agent documentation notes |
| **Trigger** | Typing in the "Notes" textarea (debounced 300ms auto-save) |
| **Component** | `AgentProfile.tsx:1270-1278` — `EditableField` calling `updateDocField('notes', value)` at line 1273 |
| **Handler** | Same as #2: `updateDocField()` → `autoSave('documentation', newDoc)` |
| **HTTP call** | `PATCH /api/agents/${agentId}` with `{ documentation: { ...merged } }` |
| **Files modified (direct)** | `~/.aimaestro/agents/registry.json` |
| **Files modified (indirect)** | SQLite undo/redo database |

---

## 6. Delete Agent (Danger Zone)

| Field | Value |
|---|---|
| **Action** | Delete agent (soft-delete by default) |
| **Trigger** | "Delete Agent" button at `AgentProfile.tsx:1309-1315` → opens `DeleteAgentDialog` → user types agent alias to confirm → clicks "Permanently Delete" |
| **Component** | `DeleteAgentDialog.tsx:32-54` — `handleDelete()` calls `onConfirm()` |
| **Wiring** | `AgentProfile.tsx:1419-1423` passes `onDeleteAgent(agent.id)` as `onConfirm` |
| **Page handler** | `app/page.tsx:427-456` — `handleDeleteAgent()` calls `DELETE /api/agents/${agentId}` |
| **HTTP call** | `DELETE /api/agents/${agentId}` (soft-delete, no `?hard=true`) |
| **API route** | `app/api/agents/[id]/route.ts:84-106` |
| **Service** | `services/agents-core-service.ts:747-793` — `deleteAgentById()` → `lib/agent-registry.ts:761-843` — `deleteAgent()` |
| **Governance side-effect** | Auto-rejects ALL pending governance requests targeting the deleted agent (`lib/governance-request-registry.ts`) |
| **Files modified (direct)** | `~/.aimaestro/agents/registry.json` (sets `deletedAt` + `status: 'deleted'`) |
| **Files modified (indirect)** | `~/.aimaestro/governance-requests.json` (rejected pending requests for agent) |
| **Runtime side-effect** | Kills all tmux sessions belonging to the agent (`killAgentSessions()` via `lib/agent-runtime.ts`) |
| **UI side-effect** | Closes profile panel, clears active agent if deleted, triggers agent list refresh |

### Hard-delete path (if `?hard=true` were used — NOT triggered from UI but available on API)

Additional files modified/deleted:
- `~/.aimaestro/backups/agents/{id}-{timestamp}/` (created — backup)
- `~/.aimaestro/agents/{id}/` (entire directory removed)
- `~/.aimaestro/messages/{inbox,sent,archived}/{id}/` (legacy messages removed)
- `~/.agent-messaging/agents/{id}/` (AMP UUID directory removed)
- AMP name-to-UUID index entry removed

---

## 7. Export Agent (inside Delete Dialog)

| Field | Value |
|---|---|
| **Action** | Export agent data as ZIP (read-only, but triggers a file download) |
| **Trigger** | "Export Data First" button inside the DeleteAgentDialog |
| **Component** | `DeleteAgentDialog.tsx:65-98` — `handleExport()` |
| **HTTP call** | `GET /api/agents/${agentId}/export` |
| **API route** | `app/api/agents/[id]/export/route.ts:14-41` |
| **Service** | `services/agents-transfer-service.ts` — `exportAgentZip()` |
| **Files modified** | **None** — read-only GET that streams a ZIP to the browser |
| **Note** | Included for completeness; technically read-only but triggers a browser download side-effect |

---

## Summary: All Mutations

| # | Action | HTTP Method | Endpoint | Primary File Modified |
|---|--------|-------------|----------|----------------------|
| 1 | Save memory settings | `PUT` | `/api/agents/{id}/skills/settings` | `~/.aimaestro/agents/{id}/skill-settings.json` |
| 2 | Edit description | `PATCH` | `/api/agents/{id}` | `~/.aimaestro/agents/registry.json` |
| 3 | Edit runbook URL | `PATCH` | `/api/agents/{id}` | `~/.aimaestro/agents/registry.json` |
| 4 | Edit wiki URL | `PATCH` | `/api/agents/{id}` | `~/.aimaestro/agents/registry.json` |
| 5 | Edit notes | `PATCH` | `/api/agents/{id}` | `~/.aimaestro/agents/registry.json` |
| 6 | Delete agent | `DELETE` | `/api/agents/{id}` | `~/.aimaestro/agents/registry.json` + `governance-requests.json` |
| 7 | Export agent (read-only) | `GET` | `/api/agents/{id}/export` | None |

**Total non-read-only actions: 6** (actions 1-6; action 7 is read-only)

### Key source files involved

| File | Role |
|------|------|
| `components/AgentProfilePanel.tsx` | Tab container; passes props to AgentProfile |
| `components/AgentProfile.tsx` | Renders Documentation fields + Danger Zone; `updateDocField()`, `autoSave()` |
| `components/SkillsSection.tsx` | Long-Term Memory settings form; `saveSettings()` |
| `components/DeleteAgentDialog.tsx` | Delete confirmation dialog; `handleDelete()`, `handleExport()` |
| `app/api/agents/[id]/route.ts` | PATCH + DELETE endpoints for agent |
| `app/api/agents/[id]/skills/settings/route.ts` | PUT endpoint for skill settings |
| `services/agents-core-service.ts` | `updateAgentById()`, `deleteAgentById()` business logic |
| `services/agents-skills-service.ts` | `saveSkillSettings()` business logic |
| `lib/agent-registry.ts` | `updateAgent()`, `deleteAgent()`, `saveAgents()` — writes `registry.json` |
| `lib/config-transaction.ts` | Undo/redo snapshots (SQLite) for PATCH operations |
| `lib/governance-request-registry.ts` | Auto-rejects pending requests on agent delete |
| `lib/agent-runtime.ts` | `killAgentSessions()` — tmux session cleanup on delete |
| `app/page.tsx` | `handleDeleteAgent()` — top-level delete handler with UI cleanup |
