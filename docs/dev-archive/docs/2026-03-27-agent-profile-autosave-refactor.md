# AgentProfile Auto-Save + Undo/Redo Refactor

**Date:** 2026-03-27
**File:** `components/AgentProfile.tsx`
**Build:** PASS

## Changes

### Removed
- `Save` button (lines ~414-440)
- `saving` state
- `hasChanges` state
- `handleSave` function
- `Save` icon import from lucide-react

### Added
- `Undo2`, `Redo2` icons from lucide-react
- `useCallback` from React
- Undo/redo stacks via `useRef<UndoEntry[]>` (max 500 entries each, drops oldest)
- `UndoEntry` type: `{ field: string; oldValue: any; newValue: any }`
- Per-field 300ms debounced auto-save (typing in one field does not cancel another)
- `flashFields` state: `Set<string>` tracking which fields show green flash
- `autoSave` callback: debounced PATCH per field
- `handleUndo` / `handleRedo` callbacks
- Undo/Redo buttons with count badges in header (replacing Save button area)
- `flashActive` prop on `EditableField` component
- Green flash on label + CheckCircle icon for 600ms on successful save
- Tags label also shows flash feedback

### Behavior
- Every `updateField` / `updateDocField` call pushes previous value to undo stack, clears redo stack, updates React state, fires debounced PATCH
- Undo pops from undo stack, pushes current to redo, reverts field, auto-saves
- Redo pops from redo stack, pushes current to undo, reapplies field, auto-saves
- Buttons show count badges; disabled (grayed out) when stack empty
- Debounce timers cleaned up on component unmount
