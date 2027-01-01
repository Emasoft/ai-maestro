# Undo/Redo Dependency Edge Case Audit

**Date:** 2026-03-27
**Scope:** All operations in the Agent Profile Panel that could interact with undo/redo
**Files audited:**
- `hooks/useAgentUndoRedo.ts` — core undo/redo hook
- `components/AgentProfile.tsx` — Overview tab (fields, title, team, session)
- `components/AgentProfilePanel.tsx` — Config tab structure, tab list, role-plugin switch
- `components/agent-profile/TabContent.tsx` — Config tab content routing
- `components/agent-profile/RoleTab.tsx` — Role-plugin switching (Config tab)
- `components/agent-profile/PluginsTab.tsx` — Plugin uninstall
- `components/agent-profile/McpTab.tsx` — MCP server management
- `components/agent-profile/shared.tsx` — ExpandableElementCard with remove
- `components/governance/TitleAssignmentDialog.tsx` — Title change flow
- `components/governance/TeamMembershipSection.tsx` — Team join/leave

---

## Summary of Current Guards

The only existing guard is `validateMarketplaceForPlugin()` in `useAgentUndoRedo.ts` (lines 107-148). It checks whether a plugin's marketplace still exists before attempting a plugin restore/reinstall during undo. If the marketplace is gone, it offers to reinstall it or cancel the undo.

This guard ONLY activates when `entry.field.startsWith('plugin:')` AND `entry.reverseBody?.marketplaceName` is present.

---

## Operations Analysis

### CATEGORY A: Operations That Push to Undo/Redo Stack

These operations call `undoRedo.pushChange()` and are therefore undoable.

#### A1. Simple Field Edits (via `updateField()`)

**Fields:** `name`, `label`, `owner`, `program`, `model`, `taskDescription`, `programArgs`, `tags`, `workingDirectory`, `avatar`

- **Undo mechanism:** PATCH to `/api/agents/:id` with `{ [field]: oldValue }`
- **External dependencies:** Agent must still exist in registry
- **Can undo fail?** YES — if the agent was deleted between the change and the undo
- **Guard needed?** LOW PRIORITY — agent deletion while the panel is open is rare (the panel would be closed), and the PATCH would return a 404 which is silently caught by the existing error handler
- **Current coverage:** No guard. Error logged to console but user is not informed.

**RECOMMENDATION:** Add a lightweight check: if the PATCH returns 404, show a toast/alert "Agent no longer exists. Undo cancelled." rather than silently failing.

#### A2. Documentation Sub-field Edits (via `updateDocField()`)

**Fields:** `documentation.description`, `documentation.runbook`, `documentation.wiki`, `documentation.notes`

- **Undo mechanism:** Calls `autoSave('documentation', value)` — PATCH to `/api/agents/:id`
- **External dependencies:** Same as A1 (agent must exist)
- **Can undo fail?** Same as A1
- **Guard needed?** Same as A1
- **Current coverage:** No guard.

**RECOMMENDATION:** Same as A1.

---

### CATEGORY B: Operations That DO NOT Push to Undo/Redo Stack but SHOULD be Audited

These operations modify agent state through separate flows (dialogs, governance hooks, direct API calls) that bypass the undo/redo system entirely. They create implicit dependencies that could break undo operations for Category A entries.

#### B1. Governance Title Change (MANAGER / CHIEF-OF-STAFF / MEMBER)

**Location:** `TitleAssignmentDialog.tsx` → calls `governance.assignManager()`, `governance.assignCOS()` via `useGovernance.ts`
**Push to undo stack?** NO
**Side effects:**
1. Title change from MEMBER to MANAGER auto-installs `ai-maestro-assistant-manager-agent` role-plugin (via `autoAssignRolePluginForTitle()` server-side)
2. Title change from MEMBER to CHIEF-OF-STAFF auto-installs `ai-maestro-chief-of-staff` role-plugin
3. Title change also modifies `programArgs` on the agent registry (to set `--agent <plugin>-main-agent`)

**Dependency edge cases:**
- If user changes title to MANAGER (which auto-installs the manager plugin and changes programArgs), then undoes a PREVIOUS programArgs edit, the undo would overwrite the auto-set programArgs with the old value, leaving the agent with MANAGER title but non-MANAGER programArgs. This is a **state inconsistency**.
- Title changes are password-protected and not undoable. But they silently invalidate any pending undo entries for `programArgs`.

**RISK: MEDIUM**
**RECOMMENDATION:** When a title change occurs, clear the undo/redo stacks (or at minimum, remove any `programArgs` entries from the stack). Alternatively, mark title changes as "stack-clearing events" since they fundamentally change the agent's configuration.

#### B2. Role-Plugin Switch (Config Tab)

**Location:** `AgentProfilePanel.tsx` lines 183-256 → `handleSwitchPlugin()`
Also duplicated in `RoleTab.tsx` lines 69-106 → `handleSwitch()`

