# UI components review — COMPLETE
Status: complete

Reviewed files:
- `components/AgentProfilePanel.tsx` (773 lines)
- `components/AgentList.tsx` (1672 lines) — replaces `components/SessionList.tsx` which does not exist
- `components/TerminalView.tsx` (2085 lines)
- `components/sidebar/TeamListView.tsx` (629 lines)
- `hooks/useWebSocket.ts` (256 lines)
- `hooks/useSessionActivity.ts` (251 lines)
- `hooks/useRestartQueue.ts` (162 lines)

Note: `components/SessionList.tsx` was listed as a target file but does not exist. The actual sidebar component is `components/AgentList.tsx`.

---

## Critical findings

### UI-CRIT-01: Documentation drift — tab architecture not implemented as documented

- **File:line:** `app/page.tsx:704`
- **Description:** CLAUDE.md extensively documents a "tab-based multi-terminal architecture" where all agents are mounted simultaneously with `visibility:hidden` CSS toggling: "All agents are mounted simultaneously as 'virtual tabs' with CSS visibility toggling. This eliminates complex agent-switching logic (was 85+ lines of race condition handling). Terminals initialize once on mount, never re-initialize on agent switch." The actual code at line 704 reads: `const isActive = true // We only render the active agent` — only one agent is ever rendered. The `isVisible` prop passed to `TerminalView` (`line 879: <TerminalView session={session} isVisible={isActive && activeTab === 'terminal'} />`) controls WebSocket `autoConnect` but the component is never actually hidden via CSS. The branch at line 882 (`} : !isActive ? (`) is unreachable because `isActive` is always `true`.
- **Impact:** CLAUDE.md's documented pattern (visibility:hidden, no terminal re-initialization on agent switch, instant switching) is a design goal that is not yet implemented. Any developer following the documentation will make incorrect assumptions about component lifecycle, terminal initialization guarantees, and switching behavior. The benefits described (no unmount/remount on switch, preserved scrollback, preserved WebSocket connections) do not exist in the current implementation.
- **Recommendation:** Either implement the documented architecture (mount all agents, toggle `visibility:hidden`) so the documentation matches reality, or update CLAUDE.md to accurately describe the current single-agent-at-a-time rendering approach. The `isActive` constant and the unreachable else-branch at line 882 should be cleaned up. Priority: documentation accuracy is critical for onboarding.

---

## Major findings

### UI-MAJ-01: fetchTeams in AgentList.tsx fires on every agents change without AbortController

- **File:line:** `components/AgentList.tsx:292`
- **Description:** `fetchTeams` is defined as `useCallback(() => { fetch('/api/teams').then(...).then(data => { setTeams(data.teams || []) }).catch(() => {}) }, [])` and the effect fires on every `agents` change: `useEffect(() => { fetchTeams() }, [agents, fetchTeams])`. The `agents` prop is an object array that changes reference on every poll cycle (the parent component polls `/api/sessions` every 10 seconds). This means `fetchTeams` fires on every poll cycle. There is no AbortController — if the component unmounts while a fetch is in flight, `setTeams` is called on an unmounted component. Additionally the `catch` silently swallows errors.
- **Impact:** React's "Can't perform a React state update on an unmounted component" warning on fast navigation. On slow connections with a large teams list, many overlapping in-flight requests accumulate without cancellation. Minor resource leak.
- **Recommendation:** Add `mountedRef` guard (already used elsewhere in the file at lines 407-444 pattern), or use AbortController. The effect dependency on `agents` is overly broad — consider fetching teams on mount plus on an explicit refresh signal rather than on every agents array change.

### UI-MAJ-02: Unread counts parallel fetch lacks AbortController — setState after unmount

- **File:line:** `components/AgentList.tsx:407`
- **Description:** The unread counts effect fetches from all agents in parallel via `Promise.all`. The `setInterval` cleanup at line 444 (`return () => clearInterval(interval)`) correctly stops scheduling new fetches, but any in-flight `Promise.all` at the time of unmount continues executing and calls `setUnreadCounts(counts)` on the unmounted component. Each individual fetch in the `agents.map(async...)` array also lacks an AbortController. On agent list refresh this runs with the latest `agents` prop (a new array reference) — potentially many overlapping calls.
- **Impact:** React "setState on unmounted component" warning. On a sidebar that unmounts during navigation, multiple overlapping Promise.all batches may race to call `setUnreadCounts`. For large agent counts this creates `n_agents * intervals` concurrent in-flight requests.
- **Recommendation:** Use a `mountedRef` (already used in `TeamListView.tsx` lines 30-53 as a reference pattern). Set `mountedRef.current = false` in the cleanup, then gate `setUnreadCounts` with `if (!mountedRef.current) return`. An AbortController per-batch would also cancel the individual fetches.

### UI-MAJ-03: handleSave in TeamListView.tsx — no mountedRef guard on network calls

