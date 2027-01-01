# Path Traversal Vulnerability Fixes — 2026-04-07

## Summary

Fixed CRITICAL path traversal vulnerabilities across 9 files where user-controlled input was used directly in `path.join()` without sanitization, allowing potential read/write of arbitrary files.

## Fix Pattern

Two approaches used depending on context:

1. **Input validation** (for IDs/names used in path construction): Regex `^[a-zA-Z0-9_@.\-]+$` + `..` rejection
2. **Realpath + containment check** (for full file paths): `fs.realpath()` resolves symlinks and `..`, then `startsWith()` validates the result is under the allowed directory

## Files Fixed

### 1. `lib/amp-keys.ts`
- **Vuln**: `agentId` used unsanitized in `path.join(AGENTS_DIR, agentId, 'keys')` and similar
- **Fix**: Added `validateAgentId()` helper called by `getKeysDir()`, `getRegistrationsDir()`, and `ensureAgentDirs()` — all downstream functions inherit validation
- **Also fixed**: `provider` parameter in `saveRegistration()`, `loadRegistration()`, `deleteRegistration()` — validated with same regex since used in filenames

### 2. `lib/cozo-db.ts`
- **Vuln**: `config.agentId` used unsanitized in constructor `path.join(os.homedir(), '.aimaestro', 'agents', config.agentId)`
- **Fix**: Added validation at top of constructor before any path construction

### 3. `lib/agent-db-sync.mjs`
- **Vuln**: `agentId` used unsanitized in `agentHasDatabase()` and `initializeAgentDatabase()`
- **Fix**: Added `validateAgentId()` function, called at entry of both functions

### 4. `lib/converter/emitters/gemini.ts`
- **Vuln**: `cmd.name` used directly in `.gemini/commands/${cmd.name}.toml`
- **Fix**: Sanitized with `replace(/[^a-zA-Z0-9_@.\-]/g, '')`, skip if entirely empty after sanitization

### 5. `lib/converter/emitters/codex.ts`
- **Vuln**: `skill.dirName`, `agent.fileName`, `cmd.name` all used unsanitized in paths
- **Fix**: Added `safePathName()` helper, applied to all three before path construction. Skip elements with entirely unsafe names.

### 6. `lib/converter/detect.ts`
- **Vuln**: `absPath` from user input used in `fs.stat()`, `fs.readdir()`, `fs.access()` without containment check
- **Fix**: Added `validateResolvedPath()` that verifies `path.normalize(absPath) === absPath` after `path.resolve()`, rejecting any non-normalized path artifacts

### 7. `app/api/settings/global-elements/install-skill/route.ts`
- **Vuln**: `name` parameter used directly in `path.join(os.homedir(), '.claude', 'skills', name)`
- **Fix**: Added regex validation `^[a-zA-Z0-9_@.\-]+$` + `..` rejection before path construction

### 8. `app/api/settings/mcp-discover/route.ts`
- **Vuln**: `configPath` sanitized with broken `replace(/\.\./g, '')` (e.g. `....//` bypasses it)
- **Fix**: Replaced with `resolve()` + `realpath()` + `startsWith(PLUGINS_BASE + '/')` containment check. Also fixed CLAUDE_PLUGIN_ROOT env var that used the same broken sanitization.

### 9. `app/api/settings/element-content/route.ts`
- **Vuln**: Same broken `replace(/\.\./g, '')` pattern
- **Fix**: Same realpath + containment approach. Added `resolve()` import, used `realpath()` to resolve symlinks, then `startsWith(PLUGINS_BASE + '/')` to validate.

## Verification

- `npx tsc --noEmit` — 0 errors
- All fixes are minimal (input validation only), no unrelated refactoring
