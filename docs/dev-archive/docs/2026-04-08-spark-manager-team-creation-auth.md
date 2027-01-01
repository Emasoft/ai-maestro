# Quick Fix: Allow MANAGER to create teams without governance password
Generated: 2026-04-08

## Changes Made

Change 1:
- File: `app/api/teams/route.ts`
- Line(s): 36-52
- Change: Added MANAGER title check as a second exemption from governance password requirement. When `auth.governanceTitle` is `MANAGER` (resolved from AID token or session secret), the password check is skipped entirely. System-owner (web UI) exemption unchanged. All other agents still require the governance password.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (eslint clean)
- Type check: PASS (no errors in modified file; pre-existing error in unrelated `lib/converter/universal-ir.ts`)

## Auth Flow Summary

| Caller | Auth method | Password required? |
|--------|------------|-------------------|
| Web UI user (session cookie) | `aim_session` cookie | No (system-owner exemption, unchanged) |
| MANAGER agent | `mst_*` or `aim_tk_*` Bearer token | No (NEW: title-based exemption) |
| Non-MANAGER agent | Any Bearer token | Yes (unchanged) |
| Unauthenticated | None | Rejected with 401 (unchanged) |

## Files Modified
1. `app/api/teams/route.ts` - Added `isManager` check (line 42) to skip governance password for MANAGER-titled agents

## Notes
- The `governanceTitle` field is already populated by `authenticateFromRequest()` for both `mst_*` session secrets (Case 3b, via `resolveGovernanceContext()`) and `aim_tk_*` AID tokens (Case 3a, embedded in token).
- Used `.toUpperCase() === 'MANAGER'` for defensive case normalization, though titles are stored uppercase in the registry.
- No changes needed in `services/governance-service.ts` or `services/teams-service.ts` -- the password gate is entirely in the route handler.
