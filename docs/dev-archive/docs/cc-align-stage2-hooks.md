# Stage 2 impact scan: hooks bucket (TRDD-2PFVKO7P)

Counts: bullets 24, shortlisted 24 (qs listed 16 matches + 8 borderline; filter dropped 0 of 24), ADOPT 0, REMOVE-WORKAROUND 0, DEFER 1, N/A 23.
Quicksilver: run 1 exit code 0 (the only run). Receipt: `24 scanned · 22 matched · 8 borderline · 3.3s · jev 8.9k tok ($0.0004) · via openrouter`. Threshold 0.4 matched almost everything, so verdicts below rest on code greps, not the filter.
Searched (absolute paths, lib services app server.mjs scripts .claude/agents,scripts,skills hooks plugins): SubagentStop, PermissionRequest, SessionStart, UserPromptSubmit, Elicitation, WorktreeCreate, OTEL_, hook_execution_complete, "hooks ran", "matcher", subagentCount, ai-maestro-hook.cjs. ADOPT list is empty so no minimum-version / target-repo rows. Note: ai-maestro-hook.cjs (the hook that feeds chat-state) is NOT in this repo (only referenced at services/sessions-service.ts:232); it ships in a plugin repo (likely Emasoft/ai-maestro-plugin), ? INFERRED.

## DEFER
- v2.1.275-32: Fixed `SubagentStop` hooks with a specific `matcher` firing for every stopping subagent whose agent type was empty
  Verdict: DEFER (verify in plugin repo, ? INFERRED). ai-maestro's stop/restart safe-state gate depends on a subagent counter decremented by SubagentStop (lib/session-safe-state.ts:80-92 ✓ VERIFIED; scripts/aimaestro-hook.sh:94,116,138 passes `--subagent-count`). If the plugin's SubagentStop hook uses a matcher, counting could have been off for empty-agent-type subagents on < 2.1.275. Check the hook config in the plugin repo; no change here. Min version 2.1.275. Repo: plugin repo, not ai-maestro.

## NOT-APPLICABLE (one line each; all ✓ VERIFIED by grep miss + reading hit sites unless noted)
- v2.1.287-4, v2.1.280-4, v2.1.274-3, v2.1.274-4, v2.1.287-52, v2.1.280-73: OTel events / hook counts / timeout notices; grep for OTEL_ and hook_execution_complete in lib services app server.mjs scripts = 0 hits; no consumer.
- v2.1.286-39: `verify` skill commit guidance; .claude/skills holds only scenario skills, no skill named `verify` (ls checked).
- v2.1.284-38: Elicitation hook block; only the event name list lib/converter/types.ts:422-423 mentions it; no Elicitation hook is written.
- v2.1.284-94, v2.1.283-73, v2.1.280-83, v2.1.229-2, v2.1.281-160: Claude Tag / self-hosted runner / web routines; ai-maestro uses none.
- v2.1.281-113: /batch with WorktreeCreate; only the name list types.ts:421 mentions WorktreeCreate.
- v2.1.281-131, v2.1.271-80, v2.1.269-60: /hooks and VSCode UI changes; no code reads them.
- v2.1.280-85: agent-type PermissionRequest hooks; ChangeHook allowlist is PreToolUse/PostToolUse/Stop/Notification/SubagentStop/SubagentStart (services/element-management-service.ts:6703-6706) and writes only command hooks (hookConfig.command, :6709-6711). Not affected.
- v2.1.277-25: SessionStart output after /clear dropping first message; ai-maestro only injects prompts via tmux send-keys (services/shared-state.ts:107); no SessionStart output printed by ai-maestro found. Benign fix.
- v2.1.274-36: Stop prompt hooks; no prompt-type Stop hook written.
- v2.1.271-51: spinner text/elapsed time during SessionStart/UserPromptSubmit/PreToolUse/SessionEnd hooks, Esc cancels a SessionStart-waiting prompt. Screen/keystroke relevance checked: server.mjs:1445-1453 filters status patterns with `/[✳·]\s*\w+ing[\.…]/`, "esc to interrupt", used only to suppress log writes (not to drive agents). A new hook spinner line is at worst logged; N/A. ? INFERRED for any tmux-pane idle detection elsewhere (no pane-regex module found in lib).
- v2.1.268-38: PermissionRequest hooks in `--print`; ai-maestro agents run interactively (PermissionRequest branch lives in the plugin hook, sessions-service.ts:232). N/A.
- v2.1.243-26: hook `if` conditions with `$()`; grep for `"if"` hook conditions in lib services scripts hooks plugins = 0 relevant hits.
