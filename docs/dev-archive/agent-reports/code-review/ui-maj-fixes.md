# UI-MAJ Fixes Report

Generated: 2026-05-05

This report tracks the fixes applied for the 7 documented MAJOR-severity issues
identified in `reports/code-review/ui_correctness.md`.

## UI-MAJ-01 — fetchTeams in AgentList.tsx fires on every agents change without AbortController

Status: FIXED

Files modified:

- `components/AgentList.tsx`
  - Added a top-level `mountedRef = useRef(true)` plus a cleanup
    `useEffect` that flips it to `false` on unmount (mirrors the pattern
    in `TeamListView.tsx:39-43`).
  - In `fetchTeams`: gated `setTeams` behind `if (!mountedRef.current) return`
    in both the `.then()` and `.catch()` branches. The catch is no
    longer silent — it now logs to console.
  - Narrowed the `useEffect` dep from `[agents, fetchTeams]` to just
    `[fetchTeams]`. The `agents` prop is a freshly-constructed array
    on every poll cycle (10s) and refetching teams every 10s was the
    root cause of the original observation. Team membership is already
    refreshed via the parent's `subconsciousRefreshTrigger` /
    explicit-refresh paths, and in any case the next fetch happens on
    component remount. No functional regression — the state stays in
    sync because team list mutations (Create / Edit / Delete in
    `TeamListView.tsx`) update local state optimistically anyway.

## UI-MAJ-02 — Unread counts parallel fetch lacks AbortController

Status: FIXED

Files modified:

- `components/AgentList.tsx`
  - Wrapped the parallel-fetch effect with a per-cycle
    `AbortController` and passed `signal: controller.signal` into
    every per-agent `fetch`. The cleanup now calls both
    `clearInterval(interval)` and `controller.abort()`.
  - Guarded `setUnreadCounts(counts)` behind
    `if (!mountedRef.current || controller.signal.aborted) return`,
    using the shared `mountedRef` introduced for UI-MAJ-01.

## UI-MAJ-03 — handleSave in TeamListView.tsx lacks mountedRef guard

Status: FIXED

Files modified:

- `components/sidebar/TeamListView.tsx`
  - Inside `handleSave`, gated every parent state setter
    (`setTeams`, `setShowCreate`, `setEditingTeam`) behind
    `if (!mountedRef.current) return null`, in both the success and
    error paths. The `mountedRef` was already declared at line 39 and
    used by `fetchTeams` — this extends the same pattern. The
    function's external contract is preserved: it still returns `null`
    on success, an error string on failure, and the modal's
    `setSaving`/`setError` calls in `TeamFormModal` are untouched.

## UI-MAJ-04 — TerminalView global config fetch has no AbortController on mount

Status: FIXED

Files modified:

- `components/TerminalView.tsx`
  - Replaced the bare `fetch('/api/config')` with
    `fetch('/api/config', { signal: AbortSignal.timeout(30_000) })`
    (same pattern as `hooks/useRestartQueue.ts`).
  - Added a local `let mounted = true` flag with a cleanup
    `return () => { mounted = false }`, and gated both the
    `setGlobalLoggingEnabled` and the `console.error` calls behind
    `if (!mounted) return`.

## UI-MAJ-05 — Compact view agent list — keyboard support missing

Status: FIXED

Files modified:

- `components/AgentList.tsx`
  - Added `role="button"`, `tabIndex={0}`, `aria-label={agent.label || agent.name}`,
    and an `onKeyDown` handler that calls `handleAgentClick(agent)` on
    Enter or Space (with `e.preventDefault()` to suppress page scroll on
    Space) to the draggable agent-row `<div>` in the compact view
    (the only place in the file with a `<div draggable>` row — verified
    via `grep -n "draggable" components/AgentList.tsx`). The `<div>`
    was kept (rather than converted to `<button>`) because draggable
    `<button>` interacts poorly with HTML5 drag-and-drop in some
    browsers; the missing button semantics are added on top of the
    `<div>` instead. Drag-and-drop semantics, click handler, classes
    and styling are unchanged.

## UI-MAJ-06 — TeamListView delete modal — no Escape key handler

Status: FIXED

Files modified:

- `components/sidebar/TeamListView.tsx`
  - Added a `useEffect` that attaches a `document.addEventListener('keydown', …)`
    listener whenever `deleteTarget` is non-null and detaches it on
    cleanup. Pressing Escape calls `resetDeleteModal()` (which clears
    target, password, error, and the cascade-delete checkbox). The
    listener is no-op while a delete is in flight (`deleting === true`)
    so Escape doesn't abandon a pending request.

## UI-MAJ-07 — AgentProfilePanel top-level tab divs — keyboard support missing

Status: FIXED

Files modified:

- `components/AgentProfilePanel.tsx`
  - Wrapped the tab bar in a `<div role="tablist" aria-label="Profile sections">`.
  - Replaced each `<div onClick={() => setTopTab(t)}>` with
    `<button type="button" role="tab" aria-selected={topTab === t}>`.
    Styling preserved verbatim. Keyboard users now Tab into the bar
    and Enter/Space switches tab; aria-selected reflects the current
    tab for screen readers.
  - Replaced the close-X `<div onClick={onClose}>` with
    `<button type="button" aria-label="Close profile panel" onClick={onClose}>`.
    All Tailwind classes preserved.

## Final tsc result

`npx tsc --noEmit` from the project root: EXIT=0 (clean — no errors).

Files modified summary:

- `components/AgentList.tsx` — UI-MAJ-01, UI-MAJ-02, UI-MAJ-05
- `components/sidebar/TeamListView.tsx` — UI-MAJ-03, UI-MAJ-06
- `components/TerminalView.tsx` — UI-MAJ-04
- `components/AgentProfilePanel.tsx` — UI-MAJ-07

Total: 4 files changed, 7 issues fixed, 0 deferred.
