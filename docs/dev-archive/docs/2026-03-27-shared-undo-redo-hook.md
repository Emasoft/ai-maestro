# Shared Undo/Redo Hook for Agent Profile

**Date:** 2026-03-27
**Status:** DONE

## Changes

### New file: `hooks/useAgentUndoRedo.ts`
- Exports `UndoRedoEntry` interface with fields: `field`, `oldValue`, `newValue`, `endpoint?`, `method?`, `reverseBody?`
- Exports `UseAgentUndoRedoReturn` interface
- Exports `useAgentUndoRedo(agentId, baseUrl)` hook
- Returns: `pushChange`, `undo`, `redo`, `undoCount`, `redoCount`, `canUndo`, `canRedo`
- Max 500 entries per stack
- Auto-persists changes via debounced PATCH (300ms per field)
- Supports complex operations via `endpoint`/`method`/`reverseBody`
- Supports `documentation.*` sub-field paths
- Resets stacks when agentId changes

### Modified: `components/AgentProfile.tsx`
- Added optional `undoRedo?: UseAgentUndoRedoReturn` prop
- Removed local `undoStackRef`, `redoStackRef`, `undoCount`/`redoCount` state
- `updateField` and `updateDocField` now call `undoRedo.pushChange()` when provided
- Undo/Redo buttons in the header are hidden when `undoRedo` is provided (parent handles them)
- Standalone usage (without panel) still works — buttons just won't appear without the hook

### Modified: `components/AgentProfilePanel.tsx`
- Imports and instantiates `useAgentUndoRedo(agentId, hostUrl)`
- Undo/Redo buttons added to the **panel header** (between agent name and close button)
- Visible across ALL tabs (Overview, Config, Advanced)
- Compact sizing (w-4 h-4 icons, 3.5px badge) to fit the panel header
- Passes `undoRedo` prop to both embedded `<AgentProfile>` instances (overview + advanced)

## Build
- `yarn build` passes with no errors
