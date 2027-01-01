# Backward Compatibility Assessment: feature/team-governance -> main

**Date**: 2026-03-30
**Branch**: `feature/team-governance`
**Target**: `main`
**Scope**: ~3114 files changed, 8.4M insertions, ~7K deletions

---

## 1. Type/Interface Breaking Changes

### 1.1 TeamType narrowed from `'open' | 'closed'` to `'closed'`
- **File**: `types/team.ts`
- **Classification**: **BREAKING** (TypeScript compilation)
- **Impact**: Any code that creates a team with `type: 'open'` will get a TypeScript error. At runtime, `loadTeams()` auto-migrates teams to `type: 'closed'` and the migration in `group-registry.ts` converts open teams to groups.
- **Mitigation present**: Yes -- `lib/team-registry.ts:loadTeams()` has convergent migration that rewrites `type !== 'closed'` to `'closed'`. `lib/group-registry.ts:migrateOpenTeamsToGroups()` converts open teams to groups. The `TeamType` re-export in `types/governance.ts` preserves the name.
- **Residual risk**: External tools or scripts that POST to `/api/teams` with `type: 'open'` will succeed (the field is ignored), but may confuse users expecting open-team behavior.

### 1.2 AgentRole expanded from 3 to 7 values
- **File**: `types/agent.ts`
- **Change**: `'manager' | 'chief-of-staff' | 'member'` -> `'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous'`
- **Classification**: **BEHAVIORAL** (additive but with default change)
- **Impact**: Existing code using exhaustive switches on `AgentRole` will miss the 4 new values. TypeScript will catch this at compile time. At runtime, existing agents without a `role` field will default to `'autonomous'` (was `'member'`).
- **Residual risk**: The default role changed from `'member'` to `'autonomous'`. Any logic that assumes unset agents are members will behave differently. The `useGovernance` hook returns `'autonomous'` for agents not in any team (was `'member'`).

### 1.3 AgentSessionStatus renamed to LiveAgentSessionStatus
- **File**: `types/agent.ts`
- **Classification**: **SAFE** (deprecated alias preserved)
- **Impact**: `AgentSessionStatus` is now a type alias for `LiveAgentSessionStatus`. Both names work. New fields added (`paneCommand`, `programRunning`).
- **Mitigation present**: `export type AgentSessionStatus = LiveAgentSessionStatus` exists.

### 1.4 Agent.metadata changed from `Record<string, any>` to `AgentMetadata`
- **File**: `types/agent.ts`
- **Classification**: **BREAKING** (TypeScript compilation, minor)
- **Impact**: Code that sets arbitrary top-level keys on `metadata` may get type errors because `AgentMetadata` has a typed `amp?` key plus an index signature `[key: string]: unknown`. The `any` -> `unknown` change means existing code accessing `metadata.someKey.nested` needs type narrowing.
- **Mitigation**: Index signature `[key: string]: unknown` preserves assignment. Only reading needs casts.

### 1.5 Team.type changed from optional to required
- **File**: `types/team.ts`
- **Change**: `type?: TeamType` -> `type: TeamType`
- **Classification**: **BREAKING** (TypeScript compilation)
- **Impact**: Code creating `Team` objects without a `type` field will fail compilation. At runtime, `loadTeams()` migration fills the field.

### 1.6 Team interface gained new required-at-runtime fields
- **File**: `types/team.ts`
- **New fields**: `orchestratorId`, `kanbanConfig`, `githubProject`, `agentHostMap`
- **Classification**: **SAFE** (all optional `?`)

### 1.7 TaskStatus changed from union to `string`
- **File**: `types/task.ts`
- **Change**: `'backlog' | 'pending' | 'in_progress' | 'review' | 'completed'` -> `string`
- **Classification**: **BEHAVIORAL**
- **Impact**: Compile-time type safety for task statuses is lost. `DEFAULT_STATUSES` constant preserves the original 5 values. Any code that exhaustively pattern-matches TaskStatus will now silently accept any string.

### 1.8 Task interface gained many new optional fields
- **File**: `types/task.ts`
- **New fields**: `labels`, `taskType`, `externalRef`, `externalProjectRef`, `previousStatus`, `acceptanceCriteria`, `handoffDoc`, `prUrl`, `reviewResult`
- **Classification**: **SAFE** (all optional)

