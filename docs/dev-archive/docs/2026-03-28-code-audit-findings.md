# Code Audit Fixes — 2026-03-28

## FIX 1 (CRITICAL): agent-plugin.sh path traversal — APPLIED
- File: `scripts/agent-plugin.sh`
- Added input validation rejecting `/`, `\`, `..`, and shell metacharacters in `$plugin` (cmd_plugin_uninstall, cmd_plugin_reinstall) and `$name` (cmd_marketplace_remove) before any `rm -rf` operations.

## FIX 2 (CRITICAL): marketplaces/route.ts command injection — APPLIED
- File: `app/api/settings/marketplaces/route.ts`
- Added validation before `execSync(`which "${config.command}"`)` calls in LSP and MCP executable checks (lines ~186, ~203). Rejects commands with shell metacharacters or length >200.

## FIX 3 (HIGH): github-project.ts sq() vs shellSafe — SKIPPED (no issue)
- File: `lib/github-project.ts`
- No `sq()` function exists. The file uses `spawnSync('gh', args)` with array arguments (no shell), which is already safe against injection. No fix needed.

## FIX 4 (HIGH): MeetingRoom.tsx wrong endpoint — SKIPPED (by design)
- File: `components/team-meeting/MeetingRoom.tsx`
- The `POST /api/teams` call creates a real team to associate tasks/messages with a meeting. This is intentional — meetings need a team entity for kanban and chat. Not a governance bypass.

## FIX 5 (HIGH): Kanban role-based access — APPLIED
- File: `app/api/teams/[id]/kanban/items/route.ts` (POST)
  - Added missing `checkTeamAccess` call (was present in GET but missing in POST)
  - Added governance role check: only MANAGER, ORCHESTRATOR, or COS agents can write
- File: `app/api/teams/[id]/kanban/items/[itemId]/route.ts` (PATCH, DELETE)
  - Added missing `import { checkTeamAccess }` and `checkTeamAccess` calls (both handlers had none)
  - Added governance role check to both PATCH and DELETE handlers
  - Web UI requests (no X-Agent-Id header) remain allowed (Phase 1 localhost model)
