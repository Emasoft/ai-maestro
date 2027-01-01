# Chat-History Browser — UI Audit (consolidated, verification-corrected)

**Target:** Agent Profile → **"Sessions" tab** — the read-only JSONL Claude-conversation transcript browser.
Entry: `app/page.tsx:65` lazy-loads `SessionsTab`, rendered as the "Sessions" tab (`components/AgentProfile.tsx:1348`).

**Audited files (~3.7k LOC):**
- `components/agent-profile/SessionsTab.tsx` (orchestrator, 157)
- `components/agent-profile/sessions/ChatTranscript.tsx` (636), `ContextBreakdownPanel.tsx` (759), `MessageBubble.tsx` (508), `SessionList.tsx` (126), `SessionSearchBar.tsx` (125), `ToolUseRow.tsx` (128)
- `components/agent-profile/sessions/useJsonlSession.ts` (data hook, 956)
- `styles/sessions-browser.css` (369)

**Method:** 5 parallel read-only audit agents (one per 1–2 files), each verifying findings against source + server routes + TS types. Then an **orchestrator verification pass** (this document) independently re-read the load-bearing CRITICAL claims in `useJsonlSession.ts` and `ChatTranscript.tsx`. Per-component raw findings live alongside this file (`*-01..05-*.md`).

**Scope / limitation:** This is a **static code-level UI audit** (accessibility, responsive/mobile parity, state correctness, scroll model, error/empty/loading states, data-viz honesty, content-safety, perf, polish). It was **not** run against the rendered live app — a follow-up rendered pass (screenshots light/dark + desktop/tablet/phone, real interaction, console/network) would add visual-polish + real-interaction findings. See "Recommended next steps".

**Date:** 2026-05-29

---

## Verification corrections (read this first)

The claim-verification pass changed two CRITICALs from the raw agent reports:

1. **REFUTED (false positive) — "lineIndex is batch-relative `i` and collides across pages."** Report 02 cited the `setLines(prev => [...])` spread sites and assumed the appended batches re-number from `i=0`. The actual `normalizeLine` calls are `normalizeLine(raw, from + i)` at `useJsonlSession.ts:653` (loadMore) and `:779` (live-tail) — **absolute offsets**, not `i`. The initial load (`:608`) uses bare `i` but fetches from offset **0** (`:600`), so `i` is also absolute there. **`lineIndex` IS the absolute file offset, as the `:77` docstring states.** The lineIndex-keyed Sets/keys (selection, tool-expand, React `key`) do **not** collide. This finding is withdrawn.

2. **CONFIRMED but re-framed — scroll-to-match.** The real mechanism is NOT cross-page collision; it is that **metadata records are filtered out of the rendered `lines` array** (`:609/:654`) while `lineIndex` keeps the raw file offset. So `lineIndex ≠ array-position` whenever the session contains any filtered record type (`custom-title`, `file-history-snapshot`, `attachment`, `queued-prompt`, …). `ChatTranscript.scrollToLine(lineIndex)` indexes the **array-position-keyed** `offsets[]` with the **absolute** `lineIndex`, so jump-to-match scrolls to the wrong row, or (when `lineIndex ≥ offsets.length`) silently does nothing. The match highlight ring (`isCurrent = currentMatchLine === line.lineIndex`, a value compare) still lands on the correct bubble — only the auto-scroll is broken. Kept CRITICAL.

The XSS lens was **verified SAFE** (report 04): no `dangerouslySetInnerHTML`, ANSI rendered via a typed `CSSProperties` object, all transcript content is React-escaped text. No content-safety finding.

---

## Executive summary

**Verified tally: 5 CRITICAL · ~24 MAJOR · ~38 MINOR · ~25 NIT** (1 raw CRITICAL refuted; counts net of the withdrawal). The page is genuinely well-engineered in places (per-fetch AbortControllers, 250 ms search debounce, a hand-rolled virtualizer with ResizeObserver, proper `role="progressbar"` bars, escaped content). The shortcomings cluster into five themes:

