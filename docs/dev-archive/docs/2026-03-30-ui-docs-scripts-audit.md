# UI, Docs, and Shell Scripts Audit — 2026-03-30

## Settings UI

### SettingsSidebar.tsx
- **PASS**: Label is "Plugins Explorer" (line 38)

### GlobalElementsSection.tsx
- **PASS**: Heading says "Plugins Explorer" (line 408)
- **PASS**: Claude Code / Codex client tab bar exists with proper state management (lines 394-446)
- **PASS**: `useState` for `clientTab` is at line 395, BEFORE the `loading` early return at line 397
- **PASS**: Codex tab shows WIP placeholder with Construction icon (lines 437-443)
- **PASS**: No undo/redo references remain (grep confirmed zero matches)
- **FIXED**: JSDoc at line 98 said "Claude Plugins Section" — changed to "Plugins Explorer"

### app/settings/page.tsx
- **PASS**: Section routing correct — `global-elements` maps to `GlobalElementsSection` with subtab/marketplace params (line 65)

## No Undo Remnants in UI

### AgentProfilePanel.tsx
- **PASS**: No Undo2, Redo2, undoRedo, canUndo, canRedo references (grep confirmed)

### AgentProfile.tsx
- **PASS**: No config-undo-redo event listener (grep confirmed)

### Full codebase grep
- **PASS**: Zero matches for `beginTransaction`, `commitTransaction`, `discardTransaction`, `config-transaction`, `useConfigUndoRedo`, `useSettingsUndoRedo`, `Undo2`, `Redo2`, `canUndo`, `canRedo`, `useSettingsUndoRedoContext` in all .ts/.tsx files

## Shell Scripts

### scripts/ecosystem-config.sh
- **PASS**: Exists with correct values matching lib/ecosystem-constants.ts
  - MARKETPLACE_REPO="Emasoft/ai-maestro-plugins"
  - MARKETPLACE_NAME="ai-maestro-plugins"
  - LOCAL_MARKETPLACE_NAME="ai-maestro-local-agents-marketplace"
  - MAIN_PLUGIN_NAME="ai-maestro"
  - All 6 ROLE_PLUGIN_* constants match TS counterparts

### install-messaging.sh
- **PASS**: Sources ecosystem-config.sh (lines 13-18)

### install.sh
- **PASS**: Sources ecosystem-config.sh (lines 8-13)

### update-aimaestro.sh
- **PASS**: Sources ecosystem-config.sh (lines 8-13)

### Shell scripts use $MARKETPLACE_REPO variable
- **PASS**: All references use `${MARKETPLACE_REPO:-Emasoft/ai-maestro-plugins}` or `${MARKETPLACE_NAME:-ai-maestro-plugins}` with fallback defaults
- Scripts verified: install.sh, install-messaging.sh, update-aimaestro.sh, update-messaging.sh, verify-installation.sh, scripts/remote-install.sh

## CLAUDE.md

### Groups feature documented
- **PASS**: Full "Groups Feature (v0.25+)" section with types, storage, API endpoints, key files, migration notes

### "Plugins Explorer" label
- **PASS**: Mentioned correctly at lines 391 and 393

### No references to removed undo/redo
- **PASS**: Zero matches for undo/redo in CLAUDE.md

### Ecosystem constants file mentioned as source of truth
- **FIXED**: Added `ecosystem-constants.ts` to lib/ file structure listing
- **FIXED**: Added `ecosystem-config.sh` to scripts/ file structure listing
- **FIXED**: Added new "Ecosystem Constants (Single Source of Truth)" section documenting both files, their purpose, and listing key constants

### Marketplace repo references
- **PASS**: The `Emasoft/ai-maestro-plugins` references in CLAUDE.md are documentation values (acceptable)
- **FIXED**: Added note in new ecosystem section that runtime values come from ecosystem-constants, not hardcoded strings

## Summary of Fixes Applied

| # | File | Fix |
|---|------|-----|
| 1 | `components/settings/GlobalElementsSection.tsx:98` | JSDoc "Claude Plugins Section" → "Plugins Explorer" |
| 2 | `CLAUDE.md` lib/ section | Added `ecosystem-constants.ts` entry |
| 3 | `CLAUDE.md` scripts/ section | Added `ecosystem-config.sh` entry |
| 4 | `CLAUDE.md` | Added "Ecosystem Constants (Single Source of Truth)" section |
