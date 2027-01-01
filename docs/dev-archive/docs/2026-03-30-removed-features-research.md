# Removed / Changed Features Research: origin/main vs feature/team-governance

**Date:** 2026-03-30
**Branch comparison:** `origin/main` -> `feature/team-governance` (HEAD, 389 commits ahead)
**Methodology:** `git diff`, `git show`, `git grep`, `git ls-tree` across both branches

---

## Executive Summary

The `feature/team-governance` branch introduces a comprehensive governance system while making one major architectural removal: **open teams**. No features related to human participants, invitations, agendas/scheduling, file sharing, or calendar events were ever implemented on `origin/main` -- they simply do not exist in the codebase. The chat system, meeting system, and notification system all remain intact on HEAD with only minor improvements.

---

## 1. Open Teams / Groups

### What existed on origin/main

- **`types/team.ts`**: `TeamType = 'open' | 'closed'` -- teams could be either type
- **`Team.type`** was optional (`type?: TeamType`) -- defaulted to 'open' when absent
- Open teams had **no messaging restrictions** -- any agent could message team members
- Closed teams were optional and required a `chiefOfStaffId` to route external messages

### What changed on HEAD

- **`types/team.ts`**: `TeamType = 'closed'` -- only closed teams exist
- **`Team.type`** is now required (`type: TeamType`) and always `'closed'`
- All open teams are **auto-migrated to closed** on load (convergent migration in `lib/team-registry.ts`)
- Team creation now **always sets `type: 'closed'`** regardless of input
- `validateTeamMutation()` ignores the `type` field in input data entirely

### Key files changed

| File | Change |
|------|--------|
| `types/team.ts` | `TeamType` narrowed from `'open' \| 'closed'` to `'closed'` |
| `lib/team-registry.ts` | Added `validateTeamMutation()`, `TeamValidationException`, convergent migration, `withLock()`, `broadcastGovernanceSync()`. `createTeam()` and `updateTeam()` now async with governance validation |
| `services/teams-service.ts` | `createNewTeam()` and `updateTeamById()` now async, pass `managerId` and `agentNames` for governance enforcement |
| `app/api/teams/route.ts` | POST now authenticates agent, wraps in config transaction |
| `lib/team-acl.ts` | **NEW** -- ACL enforcement for all team resource access (no open-team bypass) |

### New governance constraints (did not exist on origin/main)

- R4.1: Single-team membership -- agents can be in at most ONE team (MANAGER exempt)
- R1.3/R1.4: Every team must have a COS
- R2.1/R2.3: Team names must be unique (case-insensitive)
- R4.6: COS auto-added to team agentIds
- R4.7: Cannot remove COS from agentIds while assigned
- Team name validation: 4-64 chars, alphanumeric start, safe characters only

---

## 2. Human Participants

### What existed on origin/main

**Nothing.** There is no concept of "human participants" in the AI Maestro codebase. All occurrences of "human" in the code are:

- `human` as a Claude conversation message type (in `MobileChatView.tsx`, `voice-subsystem.ts`)
- "Human-readable" as an adjective for formatting (display names, byte sizes, descriptions)
- No `Human` type, no human detection, no human governance rules
- No Tailscale-based human detection

### What exists on HEAD

Same as origin/main -- no human participant features were added or removed.

### Tailscale references

Tailscale appears only as:
- **`types/host.ts`**: `tailscale?: boolean` field on Host interface (mesh network configuration)
- **`components/HostsSettings.tsx`**: Toggle checkbox for "Tailscale VPN" when adding/editing hosts
- **Onboarding guides** (`AdvancedGuide.tsx`, `DockerHybridGuide.tsx`, `MultiComputerGuide.tsx`): Setup instructions
- **`CLAUDE.md`**: Documentation for cross-host mesh test scripts

These are all **unchanged between origin/main and HEAD**. Tailscale is used purely for host-to-host networking, not for human detection.

---

## 3. Chat System

### What existed on origin/main

Two separate chat systems:

**A. Agent Chat (conversation viewer)**
- `components/ChatView.tsx` -- Full-featured conversation viewer reading Claude's `.jsonl` conversation files
- `components/MobileChatView.tsx` -- Mobile-optimized version of the same
- `services/agents-chat-service.ts` -- Backend service reading JSONL files from `~/.claude/projects/`
- `app/api/agents/[id]/chat/route.ts` -- API endpoint (GET for messages, POST for sending)
- Features: Real-time polling, tool use expansion, code block rendering, hook state display, message queue

