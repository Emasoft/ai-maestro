# Audit Fix Summary — 2026-04-02

**Branch:** feature/team-governance
**Reports fixed:**
- `docs_dev/2026-04-02-converter-audit.md` (21 issues, 3 critical)
- `docs_dev/2026-04-02-ui-audit.md` (29 issues, 9 high)

**Verification:**
- `npx tsc --noEmit` — 0 errors
- `yarn test` — 893/893 passed

---

## CRITICAL Fixes (3/3 done)

### BUG-1: Agent conflict detection broken (conflicts.ts:66-68)
**File:** `lib/converter/conflicts.ts`
**Problem:** `!file.path.includes('/')` was always false for agent output paths (e.g., `.claude/agents/my-agent.md`), so `isAgentFile` was always `false`. Agent name conflicts were never detected.
**Fix:** Changed to `!file.path.endsWith('-prompt.md')` — excludes only Kiro prompt files, not all paths with slashes.

### BUG-2: `timeoutMins` silently dropped for markdown agents (emitters/shared.ts:121)
**File:** `lib/converter/emitters/shared.ts`
**Problem:** `emitMarkdownAgent()` emitted `maxTurns`, `temperature`, etc. but never `timeoutMins`. Agent timeout configuration was silently lost.
**Fix:** Added `if (agent.timeoutMins !== null) fm.timeoutMins = agent.timeoutMins` after `maxTurns`.

### BUG-3: OpenCode user-scope path wrong (cross-client-conversion-service.ts:81)
**File:** `services/cross-client-conversion-service.ts`
**Problem:** Regex `/\/\.[^/]+$/` tried to strip a dot-prefixed final segment from `userConfigDir`, but OpenCode's path (`~/.config/opencode`) has `opencode` (no dot prefix) as the final segment. Scanner looked in wrong directory.
**Fix:** Use `process.env.HOME || '/root'` directly for user scope, which is correct for all clients.

---

## HIGH Fixes (9/9 done — 5 via manual edits, 4 auto-applied by linter)

### Issue 2.1/2.2/2.4: ConversionDialogs.tsx — Escape key, focus trap, ARIA
**File:** `components/settings/ConversionDialogs.tsx`
**Fix (auto-applied by linter):** `DialogOverlay` now has:
- Escape key handler (`keydown` listener)
- Focus trap (Tab/Shift+Tab cycling within dialog)
- Scroll lock (`document.body.style.overflow = 'hidden'`)
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby={titleId}`
- Each dialog heading has a unique `id` attribute
- `min-h-[44px]` on buttons for touch targets

### Issue 1.2/1.4: ClientTabBar.tsx — ARIA tablist, unused import
**File:** `components/settings/ClientTabBar.tsx`
**Fix:** Added `role="tablist"` on container, `role="tab"` + `aria-selected={isActive}` + `aria-label={provider.displayName}` on each tab button. Added `min-h-[44px]` for touch targets. Removed unused `PROVIDER_IDS` import (auto-applied by linter). `Terminal` import already removed by linter.

### Issue 3.3/3.4: ConvertButton.tsx — aria-expanded, portal dialogs
**File:** `components/settings/ConvertButton.tsx`
**Fix:** Added `aria-haspopup="true"` and `aria-expanded={dropdownOpen}` to dropdown trigger. Moved all three dialogs to `createPortal(dialog, document.body)` to avoid containing-block issues from the relative parent. Linter also auto-added keyboard navigation (`role="menu"`, `role="menuitem"`, ArrowUp/ArrowDown, viewport flip).

### Issues 4.1/5.1/6.1: setTimeout leak in SkillsSection, AgentsSection, CommandsSection
**Files:** `components/settings/SkillsSection.tsx`, `AgentsSection.tsx`, `CommandsSection.tsx`
**Fix (auto-applied by linter):** All three files now use `useRef<NodeJS.Timeout>` for the notification timer, clear previous timeout before setting new one, and clear on unmount via `useEffect` cleanup.

### Issues 4.2/5.2/6.2: Missing `animate-in slide-in-from-right` CSS
**File:** `app/globals.css`
**Fix:** Added `@keyframes slideInFromRight` and `.animate-in.slide-in-from-right` class at the end of globals.css. The notification toasts in all three section components now animate properly.

---

## MEDIUM Fixes (4/5 done)

### BUG-5: Gemini `collapseArgsToGemini` orphaned whitespace (emitters/gemini.ts:19-28)
**File:** `lib/converter/emitters/gemini.ts`
**Fix:** Replaced `seen`-based approach with: replace all named `{{argname}}` with `{{args}}`, then deduplicate consecutive `{{args}}` with regex. Still lossy (Gemini can't have named args), but output is cleaner.

### BUG-6: convert-skill/route.ts scope hardcoded to 'user' (route.ts:37)
**File:** `app/api/settings/global-elements/convert-skill/route.ts`
**Fix:** Destructured `scope`, `projectDir`, `force` from request body and passed them through to `convertElements()`. Added try/catch wrapper for proper error handling (also fixes BUG-8).

### BUG-8: Missing try/catch on convertElements POST route
**Fix:** Included in the BUG-6 fix above — the entire `convertElements()` call is now wrapped in try/catch returning a 500 with the error message.

### LOW-8: `.agent.md` regex ordering in conflicts.ts:157
**File:** `lib/converter/conflicts.ts`
**Fix:** Reordered regex alternatives from `/(md|toml|json|agent\.md)$/` to `/(agent\.md|md|toml|json)$/` so `.agent.md` matches before `.md`.

### BUG-7: Kiro file:// URI
**Status:** SKIPPED — the current `file://` URI format works correctly for all standard cases. The audit issue is edge-case only (subdirectory-based prompt URIs) and is documented as lossy in the emitter.

---

## LOW Fixes (skipped per instructions)

All 10 LOW-severity issues were skipped as instructed. They are code hygiene and edge cases.

---

## Files Modified

| File | Changes |
|------|---------|
| `lib/converter/conflicts.ts` | Fixed `isAgentFile` condition (BUG-1), fixed `.agent.md` regex ordering (LOW-8) |
| `lib/converter/emitters/shared.ts` | Added `timeoutMins` to `emitMarkdownAgent` (BUG-2) |
| `services/cross-client-conversion-service.ts` | Fixed `listClientElements` user-scope root path (BUG-3) |
| `components/settings/ConversionDialogs.tsx` | Escape key, focus trap, scroll lock, ARIA (auto-applied) |
| `components/settings/ClientTabBar.tsx` | ARIA tablist, removed unused import, touch targets |
| `components/settings/ConvertButton.tsx` | aria-expanded, aria-haspopup, portal dialogs, keyboard nav |
| `components/settings/SkillsSection.tsx` | setTimeout leak fix (auto-applied) |
| `components/settings/AgentsSection.tsx` | setTimeout leak fix (auto-applied) |
| `components/settings/CommandsSection.tsx` | setTimeout leak fix (auto-applied) |
| `app/globals.css` | Added `animate-in slide-in-from-right` keyframes |
| `lib/converter/emitters/gemini.ts` | Fixed `collapseArgsToGemini` orphaned text (BUG-5) |
| `app/api/settings/global-elements/convert-skill/route.ts` | Pass scope/projectDir/force, add try/catch (BUG-6, BUG-8) |
