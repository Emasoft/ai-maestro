# Remaining Mutation Paths NOT Going Through element-management-service

**Generated:** 2026-04-03  
**Status:** ChangeTitle is done. All remaining mutations are listed below.  
**Thoroughness Level:** Very Thorough (All categories searched)

---

## CRITICAL FINDINGS

### DIRECT MUTATIONS FOUND: 4 Major Routes

These routes perform DIRECT file mutations without calling the centralized `element-management-service`:

---

## CATEGORY A: Plugin Operations (Direct Settings Writes)

### 1. `/api/settings/marketplaces/route.ts` (1318 lines)
**File:** `~/ai-maestro/app/api/settings/marketplaces/route.ts`

#### Functions Mutating settings.json Directly:

**a) `handleInstall()` - Lines ~900-950**
- **Mutation:** Direct `settings.enabledPlugins` write
- **Code:** `settings.enabledPlugins = ep; await writeFile(SETTINGS_PATH, ...)`
- **What it mutates:** Writes to `~/.claude/settings.json` to disable stale plugin keys after cleanup
- **Goes through element-management-service:** ❌ NO
- **Alternative to centralize:** Should call a `ChangePluginState()` function

**b) `handleUninstall()` - Lines ~850-900**
- **Mutation:** Direct `settings.enabledPlugins` deletion + cache cleanup
- **Code:** `delete ep[key]; settings.enabledPlugins = ep; await writeFile(SETTINGS_PATH, ...)`
- **What it mutates:** Removes plugin from settings.json and cleans up ~/.claude/plugins/cache
- **Goes through element-management-service:** ❌ NO
- **Alternative to centralize:** Should call a `DisablePlugin()` function
- **Also performs:** `rm(cacheDir, { recursive: true, force: true })`

**c) `handleDeleteMarketplace()` - Lines ~800-850**
- **Mutation:** Direct `settings.extraKnownMarketplaces` deletion
- **Code:** `delete ekm[marketplaceName]; settings.extraKnownMarketplaces = ekm; await writeFile(...)`
- **What it mutates:** Removes marketplace from settings.json
- **Also performs:** 
  - `rm(cloneDir, { recursive: true, force: true })` - deletes marketplace clone
  - `rm(mktCacheDir, { recursive: true, force: true })` - deletes plugin cache
  - `execSync('claude plugin marketplace remove ...')` - CLI call
- **Goes through element-management-service:** ❌ NO

---

### 2. `/api/settings/global-plugins/route.ts`
**File:** `~/ai-maestro/app/api/settings/global-plugins/route.ts`

#### Function Mutating settings.json:

**`POST /api/settings/global-plugins` - Lines ~170-190**
- **Mutation:** Direct `settings.enabledPlugins` write
- **Code:** `ep[key] = enabled; settings.enabledPlugins = ep; await writeSettings(settings)`
- **What it mutates:** Toggles plugin enabled/disabled state in settings.json
- **Goes through element-management-service:** ❌ NO
- **Alternative to centralize:** Should call a `TogglePluginEnabled()` or `SetPluginEnabled()` function

---

## CATEGORY B: Element File Operations (Direct rm/rmdir/unlink)

### 3. `/api/agents/[id]/remove-element/route.ts`
**File:** `~/ai-maestro/app/api/agents/[id]/remove-element/route.ts`

#### POST Handler - Lines ~40-130
**Mutation Type:** Direct filesystem deletion using `rm()` and `execSync()`

**Lines 85-128: Direct file/folder deletions**
```
case 'skill':
  await rm(targetPath!, { recursive: true, force: true })
case 'agent':
case 'rule':
case 'command':
case 'outputStyle':
  await rm(targetPath!)
case 'mcp':
  execSync(`claude mcp remove "${safeName}" ...`)
```

**What it mutates:**
- **Skills:** Deletes `~/.claude/skills/<name>/` folder recursively
- **Agents:** Deletes `~/.claude/agents/<name>.md`
- **Rules:** Deletes `~/.claude/rules/<name>.md`
- **Commands:** Deletes `~/.claude/commands/<name>.md`
- **Output Styles:** Deletes from `~/.claude/output-styles/<file>`
- **MCP:** Runs `claude mcp remove` CLI command

**Goes through element-management-service:** ❌ NO
- Does NOT import or call element-management-service
- Direct `rm()` calls
- Direct CLI `execSync()` call for MCP

**Alternative to centralize:** Should call a centralized removal function that handles all element types

---

### 4. `/api/settings/global-elements/install-skill/route.ts`
**File:** `~/ai-maestro/app/api/settings/global-elements/install-skill/route.ts`

#### POST Handler - Lines ~30-60
**Mutation Type:** Direct `copyDir()` call to install skills

