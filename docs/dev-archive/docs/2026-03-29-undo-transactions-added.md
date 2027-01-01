# Undo Transactions Added — 2026-03-29

## Summary

Added `beginTransaction`/`commitTransaction`/`discardTransaction` undo support to all 9 mutation endpoints across 7 route files.

## Files Modified

### 1. `app/api/teams/[id]/route.ts`
- Added `path`/`os` imports + `TEAMS_JSON_PATH` constant
- **PUT** (update team): wrapped with `teams_json` transaction
- **DELETE** (delete team): wrapped with `teams_json` transaction

### 2. `app/api/teams/route.ts`
- Added `path`/`os` imports + `TEAMS_JSON_PATH` constant
- **POST** (create team): wrapped with `teams_json` transaction

### 3. `app/api/teams/create-with-project/route.ts`
- Added `path`/`os` imports + `TEAMS_JSON_PATH` constant
- **POST** (create team with project): wrapped entire team creation + orchestrator/github project mutation block with `teams_json` transaction. The `githubProject` validation early-return now calls `discardTransaction` before returning 400.

### 4. `app/api/teams/[id]/chief-of-staff/route.ts`
- Added `path`/`os` imports + `TEAMS_JSON_PATH` constant
- **POST remove-COS branch** (`cosAgentId === null`): wrapped `updateTeam` + pending-request rejection with `teams_json` transaction
- **POST assign-COS branch**: wrapped `updateTeam` + role-plugin auto-assign with `teams_json` transaction (uses renamed `beginTx2`/`commitTx2`/`discardTx2` to avoid redeclaration conflict)

### 5. `app/api/governance/manager/route.ts`
- Added `path`/`os` imports + `GOVERNANCE_JSON_PATH` constant
- **POST remove-manager branch** (`agentId === null`): wrapped `removeManager()` with `governance_json` transaction
- **POST assign-manager branch**: wrapped `setManager()` + role-plugin auto-assign with `governance_json` transaction

### 6. `app/api/governance/password/route.ts`
- Added `path`/`os` imports + `GOVERNANCE_JSON_PATH` constant
- **POST** (set password): wrapped `setGovernancePassword()` with `governance_json` transaction

### 7. `app/api/governance/transfers/[id]/resolve/route.ts`
- Added `path`/`os` imports + `TEAMS_JSON_PATH` constant
- **POST** (resolve transfer): transaction begun before `acquireLock` so teams.json snapshot is taken before any mutation. `commitTransaction` called inside the try block after `saveTeams` succeeds. A `txSettled` flag tracks whether the transaction was settled; the `finally` block calls `discardTransaction` if it wasn't (handles validation-failure early-returns and unexpected exceptions). The `saveTeams` failure path (SR-007 compensating action) also calls `discardTransaction` before returning 500.

## Operation Tags Used

| Route | operation tag |
|-------|--------------|
| team create/update/delete | `team:create` / `team:update` / `team:delete` |
| COS assign/remove | `team:update` |
| manager assign/remove | `governance:update` |
| password set | `governance:update` |
| transfer resolve | `team:update` |

## ConfigColumn Keys Used

- `teams_json` → `~/.aimaestro/teams/teams.json`
- `governance_json` → `~/.aimaestro/governance.json`

## Build Verification

`yarn build` passed with no TypeScript errors (Done in 31.79s).
