# Orphan Redesign: Unregistered Sessions as "Potential Agents"

## Problem

Auto-discovery in `listAgents()` creates full registry entries for every unrecognized tmux session. Each entry:
- Gets a UUID, name, tags, deployment metadata
- Triggers subconscious timers (memory indexing, consolidation)
- Appears as a real agent in the sidebar
- Claims a working directory (often $HOME or cwd), blocking G03-OVERLAP for all new agents
- Accumulates on every poll cycle if the tmux session persists

Result: 45+ subconscious processes, phantom directory claims, resource leak.

## New Design

### Core Principle

**Unrecognized tmux sessions are NOT agents.** They are "potential agents" — displayed in the UI as a suggestion, but consuming zero resources until the user explicitly adopts them.

### Data Model

```typescript
// NEW: lightweight struct, NOT stored in registry.json
interface UnregisteredSession {
  tmuxSessionName: string
  workingDirectory: string
  createdAt: string
  windows: number
  paneCommand?: string
  programRunning?: boolean
}
```

No UUID. No subconscious. No registry entry. No working directory claim.

### Where They Live

- **In memory only** — computed on each `listAgents()` call
- Returned in the API response as a separate field: `{ agents: [...], unregisteredSessions: [...] }`
- Never written to `registry.json`
- Never passed to subconscious

### UI Treatment

- Shown in sidebar under a collapsible "Unregistered Sessions" section (gray, dimmed)
- Each entry shows: tmux session name, working directory, pane command
- Clicking one opens a dialog: "This tmux session is not linked to any agent. Would you like to create an agent from it?"
  - **Create Agent**: Opens the wizard pre-filled with session name and working directory
  - **Link to Existing**: Dropdown of existing agents to link the session to
  - **Ignore**: Hides the session (persisted in localStorage, not registry)
- No profile panel, no terminal view, no subconscious — until adopted

### Changes Required

#### 1. `services/agents-core-service.ts` — `listAgents()`

Remove:
- `createOrphanAgent()` function
- The orphan creation loop (lines ~542-589)
- `saveAgents([...agents, ...newOrphanAgents])` — registry never modified by discovery

Add:
- Collect unmatched sessions into `unregisteredSessions: UnregisteredSession[]`
- Return them alongside `agents` in the response

#### 2. `app/api/sessions/route.ts` or `app/api/agents/route.ts`

- Include `unregisteredSessions` in the API response
- Frontend reads both arrays

#### 3. `components/SessionList.tsx` (sidebar)

- Render `unregisteredSessions` in a separate section
- Gray/dimmed styling, no status badge, no drag-and-drop
- Click → adoption dialog

#### 4. New component: `AdoptSessionDialog.tsx`

- "Create Agent" → calls wizard with pre-filled name + workDir
- "Link to Existing" → calls `linkSession(agentId, sessionName, workDir)`
- "Ignore" → stores session name in localStorage ignore list

#### 5. Subconscious service

- Only start timers for agents in the registry (already the case, but verify)
- Add guard: `if (agent.metadata?.autoRegistered) return` — but with the new design, autoRegistered agents won't exist

#### 6. G03-OVERLAP

- Remove the workaround for BLOCKED_EXACT/BLOCKED_TREE in overlap check
- Orphans no longer claim directories, so no phantom claims

### Migration

Existing auto-registered agents in the registry (from before this change):
- On startup, scan for agents with `metadata.autoRegistered: true`
- Convert them back to unregistered sessions (remove from registry, keep tmux session)
- Or: leave them as-is but mark them for user review in the sidebar

### What This Fixes

| Issue | Before | After |
|-------|--------|-------|
| Subconscious leak | Every orphan spawns timers | Zero — no registry entry |
| G03-OVERLAP blocking | Orphans claim $HOME, / | Zero — no directory claim |
| BUG-018 duplicates | UUID sessions create orphans | Zero — sessions are just listed |
| Resource usage | N orphans × subconscious cost | Zero until user adopts |
| Registry pollution | Registry grows on every poll | Registry only has real agents |