**B. Meeting Chat (AMP messaging)**
- `components/team-meeting/MeetingChatPanel.tsx` -- Chat panel during team meetings
- `hooks/useMeetingMessages.ts` -- Hook for meeting chat via AMP messaging (7s polling)
- `app/api/messages/meeting/route.ts` -- API endpoint for meeting-scoped messages
- Features: Recipient selector (All / individual agents), message broadcast, real-time display

### What exists on HEAD

**Both chat systems are fully preserved and unchanged.** The only changes are:
- Minor async/await fixes in headless-router for meeting message endpoints
- `sendChatMessage` call now properly awaited

### No group chat or file sharing features exist

There is no "group chat" feature beyond the Meeting Chat Panel. There is no file sharing, attachment upload, or shared file browsing in either chat system. The only "file" references are:
- `Content-Disposition` headers for agent export/download (not chat-related)
- Import dialog file picker (for agent import, not chat file sharing)

---

## 4. Invitation System

### What existed on origin/main

**No invitation system exists.** The only references to "invite" are in the **AMP protocol types** (`lib/types/amp.ts`):

```typescript
// In registration request:
invite_code?: string

// In provider info:
registration_modes: ('open' | 'invite' | 'verified' | 'admin')[]
```

These are protocol-level constants for the AMP federation spec (how agents register with external providers like CrabMail). They are **not** meeting invitations, team join invitations, or any user-facing invitation feature.

### What exists on HEAD

Same AMP protocol types exist, with minor security hardening in `parseAMPAddress()`. No invitation system was added or removed.

---

## 5. Meeting Notifications

### What existed on origin/main

One meeting notification mechanism:

- **`POST /api/teams/notify`** -- `notifyTeamAgents()` in `services/teams-service.ts`
- Sends a tmux notification to each agent: `Team "<teamName>" is starting`
- Uses `lib/notification-service.ts` which sends `echo` commands to tmux sessions
- Called when starting a team meeting (fire-and-forget)
- Priority indicators: urgent (red emoji), high (orange emoji)

### What exists on HEAD

**Same mechanism preserved** with security improvements:
- Team name sanitized (strip control characters) before notification
- Notification message sanitized (strip control chars, properly escape single quotes)
- Priority indicators changed from emojis to plain text (`[URGENT]`, `[HIGH]`)
- `AgentNotifyResult` typed interface replaces `any[]`

### No date announcements, scheduling, or recurring notifications

There is no scheduling system, date-based meeting announcements, calendar integration, or recurring notification features in either origin/main or HEAD.

---

## 6. Agenda / Event System

### What existed on origin/main

**Nothing.** There is no agenda, event, appointment, or calendar system in the codebase.

References to "schedule" and "calendar" are unrelated:
- `Calendar` icon import in `MobileWorkTree.tsx` and `TranscriptExport.tsx` (Lucide icon, used for date pickers)
- `schedule: 'nightly' | 'weekly' | 'manual'` in `SkillsSection.tsx` -- for memory consolidation scheduling
- `scheduleConsolidation()` in `lib/agent.ts` -- for long-term memory consolidation timers
- `server.mjs` -- SIGKILL fallback timer during shutdown

### What exists on HEAD

Same as origin/main -- no agenda/event features were added or removed.

---

## Summary of Actual Changes (feature/team-governance)

### Removed Features

| Feature | Details |
|---------|---------|
| **Open teams** | `TeamType` narrowed from `'open' \| 'closed'` to `'closed'`. Migration auto-converts existing open teams. |
| **Unrestricted team messaging** | Open teams had no messaging ACL. Now all teams enforce member-only messaging through COS. |
| **Optional team COS** | COS was optional for open teams. Now every team requires a COS (enforcement pending). |
| **Local task registry as primary** | `lib/task-registry.ts` still exists but is supplemented by `lib/github-project.ts` for GitHub Projects integration. Teams with a `githubProject` link use GitHub as source of truth. |
| **Undo/redo hooks** | Staged for deletion (in git staging area): `hooks/useUndoRedo.ts`, `hooks/useConfigUndoRedo.ts`, `hooks/useSettingsUndoRedo.ts`, `hooks/useAgentUndoRedo.ts`, `hooks/SettingsUndoRedoContext.tsx`, `lib/config-transaction.ts`, `app/api/config/undo/route.ts`, `app/api/config/undo-status/route.ts`, `app/api/config/redo/route.ts` |

### Added Features (major)

