# TypeScript Build Error Fix Report
Generated: 2026-03-23

## Task
Fixed all TypeScript build errors caused by the rechecker deleting/corrupting live code across 4 files.

## Errors Fixed (35 total → 0)

### components/plugin-builder/RepoScanner.tsx
- Line 210: `skillName` does not exist in type → changed `skillName: skill.name` to `name: skill.name` (property was renamed in the type)

### components/plugin-builder/SkillPicker.tsx
- Line 8: Import conflict with local `getSkillKey` declaration → removed local duplicate declaration, kept the import from `@/types/plugin-builder`
- Line 54: `RepoSkillInfo` not found → added `import type { RepoSkillInfo } from '@/types/plugin-builder'`
- Also removed `getSkillKey` from `useMemo` deps array (now a stable module import)

### services/headless-router.ts
- Lines 219/221: Duplicate `getTeamTask` import → removed one duplicate
- Line 1117: Orphaned unreachable code block after catch (using undefined `result`) → removed the orphaned block (it was a duplicate of lines 1100-1110 already inside the try block)

### services/teams-service.ts
- Lines 394/430: Two exported functions named `getTeamTask` → removed the older simpler sync function, kept the newer async one with governance/ACL check and GitHub backing (which matches headless-router's 3-arg call)

### services/plugin-builder-service.ts (28 errors)
- `c` is not defined in `validateBuildConfig` → function signature changed from `PluginBuildConfig` to `unknown`, added `const c = config as PluginBuildConfig`, updated all config references to `c`
- `skill.skillName` does not exist (×3) → changed to `skill.name` (type uses `name` not `skillName`)
- `SAFE_NAME_RE` not defined → replaced with existing `SAFE_PATH_SEGMENT_RE`
- `staleIds`, `cleanupPromises`, `idsToDelete` not defined → removed orphaned code block after `finally` in `evictStaleBuildResults` (was leftover from old implementation)
- `sanitizedPlugin`, `sanitizedMarketplace` not defined → replaced with `group.plugin` and `group.marketplace` in `generateManifest`
- `opIncremented` not defined in `buildPlugin` catch → removed (decrement handled by `finally` + `release()`)
- `buildId`, `buildDir` duplicate declarations → removed the rechecker-inserted duplicate preamble block (lines 619-649)
- `config: unknown` not assignable to `PluginBuildConfig` → added `as PluginBuildConfig` casts after validation
- `PluginManifest` has no `name`/`version` properties → changed `config.manifest.name/version` to `config.manifest.plugin.name/version` in `pushToGitHub`
- `execPromise` returns `{ stdout, stderr }` not a string → changed `value.trim()` to `value.stdout.trim()` in `resolveGitConfigValue`
- `stderr` not defined in `scanRepo` catch → removed the `detail` variable, use `message` directly (stderr was already appended to `message` on the line above)

## Test Results
- `npx tsc --noEmit`: 0 errors
- `yarn build`: SUCCESS (22.53s, all pages compiled)
