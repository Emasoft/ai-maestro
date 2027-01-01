# Profile Panel Refresh Audit — 2026-03-29

## Summary

Audited all 12 files in the agent profile panel for missing refresh callbacks.
Found and fixed **9 missing refresh calls** across 6 files.

---

## Fixes Applied

### 1. `components/governance/TeamMembershipSection.tsx` — 4 fixes

`onDataChanged` prop already existed. Missing calls added:

| Location | Trigger | Was Missing |
|---|---|---|
| `handleAssign` — manager join (direct) | Join team success | `onDataChanged?.()` |
| `handleAssign` — direct join (non-manager) | Join team success | `onDataChanged?.()` |
| `handleAssign` — transfer request | Transfer request sent | `onDataChanged?.()` |
| Approve transfer button `onClick` | Transfer approved | `onDataChanged?.()` |
| Reject transfer button `onClick` | Transfer rejected | `onDataChanged?.()` |

(5 call sites fixed in this file)

### 2. `components/AgentProfile.tsx` — 3 fixes

Added new `onDataChanged?: () => void` prop to `AgentProfileProps` interface and function signature.

| Location | Fix |
|---|---|
| `TeamMembershipSection` usage | Passed `onDataChanged={onDataChanged}` |
| `TitleAssignmentDialog.onTitleChanged` | Added `onDataChanged?.()` after `governance.refresh()` |

### 3. `components/AgentProfilePanel.tsx` — 3 fixes

| Location | Fix |
|---|---|
| Embedded `AgentProfile` (overview tab) | Passed `onDataChanged={refetch}` |
| Embedded `AgentProfile` (advanced tab) | Passed `onDataChanged={refetch}` |
| `handleSwitchPlugin` (Overview quick-selector) | Added `refetch()` after `undoRedo.clearStacks()` on success |

### 4. `components/agent-profile/RoleTab.tsx` — 2 fixes

| Location | Fix |
|---|---|
| Props interface | Added `onRefresh?: () => void` |
| `handleSwitch` end | Added `onRefresh?.()` after `setShowDropdown(false)` |

### 5. `components/agent-profile/TabContent.tsx` — 2 fixes

| Location | Fix |
|---|---|
| `case 'role'` | Passed `onRefresh={onRefresh}` to `<RoleTab>` |
| `case 'plugins'` | Passed `onRefresh={onRefresh}` to `<PluginsTab>` |

### 6. `components/agent-profile/PluginsTab.tsx` — 2 fixes

| Location | Fix |
|---|---|
| `PluginsTabProps` interface | Added `onRefresh?: () => void` |
| `handleUninstall` end | Added `onRefresh?.()` after `setConfirmUninstall(null)` |

---

## Controls with NO Changes Needed

| Control | Reason |
|---|---|
| `AgentProfile` editable fields (name, label, owner, tags, program, etc.) | Auto-save via `updateField` → `autoSave` → PATCH. These update agent data but NOT team/title/role-plugin. Sidebar doesn't show these fields. |
| `AgentProfilePanel` — `toggleAutoContinue` | PATCH to `preferences.autoContinue`. Not reflected in sidebar. |
| `AgentProfile` — `TitleBadge` (header, read-only) | Read-only display. Title change goes via `TitleAssignmentDialog`. |
| `McpTab` — MCP removal via `ExpandableElementCard.onRemoved` | Already passes `onRefresh` from `TabContent`. |
| Skills/Agents/Hooks/Rules/Commands/OutputStyles tabs | Already pass `onRefresh` via `ExpandableElementCard.onRemoved`. |

---

## Refresh Chain (complete after fixes)

```
User action (join/leave team, title change, role-plugin switch, plugin uninstall)
  → onDataChanged() / onRefresh()
    → AgentProfile.onDataChanged OR TabContent.onRefresh
      → AgentProfilePanel.refetch
        → rawRefetch() + onAgentDataChanged()
          → refreshAgents() in parent page (sidebar refresh)
```

---

## Build Status

`yarn build` passed after all fixes (31.41s, no TypeScript errors).
