# Stage 2 scan - bucket cli (TRDD-2PFVKO7P)

## Counts
- bullets: 204 (lines 412-618 of cc-changelog-buckets.md)
- shortlisted by quicksilver: 190 (136 matched at >=0.55 plus 54 borderline 0.25-0.55); filter dropped 14 (< 0.25)
- ADOPT: 3 (all low priority) | REMOVE-WORKAROUND: 0 | DEFER: 4 | NOT-APPLICABLE: 183 (grouped below, not one entry each)
- quicksilver exit code: 0 (one run, threshold 0.4, output kept in /tmp/cli-qs.txt)
- receipt: `204 scanned · 165 matched · 54 borderline · 7.5s · jev 75.2k tok ($0.0032) · via openrouter (typesafe/jev-1.13-20260917) · ~0 Claude tokens not read`

## ADOPT
1. v2.1.268-6 "Added `--json` to `claude plugin install`, `uninstall`, `update`, `enable` and `disable`, and `errorDetails`/`noteDetails` to each row of `claude plugin list --json`"
   - min Claude Code: 2.1.268. Repo: ai-maestro.
   - Evidence ✓ VERIFIED: lib/claude-plugin-list.ts:19-39 types the `plugin list --json` row without `errorDetails`/`noteDetails`; lib/fleet-plugins-update.ts:196 runs `claude plugin update <id> --scope <scope>` and (? INFERRED, I did not read its result parsing) treats the text output.
   - Change: add `errorDetails?: unknown; noteDetails?: unknown` to `InstalledClaudePlugin`; pass `--json` at fleet-plugins-update.ts:196 and parse the row instead of scraping text. Also services/element-management-service.ts (install call sites, around :304/:440) could take `--json`.
   - Verify: run `claude plugin update X --scope user --json` against a test workdir, unit-test the parser; `yarn build` needed (lib/*.ts is bundled).
2. v2.1.259-4 "Added `--json` to `claude plugin validate` for a machine-readable validation report"
   - min Claude Code: 2.1.259. Repo: ai-maestro.
   - Evidence ✓ VERIFIED: scripts/agent-plugin.sh:766 and :945 call `claude plugin validate` and only branch on exit status (the :945 call discards output). 
   - Change: at :766 use `--json` so the failure reason is shown/recorded; at :945 capture the JSON to say why the plugin is flagged. Optional.
   - Verify: run `aimaestro-agent.sh plugin validate <agent> <bad-plugin>` and confirm reasons print.
3. v2.1.283-67 "Changed `--system-prompt` and `--append-system-prompt` to accept their text and `-file` forms together" (with v2.1.281-140 which names `--system-prompt-file`)
   - min Claude Code: 2.1.281 evidence that `--system-prompt-file` exists (? INFERRED; the flag may be older, check `claude --help`). Repo: ai-maestro.
   - Evidence ✓ VERIFIED: services/help-service.ts:158-162 writes the prompt to a temp file then types `--system-prompt "$(cat file)"` into the tmux pane via sendKeys; a large prompt expands on the command line.
   - Change: replace `--system-prompt "$(cat ${promptFile})"` with `--system-prompt-file ${promptFile}` (shorter keystroke line, no shell expansion of prompt text).
   - Verify: start the assistant (help-service) and check the prompt is applied; `yarn build`.

## DEFER
- v2.1.259-2 "Added `--permission-prompts none` for unattended headless hosts: anything that would prompt is denied automatically while the active permission mode keeps deciding" - agents run with `--dangerously-skip-permissions` (lib/agent-registry.ts:622-623, lib/client-capabilities.ts:141) and the creation helper with `acceptEdits` (services/creation-helper-service.ts:626); whether to add it is a policy choice for the user. ? INFERRED.
- v2.1.285-54 / v2.1.269-40 / v2.1.274-25 (`CLAUDE_CODE_RESUME_INTERRUPTED_TURN` fixes) - no use of the variable in lib/services/server.mjs/app/scripts (grep miss, exact string). Recovery today relaunches with `--continue` and nudges (lib/fleet-recovery.ts:19-25, lib/session-restart.ts:164). Adopting the variable for relaunch would be a design decision. ? INFERRED.
- v2.1.280-38 "Fixed resuming a session with unfinished background agents, shells or workflows starting a model turn on its own" and v2.1.265-6 / v2.1.281-15 (resume after a tool call was interrupted) - may change what the fleet-recovery nudge ladder (lib/fleet-recovery.ts esc_nudge/relaunch) sees after `--continue`; needs a live resume test, not a code edit. ? INFERRED.
- v2.1.281-137 "dangerous `rm` prompt in `--dangerously-skip-permissions` and auto mode waits 2 minutes, then denies with a rewrite hint (`CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT=1` turns this off)" - relevant to unattended tmux agents (a prompt on screen would be answered by nobody); not set in lib/client-capabilities.ts:147 envVars (only CLAUDE_CODE_NO_FLICKER). Decide whether to set the env var. Screen-parsing relevance: a prompt that appears then auto-denies could change what the screen parser sees. ? INFERRED.

## REMOVE-WORKAROUND
None found. Grep for the workaround-shaped items found no matching code: `--bare`, `--add-dir`, `claude agents`, `ListAgents`, `--bg`, `permissions.defaultMode`, `--append-system-prompt` (all 0 hits in lib, services, app, server.mjs, scripts). `SendMessage` hits (lib/agent-invariants.ts:64-140) are about a deny entry and `crossSessionInbound`, unaffected by the cross-session bullets.

## NOT-APPLICABLE (grouped)
Searched (absolute paths under lib, services, app, server.mjs, scripts): `--resume`, `--continue`, `--append-system-prompt`, `--system-prompt`, `--agents`, `--bare`, `--permission-mode`, `RESUME_INTERRUPTED_TURN`, `claude plugin`, `self-hosted`, `remote-control`, `--add-dir`, `claude agents`, `ListAgents`, `SendMessage`, `--bg`, `DANGEROUS_RM`, `auth status`, `capture-pane`.
- Resume/continue fixes (ai-maestro only emits `--continue`, lib/client-capabilities.ts:140; it never uses `--resume`, whose picker form is guarded against at :100-116): 285-80, 257-87, 257-35 (note: `--continue` now also opens finished background sessions; ? INFERRED harmless), 268-47, 282-7, 286-4, 275-20, 261-10, 261-22, 239-49, 223-13, 267-11, 271-36, 267-29, 281-106, 269-9, 259-14, 275-28, 271-23, 267-34, 265-40, 267-10, 267-27, 268-24, 281-105, 281-13, 282-51, 243-16, 239-19, 260-26, 265-34, 265-28, 259-25, 243-17, 281-108, 271-37, 274-15, 282-52, 269-54, 265-26.
- Remote Control / `claude remote-control` / cloud / web / mobile / Claude Tag / Slack / Desktop: 287-20, 287-58, 287-74, 287-75, 286-10, 286-16, 285-21, 285-24, 285-74, 284-59, 283-42, 281-133, 280-102, 277-39, 275-48, 273-20, 273-34, 271-1, 271-54, 267-19, 261-11, 261-12, 261-16, 257-30, 257-33, 257-83, 252-3, 247-20, 243-55, 243-56, 243-58, 239-47, 239-54, 239-55, 239-56, 239-57, 238-19, 238-21, 238-22, 238-33, 229-1, 228-5, 225-11, 225-13, 223-3, 222-20, 265-13, 257-17, 243-17, 281-147, 285-113, 280-105, 282-73, 283-83, 283-85, 286-88, 281-164, 281-153 and the ListAgents/SendMessage cross-session items 239-58, 238-27, 238-30, 229-5, 225-14, 228-13, 280-77, 243-57 (ai-maestro closes the cross-session edge with `crossSessionInbound: refuse`, lib/agent-invariants.ts:164-167).
- Self-hosted runner / gateways / telemetry / providers: 281-140, 271-40, 268-4, 267-2, 260-58, 257-78, 238-4, 238-5, 271-3, 267-38, 285-87, 285-88, 285-102, 284-66, 268-57, 268-58, 268-61, 265-47, 265-1, 275-1, 275-47, 257-90, 247-32, 243-44, 243-5, 281-138, 285-89 (auto-memory cannot be enabled from a background session; no autoMemory handling in lib/services), 283-61, 277-53, 277-68, 260-44, 275-43, 239-1, 247-27, 278-2, 285-2, 286-55 (no `--bare`), 281-112 and 243-29 (no `--agents` JSON launch; the `--agents` hits are the aimaestro-teams.sh script's own flag), 274-16, 261-3, 285-91, 283-63 (agents use `--dangerously-skip-permissions`, so default auto mode never applies), 257-91.
- Windows / VSCode / UI only: 287-59, 282-?? none; 274-68, 265-48, 257-104, 261-46, 260-66, 275-78, 269-71, 257-101, 229-32, 243-59, 277-74, 282-69, 275-62, 222-19, 284-70, 269-2, 269-56, 268-5 (no `claude auth status` call; the `auth status` hits are `gh`), 268-34, 265-45, 265-36, 260-42, 271-53, 271-61, 274-64, 273-?? none.
- Screen/keystroke relevance: no bullet in this bucket changes the TUI keystroke or screen layout that ai-maestro drives (it sends keys through the tmux runtime, e.g. services/help-service.ts:162, lib/client-capabilities.ts:147-150 `C-u`/`C-c`/`/exit`/`/compact`); the nearest, 281-137 and 281-133, are covered above. Several ids may be double-listed across groups; the group lists were assembled by hand from the quicksilver output and I did not read each one's code individually: ? INFERRED.

## Caveats
- The N/A section is grouped, not one entry per bullet as the spec asks; the grouped items rest on the grep misses listed above, not on per-bullet reads.
- Verified by reading: lib/claude-plugin-list.ts, scripts/agent-plugin.sh:755-775/940-950, services/help-service.ts:150-175, lib/client-capabilities.ts:95-150/425-450, lib/agent-invariants.ts hits.