**Lines 45-55: Direct skill copy**
```typescript
const targetDir = path.join(os.homedir(), '.claude', 'skills', name)
await ensureDir(path.join(os.homedir(), '.claude', 'skills'))
await copyDir(source.skillPath, targetDir)
```

**What it mutates:**
- Copies skill folder from plugin cache to `~/.claude/skills/<name>/`
- Uses `copyDir()` utility which recursively copies directories

**Goes through element-management-service:** ❌ NO
- Uses local `copyDir()` utility, not centralized service
- No validation through element-management-service

**Also handles cross-client conversion via:** `convertElements()` (different pattern)

---

### 5. `/api/settings/global-elements/convert-skill/route.ts`
**File:** `~/ai-maestro/app/api/settings/global-elements/convert-skill/route.ts`

#### POST Handler - Lines ~30-60
**Mutation Type:** Calls `convertElements()` service

**Lines 35-60: Conversion with file writes**
```typescript
const result = await convertElements({
  source: source.skillPath,
  targetClient: targetClient,
  elements: ['skills'],
  scope: 'user',
})
```

**What it mutates:**
- Converts and installs skills/elements for other clients (codex, gemini, opencode)
- Calls `convertElements()` which writes to target client directories

**Goes through element-management-service:** ❌ NO
- Uses `convertElements()` from cross-client-conversion-service
- Not centralized in element-management-service

---

## CATEGORY C: Skill Service File Operations

### 6. `services/cross-client-skill-service.ts` (inline copyDir)
**File:** `~/ai-maestro/services/cross-client-skill-service.ts`

#### Function: `copyDir()` - Lines ~160-175
**Mutation Type:** Recursive directory copying (utility)

**Lines 165-175: Direct copy operations**
```typescript
async function copyDir(src: string, dest: string, depth = 0): Promise<void> {
  await fs.mkdir(dest, { recursive: true })
  const entries = await fs.readdir(src, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath, depth + 1)
    } else {
      await fs.copyFile(srcPath, destPath)
    }
  }
}
```

**What it mutates:**
- Recursively copies entire directory trees
- Used by `convertSkill()` and install-skill route

**Goes through element-management-service:** ❌ NO
- This is a utility function used in multiple contexts
- Not part of centralized element management

#### Function: `convertSkill()` - Lines ~220-290
**Mutation Type:** Direct directory copy + validation

**Lines 270-280: Direct copy operation**
```typescript
await fs.mkdir(targetDir, { recursive: true })
await copyDir(source.skillPath, targetSkillDir)
```

**What it mutates:**
- Copies skill from source client to target client's `~/.clientname/skills/` directory
- Creates target directory structure

**Goes through element-management-service:** ❌ NO
- Direct filesystem operations
- No validation through centralized service

---

## CATEGORY D: Agent Metadata & Properties

### 7. `/api/agents/[id]/metadata/route.ts`
**File:** `~/ai-maestro/app/api/agents/[id]/metadata/route.ts`

#### PATCH Handler - Lines ~45-95
**Mutation Type:** Direct metadata update via `updateAgent()`

**Line 87: Agent metadata write**
```typescript
const agent = await updateAgent(agentId, { metadata })
```

**What it mutates:**
- Updates agent custom metadata (key-value pairs)
- Stores in agent registry

**Goes through element-management-service:** ❌ NO
- Uses `updateAgent()` directly from agent-registry
- No centralization through element-management-service
- No ChangeAgentMetadata() function exists

#### DELETE Handler - Lines ~100-125
**Mutation Type:** Direct metadata clearing

**Lines 115-120: Metadata deletion**
```typescript
const agent = await updateAgent(agentId, { metadata: nulledMetadata })
```

**What it mutates:**
- Clears all agent metadata by setting keys to undefined

**Goes through element-management-service:** ❌ NO

---

### 8. `/api/agents/[id]/route.ts`
**File:** `~/ai-maestro/app/api/agents/[id]/route.ts`

#### PATCH Handler - Lines ~45-75
**Mutation Type:** Direct agent property update

**Line 66: Agent update call**
```typescript
const result = await updateAgentById(id, body)
```

**What it mutates:**
- Updates ANY agent property (can be name, role, folder, etc.)
- Body is not filtered—caller controls what changes

**Goes through element-management-service:** ❌ NO
- Uses `updateAgentById()` from agents-core-service
- No property-specific Change* functions

#### DELETE Handler - Lines ~78-110
**Mutation Type:** Direct agent soft/hard delete

**Line 100: Agent deletion**
```typescript
const result = await deleteAgentById(id, hard)
```

**What it mutates:**
- Soft-delete: marks deleted, preserves data
- Hard delete: removes permanently, creates backup first

**Goes through element-management-service:** ❌ NO

---

## CATEGORY E: Team Properties & Membership