### 1.9 Meeting interface gained optional `groupId`
- **File**: `types/team.ts`
- **Classification**: **SAFE** (optional field)

### 1.10 RESTORE_MEETING action changed: `teamId` property removed
- **File**: `types/team.ts`
- **Change**: `{ type: 'RESTORE_MEETING'; meeting: Meeting; teamId: string | null }` -> `{ type: 'RESTORE_MEETING'; meeting: Meeting }`
- **Classification**: **BREAKING** (TypeScript compilation)
- **Impact**: Any code dispatching `RESTORE_MEETING` with a `teamId` parameter will fail compilation. The `teamId` is now read from `meeting.teamId` directly.

### 1.11 CreateAgentRequest.role default changed
- **File**: `types/agent.ts`
- **Change**: Comment says default `'member'` -> `'autonomous'`
- **Classification**: **BEHAVIORAL**
- **Impact**: New agents created without explicit role get `'autonomous'` instead of `'member'`. This means they are not part of any team by default.

### 1.12 ServiceResult extracted to separate type file
- **Files**: `types/service.ts` (new), `services/teams-service.ts`, `services/messages-service.ts`
- **Change**: `ServiceResult<T>` moved from inline definition to `@/types/service`
- **Classification**: **BREAKING** (import path change)
- **Impact**: Any code importing `ServiceResult` from `services/teams-service` or `services/messages-service` will need to update the import path. The old files no longer export it.

### 1.13 createNewTeam changed from sync to async
- **File**: `services/teams-service.ts`
- **Change**: `createNewTeam(params)` returns `Promise<ServiceResult<...>>` instead of `ServiceResult<...>`
- **Classification**: **BREAKING** (runtime)
- **Impact**: Callers not awaiting the result will get a Promise object instead of the data. TypeScript will catch this at compile time for typed code.

### 1.14 updateTeamById changed from sync to async
- **File**: `services/teams-service.ts`
- **Classification**: **BREAKING** (runtime, same as 1.13)

---

## 2. API Breaking Changes

### 2.1 Undo/Redo API endpoints DELETED
- **Endpoints removed**:
  - `POST /api/config/undo`
  - `POST /api/config/redo`
  - `GET /api/config/undo-status`
- **Classification**: **BREAKING**
- **Impact**: Any client polling these endpoints will get 404. No migration path -- feature is removed entirely.
- **Mitigation**: No dangling imports found in the codebase (confirmed via grep).

### 2.2 POST /api/teams now requires auth headers for agent-initiated requests
- **File**: `app/api/teams/route.ts`
- **Change**: Adds `authenticateAgent()` check on `Authorization` and `X-Agent-Id` headers
- **Classification**: **BEHAVIORAL**
- **Impact**: Agent-to-API calls without proper headers still work (returns `agentId: undefined` = system owner). But agent calls with malformed headers will now get 401.

### 2.3 POST /api/teams now returns `needsChiefOfStaff` in response
- **Classification**: **SAFE** (additive field)

### 2.4 POST /api/teams body handling: field whitelist applied
- **Change**: Only `name, description, agentIds, type, chiefOfStaffId` are extracted from body
- **Classification**: **BEHAVIORAL**
- **Impact**: Previously, extra fields in the body might have been passed through. Now they are silently dropped.

### 2.5 Team update endpoint now enforces governance rules
- **File**: `app/api/teams/[id]/route.ts`
- **Change**: `validateTeamMutation()` is called, enforcing single-team membership, COS invariants, name validation
- **Classification**: **BEHAVIORAL** (may reject previously valid requests)
- **Impact**: Requests to add an agent to multiple teams will now fail with 409. Requests to remove COS from agentIds will fail with 400. Team names now have min/max length requirements.

### 2.6 New governance endpoints added (additive)
- `GET/POST /api/governance` (base)
- `POST /api/governance/manager`
- `POST /api/governance/password`
- `GET /api/governance/reachable`
- `GET/POST /api/governance/trust`
- `DELETE /api/governance/trust/[hostId]`
- `GET/POST /api/governance/transfers`
- `POST /api/governance/transfers/[id]/resolve`
- **Classification**: **SAFE** (new endpoints)

### 2.7 POST /api/teams/create-with-project (new endpoint)
- **Classification**: **SAFE** (new)

