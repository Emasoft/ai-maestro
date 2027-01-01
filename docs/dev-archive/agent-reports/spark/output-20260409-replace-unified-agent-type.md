# Quick Fix Instructions: Replace deprecated UnifiedAgent with Agent type
Generated: 2026-04-09T23:55:00Z

## Changes Made

Change 1:
- File: `components/sidebar/MeetingCard.tsx`
- Line(s): 7, 11, 25
- Change: `UnifiedAgent` -> `Agent` (import + 2 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/sidebar/MeetingListView.tsx`
- Line(s): 8, 12
- Change: `UnifiedAgent` -> `Agent` (import + 1 usage)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/sidebar/TeamListView.tsx`
- Line(s): 7, 11, 254
- Change: `UnifiedAgent` -> `Agent` (import + 2 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `components/sidebar/GroupListView.tsx`
- Line(s): 7, 11, 164
- Change: `UnifiedAgent` -> `Agent` (import + 2 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `components/AgentList.tsx`
- Line(s): 5, 73, 76, 77, 207, 210, 306, 454, 470, 505, 547
- Change: `UnifiedAgent` -> `Agent` (import + 10 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `components/HaephestosEmbeddedView.tsx`
- Line(s): 23, 58
- Change: `UnifiedAgent` -> `Agent` (import + 1 usage)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `components/sidebar/GroupCard.tsx`
- Line(s): 7, 11, 26
- Change: `UnifiedAgent` -> `Agent` (import + 2 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 8:
- File: `components/sidebar/TeamCard.tsx`
- Line(s): 7, 11, 26
- Change: `UnifiedAgent` -> `Agent` (import + 2 usages)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/sidebar/MeetingCard.tsx` - replaced 3 UnifiedAgent refs
2. `components/sidebar/MeetingListView.tsx` - replaced 2 UnifiedAgent refs
3. `components/sidebar/TeamListView.tsx` - replaced 3 UnifiedAgent refs
4. `components/sidebar/GroupListView.tsx` - replaced 3 UnifiedAgent refs
5. `components/AgentList.tsx` - replaced 11 UnifiedAgent refs
6. `components/HaephestosEmbeddedView.tsx` - replaced 2 UnifiedAgent refs
7. `components/sidebar/GroupCard.tsx` - replaced 3 UnifiedAgent refs
8. `components/sidebar/TeamCard.tsx` - replaced 3 UnifiedAgent refs

## Notes
- `npx tsc --noEmit` passes with zero new errors. One pre-existing error in `MessageCenter.tsx:458` (`TS2304: Cannot find name 'aliasMatch'`) is unrelated.
- `UnifiedAgent` alias still exists in `types/agent.ts` (used by `AgentsApiResponse` interface). That can be removed in a separate pass if desired.
- Zero occurrences of `UnifiedAgent` remain in `components/`.