**Push to undo stack?** NO
**Side effects:**
1. Uninstalls old role-plugin via `DELETE /api/agents/role-plugins/install`
2. Installs new role-plugin via `POST /api/agents/role-plugins/install`
3. PATCHes `programArgs` to `--agent <new-plugin>-main-agent --name <agent-name>`
4. Sends `/exit` to tmux session then relaunches Claude with new args

**Dependency edge cases:**
- After switching role-plugin, if user undoes a `programArgs` change from BEFORE the switch, the undo restores old programArgs (pointing to old plugin's main agent). But the old plugin is now uninstalled. The agent would be configured to use a non-existent plugin agent.
- The programArgs PATCH in step 3 is done directly (not through `updateField`), so it does NOT push to the undo stack. But any pre-existing `programArgs` entries in the undo stack still reference the old plugin.

**RISK: HIGH**
**RECOMMENDATION:** Role-plugin switch should either:
1. Clear the entire undo/redo stack (nuclear option — safest)
2. Remove all `programArgs` entries from the undo/redo stack
3. Push the role-plugin switch itself onto the undo stack as a complex entry with `endpoint`, `method`, and `reverseBody` (so it can be properly undone), AND validate that the old plugin's marketplace still exists using the existing `validateMarketplaceForPlugin` guard

#### B3. Team Join / Leave

**Location:** `TeamMembershipSection.tsx` → calls `governance.addAgentToTeam()`, `governance.removeAgentFromTeam()` via `useGovernance.ts`

**Push to undo stack?** NO
**External dependencies:** Team must still exist; agent must still be registered
**Can undo fail?** N/A (not undoable)

**Dependency edge cases:**
- Leaving a closed team where the agent is COS could trigger COS removal, which has no undo path
- Joining a team then undoing a `tags` change is safe (teams and tags are independent)

**RISK: LOW**
**RECOMMENDATION:** No action needed for undo/redo specifically. Team operations are independent of the undoable field edits.

#### B4. Plugin Enable/Disable Toggle (Overview Tab)

**Location:** `AgentProfile.tsx` → `PluginToggle` component (lines 47-65) → `POST /api/agents/:id/local-plugins`

**Push to undo stack?** NO
**External dependencies:** Plugin must still be installed locally
**Can undo fail?** N/A (not undoable)

**RISK: LOW**
**RECOMMENDATION:** Consider adding this to the undo stack as a complex entry. The reverseBody would be `{ key: pluginKey, enabled: !enabled }`. Low priority since enable/disable is easily re-toggled manually.

#### B5. Plugin Uninstall (Config Tab → PluginsTab)

**Location:** `PluginsTab.tsx` lines 60-83 → `handleUninstall()`

**Push to undo stack?** NO
**External dependencies:** Plugin must exist in marketplace for reinstall
**Side effects:** Removes plugin from local `.claude/settings.local.json`; all elements bundled by the plugin disappear from the Config tab lists

**Dependency edge cases:**
- If a plugin provided skills/rules/hooks and the user had interacted with those elements (e.g., removed a standalone skill, then undo to restore it), the undo might try to restore a skill that was actually part of the now-uninstalled plugin. The remove-element API stores the path; if the plugin is uninstalled, the path no longer exists.

**RISK: MEDIUM**
**RECOMMENDATION:** Plugin uninstall should either be added to the undo stack (complex entry with marketplace info for reinstall), or it should clear element-related undo entries. The existing `validateMarketplaceForPlugin` guard would cover the reinstall case if the entry was properly formatted.

#### B6. Element Removal (Config Tab → ExpandableElementCard)

**Location:** `shared.tsx` lines 120-133 → `handleRemove()` → `POST /api/agents/:id/remove-element`

**Elements affected:** skills, agents, rules, commands, outputStyles (standalone only, not plugin-provided)

**Push to undo stack?** NO
**External dependencies:** The element file must exist on disk at `elementPath`
**Side effects:** Deletes the file from the agent's `.claude/` directory

**Dependency edge cases:**
- Element removal is destructive (file deletion). Without being on the undo stack, there is no way to restore the element.
- If a user removes a skill, then undoes an unrelated field edit, the removed skill stays removed. This is expected but could be confusing.

**RISK: MEDIUM**
**RECOMMENDATION:** Element removal should ideally push a complex undo entry. The `reverseBody` could include the element content for restoration, or a backup path. However, since the file is deleted from disk, a true undo would require backing up the file content before deletion. This is a significant implementation effort.

Minimum viable fix: Show a warning before removal that says "This action cannot be undone."

#### B7. MCP Server Removal (Config Tab → McpTab)

**Location:** `McpTab.tsx` → delegates to `ExpandableElementCard` with `onRemoved`

**Push to undo stack?** NO
**External dependencies:** MCP server config in `.claude/settings.local.json`
**Side effects:** Removes the MCP server entry from the agent's local settings

**RISK: MEDIUM** (same as B6)
**RECOMMENDATION:** Same as B6. MCP removal should either be undoable (complex entry) or warn that it cannot be undone.

#### B8. Auto-Continue Toggle

**Location:** `AgentProfilePanel.tsx` lines 138-154 → `toggleAutoContinue()`

**Push to undo stack?** NO
**External dependencies:** Agent must exist

**RISK: LOW**
**RECOMMENDATION:** Consider adding to undo stack as a simple `preferences.autoContinue` field edit. Low priority since it's a single toggle.

#### B9. Avatar Change

**Location:** `AgentProfile.tsx` via `AvatarPicker` → calls `updateField('avatar', newUrl)`

**Push to undo stack?** YES (via `updateField`)
**External dependencies:** The avatar image URL/path must still be accessible

**RISK: LOW**
**RECOMMENDATION:** No action needed. Avatar URLs are typically stable (either local paths or data URIs).

---

### CATEGORY C: Cross-Cutting Dependency Risks

#### C1. Agent Deletion While Panel Open

If the agent is deleted (via Danger Zone → Delete Agent) while undo entries exist, all subsequent undo/redo operations would fail silently (PATCH returns 404).

**Current behavior:** Error logged to console, user not informed.
**RECOMMENDATION:** When the agent fetch returns 404 during an undo/redo, show a toast: "Agent was deleted. Undo history cleared." and reset both stacks.

#### C2. Multiple Panels / Tabs Editing Same Agent

If two browser tabs or panels edit the same agent, undo/redo in one tab could overwrite changes made in the other.

**Current behavior:** No guard. Last write wins.
**RECOMMENDATION:** LOW PRIORITY for Phase 1 (localhost-only, single user). For Phase 2, consider optimistic locking (ETag or version field on agent).

#### C3. Server Restart / Agent Registry Reset

If AI Maestro restarts, the agent registry is reloaded from disk. Any in-flight debounced saves may be lost. The undo stack (in-memory only) is preserved in the browser, but the server state may have changed.

**Current behavior:** Undo would send the old value, which may or may not match current server state.
**RECOMMENDATION:** LOW PRIORITY. The debounce is only 300ms, so data loss is minimal. For robustness, the undo/redo hook could fetch the current server value before applying the undo and compare with `entry.newValue` to detect staleness.

---

## Priority Matrix

## Overview Tab — External Dependency Guards (pre-undo validation)

| Undo Action | Dependency | Check | User Prompt |
|---|---|---|---|
| Undo title change (restore role-plugin) | `ai-maestro-plugins` marketplace | `GET /api/settings/marketplaces` | "Role-plugin marketplace was removed. Reinstall or cancel?" |
| Undo team leave (rejoin team) | The team | `GET /api/teams/{id}` | "Team was deleted. Restore team or cancel?" |

Implement as pre-restore validators in `lib/config-transaction.ts` → `executeRestore()`, matching the marketplace-plugin pattern.

---

| ID | Operation | Risk | Has Guard? | Action Needed |
|----|-----------|------|:----------:|---------------|
| B2 | Role-Plugin Switch | HIGH | NO | Clear undo stack or push complex entry |
| B1 | Title Change (MANAGER/COS) | MEDIUM | NO | Clear `programArgs` entries from stack |
| B5 | Plugin Uninstall | MEDIUM | PARTIAL | Add to stack or clear element entries |
| B6 | Element Removal | MEDIUM | NO | Add "cannot be undone" warning or add to stack |
| B7 | MCP Server Removal | MEDIUM | NO | Same as B6 |
| C1 | Agent Deletion | MEDIUM | NO | Show toast on 404 during undo |
| A1 | Simple Field (agent deleted) | LOW | NO | Toast on 404 |
| B4 | Plugin Enable/Disable | LOW | NO | Optional: add to stack |
| B8 | Auto-Continue Toggle | LOW | NO | Optional: add to stack |
| C2 | Concurrent Edits | LOW | NO | Phase 2 concern |
| C3 | Server Restart | LOW | NO | Phase 2 concern |

---

## Recommended Implementation Order

1. **B2 (Role-Plugin Switch)** — Highest risk. When `handleSwitchPlugin()` completes, call a new `clearStack()` method on the undo/redo hook. This prevents stale `programArgs` entries from creating broken configurations.

2. **B1 (Title Change)** — After `onTitleChanged()` fires, clear the undo/redo stacks. Title changes fundamentally alter the agent's configuration and invalidate previous undo entries.

3. **C1 + A1 (Agent Deletion / 404 handling)** — In `executeEntry()`, check the fetch response status. If 404, show `window.alert()` and clear both stacks.

4. **B6/B7 (Element/MCP Removal)** — Add "This cannot be undone" confirmation text to the existing confirm dialog in `ExpandableElementCard`.

5. **B5 (Plugin Uninstall)** — Add "This cannot be undone" warning to the uninstall confirmation in `PluginsTab.tsx`.

---

## Proposed Hook API Addition

```typescript
// Add to useAgentUndoRedo:
/** Clear both stacks — call after stack-invalidating operations (title change, role-plugin switch) */
const clearStacks = useCallback(() => {
  undoStackRef.current = []
  redoStackRef.current = []
  setUndoCount(0)
  setRedoCount(0)
}, [])
```

This `clearStacks()` would be exposed in the `UseAgentUndoRedoReturn` interface and called by `AgentProfilePanel` after title changes and role-plugin switches.