### 2.8 Groups API (new, all additive)
- `GET/POST /api/groups`
- `GET/PUT/DELETE /api/groups/[id]`
- `POST /api/groups/[id]/subscribe`
- `POST /api/groups/[id]/unsubscribe`
- `POST /api/groups/[id]/notify`
- **Classification**: **SAFE** (new)

### 2.9 Team kanban config endpoint (new)
- `GET/PUT /api/teams/[id]/kanban-config`
- **Classification**: **SAFE** (new)

### 2.10 Agent local-config and remove-element endpoints (new)
- `GET /api/agents/[id]/local-config`
- `POST /api/agents/[id]/local-plugins`
- `DELETE /api/agents/[id]/remove-element`
- **Classification**: **SAFE** (new)

### 2.11 Role-plugin install/sync-defaults endpoints (new)
- `POST /api/agents/role-plugins/install`
- `POST /api/agents/role-plugins/sync-defaults`
- **Classification**: **SAFE** (new)

### 2.12 Headless router changes: many new routes, behavioral changes
- **File**: `services/headless-router.ts`
- **Change**: `readJsonBody()` returns `null` for empty bodies (was `{}`), `sendServiceResult()` now prioritizes `result.error` over `result.data`
- **Classification**: **BEHAVIORAL**
- **Impact**: Routes that expected `{}` for bodyless requests now get `null`. Error responses that previously had both `.error` and `.data` will now only surface the error.

### 2.13 saveTeams() changed from returning boolean to throwing on failure
- **File**: `lib/team-registry.ts`
- **Change**: `saveTeams()` now returns `void` and throws on write failure (was `boolean`)
- **Classification**: **BREAKING** (callers checking return value)
- **Impact**: Any code checking `if (!saveTeams(teams))` will always get falsy (undefined is falsy, so the error path triggers incorrectly). Actually: `void` is `undefined` which is falsy, so existing `if (!saveTeams(teams))` patterns would ALWAYS trigger the error path even on success. This is a subtle but real bug if any caller checked the return value.

---

## 3. Configuration File Changes

### 3.1 governance.json (new file)
- **Path**: `~/.aimaestro/governance.json`
- **Classification**: **SAFE** (created on first access with defaults)
- **Impact**: First load auto-creates with `DEFAULT_GOVERNANCE_CONFIG`. No password, no manager.

### 3.2 teams.json in-place migration
- **Change**: `loadTeams()` auto-sets `type: 'closed'` on all teams
- **Classification**: **BEHAVIORAL**
- **Impact**: After first load, teams.json is rewritten. Old `type: 'open'` values are overwritten to `'closed'`. This is a ONE-WAY migration with no rollback.

### 3.3 groups.json (new file, created by migration)
- **Path**: `~/.aimaestro/teams/groups.json`
- **Classification**: **BEHAVIORAL**
- **Impact**: Created by `migrateOpenTeamsToGroups()` on first load. Open teams are moved here as groups.

### 3.4 .groups-migrated marker file
- **Path**: `~/.aimaestro/teams/.groups-migrated`
- **Classification**: **SAFE** (sentinel file)

### 3.5 transfers.json (new file)
- **Path**: `~/.aimaestro/teams/transfers.json` (assumed, from transfer-registry)
- **Classification**: **SAFE** (created on first transfer)

### 3.6 Plugin submodule removed
- **Change**: `.gitmodules` deleted, `plugin/` directory removed
- **Classification**: **BREAKING** (for development workflow)
- **Impact**: `git submodule update --init` will no longer find the `plugin` submodule. Development setups that relied on `plugin/plugins/ai-maestro/scripts/` path will break. Install scripts now look for `scripts/` directly in the project root.

---

## 4. Plugin Ecosystem Changes

### 4.1 Marketplace repo changed from `23blocks-OS` to `Emasoft`
- **File**: `lib/ecosystem-constants.ts`, `scripts/ecosystem-config.sh`
- **Change**: `MARKETPLACE_REPO = 'Emasoft/ai-maestro-plugins'` (was `23blocks-OS/ai-maestro-plugins`)
- **Classification**: **BREAKING** (existing plugin installations)
- **Impact**: `claude plugin marketplace update` will try to pull from the new org. Existing installations that have `23blocks-OS/ai-maestro-plugins` cached may fail or create duplicate entries. The migration from old marketplace name is handled in some places but not guaranteed for all installations.

