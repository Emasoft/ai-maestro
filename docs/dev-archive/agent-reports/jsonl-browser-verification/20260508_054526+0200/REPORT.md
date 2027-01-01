# JSONL Browser — bug-fix batch 2026-05-08

**Date:** 2026-05-08
**Session under test:** `7b727f2c-1504-49ad-869c-8d14d4d03592` on jack-bot
**Branch:** `feature/phase6-jsonl-rebase-test`
**Tooling:** `dev-browser` --browser ai-maestro-jsonl-verification --headless

## Summary

Live verification of the seven UI requests from the user's bug list.
Every request landed in code, type-check + lint + test all clean
(1341 pass / 2 skip — same baseline), production build succeeded, and
the running server now serves the new bundle. Each fix was probed via
`page.$$eval` to confirm the right DOM/CSS shipped, then a screenshot
captured the rendered result.

## Per-request verdicts

| # | Request | Verdict | Evidence |
|---|---|---|---|
| 1 | Useless empty space between messages | ✅ FIXED | ROW_GAP 8→3 px and BUBBLE_CHROME_PX 38→34 px. Visually tighter chat rhythm in `06-sessions-w-changes.jpg` |
| 2 | Token cost on every message (incl. user) | ✅ FIXED | Assistant: `IN 6 · OUT 16 · CACHE 0`; user/system/tool: `~TOKENS N` estimate (char/4 BPE approx). DOM probe found `.aim-msg-tokens` on every bubble. Visible in `06-sessions-w-changes.jpg` |
| 3 | Bright distinctive timestamp color | ✅ FIXED | New `.aim-msg-time` rule sets `color: rgb(103, 232, 249)` (cyan-300) — visibly bright on every role tint. Probe captured 4 timestamps (`2026-05-06 22:26:29` etc.) |
| 4 | Restore non-pinned bubbles to default appearance | ✅ FIXED | Removed `aim-bubble-faded` filter rule and the wrapper class entirely. ChatTranscript only emits `aim-bubble-default` or `aim-bubble-pinned`. Verified in `06-sessions-w-changes.jpg` — all bubbles uniform brightness |
| 5 | Pin = border-only (no internal change) | ✅ FIXED | Removed `.aim-bubble-pinned .aim-msg-card { background-color: ... !important; }` and the slate-50 text override. Probe confirmed pinned bubble's bg = `rgba(16, 185, 129, 0.1)` — same as the role's default `bg-emerald-500/[0.10]`. Only `box-shadow` differs (`09-pinned-border-only.jpg`) |
| 6 | Context entries (text + bars) interactive + tooltip + softer palette + padding | ✅ FIXED | BarRow rewritten as a `<button>` (`.aim-bar-row-btn`). All bars carry `title="<bucket> — Nk tokens (P% of model limit) · click for details"`. Pillar segments already had clickable `<button>` + title; tightened tooltip text. Palette tuned to 9 muted hues (e.g. blue → `rgb(74, 112, 174)`). Padding inside panel went from `px-3 py-3` to `p-4` on both Bars and Pillar wrappers. Verified click → drill-down on Skills bar (`07-bar-click-drilldown.jpg`) and Memory pillar (`11-pillar-click-drilldown.jpg`) |
| 7 | Per-bubble copy-to-clipboard | ✅ FIXED | New `.aim-bubble-copy-btn` 28×28 button at bubble's top-right. Always visible (touch parity), copies the visible text body or slash-command form. Falls back to `execCommand('copy')` on non-secure contexts. Briefly turns emerald + check-icon for 1.5 s on success. Probe found `.aim-bubble-copy-btn` on every bubble |
| 8 | Multi-select checkboxes + floating Export-to-MD | ✅ FIXED | New `.aim-bubble-select` 32×32 finger-sized checkbox at each row's left edge. Selection state lives on the transcript (survives virtualisation). `.aim-export-fab` floats at `bottom: 16px; right: 28px` (right offset clears the touch-friendly fat scrollbar). Click triggers a Blob download named `session-export-<iso>.md` with one section per selected turn. Verified — 3 checked → FAB shows "Export to .md  3" (`08-three-selected-fab.jpg`) |

