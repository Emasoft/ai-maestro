# Quick Fix Instructions: Sidebar component bug fixes (TeamListView + MeetingCard)
Generated: 2026-04-09T18:45:00

## Changes Made

Change 1:
- File: `components/sidebar/TeamListView.tsx`
- Line(s): 81 (handleDelete), 102, 108 (handleSave)
- Change: Added `.catch(() => ({ error: HTTP ${res.status} }))` to all `res.json()` calls that lacked error handling
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/sidebar/TeamListView.tsx`
- Line(s): 198 (backdrop onClick), 227 (Cancel button onClick)
- Change: Both now reset `deletePassword` and `deleteError` alongside `deleteTarget` on dismiss
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/sidebar/TeamListView.tsx`
- Line(s): 3, 23-27, 33, 36, 41, 44, 47
- Change: Added `useRef` import, `mountedRef` guard to prevent state updates after unmount in `fetchTeams`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `components/sidebar/MeetingCard.tsx`
- Line(s): 21-25, 61
- Change: Replaced `meeting.agentIds` with `meeting.agentIds ?? []` extracted to local `agentIds` variable
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/sidebar/TeamListView.tsx` - JSON parse safety, modal dismiss cleanup, unmount guard
2. `components/sidebar/MeetingCard.tsx` - Defensive nullish coalescing for agentIds

## Notes
- `npx tsc --noEmit` passed with zero errors.
- The `handleSave` outer catch already caught JSON parse errors, but the `.catch()` fallback gives a more descriptive error message instead of a generic "Network error".
