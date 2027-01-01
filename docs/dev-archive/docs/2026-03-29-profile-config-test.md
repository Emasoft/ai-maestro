# Profile Config Tab & Role-Plugin Test Report

**Date:** 2026-03-29
**Agent tested:** alexandre (UUID `7fbbbcb5-03c8-492c-930a-068db2cc72e0`)

---

## 1. Agent Local Config API

**Endpoint:** `GET /api/agents/7fbbbcb5-03c8-492c-930a-068db2cc72e0/local-config`

**Result: PASS**

Response keys (14 total): `agents`, `commands`, `globalDependencies`, `hooks`, `lastScanned`, `lspServers`, `mcpServers`, `outputStyles`, `plugins`, `rolePlugin`, `rules`, `settings`, `skills`, `workingDirectory`

All expected fields present: plugins, skills, hooks, rules, rolePlugin, workingDirectory.

**Note:** The sessions endpoint returns `id: "alexandre"` (session name) but the agent API requires a UUID. The UUID must be looked up from the registry (`~/.aimaestro/agents/registry.json`). Calling `/api/agents/alexandre` returns `{"error":"Invalid agent ID format"}`.

---

## 2. Agent Data with governanceTitle

**Endpoint:** `GET /api/agents/7fbbbcb5-03c8-492c-930a-068db2cc72e0`

**Result: PASS**

- Response is properly nested: `{ agent: { ... } }`
- `data.agent.governanceTitle` = `"architect"` (valid title)
- `data.agent.name` = `"alexandre"`

---

## 3. Role Plugins for Title

**Endpoint:** `GET /api/agents/role-plugins?title=architect`

**Result: PASS**

- Returns `{ plugins: [...] }` with 1 plugin
- Plugin: `ai-maestro-architect-agent` | source: `marketplace` | compatibleTitles: `['ARCHITECT']`

**Cross-check with title=member:**
- Returns 1 plugin: `ai-maestro-programmer-agent` | source: `marketplace`

---

## 4. RoleTab Component Verification

**File:** `components/agent-profile/RoleTab.tsx` (174 lines)

**Result: PASS**

- **Lock icon for non-MEMBER/non-AUTONOMOUS titles:** Lines 75-85 — When `isLocked` is true (title in TITLE_PLUGIN_MAP), renders `<Lock>` icon with emerald styling and "Locked by {TITLE}" label. No Change button shown.
- **Change button for MEMBER/AUTONOMOUS:** Lines 86-103 — When `canChange` is true (`!isLocked`), renders current plugin name + "Change" button that opens `RolePluginModal`.
- **No old dropdown exists:** Confirmed. The component uses a modal pattern (`RolePluginModal`) instead of a dropdown. The modal is conditionally rendered at lines 160-171 only when `canChange` is true.
- **TITLE_PLUGIN_MAP** at lines 11-17 maps: manager, chief-of-staff, architect, orchestrator, integrator to their required plugins.

---

## 5. RolePluginModal Component

**File:** `components/agent-profile/RolePluginModal.tsx`

**Result: PASS**

- **Accepts `agentTitle` prop:** Line 17 — `agentTitle?: string` in `RolePluginModalProps` interface.
- **Fetches from `/api/agents/role-plugins?title=<title>`:** Lines 53-54 — Constructs `titleParam` from `agentTitle` and fetches `fetch(\`/api/agents/role-plugins${titleParam}\`)`.
- **Shows "custom" badge for local-source plugins:** Lines 205-207 — All plugins in the `customPlugins` list (which are filtered to `source === 'local'` at line 61) display an amber "custom" badge.
- **Client-side safety filter:** Lines 60-68 — Additionally checks `compatibleTitles` array to ensure the agent's title is included.
- **Title-locked plugins excluded:** Lines 24-31 — `TITLE_LOCKED_PLUGINS` Set filters out predefined governance plugins from the picker.

---

## 6. Undo/Redo Integration

**File:** `components/AgentProfilePanel.tsx`

**Result: PASS**

- **Listens for 'config-undo-redo' custom event:** The `useConfigUndoRedo` hook (imported at line 26, instantiated at line 112) registers a `window.addEventListener('config-undo-redo', handler)` at `hooks/useConfigUndoRedo.ts:42`. On receiving the event, it calls `refreshStatus()` to update undo/redo counts.
- **Undo/Redo buttons await operation then await refetch():** Lines 285 and 297 — Both buttons use `async () => { await undoRedo.undo(); await refetch() }` and `async () => { await undoRedo.redo(); await refetch() }` respectively.
- **onDataChangedRef pattern:** Line 116-117 — `const onAgentDataChangedRef = useRef(onAgentDataChanged)` with `onAgentDataChangedRef.current = onAgentDataChanged` for stable callback. Called at line 122 inside the wrapped `refetch` function: `onAgentDataChangedRef.current?.()`.
- **undoRedoRef pattern:** Lines 114-115 — Similarly, `const undoRedoRef = useRef(undoRedo)` with `undoRedoRef.current = undoRedo` to avoid stale closure in `refetch` callback.
- **clearStacks on plugin switch:** Line 256 — `undoRedo.clearStacks()` called after successful role-plugin switch to invalidate prior undo entries.

---

## 7. Title Change Endpoints — Transaction Support

### PUT /api/teams/[id]/route.ts

**Result: PASS**

Lines 73-79: `beginTransaction` called with:
```
description: `Update team ${id}`
operation: 'team:update'
scope: 'global'
configFiles: { teams_json: TEAMS_JSON_PATH }
```
`commitTransaction(txId)` at line 86, `discardTransaction(txId)` at line 84 on error.

### POST /api/teams/[id]/chief-of-staff/route.ts

**Result: PASS**

**Two transaction blocks:**

1. **Remove COS** (lines 67-72): `beginTransaction` with description `Remove COS from team ${id}`, committed at line 97, discarded at line 100.
2. **Assign COS** (lines 119-124): `beginTransaction` with description `Assign COS ${cosAgentId} to team ${id}`, committed at line 138, discarded at line 141.

Both paths also trigger `autoAssignRolePluginForTitle('chief-of-staff', cosAgentId)` at line 132 for the assign path.

---

## Summary

| Test | Result |
|------|--------|
| 1. Agent local-config API | PASS |
| 2. Agent data nested under `.agent` | PASS |
| 3. Role plugins filtered by title | PASS |
| 4. RoleTab Lock/Change UI | PASS |
| 5. RolePluginModal filtering + custom badge | PASS |
| 6. Undo/redo event listener + await pattern | PASS |
| 7. beginTransaction in title change routes | PASS |

**All 7 tests passed.**
