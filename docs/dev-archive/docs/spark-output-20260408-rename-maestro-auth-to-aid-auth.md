# Quick Fix Instructions: Rename MAESTRO_AUTH to AID_AUTH
Generated: 2026-04-08T19:30:00

## Changes Made

Change 1:
- File: `services/sessions-service.ts`
- Line(s): 705, 713, 719
- Change: Renamed env var from MAESTRO_AUTH to AID_AUTH in comment, setEnvironment call, and log message
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `services/element-management-service.ts`
- Line(s): 3481
- Change: Updated comment from "MAESTRO_AUTH env var" to "AID_AUTH env var"
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `services/agents-core-service.ts`
- Line(s): 1640
- Change: Updated comment from "old MAESTRO_AUTH" to "old AID_AUTH"
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `lib/session-secret.ts`
- Line(s): 1-17 (module docblock)
- Change: Updated module doc to reference AID_AUTH env var, added migration note. Kept mst_ prefix.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `scripts/maestro-auth.sh` renamed to `scripts/aid-auth.sh`
- Change: Renamed file via git mv. Updated all internal references from MAESTRO_AUTH to AID_AUTH.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (shellcheck clean)

Change 6:
- File: `scripts/agent-session.sh`
- Change: Added AID_AUTH Bearer auth header to all 5 curl API calls (session add/remove/exec, hibernate, wake).
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS (shellcheck clean)

Change 7:
- File: `scripts/shell-helpers/common.sh`
- Change: Added get_auth_header() and get_auth_args() helpers. Updated api_query() to auto-inject AID_AUTH.
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS

Change 8:
- File: `docs/GOVERNANCE-RULES.md`
- Change: Added R9.11 (MANAGER AID team creation) and R16.2 (agents must use AID_AUTH only). Renumbered R16.3-R16.7.
- Fix Applied: FIXED
- Review of the Changes: PASS

Change 9:
- File: `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md`
- Line(s): 135
- Change: Updated reference from MAESTRO_AUTH to AID_AUTH
- Fix Applied: FIXED
- Review of the Changes: PASS

## Files Modified
1. `services/sessions-service.ts` - Renamed MAESTRO_AUTH to AID_AUTH
2. `services/element-management-service.ts` - Updated comment
3. `services/agents-core-service.ts` - Updated comment
4. `lib/session-secret.ts` - Updated module docblock
5. `scripts/aid-auth.sh` - RENAMED from maestro-auth.sh
6. `scripts/agent-session.sh` - Added Bearer auth to 5 curl calls
7. `scripts/shell-helpers/common.sh` - Added auth helpers, updated api_query()
8. `docs/GOVERNANCE-RULES.md` - Added R9.11 and R16.2
9. `tests/scenarios/SCEN-009_manager-driven-team-creation.scen.md` - Updated env var reference

## Notes
- Token prefix kept as mst_ per requirement (backwards compat)
- install-messaging.sh uses glob to install scripts, so aid-auth.sh auto-installs
- Old maestro-auth.sh in ~/.local/bin/ will remain until next clean install
- tsc --noEmit passes with zero errors
- shellcheck passes on all modified shell scripts
