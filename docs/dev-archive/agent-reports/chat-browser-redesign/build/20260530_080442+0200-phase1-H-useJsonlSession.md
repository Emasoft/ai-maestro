# Phase 1 (data-layer correctness) — build report: `useJsonlSession.ts`

**Agent:** Phase 1 build agent H (TRDD-1657a5f4)
**Owned file:** `components/agent-profile/sessions/useJsonlSession.ts` (was 956 LOC)
**Also edited (additive, permitted — `TranscriptLine` lives here, not in a forbidden file):** `types/sessions-browser.ts`
**Test coverage added:** `tests/unit/useJsonlSession.test.ts`
**Verification:** `npx tsc --noEmit` → 0 errors (project-wide). `npx eslint --quiet` (all 3 files) → 0. `npx vitest run tests/unit` → 190/190 pass (76 in the hook test file; 43 of those are new this pass).

---

## Concern 1 — Live-tail C1/C2/C3 (gate the poll, kill the race, kill cross-session contamination)

### C1 — unconditional 2 s `setInterval` removed; poll now gated
- Hoisted `LIVE_TAIL_INTERVAL_MS` to a module constant; added `TAIL_MAX_TRANSIENT_FAILURES` + `isTerminalTailError()`.
- Added `isOngoing` (derived from `SessionSummary.isOngoing`) and a `followTail` toggle that **DEFAULTS OFF** and **resets to OFF on every session switch**.
- The live-tail effect now early-returns `if (!isOngoing || !followTail)` → **installs no interval at all** for closed or unfollowed sessions. A genuinely-live, *followed* session still updates.
- `followTail` / `setFollowTail` / `isOngoing` / `tailError` are exposed on the hook API for the Phase-3 UI to wire a "follow tail" control. **Wiring the toggle into a component is a residual risk** (those components are not owned by this agent).

### C2 — loadMore-vs-tail duplicate-append / cursor-corruption race eliminated
- Both `loadMore` (user scroll) and the tail tick now route through ONE shared `appendRange(isTail)` callback.
- `appendRange` opens with a single-flight guard `if (inFlightRef.current) return false` — only one range read (initial-load, loadMore, OR tail) may be in flight, so `nextFromRef`/`lastTsMsRef` are never read-modify-written concurrently. Duplicate appends and the once-advancing cursor are gone.

### C3 — cross-session contamination on fast switch eliminated
- The tail fetch now goes through `appendRange`, which (a) registers its `AbortController` in the shared `inFlightRef` (so the session-switch reset effect aborts it), AND (b) after the await checks `if (ctrl.signal.aborted || selectedSessionIdRef.current !== sid) return false` (double guard: aborted OR active-session-changed). A stale resolve can no longer `setLines(append)` into a freshly-selected session.
- Added `selectedSessionIdRef` (synchronous mirror of `selectedSessionId`) for the post-await sid compare.

### Tail fail-fast (was `catch { /* swallow */ }`)
- Tail errors are now CLASSIFIED: terminal (`binary_missing`) → surface into new `tailError` + stop the loop; transient → retry next tick, stop+surface after `TAIL_MAX_TRANSIENT_FAILURES` consecutive failures. No more silent "looks live forever" on a broken backend.
- Aborts are swallowed cleanly inside `appendRange` (a `catch` that `return false` when `ctrl.signal.aborted`, re-throws genuine errors) so a session switch never surfaces a phantom `transcriptError`/`tailError`.

### MAJOR fixed in passing — `inFlightRef` controller leak
- Every range path (initial-load + `appendRange`) now clears `inFlightRef` in `finally` **only if it still owns the slot** (`if (inFlightRef.current === ctrl) inFlightRef.current = null`), so a later read that clobbered the slot is never wrongly nulled and the abort handle stays reliable.

### DERIVED fix — EOF no longer keyed on the messageCount hint
- Gating the tail removed the old "the 2 s poll eventually backfills" safety net. The pre-existing MINOR (the `from >= totalLines` short-circuit compared a raw line offset against a possibly-`messageCount` value) would then have wedged `loadMore` before a file's tail loaded.
- Introduced `endReachedRef` — the AUTHORITATIVE EOF flag, set ONLY when a range read returns `< pageSize` raw rows (and cleared when a full page arrives, e.g. an ongoing file grew). `loadMore`'s short-circuit is now `if (!isTail && endReachedRef.current) return false`. `totalLines` remains a display value seeded from `messageCount`, never the cursor bound.

