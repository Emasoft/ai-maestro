# RBAC authorize() Added to Agent Mutation Routes
Generated: 2026-04-06

## Summary

Added centralized `authorize()` RBAC checks to 5 agent-scoped mutation route files that previously only had identity authentication (`authenticateFromRequest`) but no authorization.

## Changes Made

### 1. `app/api/agents/[id]/skills/route.ts`
- Added `import { authorize } from '@/lib/authorization'`
- PATCH handler: `authorize(auth, 'manage-skills', id)` after auth error check (line 61)
- POST handler: `authorize(auth, 'manage-skills', id)` after auth error check (line 99)
- DELETE handler: `authorize(auth, 'manage-skills', id)` after auth error check (line 140)

### 2. `app/api/agents/[id]/skills/settings/route.ts`
- Added `import { authorize } from '@/lib/authorization'`
- PUT handler: `authorize(auth, 'manage-skills', agentId)` after auth error check (line 59)

### 3. `app/api/agents/[id]/config/deploy/route.ts`
- Added `import { authorize } from '@/lib/authorization'`
- POST handler: `authorize(auth, 'modify-agent', id)` after auth error check (line 30)

### 4. `app/api/agents/[id]/hibernate/route.ts`
- Added `import { authorize } from '@/lib/authorization'`
- POST handler: `authorize(auth, 'hibernate-agent', id)` after auth error check (line 28)
- Existing MANAGER/COS gate kept below for backward compat

### 5. `app/api/agents/[id]/wake/route.ts`
- Added `import { authorize } from '@/lib/authorization'`
- POST handler: `authorize(auth, 'wake-agent', id)` after auth error check (line 28)
- Existing MANAGER/COS gate and manager-existence gate kept below for backward compat

## Verification

- `npx tsc --noEmit`: PASS (zero errors)
- Pattern matches existing `authorize()` usage in `app/api/agents/[id]/route.ts`, `app/api/sessions/[id]/command/route.ts`, `app/api/sessions/[id]/restart/route.ts`, `app/api/sessions/[id]/stop/route.ts`

## Files Modified

1. `app/api/agents/[id]/skills/route.ts` — 3 authorize checks (PATCH, POST, DELETE)
2. `app/api/agents/[id]/skills/settings/route.ts` — 1 authorize check (PUT)
3. `app/api/agents/[id]/config/deploy/route.ts` — 1 authorize check (POST)
4. `app/api/agents/[id]/hibernate/route.ts` — 1 authorize check (POST)
5. `app/api/agents/[id]/wake/route.ts` — 1 authorize check (POST)

## Notes

- The hibernate and wake routes retain their existing MANAGER/COS governance gates below the new `authorize()` check for defense-in-depth. The `authorize()` layer provides consistent RBAC, while the legacy gates provide additional team-scoped checks.
- GET handlers were intentionally left without `authorize()` (reads are open in Phase 1).
