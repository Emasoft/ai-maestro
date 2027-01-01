# Quick Fix Instructions: AgentSearch XSS and dead filterMode
Generated: 2026-04-09T23:55:00

## Changes Made

Change 1 (BUG 1 - CRITICAL XSS):
- File: `components/AgentSearch.tsx`
- Line(s): 96-110 (new), 144-146 (replaced), 8-19 (new helper)
- Change: Replaced `dangerouslySetInnerHTML={{ __html: result.highlightedText }}` with safe React rendering. Added `renderHighlightedText()` that splits on `<mark>` boundaries and renders React `<mark>` and `<span>` elements. Added `unescapeHtml()` to reverse the hook's entity escaping since React text nodes auto-escape.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2 (BUG 2 - MEDIUM dead filterMode):
- File: `components/AgentSearch.tsx`
- Line(s): 197-199 (replaced dropdown), removed `FilterMode` type and `filterMode` state
- Change: Removed the non-functional "Search In" dropdown and `FilterMode` type/state that were rendered but never wired to `useAgentSearch`. Added TODO comment explaining what needs to happen for the feature to work. Kept `resultsPerPage` since it IS used for client-side pagination.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/AgentSearch.tsx` - Eliminated XSS via safe React rendering; removed dead filterMode UI control

## Notes
- The `resultsPerPage` control was NOT removed because it IS functional (used for client-side pagination at lines 39-43).
- The `unescapeHtml` helper reverses `&amp;` last (after `&lt;`, `&gt;`, `&quot;`) to avoid double-unescaping.
- The `renderHighlightedText` regex uses non-greedy `.*?` to correctly handle multiple `<mark>` segments in a single string.