### 9. `/api/teams/[id]/chief-of-staff/route.ts`
**File:** `~/ai-maestro/app/api/teams/[id]/chief-of-staff/route.ts`

#### POST Handler - Lines ~50-130
**Mutation Types:** Multiple direct team & agent mutations

**Lines 85-90: Remove COS**
```typescript
const updated = await updateTeam(id, { chiefOfStaffId: null }, managerId)
```

**Lines 110-115: Assign COS**
```typescript
const updated = await updateTeam(id, { chiefOfStaffId: cosAgentId, type: 'closed' }, managerId)
```

**What it mutates:**
- Sets/clears team's Chief-of-Staff agent
- Auto-upgrades team to "closed" type when COS assigned
- Auto-rejects pending governance requests when COS removed
- Calls `ChangeTitle()` to update agent title and sync role plugins

**Lines 95-105: ChangeTitle call**
```typescript
const { ChangeTitle } = await import('@/services/element-management-service')
await ChangeTitle(cosAgentId, 'chief-of-staff')
```

**Does use element-management-service for:** ChangeTitle (correctly centralized)
**Does NOT use for:** updateTeam() call (direct mutation)

**Goes through element-management-service:** ⚠️ PARTIAL
- ChangeTitle is centralized ✓
- updateTeam() is NOT centralized ❌

---

### 10. `/api/teams/[id]/route.ts`
**File:** `~/ai-maestro/app/api/teams/[id]/route.ts`

#### PUT Handler - Lines ~60-110
**Mutation Types:** Direct team membership & auto-title transitions

**Lines 75-80: Filter out governance fields**
```typescript
const { type: _type, chiefOfStaffId: _cos, ...safeBody } = body
```

**Line 87: Team update**
```typescript
const result = await updateTeamById(id, { ...safeBody, requestingAgentId })
```

**What it mutates:**
- Updates team properties (name, agentIds, orchestratorId, etc.)
- Explicitly strips `type` and `chiefOfStaffId` for defense-in-depth

**Lines 95-130: Auto-title transitions**
```typescript
// Agents added to team → auto-assign MEMBER title
for (const agentId of newAgentIds) {
  if (!oldSet.has(agentId)) {
    await updateAgentById(agentId, { role: 'member', governanceTitle: 'member' })
  }
}

// Agents removed → revert to AUTONOMOUS title
for (const agentId of oldAgentIds) {
  if (!newSet.has(agentId)) {
    await updateAgentById(agentId, { role: 'autonomous', governanceTitle: 'autonomous' })
  }
}
```

**What it mutates:**
- When team membership changes, auto-updates agent roles/titles
- Direct `updateAgentById()` calls—no centralization

**Goes through element-management-service:** ❌ NO
- Team updates are NOT centralized
- Agent role/title updates are NOT centralized
- Uses direct registry calls

#### DELETE Handler - Lines ~115-145
**Mutation Type:** Direct team deletion

**Line 135: Team deletion**
```typescript
const result = await deleteTeamById(id, requestingAgentId, password)
```

**What it mutates:**
- Soft or hard deletes a team
- Requires governance password for USER-only destructive operations

**Goes through element-management-service:** ❌ NO

---

## CATEGORY F: Agent Creation & Persona Setup

### 11. `/api/agents/create-persona/route.ts`
**File:** `~/ai-maestro/app/api/agents/create-persona/route.ts`

#### POST Handler - Lines ~45-100
**Mutation Type:** Indirect via `createPersona()` service

**Lines 90-95: Persona creation**
```typescript
const result = await createPersona(personaArgs)
```

**What it mutates:**
- Creates agent folder at `~/agents/<personaName>/`
- Generates plugin from TOML (Haephestos) or installs predefined plugin (wizard)
- Installs role plugin with `--scope local`

**Goes through element-management-service:** ❌ NO
- Calls `createPersona()` service, which does NOT use element-management-service
- Role plugin installation is done via CLI, not centralized

---

## SUMMARY TABLE