| # | Theme | Worst severity | Where |
|---|---|---|---|
| A | **Live-tail polling** — a 2 s `setInterval` on a *read-only history* browser, plus the race + cross-session contamination it spawns | CRITICAL ×3 | `useJsonlSession.ts` |
| B | **Search jump-to-match is broken** when metadata records are filtered (offset/array-index mismatch) | CRITICAL ×1 | `ChatTranscript.tsx` |
| C | **Mobile / responsive parity** — drawer is a fake modal (no Esc/focus-trap), its toggle anchors to a non-`relative` ancestor (may be unreachable), session pills truncate to 8 chars with no tooltip, list errors masked as "No sessions", desktop list features (refresh/metadata) dropped on phone | CRITICAL ×1 + MAJOR ×4 | `ContextBreakdownPanel.tsx`, `SessionsTab.tsx`, `SessionList.tsx` |
| D | **Accessibility** — color-only match highlight, no focus-visible on copy button, no focus/announce on match-jump, wrong list selection semantics (`aria-pressed` vs `aria-selected`/`aria-current`), pillar proportion not exposed to AT | MAJOR ×several | all components |
| E | **Data-viz honesty + stale data** — `cacheRead` tokens silently dropped, bucket-sum vs total disagree, `aria-valuenow` can exceed max, stale breakdown shown with no spinner, drill-down not reset on session switch | MAJOR ×several | `ContextBreakdownPanel.tsx` |

The **no-nested-scrollbars** rule was assessed for every inner scroller; all were classified **by-design fixed-viewport app panes** (transcript, 280 px tool-payload cap, 280 px breakdown sidebar) with `overscrollBehavior: contain` — **no violations**, but two carry a "stolen scroll inertia" UX note.

---

## CRITICAL (5 — verified)

