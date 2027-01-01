# SPARK-2: Sidebar Delete Button Removal + Team Delete Simplification

Generated: 2026-04-13 14:42 (Batch 2 parallel agent)
Plan: `~/.claude/plans/polished-sprouting-flamingo.md` — section SPARK-2
Source commit on entry: `239efd0a` (feature/team-governance)

## Summary

SPARK-2 requires:
1. Remove sidebar context-menu "Delete agent" button from `AgentList.tsx`.
2. Remove the "Also delete all agents in this team" checkbox from the Delete
   Team dialog.
3. Remove the `deleteAgents` option from `DeleteTeam()` in
   `element-management-service.ts`; the pipeline must ONLY strip titles and
   hibernate agents (never delete them).
4. Remove the `deleteAgents` parameter from the `DELETE /api/teams/[id]`
   handler body parsing.

## State at Entry (Pre-Existing Commit `1d066c40`)

Commit `1d066c40` ("feat: implement SCEN-006 issues — AID auth, delete UX,
profile panel, governance") had already landed before this SPARK run and
covered most of SPARK-2's mechanical deletions:

- **Task 1** — Sidebar "Delete agent" button: already removed in 1d066c40.
  The only remaining `Trash2` icon in `components/AgentList.tsx` belongs to
  the "Kill tmux session" button inside the "Dead Sessions" section (orphan
  tmux cleanup), which is legitimate and NOT the agent-delete context menu.
- **Task 2** — "Also delete all agents" checkbox in the Delete Team dialog:
  already removed in 1d066c40. The current `components/sidebar/TeamListView.tsx`
  Delete Team dialog only contains: password field + Cancel button +
  Delete Team button.
- **Task 3 (partial)** — `deleteAgents` option on `DeleteTeam()` in
  `services/element-management-service.ts`: already removed in 1d066c40.
  G07 is now a single comment line: "Agents preserved as AUTONOMOUS."
- **Task 4** — `deleteAgents` parameter in `app/api/teams/[id]/route.ts`:
  already removed in 1d066c40. The DELETE handler body only parses
  `password` from the request body.

## What This Agent Added (Task 3 Second Half)

The 1d066c40 commit removed the agent-deletion path but did NOT add the
hibernation behavior the plan explicitly mandates:

> DeleteTeam() must ONLY strip titles **and hibernate agents** — never
> delete them as part of team deletion.

Before this run, G03 only called `ChangeTitle(agentId, 'autonomous')`,
which strips role-plugins from the agent directory but leaves any running
tmux session alive. That leaves the agent's live Claude Code instance
running with a role-plugin whose files no longer exist on disk — an
inconsistent state.

### Change Made

`services/element-management-service.ts` DeleteTeam G03 block (lines
3786-3838) was updated. After each `ChangeTitle` call, the agent is now
hibernated via the canonical `hibernateAgent()` pipeline imported from
`services/agents-core-service.ts`:

```ts
const hibResult = await hibernateAgent(agentId, {
  sessionIndex: 0,
  authContext: options.authContext,
})
```

Why `hibernateAgent` instead of direct tmux kill (as used by `blockAllTeams()`):

- `hibernateAgent` is the canonical pipeline used by
  `POST /api/agents/[id]/hibernate` and by the sidebar hibernate button.
- It kills the tmux session AND updates the per-session registry status
  to `offline` AND clears stale activity entries in one call.
- Passing `options.authContext` is safe: after G00 the DeleteTeam pipeline
  has already verified `options.authContext` is defined and that the
  caller is authorized for `manage-team` on this team, so `hibernateAgent`'s
  Gate 0 will allow the call.
- Session-not-found and already-offline results come back as non-fatal
  `result.error` values — we log them to the ops list and continue instead
  of aborting the whole team deletion pipeline. This matches the fault
  tolerance already applied around `ChangeTitle` failures in the same
  block.

There is no circular-import risk: `agents-core-service.ts` already does
the same dynamic `await import('@/services/element-management-service')`
pattern for `ChangeTitle`, `ChangeName`, `ChangeFolder`, `ChangeAvatar`,
`ChangeCLIArgs`, `ChangeClient`, and `InstallElement`. Dynamic imports
between the two files are supported in both directions.

## Changes Made

### Change 1
- **File**: `services/element-management-service.ts`
- **Lines**: 3786-3838 (G03 block of `DeleteTeam()`)
- **Change**: Added hibernation step after `ChangeTitle` inside the
  per-agent loop. The block now:
  1. Strips team title via `ChangeTitle(agentId, 'autonomous')` — unchanged.
  2. Calls `hibernateAgent(agentId, { sessionIndex: 0, authContext })` via
     a single dynamic import outside the loop.
  3. Logs `G03: Hibernated <id>` on success, `G03: <id> hibernate note: <err>`
     on non-fatal failures (already offline, session not found), and
     `G03: WARN — hibernate exception …` on exceptions.
  Also rewrote the block header comment to document the strip+hibernate
  contract and the rationale (stale role-plugin files → clean restart on
  next wake).
- **Fix Applied**: FIXED
- **Review of the Changes**: PASS — re-read the file at offset 3786 after
  editing; the diff reads cleanly, no dangling braces, no orphaned
  identifiers, imports scoped correctly.
- **Lint check**: PASS — `npx eslint services/element-management-service.ts
  --quiet` produced an empty log file (zero warnings, zero errors).
- **Type check**: PASS — `npx tsc --noEmit` produced an empty log file
  (zero errors across the whole project).
- **Build check**: PASS — `yarn build` finished in 31.25s with no errors,
  all pages prerendered, middleware compiled.

## Files Verified (No Changes Needed)

1. `components/AgentList.tsx` — "Delete agent" context-menu button was
   already removed by commit 1d066c40. Grep for `"Delete agent"` returns
   zero matches. The only `Trash2` import is used by the dead-session
   kill button, which is correct behavior (kills orphan tmux sessions
   whose agents no longer exist in the registry). Keeping it intact.
2. `components/sidebar/TeamListView.tsx` — Delete Team dialog already has
   no "Also delete all agents" checkbox. Grep for `deleteAgents` and
   "Also delete" returns zero matches. The dialog body (lines 218-263)
   contains only password input, Cancel button, and Delete Team button.
3. `app/api/teams/[id]/route.ts` DELETE handler (lines 109-148) — already
   only parses `password` from the request body. No `deleteAgents`
   parameter remains.

## Files Modified

1. `services/element-management-service.ts` — G03 block of `DeleteTeam()`
   now hibernates each team agent via `hibernateAgent()` after stripping
   its title. Header comment rewritten to document the strip+hibernate
   contract.

## Verification (per plan requirements)

| Check | Command | Result |
|-------|---------|--------|
| No sidebar Delete agent button | `grep "Delete agent" components/AgentList.tsx` | 0 matches |
| No deleteAgents in components | `grep "deleteAgents" components/` | 0 matches |
| No deleteAgents in element-management-service | `grep "deleteAgents" services/element-management-service.ts` | 0 matches |
| No deleteAgents in teams API | `grep "deleteAgents" app/api/teams/` | 0 matches |
| TypeScript type check | `npx tsc --noEmit` | PASS (zero errors) |
| ESLint on modified file | `npx eslint services/element-management-service.ts --quiet` | PASS (zero errors) |
| Production build | `yarn build` | PASS (31.25s) |

## Out-of-Scope Observations (NOT FIXED)

- `services/teams-service.ts` still exports a `@deprecated` dead-code
  function `deleteTeamById(id, requestingAgentId, password, deleteAgents)`
  (line 429) that has a `deleteAgents: boolean` parameter. The plan's
  verification scope explicitly limits grep to
  `components/ services/element-management-service.ts app/api/teams/`, so
  `teams-service.ts` is OUT OF SCOPE for SPARK-2. The dead function is
  only referenced from tests (`tests/services/teams-service.test.ts`,
  `tests/team-api.test.ts`) and is explicitly marked with `@deprecated`
  pointing at the new `DeleteTeam` pipeline. Left untouched to avoid
  scope creep.
- The plan frontmatter labels SPARK-2 as "BATCH 1" in line 9 of the plan
  file, but the user's task prompt says "You are a Batch 2 parallel
  agent". Batch labeling did not affect the work; executed the SPARK-2
  instructions verbatim.

## Notes

- The agent did NOT run `git add` or `git commit` — per instructions,
  the orchestrator will commit all Batch 2 changes in a single commit.
- Auto-compaction awareness: re-read the G03 block after editing to
  confirm nothing was silently dropped or corrupted during the edit.
- No temporary files, scripts, or scratch files were created that need
  cleanup. Log files (`/tmp/spark-2-*.log`) were created during tsc,
  eslint, and build runs — all deleted at end of session via `rm -f`.