| Feature | Details |
|---------|---------|
| **Governance system** | `lib/governance.ts`, `types/governance.ts`, password-protected manager role, governance config storage |
| **Team ACL** | `lib/team-acl.ts` -- enforces access control for all team resources |
| **Agent authentication** | `lib/agent-auth.ts` -- authenticates agent identity on governed API routes |
| **Expanded governance titles** | 3 roles -> 7: manager, chief-of-staff, architect, orchestrator, integrator, member, autonomous |
| **Transfer requests** | `types/governance.ts` TransferRequest, `app/api/governance/transfers/` routes |
| **Cross-host governance** | `lib/governance-sync.ts`, `lib/governance-peers.ts`, `lib/governance-request-registry.ts` |
| **GitHub Projects integration** | `lib/github-project.ts` -- kanban backed by GitHub Projects v2 via GraphQL |
| **Team creation wizard** | `components/teams/TeamCreationWizard.tsx`, `app/api/teams/create-with-project/route.ts` |
| **Configurable kanban** | `KanbanColumnConfig` in `types/team.ts`, `app/api/teams/[id]/kanban-config/route.ts` |
| **Team repos** | `app/api/teams/[id]/repos/route.ts` -- GitHub repository management per team |
| **Role-plugin system** | `services/role-plugin-service.ts`, `app/api/agents/role-plugins/` -- auto-install governance-linked plugins |
| **Governance password** | `app/api/governance/password/route.ts`, `components/governance/GovernancePasswordDialog.tsx` |
| **Rate limiting** | `lib/rate-limit.ts` -- for auth endpoint abuse prevention |
| **File locking** | `lib/file-lock.ts` -- prevents concurrent file corruption |
| **Input validation** | `lib/validation.ts` -- shared UUID and input validation |
| **Team name validation** | `validateTeamMutation()` in `lib/team-registry.ts` -- name sanitization, uniqueness, collision checks |

### Features That Were NEVER Implemented (on either branch)

| Feature | Status |
|---------|--------|
| Human participants | Never existed -- no types, no UI, no detection |
| Tailscale human detection | Never existed -- Tailscale used only for host networking |
| Meeting invitations | Never existed -- meetings start immediately via team selection |
| Group join invitations | Never existed -- agents added to teams by manager/COS |
| File sharing in chat | Never existed -- no upload/download/attachment features |
| Calendar / scheduling | Never existed -- meetings are ad-hoc only |
| Agenda system | Never existed -- no event/appointment tracking |
| Date-based notifications | Never existed -- only "meeting starting now" notifications |
| Recurring meetings | Never existed -- all meetings are one-off sessions |

---

## Key API Endpoints Comparison

### Unchanged (origin/main -> HEAD)

| Endpoint | Purpose |
|----------|---------|
| `GET/POST /api/messages` | AMP message CRUD |
| `GET /api/messages/meeting` | Meeting-scoped messages |
| `GET/POST/PATCH/DELETE /api/meetings[/id]` | Meeting CRUD |
| `GET/POST /api/agents/[id]/chat` | Agent conversation viewer |
| `POST /api/teams/notify` | Meeting start notifications |
| `GET/POST /api/teams` | Team CRUD (enhanced with governance) |
| `GET/PUT/DELETE /api/teams/[id]` | Single team CRUD (enhanced with governance) |
| `GET/POST /api/teams/[id]/tasks[/taskId]` | Team tasks (enhanced with GitHub Projects) |
| `GET/POST /api/teams/[id]/documents[/docId]` | Team documents |

### New on HEAD

| Endpoint | Purpose |
|----------|---------|
| `GET/POST /api/governance` | Governance config |
| `POST /api/governance/manager` | Manager role assignment |
| `POST /api/governance/password` | Governance password management |
| `GET/POST /api/governance/transfers[/id/resolve]` | Agent transfer requests |
| `GET /api/governance/reachable` | Host reachability check |
| `GET/POST /api/governance/trust[/hostId]` | Multi-host trust |
| `POST /api/v1/governance/sync` | Cross-host governance sync |
| `GET/POST /api/v1/governance/requests[/id/approve\|reject]` | Cross-host governance requests |
| `POST /api/teams/[id]/chief-of-staff` | COS assignment |
| `GET/PUT /api/teams/[id]/kanban-config` | Custom kanban columns |
| `GET/POST /api/teams/[id]/kanban/items[/itemId]` | GitHub Project kanban items |
| `GET /api/teams/[id]/repos` | Team GitHub repos |
| `POST /api/teams/create-with-project` | Create team + GitHub Project |
| `GET /api/teams/names` | Team name list (collision check) |
| `GET /api/teams/stats` | Team statistics |
| `GET/POST /api/agents/role-plugins[/install\|required\|sync-defaults\|inject-skill]` | Role-plugin management |
| `GET/POST /api/config/undo[/redo\|undo-status]` | Config undo/redo (staged for deletion) |
| `GET /api/github/[auth\|orgs\|projects\|repos]` | GitHub integration |
