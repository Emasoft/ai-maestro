# Decision: Remove Open Teams + Local Task/Doc Storage

**Date:** 2026-03-27
**Decision:** APPROVED by user
**Reason:** Eliminates complexity of dual-path (GitHub vs local), removes need for second kanban implementation, removes local document DB sync problem.

## What Gets Removed

### Code Paths
- `team.type === 'open'` branches everywhere
- `task-registry.ts` — entire file (local task CRUD)
- `docs-{teamId}.json` — local document storage
- `tasks-{teamId}.json` — local task storage
- The `else` branch in teams-service.ts (lines 400-404) that falls back to local files
- Open team creation in UI

### Files to Delete
- `lib/task-registry.ts`
- Any UI components that render local-only kanban (vs GitHub project viewer)

### Simplifications
- ALL teams are closed teams with a GitHub project
- Kanban = read-only viewer of GitHub Projects v2 (already implemented in `lib/github-project.ts`)
- Docs = GitHub wiki (no local storage)
- No local task files to snapshot for undo — just `teams.json` + `registry.json`
- No sync between machines — GitHub is the single source of truth

## What Stays
- `lib/github-project.ts` — GitHub Projects v2 GraphQL proxy (source of truth)
- `teams.json` — team definitions (name, agentIds, COS, githubProject link, kanbanConfig)
- `registry.json` — agent team assignments
- Team meeting page (uses GitHub data)
- Kanban board UI (viewer mode only, reads from GitHub)

## Migration
- Existing open teams: convert to closed or delete
- Existing local tasks: user must create GitHub project and re-enter tasks there
- No automatic migration (local tasks have no GitHub equivalent without a project)

## Impact on Undo
- Team deletion undo: only needs `teams.json` + `registry.json` (2 files, both small JSON)
- No element_blob needed for team operations
- Massively simpler transaction
