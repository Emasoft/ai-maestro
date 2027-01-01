# Code Correctness Report: Converter Library and Services

**Agent:** caa-code-correctness-agent
**Domain:** converter-services
**Files audited:** 14
**Date:** 2026-04-03T15:55:00Z

## MUST-FIX

### [CC-D2-001] `as T ?? null` operator precedence: type assertion lies to compiler about agent fields
- **File:** `lib/converter/parsers/shared.ts`:208-221
- **Severity:** MUST-FIX
- **Category:** type-safety
- **Confidence:** CONFIRMED
- **Description:** In `parseMarkdownAgentsDir()`, the pattern `data.model as string ?? null` uses TypeScript `as` which binds tighter than `??`. This evaluates as `(data.model as string) ?? null`. When `data.model` is a non-string truthy value (e.g., a number like `3` or boolean `true`), the `as string` assertion silently succeeds at compile time but the runtime value remains a number/boolean. The `?? null` fallback doesn't trigger because the value isn't nullish. This means `model`, `reasoningEffort`, `permissionMode`, `isolation`, and `memory` fields can hold non-string values while the type system claims `string | null`.

  The same pattern is used for `temperature` (`as number`) and `maxTurns` (`as number`) — a string value like `"0.5"` from YAML frontmatter would pass through as a string while the type says `number | null`.

- **Evidence:**
```typescript
// shared.ts:208-221
model: data.model as string ?? null,
temperature: data.temperature as number ?? null,
reasoningEffort: (data.effort ?? data.reasoningEffort ?? data.variant) as string ?? null,
permissionMode: data.permissionMode as string ?? null,
maxTurns: data.maxTurns as number ?? null,
timeoutMins: data.timeoutMins as number ?? null,
isolation: data.isolation as string ?? null,
mcpServers: data.mcpServers as Record<string, unknown> ?? null,
hooks: data.hooks as Record<string, unknown> ?? null,
memory: data.memory as string ?? null,
```
- **Fix:** Use safe coercion helpers similar to what was done for skill fields. Create `asNumberOrNull(val)` and apply `asStringOrNull()` to all string agent fields. For example:
```typescript
model: asStringOrNull(data.model),
temperature: typeof data.temperature === 'number' ? data.temperature : null,
```

### [CC-D2-002] Same `as T ?? null` pattern in codex parser agent fields
- **File:** `lib/converter/parsers/codex.ts`:91-96
- **Severity:** MUST-FIX
- **Category:** type-safety
- **Confidence:** CONFIRMED
- **Description:** The Codex `parseTomlAgents()` function uses the same unsafe `as string ?? null` pattern for `model` and `reasoningEffort`. TOML parsing could yield unexpected types.
- **Evidence:**
```typescript
// codex.ts:91,93
model: data.model as string ?? null,
reasoningEffort: data.model_reasoning_effort as string ?? null,
```
- **Fix:** Replace with `asStringOrNull(data.model)` and `asStringOrNull(data.model_reasoning_effort)`.

### [CC-D2-003] Same `as T ?? null` pattern in kiro parser agent fields
- **File:** `lib/converter/parsers/kiro.ts`:96-108
- **Severity:** MUST-FIX
- **Category:** type-safety
- **Confidence:** CONFIRMED
- **Description:** Kiro `parseKiroAgents()` uses the same unsafe pattern for `model`, `tools`, `mcpServers`, and `hooks`.
- **Evidence:**
```typescript
// kiro.ts:96,99,106,108
model: data.model as string ?? null,
tools: data.tools as string[] ?? null,
mcpServers: data.mcpServers as Record<string, unknown> ?? null,
hooks: data.hooks as Record<string, unknown> ?? null,
```
- **Fix:** Use `asStringOrNull` for `model`. For `tools`, validate it's actually a `string[]`. For objects, use `asRecordOrNull` or a similar helper.