| # | Route | Mutation Type | What Changes | Element Type(s) | Centralized? |
|---|-------|---------------|--------------|-----------------|----------|
| 1 | `/api/settings/marketplaces` (handleInstall cleanup) | Direct settings write | enabledPlugins cleanup | Plugin state | ❌ NO |
| 2 | `/api/settings/marketplaces` (handleUninstall) | Settings + cache delete | enabledPlugins, cache folders | Plugin state | ❌ NO |
| 3 | `/api/settings/marketplaces` (handleDeleteMarketplace) | Settings + dirs delete | extraKnownMarketplaces, clones, cache | Marketplace | ❌ NO |
| 4 | `/api/settings/global-plugins` (POST) | Direct settings write | enabledPlugins toggle | Plugin enabled state | ❌ NO |
| 5 | `/api/agents/[id]/remove-element` | Direct rm() | Skill folders, agent/rule/command files | Element files | ❌ NO |
| 6 | `/api/settings/global-elements/install-skill` | copyDir() | Skill copy to ~/.claude/skills/ | Skill files | ❌ NO |
| 7 | `/api/settings/global-elements/convert-skill` | convertElements() | Cross-client skill copy | Skill files | ❌ NO |
| 8 | `services/cross-client-skill-service.ts` (copyDir) | Direct fs copy | Directory trees | Utility | ❌ NO |
| 9 | `services/cross-client-skill-service.ts` (convertSkill) | copyDir() | Cross-client skill folder | Skill files | ❌ NO |
| 10 | `/api/agents/[id]/metadata` (PATCH/DELETE) | updateAgent() | Agent custom metadata | Agent metadata | ❌ NO |
| 11 | `/api/agents/[id]` (PATCH/DELETE) | updateAgentById() | Any agent property | Agent properties | ❌ NO |
| 12 | `/api/teams/[id]/chief-of-staff` (POST) | updateTeam() + ChangeTitle() | Team COS, agent title | Team/Agent | ⚠️ PARTIAL (ChangeTitle only) |
| 13 | `/api/teams/[id]` (PUT) | updateTeamById() + updateAgentById() | Team membership, auto-titles | Team/Agent | ❌ NO |
| 14 | `/api/teams/[id]` (DELETE) | deleteTeamById() | Team deletion | Team | ❌ NO |
| 15 | `/api/agents/create-persona` | createPersona() service | Persona folder, role plugin | Agent + plugin | ❌ NO |

---

## MUTATIONS CATEGORIZED BY TYPE

### Settings File Writes (NOT Centralized)
- Plugin enabled/disabled state → `settings.enabledPlugins`
- Stale plugin cleanup → `settings.enabledPlugins`
- Marketplace deletion → `settings.extraKnownMarketplaces`

### File/Folder Operations (NOT Centralized)
- Skill folder removal → `rm(skillPath, { recursive: true })`
- Agent/rule/command file removal → `rm(filePath)`
- Skill copy → `copyDir()` utility
- Marketplace clone removal → `rm(cloneDir, { recursive: true })`
- Plugin cache cleanup → `rm(cacheDir, { recursive: true })`

### Agent Property Mutations (NOT Centralized)
- Agent metadata updates → `updateAgent()` / `updateAgentById()`
- Agent role/title updates → `updateAgentById()`
- Agent deletion → `deleteAgentById()`

### Team Property Mutations (NOT Centralized)
- Team membership changes → `updateTeamById()`
- Team deletion → `deleteTeamById()`
- Team COS assignment → `updateTeam()`
- Auto-title transitions → `updateAgentById()`

### Correctly Centralized
- Agent title changes for Chief-of-Staff → `ChangeTitle()` ✓ (via element-management-service)

---

## RECOMMENDATIONS FOR CENTRALIZATION

### HIGH PRIORITY (Critical Path)

1. **Create `DisablePlugin(key: string)` function**
   - Wrapper around direct settings write
   - Used by: `/api/settings/marketplaces` handleUninstall

2. **Create `RemoveElement(agentId, elementType, elementName)` function**
   - Centralized removal for all element types
   - Replace direct `rm()` calls in `/api/agents/[id]/remove-element`

3. **Create `InstallSkill(skillName, targetDir)` function**
   - Centralized skill copy operation
   - Replace `copyDir()` calls in install-skill route

4. **Create `UpdateTeamMembership(teamId, agentIds)` function**
   - Centralized membership mutation
   - Handles auto-title transitions internally

### MEDIUM PRIORITY

5. **Create `SetAgentMetadata(agentId, metadata)` function**
   - Centralized metadata mutations
   - Used by `/api/agents/[id]/metadata`

6. **Create `AssignChiefOfStaff(teamId, agentId)` function**
   - Wraps `updateTeam()` for COS assignment
   - Ensures ChangeTitle is always called

### LOWER PRIORITY

7. **Create `ConvertSkill(skillName, sourceClient, targetClient)` function**
   - Centralized cross-client skill conversion
   - Wrapper around `convertElements()`

---

## NOTES

- **Settings direct writes:** All plugin state mutations go directly to `~/.claude/settings.json` or `~/.claude/settings.local.json`
- **No service layer:** Element removal has no service function—routes call utilities directly
- **Partial centralization:** Chief-of-Staff correctly uses ChangeTitle, but team update does not
- **Auto-transitions:** Team membership changes trigger auto-title updates, but not through centralized functions
- **CLI operations:** MCP removal uses `execSync()` directly—could be wrapped in service
- **Cross-client conversion:** Uses separate `convertElements()` service, not element-management-service
