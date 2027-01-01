# Quick Fix: Migrate authenticateAgent to authenticateFromRequest
Generated: 2026-04-06

## Change Made
Replaced all 23 callers of `authenticateAgent()` in `app/api/` with `authenticateFromRequest(request)`, which extracts all 3 headers (Authorization, X-Agent-Id, Cookie) from the request object.

## Pattern A (20 files) - Direct call replacement
```
authenticateAgent(request.headers.get('Authorization'), request.headers.get('X-Agent-Id'))
  --> authenticateFromRequest(request)
```

## Pattern B (2 files) - Conditional auth with extracted variables
Replaced 4 blocks in `skills/route.ts` (3x) and `skills/settings/route.ts` (1x):
```
const authHeader = request.headers.get('Authorization')
const agentIdHeader = request.headers.get('X-Agent-Id')
let requestingAgentId: string | null = null
if (authHeader || agentIdHeader) {
  const auth = authenticateAgent(authHeader, agentIdHeader)
  ...
}
```
Replaced with:
```
const auth = authenticateFromRequest(request)
if (auth.error) { return ... }
const requestingAgentId = auth.agentId || null
```

## Pattern C (1 file) - messages/route.ts
3 call sites (POST, PATCH, DELETE) - standard replacement. Also updated 2 comments referencing `authenticateAgent`.

## Skipped (already migrated)
- `app/api/agents/[id]/route.ts`
- `app/api/sessions/[id]/command/route.ts`
- `app/api/sessions/[id]/restart/route.ts`
- `app/api/sessions/[id]/stop/route.ts`

## Skipped (not in scope)
- `services/headless-router.ts` (uses `req` not `request`)
- `tests/agent-auth.test.ts` (test file)
- `lib/agent-auth.ts` (definition)

## Files Modified (23)
1. `app/api/teams/route.ts` - import + 1 call site
2. `app/api/teams/[id]/route.ts` - import + 4 call sites
3. `app/api/teams/notify/route.ts` - import + 1 call site
4. `app/api/teams/[id]/tasks/route.ts` - import + 2 call sites
5. `app/api/teams/[id]/tasks/[taskId]/route.ts` - import + 2 call sites
6. `app/api/teams/[id]/documents/route.ts` - import + 2 call sites
7. `app/api/teams/[id]/documents/[docId]/route.ts` - import + 3 call sites
8. `app/api/teams/[id]/repos/route.ts` - import + 2 call sites
9. `app/api/teams/[id]/kanban-config/route.ts` - import + 2 call sites
10. `app/api/teams/[id]/kanban/items/route.ts` - import + 2 call sites
11. `app/api/teams/[id]/kanban/items/[itemId]/route.ts` - import + 2 call sites
12. `app/api/agents/[id]/hibernate/route.ts` - import + 1 call site
13. `app/api/agents/[id]/wake/route.ts` - import + 1 call site
14. `app/api/agents/[id]/skills/route.ts` - import + 3 call sites (Variant B)
15. `app/api/agents/[id]/skills/settings/route.ts` - import + 1 call site (Variant B)
16. `app/api/agents/[id]/config/deploy/route.ts` - import + 1 call site
17. `app/api/meetings/route.ts` - import + 1 call site
18. `app/api/meetings/[id]/route.ts` - import + 3 call sites
19. `app/api/messages/route.ts` - import + 3 call sites + 2 comment updates
20. `app/api/governance/transfers/route.ts` - import + 1 call site + 1 comment update
21. `app/api/governance/transfers/[id]/resolve/route.ts` - import + 1 call site
22. `app/api/webhooks/route.ts` - import + 1 call site
23. `app/api/webhooks/[id]/route.ts` - import + 1 call site

## Verification
- Type check (`npx tsc --noEmit`): PASS (zero errors)
- Zero remaining `authenticateAgent` references in `app/api/`: VERIFIED
- Total `authenticateFromRequest` references in `app/api/`: 27 files (23 updated + 4 pre-existing)