### C1. 2-second `setInterval` live-tail poll on a read-only history browser (no-polling-rule violation)
- **`useJsonlSession.ts:753` (`LIVE_TAIL_INTERVAL_MS = 2000`), `:798` (`setInterval(tick, …)`), paused only on `document.visibilityState==='hidden'` (`:762,:803`).** ✓ VERIFIED in source.
- While *any* session is selected, the hook fires a full `fetchRange` round-trip (through the Rust reader's re-stat / possible sparse-index rebuild) every 2 s, forever, ×every open Sessions tab ×every browser tab. A historical transcript does not need this. `SessionSummary.isOngoing` already exists to gate it.
- **Fix:** Remove the unconditional interval. Gate live-tail behind `summary.isOngoing === true` **and** an explicit "follow tail" toggle, or replace it with the existing status/AMP WebSocket / a file-watch push. If a poll must remain, gate to ongoing sessions and back off (5–10 s, exponential when no growth).

### C2. `loadMore` vs live-tail tick race → duplicate appended lines + corrupted cursor
- **`useJsonlSession.ts:634-672` (loadMore) and `:760-796` (tick)** both do read-modify-write on the same `nextFromRef.current` and both `setLines(prev => [...prev, ...])`. `loadMore` guards `if (transcriptLoading) return` (`:636`); the tick does **not** check or set `transcriptLoading`. A 2 s tick firing during an in-flight `loadMore` (or vice-versa) makes both capture the same `from`, fetch the same range, append the same rows, and advance the cursor once → duplicate transcript lines + a `nextFromRef` that no longer reflects the true offset (subsequent `loadMore` skips/re-reads).
- **Fix:** Serialize all range reads through one in-flight guard (early-return the tick when `transcriptLoading`/an in-flight controller exists). Largely dissolved by fixing C1.

### C3. Live-tail fetch is never registered in `inFlightRef` and carries no AbortSignal → cross-session contamination on fast switch
- **`useJsonlSession.ts:773` (`fetchRange` with no signal), guarded only by an in-closure `cancelled` boolean (`:757,:774`); the session-switch reset effect aborts only `inFlightRef.current` (`:564-567`).** A tail fetch for the previous session that resolves in the gap before the tail effect's cleanup sets `cancelled` can `setLines(append)` previous-session rows into the freshly-reset transcript of the new session, and the un-aborted HTTP request keeps running.
- **Fix:** Give the tail fetch its own `AbortController` registered so the reset effect aborts it, **or** capture `const reqSid = selectedSessionId` before the fetch and `if (reqSid !== selectedSessionId) return` after. Largely dissolved by fixing C1.

### C4. Search "jump to match" scrolls to the wrong row — or silently nowhere — on any session with filtered metadata records
- **`ChatTranscript.tsx:334-342`** builds `offsets[]` by **array position** (`0..lines.length`); **`:406-414`** `scrollToLine(lineIndex)` reads `offsets[lineIndex]` using the **absolute file offset** (`match.line`, `SessionsTab.tsx:48,52`). Because `normalizeLine` drops metadata records from `lines` (`useJsonlSession.ts:609,654`) while `lineIndex` keeps the raw offset (docstring `:77-79`), `lineIndex ≠ array-position` whenever the session contains the common filtered types. ✓ VERIFIED (filter + absolute-offset assignment confirmed in source).
- Consequence: jump-to-match scrolls to the offset of a *different* row, or — when `lineIndex ≥ offsets.length` — hits the bounds check (`:409`) and does nothing. The highlight ring still marks the correct bubble (value compare), so the bug presents as "counter says 3/12, correct bubble is highlighted if already visible, but the viewport won't scroll to off-screen matches." Search navigation is effectively broken for real sessions.
- **Fix:** Translate `lineIndex → array-position` at the boundary (a `Map<lineIndex, arrayPos>` or `lines.findIndex(l => l.lineIndex === target)`) before indexing `offsets`. Add a unit test: load a session whose first records are filtered metadata, assert a match scrolls to the right pixel-top.

### C5. Mobile context-breakdown drawer claims `aria-modal="true"` but has no Escape, focus trap, return-focus, or body-scroll-lock
- **`ContextBreakdownPanel.tsx:721-755` (drawer), `:729-731` (`role="dialog" aria-modal="true"`); the file's only listener is the `matchMedia` one (`:88`) — no `Escape`, no `focus()`, no focus trap.** ✓ VERIFIED (report 03 grepped the file). Keyboard users can't dismiss it; opening leaves focus behind the backdrop; Tab escapes the "modal" into the dimmed page; closing loses focus; the page still scrolls behind it.
- This is both a WCAG/APG failure and a **mobile-parity** failure — on tablet/phone the drawer is the *only* way to reach the context panel, and there it's partly unusable by keyboard/AT.
- **Fix:** A `useModalDialog` effect that on open focuses the dialog/close button, traps Tab, closes on `Escape`, locks `body` scroll, and restores focus to the trigger on close. Add `aria-expanded`/`aria-controls` to the toggle.

---

## MAJOR (selected — full list in the per-component files)

**Responsive / mobile parity (theme C):**
- **Drawer toggle anchored to an uncontrolled ancestor.** `ContextBreakdownPanel.tsx:712-720` positions the mobile toggle `absolute top-2 right-2`, but neither the `SessionsTab` root (`:60`, no `relative`) nor the `app/page.tsx` mount wrapper is positioned → the toggle resolves against some higher uncontrolled ancestor and can land off the Sessions pane. On `<lg` it's the only way to reach the context panel. **Fix:** add `relative` to `SessionsTab.tsx:60`.
- **Mobile session pills truncate `displayName` to 8 chars with no `title`/`aria-label`** (`SessionsTab.tsx:99`) — UUID-derived names share long prefixes → indistinguishable sessions; desktop rows carry full `title` + `aria-label` + size/mtime/msg-count (`SessionList.tsx:98,107,110-116`), all dropped on mobile.
- **List errors masked as "No sessions" on mobile.** The mobile pill scroller (`SessionsTab.tsx:81-84`) has only "Loading…"/"No sessions" branches — a list-load failure shows "No sessions" (fail-fast violation); desktop surfaces it (`SessionList.tsx:79-83`) but the desktop list is `hidden md:flex`.
- **Desktop list features lost <md:** refresh button + per-session metadata exist only in `SessionList`; the phone pill scroller has neither.

**Accessibility (theme D):**
- **No focus management/announcement on match-jump** (`ChatTranscript.tsx:403-414`) — scrolls but never moves focus or announces "match X of N"; current match distinguished by color/outline only.
- **Color-only match highlight** — `.aim-match` is a 25%-opacity amber background only (`sessions-browser.css:34-38`); `.aim-bubble-copy-btn` has no `:focus-visible` rule (every other control does).
- **Wrong list selection semantics** — `SessionList` uses `aria-pressed` (toggle) instead of `role=listbox`/`option`/`aria-selected` or `aria-current`; mobile pills expose no selection ARIA; no arrow-key navigation.
- **`role="feed"` never sets `aria-busy` during load; "Loading more…" not in a live region** (`ChatTranscript.tsx:485-494,597-601`) — pagination is silent to AT (consider downgrading to `role="log"`).
- **Pillar proportion not exposed to AT** (`ContextBreakdownPanel.tsx:242-256`) — bars expose `%` in `aria-label`, the pillar conveys share only via pixel height; add `seg.pct` to the segment `aria-label` (one-liner).

**Data-viz honesty + stale data (theme E, ContextBreakdownPanel):**
- **`cacheRead` tokens silently dropped** from every bucket/total/view (field exists at `types/sessions-browser.ts:112`) → parts don't reconcile to the whole; "free space" looks bigger than it is.
- **Bucket-sum vs API `total` disagree** with no on-screen denominator label; bars use "% of model limit", pillar uses "% of buckets" — same bucket shows different % across views.
- **`aria-valuenow` can exceed `aria-valuemax={100}`** (`:182-187`) — visual fill is clamped, ARIA value is not.
- **Stale breakdown shown with no spinner on refetch** (`:610` `if (loading && !breakdown)`) → previous session's numbers persist with no "refreshing" signal; **drill-down state not reset on session change** (`:686`, no reset effect) → session A's drill-down shown under session B.
- **`renderBody` switch has no exhaustiveness guard** (`:373-451`) — a future 10th bucket renders a silent blank; add a `never` default.
- **`useIsCompactLayout` (matchMedia max-width:1023) vs Tailwind `lg:` (min-width:1024) double-gate the same content** (`:81-92,694,712`) + SSR defaults `compact=false` → wrong first paint / hydration-mismatch risk on small screens.

**Hook (useJsonlSession, beyond the CRITICALs):**
- `loadMore` overwrites `inFlightRef.current` and never clears it (`:644-645`) → the single abort handle isn't reliable.
- Live-tail errors swallowed `catch { /* best-effort */ }` (`:793-795`) → a `binary_missing`/deleted-file failure leaves the UI looking "live" forever (fail-fast violation).
- Search effect resolves path from a raw ref with no `listLoading` guard (`:830-869,844-845`) → re-introduces the SCEN-027 BUG-001 URL-direct-selection 404 race that the transcript/breakdown effects were hardened against.
- List `.then` lacks the `ctrl.signal.aborted` check every other fetch has (`:496`) → a fast agent switch can briefly show the previous agent's list.

**Transcript (ChatTranscript):**
- `offsets[]` O(n) rebuild on every `measuredVersion` bump during momentum scroll (`:334-342,281,309`) → layout-thrash on long files (the "10k without jank" docstring claim); `measuredRowHeightsRef`/`wrapperRefs` never evict.
- `onNearBottom` fires per scroll tick with no in-component `loadingMore` guard (`:366-378`) → relies entirely on the parent to dedupe.
- No "end of transcript" affordance and pagination error has no retry control (`:597-606`).
- Horizontal overflow of long code lines is bet on descendant wrapping discipline with no `overflow-x` clamp on the scroll container (`:492,525-543`).

---

## MINOR + NIT (condensed)

~38 MINOR + ~25 NIT across the five reports — not reproduced here in full; see the per-component files. Recurring patterns worth a sweep:

- **Truncation without a touch-reachable affordance:** mobile pills (8 ch), `toolUseId.slice(0,12)`, `toolName` `truncate` with **no `title`** (`ToolUseRow.tsx:88`), `modelId`.
- **Color/precision honesty:** `0.0%` shown for nonzero buckets; rounded `1.5K`/`2.00M` presented as exact (no `~`/tooltip with the real integer); `formatDelta` 5%-tolerance ✓ hides a 10k-token drift; tiny pillar segments floored to `minHeight:6` distort proportion.
- **Single-source-of-truth smells:** path resolved 4 different ways in the hook; Δ-tone color ternary duplicated ×3; empty-state sentence hardcoded twice; `formatTimestamp` duplicated in MessageBubble + ToolUseRow; magic widths (180/200/280 px) in two files.
- **Perf:** no `React.memo` on MessageBubble/ToolUseRow (hot virtualized rows); `onToggle` zero-arg forces a fresh closure per row (defeats future memo); copy-`setTimeout` not cleared on unmount.
- **Dead/contradictory:** duplicate `.aim-msg-tokens` CSS block; `void explicitBreaks`; `hover:saturate-125` (non-default Tailwind, no-op); `HighlightedMatch`/`SessionDataState` dead types; `setQuery` redundant wrapper.
- **Touch targets** below 44 px on mobile pills + search nav buttons.
- **No `prefers-reduced-motion`** on smooth-scroll / key-nav.
- **Stale match highlight** for the 250 ms debounce window (counter shows old query's N/M).

---

## No-nested-scrollbars assessment (rule compliance)

All inner scrollers were checked against the project rule. **No violations** — each is a fixed-viewport application pane (the rule's stated exception), and each correctly uses `overscrollBehavior: contain`:
- Transcript scroll region (`ChatTranscript.tsx:492`) — single legitimate scroll axis.
- Expanded tool payload `max-h-[280px] overflow-y-auto` (`ToolUseRow.tsx:105-107`) — required for virtualizer row geometry.
- Breakdown drill-down `overflow-y-auto` (`ContextBreakdownPanel.tsx:470`) and the 280 px sidebar.

UX note (not violations): the 280 px tool-payload cap and drill-down scroller "steal" scroll inertia from a large payload; consider expand-in-place (the virtualizer already remeasures via ResizeObserver).

---

## Recommended next steps

1. **Fix theme A (polling) first** — removing/gating the 2 s live-tail `setInterval` (C1) dissolves C2 and C3 and the swallowed-tail-error MAJOR in one change. Highest value-to-effort.
2. **Fix C4 (scroll-to-match)** — a `lineIndex → array-position` map; small, self-contained, restores the core search feature. Add the regression test.
3. **Fix C5 + the drawer-toggle MAJOR together** — one `useModalDialog` hook + `relative` on the SessionsTab root makes the context panel correct and reachable on mobile.
4. **Mobile-parity sweep** (theme C) and **a11y sweep** (theme D) as batched follow-ups.
5. **Live rendered pass (recommended):** drive the running app (it's up, auth-gated) to an agent's Sessions tab; screenshot light/dark × desktop/tablet/phone; exercise search-jump, pin, drawer, pagination; capture console/network. This validates C4/C5 visually and surfaces rendered-only polish issues this static pass cannot see.

**Per-component raw findings (full detail, same dir):**
`*-01-useJsonlSession.md` · `*-02-chattranscript-css.md` · `*-03-contextbreakdown.md` · `*-04-messagebubble-tooluse.md` · `*-05-orchestrator-list-search.md`
