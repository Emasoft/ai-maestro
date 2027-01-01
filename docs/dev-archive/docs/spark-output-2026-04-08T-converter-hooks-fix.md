# Quick Fix Instructions: Converter hook fields + plugin manifest emission
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `lib/converter/parsers/claude.ts`
- Line(s): 153-166
- Change: Added `prompt`, `model`, `timeout`, `async` fields to hook parsing. Updated type cast on line 153 to include all 4 new fields.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no new errors; 2 pre-existing errors unrelated to changes)

Change 2:
- File: `lib/converter/emitters/claude.ts`
- Line(s): 95, 106-112
- Change: Changed `hooksConfig` inner type from `Array<{ type: string; command?: string; url?: string }>` to `Array<Record<string, unknown>>`. Changed `hookDef` type from narrow literal to `Record<string, unknown>`. Added emission of `prompt`, `model`, `timeout`, `async` fields.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no new errors)

Change 3:
- File: `lib/converter/emitters/claude.ts`
- Line(s): 132-142
- Change: Added plugin.json manifest emission block before `return files`. Emits to `.claude-plugin/plugin.json` with all PluginMeta fields (name, version, description, author, homepage, repository, license, keywords).
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no new errors)

Change 4:
- File: `lib/converter/emitters/codex.ts`
- Line(s): 199-203
- Change: Added filter that skips non-command hooks with a warning (`Hook ${event}: type "${type}" not supported by Codex (command only) -- skipped`). Added guard to only emit hooks.json if surviving command hooks exist.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no new errors)

Change 5:
- File: `lib/converter/emitters/codex.ts`
- Line(s): 224-234
- Change: Added Codex plugin manifest emission block. Emits to `.codex-plugin/plugin.json` with name, version (default '1.0.0'), description (default ''), author, and interface fields.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new errors)
- Type check: PASS (no new errors)

## Files Modified
1. `lib/converter/parsers/claude.ts` - Parse prompt/model/timeout/async hook fields from settings.json
2. `lib/converter/emitters/claude.ts` - Emit all hook fields + plugin.json manifest
3. `lib/converter/emitters/codex.ts` - Filter non-command hooks with warning + emit plugin.json manifest

## Notes
- All pre-existing type errors (esModuleInterop on `import path`, missing ProjectIR properties) remain unchanged.
- The HookIR interface in types.ts already declared all 4 added fields (prompt, model, timeout, async) -- the parser/emitters were simply not using them.
- The PluginMeta interface and 'manifest' ElementType were already defined in types.ts.
