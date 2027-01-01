# Quick Fix Instructions: Remove unused variables in 4 component files
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `components/AgentSearch.tsx`
- Line(s): 21-28
- Change: Removed `agentName` from interface and destructuring; removed `clearSearch` from hook destructuring
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (tsc --noEmit clean)
- Type check: PASS

Change 2:
- File: `app/page.tsx`
- Line(s): 1059-1063
- Change: Removed `agentName` prop from `<AgentSearch>` call site (was passing unused prop)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/settings/SkillsSection.tsx`
- Line(s): 18, 51, 137-179, 261-270
- Change: Removed dead install flow: `handleInstallClick` function, `handleInstallConfirm` function, `installDialog` state, InstallConfirmDialog JSX block, and `InstallConfirmDialog` import
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4 (NO FIX NEEDED):
- File: `components/team-meeting/MeetingSidebar.tsx`
- Line(s): 38-39, 378-390
- Change: `hibernateError` and `wakeError` are already wired to JSX error banners (lines 378, 386). No fix needed.
- Fix Applied: N/A (not broken)

Change 5 (NO FIX NEEDED):
- File: `components/sidebar/TeamListView.tsx`
- Line(s): 3, 23
- Change: `useRef` IS used (`mountedRef` at line 23). No fix needed.
- Fix Applied: N/A (not broken)

## Files Modified
1. `components/AgentSearch.tsx` - Removed unused `agentName` prop and `clearSearch` destructuring
2. `app/page.tsx` - Removed `agentName` prop from AgentSearch call site
3. `components/settings/SkillsSection.tsx` - Removed dead install flow (handleInstallClick, handleInstallConfirm, installDialog state, InstallConfirmDialog import and JSX)

## Notes
- MeetingSidebar.tsx and TeamListView.tsx required no changes -- the reported issues were false positives.
- The SkillsSection install flow was fully dead code: `handleInstallClick` was never called from JSX, making `installDialog` permanently null and the entire install confirmation dialog unreachable.
- `npx tsc --noEmit` passes with zero errors after all changes.
