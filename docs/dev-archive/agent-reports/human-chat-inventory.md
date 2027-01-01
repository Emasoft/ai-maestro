# AI Maestro Global Chatroom Feature Inventory
**Task:** #115 (TRDD-5eae0b65)  
**Date:** 2026-04-15  
**Scope:** Map existing subsystems to avoid duplicate implementation for global human chatroom feature

---

## Executive Summary

- **Human user card:** Fully implemented (HumanUserCard.tsx, HumanUserPanel.tsx)
- **Chatroom code:** No global_chatroom / GlobalChat skeleton code found
- **Biggest build from scratch:** Persistent chat storage, dedicated human-to-human messaging UI, chatroom authorization/visibility rules

---

## Subsystem 1: Human User Card + Chat Panel UI

### Status: FULLY IMPLEMENTED

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/components/sidebar/HumanUserCard.tsx` | Sidebar button for logged-in human user | ✅ Implemented |
| `~/ai-maestro/components/HumanUserPanel.tsx` | Main chat-only panel with profile bar | ✅ Implemented |
| `~/ai-maestro/components/MessageCenter.tsx` | Full messaging UI (inbox, sent, compose) | ✅ Implemented |
| `~/ai-maestro/app/page.tsx` (lines 6–7, 211, 687, 716–718) | Integration point; renders HumanUserPanel when activeAgentId === HUMAN_SELF_ID | ✅ Implemented |

#### What's Implemented

- **HumanUserCard.tsx**
  - Exports `HUMAN_SELF_ID` constant ('human:self')
  - Renders compact sidebar button with human avatar, name, "You · chat only" subtitle
  - Fetches profile on mount via `/api/governance`
  - Supports avatar + name changes with edit icons

- **HumanUserPanel.tsx**
  - Main panel for human users (chat-only per task #104)
  - Profile bar with editable name/avatar and logout button
  - Embeds MessageCenter as sole content
  - No terminal, memory, playback, or team panels
  - Calls `/api/governance` and `/api/governance/user` for profile CRUD
  - Message sender identifier: `user:{userName}` or `user:…` if name not set

- **MessageCenter.tsx**
  - Full messaging UI for any sender (agent or human)
  - Props: sessionName, agentId, allAgents, hostUrl, isActive
  - Views: inbox (paginated), sent (paginated), compose
  - Agent autocomplete with dropdown suggestions
  - Recipient picker with agent name + alias + host filtering
  - Routes to `/api/messages` POST/GET/PATCH/DELETE
  - Toast notifications for success/error

- **app/page.tsx Integration**
  - Line 211: Sets `setActiveAgentId(HUMAN_SELF_ID)` on initial load if human user
  - Line 687: `onHumanSelect` callback to set `HUMAN_SELF_ID`
  - Lines 716–718: Conditional rendering — if `activeAgentId === HUMAN_SELF_ID`, render HumanUserPanel; else render agent panels

#### What's Missing for Global Chatroom

- No human-to-human messaging UI (MessageCenter is human-to-agent only)
- No chatroom visibility/authorization rules (who can see which chatroom)
- No chatroom list or discovery UI
- No pinned messages, threads, or reactions
- No read receipts for human-to-human messages

---

## Subsystem 2: Groups Feature Infrastructure

### Status: 95% COMPLETE (CRUD + notify route exists; missing: human members)

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/types/group.ts` | Group interface definition | ✅ Implemented |
| `~/ai-maestro/lib/group-registry.ts` (~400 lines) | Core CRUD + file lock + atomic writes | ✅ Implemented |
| `~/ai-maestro/services/groups-service.ts` (~200 lines) | Business logic layer; notifyGroupSubscribers() | ✅ Implemented |
| `~/ai-maestro/app/api/groups/route.ts` | GET (list), POST (create) | ✅ Implemented |
| `~/ai-maestro/app/api/groups/[id]/route.ts` | GET, PUT, DELETE | ✅ Implemented |
| `~/ai-maestro/app/api/groups/[id]/subscribe/route.ts` | POST add subscriber | ✅ Implemented |
| `~/ai-maestro/app/api/groups/[id]/unsubscribe/route.ts` | POST remove subscriber | ✅ Implemented |
| `~/ai-maestro/app/api/groups/[id]/notify/route.ts` | POST broadcast to subscribers | ✅ Implemented |

#### What's Implemented

- **types/group.ts**
  ```typescript
  interface Group {
    id: string
    name: string
    description?: string
    subscriberIds: string[]  // Currently agents only
    createdAt: string
    updatedAt: string
    lastMeetingAt?: string
  }
  ```

