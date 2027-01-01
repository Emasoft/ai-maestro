# Groups UI Scope: Team Features to Replicate

**Date:** 2026-03-30
**Purpose:** Precise checklist of UI components and features that exist for Teams and must be replicated (or reused) for Groups.

---

## 1. Current State of Groups UI

### Already Implemented
- **`types/group.ts`** -- Group type (id, name, description, subscriberIds, timestamps, lastMeetingAt)
- **`lib/group-registry.ts`** -- File-based CRUD (`~/.aimaestro/teams/groups.json`)
- **`services/groups-service.ts`** -- Business logic layer
- **API routes** (`app/api/groups/`):
  - `GET/POST /api/groups` -- list/create
  - `GET/PUT/DELETE /api/groups/{id}` -- single group CRUD
  - `POST /api/groups/{id}/subscribe` -- subscribe agent
  - `POST /api/groups/{id}/unsubscribe` -- unsubscribe agent
  - `POST /api/groups/{id}/notify` -- broadcast message
- **`components/governance/GroupSubscriptionSection.tsx`** -- Agent profile panel widget (subscribe/unsubscribe agent to groups)
- **`app/team-meeting/page.tsx`** -- Already passes `?group=` param to MeetingRoom
- **`components/team-meeting/MeetingRoom.tsx`** -- Already handles `groupParam`: fetches group by ID, loads `subscriberIds` as agent list, tracks `groupId` on meeting record, skips team creation for group-originated meetings

### NOT Yet Implemented (the gap this document scopes)
- No **sidebar GroupListView** or **GroupCard** (Teams have both)
- No **sidebar tab** for Groups in `SidebarViewSwitcher` (only 3 tabs: agents/teams/meetings)
- No **GroupFormModal** for creating/editing groups from sidebar (Teams have `TeamFormModal`)
- No **"Start Meeting" button** on group cards (Teams have Play button on `TeamCard`)
- No **GroupLoadDialog** in the meeting room (TeamLoadDialog exists)
- No route to start a meeting with a group from the sidebar

---

## 2. Team UI Components -- Feature-by-Feature Audit

### 2.1 Sidebar View Switcher (`components/sidebar/SidebarViewSwitcher.tsx`)

**Current tabs:** `agents | teams | meetings`
**What it does:** 3-button toggle bar at top of sidebar. Persisted to localStorage.
**For Groups:** Add a 4th tab `groups` with `UsersRound` icon.
**Reuse strategy:** Edit existing component -- add one entry to the `views` array.
**API calls:** None (pure UI switch).

- [ ] Add `'groups'` to `SidebarView` type
- [ ] Add `{ key: 'groups', label: 'Groups', Icon: UsersRound }` to `views` array

### 2.2 Team List View (`components/sidebar/TeamListView.tsx`)

**What it does:**
- Fetches teams from `GET /api/teams`
- Shows "Create Team" button (dashed border, `Plus` icon)
- Renders `TeamCard` for each team, supports search filtering
- Contains `TeamFormModal` (inline modal) for create/edit with name, description, agent multi-select
- CRUD: create via `POST /api/teams`, edit via `PUT /api/teams/{id}`, delete via `DELETE /api/teams/{id}`
- "Start Meeting" via `router.push(/team-meeting?meeting=new&team=${team.id})`

**For Groups:** Need a parallel `GroupListView` component.
**Reuse strategy:** NEW component, structurally identical to TeamListView but:
- Fetches from `GET /api/groups` instead of `/api/teams`
- Create via `POST /api/groups`, edit via `PUT /api/groups/{id}`, delete via `DELETE /api/groups/{id}`
- "Start Meeting" via `router.push(/team-meeting?meeting=new&group=${group.id})`
- `GroupFormModal` uses `subscriberIds` instead of `agentIds`
- No governance fields (chiefOfStaffId, instructions, kanbanConfig, etc.)

- [ ] Create `components/sidebar/GroupListView.tsx`
- [ ] Create `GroupFormModal` inside it (name, description, agent multi-select for subscribers)

### 2.3 Team Card (`components/sidebar/TeamCard.tsx`)

**What it does:**
- Shows team name, description, member count, agent avatars (max 5 + overflow)
- Last meeting timestamp
- Hover actions: Play (start meeting), Pencil (edit), Trash2 (delete with confirm)

**For Groups:** Need a parallel `GroupCard` component.
**Reuse strategy:** NEW component, structurally identical but:
- Uses `group.subscriberIds` instead of `team.agentIds`
- Play button routes to `?meeting=new&group=${group.id}` instead of `?team=${team.id}`
- No governance indicator (no COS badge, etc.)

