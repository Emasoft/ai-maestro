# PR #6 Review Findings — Fix Report

**Date:** 2026-04-01  
**Branch:** `feature/team-governance`  
**Base commit:** a490c1d6  
**TypeScript check after fixes:** PASS (0 errors)

---

## CRITICAL

### Issue 1: Missing `await` on async meeting functions — REAL (FIXED)

**Root cause:** `lib/meeting-registry.ts` changed `createMeeting`, `updateMeeting`, `deleteMeeting` from synchronous to async (wrapped in `withLock`). The wrapper functions in `services/messages-service.ts` were not updated.

**Impact:** `createNewMeeting` returned a Promise object (serialized as `{}`), `updateExistingMeeting` and `deleteExistingMeeting` silently never executed their mutations. The headless router already used `await` (lines 1597, 1600, 1607), but the Next.js API routes did not.

**Fixes applied:**
- `services/messages-service.ts`: Made `createNewMeeting`, `updateExistingMeeting`, `deleteExistingMeeting` async with `await` on registry calls
- `app/api/meetings/route.ts`: Added `await` on `createNewMeeting(body)`
- `app/api/meetings/[id]/route.ts`: Added `await` on `updateExistingMeeting(id, body)` and `deleteExistingMeeting(id)`

### Issue 2: Unquoted personaName with spaces in `--name` — REAL (FIXED)

**Root cause:** `agent?.label` (persona name) can contain spaces (e.g., "Peter Parker"). Without quotes, `--name Peter Parker` splits into `--name Peter` + stray arg `Parker`.

**Fixes applied:**
- `services/headless-router.ts:786,788`: Changed `--name ${personaName}` to `--name "${personaName}"`
- `app/api/sessions/[id]/restart/route.ts:121,123`: Same fix

---

## HIGH

### Issue 3: Metric increment guard logic error — REAL (FIXED)

**Root cause:** `const currentValue = (metrics[metric] as number) || 0` coerces non-numeric fields to 0. Then `currentValue === 0` is true, bypassing the `typeof` guard and overwriting non-numeric fields.

**Fix:** Replaced with explicit `undefined`/`typeof` check:
```typescript
const existing = (metrics as Record<string, unknown>)[metric]
if (existing === undefined || typeof existing === 'number') {
  const currentValue = (typeof existing === 'number' ? existing : 0)
  ;(metrics as Record<string, number>)[metric] = currentValue + amount
}
```

### Issue 4: Regex allows @. chars not in CLAUDE.md spec — FALSE POSITIVE

The regex `^[a-zA-Z0-9_@.-]+$` in server.mjs is correct. Session names use `agentId@hostId` format (confirmed at server.mjs:324). The CLAUDE.md spec `^[a-zA-Z0-9_-]+$` is outdated documentation. Code is correct; CLAUDE.md should be updated separately.

### Issue 7: System owner blocked from deleting teams — REAL (FIXED)

**Root cause:** The `!requestingAgentId` check (line 308) ran BEFORE the password check, blocking the system owner (who has no agentId) from ever reaching the password verification.

**Fix:** Moved the agent-identity check AFTER the password verification. Added `!password` condition so the system owner who provided a valid password is not blocked.

### Issue 10: Duplicate JSDoc blocks on getStatusInfo — REAL (FIXED)

Merged the two `/** */` blocks into a single JSDoc with both the 5-state model documentation and the wrapper note, preserving all `@param` tags.

### Issue 12: Contradictory comments on checkIdleStatus — FALSE POSITIVE

The comment at headless-router.ts:683 says "use sendJson directly" which matches the code. No stale "use sendServiceResult" comment exists — it was already replaced.

### Issue 14: TODO before 'use client' directive — REAL (FIXED)

Moved `'use client'` to line 1, TODO comment to line 3. Next.js requires `'use client'` as the very first statement.

---

## MEDIUM

### Issue 5: useRestartQueue uses polling — NOT A BUG (COMMENT ADDED)

The polling approach is intentional (SF-044). `getSessionActivity` changes identity on every WebSocket event, which would cause constant effect re-runs. The 1s polling interval via a stable ref avoids that churn. Added explanatory comment documenting WHY polling was chosen.

### Issue 15: Misleading lock safety comment — REAL (FIXED)

Amended the comment in `agent-registry.ts` to clarify the invariant: reads are safe *when all writes go through saveAgents()* which uses atomic temp+rename.

---

## LOW (SKIPPED per instructions)

- **Issue 6:** CLAUDE.md not updated for 3-command stop sequence — Score 0, pre-existing
- **Issue 9:** Headless stop/restart churn — Score 0, informational
- **Issue 11:** `??` vs `||` — FALSE POSITIVE. `agent.name` is typed as `string` (non-optional), empty strings shouldn't exist (validated on creation)
- **Issue 13:** useTerminal.ts stale comment — Score 25, nitpick
- **Issue 16:** taskCount always 0 — Score 0, intentional deferral
- **Issue 17:** managerId exposed — Score 0, Phase 1 design

---

## Summary

| Issue | Verdict | Action |
|-------|---------|--------|
| 1 — Missing await on meetings | REAL | Fixed (3 files) |
| 2 — Unquoted --name | REAL | Fixed (2 files) |
| 3 — Metric increment guard | REAL | Fixed |
| 4 — Regex @. chars | FALSE POSITIVE | Code correct, docs outdated |
| 5 — Polling in useRestartQueue | NOT A BUG | Comment added |
| 7 — System owner blocked | REAL | Fixed |
| 10 — Duplicate JSDoc | REAL | Merged |
| 12 — Contradictory comment | FALSE POSITIVE | Already correct |
| 14 — TODO before use client | REAL | Fixed |
| 15 — Lock safety comment | REAL | Amended |
| 11 — ?? vs || | FALSE POSITIVE | Inconsequential |

**Files modified:**
- `services/messages-service.ts`
- `app/api/meetings/route.ts`
- `app/api/meetings/[id]/route.ts`
- `services/headless-router.ts`
- `app/api/sessions/[id]/restart/route.ts`
- `lib/agent-registry.ts`
- `services/teams-service.ts`
- `components/AgentBadge.tsx`
- `hooks/useSessionActivity.ts`
- `hooks/useRestartQueue.ts`
