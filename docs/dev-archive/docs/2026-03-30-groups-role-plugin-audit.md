# Groups Feature & Role-Plugin Service Audit

**Date:** 2026-03-30
**Branch:** feature/team-governance

## Groups Feature Audit

### types/group.ts
- PASS: Clean types. `Group` has all required fields (id, name, description?, subscriberIds, createdAt, updatedAt, lastMeetingAt?). `GroupsFile` has version + groups.

### lib/group-registry.ts
- PASS: All CRUD functions (createGroup, updateGroup, deleteGroup, addSubscriber, removeSubscriber) use `withLock()` for thread safety.
- PASS: Atomic writes (tmp + rename) in both `saveGroups()` and `migrateOpenTeamsToGroups()`.
- PASS: `GroupValidationException` with HTTP status code, caught properly by service layer.
- PASS: Name validation (min 2, max 64, starts with letter/digit, case-insensitive uniqueness).
- PASS: Sanitization strips control chars and collapses whitespace.
- PASS: Migration from legacy open teams runs once (marker file `.groups-migrated`), non-fatal on error.
- PASS: `loadGroups()` and `getGroup()` are synchronous reads (no lock needed for reads).

### services/groups-service.ts
- PASS: All 8 public functions match the API surface documented in the JSDoc.
- PASS: Imports from `@/lib/group-registry` match actual exports.
- PASS: `ServiceResult<T>` from `@/types/service` used correctly.
- PASS: `notifyGroupSubscribers()` strips control chars from group name and message (tmux injection prevention).
- PASS: `notifyAgent()` import from `@/lib/notification-service` matches actual export.
- PASS: All async functions properly awaited.
- PASS: All GroupValidationException caught and converted to ServiceResult.

### API Routes (app/api/groups/)

| Route | Method | Imports | Status Codes | Error Handling | Verdict |
|-------|--------|---------|--------------|----------------|---------|
| `/api/groups` | GET | listAllGroups | 200, error passthrough | PASS | PASS |
| `/api/groups` | POST | createNewGroup | 201, 400, error passthrough | JSON parse + service | PASS |
| `/api/groups/[id]` | GET | getGroupById | 200, 404 | PASS | PASS |
| `/api/groups/[id]` | PUT | updateGroupById | 200, 400, 404 | JSON parse + service | PASS |
| `/api/groups/[id]` | DELETE | deleteGroupById | 200, 404 | PASS | PASS |
| `/api/groups/[id]/subscribe` | POST | subscribeAgent | 200, 400, 404 | JSON parse + agentId validation + service | PASS |
| `/api/groups/[id]/unsubscribe` | POST | unsubscribeAgent | 200, 400, 404 | JSON parse + agentId validation + service | PASS |
| `/api/groups/[id]/notify` | POST | notifyGroupSubscribers | 200, 400, 404 | JSON parse + message validation + service | PASS |

All routes use `params: Promise<{ id: string }>` with `await params` (Next.js 15 pattern). All JSON bodies have try/catch parsing.

### components/governance/GroupSubscriptionSection.tsx
- PASS: Fetches from `/api/groups` — matches route.
- PASS: Subscribe calls `/api/groups/${groupId}/subscribe` with `{ agentId }` — matches route.
- PASS: Unsubscribe calls `/api/groups/${groupId}/unsubscribe` with `{ agentId }` — matches route.
- PASS: Error handling with `setError()`, loading state with `setLoading()`.
- PASS: Click-outside dropdown close.
- PASS: Returns null if no groups exist (feature not in use).

### components/AgentProfile.tsx
- PASS: `GroupSubscriptionSection` imported and rendered with `agentId={agent.id}` and `onDataChanged`.
- PASS: Placed after `TeamMembershipSection` in the Overview tab.

### app/team-meeting/page.tsx
- PASS: `?group=` query param passed to `MeetingRoom` as `groupParam`.

### components/team-meeting/MeetingRoom.tsx
- PASS: `groupParam` fetches `/api/groups/${groupParam}` and maps `subscriberIds` to meeting agents.
- PASS: `teamParam` takes precedence over `groupParam`.
- PASS: Cleanup via `cancelled` flag.