- **File:line:** `components/sidebar/TeamListView.tsx:149`
- **Description:** `handleSave` (lines 149-195) makes PUT/POST fetch calls and then calls `setSaving(false)` and `setError(...)` on completion/error. These state setters are called without checking `mountedRef.current`. The `mountedRef` defined at line 30 is used correctly in `fetchTeams` (lines 37-53) but is not consulted in `handleSave`. If the user closes the modal or navigates away during a save operation, `setSaving(false)` and `setError(...)` are called on the unmounted component.
- **Impact:** React "setState on unmounted component" warning. In practice this is low-risk since save operations are typically fast, but on slow networks or large team configs this can be triggered.
- **Recommendation:** Add `if (!mountedRef.current) return` before each state setter call inside the `.then()` and `.catch()` handlers in `handleSave`. Pattern is already established in `fetchTeams` in the same file.

### UI-MAJ-04: TerminalView global config fetch — no AbortController on mount

- **File:line:** `components/TerminalView.tsx:177`
- **Description:** The global logging config fetch on mount (`useEffect(() => { fetch('/api/config').then(res => res.json()).then(data => setGlobalLoggingEnabled(data.loggingEnabled)).catch(...) }, [])`) has no AbortController and no mountedRef guard. If the component unmounts before the fetch completes (e.g. the user quickly switches away), `setGlobalLoggingEnabled` is called on the unmounted component.
- **Impact:** React "setState on unmounted component" warning. The fetch occurs on every TerminalView mount, which happens on every agent switch in the current single-render architecture. Low severity in practice but worth fixing.
- **Recommendation:** Either use `AbortController` with the standard pattern, or use `AbortSignal.timeout(30_000)` (same approach used in `useRestartQueue.ts:line ~130`) for the fetch, and add a `mounted` flag: `let mounted = true; return () => { mounted = false }`.

### UI-MAJ-05: Compact view agent list — clickable div without keyboard support

- **File:line:** `components/AgentList.tsx:1185`
- **Description:** In the compact view agent list (lines 1185-1400), each agent row is rendered as a `<div draggable onClick=... className="... cursor-pointer ...">` without a `role`, `tabIndex`, `onKeyDown`, or `aria-label`. The element is fully interactive (click to select agent, drag to reorder) but is invisible to keyboard-only users and screen readers.
- **Impact:** Keyboard users cannot navigate agent rows or select agents using Tab/Enter/Space. Screen readers announce the element as a generic div. WCAG 2.1 SC 2.1.1 (Keyboard) violation.
- **Recommendation:** Add `role="button"` (or use a `<button>` wrapper), `tabIndex={0}`, and `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleAgentClick(agent) }}`. Also add `aria-label` with the agent name. Note: the normal (non-compact) view uses `<AgentBadge>` component which may handle this internally — check `AgentBadge` accessibility as well.

### UI-MAJ-06: TeamListView delete modal — no Escape key handler

- **File:line:** `components/sidebar/TeamListView.tsx` (delete modal, lines ~89-133)
- **Description:** The delete confirmation modal lacks an `onKeyDown` handler for the Escape key. The modal is rendered as a fixed overlay with a close button (`<button onClick={() => setDeleteConfirm(null)}>`) but does not close when the user presses Escape. Modals should close on Escape per standard UX conventions and WCAG 2.1 SC 2.1.2 (No Keyboard Trap).
- **Impact:** Users who open the delete modal and then want to cancel without clicking must either click the X button or click outside the modal. Keyboard users may be trapped.
- **Recommendation:** Add `useEffect(() => { const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setDeleteConfirm(null) }; document.addEventListener('keydown', handler); return () => document.removeEventListener('keydown', handler) }, [deleteConfirm])`. The same pattern should be applied to any other modals in the component.

### UI-MAJ-07: AgentProfilePanel top-level tab divs — no keyboard support

- **File:line:** `components/AgentProfilePanel.tsx:459`
- **Description:** The top-level tab bar renders each tab as a `<div onClick={() => setTopTab(t)} className="... cursor-pointer ...">` (lines 459-474). Divs are not keyboard-focusable. Tab navigation requires pressing Tab/Enter in the browser but these elements cannot receive focus.
- **Impact:** Keyboard users cannot switch between Overview, Config, Sessions, and Advanced tabs. Screen readers do not announce these as interactive tabs.
- **Recommendation:** Replace `<div>` with `<button>` elements (or add `role="tab"`, `tabIndex={0}`, `onKeyDown` handlers). Wrap in a `<div role="tablist">` container. Same concern applies to the "Close profile panel" X button rendered as `<div onClick={onClose}>` at line 428.

---

## Minor findings

### UI-MIN-01: AgentList.tsx — `components/SessionList.tsx` referenced in review scope does not exist