### 4.2 Plugin installation mechanism changed
- **File**: `services/role-plugin-service.ts`
- **Change**: Predefined role-plugins now installed via `claude plugin install <name> ai-maestro-plugins --scope local` instead of git clone
- **Classification**: **BEHAVIORAL**
- **Impact**: Requires Claude CLI to be available. Install will fail if `claude` is not on PATH. Previous git-clone approach worked without Claude CLI.

### 4.3 Submodule removed in favor of marketplace
- **Change**: `plugin/` submodule (from `23blocks-OS/ai-maestro-plugins`) is deleted
- **Classification**: **BREAKING** (development workflow)
- **Impact**: Scripts that referenced `plugin/plugins/ai-maestro/scripts/` will fail. The `install-messaging.sh` script was updated to look at `$SCRIPT_DIR/scripts/` instead.

### 4.4 Local marketplace name changed
- **Change**: `LOCAL_MARKETPLACE_NAME = 'ai-maestro-local-agents-marketplace'` (was `ai-maestro-local-roles-marketplace` per MEMORY.md)
- **Classification**: **BEHAVIORAL**
- **Impact**: Existing locally installed role-plugins under the old marketplace key (`pluginName@ai-maestro-local-roles-marketplace`) may not be recognized under the new key. The CLAUDE.md mentions auto-migration from old names, but the code needs verification.

### 4.5 Plugin builder now looks for build script in marketplace cache
- **File**: `services/plugin-builder-service.ts`
- **Change**: `BUILD_SCRIPT` changed from `plugin/build-plugin.sh` to `~/.claude/plugins/marketplaces/ai-maestro-plugins/build-plugin.sh`
- **Classification**: **BREAKING** (plugin builder)
- **Impact**: Plugin builder will fail if the marketplace isn't installed to the cache. This was previously always available via the submodule.

---

## 5. Shell Script Changes

### 5.1 ecosystem-config.sh sourcing (graceful fallback)
- **Files**: `install.sh`, `install-messaging.sh`, and all other install scripts
- **Change**: All scripts try to source `scripts/ecosystem-config.sh` with an `if [ -f ... ]` guard
- **Classification**: **SAFE**
- **Impact**: If the file doesn't exist, scripts fall back to hardcoded values (which are now missing since the hardcoded values were replaced with variables from ecosystem-config.sh).
- **Residual risk**: Actually -- several scripts source ecosystem-config.sh and then use variables like `$MARKETPLACE_REPO` that are ONLY defined in that file. If the file doesn't exist, these variables will be empty, causing silent failures in marketplace operations.

### 5.2 install-messaging.sh: no longer uses submodule
- **Change**: Script sources from `$SCRIPT_DIR/scripts/` instead of `$SCRIPT_DIR/plugin/plugins/ai-maestro/scripts/`
- **Classification**: **BEHAVIORAL**
- **Impact**: Re-running install-messaging.sh on an existing installation will work correctly (scripts directory exists). But running it from a stale copy that still has the old directory structure will find the scripts in the new location.

### 5.3 install-messaging.sh: standalone skill installation replaced by plugin install
- **Change**: Instead of copying SKILL.md files to `~/.claude/skills/`, now runs `claude plugin install ai-maestro ai-maestro-plugins --scope user`
- **Classification**: **BEHAVIORAL**
- **Impact**: Existing standalone skills in `~/.claude/skills/agent-messaging/` etc. are NOT cleaned up by the new installer. They will coexist with plugin-provided skills, potentially causing duplicates.

### 5.4 install-agent-cli.sh: changed source directory paths
- **Change**: Looks for scripts in `$SCRIPT_DIR/scripts/` instead of `$SCRIPT_DIR/plugin/plugins/ai-maestro/scripts/`
- **Classification**: **BEHAVIORAL**
- **Impact**: Safe for new installs. Existing installs with the old path layout will use the fallback path search.

---

## 6. Data Migration

### 6.1 Open teams -> Groups migration
- **File**: `lib/group-registry.ts:migrateOpenTeamsToGroups()`
- **Classification**: **BEHAVIORAL** (one-way migration)

**Edge case analysis:**

