# Undo/Redo Removal Report

**Date:** 2026-03-29
**Branch:** feature/team-governance
**Feature preserved in:** feature/undo-redo-v2

## Summary

Removed all undo/redo UI, transaction wrapping, and status polling from the PR branch.
The feature code is preserved in the `feature/undo-redo-v2` branch for future reintegration.

## Changes Made

### UI Components (undo/redo buttons removed)

| File | Change |
|------|--------|
| `components/AgentProfilePanel.tsx` | Removed `Undo2`/`Redo2` imports, `useConfigUndoRedo` hook, `undoRedoRef`, undo/redo header buttons, `undoRedo.clearStacks()`, `undoRedo` prop passed to `AgentProfile` |
| `components/AgentProfile.tsx` | Removed `Undo2`/`Redo2` imports, `UseConfigUndoRedoReturn` type import, `undoRedo` prop from interface and function signature, `undoCount`/`redoCount` state, `handleUndo`/`handleRedo` callbacks, undo/redo buttons in header, `config-undo-redo` event listener, `undoRedo?.refreshStatus()` calls in `updateField`/`updateDocField`/`onTitleChanged` |
| `app/settings/page.tsx` | Removed `Undo2`/`Redo2`/`useConfigUndoRedo`/`SettingsUndoRedoContext` imports, `undoRedo` state, `SettingsUndoRedoContext.Provider` wrapper, undo/redo button divs |
| `components/settings/GlobalElementsSection.tsx` | Removed `useSettingsUndoRedoContext` import, `settingsUndoRedo` state, undo/redo count change detection effect, `settingsUndoRedo?.refreshStatus()` call |

### Hooks (event listeners cleaned)

| File | Change |
|------|--------|
| `hooks/useGovernance.ts` | Removed `config-undo-redo` event listener effect |
| `hooks/useAgentLocalConfig.ts` | Removed `config-undo-redo` event listener |

### API Routes (transaction wrapping removed, business logic preserved)

| File | Change |
|------|--------|
| `app/api/agents/role-plugins/install/route.ts` | Removed `beginTransaction`/`commitTransaction`/`discardTransaction` from both POST and DELETE handlers, removed unused `join`/`existsSync` imports |
| `app/api/agents/[id]/route.ts` | Removed transaction wrapping from PATCH handler |
| `app/api/agents/[id]/local-plugins/route.ts` | Removed transaction wrapping from POST handler |
| `app/api/agents/[id]/remove-element/route.ts` | Removed transaction wrapping, manifest type mapping, config-transaction import |
| `app/api/governance/manager/route.ts` | Removed transaction wrapping from both remove-manager and assign-manager flows, removed unused `path`/`os` imports |
| `app/api/governance/transfers/[id]/resolve/route.ts` | Removed transaction wrapping, `txSettled` tracking, removed unused `path`/`os` imports and `TEAMS_JSON_PATH` |
| `app/api/governance/password/route.ts` | Removed transaction wrapping, removed unused `path`/`os` imports and `GOVERNANCE_JSON_PATH` |
| `app/api/settings/global-plugins/route.ts` | Removed transaction wrapping from POST handler |
| `app/api/settings/marketplaces/route.ts` | Removed transaction wrapping from 5 helper functions: `handleInstall`, `handleUninstall`, `handleDeleteMarketplace`, `handleAddMarketplace`, and inline `remove-element` handler |
| `app/api/teams/route.ts` | Removed transaction wrapping from POST handler, removed unused `path`/`os` imports and `TEAMS_JSON_PATH` |
| `app/api/teams/[id]/route.ts` | Removed transaction wrapping from PUT and DELETE handlers, removed unused `path`/`os` imports and `TEAMS_JSON_PATH`/`REGISTRY_JSON_PATH` |
| `app/api/teams/[id]/chief-of-staff/route.ts` | Removed 2 transaction blocks (remove COS + assign COS), removed unused `path`/`os` imports and `TEAMS_JSON_PATH` |
| `app/api/teams/[id]/documents/[docId]/route.ts` | Removed transaction wrapping from PUT and DELETE, removed unused `path`/`os`/`docsJsonPath` |
| `app/api/teams/[id]/tasks/[taskId]/route.ts` | Removed transaction wrapping from PUT and DELETE, removed unused `path`/`os`/`tasksJsonPath` |
| `app/api/teams/create-with-project/route.ts` | Removed transaction wrapping, removed unused `path`/`os`/`TEAMS_JSON_PATH` |

### API Routes (stubbed to return static responses)

| File | Change |
|------|--------|
| `app/api/config/undo/route.ts` | Stubbed to return 501 with `{undoCount: 0, redoCount: 0}` |
| `app/api/config/redo/route.ts` | Stubbed to return 501 with `{undoCount: 0, redoCount: 0}` |
| `app/api/config/undo-status/route.ts` | Stubbed to return `{undoCount: 0, redoCount: 0}` (200 OK) |

### Headless Router

| File | Change |
|------|--------|
| `services/headless-router.ts` | Replaced 3 undo/redo route handlers with stubs returning static `{undoCount: 0, redoCount: 0}` |

## Files Preserved (NOT deleted)

- `lib/config-transaction.ts` — kept as-is for the feature branch
- `hooks/useConfigUndoRedo.ts` — kept as-is (now unused, no imports from other files)
- `hooks/SettingsUndoRedoContext.tsx` — kept as-is (now unused, no imports from other files)
- `hooks/useAgentUndoRedo.ts` — kept as-is (was already unused)
- `hooks/useUndoRedo.ts` — kept as-is (was already unused externally)
