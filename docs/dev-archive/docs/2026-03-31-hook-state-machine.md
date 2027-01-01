# Agent Activity State Machine — Full Hook Coverage

**Date:** 2026-03-31
**Source:** Claude Code hooks documentation + codebase analysis

---

## Available Hook Events (24 total)

### Currently Handled by ai-maestro-hook.cjs
| Event | Matcher | State Written |
|-------|---------|--------------|
| `Notification` | `idle_prompt` | `waiting_for_input` + `notificationType: 'idle_prompt'` |
| `Notification` | `permission_prompt` | `waiting_for_input` + `notificationType: 'permission_prompt'` |
| `PermissionRequest` | `*` | `permission_request` + tool details |
| `Stop` | `*` | `idle` |
| `SessionStart` | `startup\|resume` | `active` |

### NOT Yet Handled (need adding)
| Event | What it detects | Priority |
|-------|----------------|----------|
| `SubagentStart` | Background agent spawned | HIGH — needed for "agents running" state |
| `SubagentStop` | Background agent finished | HIGH — needed to clear "agents running" |
| `SessionEnd` | Claude process exited | HIGH — clean exit detection |
| `StopFailure` | API error (rate limit, auth, billing) | MEDIUM — error state |
| `PreCompact` | Context compaction starting | LOW — informational |
| `PostCompact` | Context compaction done | LOW — informational |
| `Notification: elicitation_dialog` | MCP server requesting input | MEDIUM — special blocking state |
| `Notification: auth_success` | Auth completed | LOW — informational |

---

## Proposed 8-State Model

| # | State | Color | Pulse | Hook Source | Restart? | AutoContinue? | Approve? |
|---|-------|-------|-------|-------------|----------|---------------|----------|
| 1 | **Active** | green | yes | Between `SessionStart`/`Stop` | NO | NO | NO |
| 2 | **Idle (waiting)** | green | no | `Notification: idle_prompt` | YES | YES | NO |
| 3 | **Permission blocked** | orange | yes | `Notification: permission_prompt` | NO | NO | YES |
| 4 | **Subagents running** | blue | yes | `SubagentStart` (until all `SubagentStop`) | NO | NO | NO |
| 5 | **Exited** | gray | no | `SessionEnd` | N/A | N/A | N/A |
| 6 | **Error** | red | no | `StopFailure` | YES | NO | NO |
| 7 | **Compacting** | amber | yes | `PreCompact` → `PostCompact` | NO | NO | NO |
| 8 | **Elicitation** | purple | yes | `Notification: elicitation_dialog` | NO | NO | NO |

### State Transitions

```
SessionStart ──────────────► Active
Active + Stop ─────────────► Idle (between turns)
Active + SubagentStart ────► Subagents Running
Subagents Running + SubagentStop (last) ──► Active
Active + Notification:idle_prompt ────────► Idle (waiting for user)
Active + Notification:permission_prompt ──► Permission Blocked
Active + Notification:elicitation_dialog ─► Elicitation
Active + StopFailure ──────► Error
Active + PreCompact ───────► Compacting
Compacting + PostCompact ──► Active
Active + SessionEnd ───────► Exited
Idle + SessionEnd ─────────► Exited
Permission + Approve ──────► Active
Error + Restart ───────────► SessionStart
```

---

## Hook Registration Needed

Add to `~/.claude/settings.json` hooks:

```json
{
  "hooks": {
    "SubagentStart": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }],
    "SubagentStop": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }],
    "SessionEnd": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }],
    "StopFailure": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }],
    "PreCompact": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }],
    "PostCompact": [{ "matcher": "*", "command": "node ~/.claude/plugins/cache/.../scripts/ai-maestro-hook.cjs", "timeout": 5000 }]
  }
}
```

---

## Implementation Plan

### Phase 1: Add SubagentStart/SubagentStop + SessionEnd (HIGH)
- Track subagent count: increment on Start, decrement on Stop
- When count > 0: state = "subagents_running" (blocks restart + autoContinue)
- SessionEnd: write `status: 'exited'` + broadcast to dashboard

### Phase 2: Add StopFailure + Elicitation (MEDIUM)
- StopFailure: write `status: 'error'` + error type
- Elicitation: write `status: 'elicitation'` with MCP server details

### Phase 3: Add Compact events (LOW)
- PreCompact: write `status: 'compacting'`
- PostCompact: write `status: 'active'` (resume)

---

## SubagentStart/SubagentStop Input Schema

```json
// SubagentStart
{
  "session_id": "...",
  "hook_event_name": "SubagentStart",
  "agent_id": "subagent-uuid",
  "agent_type": "Explore|Plan|Bash|custom",
  "prompt": "task description...",
  "description": "short summary"
}

// SubagentStop
{
  "session_id": "...",
  "hook_event_name": "SubagentStop",
  "agent_id": "subagent-uuid",
  "agent_type": "Explore|Plan|Bash|custom",
  "last_assistant_message": "final response text",
  "stop_hook_active": boolean
}
```

## SessionEnd Input Schema

```json
{
  "session_id": "...",
  "hook_event_name": "SessionEnd",
  "end_reason": "clear|resume|logout|prompt_input_exit|bypass_permissions_disabled|other"
}
```
