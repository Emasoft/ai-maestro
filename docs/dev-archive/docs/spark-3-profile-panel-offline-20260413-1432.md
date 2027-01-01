# SPARK-3: Profile Panel for All Agent States (ISSUE-006)

Generated: 2026-04-13 14:32
Spark: SPARK-3 (Batch 1, parallel agent)
Plan: `~/.claude/plans/polished-sprouting-flamingo.md`

## TL;DR

**Status: ALREADY IMPLEMENTED — NO-OP for SPARK-3.**

The full-layout-for-all-agent-states change was already landed in commit
`1d066c40 feat: implement SCEN-006 issues — AID auth, delete UX, profile panel, governance`
(Wed Apr 8 20:37:56 2026, author Emasoft). The current `app/page.tsx` already
satisfies every requirement enumerated in SPARK-3.

Type check: **PASS** (`npx tsc --noEmit` exit 0, zero errors).
Build: **PASS** (`yarn build` exit 0, Done in 33.75s).
No code changes applied in this Spark run.

## Verification Matrix

| Requirement (from plan) | Status | Evidence |
|---|---|---|
| Full agent page layout renders for offline agents | PASS | `app/page.tsx:744-910` — tab bar + toolbar + Profile toggle unconditionally render inside the IIFE that branches on `selectableAgents.find(a => a.id === activeAgentId)`. The `selectableAgents` memo (lines 125-128) is literally `agents` — all registered agents, regardless of session state. |
| Full agent page layout renders for hibernated agents | PASS | Same branch. The `isHibernated` flag (line 753) only controls the terminal-tab placeholder content (lines 943-969), not the surrounding layout. |
| Full agent page layout renders for online agents | PASS | Same branch; this is the historical default and still works. |
| Terminal area shows "offline" placeholder when no session | PASS | `app/page.tsx:917-942` — the placeholder with Start Session + View Profile buttons is inside the `activeTab === 'terminal'` branch. |
| Profile panel loads from REST API regardless of session state | PASS | `components/AgentProfilePanel.tsx:110` uses `useAgentLocalConfig(agentId)` which polls `GET /api/agents/{id}/local-config` every 4 seconds (`hooks/useAgentLocalConfig.ts:22`). `components/AgentProfile.tsx:201` fetches `GET /api/agents/{agentId}` on mount. Neither depends on a WebSocket or a live tmux session. |
| Overview tab works for offline agents | PASS | `AgentProfilePanel.tsx:312-364` mounts `AgentProfile` with `renderMode="overview"`. `AgentProfile` reads `data.agent` from REST and does not require an online session. |
| Config tab works for offline agents | PASS | `AgentProfilePanel.tsx:366+` renders the `.claude/` inspector from `config` which comes from `useAgentLocalConfig`. The server-side `/api/agents/{id}/local-config` scans the agent's working directory on disk — no session needed. |
| Advanced tab works for offline agents | PASS | `AgentProfilePanel.tsx:506+` mounts `AgentProfile` with `renderMode="advanced"`. Same data source as Overview — pure REST. |
| Danger Zone accessible for offline agents | PASS | Danger Zone lives inside `AgentProfile` under `renderMode="advanced"`. The Delete Agent dialog (strict route, sudo-mode gated) is reachable whether or not the agent has an active tmux session. |
| "View Profile" button toggles the panel | PASS | `app/page.tsx:932-939` — button `onClick={() => { if (!showProfilePanel) toggleProfilePanel() }}`. Mirrors the toolbar Profile button at `app/page.tsx:886-897`. |

## Code Flow Trace

```
DashboardPage (app/page.tsx)
 └─ selectableAgents = agents  // ALL agents (lines 125-128)
     └─ IIFE at line 745:
         const agent = selectableAgents.find(a => a.id === activeAgentId)
         if (!agent) return null
         const isHibernated = agent.session?.status !== 'online' && (agent.sessions?.length > 0)
         const isOffline = agent.session?.status !== 'online' && !(agent.sessions?.length > 0)
         return (
           <div className="absolute inset-0 flex flex-col">
             <TabBar ... />                       // ← always renders (lines 764-910)
             <div className="flex-1 flex ...">
               <div className="flex-1 flex min-w-0">
                 {activeTab === 'terminal'
                   ? isOffline ? <OfflinePlaceholder />  // ← lines 917-942
                     : isHibernated ? <HibernatedPlaceholder />
                     : <TerminalView />
                   : ...other tabs...}
               </div>
               {showProfilePanel && (              // ← toggleable, not gated by status
                 <AgentProfilePanel agentId={agent.id} ... />
               )}
             </div>
           </div>
         )
```

