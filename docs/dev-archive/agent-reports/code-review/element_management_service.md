# element-management-service.ts review — COMPLETE
Started: 2026-05-05T00:00:00Z
Completed: 2026-05-05
Status: complete — all 6204 lines reviewed

---

## Critical findings

### CRIT-01 — InstallElement has no authContext parameter and no Gate 0 check
**Location:** `services/element-management-service.ts:246` (function signature)
**Detail:** `InstallElement()` is explicitly listed in the user's required-check list (alongside ChangeTitle, DeleteAgent, SendMessage, etc.) but its function signature accepts no `authContext` argument and makes no call to `gate0Auth()`. The function begins at line ~246 and runs to ~1124. Any caller can invoke it without authentication. All 14 pre-gates and 8 post-gates operate without any auth verification.
**Impact:** Unauthenticated callers can install arbitrary plugins, manipulate role-plugin assignments, trigger `ChangeTitle` recursively via PG04, and write to agent local config.
**Required fix:** Add `authContext: AuthContext` to the parameter signature and call `gate0Auth(authContext, ...)` as the first gate (G00).

---

## Major findings

### MAJ-01 — saveJsonSafe writes non-atomically
**Location:** `services/element-management-service.ts:157-161`
**Detail:** `saveJsonSafe()` writes with `await fs.writeFile(filePath, JSON.stringify(data, null, 2))`. If the process crashes mid-write, the target JSON file (registry.json, teams.json, settings.local.json, etc.) is left partially written and unrecoverable. The standard safe pattern is write to `<file>.tmp`, then `fs.rename()`.
**Impact:** Registry corruption on any unclean shutdown (OOM kill, SIGKILL, power cut). Affects `~/.aimaestro/agents/registry.json`, `teams.json`, `groups.json`.

### MAJ-02 — withSettingsLock is process-local only
**Location:** `services/element-management-service.ts:165-180`
**Detail:** The lock is a `Map<string, Promise<void>>` in process memory. It serialises concurrent writes WITHIN a single Node.js process but provides no cross-process exclusion. In any scenario where two Node.js processes share the same JSON files (PM2 cluster mode, headless + full mode running simultaneously, test harness + dev server), concurrent writes to the same file are unprotected and can interleave.
**Impact:** Silent data loss / partial-write corruption when two server processes are active simultaneously.

### MAJ-03 — CommonJS require() mixed with ES module imports in resolveMarketplaceName
**Location:** `services/element-management-service.ts:1131`
**Detail:** `const { CUSTOM_MARKETPLACE_NAME: CMN } = require('@/lib/ecosystem-constants')` uses CommonJS dynamic require inside a file that otherwise uses top-level ES module `import` statements. Works under tsx/ts-node with module interop enabled, but will break under strict `"type": "module"` ESM execution or any bundler that does not polyfill `require`. The correct pattern is a top-level `import { CUSTOM_MARKETPLACE_NAME } from '@/lib/ecosystem-constants'`.

### MAJ-04 — Legacy helpers throw instead of returning Result objects
**Location:** `services/element-management-service.ts:1147-1667`
**Detail:** The following internal helpers all throw `Error` on failure rather than returning a `Result`-style object:
- `installPluginLocally()` (lines 1147-1234) — throws
- `uninstallPluginLocally()` (lines 1239-1321) — throws
- `autoAssignRolePluginForTitle()` (lines 1368-1419) — throws
- `installPlugin()` (lines 1485-1538) — throws
- `uninstallPlugin()` (lines 1544-1589) — throws
- `enablePlugin()` / `disablePlugin()` (lines 1595-1667) — throw

Callers are spread across the Change* pipelines; any uncaught throw from these helpers surfaces as an unhandled rejection and bypasses the Result-error-propagation pattern used by the rest of the codebase.

---

## Minor findings

### MIN-01 — Wrong gate label in InstallElement EXE catch block
**Location:** `services/element-management-service.ts:768`
**Detail:** The catch block for the EXE (execution) section of `InstallElement` labels its error message `"G09: Action..."` — reusing the gate label for Gate 9 (role-plugin R9.13 guard). The label should be `"EXE:"` to match the surrounding code convention and avoid confusion during debugging.