- **lib/group-registry.ts**
  - Core CRUD: loadGroups(), saveGroups(), getGroup(), createGroup(), updateGroup(), deleteGroup()
  - Subscriber mgmt: addSubscriber(groupId, agentId), removeSubscriber(groupId, agentId)
  - One-time migration: converts legacy open teams to groups on first load
  - Validation: group names 2–64 chars, must start with alphanumeric, no duplicates (case-insensitive)
  - Atomic writes with temp file + rename pattern
  - File lock via `withLock('groups')` for concurrent safety
  - Storage: `~/.aimaestro/teams/groups.json`

- **services/groups-service.ts**
  - Business logic: listAllGroups(), createNewGroup(), getGroupById(), updateGroupById(), deleteGroupById()
  - Subscriber operations: subscribeAgent(), unsubscribeAgent()
  - Broadcast: notifyGroupSubscribers(groupId, message, priority) calls notifyAgent for each subscriber
  - Returns ServiceResult<T> with status codes for consistent HTTP handling

- **API Routes**
  - All CRUD endpoints exist with auth via enforceAuth
  - Input validation for name, description, subscriberIds
  - Notify endpoint broadcasts to all subscribers

#### What's Missing for Global Chatroom

- **No human members:** subscriberIds currently agents only; would need to accept `user:{userName}` identifiers
- **No message storage:** Groups have no persistent chat history; only transient notifications
- **No visibility rules:** All groups visible to all authenticated users
- **No human-specific endpoints:** No group members list, no join/leave UI for humans
- **No chat metadata:** No lastMessageAt, no unreadCount for human members
- **No message filtering:** notifyGroupSubscribers sends to all; no human-to-human routing

---

## Subsystem 3: Tailscale Mesh + Multi-Host Identity Routing

### Status: FULLY IMPLEMENTED

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/types/host.ts` | Host interface + HostsConfig | ✅ Implemented |
| `~/ai-maestro/types/host-sync.ts` | HostIdentity, PeerRegistration/Exchange, deduplication types | ✅ Implemented |
| `~/ai-maestro/lib/hosts-config.ts` (~35 functions) | Host discovery, lookup, organization mgmt, caching | ✅ Implemented |
| `~/ai-maestro/lib/host-sync.ts` | Peer coordination, health checks, propagation deduplication | ✅ Implemented |
| `~/ai-maestro/app/api/hosts/health/route.ts` | Health check for multi-host | ✅ Implemented |
| `~/ai-maestro/app/api/hosts/register-peer/route.ts` | Peer registration for mesh discovery | ✅ Implemented |

#### What's Implemented

- **types/host.ts**
  - Host: id (hostname), name, url, aliases[], enabled, tailscale, tags, description, syncedAt, syncSource, capabilities
  - HostsConfig: organization, organizationSetAt, organizationSetBy, hosts[]

- **types/host-sync.ts**
  - HostIdentity, PeerRegistrationRequest/Response, PeerExchangeRequest/Response
  - Propagation deduplication: propagationId and propagationDepth prevent circular mesh sync

- **lib/hosts-config.ts**
  - Host discovery: getHosts(), getSelfHost(), getLocalHost(), getRemoteHosts(), getPeerHosts()
  - Lookup: findHostByAnyIdentifier(), isSameHost(), isSelf()
  - Organization mgmt: setOrganization(), getOrganization(), adoptOrganization()
  - Caching with mtime-based invalidation

- **lib/host-sync.ts**
  - Multi-host coordination: registerWithPeer(), syncWithAllPeers(), propagateToExistingPeers()
  - Health checks: checkHostHealth(), checkHostsHealthConcurrent()
  - Peer exchange: processPeerExchange() discovers new hosts via mesh
  - Propagation deduplication: processedPropagations cache with 5-minute TTL
  - Circular prevention: MAX_PROPAGATION_DEPTH enforced

- **API Routes**
  - `/api/hosts/health`: Health check endpoint
  - `/api/hosts/register-peer`: Peer registration for mesh discovery

#### What's Missing for Global Chatroom

- No host-specific routing for human sessions (currently agents only)
- No human presence broadcast across hosts
- No session affinity for human-to-human chats (which host stores chat state)
- No conflict resolution for human names across multi-host deployments

---

## Subsystem 4: User Identity vs Agent Identity Separation

### Status: FULLY IMPLEMENTED

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/app/api/auth/login/route.ts` | Human session auth via governance password | ✅ Implemented |
| `~/ai-maestro/app/api/governance/route.ts` | Profile endpoint (hasPassword, userName, userAvatar) | ✅ Implemented |
| `~/ai-maestro/app/api/governance/user/route.ts` | PATCH to update userName, userAvatar | ✅ Implemented |
| `~/ai-maestro/components/sidebar/HumanUserCard.tsx` (imports HUMAN_SELF_ID) | Human identifier constant | ✅ Implemented |

#### What's Implemented