- [ ] Create `components/sidebar/GroupCard.tsx`

### 2.4 Agent List Integration (`components/AgentList.tsx`)

**What it does for Teams:**
- Lines 52-54: Imports `SidebarViewSwitcher`, `TeamListView`, `MeetingListView`
- Line 224: Initializes `sidebarView` state from localStorage
- Line 850: Renders `<SidebarViewSwitcher>`
- Lines 862-875: Conditionally renders `TeamListView` or `MeetingListView` based on active view
- Teams view is wrapped in a flex container with overflow

**For Groups:**
- [ ] Import `GroupListView`
- [ ] Add conditional render block for `sidebarView === 'groups'`

### 2.5 Team Meeting Page (`app/team-meeting/page.tsx`)

**Already handles groups:** Reads `?group=` from searchParams and passes `groupParam` to `MeetingRoom`. **No changes needed.**

### 2.6 Meeting Room (`components/team-meeting/MeetingRoom.tsx`)

**Already handles groups:**
- Lines 271-294: Auto-loads group from `?group=` param, maps `subscriberIds` to agent list
- Lines 305-308: Skips team creation for group-originated meetings
- Lines 346-347: Persists `groupId` on meeting record
- Line 416: Guards against spurious team creation for group meetings

**No changes needed** -- group meeting flow is fully implemented.

### 2.7 Meeting Header (`components/team-meeting/MeetingHeader.tsx`)

**What it does:** Shows meeting name, agent count, kanban/tasks/chat buttons, end meeting button.
**Team-specific:** `teamId` prop is passed but only used for potential routing. Kanban button and tasks button are always shown.
**For Groups:** Works as-is. Groups don't need kanban or tasks (those are team-only). However, the kanban/tasks buttons will appear even for group meetings because they're gated on callback presence, not on teamId.

**Possible refinement (optional, not blocking):**
- [ ] (OPTIONAL) Hide kanban button when meeting has no teamId (group meetings)

### 2.8 Team Load Dialog (`components/team-meeting/TeamLoadDialog.tsx`)

**What it does:** Modal that lists saved teams. User clicks a team to load its agents into the meeting.
**API calls:** `GET /api/teams`, `DELETE /api/teams/{id}`

**For Groups:** Could add a "Load Group" option alongside "Load Team" in the meeting agent selection phase.
**Reuse strategy:** Either extend existing dialog with a tab for groups, or create a separate `GroupLoadDialog`.

- [ ] (OPTIONAL) Create `components/team-meeting/GroupLoadDialog.tsx` or add group tab to TeamLoadDialog

### 2.9 Team Save Dialog (`components/team-meeting/TeamSaveDialog.tsx`)

**What it does:** Modal to save the current meeting's agent list as a reusable team.
**For Groups:** Groups are pre-defined subscriber lists, not saved from meetings. **No equivalent needed.**

### 2.10 Meeting List View (`components/sidebar/MeetingListView.tsx`)