### [CC-D2-004] `asRecordOrNull` returns unchecked `Record<string, string>` — values may not be strings
- **File:** `lib/converter/parsers/shared.ts`:25-28
- **Severity:** MUST-FIX
- **Category:** type-safety
- **Confidence:** CONFIRMED
- **Description:** `asRecordOrNull` claims to return `Record<string, string> | null` but only checks `typeof val === 'object' && !Array.isArray(val)`. The values inside the object are never validated — they could be numbers, booleans, nested objects, etc. Any consumer trusting the return type (`Record<string, string>`) could break when encountering non-string values. This particularly affects `SkillIR.metadata` which is typed as `Record<string, string> | null`.
- **Evidence:**
```typescript
export function asRecordOrNull(val: unknown): Record<string, string> | null {
  if (val == null) return null
  if (typeof val === 'object' && !Array.isArray(val)) return val as Record<string, string>
  return null
}
```
- **Fix:** Either (a) validate that all values are strings (coercing or filtering non-strings), or (b) change the return type to `Record<string, unknown> | null` to honestly represent the data. Option (a) is preferable since consumers expect `Record<string, string>`:
```typescript
export function asRecordOrNull(val: unknown): Record<string, string> | null {
  if (val == null) return null
  if (typeof val !== 'object' || Array.isArray(val)) return null
  const result: Record<string, string> = {}
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (v != null) result[k] = String(v)
  }
  return Object.keys(result).length > 0 ? result : null
}
```

## SHOULD-FIX

### [CC-D2-005] `scanRepo` and `pushToGitHub` double-increment `activeOps` concurrency counter (PRE-EXISTING)
- **File:** `services/plugin-builder-service.ts`:736-754 and 827-846
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** Both `scanRepo()` and `pushToGitHub()` increment `activeOps` via the `activeOpsLock` mutex (line 740, 832), then also call `acquireSlot()` which increments `activeOps` a second time. The `finally` block only calls `release()` (from `acquireSlot`), and `runBuild` uses `activeOps = Math.max(0, activeOps - 1)` in its finally. But for `scanRepo`/`pushToGitHub`, the first increment from `activeOpsLock` is never decremented. Over time, this will permanently exhaust the concurrency pool after `MAX_CONCURRENT_OPS` (3) scan/push operations, blocking all future operations.

  **NOTE:** This is a pre-existing bug, not introduced by this PR. Flagging because it's in a file listed in the audit domain.

- **Evidence:**
```typescript
// Line 738-744: First increment via activeOpsLock
activeOpsLock = activeOpsLock.then(() => {
  if (activeOps < MAX_CONCURRENT_OPS) {
    activeOps++           // INCREMENT 1 — never decremented
    didIncrement = true
  }
  resolve()
})

// Line 754: Second increment via acquireSlot()
const release = await acquireSlot()  // INCREMENT 2 — decremented in finally

// Line 792-794: Only releases acquireSlot's increment
finally {
  release()  // Only undoes INCREMENT 2
}
```
- **Fix:** Remove the `activeOpsLock` mutex section entirely from `scanRepo` and `pushToGitHub`. The `acquireSlot()` function already provides the same atomic check-and-increment with proper release semantics.

### [CC-D2-006] `scanRepo` does not clean up `scanDir` on success path
- **File:** `services/plugin-builder-service.ts`:752-794
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** `scanRepo` creates a temp directory `scanDir` via `mkdtemp`. On error, it cleans up the directory (line 773). On success (line 767-770), it returns the result but never removes `scanDir`. This means every successful repo scan leaves a git clone on disk in `/tmp/ai-maestro-scan-*`, accumulating indefinitely.

  **NOTE:** Pre-existing, not introduced by this PR.

- **Evidence:**
```typescript
const scanDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-maestro-scan-'))
try {
  await execPromise('git', ['clone', ...])
  const skills = await findSkillsInDir(scanDir)
  const scripts = await findScriptsInDir(scanDir)
  return { data: { url, ref, skills, scripts }, status: 200 }
  // ^^^ scanDir not cleaned up on success!
} catch (error: unknown) {
  await fs.rm(scanDir, { recursive: true, force: true }).catch(...)
  // ...
}
```
- **Fix:** Move cleanup to the `finally` block so it happens on both success and error paths:
```typescript
finally {
  release()
  await fs.rm(scanDir, { recursive: true, force: true }).catch(() => {})
}
```

