# GroupSubscriptionSection Audit Report

**Date:** 2026-03-30
**Files examined:**
- `components/governance/GroupSubscriptionSection.tsx` (255 lines)
- `components/AgentProfile.tsx` (integration at lines 607-611)
- `components/AgentProfilePanel.tsx` (AgentProfile usage at line 336)
- `app/api/groups/route.ts`, `app/api/groups/[id]/subscribe/route.ts`, `app/api/groups/[id]/unsubscribe/route.ts`
- `services/groups-service.ts`
- `lib/group-registry.ts` (addSubscriber, removeSubscriber, createGroup, validateGroupName)
- `types/group.ts`

---

## Issue Found and Fixed (1 total)

### ISSUE 1 (FIXED): `useEffect` dependency array missing `agentId` — stale groups on agent switch

**Location:** `GroupSubscriptionSection.tsx`, line 27-29

**Problem:** `useEffect(() => { fetchGroups() }, [])` — empty dependency array means groups are fetched only on mount. Since `AgentProfile` does NOT unmount/remount when `agentId` changes (it receives `agentId` as a prop without a React `key` forcing remount), the `GroupSubscriptionSection` component persists across agent switches. While the `subscribedGroups` and `availableGroups` derived values recompute correctly (they reference the reactive `agentId` prop), the underlying `groups` state remains from the initial mount and never refreshes. Any groups created/deleted/modified between agent switches would be invisible.

**Fix:** Changed dependency array from `[]` to `[agentId]`. This re-fetches groups whenever the viewed agent changes, ensuring fresh data after agent switches.

---

## Checks Passed (No Issues)

### Rendering
- PASS: Component always renders (no early return on empty groups). Shows "No group subscriptions" italic text when `subscribedGroups.length === 0`.
- PASS: Section header with "Groups" label and Create button always visible regardless of groups state.

### Create Group form
- PASS: Empty name validation — submit button is `disabled={!createName.trim() || creating}`, and `handleCreateGroup` has `if (!createName.trim()) return` guard.
- PASS: POST body is correct: `{ name, description, subscriberIds: [agentId] }` — auto-subscribes the creating agent.
- PASS: Server-side validation in `group-registry.ts` validates name length (min/max), starting character, and case-insensitive uniqueness.
- PASS: `onDataChanged?.()` called after successful creation.
- PASS: Form fields reset on success (`setCreateName('')`, `setCreateDesc('')`, `setShowCreateForm(false)`).

### Subscribe/Unsubscribe
- PASS: Correct API endpoints — `POST /api/groups/${groupId}/subscribe` and `POST /api/groups/${groupId}/unsubscribe` with `{ agentId }` body.
- PASS: Error handling — both check `!res.ok`, parse error from response JSON, set `setError()`.
- PASS: Loading state prevents double-submit — `loading` tracks the specific `groupId` being acted on, and buttons are `disabled={loading === group.id}`.
- PASS: Server-side idempotency — `addSubscriber` and `removeSubscriber` in `group-registry.ts` use `withLock('groups', ...)` and check if already subscribed/not-subscribed before modifying. File lock prevents TOCTOU races.
- PASS: `onDataChanged?.()` called after both subscribe and unsubscribe.

### Badge display
- PASS: X button on each badge calls `handleUnsubscribe(group.id)` with proper loading/disabled state.
- PASS: Proper `key={group.id}` on each badge.
- PASS: Name truncation via `truncate max-w-[140px]` CSS classes.
- PASS: X button uses `opacity-0 group-hover:opacity-100` for clean UX (visible only on hover).

### Dropdown
- PASS: Closes on outside click via `useEffect` + `mousedown` listener + `dropdownRef.current.contains()`.
- PASS: Listener cleanup on unmount/dropdown close.
- PASS: `z-20` on dropdown — adequate for inside-panel context (panel itself is z-50).
- PASS: Dropdown uses `max-h-48 overflow-y-auto` to prevent overflow with many groups.
- PASS: Dropdown only shown when `availableGroups.length > 0`.

### AgentProfile Integration
- PASS: Correct import at line 28.
- PASS: Correct props: `agentId={agent.id}` and `onDataChanged={onDataChanged}`.
- PASS: Placed after `TeamMembershipSection` at lines 607-611.
- PASS: `agent` is guaranteed non-null at render point (guarded by `!agent ? ... :` at line 393).
- PASS: `agent.id` is always a valid string (UUID from agent registry).

### Race conditions
- PASS: Double-click on Subscribe prevented by `loading` state (set to groupId before async, button disabled while loading matches).
- PASS: Double-click on Unsubscribe prevented by same `loading` state mechanism.
- PASS: Double-click on Create prevented by `creating` boolean state.
- PASS: Server-side file lock (`withLock('groups', ...)`) prevents concurrent writes from corrupting data.
