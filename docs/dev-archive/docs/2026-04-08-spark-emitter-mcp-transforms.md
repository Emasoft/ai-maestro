# Quick Fix Instructions: Add MCP path transforms and resource file output to 3 emitters
Generated: 2026-04-08T12:00:00Z

## Changes Made

Change 1:
- File: `lib/converter/emitters/gemini.ts`
- Line(s): 9, 74, 105-110
- Change: Added `transformMCPServerPaths` import; MCP servers now transformed before emission; resource file output block added
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `lib/converter/emitters/kiro.ts`
- Line(s): 11, 115, 172-177
- Change: Added `transformMCPServerPaths` import; MCP servers now transformed before emission; resource file output block added
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `lib/converter/emitters/claude.ts`
- Line(s): 121-126
- Change: Resource file output block added (NO path transforms -- Claude natively supports ${CLAUDE_PLUGIN_ROOT})
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `lib/converter/emitters/gemini.ts` - MCP path transforms + resource output
2. `lib/converter/emitters/kiro.ts` - MCP path transforms + resource output
3. `lib/converter/emitters/claude.ts` - Resource output only (no path transforms)

## Notes
- Pre-existing type errors in `shared.ts` (esModuleInterop, downlevelIteration) and `frontmatter.ts` (esModuleInterop) are unrelated to these changes.
- The `transformMCPServerPaths` function replaces `${CLAUDE_PLUGIN_ROOT}` references with resolved paths in args, env, and command fields.
- Claude emitter intentionally skips path transforms since Claude Code natively supports `${CLAUDE_PLUGIN_ROOT}`.
- All three emitters now emit `project.resources` as `type: 'resource'` files (already in `ElementType` union).