### MIN-02 — Duplicate "G14c" label in ChangeTitle
**Location:** `services/element-management-service.ts:2191` and `services/element-management-service.ts:2237`
**Detail:** Two separate operations inside ChangeTitle carry the label `"G14c"`. Line 2191 labels the ledger emit for the old title's role-plugin uninstall as `G14c`; line 2237 labels the actual role-plugin uninstall operation also as `G14c`. One of these should be `G14d` (or similar) to match the sequential labeling convention used elsewhere. The duplicate label causes confusion when cross-referencing pipeline output against gate documentation.

---

## Critical findings (continued)

### CRIT-02 — ChangeMarketplace functions accept authContext but completely discard it
**Location:** `services/element-management-service.ts:3066-3169` (`CreateMarketplace`, `DeleteMarketplace`, `UpdateMarketplace`, `ChangeMarketplace`)
**Detail:** All four marketplace functions declare their authContext parameter with an underscore prefix (`_authContext: AuthContext`). TypeScript treats this as "accepted but intentionally unused". None of the four functions call `gate0Auth()`. None check `!_authContext`. Marketplace operations (adding, removing, updating external plugin sources) are security-sensitive: an unauthenticated caller can add a malicious marketplace, update an existing one to redirect to a malicious repo, or delete a marketplace that other agents depend on. The required-check list names these functions explicitly.
**Impact:** Unauthenticated callers can manipulate the plugin marketplace registry. No auth bypass is required — the parameter is accepted and thrown away.
**Required fix:** Remove underscore prefix, add null-guard `if (!authContext) { ... return result }`, then call `gate0Auth(authContext, ...)` as the first gate.

### CRIT-03 — ChangeSkill accepts authContext but completely discards it
**Location:** `services/element-management-service.ts:3175-3282`
**Detail:** `ChangeSkill` declares `_authContext: AuthContext` (underscore prefix, intentionally unused). No `gate0Auth()` call is present. ChangeSkill writes to the agent's local Claude config directory; an unauthenticated caller can install, remove, or replace skill files in any agent's working directory.
**Impact:** Unauthenticated skill manipulation across all agents.
**Required fix:** Same pattern as CRIT-02 — remove underscore, add null-guard, call `gate0Auth()`.

---

## Major findings (continued)

### MAJ-05 — ChangePlugin Gate G00 is conditional (null authContext bypasses scope check)
**Location:** `services/element-management-service.ts:2703-2709`
**Detail:** Gate G00 of `ChangePlugin` reads `if (authContext) { ... gate0Auth call ... }`. When `authContext` is null or undefined, the entire IBCT scope check is silently skipped and execution continues. This contrasts with `ChangeTitle` (line 1728) which hard-rejects: `if (!authContext) { result.error = ...; return result }`. The conditional form means any caller that omits authContext bypasses both the null guard and the authorization check.
**Impact:** Unauthenticated callers can install or uninstall plugins on any agent, bypassing the IBCT scope enforcement that distinguishes local vs user scope operations.
**Required fix:** Replace `if (authContext) { gate0Auth() }` with the hard-reject pattern: `if (!authContext) { result.error = 'authContext is mandatory'; return result }` followed by unconditional `gate0Auth(authContext, ...)`.

### MAJ-06 — ChangeMCP has no gate0Auth call
**Location:** `services/element-management-service.ts:3432-3494`
**Detail:** `ChangeMCP` accepts `authContext: AuthContext` (no underscore), passes it only to `tryEmitLedgerOp`, and makes no `gate0Auth()` call. There is no null check and no authorization enforcement. MCP server configuration is sensitive — adding or removing an MCP server changes what tools an agent can invoke.
**Impact:** Unauthenticated callers can modify any agent's MCP server configuration.
**Required fix:** Add null-guard then `gate0Auth()` before any state-touching logic.