| Scenario | Handling | Verdict |
|----------|----------|---------|
| teams.json doesn't exist | Writes marker, returns | **SAFE** |
| teams.json is corrupt JSON | Writes marker, returns (won't crash) | **SAFE** but data loss -- corrupt file not repaired |
| Open team has no name | Falls back to `Migrated-Group-<uuid>` | **SAFE** |
| groups.json already exists with conflicting names | Skips groups with matching name (case-insensitive) | **SAFE** |
| Migration runs twice | Marker file prevents re-run; module-level flag prevents within-process | **SAFE** (idempotent) |
| teams.json has undefined type | Treated as open team, migrated | **SAFE** |
| Concurrent loadGroups() calls during migration | **UNSAFE** -- no lock on migration. Two processes could both see no marker, both migrate | **LOW RISK** (uuidv4 makes duplicate groups unlikely to collide, but teams could be removed twice) |

### 6.2 Team type convergent migration
- **File**: `lib/team-registry.ts:loadTeams()`
- All teams silently set to `type: 'closed'` on first load
- **Classification**: **BEHAVIORAL** (irreversible)
- Module-level `migrationDone` flag prevents repeated writes within same process

---

## 7. Removed Features

### 7.1 Undo/Redo system completely removed

**Deleted files:**
- `lib/config-transaction.ts`
- `hooks/SettingsUndoRedoContext.tsx`
- `hooks/useAgentUndoRedo.ts`
- `hooks/useConfigUndoRedo.ts`
- `hooks/useSettingsUndoRedo.ts`
- `hooks/useUndoRedo.ts`
- `app/api/config/undo/route.ts`
- `app/api/config/undo-status/route.ts`
- `app/api/config/redo/route.ts`

**Dangling import check**: CLEAN -- no remaining imports to deleted modules found via grep.

**Classification**: **BREAKING** (feature removal) but **SAFE** (no dangling references)

### 7.2 Open teams feature removed
- All teams are now closed
- Open teams migrated to Groups (different concept, no governance)
- **Classification**: **BEHAVIORAL** (significant feature change)

---

## 8. Governance Model Changes

### 8.1 3 titles -> 7 titles
- **Change**: `'manager' | 'chief-of-staff' | 'member'` -> adds `'architect' | 'orchestrator' | 'integrator' | 'autonomous'`
- **Classification**: **BEHAVIORAL**
- **Impact**: Existing agents with old titles still work (all 3 old values are in the new union). No migration needed for existing title values.

### 8.2 Default role changed from `'member'` to `'autonomous'`
- **Classification**: **BEHAVIORAL**
- **Impact**: Agents not in any team now show as `'autonomous'` instead of `'member'`. The `useGovernance` hook's `agentTitle` computation returns `'autonomous'` for teamless agents. This affects UI badges, messaging permissions, and any logic branching on `agentTitle === 'member'`.

### 8.3 New governance password requirement
- **Classification**: **SAFE** (opt-in)
- **Impact**: Password is not required for existing functionality. It's only required for new governance operations (assign manager, assign COS, create teams via agent API). The web UI can still operate without it for basic operations.

### 8.4 Agent.governanceTitle field (new)
- **Classification**: **SAFE** (optional field)
- **Impact**: Existing agents without this field get their title derived from team membership. The field is only set when explicitly assigned via the governance API.

### 8.5 `GovernanceRole` deprecated in favor of `GovernanceTitle`
- **File**: `types/governance.ts`
- **Classification**: **SAFE** (deprecated alias preserved)
- **Impact**: `GovernanceRole` still works as a type alias.

---

## 9. UI Breaking Changes

### 9.1 Settings sidebar: "Marketplace" label renamed to "Skills Explorer"
- **Classification**: **COSMETIC**

### 9.2 New "Plugins Explorer" tab added to settings
- **ID**: `global-elements`
- **Classification**: **SAFE** (additive)

### 9.3 Settings page now supports URL params (?tab=, ?subtab=, ?marketplace=)
- **Classification**: **SAFE** (additive, backward compatible -- loads 'hosts' by default)

### 9.4 Profile panel: RoleTab changes
- **File**: `components/agent-profile/RoleTab.tsx`
- **Classification**: **BEHAVIORAL** (UI changes to role/title management)

### 9.5 No deep-link/bookmark breakage found
- The base `/settings` URL still works and defaults to `hosts` tab
- Old bookmarks to `/settings` are preserved

---

## 10. Meeting System Changes

### 10.1 Group meetings added
- **File**: `app/team-meeting/page.tsx`
- **Change**: New `?group=` URL param for starting meetings from a group
- **Classification**: **SAFE** (additive, `?team=` still works)

### 10.2 Meeting interface: `groupId` added (optional)
- **Classification**: **SAFE** (optional field, existing meetings without it load fine)

### 10.3 RESTORE_MEETING action: `teamId` property removed from dispatch payload
- **Classification**: **BREAKING** (TypeScript, but internal to the reducer)
- **Impact**: The `teamId` is now read from `meeting.teamId` directly. This is an internal refactor -- the reducer uses `action.meeting.teamId` instead of `action.teamId`. Only affects code that dispatches this action.

### 10.4 Existing meeting records still load correctly
- Confirmed: `meeting.teamId` is already present in persisted meetings, so restoration works.

---

## 11. Summary: Critical Items

### MUST-FIX before merge (will crash or produce errors):

| # | Issue | Severity | Location |
|---|-------|----------|----------|
| 1 | `saveTeams()` return type changed to `void` -- any caller checking `if (!saveTeams(...))` will always take the error path | **BREAKING** | `lib/team-registry.ts` |
| 2 | `createNewTeam()` changed from sync to async -- uncaught Promises if callers don't await | **BREAKING** | `services/teams-service.ts`, `services/headless-router.ts` |
| 3 | `ServiceResult` import path changed -- imports from old locations break | **BREAKING** | `types/service.ts` |
| 4 | Plugin submodule removed -- development setups cloning fresh will have different directory structure | **BREAKING** | `.gitmodules`, `plugin/` |

### SHOULD-VERIFY before merge (may cause issues):

| # | Issue | Severity | Location |
|---|-------|----------|----------|
| 5 | Marketplace repo org change (`23blocks-OS` -> `Emasoft`) -- existing plugin cache may conflict | **BEHAVIORAL** | `lib/ecosystem-constants.ts` |
| 6 | Default agent role `'member'` -> `'autonomous'` -- affects messaging permissions | **BEHAVIORAL** | `types/agent.ts`, `hooks/useGovernance.ts` |
| 7 | `ecosystem-config.sh` variables used but file may not exist in edge cases (scripts fail silently) | **BEHAVIORAL** | All install scripts |
| 8 | Open-teams-to-groups migration has no file lock -- concurrent processes could corrupt data | **BEHAVIORAL** | `lib/group-registry.ts` |
| 9 | Standalone skills not cleaned up when plugin replaces them (potential duplicates) | **BEHAVIORAL** | `install-messaging.sh` |
| 10 | `readJsonBody()` in headless router returns `null` instead of `{}` for empty bodies | **BEHAVIORAL** | `services/headless-router.ts` |
| 11 | Plugin builder depends on marketplace cache existing (was submodule before) | **BEHAVIORAL** | `services/plugin-builder-service.ts` |
| 12 | Local marketplace name possibly changed from `ai-maestro-local-roles-marketplace` to `ai-maestro-local-agents-marketplace` -- existing plugins may not be found | **BEHAVIORAL** | `lib/ecosystem-constants.ts` |

### Safe changes (no action needed):

- All new API endpoints (governance, groups, kanban-config, local-config, role-plugins)
- All new TypeScript types (additive fields on existing interfaces)
- All deprecated aliases preserved (AgentSessionStatus, GovernanceRole)
- Settings page URL param support
- Group meeting support
- Meeting groupId field
- Team name validation (stricter but new constraint)
- Input validation hardening across all API routes

---

## 12. Recommendations

1. **Verify `saveTeams()` callers**: Grep for all `saveTeams(` calls and ensure none check the return value (it's now `void`).
2. **Verify async team operations**: Ensure all callers of `createNewTeam()` and `updateTeamById()` properly `await` the result.
3. **Test marketplace plugin resolution**: On a clean install, verify that `claude plugin install ai-maestro ai-maestro-plugins` resolves to the Emasoft org correctly.
4. **Test open-team migration**: Create a test teams.json with type:'open' teams and verify they correctly migrate to groups.json.
5. **Clean up standalone skills**: Add cleanup logic to install-messaging.sh that removes old `~/.claude/skills/agent-messaging/` etc. when the plugin is installed.
6. **Add lock to group migration**: Wrap `migrateOpenTeamsToGroups()` in `withLock('groups-migration', ...)` to prevent concurrent corruption.
7. **Document the default role change**: The change from 'member' to 'autonomous' is significant for existing agent workflows and should be called out in release notes.
