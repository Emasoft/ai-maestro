# Quick Fix Instructions: Kanban Component Null Safety and Accessibility Bugs
Generated: 2026-04-09T23:55:00

## Changes Made

Change 1:
- File: `components/team-meeting/DependencyPicker.tsx`
- Line(s): 43, 66
- Change: Added optional chaining for `t.subject` to prevent crash when subject is null/undefined. Both the selected-task pill (line 43, truncates at 25 chars) and the dropdown option (line 66, truncates at 40 chars) now use `t.subject?.length ?? 0` and fallback to `'Untitled'`.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/team-meeting/KanbanCard.tsx`
- Line(s): 94
- Change: Added `e.preventDefault()` to the space key handler to prevent page scroll when activating a card with the spacebar. The keyDown handler now wraps both Enter and Space actions in a block that calls `preventDefault()` first.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/team-meeting/KanbanColumn.tsx`
- Line(s): 106
- Change: Changed header task count from `tasks.length` to `visibleTasks.length` so the displayed count reflects active filters and search.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4 (bonus):
- File: `components/team-meeting/KanbanColumn.tsx`
- Line(s): 51
- Change: Added null safety to the filter predicate: `t.subject.toLowerCase()` changed to `(t.subject ?? '').toLowerCase()` to prevent crash when filtering tasks with null/undefined subjects.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/team-meeting/DependencyPicker.tsx` - null safety for t.subject in pill and dropdown
2. `components/team-meeting/KanbanCard.tsx` - preventDefault on space key for accessibility
3. `components/team-meeting/KanbanColumn.tsx` - header count uses filtered tasks, null safety in filter

## Notes
- Pre-existing type errors in `components/AgentSearch.tsx` (4 errors) are unrelated to these changes.
- The `e.key === ' '` check for spacebar is correct per the KeyboardEvent spec; adding `'Space'` was not done because `'Space'` is not a valid `e.key` value (it is a `e.code` value). The `e.key` for spacebar is always `' '` (single space character).
