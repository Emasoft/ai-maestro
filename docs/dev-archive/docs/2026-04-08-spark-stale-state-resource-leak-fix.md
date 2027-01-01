# Quick Fix: Stale State & Resource Leak in Playback Hook
Generated: 2026-04-08T00:00:00Z

## Analysis

### AgentConfigPanel.tsx -- NO ISSUES FOUND
This is a purely presentational component (350 lines). It has zero hooks (no useState, useEffect, useRef, setInterval, setTimeout). It receives props (`config`, `isBuilding`, `onRemove`) and renders JSX. There is no stale state to fix.

### AgentPlayback.tsx -- ISSUES IN UNDERLYING HOOK
The component itself has no resource leaks -- its two useEffects (auto-play, keyboard) are properly cleaned up. However, the hook it depends on (`hooks/useAgentPlayback.ts`) had both a stale closure bug and a resource leak.

## Changes Made

Change 1:
- File: `hooks/useAgentPlayback.ts`
- Line(s): 45-46
- Change: Added `updatePlaybackStateRef` to hold the latest `updatePlaybackState` callback, preventing stale closures in the setInterval auto-save timer
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `hooks/useAgentPlayback.ts`
- Line(s): 156-159
- Change: Added a useEffect that keeps `updatePlaybackStateRef.current` in sync with the latest `updatePlaybackState` (placed after the declaration to avoid TS2448 block-scoped variable error)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `hooks/useAgentPlayback.ts`
- Line(s): 276-288
- Change: `enableAutoSave` now reads `updatePlaybackStateRef.current` instead of capturing `updatePlaybackState` directly, and has empty deps array (all values read from refs)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `hooks/useAgentPlayback.ts`
- Line(s): 347-352
- Change: Added cleanup return function to the auto-save useEffect (line 338) that clears the interval when the effect re-runs or unmounts, preventing leaked timers
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `hooks/useAgentPlayback.ts` -- Fixed stale closure in setInterval (updatePlaybackStateRef) and resource leak (cleanup return in auto-save effect)

## Files NOT Modified (no issues found)
1. `components/AgentConfigPanel.tsx` -- Pure presentational component, no hooks, no stale state
2. `components/AgentPlayback.tsx` -- All effects properly cleaned up, issues were in the underlying hook

## Notes
- The stale closure bug: `enableAutoSave` captured `updatePlaybackState` in its closure. Since `updatePlaybackState` depends on `state` (line 154), the captured version would become stale as state changed. The setInterval callback would then call the stale version, potentially skipping API calls (when `state` was null in the stale version) or sending outdated data.
- The resource leak: When the auto-save effect (line 338) re-ran due to dependency changes (e.g., `state?.isPlaying` toggling), it called `enableAutoSave()` which created a new interval, but the OLD interval from the previous effect invocation was only cleared inside `enableAutoSave` itself -- if the effect path took the `disableAutoSave` branch instead, no cleanup of the old timer occurred. Adding a cleanup return guarantees the timer is always cleared on re-run.
- `AgentConfigPanel.tsx` was a false positive -- it has no React hooks or timer patterns at all.
