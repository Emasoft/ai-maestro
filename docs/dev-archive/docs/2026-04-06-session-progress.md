# Session Progress — 2026-04-06

## SCEN-009 Status: PAUSED at Phase 2 (S015)

SCEN-009 was paused after the MANAGER agent was created and given the project task. The MANAGER successfully created team `jsonl-viewer-swift` with auto-COS `cos-jsonl-viewer-swift`, but got blocked creating ARCHITECT/MEMBER agents due to G03-OVERLAP (fixed during test). Server restart interrupted the MANAGER's in-flight API calls. Cleanup was performed via state-wipe restore + folder deletion.

### To Resume SCEN-009
1. State was fully restored to pre-test baseline (6 config files verified)
2. All test tmux sessions killed, all test folders deleted
3. Rebuild needed: `yarn build && pm2 restart ai-maestro`
4. Start fresh from Phase 1 (S007) — create MANAGER agent, assign title, send task
5. The G03-OVERLAP fix and orphan redesign are now deployed, so the MANAGER should succeed

### Key Agent/Team IDs from aborted run (no longer valid — cleaned up)
- MANAGER: `7ca907a4-ebcb-42bf-83a1-6026ed480412` (scen-mgr-jsonl) — DELETED
- Team: `73e02a4f-c8d7-4c5e-900a-c1466d344e8c` (jsonl-viewer-swift) — DELETED
- COS: `96b68e59-5713-4612-a42d-06bf86674d36` (cos-jsonl-viewer-swift) — DELETED
- State backup: `state-backups/manager-driven-team_20260406T011831/` — RESTORED

## Major Changes This Session

### 1. Orphan Auto-Registration Killed (ARCHITECTURAL)
- **Deleted**: `createOrphanAgent()` function + orphan creation loop in `listAgents()`
- **Added**: `UnregisteredSession` struct — lightweight, zero-cost, not stored in registry
- **Result**: No more subconscious leak (was 45+ processes), no registry pollution, no phantom G03-OVERLAP claims
- **Files**: `services/agents-core-service.ts`

### 2. Session History (`lib/session-history.ts`) — NEW FILE
- Persistent append-only record: `~/.aimaestro/session-history.json`
- Maps tmux session names to full agent context: id, name, label, program, programArgs, workingDirectory, governanceTitle, teamId, teamName, rolePlugin
- Survives agent deletion — orphan sessions display original agent info
- Written on every session creation (sessions-service.ts)
- Read by unregistered session collector for sidebar enrichment

### 3. Dead Session Cards in Sidebar
- Unregistered tmux sessions appear as red-tinted "Dead Sessions" cards at bottom of agent list
- Each card shows: original agent name, client, working directory (from session history)
- Two buttons: Kill (trash icon → POST /api/sessions/{id}/kill), Revive (refresh → POST /api/agents with _prefix)
- **New endpoint**: `POST /api/sessions/[id]/kill` — kills tmux session by name
- **Files**: `components/AgentList.tsx`, `hooks/useAgents.ts`, `app/page.tsx`, `types/agent.ts`

### 4. Tmux Session Naming Fixed
- `sessions-service.ts:597` — changed from `${agentId}@${selfHostId}` to `normalizedName` (agent name)
- Fixes: kill on delete, terminal header readability, auto-discovery matching
- Session name now matches what `computeSessionName()` and `killAgentSessions()` expect

### 5. G03-ENFORCE — Working Directory Hardened
- Unless `allowExternalFolder=true` (wizard "Browse existing folder" only), all workDirs forced to `~/agents/<name>/`
- No agent can appear outside `~/agents/` by accident, API misuse, or auto-registration
- G03-OVERLAP now skips agents with BLOCKED_EXACT/BLOCKED_TREE workDirs (e.g. `/`, `$HOME`, `cwd`)
- **Files**: `services/element-management-service.ts`

### 6. Scenario Rules Updated
- Cleanup MUST use UI Delete button (kills tmux + registry + folder) BEFORE restoring config files
- Never restore `registry.json` over live tmux sessions — creates orphans
- **File**: `tests/scenarios/SCENARIOS_TESTS_RULES.md`

### 7. Other Fixes (from earlier in session)
- **BUG-018 fix**: `getAgentBySession()` + `listAgents()` UUID@host matching (partially superseded by orphan removal)
- **BUG-019 fix**: Wizard error display — keep `isCreating=true` on error so error UI stays visible
- **BUG-020 fix**: "Also delete agent folder" checkbox in DeleteAgentDialog + `?deleteFolder=true` API param
- **ChangeClient**: New function in EMS for switching agent AI client
- **AuthContext**: Optional param added to all 17 Change* functions (Phase 1: no enforcement)
- **agent-plugin.sh**: Deprecated with notice pointing to API
- **scripts/claude-hooks/**: Deleted (hooks provided by ai-maestro-plugin v2.4.0+)
- **Dev-path hooks**: Removed 9 hardcoded entries from `~/.claude/settings.json`

## Commits This Session (feature/team-governance)
```
e3b8aaae feat: store governance title, team, and role-plugin in session history
5405eb1b feat: dead session cards in sidebar with kill/revive buttons
ba15cd82 feat: session-agent pairing history for orphan identification
ba04fb0f fix: tmux sessions use agent name, not UUID@host
49fddbe6 fix: kill orphan auto-registration, enforce ~/agents/ directory
fc459802 docs: SCEN-009, updated scenario rules, SCEN-006 report
63dc4f3c chore: remove scripts/claude-hooks/ — hooks provided by plugin
bf9eff21 fix: bugs, authContext, ChangeClient, hook cleanup, deleteFolder
bdf10aa8 feat: dynamic plugin choice — skip step when 0-1 compatible plugins
```

## Pending Work
- **SCEN-009**: Resume from Phase 1 (fresh start with all fixes deployed)
- **SCEN-007**: Mixed Claude+Codex scenario — not started
- **BUG-018**: Fully superseded by orphan removal — no more auto-registration
- **Merge FirstAgentWizard into main wizard**: Still pending
- **ISSUE-003**: Replace `window.confirm()` with React modal for sidebar agent delete