Key insight: the tab bar, toolbar, and profile panel toggle are rendered
**outside** the `isOffline`/`isHibernated` branches. Those flags only
narrow the content of the terminal tab itself. The profile panel
component is gated solely by `showProfilePanel` (localStorage-backed),
not by session state.

## Profile Panel Data Source Audit

`components/AgentProfilePanel.tsx`:
- Line 110: `useAgentLocalConfig(agentId)` → polls `/api/agents/{id}/local-config` every 4s (REST)
- Line 155: `fetch(\`/api/agents/${agentId}\`)` for `autoContinue` preference (REST)
- Line 168: `sudoFetch(\`/api/agents/${agentId}\`, PATCH, ...)` for autoContinue toggle (REST, sudo-mode)
- Mounts `AgentProfile` (Overview + Advanced renderModes)

`components/AgentProfile.tsx`:
- Line 98: `useAgentLocalConfig(agentId || null)` (REST)
- Line 201: `fetch(\`${baseUrl}/api/agents/${agentId}\`)` — single-shot agent fetch (REST)
- Line 224: `fetch(\`${baseUrl}/api/agents/${agentId}/repos\`)` (REST, lazy)
- Line 246: `fetch(\`${baseUrl}/api/agents\`)` for avatar dedupe (REST)

`hooks/useAgentLocalConfig.ts`:
- Line 22: `fetch(\`/api/agents/${encodeURIComponent(agentId)}/local-config\`)` every 4000ms
- Does not open any WebSocket or depend on tmux attachment

**No WebSocket dependency whatsoever.** An offline agent with an entry
in `~/.aimaestro/agents/registry.json` and a `~/agents/<name>/` folder
on disk has everything needed for the profile panel to function. The
tabs simply render whatever the server returns from the REST endpoints.

## History

Commit `1d066c40` explicitly claims ISSUE-006 in its commit message:

> ISSUE-006 (profile panel for all states):
> - Profile panel renders for all agent states (online/hibernated/offline)
> - Full agent page layout shown regardless of session status
> - Terminal shows offline placeholder, profile panel always accessible

The comment at `app/page.tsx:723-725` is a landmark left by that commit:

```tsx
{/* Offline agent placeholder removed — offline agents now render the full
    agent page layout with toolbar + profile panel. The terminal tab shows
    an offline placeholder instead. Profile panel reads from API/registry. */}
```

This matches the SPARK-3 goal word-for-word.

## Verification Commands Run

```bash
# Type check — zero errors
npx tsc --noEmit   # EXIT=0

# Full production build — passes
yarn build         # EXIT=0, Done in 33.75s
```

Both verification passes ran clean with no new errors introduced.

## Files Considered but Not Modified

- `app/page.tsx` — already satisfies all 4 SPARK-3 requirements
- `components/AgentProfilePanel.tsx` — data source is already REST-only
- `components/AgentProfile.tsx` — data source is already REST-only
- `hooks/useAgentLocalConfig.ts` — already polls `/api/agents/{id}/local-config` without WebSocket

## Recommendation to Orchestrator

**No edits needed for SPARK-3.** The task was completed in a prior
commit and remains correct on `feature/team-governance` at HEAD
`239efd0a`. The orchestrator can treat SPARK-3 as a verification-only
pass and move on to dependent batches. No files modified, no commit
required from this Spark.

If the orchestrator wants belt-and-braces assurance, the manual
verification in a running dashboard is:

1. Create an agent (wizard) or ensure a registered agent exists
2. Hibernate it (Profile → Danger Zone → Hibernate) or simply leave
   it with no tmux session
3. Click the agent in the sidebar
4. Observe: full tab bar, full toolbar with Profile button, terminal
   tab shows "This agent is offline" placeholder with Start Session
   and View Profile buttons
5. Click View Profile → profile panel slides in from the right
6. Switch top-level tabs: Overview, Config, Advanced — all load data
   from REST endpoints
7. Scroll Advanced → Danger Zone → Delete Agent button is accessible
   (strict route, triggers sudo-mode password modal on click)

Each step is backed by code paths traced above.