- **Session Cookie Auth (Humans)**
  - `/api/auth/login`: Sets httpOnly session cookie (aim_session) after password verification
  - Rate-limited via checkAndRecordAttempt
  - No secrets leaked in responses (only password presence, not hash)

- **Governance Config (Humans)**
  - `/api/governance` GET: Returns { hasPassword, hasManager, managerId, managerName, userName, userAvatar }
  - `/api/governance/user` PATCH: Update userName or userAvatar
  - Storage: `~/.aimaestro/governance-config.json`

- **Agent Identity (AIDs)**
  - AID key pairs (not cookie-based)
  - Separate from human session auth
  - Enforced via enforceAuth middleware on agent routes

- **Message Sender Separation**
  - Humans: `user:{userName}` or `user:…`
  - Agents: `agent:{agentId}`

#### What's Missing for Global Chatroom

- No human identity federation across hosts (which host issues session token)
- No human presence/typing indicators
- No human-to-human DM authorization rules
- No per-chatroom member permissions (admin, moderator, member)
- No human identity verification for cross-host human-to-human chats

---

## Subsystem 5: WebSocket Infrastructure

### Status: FULLY IMPLEMENTED (4 servers; AMP provides real-time delivery)

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/server.mjs` | Main server; 4 WebSocket servers | ✅ Implemented |
| `~/ai-maestro/lib/amp-websocket.ts` | AMP WebSocket handler + real-time delivery | ✅ Implemented |
| `~/ai-maestro/types/websocket.ts` | WebSocketMessage, Input/Output types | ✅ Implemented |

#### What's Implemented

- **server.mjs**
  - `/term`: PTY WebSocket
  - `/status`: Status updates WebSocket
  - `/companion-ws`: Speech/companion WebSocket
  - `/v1/ws`: AMP WebSocket (real-time message delivery)
  - broadcastStatusUpdate exported from shared-state-bridge.mjs
  - Auto-continue timers, PTY cleanup, orphan cleanup logic

- **lib/amp-websocket.ts**
  - handleAMPWebSocket(ws): Connection handler with auth timeout (AUTH_TIMEOUT_MS)
  - deliverViaWebSocket(): Real-time delivery to connected clients
  - isAgentConnectedViaWS(agentId): Check if agent is listening
  - Heartbeat every HEARTBEAT_INTERVAL_MS

- **types/websocket.ts**
  - WebSocketMessage, WebSocketErrorMessage, WebSocketInputMessage, WebSocketOutputMessage, WebSocketResizeMessage, WebSocketStatus

#### What's Missing for Global Chatroom

- No dedicated `/chatroom` or `/human-chat` WebSocket endpoint
- AMP WebSocket designed for agent-to-agent; no human-specific handling
- No human presence/typing indicators via WebSocket
- No message acknowledgment/delivery confirmation from humans
- No human reconnection/backfill logic (agents have auto-continue)

---

## Subsystem 6: Prior Art — Chat-Like Features

### Status: TEMPLATE AVAILABLE (MeetingChatPanel)

#### Files

| File Path | Purpose | Status |
|-----------|---------|--------|
| `~/ai-maestro/components/team-meeting/MeetingChatPanel.tsx` | Team meeting chat UI | ✅ Implemented |
| `~/ai-maestro/app/api/messages/route.ts` | Message CRUD (inbox, sent, compose, archive) | ✅ Implemented |
| `~/ai-maestro/lib/message-send.ts` | AMP envelope building, signing, parseQualifiedName | ✅ Implemented |

#### What's Implemented

- **MeetingChatPanel.tsx**
  - Props: agents, messages[], onSendToAgent, onBroadcastToAll callbacks
  - Recipient selector: 'all' or specific agent ID
  - Auto-scroll on new messages via useRef/useEffect
  - No persistent storage (in-memory for meeting duration)
  - Pattern: broadcast + unicast, filtering by sender/recipient
  - **Reusable pattern for global chatroom UI**

- **app/api/messages/route.ts**
  - GET: Fetch inbox/sent messages with pagination
  - POST: Send message (routes to sendFromUI)
  - PATCH: Mark message as read
  - DELETE: Archive/trash messages
  - **Can be extended for human-to-human messages**

- **lib/message-send.ts**
  - sendFromUI(), forwardFromUI(): Compose and sign AMP envelopes
  - buildAMPEnvelope(): Wraps user messages into protocol format
  - parseQualifiedName(): Parses agent@host addresses
  - signMeshPayload(): Cross-host message authenticity
  - **Can be extended for human message signing/routing**

#### What's Missing for Global Chatroom

- No human-to-human message storage in `/api/messages`
- No chatroom-scoped messages (all messages are peer-to-peer)
- No human sender display in message UI
- No chatroom membership list UI (unlike MeetingChatPanel which takes agents[] prop)
- No chatroom archive/export

---

## Search for Global Chatroom Skeleton Code

### Patterns Searched

- "global_chatroom" (substring, all file types)
- "GlobalChat" (substring, all file types)
- "globalchat" (case-insensitive, all file types)
- "HumanChat" (substring, all file types)
- "humanchat" (case-insensitive, all file types)
- "ChatRoom" (substring, all file types)
- "chatroom" (all files)
- "global.*chat" (regex, code files only)

### Result

**No skeleton code found.** All patterns returned 0 matches across the codebase. This confirms:
- No placeholder interfaces or types
- No stub API routes
- No partial UI components
- No TODO comments with chatroom references

---

## Architecture Summary for Global Chatroom Implementation

### What Can Be Reused

1. **Groups infrastructure** (types/group.ts, lib/group-registry.ts, services/groups-service.ts, API routes)
   - Extend subscriberIds to include humans (`user:{userName}`)
   - Extend Group interface with owner, visibility, lastMessageAt, unreadCounts
   - Create new subscriber type: Agent | Human

2. **MessageCenter component** (components/MessageCenter.tsx)
   - Reusable for human-to-human inbox/sent/compose views
   - Extend recipient picker to support human names (not just agents)

3. **MeetingChatPanel template** (components/team-meeting/MeetingChatPanel.tsx)
   - Broadcast + unicast pattern applies to chatrooms
   - Auto-scroll and recipient selector already implemented
   - Extend with chatroom header, member list, online status

4. **Message CRUD and AMP protocol** (app/api/messages/route.ts, lib/message-send.ts)
   - Extend to support chatroom-scoped messages
   - buildAMPEnvelope already handles cross-host routing
   - Add human sender identification

5. **WebSocket infrastructure** (lib/amp-websocket.ts, server.mjs)
   - AMP WebSocket can deliver human chatroom messages in real-time
   - No new endpoint needed if humans authenticate via session cookie

6. **Session auth** (app/api/auth/login, app/api/governance)
   - Humans already have session cookies
   - No new auth layer needed for chatroom access

### What Must Be Built from Scratch

1. **Chatroom message storage layer**
   - File-based or database storage for human chatroom history
   - Pagination, search, archival
   - Atomic writes with file locking (per existing patterns)

2. **Chatroom visibility/authorization**
   - Rules: public, private, invite-only, team-restricted
   - Member permissions: owner, moderator, member, viewer
   - Access control middleware on chatroom API routes

3. **Human-to-human messaging UI**
   - Chatroom list/discovery
   - Chatroom detail view with members, settings
   - Direct message (1-on-1) UI separate from chatroom

4. **Chatroom WebSocket subscriptions**
   - Track which humans are connected to which chatrooms
   - Broadcast only to subscribed humans (not all connected agents)
   - Typing indicators, read receipts, online status

5. **Human presence/typing indicators**
   - Track online status across hosts
   - Broadcast presence changes via WebSocket
   - Cleanup on disconnect with grace period

6. **Chatroom notifications**
   - Mention detection (@username, @all)
   - Notification rules (mute, alerts)
   - Offline message delivery queue

7. **Groups migration to chatrooms**
   - Convert existing groups to chatrooms (1:1 mapping)
   - Add owner, visibility, human members
   - Preserve agent subscribers as members

---

## Gaps Summary

### Critical Gaps

| Gap | Impact | Effort |
|-----|--------|--------|
| No chatroom message storage | Cannot persist history; in-memory only | High |
| No human-to-human UI | Cannot compose/send to other humans | High |
| No chatroom visibility rules | All users see all chatrooms | Medium |
| No human member support in groups | Cannot add humans to existing groups | Medium |
| No dedicated human WebSocket handler | Real-time delivery relies on AMP (agent-focused) | Medium |

### Minor Gaps

| Gap | Impact | Effort |
|-----|--------|--------|
| No chatroom discovery UI | Users cannot find/browse chatrooms | Low |
| No typing indicators | No "X is typing" feedback | Low |
| No read receipts | Humans don't know if others read their message | Low |
| No message search | Cannot search chatroom history | Low |
| No message reactions/threads | Limited message threading | Low |

---

## Conclusion

**Human user card:** Present and fully functional.  
**Chatroom skeleton code:** None found.  
**Biggest build from scratch:** Persistent chat storage with authorization rules + human-to-human messaging UI.

The codebase is well-positioned for chatroom development:
- Groups CRUD already exists (extend for humans)
- Message CRUD foundation ready (extend for chatroom scope)
- WebSocket delivery mechanism in place (reuse for real-time)
- Session auth separates humans from agents (no rework needed)

Main effort: Chatroom storage layer, visibility rules, and human-specific UI components.