**What it does:** Lists active and recent meetings in sidebar. Uses `GET /api/meetings`.
**For Groups:** Meetings started from groups already appear in this list (they're just meetings with a `groupId`). **No changes needed.**

### 2.11 Meeting Card (`components/sidebar/MeetingCard.tsx`)

**What it does:** Shows meeting name, status dot, agent count, join/end/delete actions.
**For Groups:** Group-originated meetings already use this card. **No changes needed.**

### 2.12 Agent Profile -- Team Membership (`components/governance/TeamMembershipSection.tsx`)

**What it does:** Shows the agent's team membership (0 or 1 team). Allows join/leave/transfer.
**For Groups:** The equivalent `GroupSubscriptionSection.tsx` **already exists** and is already rendered in `AgentProfile.tsx` at lines 607-611.

### 2.13 Agent Profile -- Group Subscription (`components/governance/GroupSubscriptionSection.tsx`)

**Already implemented.** Shows subscribed groups, subscribe/unsubscribe dropdown. **No changes needed.**

### 2.14 Meeting Chat (`hooks/useMeetingMessages.ts`, `MeetingChatPanel.tsx`)

**What it does:** Polls `GET /api/messages/meeting` for messages between meeting participants. Supports send-to-agent and broadcast-to-all.
**For Groups:** Chat is not team-specific -- it works with any meeting's participant list. Group meetings use the same chat. **No changes needed.**

### 2.15 Tasks & Kanban (TaskPanel, TaskKanbanBoard, etc.)

**What they do:** Full task management tied to a team's ID. Tasks stored per-team.
**For Groups:** Groups explicitly have NO kanban/tasks/governance. These are team-only features. **No equivalent needed.**

---

## 3. API Endpoint Comparison

| Team Endpoint | Group Equivalent | Status |
|---|---|---|
| `GET /api/teams` | `GET /api/groups` | EXISTS |
| `POST /api/teams` | `POST /api/groups` | EXISTS |
| `GET /api/teams/{id}` | `GET /api/groups/{id}` | EXISTS |
| `PUT /api/teams/{id}` | `PUT /api/groups/{id}` | EXISTS |
| `DELETE /api/teams/{id}` | `DELETE /api/groups/{id}` | EXISTS |
| `POST /api/teams/{id}/chief-of-staff` | N/A (no governance) | NOT NEEDED |
| `GET /api/teams/{id}/tasks` | N/A (no tasks) | NOT NEEDED |
| `GET /api/teams/{id}/kanban-config` | N/A (no kanban) | NOT NEEDED |
| `GET /api/teams/{id}/repos` | N/A | NOT NEEDED |
| `GET /api/teams/{id}/documents` | N/A | NOT NEEDED |
| N/A | `POST /api/groups/{id}/subscribe` | EXISTS |
| N/A | `POST /api/groups/{id}/unsubscribe` | EXISTS |
| N/A | `POST /api/groups/{id}/notify` | EXISTS |

**All needed API endpoints for groups already exist.**

---

## 4. Implementation Checklist (Priority Order)

### MUST HAVE (Core sidebar presence)

- [ ] **1. `SidebarViewSwitcher.tsx`** -- Add `'groups'` to `SidebarView` type union and add 4th tab entry
- [ ] **2. `GroupCard.tsx`** -- New file: `components/sidebar/GroupCard.tsx`. Shows group name, description, subscriber count, avatars, hover actions (Play meeting, Edit, Delete). Routes meeting to `?group=` param.
- [ ] **3. `GroupListView.tsx`** -- New file: `components/sidebar/GroupListView.tsx`. Fetches from `/api/groups`, renders GroupCards, includes "Create Group" button and `GroupFormModal` (name, description, subscriber multi-select).
- [ ] **4. `AgentList.tsx`** -- Import GroupListView, add `sidebarView === 'groups'` render block.

### NICE TO HAVE (Enhanced meeting integration)

- [ ] **5. `GroupLoadDialog.tsx`** (OPTIONAL) -- New file or tab in TeamLoadDialog. Lets user load a group's subscribers into a new meeting from the meeting room.
- [ ] **6. Hide kanban/tasks in MeetingHeader** (OPTIONAL) -- When meeting has no teamId, suppress kanban and tasks buttons since groups don't use them.

### NOT NEEDED (Team-only features)

- TeamSaveDialog equivalent -- Groups are managed separately, not saved from meetings
- Task/Kanban components -- Groups have no governance or task management
- COS/governance components -- Groups have no governance hierarchy
- Documents/repos components -- Groups have no project management
- Transfer system -- Groups use simple subscribe/unsubscribe

---

## 5. Estimated Effort

| Item | Files Changed/Created | Complexity |
|---|---|---|
| SidebarViewSwitcher tab | 1 edited | Trivial (add 1 array entry + union member) |
| GroupCard | 1 new | Low (clone TeamCard, simplify) |
| GroupListView + GroupFormModal | 1 new | Medium (clone TeamListView, adapt to group API) |
| AgentList integration | 1 edited | Low (add import + conditional render block) |
| **Total MUST HAVE** | **2 new + 2 edited** | **~2-3 hours** |
| GroupLoadDialog (optional) | 1 new | Low |
| MeetingHeader hide (optional) | 1 edited | Trivial |

---

## 6. Key Differences: Team vs Group

| Aspect | Team | Group |
|---|---|---|
| Member field | `agentIds` | `subscriberIds` |
| Governance | COS, manager, transfers | None |
| Meeting integration | `?team=` param, auto-creates team | `?group=` param, no team creation |
| Kanban/Tasks | Full per-team kanban | None |
| Sidebar actions | Play, Edit, Delete | Play, Edit, Delete |
| Create modal fields | Name, desc, agents | Name, desc, subscribers |
| API prefix | `/api/teams` | `/api/groups` |
| Agent profile widget | TeamMembershipSection | GroupSubscriptionSection (EXISTS) |
| Meeting persistence | teamId on Meeting record | groupId on Meeting record |
