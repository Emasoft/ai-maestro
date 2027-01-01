# Bug Fix Report: Copy-Paste, Dead Code, and Security Issues

**Date:** 2026-04-07
**Branch:** feature/team-governance
**TypeScript check:** PASSED (0 errors)

## Fixes Applied (4/7 confirmed)

### Bug 2: Unreachable dead code in scan-repo route
**File:** `app/api/plugin-builder/scan-repo/route.ts`
**Issue:** Lines 77-155 were unreachable — duplicate URL/ref validation and a second `scanRepo` call placed after a try-catch block that always returns. Two unused constants (`GITHUB_URL_RE`, `ALLOWED_REPO_HOSTS`) were left over from the dead block (the service has its own SSRF protection).
**Fix:** Deleted all dead code (lines 77-155) and both unused constants.

### Bug 3: Security fallback to untrusted body field
**File:** `app/api/v1/governance/requests/[id]/reject/route.ts`
**Issue:** Line 95 `const rejectorAgentId = auth.agentId || body.rejectorAgentId` falls back to self-asserted body field when auth.agentId is falsy, despite the comment claiming only authenticated ID is used.
**Fix:** Changed to `const rejectorAgentId = auth.agentId` (no fallback). Status changed from 400 to 401 when agent ID cannot be determined from auth.

### Bug 5: Missing status fallback in POST error path
**File:** `app/api/organization/route.ts`
**Issue:** Line 33 POST error response used `{ status: result.status }` without fallback, while GET handler on line 12 already had `result.status ?? 500`.
**Fix:** Added `?? 500` fallback: `{ status: result.status ?? 500 }`.

### Bug 6: POST handler claims registered but doesn't persist
**File:** `app/api/teams/[id]/repos/route.ts`
**Issue:** POST handler returned `{ registered: true }` without actually writing to any storage. Callers would believe the repo was saved when it wasn't.
**Fix:** Changed response to `{ registered: false, stub: true, message: 'Repo registration not yet implemented' }` with HTTP 501. Added TODO comment for future implementation. Also added type validation for `url` field.

## False Positives (3/7 skipped)

### Bug 1: AgentsSection.tsx endpoint (FALSE POSITIVE)
The `client-skills` endpoint returns `{ skills, agents, instructions }` — it serves agents too. No separate `client-agents` endpoint exists. All element sections (Skills, Agents, Commands) use the same endpoint. Changing it would break the code.

### Bug 4: Password endpoint auth (FALSE POSITIVE)
The endpoint correctly delegates to `governance-service.setGovernancePassword()` which has:
- Rate limiting via `checkAndRecordAttempt('governance-password-change')` (SF-029)
- Password verification for changes (requires `currentPassword`)
- No auth required for initial setup (by design — no password exists yet)

### Bug 7: useGovernance credentials (FALSE POSITIVE)
All fetch calls use same-origin relative URLs. The Fetch API default `credentials: 'same-origin'` already sends cookies for same-origin requests. `credentials: 'include'` is only needed for cross-origin requests. Phase 1 is localhost-only with no cross-origin scenarios.
