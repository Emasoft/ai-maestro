# Quick Fix Instructions: Wire Zod strict schemas to 8 team sub-routes
Generated: 2026-04-16

## Changes Made

Change 1:
- File: `app/api/teams/[id]/tasks/route.ts`
- Line(s): 1-21 (schema), 53-100 (POST body parsing)
- Change: Added CreateTaskSchema with .strict(), replaced manual typeof/Array.isArray checks with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/api/teams/[id]/tasks/[taskId]/route.ts`
- Line(s): 1-23 (schema), 25-88 (PUT body parsing)
- Change: Added UpdateTaskSchema with .strict(), replaced manual priority NaN check and array validation with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/api/teams/[id]/documents/route.ts`
- Line(s): 1-12 (schema), 45-60 (POST body parsing)
- Change: Added CreateDocSchema with .strict(), replaced raw body parsing with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/api/teams/[id]/documents/[docId]/route.ts`
- Line(s): 1-12 (schema), 44-58 (PUT body parsing)
- Change: Added UpdateDocSchema with .strict() (all fields optional), replaced raw body parsing with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/api/teams/[id]/kanban-config/route.ts`
- Line(s): 1-16 (schema), 42-71 (PUT body parsing)
- Change: Added KanbanColumnSchema + UpdateKanbanConfigSchema with .strict(), replaced 15 lines of manual typeof checks with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `app/api/teams/[id]/kanban/items/route.ts`
- Line(s): 1-14 (schema), 85-98 (POST body parsing)
- Change: Added CreateKanbanItemSchema with .strict(). Labels kept as string (not array) since downstream calls labels.split(',')
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `app/api/teams/[id]/kanban/items/[itemId]/route.ts`
- Line(s): 1-11 (schema), 42-56 (PATCH body parsing)
- Change: Added UpdateKanbanItemSchema with .strict(), replaced manual typeof+trim check with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 8:
- File: `app/api/teams/[id]/repos/route.ts`
- Line(s): 1-11 (schema), 55-67 (POST body parsing)
- Change: Added AddRepoSchema with .strict(), replaced manual typeof url check with Zod safeParse
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `app/api/teams/[id]/tasks/route.ts` - CreateTaskSchema, Zod parse in POST
2. `app/api/teams/[id]/tasks/[taskId]/route.ts` - UpdateTaskSchema, Zod parse in PUT
3. `app/api/teams/[id]/documents/route.ts` - CreateDocSchema, Zod parse in POST
4. `app/api/teams/[id]/documents/[docId]/route.ts` - UpdateDocSchema, Zod parse in PUT
5. `app/api/teams/[id]/kanban-config/route.ts` - UpdateKanbanConfigSchema, Zod parse in PUT
6. `app/api/teams/[id]/kanban/items/route.ts` - CreateKanbanItemSchema, Zod parse in POST
7. `app/api/teams/[id]/kanban/items/[itemId]/route.ts` - UpdateKanbanItemSchema, Zod parse in PATCH
8. `app/api/teams/[id]/repos/route.ts` - AddRepoSchema, Zod parse in POST

## Notes
- All schemas use .strict() to reject unknown fields (matches teams/route.ts pattern)
- All validation error responses return `{ error, issues }` with path+message per issue (matches pattern)
- GET handlers and DELETE handlers were NOT modified (per instructions)
- Auth checks, business logic, and error handling are unchanged
- `npx tsc --noEmit` passes with zero errors
- `npx eslint --quiet` passes with zero errors on all 8 files
- kanban/items labels field kept as z.string() (not z.array) because downstream code calls labels.split(',')
- assigneeAgentId uses z.string().uuid().nullable().optional() to match the existing null-handling semantics
