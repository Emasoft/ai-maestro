# Claude Code Hooks — Complete Reference (2026-03-31)

Source: https://code.claude.com/docs/en/hooks

## All 26 Hook Events

| # | Event | Can Block? | Matcher |
|---|-------|:---:|---------|
| 1 | SessionStart | No | startup\|resume\|clear\|compact |
| 2 | SessionEnd | No | clear\|resume\|logout\|prompt_input_exit\|bypass_permissions_disabled\|other |
| 3 | UserPromptSubmit | Yes | none (always fires) |
| 4 | PreToolUse | Yes | tool name regex |
| 5 | PostToolUse | No | tool name regex |
| 6 | PostToolUseFailure | No | tool name regex |
| 7 | PermissionRequest | Yes | tool name regex |
| 8 | Notification | No | permission_prompt\|idle_prompt\|auth_success\|elicitation_dialog |
| 9 | Stop | Yes | none (always fires) |
| 10 | StopFailure | No | rate_limit\|authentication_failed\|billing_error\|invalid_request\|server_error\|max_output_tokens\|unknown |
| 11 | SubagentStart | No | agent type |
| 12 | SubagentStop | Yes | agent type |
| 13 | TaskCreated | Yes | none |
| 14 | TaskCompleted | Yes | none |
| 15 | TeammateIdle | Yes | none |
| 16 | InstructionsLoaded | No | session_start\|nested_traversal\|path_glob_match\|include\|compact |
| 17 | ConfigChange | Yes | user_settings\|project_settings\|local_settings\|policy_settings\|skills |
| 18 | CwdChanged | No | none |
| 19 | FileChanged | No | filename basename |
| 20 | PreCompact | No | manual\|auto |
| 21 | PostCompact | No | manual\|auto |
| 22 | Elicitation | Yes | MCP server name |
| 23 | ElicitationResult | Yes | MCP server name |
| 24 | WorktreeCreate | Yes | none |
| 25 | WorktreeRemove | No | none |
| 26 | UserPromptSubmit | Yes | none |

## AI Maestro Handles (9 of 26)

Currently registered in install-hooks.sh:
1. Notification (idle_prompt\|permission_prompt\|elicitation_dialog)
2. Stop
3. StopFailure
4. SessionStart
5. SessionEnd
6. SubagentStart
7. SubagentStop
8. PreCompact
9. PostCompact

## Future hooks to consider

- **TaskCreated/TaskCompleted** — sync with AI Maestro kanban
- **ConfigChange** — detect plugin changes, auto-restart agents
- **TeammateIdle** — coordinate agent teams
- **InstructionsLoaded** — audit which rules are active