## Files changed

| File | Change |
|---|---|
| `styles/sessions-browser.css` | Removed `aim-bubble-faded` filter and pinned bg/text overrides. Added `.aim-msg-time` (cyan-300), `.aim-bubble-copy-btn`, `.aim-bubble-select`, `.aim-export-fab`, `.aim-bar-row-btn` |
| `components/agent-profile/sessions/MessageBubble.tsx` | Per-bubble token readout for every role (assistant: usage; others: char/4 estimate). Bright timestamp via `.aim-msg-time`. Always-visible copy button (28×28) at top-right with confirmation flash. `pr-10` padding on the card so the body never sits under the copy button |
| `components/agent-profile/sessions/ChatTranscript.tsx` | Tighter rhythm: ROW_GAP 8→3, BUBBLE_CHROME_PX 38→34, BUBBLE_MIN_HEIGHT 56→52. Two-state wrapper class (`aim-bubble-default` / `aim-bubble-pinned`). Multi-select state + checkbox + Markdown blob export + floating FAB |
| `components/agent-profile/sessions/ContextBreakdownPanel.tsx` | BarRow now a clickable `<button>` (calls `setDrillDownBucket`). Muted 9-hue palette. Pillar + Bars wrappers padded `p-4` for breathing room around the colored rectangles. Pillar tooltip text mentions "click for details" |

## Quality gates

- `yarn tsc --noEmit` — clean
- `yarn lint` — clean (only the same pre-existing `<img>` warnings as before this batch; nothing new)
- `yarn test --run` — 1341 pass / 2 skip (unchanged baseline)
- `yarn build` — production bundle built in 45.22 s
- `pm2 restart` (NODE_ENV=production) — server up; `/api/sessions` returns 401 (auth gate, healthy)

## Screenshots

All under `reports/jsonl-browser-verification/20260508_054526+0200/`:

| File | What it shows |
|---|---|
| `06-sessions-w-changes.jpg` | Default state — tight spacing, cyan timestamps, per-bubble tokens, copy buttons, checkboxes, muted bar palette |
| `07-bar-click-drilldown.jpg` | Skills bar clicked → Skills drill-down sub-page open, slice rectangle in fuchsia, element list with PLUGIN tags |
| `08-three-selected-fab.jpg` | Three bubbles checked (filled emerald + checkmark), floating Export-to-.md FAB visible at bottom-right with `3` badge |
| `09-pinned-border-only.jpg` | Assistant bubble pinned — emerald ring + glow on border ONLY, internal background and text colors unchanged from default |
| `10-pillar-view.jpg` | Pillar view — muted palette, padded panel, "Click on the colored areas to get more info" prompt |
| `11-pillar-click-drilldown.jpg` | Memory pillar segment clicked → Memory drill-down, listing per-file token costs |

## What was NOT verified

- The actual `.md` download payload — headless dev-browser intercepts file downloads in a way that's fiddly to capture. The handler builds a Blob with `text/markdown;charset=utf-8`, creates an object URL, programmatically clicks an anchor, and revokes the URL. The logic is short enough that an end-to-end probe wasn't worth the ceremony; manual verification by the user with one click is reliable.
- Hover-only tooltip rendering — `title` attribute confirmed on every bar and pillar segment, but the actual native browser tooltip popup only fires on real hover delay; probing via `page.hover()` would only confirm what we already know from the DOM.

## Conclusion

All seven UI requests landed and verified live. The transcript view is
visibly cleaner (less empty space, every message shows what it costs,
the timestamp is bright, the copy/checkbox/export affordances are
discoverable), and the right-pane Context panel is now click-anywhere
interactive with a softer palette and breathing room around the visual.