### MAJ-07 — ChangeLSP has no gate0Auth call and writes non-atomically
**Location:** `services/element-management-service.ts:3500-3576`
**Detail:** `ChangeLSP` accepts `authContext: AuthContext` (no underscore) and passes it only to `tryEmitLedgerOp`. No `gate0Auth()` call. Additionally, the `.lsp.json` file is written with a direct `fs.writeFile()` call (same non-atomic pattern as MAJ-01's `saveJsonSafe`). A crash mid-write leaves the LSP config file corrupted.
**Impact:** Unauthenticated LSP configuration changes. LSP config file corruption on unclean shutdown.
**Required fix:** Add null-guard + `gate0Auth()`. Use temp-file + `fs.rename()` for atomic write.

### MAJ-08 — ChangeHook has no gate0Auth call
**Location:** `services/element-management-service.ts:3587-3686`
**Detail:** `ChangeHook` accepts `authContext: AuthContext` (no underscore), passes it only to `tryEmitLedgerOp`. No `gate0Auth()` call. Hooks execute arbitrary code on events; unauthenticated hook installation is a code-injection vector.
**Impact:** Unauthenticated callers can install arbitrary hook scripts in any agent's config.
**Required fix:** Add null-guard then `gate0Auth()` before hook file operations.

### MAJ-09 — ChangeTeam Gate 0 incomplete (null-guard present but no authorization check)
**Location:** `services/element-management-service.ts:3692-3871` (null check at line 3712)
**Detail:** `ChangeTeam` has a correct null-guard (`if (!authContext) { result.error = ...; return result }`) but never calls `gate0Auth()`. The null check only prevents a crash; it does not enforce agent-vs-owner authorization. Any agent with a fabricated non-null authContext (valid `agentId` but wrong `governanceTitle`) can perform team membership changes.
**Impact:** Insufficient authorization for team membership mutations. An agent with the wrong title can add/remove members, dissolve teams, or bypass COS-only restrictions.
**Required fix:** After the existing null check, add `gate0Auth(authContext, ...)` before any team state modifications.

---

## Minor findings (continued)

### MIN-03 — Second CommonJS require() in ChangeClient
**Location:** `services/element-management-service.ts:~4329` (inside `isRolePluginCompatibleWithClient` helper)
**Detail:** Same pattern as MAJ-03: a `require('@/lib/ecosystem-constants')` call inside an otherwise ESM module. Same breakage conditions apply (strict ESM, bundlers without `require` polyfill).
**Impact:** Same as MAJ-03 — runtime failure under strict ESM execution.
**Required fix:** Replace with a top-level `import` or a dynamic `await import(...)`.

### MIN-04 — Non-atomic .index.json write in CreateAgent G12
**Location:** `services/element-management-service.ts:6146`
**Detail:** The AMP agent-name→UUID index file (`~/.agent-messaging/agents/.index.json`) is written with a direct `fsG12.writeFile(indexPath, ...)` call without the temp-file + rename pattern. If the process crashes mid-write, the index file is left partially written and corrupted. The block is explicitly labeled "best effort" and has a surrounding catch, but a partially-written file is worse than a missing file because subsequent `JSON.parse` will throw rather than falling back to empty-object default.
**Impact:** AMP name-based message routing fails for ALL agents after a crash during `CreateAgent` G12. Recovery requires manual deletion of the corrupted index file.
**Required fix:** Write to `<indexPath>.tmp`, then `fs.rename(<indexPath>.tmp, indexPath)`. Alternatively, since this is explicitly best-effort, catch the JSON.parse error and treat a malformed file as an empty index.

---

## Summary: Gate 0 compliance matrix

| Function | null-guard | gate0Auth | Status |
|---|---|---|---|
| InstallElement | absent (no param) | absent | CRIT-01 |
| ChangeTitle | present (line 1728) | present (line 1732) | OK |
| ChangePlugin | present (line ~2703) | conditional — skipped if null | MAJ-05 |
| CreateMarketplace / Delete / Update / ChangeMarketplace | present (_authContext, not checked) | absent | CRIT-02 |
| ChangeSkill | present (_authContext, not checked) | absent | CRIT-03 |
| ChangeMCP | absent (no null check) | absent | MAJ-06 |
| ChangeLSP | absent (no null check) | absent | MAJ-07 |
| ChangeHook | absent (no null check) | absent | MAJ-08 |
| ChangeTeam | present (line 3712) | absent | MAJ-09 |
| ChangeName | present | present | OK |
| ChangeFolder | present | present | OK |
| ChangeAvatar | present | present | OK |
| ChangeCLIArgs | present | present | OK |
| ChangeClient | present | present | OK |
| DeleteTeam | present + password | present | OK |
| DeleteAgent | present | present | OK |
| CreateAgent | authContext in desired.authContext | gate checked via G01d IBCT | OK (different pattern) |

## Summary: Finding counts

| Severity | Count |
|---|---|
| CRITICAL | 3 (CRIT-01, CRIT-02, CRIT-03) |
| MAJOR | 9 (MAJ-01 through MAJ-09) |
| MINOR | 4 (MIN-01 through MIN-04) |
| **TOTAL** | **16** |
