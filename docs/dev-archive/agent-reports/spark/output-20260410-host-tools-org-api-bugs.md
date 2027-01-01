# Quick Fix Instructions: Fix bugs in host-tools and organization API routes
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `app/api/settings/host-tools/route.ts`
- Line(s): 10-11 (import), 129-155 (diagnoseTailscaleServe)
- Change: Replaced all `execSync` shell commands with `execFileSync` to avoid shell injection. Used `which` instead of `command -v` (shell builtin). Added error logging in catch blocks. Removed unused `execSync` import.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (no new warnings)
- Type check: PASS, no errors in this file

Change 2:
- File: `app/api/organization/route.ts`
- Line(s): 29-34
- Change: Added validation for `organization` (required, must be string) and `setBy` (must be string if provided) before calling `setOrganizationName`.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS, no errors in this file

Change 3:
- File: `app/api/organization/route.ts`
- Line(s): 44-46
- Change: Standardized error response format in catch block from `{ success: false, error }` to `{ error }` to match the service error format used elsewhere in the file.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/settings/host-tools/route.ts` - Replace execSync with execFileSync, add error logging
2. `app/api/organization/route.ts` - Add input validation, standardize error format

## Notes
- Pre-existing type errors exist in `app/api/sessions/[id]/restart/route.ts` (4 errors: `execCommand` not found) -- unrelated to this change.
- The `diagnoseTailscaleServe` function's first check used `command -v tailscale` which is a bash builtin and requires shell interpretation. Replaced with `which tailscale` via `execFileSync` which is a real binary and avoids shell injection entirely.