## Concern 2 — Scroll-to-match C4 (lineIndex → array-position mapping)
- Added exported pure helper `lineIndexToArrayPos(lines, lineIndex)` (binary search, O(log n)): exact offset → array pos; offset of a FILTERED record → nearest visible row at-or-before; target before all loaded lines → 0; empty list → -1 sentinel.
- The actual call site is `SessionsTab.tsx:48` (`transcriptRef.current?.scrollToLine(match.line)` where `match.line` is the RAW offset) feeding `ChatTranscript.scrollToLine`, which indexes `offsets[]` by array position. **That wiring change (`scrollToLine(lineIndexToArrayPos(api.lines, match.line))`) is a residual risk — `SessionsTab.tsx`/`ChatTranscript.tsx` are not owned by this agent.** The tested helper is ready for a one-line wire-up.

## Concern 3 — Thinking extraction (was dropping reasoning)
- `extractText` now skips `thinking`/`redacted_thinking` blocks (reasoning must not leak into the bubble body; tool_use handling untouched).
- New `extractThinking()` pulls `block.thinking` (reasoning lives there, NOT `block.text`) into `thinkingText`, and counts `redacted_thinking` blocks into `redactedThinkingCount` (render layer shows a "[redacted reasoning ×N]" marker). Both surfaced on `TranscriptLine`; undefined when none.

## Concern 4 — HIDDEN_RECORD_TYPES (stale vs ~28 new 2.1.142+ types)
- Set extended with hook family (`hook_success`, `hook_additional_context`, `hook_non_blocking_error`, `hook_cancelled`), task/queue/mode plumbing (`queue-operation`, `queued_command`, `task_reminder`, `task_status`, `mode`), tool/skill/agent discovery (`tool_reference`, `skill_listing`, `invoked_skills`, `deferred_tools_delta`, `mcp_instructions_delta`, `command_permissions`, `compact_file_reference`), file-edit side records (`file`, `create`, `update`, `edited_text_file`), telemetry (`date_change`, `diagnostics`), and error envelopes (`error`, `authentication_error`, `overloaded_error`).
- Classification documented in the Set's docstring: RENDER (user/assistant) / DEDICATED-EVENT future (error envelopes + `compact_boundary` system-subtype, HIDDEN until that channel exists) / HIDE (everything else). `compact_boundary` is a `system` subtype already caught by the empty-text heuristic — not added as a top-level type.

## Concern 5 — per-event `tsMs`
- Added `parseTsMs()` (ISO → epoch ms; returns null, never NaN, on absent/unparseable).
- `normalizeLine(raw, lineIndex, prevTsMs=0)` now sets `tsMs = parsed ?? prevTsMs` (carry-forward; never throws). Added `normalizeLines(rawLines, fromOffset, seedTsMs=0)` to thread the carry-forward across a batch AND across page boundaries (`lastTsMsRef` seeds the next page). All three fetch paths use `normalizeLines`. `tsMs` is a required field on `TranscriptLine` (only constructor is `normalizeLine`; project tsc = 0 errors confirms no other literal site).

---

## Tests added (43 new, all pass)
- `lineIndexToArrayPos`: exact / filtered-gap / before-all / past-window-clamp / empty / C4-regression.
- thinking: capture-from-`thinking`, multi-block join, redacted count, plain-text undefined, tool_use intact.
- tsMs: ISO parse, prev fallback, 0 fallback, never-NaN.
- `normalizeLines`: absolute offsets + metadata drop, intra-batch carry-forward, prior-page seed.
- HIDDEN_RECORD_TYPES: all 25 new noise types return null.

## Residual risks
1. **C4 wiring** — `SessionsTab.tsx:48` must call `scrollToLine(lineIndexToArrayPos(api.lines, match.line))`; not owned here. Until wired, jump-to-match still scrolls to the wrong row on sessions with filtered metadata.
2. **follow-tail UI** — `followTail`/`isOngoing`/`tailError` are exposed but no component renders a toggle yet; until wired, live sessions never auto-tail (intended default-off behaviour, but the user has no UI to opt in).
3. **Search path-resolution MAJOR** (audit) — the search effect resolves path from a raw ref with no `listLoading` guard (SCEN-027 BUG-001 re-introduction). OUT of this agent's 5 concerns; left untouched to avoid scope creep.
4. **`thinkingText`/`redactedThinkingCount` not yet rendered** — `MessageBubble.tsx` (not owned) must add a collapsed reasoning section; until then the data is captured but invisible.
5. **Extreme edge**: a genuine (non-abort) HTTP error arriving exactly during a session switch could set `transcriptError` for the now-stale session (pre-existing class of issue; dominant abort path fully handled).
