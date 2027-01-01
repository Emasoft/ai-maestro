# Backward Compatibility Assessment: feature/team-governance → main

**Date:** 2026-03-30
**Branch:** `feature/team-governance` (target: `main`)
**Scope:** ~3,110 files changed (mostly new additions), 8.4M insertions, 7K deletions

---

## 1. Type/Interface Breaking Changes

### 1.1 AgentRole expanded: 3 → 7 values
- **Old:** `'manager' | 'chief-of-staff' | 'member'`
- **New:** `'manager' | 'chief-of-staff' | 'architect' | 'orchestrator' | 'integrator' | 'member' | 'autonomous'`
- **Classification: BEHAVIORAL**
- **Impact:** Any external code doing exhaustive switch/match on AgentRole (e.g., `if role === 'manager' ... else if ... else /* must be member */`) will misclassify the 4 new values. Existing agents with `role: 'member'` continue to work, but the *default* for new agents changes from `'member'` to `'autonomous'` (see 1.4).

### 1.2 TeamType narrowed: `'open' | 'closed'` → `'closed'`
- **Old:** `export type TeamType = 'open' | 'closed'`
- **New:** `export type TeamType = 'closed'` (literal type)
- **Classification: BREAKING (compile-time)**
- **Impact:** Any TypeScript code that assigns `type: 'open'` to a Team will get a compile error. Existing `teams.json` files with `"type": "open"` will load at runtime (JS doesn't enforce literal types at runtime), but the server treats all teams as closed regardless. **No migration code** removes the `"type": "open"` field from existing teams.json files — the old value is silently ignored at runtime.

### 1.3 Team.type changed from optional to required
- **Old:** `type?: TeamType` (optional, defaulted to 'open')
- **New:** `type: TeamType` (required, always 'closed')
- **Classification: BREAKING (compile-time)**
- **Impact:** Code creating Team objects without `type` will fail TypeScript compilation. Existing serialized teams without `type` field will still deserialize (JS doesn't enforce required fields), but may cause issues if code checks `team.type === 'closed'` strictly.

### 1.4 Default role changed: 'member' → 'autonomous'
- **Old:** Agent default role was `'member'`
- **New:** CreateAgentRequest comment says `default: 'autonomous'`
- **Classification: BEHAVIORAL**
- **Impact:** Existing agents without an explicit role will be treated differently. The old assumption "every agent is a member" no longer holds. Agents without a team assignment now get `'autonomous'` from the useGovernance hook's derivation logic.

### 1.5 AgentSessionStatus renamed to LiveAgentSessionStatus
- **Old:** `export interface AgentSessionStatus { ... }`
- **New:** `export interface LiveAgentSessionStatus { ... }` with `AgentSessionStatus` as deprecated type alias
- **Classification: SAFE** (backward-compatible alias kept)
- **Impact:** The type alias `export type AgentSessionStatus = LiveAgentSessionStatus` preserves backward compat. New fields added (`paneCommand`, `programRunning`) are optional. The `Agent.session` field type reference changed to `LiveAgentSessionStatus` in the interface definition, but the alias ensures old code compiles.

### 1.6 Agent.metadata type narrowed
- **Old:** `metadata?: Record<string, any>`
- **New:** `metadata?: AgentMetadata` (typed interface with `amp?: AgentAmpMetadata` and `[key: string]: unknown`)
- **Classification: BREAKING (compile-time, minor)**
- **Impact:** Code assigning `metadata.someField = { nested: 'value' }` may hit type errors because `unknown` is stricter than `any`. The index signature `[key: string]: unknown` is assignable from `Record<string, any>` in most cases, but reading nested properties requires type assertions.

### 1.7 Meeting.groupId added (optional)
- **Old:** Meeting had no `groupId` field
- **New:** `groupId?: string | null`
- **Classification: SAFE** (additive, optional)
- **Impact:** Existing meeting records load fine — the optional field defaults to undefined.

### 1.8 RESTORE_MEETING action: teamId field removed
- **Old:** `{ type: 'RESTORE_MEETING'; meeting: Meeting; teamId: string | null }`
- **New:** `{ type: 'RESTORE_MEETING'; meeting: Meeting }`
- **Classification: BREAKING (compile-time)**
- **Impact:** Any code dispatching RESTORE_MEETING with a `teamId` parameter will fail to compile. The reducer must extract teamId from `meeting.teamId` instead.

### 1.9 Team interface: new required/optional fields
- **New fields:** `orchestratorId?: string | null`, `kanbanConfig?: KanbanColumnConfig[]`, `githubProject?: GitHubProjectLink`, `agentHostMap?: Record<string, string>`
- **Classification: SAFE** (all optional)
- **chiefOfStaffId changed:** From `chiefOfStaffId?: string` to `chiefOfStaffId?: string | null`
- **Classification: SAFE** (broadening from `string | undefined` to `string | null | undefined`)

### 1.10 New governance types added
- `types/governance.ts`, `types/governance-request.ts` — entirely new files
- **Classification: SAFE** (additive)

### 1.11 New agent-local-config types
- `types/agent-local-config.ts` — entirely new file
- **Classification: SAFE** (additive)

---

## 2. API Breaking Changes

### 2.1 Team creation now requires governance password (implicit)
- **Old:** `POST /api/teams` — simple name + agentIds
- **New:** `POST /api/teams` — adds auth headers, agent authentication, transactional undo/redo
- **Classification: BEHAVIORAL**
- **Impact:** Web UI calls still work (system owner bypass). Agent-initiated team creation now requires Authorization header. Agents calling the old simple API without auth headers will still succeed (Phase 1 auth is opt-in), but governance checks may reject if a non-manager agent provides auth headers.

### 2.2 Team creation response shape changed
- **Old:** Returns `{ team: Team }`
- **New:** Returns `{ team: Team, needsChiefOfStaff?: boolean }`
- **Classification: SAFE** (additive field, existing consumers ignore unknown fields)

### 2.3 createNewTeam became async
- **Old:** `createNewTeam(params): ServiceResult<...>` (sync)
- **New:** `createNewTeam(params): Promise<ServiceResult<...>>` (async)
- **Classification: BREAKING (for direct service callers)**
- **Impact:** Any code calling `createNewTeam()` synchronously without `await` will get a Promise object instead of the result. The API route handler was updated to `await` it, so HTTP clients are unaffected. Only server-side code importing the service directly would break.

### 2.4 Team document/task endpoints now require agent authentication
- `GET/POST/PUT/DELETE /api/teams/{id}/documents/*` — now use `authenticateAgent()` from headers
- `GET/POST/PUT/DELETE /api/teams/{id}/tasks/*` — similar auth additions
- **Classification: BEHAVIORAL**
- **Impact:** Phase 1 auth is opt-in — requests without Authorization headers still work (treated as system owner). Agents providing malformed auth headers will now get 401 instead of the previous pass-through behavior.

### 2.5 Team update adds field whitelisting
- `PUT /api/teams/{id}/documents/{docId}` — now whitelists `{ title, content, pinned, tags }` instead of spreading raw body
- **Classification: BEHAVIORAL**
- **Impact:** Any extra fields in the request body that were previously passed through are now silently dropped.

### 2.6 New governance API endpoints (additive)
- `POST /api/governance/password` — Set governance password
- `POST /api/governance/manager` — Assign/remove manager
- `POST /api/teams/{id}/chief-of-staff` — Assign/remove COS
- `POST/GET /api/governance/transfers/*` — Transfer requests
- `POST/GET /api/v1/governance/requests/*` — Config change requests
- **Classification: SAFE** (new endpoints, no existing endpoint changed)

### 2.7 Config API: new PATCH method added
- `PATCH /api/config` — Update system settings (e.g., conversationIndexerEnabled)
- **Classification: SAFE** (new method on existing endpoint, GET unchanged)

### 2.8 Undo/redo API endpoints: NEW in branch, but listed as "deleted" in working tree
- The git status shows these as deleted (`D`): `app/api/config/redo/route.ts`, `app/api/config/undo/route.ts`, `app/api/config/undo-status/route.ts`
- But the diff shows them as NEW files added in the branch
- **Classification: CONFUSING** — The working tree has uncommitted deletions of files that were added in this branch. These undo/redo endpoints exist in the branch HEAD but are deleted in the working tree. Similarly, `lib/config-transaction.ts` and `hooks/SettingsUndoRedoContext.tsx` etc. are added in branch HEAD but deleted in the working tree. **This means the settings page imports `useConfigUndoRedo` from a file that is being deleted. If these deletions are committed, the build will break.**
- **STATUS:** The working tree deletes are NOT yet committed. If they are committed before the PR, the undo/redo feature is cleanly removed. If not committed, there's a conflict.

### 2.9 Agent API: new `governanceTitle` field in PATCH
- `PATCH /api/agents/{id}` — now accepts `governanceTitle` field in body
- **Classification: SAFE** (additive)

### 2.10 Meetings API: groupId support
- Meetings can now reference a `groupId` — additive field in create/update
- **Classification: SAFE** (additive)

### 2.11 Groups API (entirely new)
- `GET/POST /api/groups`, `GET/PUT/DELETE /api/groups/{id}`, subscribe/unsubscribe/notify endpoints
- **Classification: SAFE** (new endpoints)

### 2.12 Agent local-config and local-plugins endpoints (new)
- `GET /api/agents/{id}/local-config` — scans agent's .claude/ directory
- `GET/POST/DELETE /api/agents/{id}/local-plugins` — manage local plugins
- **Classification: SAFE** (new endpoints)

### 2.13 Role-plugin endpoints (new)
- `GET /api/agents/role-plugins` — list role plugins
- `POST /api/agents/role-plugins/install` — install role plugin
- `POST /api/agents/role-plugins/sync-defaults` — sync default role plugins
- `GET /api/agents/role-plugins/required` — get required plugin for title
- **Classification: SAFE** (new endpoints)

---

## 3. Configuration File Changes

### 3.1 governance.json (NEW file)
- **Path:** `~/.aimaestro/governance.json`
- **Classification: SAFE** (created on first use, doesn't exist on current installs)
- **Impact:** First load will create this file when governance password is set. Existing installs without it work fine — `loadGovernance()` returns empty defaults.

### 3.2 teams.json format changes
- Teams now always have `type: 'closed'` (runtime enforcement)
- New optional fields: `orchestratorId`, `kanbanConfig`, `githubProject`, `agentHostMap`
- **Classification: SAFE** — existing teams.json loads fine, new fields default to undefined

### 3.3 groups.json (NEW file)
- **Path:** `~/.aimaestro/teams/groups.json`
- **Classification: SAFE** (created on first group creation)

### 3.4 config-undo.db (NEW file, conditional)
- **Path:** `~/.aimaestro/config-undo.db` (SQLite)
- Only created if undo/redo feature is retained (see 2.8 caveat about working tree deletions)
- Requires `better-sqlite3` and `archiver` npm packages
- **Classification: SAFE** (new file, created on demand)

### 3.5 Agent registry: new `governanceTitle` field
- Existing agents without `governanceTitle` — defaults to null, derived as 'autonomous' or 'member' based on team membership
- **Classification: SAFE**

### 3.6 Ecosystem constants (NEW file)
- `lib/ecosystem-constants.ts` — centralized marketplace URLs, plugin names
- **Classification: SAFE** (new file, additive)

---

## 4. Plugin Ecosystem Changes

### 4.1 Plugin submodule removed
- **Old:** `plugin/` git submodule pointing to `23blocks-OS/ai-maestro-plugins`
- **New:** Submodule deleted; scripts moved to `scripts/` directory; plugin installed from marketplace
- **Classification: BREAKING (installation)**
- **Impact:**
  - `install-messaging.sh` no longer looks for `plugin/plugins/ai-maestro/scripts/` — it looks for `scripts/` directly
  - Running old install scripts on the new codebase would fail if they reference the submodule
  - Running new install scripts on old codebase would fail (no `scripts/` directory)
  - The marketplace repo reference changed from `23blocks-OS/ai-maestro-plugins` to `Emasoft/ai-maestro-plugins` in `lib/ecosystem-constants.ts`, but `install-messaging.sh` still references `23blocks-OS/ai-maestro-plugins` for marketplace registration

### 4.2 Marketplace repo inconsistency
- `install-messaging.sh` line: `MARKETPLACE_REPO="23blocks-OS/ai-maestro-plugins"`
- `lib/ecosystem-constants.ts`: `MARKETPLACE_REPO = 'Emasoft/ai-maestro-plugins'`
- `services/role-plugin-service.ts`: `GITHUB_MARKETPLACE_NAME = 'ai-maestro-plugins'` (no org prefix)
- **Classification: BREAKING (potential)**
- **Impact:** If the actual GitHub repo was moved from `23blocks-OS` to `Emasoft`, the install script will fail to register the marketplace. If both repos exist (fork), agents may get different plugin versions depending on which marketplace was registered first.

### 4.3 Standalone skills removed — bundled in plugin
- **Old:** Individual skills installed to `~/.claude/skills/` (agent-messaging, graph-query, memory-search, docs-search, planning, ai-maestro-agents-management)
- **New:** All skills bundled in `ai-maestro` plugin; install scripts no longer copy individual skills
- **Classification: BEHAVIORAL**
- **Impact:**
  - Legacy skills in `~/.claude/skills/` still work (Claude Code reads them)
  - The installer attempts to remove legacy skills (`LEGACY_SKILLS` array) — this changes behavior for existing installs
  - If the plugin marketplace registration fails, agents lose skill access entirely (no fallback to standalone skills)

### 4.4 Role-plugin install mechanism changed
- **Old:** Git clone from GitHub repos into `~/agents/role-plugins/`
- **New:** `claude plugin install <name> ai-maestro-plugins --scope local` (via Claude CLI)
- **Classification: BREAKING (for programmatic callers)**
- **Impact:** External scripts that called the old git-clone-based installation will fail. The new mechanism requires Claude CLI to be installed and the marketplace to be registered.

### 4.5 ServiceResult moved to canonical location
- **Old:** Each service defined its own `ServiceResult<T>` interface
- **New:** Canonical `types/service.ts` with imports
- **Classification: SAFE** (internal refactoring, same shape)
- **Caveat:** There are TWO new files: `types/service.ts` and `types/service-result.ts` with slightly different `ServiceResult` definitions (`status: number` vs `status: HttpStatusCode`). This is a potential source of confusion but both are additive.

---

## 5. Shell Script Changes

### 5.1 Script source directory changed
- **Old:** Scripts sourced from `plugin/plugins/ai-maestro/scripts/` or `plugin/scripts/`
- **New:** Scripts sourced from `scripts/`
- **Classification: BREAKING (if running old scripts on new codebase)**
- **Impact:** All installer scripts (`install-messaging.sh`, `install-doc-tools.sh`, `install-graph-tools.sh`, `install-memory-tools.sh`, `install-agent-cli.sh`) updated to look in `scripts/` instead of `plugin/*/scripts/`. Running the new installers requires the scripts to exist in `scripts/`.

### 5.2 Skill installation removed from tool installers
- `install-doc-tools.sh`, `install-graph-tools.sh`, `install-memory-tools.sh`, `install-agent-cli.sh` — all removed standalone skill installation sections
- **Classification: BEHAVIORAL**
- **Impact:** Re-running these installers will NOT update skills. Skills are now managed via the plugin marketplace only.

### 5.3 install-messaging.sh: plugin-based installation
- Now registers marketplace via `claude plugin marketplace add` and installs via `claude plugin install ai-maestro --scope user`
- **Classification: BEHAVIORAL**
- **Impact:** Requires Claude CLI to be available. Falls back gracefully if already installed.

### 5.4 ecosystem-config.sh not checked
- The new `lib/ecosystem-constants.ts` provides TypeScript constants, but shell scripts do not source from it — they have hardcoded values. No `ecosystem-config.sh` file exists for shell scripts to source.
- **Classification: SAFE** (no dependency on missing file)

---

## 6. Data Migration

### 6.1 Open teams → closed teams (implicit migration)
- **No explicit migration code exists.** Open teams in existing `teams.json` keep their `"type": "open"` serialized value, but runtime code treats ALL teams as closed.
- **Classification: BEHAVIORAL**
- **Edge cases:**
  - teams.json doesn't exist → safe, `loadTeams()` returns empty array
  - teams.json is corrupt → `loadTeams()` already handles parse errors with defaults
  - Open team with no COS → works at runtime (COS is optional), but messaging is unrestricted (no gateway enforcement for old open teams)

### 6.2 Open teams → groups migration
- **No automatic migration.** Groups are a new, separate feature. Existing open teams are NOT auto-converted to groups.
- **Classification: BEHAVIORAL**
- **Impact:** Users who relied on open teams for broadcast messaging lose that capability. They must manually create groups as replacements.
- groups.json doesn't exist → safe (created on demand)
- groups.json already exists → safe (additive, no collision with teams)
- Migration is NOT idempotent because there is no migration (nothing to run twice)

### 6.3 Agent role migration: 'member' → 'autonomous'
- **No explicit migration.** Existing agents with `role: 'member'` keep that value in registry.json.
- **Classification: BEHAVIORAL**
- **Impact:** The useGovernance hook derives title from team membership, not stored role. An agent with `role: 'member'` but not in any team will show as 'member' from stored data but 'autonomous' from derived governance logic. This inconsistency is cosmetic.

---

## 7. Removed Features

### 7.1 Undo/redo feature: added then deleted in working tree
- Branch HEAD adds: `hooks/useConfigUndoRedo.ts`, `hooks/useUndoRedo.ts`, `hooks/useAgentUndoRedo.ts`, `hooks/useSettingsUndoRedo.ts`, `hooks/SettingsUndoRedoContext.tsx`, `lib/config-transaction.ts`
- Working tree shows these as deleted (but deletions not yet committed)
- The settings page (`app/settings/page.tsx`) imports `useConfigUndoRedo` and `SettingsUndoRedoContext`
- **Classification: POTENTIALLY BREAKING**
- **Impact:** If the working tree deletions are committed, the settings page and AgentProfilePanel will fail to compile due to missing imports. A grep of the working tree shows "No references found" — this means the imports were ALSO removed from the components in the working tree. So the deletions are internally consistent in the working tree, but the branch HEAD (last commit) still has them.

### 7.2 Config undo/redo API routes: deleted in working tree
- `app/api/config/redo/route.ts`, `app/api/config/undo/route.ts`, `app/api/config/undo-status/route.ts` — added in branch, deleted in working tree
- Headless router still has undo/redo route handlers (using dynamic `import('@/lib/config-transaction')`)
- **Classification: POTENTIALLY BREAKING** — depends on whether the headless router's dynamic imports were also updated in the working tree

---

## 8. Governance Model Changes

### 8.1 New governance password requirement
- **Old:** No governance password existed
- **New:** Manager assignment, COS assignment, team creation (by agents) require governance password
- **Classification: BEHAVIORAL**
- **Impact:** First-time load shows no password set. Web UI can set password via `/api/governance/password`. Until password is set, governance-protected operations return `"Governance password not set"` error. **Existing installs will need to set a password before using governance features.**

### 8.2 3 titles → 7 titles
- New titles: `architect`, `orchestrator`, `integrator`, `autonomous`
- **Classification: BEHAVIORAL**
- **Impact:** Existing agents with old 3 titles work fine. New titles are additive. The `VALID_GOVERNANCE_TITLES` constant enforces the full list at runtime.

### 8.3 Agent.governanceTitle field (NEW)
- Stored on agent record for explicit title tracking (architect, integrator, orchestrator)
- Null by default — governance title derived from team membership and manager assignment
- **Classification: SAFE** (additive, null-safe)

### 8.4 Rate limiting on governance endpoints
- New `lib/rate-limit.ts` enforces rate limits on password attempts
- **Classification: SAFE** (new security feature, no impact on normal usage)

---

## 9. UI Breaking Changes

### 9.1 Settings sidebar labels changed
- "Marketplace" → "Skills Explorer" (same section id: `marketplace`)
- NEW section: "Claude Plugins" (section id: `global-elements`)
- **Classification: COSMETIC**
- **Impact:** Bookmarks to `/settings` still work. The `?tab=marketplace` URL param still works (section id unchanged). New `?tab=global-elements` URL param added.

### 9.2 Settings page now supports URL params
- `?tab=` to navigate to a section
- `?subtab=` and `?marketplace=` for global-elements section
- **Classification: SAFE** (additive)

### 9.3 AgentProfilePanel (NEW component)
- Replaces/augments the old profile display with tabbed UI
- **Classification: SAFE** (new component, old components still exist)

### 9.4 AgentBadge: variant prop added, image format changed
- New `variant` prop: `'normal' | 'compact'` (default: `'compact'`)
- Avatar images: `.png` → `.jpg` extension
- Robot avatar PNGs deleted (robots_00.png through robots_44.png)
- **Classification: BEHAVIORAL**
- **Impact:** If any external code references robot avatar PNGs by URL, they will 404. The fallback in AgentBadge handles missing images gracefully (shows initials).

### 9.5 AgentBadge: `<img>` → `<Image>` (Next.js)
- Changed from native `<img>` to Next.js `<Image>` component
- **Classification: COSMETIC** (rendering optimization, no functional change)

---

## 10. Meeting System Changes

### 10.1 Group meetings (additive)
- Meetings can now reference a `groupId` (optional field on Meeting interface)
- team-meeting page accepts `?group=` URL parameter alongside existing `?team=`
- **Classification: SAFE** (additive, existing `?team=` links still work)

### 10.2 RESTORE_MEETING action: teamId removed from action payload
- Code dispatching `RESTORE_MEETING` must pass `meeting` object only (teamId extracted from `meeting.teamId`)
- **Classification: BREAKING (compile-time)** for any code that dispatches this action directly

### 10.3 Meeting interface: groupId added
- Optional `groupId?: string | null` field
- **Classification: SAFE** (existing meeting records still load)

---

## Summary by Classification

### BREAKING (will crash or produce errors)
| # | Issue | Impact |
|---|-------|--------|
| 1.2 | TeamType narrowed to `'closed'` only | Compile error for `type: 'open'` assignments |
| 1.3 | Team.type changed from optional to required | Compile error for Team objects without type |
| 1.8 | RESTORE_MEETING teamId removed from payload | Compile error for dispatchers |
| 4.1 | Plugin submodule removed | Install scripts fail if run on old/new codebase mismatch |
| 4.4 | Role-plugin install mechanism changed | External scripts using git-clone method fail |
| 7.1 | Undo/redo files: added then deleted in working tree | Build breaks if deletions committed without updating all importers |

### BEHAVIORAL (works but behaves differently)
| # | Issue | Impact |
|---|-------|--------|
| 1.1 | AgentRole expanded 3→7 | Exhaustive switches may misclassify new values |
| 1.4 | Default role 'member'→'autonomous' | New agents behave differently |
| 1.6 | metadata type narrowed to AgentMetadata | Stricter type checking on metadata access |
| 2.1 | Team creation now governance-aware | Agent-initiated creation may be rejected |
| 2.4 | Document/task endpoints auth-aware | Malformed auth headers now return 401 |
| 2.5 | Field whitelisting on document updates | Extra fields silently dropped |
| 4.2 | Marketplace repo inconsistency (23blocks-OS vs Emasoft) | Plugin install may fail |
| 4.3 | Standalone skills removed, bundled in plugin | Skill access changes |
| 6.1 | Open teams treated as closed at runtime | Messaging behavior changes for old open teams |
| 6.2 | No open→groups migration | Open team broadcast feature lost |
| 8.1 | Governance password required for new features | Must set password before using governance |

### COSMETIC (UI/label changes only)
| # | Issue | Impact |
|---|-------|--------|
| 9.1 | Settings sidebar labels changed | Visual change only |
| 9.4 | Avatar format PNG→JPG, robot avatars deleted | Missing avatars fall back to initials |
| 9.5 | img→Image component | Rendering optimization |

### SAFE (additive, no impact)
| # | Issue |
|---|-------|
| 1.5 | AgentSessionStatus → LiveAgentSessionStatus (alias kept) |
| 1.7 | Meeting.groupId (optional) |
| 1.9 | New optional Team fields |
| 1.10, 1.11 | New type files |
| 2.2 | Team creation response: additive field |
| 2.6–2.13 | New API endpoints |
| 3.1–3.6 | New config files (created on demand) |
| 4.5 | ServiceResult canonical location |
| 8.2–8.4 | New governance titles, fields, rate limiting |
| 9.2–9.3 | URL params, new components |
| 10.1, 10.3 | Group meetings (additive) |

---

## Recommendations

1. **Critical:** Resolve the working tree vs branch HEAD inconsistency for undo/redo files. Either commit the deletions (with corresponding import removals) or restore the files.

2. **Critical:** Resolve the marketplace repo inconsistency (`23blocks-OS` vs `Emasoft`). Both `install-messaging.sh` and `lib/ecosystem-constants.ts` must reference the same org.

3. **High:** Add a migration step in the team registry loader to coerce `type: 'open'` to `type: 'closed'` and log a warning, rather than silently ignoring the old value.

4. **Medium:** Consider a first-run migration that converts open teams to groups (or at minimum logs a deprecation notice).

5. **Low:** Document the governance password requirement in release notes — existing users will need to set a password before accessing governance features.

6. **Low:** The robot avatar PNGs were deleted — ensure no external references exist (README, docs, marketing materials).
