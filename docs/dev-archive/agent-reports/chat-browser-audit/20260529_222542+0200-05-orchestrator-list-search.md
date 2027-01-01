# Chat-History Browser Audit — Part 05: SessionsTab orchestrator + SessionList + SessionSearchBar

**Scope (read in full, RAW lines verified):**
- `components/agent-profile/SessionsTab.tsx` (157 lines)
- `components/agent-profile/sessions/SessionList.tsx` (126 lines)
- `components/agent-profile/sessions/SessionSearchBar.tsx` (125 lines)

**Cross-referenced for verification (read-only, out of scope):** `useJsonlSession.ts` (search/match/debounce/list-load logic), `ContextBreakdownPanel.tsx` (drawer toggle ownership + 1024px breakpoint), `app/page.tsx:1017-1022` (SessionsTab mount wrapper).

**One-line summary:** 12 findings — the worst is the mobile-drawer toggle being positioned `absolute top-2 right-2` from a component (`ContextBreakdownPanel`) that lives OUTSIDE any positioned ancestor SessionsTab controls (MAJOR layout-correctness bug), plus a hard mobile-parity gap (8-char truncated pills with no tooltip), several a11y gaps (no `aria-current`/`role=listbox` semantics, prev/next/clear not in the input's `aria-describedby`, search counter not associated with the input), and copy/state-state inconsistencies. The audit also REFUTES the prompt's suspected `[api.matchIndex, api.matches]` redundant-scroll bug — `matches` is `useState`-backed and reference-stable across live-tail polls, so the effect does NOT misfire.

---

## CRITICAL

_None._ No data-loss, no security, no crash-class defect found in these three files.

---

## MAJOR

### [MAJOR] Mobile drawer-toggle button is positioned against an uncontrolled ancestor — can land in the wrong place
- **Where:** `ContextBreakdownPanel.tsx:712-720` renders the mobile toggle as `className="absolute top-2 right-2 z-20 …"`. That component is mounted as a **sibling** of SessionsTab's center pane (`SessionsTab.tsx:150`), as a **direct child of the SessionsTab root** at `SessionsTab.tsx:58-63`. ✓ VERIFIED: the SessionsTab root div is `className="flex h-full min-h-0 w-full bg-gray-950"` (`SessionsTab.tsx:60`) — it has **no `relative`**. ✓ VERIFIED: the only `relative` container is the *center* pane (`SessionsTab.tsx:78`), and the panel is NOT inside it. ✓ VERIFIED: the SessionsTab mount wrapper in `app/page.tsx:1019` is `flex-1 min-h-0 flex` — also **not `relative`**.
- **What:** An `absolute` element resolves against the nearest *positioned* ancestor. Since neither the SessionsTab root nor its `page.tsx` wrapper is positioned, the toggle anchors to whatever positioned element exists higher up the tree in `page.tsx` (uncontrolled by this subsystem). On `<lg` viewports (tablet+mobile) the "Open context breakdown" button is the ONLY way to reach the context panel — if it lands offset (e.g. against the page's main column origin instead of the Sessions pane's top-right), it overlaps the search bar / mobile pill scroller or sits in dead space.
- **Why it matters:** This is a feature-reachability bug on exactly the viewports where the panel is hidden by default. IRON mobile-parity rule: the context breakdown must be reachable on mobile; a mis-anchored toggle risks burying it.
- **Fix:** Add `relative` to the SessionsTab root (`SessionsTab.tsx:60` → `className="relative flex h-full min-h-0 w-full bg-gray-950"`). That makes the panel's `absolute top-2 right-2` resolve against the Sessions pane, which is the intended frame. (The desktop branch is `aside` flow-positioned so adding `relative` to the root is harmless there.)

### [MAJOR] Mobile session pills truncate `displayName` to 8 chars with NO tooltip/title — ambiguous, indistinguishable sessions
- **Where:** `SessionsTab.tsx:99` — `{s.displayName.slice(0, 8)}` inside the mobile `<button>` (lines 89-100). The button has no `title` and no `aria-label`.
- **What:** Claude session display names are derived from session UUIDs / file stems. The first 8 chars of two sessions can easily collide (e.g. `f47ac10b…` vs `f47ac11d…` both show `f47ac10b`/`f47ac11d` only if they differ in the first 8 — but UUID-derived names frequently share a long common prefix). The desktop `SessionList` correctly puts `title={s.displayName}` on the full name (`SessionList.tsx:107`) AND a full `aria-label` (`SessionList.tsx:98`). The mobile path drops BOTH.
- **Why it matters:** Mobile users (IRON: never drop features on mobile) get an ambiguous, un-disambiguatable picker — no hover tooltip, no screen-reader full name, no size/mtime/msg-count metadata that the desktop rows carry (`SessionList.tsx:110-116`). This is a real feature-parity regression vs desktop, not just cosmetic.
- **Fix:** Add `title={s.displayName}` and a descriptive `aria-label` (mirror `SessionList.tsx:98`) to the mobile pill button (`SessionsTab.tsx:89-98`). Consider showing the relative time or msg-count too, since the pill scroller is the *only* session metadata surface on mobile.

### [MAJOR] Session rows are buttons in a plain `<ul>` — no listbox/option semantics, selection not exposed as "current"
- **Where:** `SessionList.tsx:89-122` — `<ul className="divide-y …">` with `<li><button aria-pressed={isSelected}>`. The mobile pills (`SessionsTab.tsx:86-103`) have no selection ARIA at all.
- **What:** The list is a single-select collection ("which session am I viewing"). `aria-pressed` models an independent toggle (like a mute button), not single-selection-within-a-set. The correct pattern is `role="listbox"` on the container + `role="option"` + `aria-selected` on each row, OR `aria-current="true"` on the selected row of a navigation list. ✓ VERIFIED desktop uses `aria-pressed={isSelected}` (`SessionList.tsx:97`); ✓ VERIFIED mobile pills expose NO ARIA selection state (`SessionsTab.tsx:89-98`).
- **Why it matters:** A screen-reader user navigating the list hears every row as "pressed/not pressed" rather than "selected, 1 of N". Arrow-key navigation within a listbox (expected for a session picker) is not wired — only Tab between buttons works.
- **Fix:** Either (a) switch the desktop list to `role="listbox"`/`role="option"`/`aria-selected`, or (b) keep buttons but use `aria-current="true"` for the selected row instead of `aria-pressed`. Apply the same selected-state ARIA to the mobile pills (`SessionsTab.tsx`), which currently have none.

---

## MINOR

### [MINOR] Search counter (`N / M`) is `aria-live` but NOT associated with the input — SR users don't know what it counts
- **Where:** `SessionSearchBar.tsx:91-98` — the counter `<div aria-live="polite">{counter}</div>` is a sibling of the input, with no `aria-describedby`/`aria-controls` link from the input (`SessionSearchBar.tsx:57-79`).
- **What:** ✓ VERIFIED the counter region announces on change (good), but a screen-reader user focused on the input has no programmatic association telling them "this number is the match count for my query". The bare announcement `"3 / 12"` is contextless.
- **Why it matters:** A11y completeness — match navigation feedback should be tied to the search field.
- **Fix:** Give the counter `<div>` an `id` and add `aria-describedby={counterId}` to the input. Better: render the counter text into a visually-hidden polite region phrased as "match 3 of 12" rather than the glyph form `3 / 12`.

### [MINOR] `…` / `0 / 0` counter strings are visual glyphs that read poorly to screen readers
- **Where:** `SessionSearchBar.tsx:41-48` — `counter` is `'…'` while searching, `'0 / 0'` when no matches, `` `${(matchIndex ?? 0) + 1} / ${matchCount}` `` otherwise, and is rendered into the `aria-live` region (`SessionSearchBar.tsx:91-97`).
- **What:** ✓ VERIFIED an `aria-live="polite"` region announcing the literal character `…` (horizontal ellipsis) reads as "ellipsis" / "horizontal ellipsis" on most SRs; `0 / 0` reads "zero slash zero". Neither conveys "searching" or "no matches".
- **Why it matters:** The live announcements are the a11y feedback channel for search; they emit jargon glyphs.
- **Fix:** Decouple the visual glyph from the announced text. Keep `…`/`N / M` visually, but feed a human phrase ("Searching…", "No matches", "Match 3 of 12") to a separate sr-only live region.

### [MINOR] Prev/Next/Clear keyboard shortcuts only work while the INPUT is focused; no global handler
- **Where:** `SessionSearchBar.tsx:67-78` — `onKeyDown` is on the `<input>`. Enter=next, Shift+Enter=prev, Esc=clear. ✓ VERIFIED these only fire when the input element itself has focus.
- **What:** After clicking a Prev/Next button (`SessionSearchBar.tsx:99-116`), focus moves to the button, so Enter then re-triggers the *button's* default (re-running prev/next via click) rather than the input's keymap — acceptable — but Esc-to-clear no longer works, and Enter-to-advance from anywhere in the transcript pane is impossible. This is a UX nicety gap, not a bug.
- **Why it matters:** Common find-in-page UX is "type query, then Enter repeatedly to cycle matches without re-focusing the field". Here the user must keep the input focused.
- **Fix:** Optional — lift the Enter/Shift+Enter/Esc handling to a `keydown` listener scoped to the Sessions region (`SessionsTab.tsx:58-63`, which already has `role="region"`), guarded so it doesn't steal keys from other inputs.

### [MINOR] `showAgentEmptyState` does not cover "session selected but transcript is empty" or "list error" cases cleanly
- **Where:** `SessionsTab.tsx:55-56` — `showAgentEmptyState = !!agentId && !api.listLoading && !api.listError && api.sessions.length === 0 && !api.selectedSessionId`. The render tree at `SessionsTab.tsx:119-146` is a 3-way: empty-state → transcript (if `selectedSessionId`) → "Select a session" placeholder.
- **What:** ✓ VERIFIED the condition is correct for its stated purpose (list finished, empty, nothing selected). BUT two states fall through to ChatTranscript or the placeholder without dedicated handling here:
  1. **List error** (`api.listError` truthy) on a `<md` viewport: the desktop `SessionList` shows the error (`SessionList.tsx:79-83`), but the desktop list is `hidden md:flex` (`SessionsTab.tsx:65`). On mobile, the pill scroller (`SessionsTab.tsx:80-104`) shows only `'No sessions'` / `'Loading sessions…'` — it has **no error branch**, so a list-load failure on mobile silently shows "No sessions" as if the agent simply has none. ✗ This is a fail-fast violation on mobile (masks an error as an empty state).
  2. **Selected-but-empty transcript:** handled inside `ChatTranscript` (out of scope), so acceptable.
- **Why it matters:** (1) is the real defect — a network/permission failure on the list endpoint is indistinguishable from "no sessions" on mobile. Borderline MAJOR; kept MINOR because desktop surfaces it and the mobile fallback is a degraded-but-not-silent path... except it IS silent for errors.
- **Fix:** In the mobile pill scroller (`SessionsTab.tsx:81-84`), add an error branch: when `api.listError` is set, render the error text (red) instead of `'No sessions'`. Reuse the same copy as `SessionList.tsx:81`.

### [MINOR] Desktop session list permanently hidden `<md` and never returns — only the truncated pill scroller exists below 768px
- **Where:** `SessionsTab.tsx:65` — `className="w-[180px] sm:w-[200px] flex-shrink-0 hidden md:flex flex-col"`. ✓ VERIFIED the full `SessionList` (with size, msg-count, mtime, error state, refresh) is hidden on every viewport `<768px` and replaced by the metadata-poor pill scroller.
- **What:** Below `md`, users permanently lose: per-session size, message count, last-modified time, the list error state (see prior finding), and the refresh button (`SessionList.tsx:60-68` — the mobile path has no refresh control at all).
- **Why it matters:** IRON mobile-parity. The pill scroller is a reasonable *layout* adaptation but it strips genuine *features* (refresh, metadata, error surfacing). At minimum the refresh affordance and error state must exist on mobile.
- **Fix:** Add a refresh button to the mobile pill row (`SessionsTab.tsx:80`), surface metadata in the pill `title`/`aria-label` (see MAJOR pill finding), and surface list errors (see prior MINOR). Consider a collapsible full list on tablet (`md` is 768; tablet at 1024 already gets the full list, so the gap is phone-only).

### [MINOR] Stale match highlights persist for up to 250ms after each keystroke (no in-flight clear)
- **Where:** `useJsonlSession.ts:830-869` (debounce effect) feeding `SessionSearchBar` via `matchCount`/`matchIndex` (`SessionsTab.tsx:109-110`).
- **What:** ✓ VERIFIED: on a non-empty query change, the effect aborts the prior request and starts a 250ms timer (`useJsonlSession.ts:843-865`) but does **not** clear `matches`/`matchIndex` in the interim — they're only replaced when the new search resolves (`useJsonlSession.ts:853-854`). So between keystroke and resolution, the counter shows the OLD query's `N / M` and the transcript highlights the OLD matches, even though `searching` flips and the counter switches to `…` only after the debounce fires... actually the counter shows `…` only while `searching===true`, which is set inside the timer callback (`useJsonlSession.ts:848`), i.e. AFTER 250ms. ✓ VERIFIED `searching` is false during the 250ms window, so the counter displays the stale `prevMatchIndex+1 / prevCount` for the new query string.
- **Why it matters:** Brief but real: typing narrows the query while the counter/highlights still reflect the previous broader query for a quarter second per keystroke — visually misleading.
- **Fix:** (Lives in `useJsonlSession.ts`, out of strict file scope, but it's the search-UX defect the orchestrator surfaces.) On query change, set `searching=true` immediately (or clear `matches`/`matchIndex`) at the top of the effect before the timer, so the counter shows `…` for the whole debounce window rather than stale `N / M`.

---

## NIT

### [NIT] `[api.matchIndex, api.matches]` scroll effect — NOT the suspected redundant-scroll bug (REFUTED), but `matches` in deps is load-bearing and undocumented
- **Where:** `SessionsTab.tsx:44-49`.
- **What:** ✗ The prompt's hypothesis (that `api.matches` gets a fresh identity each render → redundant scrolls) is **REFUTED**. ✓ VERIFIED `matches` is `useState`-backed (`useJsonlSession.ts:822`) and the API object is `useMemo`'d over `matches` (`useJsonlSession.ts:896, 948`), so `api.matches` only changes reference when `setMatches` is called (search resolve/clear/error — `useJsonlSession.ts:837,853,859,891`). ✓ VERIFIED live-tail polling (`useJsonlSession.ts:760-796`) never calls `setMatches`, so appending transcript lines does NOT churn `matches`. The effect fires exactly when intended.
- **Why it's a NIT not a bug:** Correct behavior, but `matches` is in the dep array to handle "matchIndex stayed 0 but the match SET changed" (new search returns index 0 → must scroll). That intent is non-obvious; a future refactor could "simplify" the deps to `[api.matchIndex]` and break it.
- **Fix:** Add a one-line comment explaining why `api.matches` must stay in the deps (so the first match of a *new* search scrolls even when `matchIndex` is 0 both before and after).

### [NIT] Magic widths `180/200px` (list) and `280px` (panel) hardcoded, not tokenized
- **Where:** `SessionsTab.tsx:7-9` (doc comment says ≤200 / ≤280), `SessionsTab.tsx:65` (`w-[180px] sm:w-[200px]`), and the panel widths in `ContextBreakdownPanel.tsx:694,732` (`w-[280px]`).
- **What:** ✓ VERIFIED the list width (`SessionsTab.tsx:65`) and panel width (`ContextBreakdownPanel.tsx`) are independent literals. The doc comment in SessionsTab claims "≤200 px" / "≤280 px" but the actual list value is 180/200 responsive — the comment's "≤200" is right, just imprecise about the `sm` breakpoint.
- **Why:** Single-source-of-truth nicety; if the panel width changes, two files must stay in sync manually.
- **Fix:** Optional — extract to CSS vars in `styles/sessions-browser.css` (already imported at `SessionsTab.tsx:24`) or Tailwind theme tokens.

### [NIT] Mobile pill scroller `text-[10px]` + `px-2 py-1` touch targets are below the 44px minimum
- **Where:** `SessionsTab.tsx:93` — pill buttons are `px-2 py-1 text-[10px]`. The Prev/Next/Clear buttons in the search bar are `p-1` / `p-0.5` (`SessionSearchBar.tsx:85,104,113`) with `w-3 h-3` icons.
- **What:** ✓ VERIFIED these compute to well under the 44×44 CSS-px WCAG 2.5.5 / Apple HIG touch-target minimum. On `device: smartphone` scenarios these are hard to tap accurately.
- **Why:** Touch accessibility on the mobile viewport this subsystem explicitly supports.
- **Fix:** Bump mobile interactive controls to ≥44px hit area (padding or `min-h`/`min-w`), at least on the `md:hidden` pill path and the search-bar nav buttons.

### [NIT] Copy: empty-state text duplicated verbatim in two places, and "msgs"/"? msgs" is cryptic
- **Where:** Empty copy "This agent hasn't started a Claude conversation." appears in `SessionsTab.tsx:124` AND `SessionList.tsx:86`. The msg-count renders `? msgs` when `messageCount === null` (`SessionList.tsx:113`).
- **What:** ✓ VERIFIED the identical sentence is hardcoded twice (drift risk if reworded). ✓ VERIFIED `? msgs` (a literal question mark) is shown for "count not yet computed" — cryptic; a user can't tell if it's an error, zero, or pending.
- **Why:** Minor copy/maintainability.
- **Fix:** Hoist the empty-state sentence to a shared constant. Replace `? msgs` with `— msgs` or a tooltip "message count pending" for clarity.

---

## Cross-cutting notes (verified, not separate findings)

- ✓ **Search input label:** present and correct — `<label htmlFor={inputId} className="sr-only">` (`SessionSearchBar.tsx:52-54`) plus redundant `aria-label` on the input (`SessionSearchBar.tsx:64`). Good. (Minor redundancy: both a visible-to-AT `<label>` AND an `aria-label` — the `aria-label` wins and the `<label>` is ignored by most AT. Harmless.)
- ✓ **Prev/Next/Clear are real `<button type="button">` with `aria-label`s** (`SessionSearchBar.tsx:99-116, 80-88`). Correctly `disabled` when `disabled || matchCount === 0`. Good.
- ✓ **Search error surfaced** with `role="alert"` + `title` + `truncate max-w-[180px]` (`SessionSearchBar.tsx:118-122`). The `max-w-[180px]` is a deliberate magic width but acceptable (full text in `title`).
- ✓ **Refresh button** has both `aria-label` and `title` and a spin state (`SessionList.tsx:60-68`). Good. (Desktop only — see mobile-parity MINOR.)
- ✓ **List loading/empty/error are three distinct branches** in `SessionList` (`SessionList.tsx:76-88`) — fail-fast correct on desktop. (The mobile pill path collapses error into empty — see the MINOR.)
- ✓ **`disabled` placeholder swap** ("Select a session to search" vs "Search this session…") is correct (`SessionSearchBar.tsx:62`).
- ✓ **Debounce is 250ms** in `useJsonlSession.ts:865` — the SessionSearchBar header comment (`SessionSearchBar.tsx:6`) is accurate. The comment correctly states debounce is owned by the hook, not the presentational component.
