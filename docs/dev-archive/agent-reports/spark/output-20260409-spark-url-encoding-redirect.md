# Quick Fix Instructions: URL encoding in fetch calls + server-side redirect
Generated: 2026-04-09

## Changes Made

Change 1:
- File: `components/AgentCreationWizard.tsx`
- Line: 1184
- Change: Wrapped `data.managerId` in `encodeURIComponent()` in fetch URL path segment
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/AgentCreationWizard.tsx`
- Line: 202
- Change: Wrapped `selectedTitle.toUpperCase()` and `selectedClient` in `encodeURIComponent()` in query params
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/AgentCreationWizard.tsx`
- Line: 289
- Change: Wrapped `title.toUpperCase()` and `client` in `encodeURIComponent()` in query params
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/agent-creation/page.tsx`
- Lines: 1-17 (full file rewrite)
- Change: Converted from client component (useEffect + router.push) to server component using `import { redirect } from 'next/navigation'`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/AgentCreationWizard.tsx` - Added encodeURIComponent to 3 fetch calls (lines 202, 289, 1184)
2. `app/agent-creation/page.tsx` - Converted to server component with server-side redirect

## Notes
- Line 1043 in AgentCreationWizard.tsx already used encodeURIComponent correctly (no change needed).
- The 4th fetch call (line 1184) was the highest risk: managerId in a URL path segment could cause path traversal or broken routing if it contained `/` or special chars.
- Lines 202 and 289 use controlled enum values (title, client) but were encoded for defense-in-depth.
- The page.tsx redirect now works without JavaScript, at the HTTP 307 level.