### services/headless-router.ts (Groups section)
- PASS: All 8 routes registered with correct HTTP methods and regex patterns.
- PASS: Parameterized routes (`/subscribe`, `/unsubscribe`, `/notify`) registered BEFORE base routes.
- PASS: All service function calls match signatures.
- NOTE: subscribe/unsubscribe handlers pass `body?.agentId` without pre-validation, but the service layer validates it (returns 400). This is consistent with the headless router's pattern where service layer handles validation.

## Role-Plugin Service Audit

### services/role-plugin-service.ts

#### installPluginLocally()
- PASS: Uses `claude plugin install <name> <marketplace> --scope local` (separate args, not `@`-joined).
- PASS: `cwd: resolvedDir` so `--scope local` writes to correct agent directory.
- PASS: For local/custom plugins, writes `settings.local.json` directly.
- PASS: Plugin name validation (alphanumeric + hyphens/underscores).
- PASS: Path traversal rejection (`..` check).
- PASS: `~` expansion in agentDir.

#### uninstallPluginLocally()
- PASS: Uses `claude plugin uninstall <name> <marketplace> --scope local` (separate args).
- PASS: Graceful handling of "not found"/"not installed" errors.
- PASS: Same validation as install (name, path traversal).

#### syncDefaultRolePlugins()
- PASS: Registers marketplace via `claude plugin marketplace add`.
- PASS: Fixes marketplace manifest source format (`{type:"git",repo:"..."}` → `{source:"url",url:"..."}`).
- PASS: Migrates old local marketplace keys to GitHub marketplace keys.
- PASS: Does NOT auto-install any plugins.

#### Constants from ecosystem-constants.ts
- PASS: `MARKETPLACE_NAME` (GitHub) from `MARKETPLACE_NAME` import (aliased to avoid conflict).
- PASS: `LOCAL_MARKETPLACE_NAME` for local marketplace.
- PASS: `PREDEFINED_ROLE_PLUGIN_NAMES` used to build `PREDEFINED_ROLE_PLUGINS` and `DEFAULT_ROLE_PLUGIN_NAMES`.
- PASS: `ROLE_PLUGIN_MAIN_AGENTS` used for main agent name lookup.
- PASS: `PLUGIN_COMPATIBLE_TITLES` used for title filtering.
- PASS: `TITLE_PLUGIN_MAP` lower-cased for compatibility with `AgentRole` type.
- PASS: No duplicated constants — all derived from ecosystem-constants.ts.

#### PREDEFINED_ROLE_PLUGINS consistency check
- PASS: 6 entries matching PREDEFINED_ROLE_PLUGIN_NAMES (manager, cos, architect, orchestrator, integrator, programmer).
- PASS: All main agent names from ROLE_PLUGIN_MAIN_AGENTS.
- PASS: All marketplace from GITHUB_MARKETPLACE_NAME.

### lib/ecosystem-constants.ts
- PASS: Single source of truth for all marketplace/plugin names.
- PASS: TITLE_PLUGIN_MAP has 5 entries (MANAGER, COS, ARCHITECT, INTEGRATOR, ORCHESTRATOR) — PROGRAMMER correctly excluded (MEMBER title has no forced plugin).
- PASS: PLUGIN_COMPATIBLE_TITLES maps PROGRAMMER to MEMBER correctly.

### app/api/agents/role-plugins/install/route.ts
- PASS: No undo/transaction references.
- PASS: Auto-detects marketplace from PREDEFINED_ROLE_PLUGINS lookup.
- PASS: Validates pluginName and agentDir.

### app/api/agents/role-plugins/sync-defaults/route.ts
- PASS: Clean, no undo/transaction references.
- PASS: Passes `force` param for API compat.

### TypeScript Compilation
- PASS: `tsc --noEmit` produces no errors for any groups or role-plugin files.

## Issues Found

**0 issues found.** All files are consistent, imports match exports, API endpoints match routes, error handling is present, and TypeScript compiles cleanly.

## Dead Code Note (informational, not a bug)

- `types/service-result.ts` contains a duplicate `ServiceResult` interface not imported by any production code (only referenced in a docs_dev file). This is dead code but outside the scope of this audit.
