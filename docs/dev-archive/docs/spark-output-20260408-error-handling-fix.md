# Quick Fix Instructions: Error Handling in 3 Component Files
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `components/AMPAddressesSection.tsx`
- Line(s): 38-45 (fetchAddresses catch block)
- Change: Protected `response.json()` in error path with inner try-catch for non-JSON responses. Added `console.error` with component tag to outer catch. Added HTTP status code to error message.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `components/AMPAddressesSection.tsx`
- Line(s): 71-78 (handleRemoveAddress catch block)
- Change: Same pattern as Change 1 -- protected `response.json()` in error path, added `console.error` with tag, added HTTP status to error message.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `components/AMPAddressesSection.tsx`
- Line(s): 102-108 (handleSetPrimary catch block)
- Change: Same pattern as Change 1 -- protected `response.json()` in error path, added `console.error` with tag, added HTTP status to error message.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files NOT Modified (with rationale)

1. `components/AgentSearch.tsx` -- No fetch calls in this component. All fetch logic is delegated to `hooks/useAgentSearch.ts` which already has proper error handling (catches errors, sets Error state, logs with console.error). The component correctly renders `error.message` in the UI.

2. `components/AvatarPicker.tsx` -- No fetch calls at all. This is a purely client-side component that generates avatar URLs from local paths and renders an image grid. No network error handling needed.

## Files Modified
1. `components/AMPAddressesSection.tsx` -- Fixed 3 catch blocks: (a) protected response.json() in error paths from throwing on non-JSON bodies, (b) added console.error with component tag to outer catch blocks, (c) included HTTP status code in error messages for better debugging.

## Notes
- The original catch blocks already set error state for UI display, which is correct.
- The key fix was protecting `response.json()` in the non-ok response path -- if the server returns a non-JSON error (e.g., 502 from a reverse proxy), `response.json()` would throw and the outer catch would only show "Failed to connect to server" instead of the actual HTTP status.
- The `catch {}` (parameterless catch) was changed to `catch (err)` with `console.error` to avoid swallowing errors silently.
