# Converter Library Audit Report

**Date:** 2026-04-02
**Scope:** All files in `lib/converter/`, `services/cross-client-conversion-service.ts`, and related API routes
**TypeScript compilation:** CLEAN (0 errors from `npx tsc --noEmit`)
**Dependencies:** `gray-matter` (^4.0.3) and `smol-toml` (^1.6.0) both present in `package.json`

---

## CRITICAL BUGS

### BUG-1: Agent conflict detection is completely broken (conflicts.ts, ~line 67-68)

**File:** `lib/converter/conflicts.ts`
**Lines:** 66-68

```typescript
const isAgentFile = file.type === 'agents' && (
  file.path.endsWith('.md') || file.path.endsWith('.toml') || file.path.endsWith('.json')
) && !file.path.includes('/')  // Top-level agent files only, not prompt files
```

**Bug:** All agent output paths contain `/` (e.g., `.claude/agents/my-agent.md`, `.codex/agents/my-agent.toml`). The condition `!file.path.includes('/')` evaluates to `false` for every agent file, so `isAgentFile` is always `false`. Agent name conflicts are never detected.

**Impact:** The `checkStandaloneConflicts()` function silently skips all agent files. Users can accidentally overwrite existing agent definitions without warning.

**Fix:** Replace the `!file.path.includes('/')` heuristic with a check that excludes only prompt files (e.g., Kiro's `*-prompt.md` files):

```typescript
const isAgentFile = file.type === 'agents' && (
  file.path.endsWith('.md') || file.path.endsWith('.toml') || file.path.endsWith('.json')
) && !file.path.endsWith('-prompt.md')  // Exclude Kiro prompt files
```

---

### BUG-2: `timeoutMins` field silently dropped for ALL markdown targets (emitters/shared.ts, ~line 121)

**File:** `lib/converter/emitters/shared.ts`
**Lines:** 114-127

The `emitMarkdownAgent()` function emits most AgentIR fields to YAML frontmatter, but `timeoutMins` is missing from the output. It handles `maxTurns` (line 121), `temperature` (line 116), etc., but there is no line for `timeoutMins`.

**Impact:** Agent timeout configuration is silently lost when converting to any markdown-based target (Claude, Gemini, OpenCode). The Gemini emitter's fieldMapping `{ 'timeoutMins': 'timeout_mins' }` does nothing because `fm.timeoutMins` was never populated.

**Fix:** Add after line 121:

```typescript
if (agent.timeoutMins !== null) fm.timeoutMins = agent.timeoutMins
```

---

### BUG-3: `listClientElements` produces wrong root path for OpenCode user scope (cross-client-conversion-service.ts, ~line 81)

**File:** `services/cross-client-conversion-service.ts`
**Lines:** 79-84

```typescript
if (scope === 'user') {
  rootDir = resolveHomePath(provider.userConfigDir).replace(/\/\.[^/]+$/, '')
}
```

The regex `/\/\.[^/]+$/` strips the last path segment if it starts with a dot. OpenCode's `userConfigDir` is `~/.config/opencode`. After resolving `~`, the path is `~/.config/opencode`. The regex does NOT match because the last segment is `opencode` (no dot prefix). Result: `rootDir` = `~/.config/opencode`.

The scanner then looks for `.opencode/skills/` relative to that path, resulting in `~/.config/opencode/.opencode/skills/` -- which doesn't exist.

**Impact:** `listClientElements('opencode', 'user')` always returns empty results for OpenCode.

**Fix:** Use the home directory directly instead of deriving it from the config dir:

```typescript
if (scope === 'user') {
  rootDir = process.env.HOME || '/root'
}
```

Or better, resolve from `userConfigDir` by navigating to the directory's parent that matches the `configDir` depth. But since all parsers build element paths from `provider.skillsPath` (which is relative to root), using HOME is correct for user scope.

---

## MEDIUM BUGS

### BUG-4: Unused import in Claude emitter (emitters/claude.ts, line 12)

**File:** `lib/converter/emitters/claude.ts`
**Line:** 12

```typescript
import { stringifyFrontmatter } from '../utils/frontmatter'
```

`stringifyFrontmatter` is imported but never used in this file. The emitter delegates to `emitSkill()` and `emitMarkdownAgent()` from `./shared`, which call `stringifyFrontmatter` internally.

**Impact:** Dead import. No runtime effect, but increases bundle size marginally and confuses readers.

**Fix:** Remove the import.

---

### BUG-5: Gemini `collapseArgsToGemini` leaves orphaned text around removed args (emitters/gemini.ts, ~line 19-28)

**File:** `lib/converter/emitters/gemini.ts`
**Lines:** 19-28

```typescript
function collapseArgsToGemini(body: string): string {
  const seen = new Set<string>()
  return body.replace(/\{\{([^}]+)\}\}/g, (match, argName: string) => {
    const trimmed = argName.trim().toLowerCase()
    if (trimmed === 'args') return match
    if (seen.has('collapsed')) return '' // Remove subsequent named args
    seen.add('collapsed')
    return '{{args}}'
  })
}
```

When body has multiple named args like `{{first_name}} and {{last_name}}`, the first is replaced with `{{args}}` and the second with empty string `''`, producing: `{{args}} and  to say hello` -- note the orphaned `and` and extra space.

**Impact:** Converted Gemini skills may have garbled body text when original had multiple inline arg placeholders.

**Fix:** This is documented as lossy, but the function could be improved by replacing all named args with `{{args}}` and then deduplicating:

```typescript
function collapseArgsToGemini(body: string): string {
  const result = body.replace(/\{\{([^}]+)\}\}/g, (match, argName: string) => {
    const trimmed = argName.trim().toLowerCase()
    if (trimmed === 'args') return match
    return '{{args}}'
  })
  // Deduplicate consecutive {{args}}
  return result.replace(/(\{\{args\}\})(\s*\{\{args\}\})+/g, '{{args}}')
}
```

This is still lossy (Gemini can't have named args), but the output is cleaner.

---

### BUG-6: `convert-skill/route.ts` POST always uses `scope: 'user'`, ignoring body.scope (convert-skill/route.ts, ~line 38)

**File:** `app/api/settings/global-elements/convert-skill/route.ts`
**Lines:** 34-40

```typescript
const result = await convertElements({
  source,
  targetClient: targetClient as ProviderId,
  elements: elements as ElementType[] | undefined,
  scope: 'user',      // ← Hardcoded
  dryRun: Boolean(dryRun),
})
```

The `scope` is hardcoded to `'user'` and the request body's `scope`, `projectDir`, and `force` fields are not passed through.

**Impact:** Cannot convert elements to project scope via API. The `force` option is also unreachable.

**Fix:** Destructure and pass through the body fields:

```typescript
const { source, targetClient, elements, dryRun, scope, projectDir, force } = body
// ...
const result = await convertElements({
  source,
  targetClient: targetClient as ProviderId,
  elements: elements as ElementType[] | undefined,
  scope: scope || 'user',
  projectDir,
  dryRun: Boolean(dryRun),
  force: Boolean(force),
})
```

---

### BUG-7: Kiro emitter `file://` URI prefix wrong for agent prompts (emitters/kiro.ts, ~line 56)

**File:** `lib/converter/emitters/kiro.ts`
**Line:** 56

```typescript
agentJson.prompt = `file://${promptFileName}`
```

But the Kiro parser resolves `file://` URIs relative to the agents directory:

```typescript
// parsers/kiro.ts, line 50
const filePath = path.join(agentsDir, prompt.slice(7))
```

The emitter creates the prompt file at `.kiro/agents/${promptFileName}`, which is the correct location. The `file://` URI is just the filename (e.g., `file://my-agent-prompt.md`), and the parser does `path.join(agentsDir, 'my-agent-prompt.md')`. This is correct for round-tripping Kiro → ... → Kiro.

However, if the original Kiro agent used a `file://` URI with a subdirectory (e.g., `file://prompts/main.md`), the conversion would flatten it to `file://my-agent-prompt.md`, losing the original path structure. This is a minor data loss.

**Impact:** Minor - only affects Kiro→X→Kiro round trips with subdirectory-based prompt URIs.

---

### BUG-8: Missing `try/catch` on `convertElements` POST route (convert-skill/route.ts)

**File:** `app/api/settings/global-elements/convert-skill/route.ts`
**Lines:** 34-45

The `convertElements()` call is NOT wrapped in try/catch. If `downloadGitHubRepo` throws a network error or `convert()` throws an unexpected exception (e.g., TOML parse error that wasn't caught internally), the API returns a 500 with an unhelpful error message.

**Impact:** Network errors or unexpected parser failures surface as unhandled exceptions.

**Fix:** Wrap in try/catch:

```typescript
try {
  const result = await convertElements({ ... })
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }
  return NextResponse.json(result)
} catch (err) {
  return NextResponse.json(
    { error: err instanceof Error ? err.message : 'Conversion failed' },
    { status: 500 }
  )
}
```

---

## LOW SEVERITY ISSUES

### LOW-1: Redundant `fs/promises` dynamic import in Claude parser (parsers/claude.ts, lines 57, 107, 125)

**File:** `lib/converter/parsers/claude.ts`

The file already has `import fs from 'fs/promises'` at the top... actually, no. Let me check:

Looking again at `parsers/claude.ts` line 57:
```typescript
const { readdir } = await import('fs/promises')
```

The file does NOT have a top-level `import fs from 'fs/promises'`. It uses dynamic imports for `readdir` in multiple places (lines 57, 107, 125) and also dynamic imports for `fileExists` (line 178). This is unnecessary overhead -- `fs/promises` is a core Node.js module and can be statically imported.

**Fix:** Add `import fs from 'fs/promises'` at the top and replace `const { readdir } = await import('fs/promises')` with `const entries = await fs.readdir(...)`.

---

### LOW-2: Same `replaceAll` function duplicated in args.ts and body.ts

**File:** `lib/converter/rewrite/args.ts` (lines 21-30) and `lib/converter/rewrite/body.ts` (lines 16-25)

Both files define identical `replaceAll(text, search, replacement)` functions. This should be a shared utility.

**Fix:** Move to `utils/` and import in both files. Or use `String.prototype.replaceAll()` (available in Node 18+).

---

### LOW-3: `isClaudeToolSyntax` function defined but never used (rewrite/tools.ts, lines 35-37)

**File:** `lib/converter/rewrite/tools.ts`
**Lines:** 35-37

```typescript
function isClaudeToolSyntax(tools: string[]): boolean {
  return tools.some(t => /^[A-Z][a-z]/.test(t) && CLAUDE_TO_SNAKE[t])
}
```

This function is defined but never called.

**Impact:** Dead code.

**Fix:** Remove the function.

---

### LOW-4: `Readable.fromWeb` cast in github.ts (utils/github.ts, line 80)

**File:** `lib/converter/utils/github.ts`
**Line:** 80

```typescript
const nodeStream = Readable.fromWeb(body as unknown as import('stream/web').ReadableStream)
```

The double cast (`as unknown as`) is a type hack to bridge the Web Streams API with Node.js Streams. This works but is fragile if TypeScript definitions change. In Node 20+, `Readable.fromWeb()` accepts a WHATWG `ReadableStream` natively.

**Impact:** TypeScript hygiene issue only, works at runtime.

---

### LOW-5: `scanPluginCache` sorts versions by name, not semver (utils/plugin.ts, ~line 162)

**File:** `lib/converter/utils/plugin.ts`
**Lines:** 159-162

```typescript
const versions = await listDirs(pluginDir)
if (versions.length === 0) continue
const latestVersion = versions[versions.length - 1]
```

`listDirs()` returns directory names in filesystem order (typically alphabetical). For semver versions like `1.0.0`, `1.0.1`, `1.10.0`, alphabetical sort puts `1.10.0` before `1.9.0`. The code takes the last entry, which may not be the latest.

**Impact:** May pick wrong version from plugin cache if versions span multi-digit minor/patch.

**Fix:** Sort using semver comparison or sort by directory mtime.

---

### LOW-6: Codex skills path uses `.agents/skills/` (emitters/codex.ts, line 74) but registry says `.agents/skills/`

**File:** `lib/converter/emitters/codex.ts` vs `lib/converter/registry.ts`

The registry has `skillsPath: '.agents/skills'` for Codex (line 37). The emitter outputs to `.agents/skills/${skill.dirName}/SKILL.md` (line 74). These are consistent. However, the parser looks at BOTH `.codex/skills/` and `.agents/skills/` (lines 190-198).

This asymmetry means: Codex skills parsed from `.codex/skills/` would be re-emitted to `.agents/skills/`, changing their location. This is intentional (`.agents/` is the canonical location per Codex spec) but should be documented.

**Impact:** Informational -- location shift during round-trip conversion.

---

### LOW-7: `install-skill/route.ts` calls `findSkillSource(name, 'claude')` which doesn't support `opencode` or `kiro` (install-skill/route.ts, line 29)

**File:** `app/api/settings/global-elements/install-skill/route.ts`
**Line:** 29

```typescript
const source = await findSkillSource(name, 'claude')
```

The source is always looked up as `claude`. The function `findSkillSource` only supports `'claude' | 'codex' | 'gemini'` (per its signature at service line 162). If a skill only exists in Kiro or OpenCode installations, it won't be found.

**Impact:** Cannot install skills from OpenCode or Kiro sources.

**Fix:** Accept a `sourceClient` from request body and pass it through. Also extend `findSkillSource` to support all provider IDs.

---

### LOW-8: `checkIntraPluginConflicts` regex doesn't match `.agent.md` extension correctly (conflicts.ts, ~line 157)

**File:** `lib/converter/conflicts.ts`
**Line:** 157

```typescript
name = path.basename(file.path).replace(/\.(md|toml|json|agent\.md)$/, '')
```

The regex alternation `agent\.md` contains a literal dot, but it's inside a character class alternation separated by `|`. The regex actually tries to match `.agent.md` as a suffix, which is correct. However, the order matters: `.md` matches first for files ending in `.agent.md`, stripping only `.md` and leaving `my-agent.agent` as the name.

Example: `my-agent.agent.md` → regex matches `.md` first → `my-agent.agent`

**Impact:** Agents with `.agent.md` extension get wrong names in intra-plugin conflict detection.

**Fix:** Reorder alternatives so `.agent.md` comes before `.md`:

```typescript
name = path.basename(file.path).replace(/\.(agent\.md|md|toml|json)$/, '')
```

---

### LOW-9: Claude parser doesn't scan `.claude/settings.local.json` for hooks (parsers/claude.ts, line 144)

**File:** `lib/converter/parsers/claude.ts`
**Lines:** 144-145

Only `.claude/settings.json` is scanned for hooks. But the Claude emitter writes hooks to `.claude/settings.local.json` (line 114 of emitters/claude.ts). This means hooks emitted by a previous conversion won't be detected on re-scan.

**Impact:** Round-trip conversion (X → Claude → X) loses hooks that were written to `settings.local.json`.

**Fix:** Also scan `settings.local.json`:

```typescript
for (const settingsFile of ['settings.json', 'settings.local.json']) {
  const settingsPath = path.join(rootDir, '.claude', settingsFile)
  // ... parse hooks ...
}
```

---

### LOW-10: Gemini parser doesn't scan `.agents/skills/` alias path (parsers/gemini.ts, line 105)

**File:** `lib/converter/parsers/gemini.ts`
**Line:** 105

The registry comment says Gemini "also reads `.agents/skills/` as alias (higher precedence)" (registry.ts line 56), but the parser only scans `.gemini/skills/`.

**Impact:** Skills stored in Gemini's alias location are not detected.

**Fix:** Scan both directories like the Codex parser does:

```typescript
const skillsDirs = [
  path.join(dir, '.gemini', 'skills'),
  path.join(dir, '.agents', 'skills'),
]
```

---

## CONSISTENCY ISSUES

### CONSISTENCY-1: Instructions emitter naming inconsistency

- Claude emitter: if `instruction.fileName` is not `CLAUDE.md`, prefixes with `.claude/` (line 54)
- Codex emitter: always outputs as `AGENTS.md` (line 128)
- Gemini emitter: always outputs as `GEMINI.md` (line 69)
- OpenCode emitter: always outputs as `AGENTS.md` (line 47)
- Kiro emitter: outputs to `.kiro/steering/AGENTS.md` or per-rule file (line 100-101)

The Kiro emitter uses `AGENTS.md` as the fallback name for non-rule instructions, which means a `CLAUDE.md` → Kiro conversion outputs as `.kiro/steering/AGENTS.md`. If later converted back to Claude, it becomes `AGENTS.md` in the Claude project. Round-trip lossy for file naming.

---

### CONSISTENCY-2: Hooks emitted but not parsed in some providers

- OpenCode parser: no hooks scanning (returns `hooks: []`)
- OpenCode emitter: no hooks emission
- But `hooksPath` is `null` in registry for OpenCode, so the conversion service correctly reports hooks not supported. This is consistent.

---

### CONSISTENCY-3: MCP `headers` field naming varies

- Claude parser/emitter: `headers`
- Codex parser: `http_headers` → maps to `headers` in IR
- Codex emitter: `headers` → maps to `http_headers` in TOML
- Other parsers/emitters: `headers` field simply not passed through

This is correct and consistent (Codex uses a different field name).

---

## SUMMARY

| Severity | Count | Description |
|----------|-------|-------------|
| CRITICAL | 3 | Agent conflict detection broken, timeoutMins dropped, OpenCode user-scope path wrong |
| MEDIUM | 5 | Unused import, Gemini arg collapse quality, API scope hardcoded, missing try/catch, Kiro prompt URI |
| LOW | 10 | Dead code, redundant functions, sort order, extension matching, missing scan paths |
| CONSISTENCY | 3 | Naming, hook support alignment, header field naming |

**Total: 21 issues found.**

The three critical bugs (BUG-1, BUG-2, BUG-3) should be fixed immediately as they cause silent data loss or broken functionality. The medium bugs affect conversion quality and API completeness. Low-severity issues are code hygiene and edge cases.
