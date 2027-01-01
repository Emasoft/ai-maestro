# Quick Fix Instructions: Stale state and error handling in 3 team components
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `components/teams/DocumentEditor.tsx`
- Line(s): 2, 13-23, 29, 63
- Change: Added useRef mirroring for onSave and onCancel callback props. handleSave now calls onSaveRef.current instead of onSave directly. Cancel button calls onCancelRef.current() instead of onCancel. This prevents stale closures when the parent re-renders with new callbacks while an async save is in progress.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/teams/TeamCreationWizard.tsx`
- Line(s): 190, 201, 212, 230, 249-250
- Change: All 5 silent `.catch(() => ...)` blocks now log to console.error with descriptive messages before applying fallback state. The bare `catch {` on validateProjectUrl now captures the error parameter and logs it.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/teams/TeamInstructionsSection.tsx`
- Line(s): 50
- Change: The onClick handler for the Save button was calling `handleSave` (an async function) without awaiting or catching. Changed from `onClick={handleSave}` to `onClick={() => { handleSave().catch(console.error) }}` to ensure unhandled promise rejections are caught and logged.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `components/teams/DocumentEditor.tsx` - Added useRef mirroring for onSave/onCancel callback props to prevent stale closures
2. `components/teams/TeamCreationWizard.tsx` - Added console.error logging to 5 swallowed catch blocks
3. `components/teams/TeamInstructionsSection.tsx` - Added .catch(console.error) to unhandled async onClick handler

## Notes
- DocumentEditor is a small component (80 lines) so the stale closure risk is low in practice, but the fix is correct and prevents potential issues if the parent component swaps callbacks during async operations.
- TeamCreationWizard had 5 separate catch blocks that silently discarded errors, making debugging fetch failures impossible. All now log with context-specific messages.
- TeamInstructionsSection had a classic "fire-and-forget async in onClick" pattern. If onSave rejected and the try/finally in handleSave didn't catch it (it does via finally, but a thrown error from setSaving(false) or setDirty(false) would be unhandled), the promise would be silently lost.
