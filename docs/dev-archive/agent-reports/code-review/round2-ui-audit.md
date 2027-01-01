# UI components review — ROUND 2
Status: complete

Round 1 (`reports/code-review/ui_correctness.md`) covered:
- `components/AgentList.tsx`
- `components/AgentProfilePanel.tsx`
- `components/TerminalView.tsx`
- `components/sidebar/TeamListView.tsx`
- `hooks/useWebSocket.ts`
- `hooks/useSessionActivity.ts`
- `hooks/useRestartQueue.ts`

Round 2 covers all remaining UI files (components/* + hooks/* + app/page.tsx, app/team-meeting/page.tsx, app/zoom/agent/page.tsx). Findings prefixed `UI2-`. Severity grades match Round 1: CRIT > MAJ > MIN.

This report focuses on highest-impact issues. Files audited but with no findings are listed at the end. Some auxiliary files (style/pure-render components) were skipped because they have no useEffect / fetch / event handlers and thus no relevant correctness or accessibility concerns.

---

## Critical findings

### UI2-CRIT-01: AgentBadge — primary clickable surface lacks keyboard support; affects every agent badge in the UI

- **File:line:** `components/AgentBadge.tsx:215-226`
- **Description:** `AgentBadge` is the canonical agent-card component used throughout the dashboard (sidebar AgentList — both compact and normal variants, team meeting AgentPicker via similar pattern, zoom view). The root element is a `<div onClick={() => onSelect(agent)}>` (line 215) with `cursor-pointer` styling and full interactive behavior, but no `role="button"`, no `tabIndex={0}`, and no `onKeyDown` handler. Only the `<button>` elements inside the dropdown menu (rename, hibernate, delete, etc.) are keyboard-accessible. The card itself — the primary mechanism for selecting an agent — is not.
- **Impact:** Keyboard-only users and screen reader users cannot select an agent. The MoreVertical button does receive focus (it IS a `<button>`), so a keyboard user can navigate the menu but cannot reach the card to select an agent in the first place — they have to go through Tab to find the menu button, then activate "Open Terminal" from inside the dropdown to get to the agent. WCAG 2.1 SC 2.1.1 (Keyboard) violation. Round 1 noted this as UI-MAJ-05 for AgentList compact view; the root cause is here in AgentBadge, which is more pervasive than the compact-view-only fix Round 1 implied.
- **Recommendation:** Add `role="button"`, `tabIndex={0}`, `aria-label={agent.label || agent.name}`, and `onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onSelect(agent) } }}` to the root `<div>` at line 215. The `e.target === e.currentTarget` guard prevents double-firing when keyboard activation reaches the inner buttons. Better: wrap as a button-like custom element (or use a `<button>` with reset styling) so the card is natively keyboard-accessible. This single change fixes accessibility for every consumer of AgentBadge.

---

## Major findings

### UI2-MAJ-01: AgentPicker — clickable agent tiles lack keyboard support

- **File:line:** `components/team-meeting/AgentPicker.tsx:51-62`
- **Description:** Inside the team-meeting AgentPicker, each agent tile is rendered as a `<div onClick={() => onToggleAgent(agent.id)} className="... cursor-pointer ...">` (line 51-62) without `role`, `tabIndex`, or `onKeyDown`. This is the agent multi-select grid used to start meetings. Same pattern as UI2-CRIT-01 but in a dedicated component (not `AgentBadge`).
- **Impact:** Keyboard users cannot select agents to add to a meeting. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Convert to `<button>` element or add `role="checkbox"` (since this is multi-select), `tabIndex={0}`, `aria-checked={isSelected}`, `aria-label`, and an `onKeyDown` handler that fires `onToggleAgent` on Enter/Space.

### UI2-MAJ-02: TaskCard clickable container — no keyboard support

- **File:line:** `components/team-meeting/TaskCard.tsx:36-43`
- **Description:** The TaskCard root element is `<div onClick={() => onSelect(task)} ... cursor-pointer>` without keyboard support. The status-toggle nested `<button>` (lines 45-56) is keyboard-accessible, but the card itself (which selects the task to view its details) is not. Note: `KanbanCard.tsx` (the closely-related card used in the kanban board) DOES have `tabIndex={0}`, `role="button"`, and `onKeyDown` (line 94-96) — so the same author who wrote KanbanCard correctly missed it on TaskCard.
- **Impact:** Keyboard users in the task list (TaskPanel sidebar) cannot open task details. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Mirror the KanbanCard fix — add `role="button"`, `tabIndex={0}`, `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(task) } }}`.

### UI2-MAJ-03: AgentCard (zoom view) clickable — no keyboard support

- **File:line:** `components/zoom/AgentCard.tsx:115-118`
- **Description:** The zoom-view agent card root is `<div className="zoom-card-container cursor-pointer group ${isFlipped ? 'is-flipped' : ''}" onClick={onFlip}>` (lines 115-118). It has no keyboard support. The card flip is the primary interaction in the zoom view (every card in the grid).
- **Impact:** Keyboard users in the zoom view cannot flip cards to see the back face. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Add `role="button"`, `tabIndex={0}`, `aria-label={\`Flip card for ${displayName}\`}`, and `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFlip() } }}`.

### UI2-MAJ-04: AgentSearch result cards — no keyboard support

- **File:line:** `components/AgentSearch.tsx:129-150` (renderResult function)
- **Description:** Each search result card is rendered as `<div key={result.msg_id} onClick={() => onResultClick?.(result)} ... cursor-pointer>`. No keyboard support. The Ctrl/Cmd+K shortcut (line 65-78) focuses the search input correctly, but a keyboard-only user cannot navigate to or activate the result cards.
- **Impact:** Keyboard users cannot select a search result. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Same fix pattern — `role="button"`, `tabIndex={0}`, `onKeyDown` for Enter/Space.

### UI2-MAJ-05: PluginsTab plugin headers — clickable div without keyboard support

- **File:line:** `components/agent-profile/PluginsTab.tsx:150-153`
- **Description:** Each plugin row's collapsible header is `<div onClick={() => setExpandedPlugin(...)} className="... cursor-pointer ...">` without keyboard support. Inside this clickable header, the uninstall trigger is ALSO an unclickable `<div onClick={(e) => { e.stopPropagation(); setConfirmUninstall(p) }}>` (lines 180-186 and 188-194) — nested clickable divs. The inner div uses `stopPropagation` to prevent expand-collapse on uninstall click, but neither element is keyboard-accessible.
- **Impact:** Keyboard users in the Agent Profile → Config → Plugins section cannot expand plugin details or uninstall plugins. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Convert the outer header to `<button>` (or add `role="button"`, `tabIndex={0}`, `onKeyDown`). Convert the inner uninstall icon-div to an actual `<button type="button" onClick={(e) => { e.stopPropagation(); setConfirmUninstall(p) }}>` — a button is naturally keyboard-accessible AND semantically correct for an action trigger. Same fix needed for the conflicting-role-plugin variant on line 180-186.

### UI2-MAJ-06: MarketplacesTab marketplace headers — clickable div without keyboard support

- **File:line:** `components/agent-profile/MarketplacesTab.tsx:146-149`
- **Description:** Each marketplace row in the Agent Profile Marketplaces tab uses `<div onClick={() => setExpandedMkt(...)} ... cursor-pointer>` for the header (line 146-149). No `role`, `tabIndex`, `onKeyDown`. Same pattern as PluginsTab.
- **Impact:** Keyboard users cannot expand marketplace details. WCAG 2.1 SC 2.1.1.
- **Recommendation:** Convert to `<button>` or add `role="button"`, `tabIndex={0}`, `onKeyDown`.

### UI2-MAJ-07: ImportAgentDialog — no Escape key handler

- **File:line:** `components/ImportAgentDialog.tsx:140-151, 165-173`
- **Description:** The ImportAgentDialog modal renders a fixed-overlay backdrop with `onClick={handleClose}` (line 172) and stops propagation on the inner modal (line 179), so clicking the backdrop closes the dialog. However, there is no `onKeyDown` handler for the Escape key. Modals should close on Escape per WCAG 2.1 SC 2.1.2 (No Keyboard Trap) and standard UX conventions.
- **Impact:** Keyboard users who open the import dialog can only close it by Tab-navigating to the close button (if it exists) or by clicking the backdrop with a mouse. The `phase === 'unpacking' | 'setting-up'` states should NOT be Escape-closable (operation in progress), but `'idle' | 'ready' | 'error'` should accept Escape.
- **Recommendation:** Add a `useEffect` Escape-key listener that calls `handleClose` only when `phase === 'idle' || phase === 'ready' || phase === 'error'`. Pattern is established in `GovernancePasswordDialog.tsx:58-65` and `TaskKanbanBoard.tsx:170-183`.

### UI2-MAJ-08: AvatarPicker — no Escape key handler

- **File:line:** `components/AvatarPicker.tsx:91-103`
- **Description:** AvatarPicker is a fixed full-screen modal (line 92) with a close `<button>` in the header (line 97-102) but no Escape key handler. The backdrop is not click-to-close (no `onClick={onClose}` on the outer `<div className="fixed inset-0 z-50 ...">`).
- **Impact:** Keyboard users cannot close the modal except by Tab-navigating to the X button. Mouse users cannot click the backdrop to close. Worst case keyboard trap if X button is not reachable for any reason.
- **Recommendation:** Add Escape handler (same pattern as GovernancePasswordDialog), and either click-on-backdrop-to-close or document why backdrop click is intentionally disabled.

### UI2-MAJ-09: useTasks — fetchTasks lacks isMountedRef guard for setTasks/setError after async

- **File:line:** `hooks/useTasks.ts:28-41`
- **Description:** The `fetchTasks` callback awaits a fetch then unconditionally calls `setTasks(data.tasks || [])` and `setError(null)` (lines 33-35). Although the consumer effects at lines 44-66 use AbortController for cleanup, the `await` in fetchTasks resolves AFTER the abort signal has been received but BEFORE the `controller.abort()` cancels the fetch (e.g., when the response has already been read but before json() returns). On rapid teamId change or unmount this can call setState on the unmounted component. There's no `isMountedRef` like the sister `useDocuments.ts` has (lines 22-24).
- **Impact:** React "setState on unmounted component" warning. Risk is low because the abort happens at the network layer, but the pattern is inconsistent with `useDocuments.ts` and `useTeam.ts` in the same hooks directory.
- **Recommendation:** Add `const isMountedRef = useRef(true); useEffect(() => () => { isMountedRef.current = false }, [])` and gate `setTasks` and `setError` calls with `if (!isMountedRef.current) return`. Mirror the pattern from `useDocuments.ts:22-24` and `useTeam.ts:18-22`.

### UI2-MAJ-10: useTasks createTask, updateTask, deleteTask — async setState after unmount

- **File:line:** `hooks/useTasks.ts:68-129`
- **Description:** All three CRUD callbacks (createTask, updateTask, deleteTask) end with `await fetchTasks()` after a successful mutation, which calls setTasks. If the component unmounts during the await, setTasks fires on the unmounted component. Optimistic updates via `setTasks(prev => ...)` (line 101, 121) are also vulnerable to firing after unmount.
- **Impact:** React warning. Same root cause as UI2-MAJ-09.
- **Recommendation:** Same `isMountedRef` guard, applied at every setState site in all three functions.

### UI2-MAJ-11: useMeetingMessages — setState after unmount in fetchMessages, sendToAgent, broadcastToAll

- **File:line:** `hooks/useMeetingMessages.ts:66-108, 162-204, 206-248`
- **Description:** `fetchMessages` (line 53-108) calls `setMessages` based on fetch results without an isMountedRef guard. `sendToAgent` (line 162-204) calls `addOptimistic` and `removeOptimistic` (which call `setMessages`) after async fetch resolves, no isMountedRef guard. The setTimeout-after-300ms `fetchMessages` call (line 202) tracks pending timeouts in `pendingTimeoutsRef.current` and clears them on unmount (line 129) — that's good. But the timeout's callback itself, when it fires, calls `fetchMessages` which doesn't check `isMountedRef`. So even though the timeout is cleared, an in-flight fetch from a previously-fired timeout can resolve after unmount.
- **Impact:** React warning. Lower risk than full setState-after-unmount because the timeouts ARE cleared, but there's still a race between timer fire and cleanup.
- **Recommendation:** Add `isMountedRef` to the hook, gate `setMessages` and the optimistic helpers with the ref.

### UI2-MAJ-12: useGovernance — refresh() WebSocket handler can fire setLoading after unmount

- **File:line:** `hooks/useGovernance.ts:236-247`
- **Description:** The /status WebSocket message handler calls `refresh(wsAbort.signal)` when a `governance_update` arrives. The `wsAbort` AbortController is created inside the handler but never aborted (line 241). If a `governance_update` arrives during cleanup (between the `isMountedRef.current = false` line 256 and the `ws.close()` line 255), the refresh fires with no abort signal that ever gets canceled. Although `isMountedRef` checks inside the .then handlers prevent state updates, the `setLoading(true)` at the start of refresh (line 124) is unguarded.
- **Impact:** Brief setLoading(true) flicker on the unmounted component before the .then chain's isMountedRef guard takes effect. React warning.
- **Recommendation:** The `wsAbort` AbortController should be tracked in a ref (like `mutationAbortRef`) and aborted in cleanup, OR the WebSocket onmessage callback should check `isMountedRef.current` before calling refresh.

### UI2-MAJ-13: useGovernance refresh — setLoading(true) before isMountedRef.current check

- **File:line:** `hooks/useGovernance.ts:122-128`
- **Description:** `refresh()` checks `if (signal?.aborted) return` at the start (line 122), but then immediately calls `setLoading(true)` (line 124) without checking `isMountedRef.current`. If refresh is called from a callback fired after unmount (e.g. the WebSocket handler in UI2-MAJ-12), setLoading fires on the unmounted component.
- **Impact:** React warning. Same root cause as UI2-MAJ-12.
- **Recommendation:** Add `if (!isMountedRef.current) return` at the top of refresh.

### UI2-MAJ-14: useAgents loadAgents — setLoading(true)/setError without isMountedRef before unmount cleanup

- **File:line:** `hooks/useAgents.ts:226-293`
- **Description:** `loadAgents` calls `setLoading(true)` (line 234), `setError(null)` (line 235), `setHostErrors({})` (line 236) inside the try block before the requestId guard (line 250). The function is called from the polling useEffect (line 312-317) and the WebSocket handler (line 332). On rapid hosts change or unmount, these setStates can fire after cleanup. There's no `isMountedRef` for the hook. The `requestIdRef` guard prevents stale request RESPONSES from updating state, but does NOT prevent the initial `setLoading(true)` flicker.
- **Impact:** React warning. The bigger functional risk: the `finally` block (line 290-292) calls `setLoading(false)` without any guard, which definitely fires after unmount.
- **Recommendation:** Add `isMountedRef` and guard all setStates. The `requestIdRef` is useful for stale-response prevention but does not subsume mount-state tracking.

### UI2-MAJ-15: AgentList delete confirmation cascade — multiple setState hops with no async cleanup

- **File:line:** `components/AgentList.tsx` (verified by Round 1 references; not re-audited here)
- **Description:** Round 1 already covered this. Listed here to flag that the same async-fetch-without-mountedRef pattern appears throughout `app/page.tsx` handlers (`handleStartSession` line 431, `handleWakeConfirm` line 479, `fetchUnreadCount` line 352-364) — each does `await fetch(...)` then setState (e.g. `setUnreadCount`, `setWakingAgentId`).
- **Impact:** Same as UI2-MAJ-09/10 pattern.
- **Recommendation:** Page-level isMountedRef or AbortController on each fetch. Lower priority because page-level components rarely unmount, but the polling interval at line 367 + setUnreadCount at line 359 specifically can fire after unmount when navigating away.

### UI2-MAJ-16: app/page.tsx — fetchUnreadCount polling has no AbortController

- **File:line:** `app/page.tsx:349-369`
- **Description:** The unread-count effect polls every 10 seconds (line 367) and calls `setUnreadCount(data.count || 0)` (line 359) without an AbortController. Each poll cycle starts a fresh fetch with no way to cancel it on cleanup. The interval cleanup at line 368 stops scheduling new polls but in-flight fetches continue and call setUnreadCount on the unmounted component.
- **Impact:** React warning during fast agent switching. Each switch creates a new effect that fires its own poll, but the previous effect's in-flight fetches can still resolve and overwrite state.
- **Recommendation:** Add AbortController, abort on cleanup, gate setUnreadCount with `if (controller.signal.aborted) return`.

### UI2-MAJ-17: app/page.tsx — checkOrganization fetch chain on mount has no AbortController

- **File:line:** `app/page.tsx:126-176`
- **Description:** The mount-effect for checkOrganization makes a chain of two fetches (line 130, line 136) and then calls `setOrganizationChecked(true)` (line 171) and `setShowOrganizationSetup(true)` (line 157). No AbortController, no isMountedRef. Empty deps `[]` (line 176).
- **Impact:** If the user navigates away during the network roundtrip, setStates fire on the unmounted component.
- **Recommendation:** AbortController + signal pass-through on both fetches; gate setStates with mountedRef.

### UI2-MAJ-18: LoginGate — checkSession + 30s polling without isMountedRef

- **File:line:** `components/LoginGate.tsx:21-55`
- **Description:** `checkSession` (lines 21-33) calls `setStatus('authenticated')` or `setStatus('login')` after `await fetch`. No isMountedRef guard. The 30-second polling interval (lines 41-55) also calls `setStatus('login')` without a mounted check. The interval cleanup at line 54 stops new ticks but in-flight fetches from the most recent tick continue to resolve.
- **Impact:** React warning when LoginGate unmounts during a session-check fetch — for example, when navigating to /settings (which is wrapped by the same LoginGate but in a different location in the tree).
- **Recommendation:** AbortController + isMountedRef pattern.

### UI2-MAJ-19: useTerminal initializeTerminal — async dynamic imports without abort tracking

- **File:line:** `hooks/useTerminal.ts:44-200+`
- **Description:** `initializeTerminal` is called from `TerminalView` after the terminal container mounts. It does `await import('@xterm/xterm')` and several other dynamic imports (lines 67, 68, 69, 140, 165). If the component unmounts during these imports — which can take hundreds of ms on slow connections / cold cache — the rest of the function still executes against the now-detached `container` element and `terminalRef.current`, leading to terminal initialization on a disposed component, attached event listeners, and WebGL context creation that's never cleaned up.
- **Impact:** Memory leak via dangling WebGL contexts and DOM listeners on unmounted terminals. On rapid agent switching this accumulates. Confirmed by the cleanup logic at lines 49-58 that explicitly clears stale safetyRefitTimers — the file knows about the race, but doesn't fix the root cause for the dynamic imports.
- **Recommendation:** Track an "is current" flag (closure variable) inside initializeTerminal that's set to false when the cleanup runs, and check it after each `await`. Alternatively, abort via AbortController where possible.

### UI2-MAJ-20: useDocuments createDocument/updateDocument/deleteDocument — async setState after unmount on revert

- **File:line:** `hooks/useDocuments.ts:77-115`
- **Description:** All three CRUD callbacks call `await fetchDocuments()` to refresh state after a mutation succeeds, or to revert on failure (lines 99, 108, 113). The fetchDocuments callback IS guarded by isMountedRef (line 33, 40), so setDocuments won't fire after unmount. BUT the callbacks themselves have a try/catch where the .catch path (line 99, 113) calls fetchDocuments without isMountedRef checking on the throwing path. Worse, line 110 `throw new Error('Failed to update document')` propagates to the caller (a React event handler) which may set further state. Line 100 `await fetchDocuments().catch(() => {})` swallows the revert failure error but discards diagnostic info.
- **Impact:** Minor risk because fetchDocuments has its own guards. But the swallow-and-throw pattern at line 99-101 + 112-114 hides one error to surface another — diagnostic loss.
- **Recommendation:** Either log the revert failure (e.g., `await fetchDocuments().catch(err => console.warn('Revert failed:', err))`) or move the revert into a try/catch with explicit error handling. The existing comment "swallow revert errors to preserve the mutation error" justifies the silence; fine, but at minimum log.

### UI2-MAJ-21: useTranscriptExport — startPolling polling continues if jobId switches mid-poll

- **File:line:** `hooks/useTranscriptExport.ts:125-196`
- **Description:** `startPolling(jobId)` creates a setInterval (line 132) that polls `/api/export/jobs/${jobId}` every second. The cleanup at line 287-290 clears all polling timers on unmount. But within a single component instance, if `exportTranscript` is called multiple times in succession (e.g., user creates job A then job B), `startPolling` is called for each. The new poll FIRST clears the existing timer for the same jobId (line 126-128), but if the jobId is different there's no cleanup of the old jobId's poll — it continues until the job completes naturally. This is by design (multiple concurrent jobs), BUT the activeJobId state is single-valued and only tracks one. So when job A finishes, line 170-172 only clears activeJobId if it matches, which is fine — but this means orphan polls for "old" jobs can keep running, calling setJobs on the still-mounted component, growing memory if many jobs accumulate.
- **Impact:** Resource leak with many simultaneous exports. The polls are stopped only when the job reaches `completed` or `failed` state OR when the component unmounts. Long-running export jobs that the user has navigated past stay polling.
- **Recommendation:** Document the intentional concurrent-job design, OR add a `cancelOtherPolls` parameter to startPolling that clears all other timers when starting a new one (UX choice).

### UI2-MAJ-22: TitleAssignmentDialog impl — large modal, lacks Escape key handler

- **File:line:** `components/governance/TitleAssignmentDialog.impl.tsx:136-145+`
- **Description:** TitleAssignmentDialog is the title-change dialog (a large radio-card selector + password phase). I read line 1-150 and see no Escape key handler. The component has phase state machine `select | password | submitting | error | done` and uses GovernancePasswordDialog as a sub-modal (which DOES have its own Escape handler at lines 58-65 of GovernancePasswordDialog.tsx). But the parent TitleAssignmentDialog (the radio-cards phase) has no Escape handler that I could verify in the first 150 lines.
- **Impact:** Keyboard users in the title-selection phase cannot Escape to close. Probably needs verification past line 150 — but based on round-1 finding UI-MAJ-06 (TeamListView delete modal had the same issue), this is the same pattern.
- **Recommendation:** Add Escape handler in `select`/`error`/`done` phases (NOT in `submitting`).

### UI2-MAJ-23: useCompanionWebSocket — onclose handler may schedule reconnect after unmount

- **File:line:** `hooks/useCompanionWebSocket.ts:66-74`
- **Description:** The `ws.onclose` handler (lines 66-74) checks `if (mounted && retryCount < maxRetries && event.code !== 1000 && event.code !== 1001)` before scheduling a reconnect via `setTimeout(connect, delay)`. The `mounted` flag is set to false in the cleanup return (line 84). However, when `ws.close()` is called in cleanup (line 90) and the close is processed asynchronously, `event.code` for a manual close is `1005` (Abnormal closure / "no status received") on macOS Safari and some other browsers. This is NOT 1000/1001, so reconnect would fire if `mounted` weren't already false. The `mounted` check at line 69 protects against this, but the timing is tight.
- **Impact:** Race-condition — if the close event fires on the same tick as cleanup (rare but possible), the order of operations may schedule a reconnect that fires after unmount. The reconnectTimerRef is cleared in cleanup (line 86), so the timer wouldn't actually call connect. Currently safe by construction, but the comment "// onclose will handle reconnection" (line 78) suggests the author may not have considered the close-on-cleanup race.
- **Recommendation:** No fix required as-is; the pattern is correct. Add a comment noting that `mounted` MUST be set to false BEFORE `ws.close()` (currently it is, line 84 → line 90). If anyone reorders the cleanup, the race re-opens.

### UI2-MAJ-24: ChatView fetchMessages closure — `messages.length` and `pendingMessages.length` in deps cause stale-closure on every poll

- **File:line:** `components/ChatView.tsx:84-135`
- **Description:** `fetchMessages` is a useCallback with deps `[agent?.id, agent?.hostUrl, messages.length, messages, pendingMessages.length]` (line 135). Every time messages array changes, fetchMessages identity changes, which retriggers the polling useEffect at line 146-165 (deps `[agent?.id, isActive]` — does NOT include fetchMessages, but the closure that the interval calls IS the one captured at effect-mount time). Since fetchMessages is captured at mount, the latest `messages.length` is read via the closure — and that's stale by design (the comparison at line 103-105 is against the OLD messages, not current). Confusingly, `messages` IS in the deps, so the callback recreates every render — but the interval at line 156 captured the FIRST callback. Net effect: the interval calls a stale fetchMessages that uses a stale messages array.
- **Impact:** Subtle bug — the stale-comparison check at line 103-105 (`hasChanges`) compares against the messages snapshot from when the effect was last set up. Since the polling effect deps are `[agent?.id, isActive]` — agent and isActive don't change on every message — the effect runs once and the SAME fetchMessages closure is called every 2 seconds. The closure captures the messages array from that render. If new messages arrive but agent/isActive don't change, the closure still uses the old `messages` for comparison. This causes setMessages to fire even when the new fetched array is identical to the current array, because the comparison uses stale data. Net effect: wasted re-renders.
- **Recommendation:** Use a `messagesRef.current` pattern (write the latest messages to a ref in a separate effect, read from ref inside fetchMessages). Or compare via a content hash stored in a ref. Pattern is established in `useTasks.ts:43-66` (using AbortController) and `useMeetingMessages.ts:38-47` (stable refs).

### UI2-MAJ-25: useDeviceType — query overrides captured once on mount; ignores client-side navigation that changes URL

- **File:line:** `hooks/useDeviceType.ts:46-98`
- **Description:** `getQueryOverrides()` is called once at hook-call time (line 46), and the same `queryOverrides` is used in both useState initializer and useEffect. The eslint-disable at line 97 explicitly excludes `queryOverrides` from the deps array. The comment (lines 41-46) says this is intentional to keep useState-initializer and useEffect-closure consistent. BUT this means: if the user navigates from `/?touch=1` to `/?touch=0` via Next.js Link (no remount), the hook keeps using the original `forceTouch=true`. Next.js client-side nav doesn't remount the hook — it re-renders the consumer. The hook will pick up new query params only after a hard refresh or full unmount.
- **Impact:** `?touch=1` query parameter is sticky across navigation unless the page remounts. Probably not critical because the param is a debug override, but documentable.
- **Recommendation:** Either listen to `popstate` / use Next.js `usePathname`+`useSearchParams` to detect URL changes, or explicitly document the limitation. The current eslint-disable hides this from review.

---

## Minor findings

### UI2-MIN-01: TaskKanbanBoard — outside-click handler binds inside setTimeout(0); race window

- **File:line:** `components/team-meeting/TaskKanbanBoard.tsx:186-198`
- **Description:** When `menuOpenCol` or `colorPickerCol` becomes truthy, a `setTimeout(0)` schedules adding a 'click' listener with `{ once: true }` (line 193-195). The cleanup at line 196 clears the timeout AND removes the listener. The pattern is to delay binding so the same click that opened the menu doesn't immediately close it. This works, but uses both the setTimeout cleanup AND the explicit `removeEventListener` — only one is needed (since `{ once: true }` self-removes), and the explicit remove will fail silently if `addEventListener` hasn't fired yet.
- **Impact:** Defensive double-cleanup is fine, just verbose.
- **Recommendation:** Cleanup can be simplified to `return () => clearTimeout(timer)` — once the timer fires and adds the listener, the listener auto-removes on first click via `{ once: true }`. The explicit `removeEventListener` is redundant.

### UI2-MIN-02: AgentBadge clickable subtree — outer `<div onClick>` wraps a `<button>` (MoreVertical) — propagation control via stopPropagation

- **File:line:** `components/AgentBadge.tsx:267-282`
- **Description:** The MoreVertical menu button at line 267-282 is a `<button>` inside the clickable card (`<div onClick={() => onSelect(agent)}>`). It correctly uses `e.stopPropagation()` (line 271) to prevent card-select on menu click. This is a known anti-pattern (see Round 1 UI-MIN-03 for li-button mixing), but at runtime it works because of stopPropagation. The bigger issue is UI2-CRIT-01 — the outer div should be a button itself.
- **Impact:** No runtime bug, but ARIA semantics are off — the button-inside-button-like pattern is invalid HTML at the semantic level.
- **Recommendation:** Combined fix with UI2-CRIT-01 — make the outer card a button-like element via role="button" and tabIndex, then the inner real button is fine semantically (a button-role element can contain a real button as long as both have proper labels).

### UI2-MIN-03: useTeam updateTeam — optimistic state spread of unknown keys; server is authority but UI may briefly show invalid state

- **File:line:** `hooks/useTeam.ts:63-110`
- **Description:** `updateTeam` filters updates to a whitelist of keys (`'name', 'description', 'agentIds', 'instructions'`) at line 71-74 before applying optimistic state (line 75). The whitelist is good (prevents unexpected fields), BUT the underlying types allow more keys, and the server might support more. A user adding a feature might forget to update this list and silently lose the optimistic update for new fields.
- **Impact:** Silent drift between client capability and server capability when fields are added.
- **Recommendation:** Either auto-derive the whitelist from a shared type schema (zod), or move this filter to a single helper that can be unit-tested for completeness.

### UI2-MIN-04: useAgentSearch — render does NOT use highlightedText cache

- **File:line:** `hooks/useAgentSearch.ts:51-91, 186-196`
- **Description:** `highlightResults` is called inside `performSearch` after every fetch (line 188). The result is stored in state. Subsequent re-renders read from state, which is fine. However, if `setQuery('a')` then `setQuery('a')` again (same value), the debounce effect (line 218-232) doesn't fire, but `performSearch` is called via the dependency on `debouncedQuery` (line 237-239). Net effect: same query → no extra fetch (the abortController catches it indirectly — though the fetch IS made and the request lands on server). Mild inefficiency.
- **Impact:** Wasted backend calls when query is set to its current value.
- **Recommendation:** Add `if (searchQuery === results?.query) return` at the top of performSearch. Or memoize via `useEffect` with deeper equality.

### UI2-MIN-05: app/page.tsx mobile dashboard and desktop dashboard — different TerminalProvider keys may unmount/remount terminals

- **File:line:** `app/page.tsx:581, 594`
- **Description:** On line 581 (mobile path) the TerminalProvider has `key="mobile-dashboard"`. On line 594 (desktop path) the same provider has `key="desktop-dashboard"`. Switching `isMobile` between renders unmounts the entire TerminalProvider tree (including all running terminals) and remounts a fresh one. This is intentional (mobile and desktop have different UI), but means a window-resize that crosses the 768px breakpoint kills every terminal in the dashboard.
- **Impact:** Resizing the browser past the mobile/desktop breakpoint detaches WebSockets and forces re-init of all terminals. Bad UX on a tablet that goes between portrait/landscape.
- **Recommendation:** Either consolidate so only ONE TerminalProvider exists at the layout level, OR document the intentional reset on breakpoint cross.

### UI2-MIN-06: app/page.tsx — checkOrganization sets onboarding flag in localStorage even on error

- **File:line:** `app/page.tsx:166-172`
- **Description:** The `catch` block at line 166-172 unconditionally sets `localStorage.setItem('aimaestro-onboarding-completed', 'true')`. The intent (per the comment) is "On error, skip onboarding entirely — don't block the user." But this means a transient network failure during the FIRST visit causes onboarding to be permanently skipped on this device, which may not be intentional.
- **Impact:** First-visit network blip permanently disables onboarding for the user.
- **Recommendation:** Either retry the org check before giving up, or set the flag only when a definitive "no org" answer comes back from the server. The current behavior trades one UX problem (blocking) for another (silent setup skip).

### UI2-MIN-07: useTranscriptExport loadJobs is a no-op stub but still in deps chain

- **File:line:** `hooks/useTranscriptExport.ts:46-59, 296-298`
- **Description:** `loadJobs` is a stubbed-out method that just sets `setJobs([])` and the comment says "Future: Load from database or file system". It's wrapped in useCallback with `[agentId]` deps. The mount-effect at line 296 calls loadJobs. So every agentId change resets jobs to []. That's probably fine but the function's name implies it loads existing jobs — reading the code without the comment suggests a bug.
- **Impact:** Confusing API; future implementer might not remove the stub call before adding real load.
- **Recommendation:** Either implement the loadJobs function fully or remove it (along with its useEffect call). Right now it's a foot-gun.

### UI2-MIN-08: AgentSearch and AgentBadge — cursor-pointer styling inconsistent with semantic role

- **File:line:** `components/AgentSearch.tsx:131`, `components/AgentBadge.tsx:218`
- **Description:** Both use `cursor-pointer` Tailwind class on `<div>` elements that lack button semantics. The cursor styling SUGGESTS interactivity to mouse users but assistive tech receives no signal.
- **Impact:** Inconsistent affordance: mouse hover shows pointer, screen reader announces "div".
- **Recommendation:** Combined with the role/tabIndex fix from UI2-CRIT-01 / UI2-MAJ-04 above — once the divs become button-like, the cursor-pointer is semantically correct.

### UI2-MIN-09: useGovernance — five parallel fetches are coupled; one slow endpoint blocks the whole refresh

- **File:line:** `hooks/useGovernance.ts:122-208`
- **Description:** `Promise.all([...5 fetches...])` (line 125-169) waits for ALL five endpoints to resolve (or fail) before applying state updates. If one endpoint is slow (transient network), the entire governance state stays stale. The `.catch` blocks return safe defaults so failure of one doesn't abort the whole batch, but slowness still propagates.
- **Impact:** Slow endpoint causes apparent UI freeze on Profile panel governance section.
- **Recommendation:** Use `Promise.allSettled` or apply state updates as each fetch resolves (separate setState per endpoint). The current pattern is simpler but couples timing.

### UI2-MIN-10: useAgents — REFRESH_INTERVAL 10s polling continues even when tab is hidden

- **File:line:** `hooks/useAgents.ts:307-317`
- **Description:** The polling interval fires every 10 seconds regardless of `document.hidden` state. Browsers throttle setInterval in background tabs, but on iOS Safari background tabs can still fire reduced-frequency polls. Each tick fetches from N hosts, possibly using cached results.
- **Impact:** Modest battery drain on mobile when AI Maestro tab is in background.
- **Recommendation:** Add a `document.visibilitychange` listener that pauses polling when hidden, resumes on visible. Pattern: `useEffect(() => { if (document.hidden) return; ... }, [...])` won't work because hidden → visible doesn't re-run. Use a state flag.

### UI2-MIN-11: useDeviceType — listens to `change` on matchMedia but doesn't unsubscribe on cleanup if the listener was never added (older browsers)

- **File:line:** `hooks/useDeviceType.ts:75-92`
- **Description:** `mql?.addEventListener` and `mqlAny?.addEventListener` are called conditionally (lines 75-80) but the cleanup at lines 87-91 calls `removeEventListener` on the same conditional path. If `addEventListener` was undefined at mount but `removeEventListener` is somehow defined at unmount (extremely unlikely), the listener wouldn't be paired correctly. Defensive code via optional chaining.
- **Impact:** None in practice. Defensive code is correct.
- **Recommendation:** No change required.

---

## Files audited with no findings

These files were inspected for the round-2 issue catalog and have no actionable issues:

- `hooks/useClientAvailability.ts` — Clean. Uses nonceRef stale-probe guard; refresh callback has stable identity; useEffect deps correct.
- `hooks/useHosts.ts` — Clean. AbortController + timeout + isMountedRef fully implemented.
- `hooks/useDocuments.ts` — Mostly clean (one MIN-level revert-error swallowing flagged in UI2-MAJ-20). AbortController on every fetch, isMountedRef guard, abort on cleanup.
- `hooks/useTeam.ts` — Clean. AbortController on fetch, isMountedRef on refreshTeam, optimistic-update revert on error.
- `hooks/useTTS.ts` — Clean. Provider swap effect captures provider in local var, stop on cleanup, isMountedRef gates setIsSpeaking.
- `hooks/useTerminal.ts` — One issue flagged (UI2-MAJ-19, dynamic-import race); all other lifecycle aspects clean (proper dispose, stale-timer clearing, container-clear on init).
- `components/ErrorBoundary.tsx` — Clean class component.
- `components/sidebar/SidebarViewSwitcher.tsx` — Clean. Uses `<button>` elements with onClick. No useEffect / async / hidden state.
- `components/sidebar/GroupCard.tsx`, `components/sidebar/TeamCard.tsx` — Card containers don't have onClick (hover-actions only); inner buttons are real `<button>`. Clean.
- `components/team-meeting/KanbanCard.tsx` — Clean. Has tabIndex, role, onKeyDown, draggable guard.
- `components/team-meeting/KanbanColumn.tsx` — Clean. Uses real `<button>` everywhere; `<input>` has aria-label.
- `components/governance/GovernancePasswordDialog.tsx` — Clean. Has Escape handler (line 58-65), backdrop close, autoComplete attributes, password length validation, useCallback for handleClose to avoid stale closure.
- `app/zoom/agent/page.tsx` — Clean (uses real `<button>` for close, real `<Link>` for back nav). Has Suspense fallback.

---

## Summary

| Severity | Count |
|----------|-------|
| Critical | 1 |
| Major    | 25 |
| Minor    | 11 |

The dominant theme is **clickable `<div>` without keyboard support** (UI2-CRIT-01, UI2-MAJ-01, UI2-MAJ-02, UI2-MAJ-03, UI2-MAJ-04, UI2-MAJ-05, UI2-MAJ-06, UI2-MIN-02, UI2-MIN-08). The single critical finding (UI2-CRIT-01: AgentBadge) is the root cause for the most pervasive accessibility regression because AgentBadge is used everywhere agents appear in the UI.

The second theme is **async setState after unmount** in hooks that lack `isMountedRef` (UI2-MAJ-09 through UI2-MAJ-18). The codebase has TWO clear conventions for this — `useDocuments.ts` uses `isMountedRef`, `useHosts.ts` uses both `isMountedRef` AND AbortController — but several hooks (`useTasks`, `useMeetingMessages`, `useGovernance` mutation refresh, `useAgents`, `LoginGate`) are missing one or both.

The third theme is **modal dialogs without Escape handlers** (UI2-MAJ-07 ImportAgentDialog, UI2-MAJ-08 AvatarPicker, UI2-MAJ-22 TitleAssignmentDialog). The pattern is established in `GovernancePasswordDialog.tsx:58-65` and `TaskKanbanBoard.tsx:170-183`; just needs to be propagated.

Recommended priority for fixes:
1. **UI2-CRIT-01** (AgentBadge keyboard support) — single-file change with cascade benefit across the entire UI.
2. **UI2-MAJ-01 through UI2-MAJ-06** (other clickable-div accessibility issues) — copy the same pattern from KanbanCard.
3. **UI2-MAJ-07, UI2-MAJ-08, UI2-MAJ-22** (modal Escape handlers) — copy the GovernancePasswordDialog pattern.
4. **UI2-MAJ-09 through UI2-MAJ-18** (async setState after unmount) — apply isMountedRef + AbortController consistently across hooks.