### [CC-D2-007] Headless router host-tools POST does not forward original request headers
- **File:** `services/headless-router.ts`:2784-2802
- **Severity:** SHOULD-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** The host-tools POST handler creates a `NextRequest` with only `Content-Type: application/json` header. It does not forward the original request's headers (authorization, cookies, custom headers). If the `host-tools/route.ts` POST handler reads auth headers or other request headers, they will be missing in headless mode.

  This is a consistent pattern across ALL headless router POST handlers (marketplaces, global-plugins, etc.), so it appears intentional for Phase 1 (no auth). However, when Phase 2 adds authentication, all these routes will silently lose auth context in headless mode.

- **Evidence:**
```typescript
const fakeReq = new NextRequest('http://localhost/api/settings/host-tools', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },  // Only this header forwarded
  body: JSON.stringify(body),
})
```
- **Fix:** Forward the original request's headers to the `NextRequest`. At minimum, forward auth-related headers:
```typescript
const fakeReq = new NextRequest('http://localhost/api/settings/host-tools', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...(req.headers.authorization ? { authorization: req.headers.authorization } : {}),
  },
  body: JSON.stringify(body),
})
```

### [CC-D2-008] Redundant marketplace skill validation in `validateBuildConfig`
- **File:** `services/plugin-builder-service.ts`:284-378
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The `validateBuildConfig` function validates marketplace skills **four separate times** (lines 284-299, 301-315, 317-341, 355-378). Each block re-checks `skill.marketplace` and `skill.plugin` with overlapping but slightly different validation logic. This is not a correctness bug per se (the validations don't contradict), but the redundancy makes the code fragile — a future change to one block could introduce inconsistency with the others. It also means marketplace skills are checked 4x while core/repo skills are checked once.

  **NOTE:** Pre-existing, not introduced by this PR.

- **Evidence:** Four consecutive `if (skill.type === 'marketplace')` blocks at lines 284, 301, 317, 355, each re-validating the same fields.
- **Fix:** Consolidate all marketplace validation into a single comprehensive `if (skill.type === 'marketplace')` block.

## NIT

### [CC-D2-009] Description length warning uses magic number 250
- **File:** `lib/converter/emitters/shared.ts`:30-32
- **Severity:** NIT
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The 250-character description limit is hardcoded as a magic number. This limit comes from Claude Code's `/skills` listing truncation. It should be extracted to a named constant for clarity and maintainability.
- **Evidence:**
```typescript
if (skill.description && skill.description.length > 250) {
  warnings.push(`Skill "${skill.name}" description is ${skill.description.length} chars (Claude Code caps /skills listing at 250)`)
}
```
- **Fix:** Extract `const CLAUDE_SKILL_DESCRIPTION_MAX = 250` as a named constant.

### [CC-D2-010] Gemini emitter command TOML escape is incomplete
- **File:** `lib/converter/emitters/gemini.ts`:96-98
- **Severity:** NIT
- **Category:** logic
- **Confidence:** LIKELY
- **Description:** When converting commands to Gemini TOML format, the code only escapes triple-double-quotes (`"""`) by replacing them with triple-single-quotes (`'''`). However, TOML multi-line strings delimited by `"""` also need to handle literal backslash sequences and other edge cases. If command content contains backslash-escapes or bare `\` at end of line, the TOML may be malformed.
- **Evidence:**
```typescript
const escapedContent = cmd.content.replace(/"""/g, "'''")
const tomlContent = `name = "${cmd.name}"\ndescription = "Converted command"\nprompt = """\n${escapedContent}\n"""\n`
```
- **Fix:** Use the TOML utility (`stringifyToml`) for proper escaping, or at minimum also escape backslash sequences.

### [CC-D2-011] `cmd.name` not escaped in YAML/TOML frontmatter string
- **File:** `lib/converter/emitters/codex.ts`:170-173, `lib/converter/emitters/kiro.ts`:154-156
- **Severity:** NIT
- **Category:** security
- **Confidence:** LIKELY
- **Description:** In the Codex and Kiro emitters, when commands are converted to skills, the frontmatter is constructed via template literal with `cmd.name` injected directly into YAML. If a command name contains YAML-special characters (colons, quotes, etc.), the output YAML will be malformed.
- **Evidence:**
```typescript
// codex.ts:170
content: `---\nname: ${cmd.name}\ndescription: "${desc.replace(/"/g, '\\"')}"\n---\n\n${body}`,
// kiro.ts:155
content: `---\nname: ${cmd.name}\ndescription: "Converted from command /${cmd.name}"\n---\n\n${cmd.content}`,
```
- **Fix:** Quote the name value in YAML: `name: "${cmd.name.replace(/"/g, '\\"')}"` or use the `stringifyFrontmatter` utility.

### [CC-D2-012] Kiro emitter casts `extraResources` items to `string[]` without validation
- **File:** `lib/converter/emitters/kiro.ts`:82-83
- **Severity:** NIT
- **Category:** type-safety
- **Confidence:** LIKELY
- **Description:** When spreading Kiro extras resources back into the resources array, the code casts `value as string[]` without verifying all items are strings.
- **Evidence:**
```typescript
if (key === 'resources' && Array.isArray(value)) {
  resources.push(...(value as string[]))
```
- **Fix:** Filter to strings: `resources.push(...value.filter((v): v is string => typeof v === 'string'))`

## CLEAN

Files with no issues found:
- `lib/converter/types.ts` — Clean. The `paths: string[] | null` addition to `SkillIR` is correctly typed and placed.
- `lib/converter/parsers/claude.ts` — Clean. Now uses safe coercion helpers correctly.
- `lib/converter/parsers/opencode.ts` — Clean. Same safe coercion pattern as Claude.
- `lib/converter/parsers/gemini.ts` — Clean. Correctly sets `paths: null` for Gemini's minimal skill IR.
- `lib/converter/emitters/opencode.ts` — Clean. Correctly strips `paths` and warns about lossy conversion.
- `services/cross-client-skill-service.ts` — Clean. The new `force` param, skill name validation, symlink skipping, depth limit, and opencode support are all correctly implemented.

## Test Coverage Notes

- No test files were found in the audit domain. The converter library (parsers, emitters, shared helpers) and service functions appear to lack unit tests entirely.
- The `asStringOrNull`, `asRecordOrNull`, `asPathsOrNull` helpers should have unit tests covering edge cases (numbers, booleans, nested objects, empty arrays, mixed-type arrays).
- The `copyDir` symlink-skipping behavior (cross-client-skill-service.ts) should be tested.
- The `findSkillSource` path traversal guard (`/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/`) should be tested with malicious inputs.

## Self-Verification

- [x] I read every file in my domain COMPLETELY (all lines, not skimmed, not grep-only)
- [x] For each finding, I included the exact file:line reference
- [x] For each finding, I included the actual code snippet as evidence
- [x] I verified each finding by tracing the code flow (not just pattern matching)
- [x] I categorized findings correctly:
      MUST-FIX = type-safety lies that can cause downstream data corruption
      SHOULD-FIX = resource leaks and pre-existing logic bugs in audited files
      NIT = style, minor correctness, edge-case issues
- [x] My finding IDs use the assigned prefix: CC-D2-001, -002, ...
- [x] My report file uses the specified path: D2-converter-services.md
- [x] I did NOT report issues outside my assigned domain files
- [x] I noted code paths that appear to lack test coverage
- [x] My report has all required sections: MUST-FIX, SHOULD-FIX, NIT, CLEAN
- [x] I listed CLEAN files explicitly (files with no issues)
- [x] Total finding count in my return message matches the actual count in the report (12 findings)
- [x] My return message to the orchestrator is exactly 1-2 lines
