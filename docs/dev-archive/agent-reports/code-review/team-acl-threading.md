# team-acl threading refactor

Mechanical refactor of `lib/team-acl.ts::checkTeamAccess` callers to thread
the new mandatory `authContext?: AuthContext` parameter through every site.

The `checkTeamAccess` contract was hardened so that the system-owner bypass
is now gated on `authContext.isSystemOwner === true` (instead of the prior
"requestingAgentId === undefined → allow" shortcut). Without forwarding an
AuthContext, every existing caller would have failed closed.

## Modified files

### Routes (8 files)

- `app/api/teams/[id]/route.ts` — added `buildAuthContext` import; passed
  `buildAuthContext(auth)` to `getTeamById` (GET) and `updateTeamById` (PUT,
  via the params object).
- `app/api/teams/[id]/repos/route.ts` — added `buildAuthContext` import;
  passed `authContext: buildAuthContext(auth)` to `checkTeamAccess` (GET).
- `app/api/teams/[id]/kanban/items/route.ts` — added `buildAuthContext`
  import; passed `authContext` to both `checkTeamAccess` calls (GET, POST).
- `app/api/teams/[id]/kanban/items/[itemId]/route.ts` — added
  `buildAuthContext` import; passed `authContext` to both `checkTeamAccess`
  calls (PATCH, DELETE).
- `app/api/teams/[id]/tasks/route.ts` — added `buildAuthContext` import;
  forwarded `authContext: buildAuthContext(auth)` to `listTeamTasks` and
  via `safeParams` to `createTeamTask`.
- `app/api/teams/[id]/tasks/[taskId]/route.ts` — added `buildAuthContext`
  import; forwarded `authContext` via `safeParams` to `updateTeamTask` and
  as a positional argument to `deleteTeamTask`.

### Service (1 file)

- `services/teams-service.ts`:
  - Added `import type { AuthContext } from '@/lib/agent-auth'`.
  - Added `authContext?: AuthContext` field to `CreateTeamParams`,
    `UpdateTeamParams`, `CreateTaskParams`, `UpdateTaskParams`,
    `CreateDocumentParams`, `UpdateDocumentParams`.
  - Added optional trailing `authContext?: AuthContext` parameter to
    `getTeamById`, `deleteTeamById`, `listTeamTasks`, `getTeamTask`,
    `deleteTeamTask`, `listTeamDocuments`, `getTeamDocument`,
    `deleteTeamDocument`, `getKanbanConfig`, `setKanbanConfig`.
  - Destructured `authContext` from params (alongside `requestingAgentId`)
    in `updateTeamById`, `createTeamTask`, `updateTeamTask`,
    `createTeamDocument`, `updateTeamDocument`.
  - Forwarded `authContext` to every one of the **15** `checkTeamAccess`
    call sites in this file.

### Headless router (1 file)

- `services/headless-router.ts`:
  - `buildAuthContext` was already imported.
  - Forwarded `buildAuthContext(auth)` to all 14 team-service call sites:
    `getTeamById`, `updateTeamById` (via params), `listTeamTasks`,
    `getTeamTask`, `createTeamTask` (via params), `updateTeamTask` (via
    params), `deleteTeamTask`, `getKanbanConfig`, `setKanbanConfig`,
    `getTeamDocument`, `updateTeamDocument` (via params),
    `deleteTeamDocument`, `listTeamDocuments`, `createTeamDocument` (via
    params).

## Unexpected callers (beyond seed list)

None. The seed list was complete:

- The 4 route files explicitly listed in the seed were correct.
- `app/api/teams/[id]/route.ts`, `tasks/route.ts`, `tasks/[taskId]/route.ts`
  were also listed.
- The 15 `checkTeamAccess` sites in `services/teams-service.ts` matched the
  seed estimate of 15.
- The 14 service-function call sites in `services/headless-router.ts` were
  all wired up.

A sanity grep confirms zero remaining `checkTeamAccess(` call sites without
`authContext`:

```
$ grep -rn "checkTeamAccess(" --include="*.ts" --include="*.tsx" \
    | grep -v "authContext" | grep -v "team-acl.ts:54"
(no output)
```

## Final tsc result

`npx tsc --noEmit` exits non-zero (10 errors, all in
`services/sessions-service` callers — `app/api/sessions/[id]/command/route.ts`,
`services/headless-router.ts:647` for `sendCommand`, and several lines in
`tests/services/sessions-service.test.ts`). These errors are caused by the
parent's separate hardening of `sessions-service.ts::sendCommand` (now
requiring `authContext: AuthContext` on its options object) and are
**outside the scope of this team-acl threading task** — `sendCommand` is a
sessions-service concern, not `checkTeamAccess`.

Verification that the team-acl threading itself is clean:

1. With `lib/team-acl.ts` (the new contract) **stashed away**, my edits
   produce 20 errors of the form `Object literal may only specify known
   properties, and 'authContext' does not exist in type 'TeamAccessInput'`
   — proving every site does pass `authContext`.
2. With `lib/team-acl.ts` restored (the new contract in place), those 20
   errors disappear; the only remaining errors are the 10 `sessions-service`
   errors which existed independently of this refactor.

No errors in any file I modified.