- **File:line:** `components/SessionList.tsx` (does not exist)
- **Description:** The review specification listed `components/SessionList.tsx` as a target file. This file does not exist in the codebase. The actual sidebar agent list component is `components/AgentList.tsx` (1672 lines). The CLAUDE.md file also references `components/SessionList.tsx` in the "Key Files" section, but the `components/` directory listing shows no such file.
- **Impact:** Developer confusion. New contributors following CLAUDE.md to find the sidebar component will not find `SessionList.tsx`.
- **Recommendation:** Update CLAUDE.md "Key Files" section to reference `components/AgentList.tsx` instead of `components/SessionList.tsx`. Search for any other documentation references to `SessionList.tsx` and update them.

### UI-MIN-02: AgentList.tsx — `getCategoryColor` reads localStorage on every render

- **File:line:** `components/AgentList.tsx:476`
- **Description:** `getCategoryColor` reads from `localStorage` synchronously on every call. It is called for every team/category rendered in the sidebar. Since it is not wrapped in `useCallback` or `useMemo`, it is called fresh every render. localStorage reads are synchronous blocking I/O.
- **Impact:** Minor performance issue. On a sidebar with many teams each rendered frame, this results in `n_teams * localStorage.getItem` calls per render cycle.
- **Recommendation:** Cache the result using `useMemo` keyed on the category string, or move the localStorage reads into an initialization effect and store results in component state.

### UI-MIN-03: AgentList.tsx — `<li>` used outside `<ul>` in compact view

- **File:line:** `components/AgentList.tsx:1193`
- **Description:** The compact view wraps agent rows in `<ul className="space-y-0.5">` and `<li key={agent.id} className="group/agent relative">` (lines 1193-1400). However the normal (grid) view uses a `<div>` container without `<ul>`/`<li>`. The `<li>` wrapper in compact view is semantically correct, but the `<div draggable ...>` agent row inside the `<li>` at line 1196 serves as the actual interactive element. The combination creates a `<li>` wrapping a draggable `<div>` without keyboard support (see UI-MAJ-05).
- **Impact:** Minor semantic HTML issue. Assistive technologies may announce the list structure but the interactive content inside is inaccessible.
- **Recommendation:** Consistent use of semantic list elements across both views would be preferable, combined with proper keyboard handlers on the interactive elements.

### UI-MIN-04: Dead sessions "Revive" fetch — no error feedback to user

- **File:line:** `components/AgentList.tsx:1483`
- **Description:** The "Revive" button in the Dead Sessions section (lines 1478-1497) calls `fetch('/api/agents', { method: 'POST', ... })` with a `.catch { /* ignore */ }` handler. Both the kill and revive operations silently swallow all errors. If the API call fails (e.g. name collision, server error), the user gets no feedback — the button appears to do nothing.
- **Impact:** Poor UX for an already rare/confusing "dead sessions" state. Users may click Revive multiple times thinking it didn't work.
- **Recommendation:** Show an error state (inline text or alert) when the fetch fails. At minimum, remove the `/* ignore */` suppression and log to console. The same applies to the kill operation above it.

### UI-MIN-05: TerminalView — Prompt Builder tab span without keyboard support

- **File:line:** `components/TerminalView.tsx` (Prompt Builder tab, approximately line 1950)
- **Description:** The Prompt Builder tab switcher uses a `<span onClick={...}>` element rather than a `<button>` to toggle between tabs. `<span>` elements are not keyboard-focusable by default.
- **Impact:** Keyboard users cannot switch to the Prompt Builder tab. Minor accessibility regression.
- **Recommendation:** Replace `<span onClick>` with `<button type="button">` which is natively keyboard-accessible and semantically correct for a tab trigger.

### UI-MIN-06: useWebSocket.ts — `connect` recursive closure captures stale `reconnectDelay`

- **File:line:** `hooks/useWebSocket.ts` (connect useCallback)
- **Description:** The reconnect exponential backoff is implemented as a module-level counter `let reconnectDelay = initialDelay` (an outer closure variable), which is mutated inside the `ws.onclose` handler. Since `connect` is a `useCallback` with stable identity (`[]` deps), the closure captures the initial `reconnectDelay` reference correctly. However, the backoff reset (`reconnectDelay = initialDelay`) happens in `ws.onopen`, which is in the same `connect` closure. This is fine as long as `connect` retains its `useCallback` identity. Verified correct.
- **Impact:** No actual bug — this is a minor note that the reconnect delay state lives in a closure variable rather than a React ref. If the hook were restructured, care should be taken to preserve this pattern.
- **Recommendation:** No code change required. For clarity, consider using `reconnectDelayRef.current` (a `useRef`) instead of a closure variable to make the mutable state more explicit and consistent with the pattern used elsewhere in the hook.

---

## Files with no findings

- `hooks/useWebSocket.ts` — Clean. Callback refs pattern, proper cleanup, close-code 4000 permanent failure, no stale closures found.
- `hooks/useSessionActivity.ts` — Clean. Prototype pollution guard, polling refs pattern, proper cleanup.
- `hooks/useRestartQueue.ts` — Clean. `isMountedRef` guard, SF-044 pattern for getSessionActivity ref, AbortSignal.timeout, proper Set-based deduplication.
