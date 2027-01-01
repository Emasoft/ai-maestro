# Phase 2 Tailwind migration — ContextBreakdownPanel.tsx

**File:** `components/agent-profile/sessions/ContextBreakdownPanel.tsx`
**Worktree:** `~/ai-maestro/.claude/worktrees/chat-history-redesign`
**Mapping authority:** IN-4 (`reports/chat-browser-redesign/20260529_234137+0200-IN-4-styling-conventions.md`)
**Date:** 2026-05-30 08:26 +0200
**Verdict:** DONE — zero `aim-*` classes remain; tsc exit 0; eslint clean.

---

## aim-* classes migrated (3 in this file)

Only 3 `aim-*` classes appeared in this file (IN-4 §3 expected "zero except the
two bar hooks" but the live file also used `aim-bar-row-btn`). All 3 migrated to
Tailwind utilities with exact-parity values read from the CSS source
(`styles/sessions-browser.css`).

| aim-class | line | CSS source | Tailwind replacement | parity note |
|---|---|---|---|---|
| `aim-bar-row-btn` (+`:hover`,`:focus-visible`) | 161 | css L352-369: `display:block; width:100%; text-align:left; padding:4px 6px; margin:-2px -6px; border-radius:6px; background:transparent; transition:background-color 120ms ease-out; cursor:pointer` + hover `bg rgba(255,255,255,.04)` + focus-visible `outline:2px solid rgba(16,185,129,.7); outline-offset:-1px` | `block w-full text-left py-1 px-1.5 -my-0.5 -mx-1.5 rounded-md bg-transparent cursor-pointer transition-colors duration-[120ms] ease-out hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500/70 focus-visible:[outline-offset:-1px]` | 4px→py-1, 6px→px-1.5, -2px→-my-0.5, -6px→-mx-1.5, 6px radius→rounded-md. focus pattern matches IN-4 #5 verbatim; added `focus-visible:outline` so `outline-style:solid` renders (matches CSS `solid`). |
| `aim-ctx-bar-track` | 181 | css L47-52: `bg rgba(55,65,81,.4); radius:9999px; height:6px; overflow:hidden` | `h-1.5 rounded-full bg-gray-700/40 overflow-hidden` | exact — matches IN-4 #3 verbatim |
| `aim-ctx-bar-fill` | 190 | css L53-57: `height:100%; border-radius:inherit; transition:width 180ms ease-out` | `h-full rounded-[inherit] transition-[width] duration-[180ms] ease-out` (width+bg stay inline — dynamic) | **DEVIATION from IN-4 #4 on purpose:** IN-4 wrote `duration-200`; CSS is **180ms**. Used `duration-[180ms]` for byte-exact transition timing. |

`bg-transparent` was added explicitly to match the CSS `background:transparent`
(default `<button>` UA bg differs across browsers; explicit utility guarantees
parity).

## Glow / group-data-attr work

**None applicable in this file.** The 3 `(c)`-bucket descendant-hover glow rules
(IN-4 §4.3, `aim-msg-card`/`aim-bubble-*`) live in MessageBubble / ChatTranscript
(other agents' files), not here. This file had no glow classes.

## rgb() bucket-color literals (lines 68-76) — KEPT (visual parity)

The 9 `BUCKETS[].color` rgb literals (`rgb(74,112,174)` … `rgb(108,115,128)`)
are consumed exclusively as **dynamic inline-style data**:
`style={{ backgroundColor: bucket.color }}` at L191 (bar fill), L251 (pillar
segment), L477 (drill-down slice rect) — each alongside a genuinely-computed
`width`/`height`/`minHeight` in the same object.

**Decision: keep the exact rgb values, unchanged.** Rationale, per task brief
("never change a color value" / "keep the exact rgb values if IN-4 says to") and
IN-4:
- IN-4 §3 violation-1 explicitly calls these "genuinely dynamic per-bucket fills"
  and "borderline-defensible"; it does NOT prescribe converting them to
  `bg-[rgb()]`. IN-4 §1 sanctions inline `style={{}}` for runtime-dynamic colors
  (the same class as `AgentList`'s hash-derived `style={{ backgroundColor }}`).
- They are array-selected-per-bucket runtime data, not static className styling.
  A `bg-[rgb(...)]` arbitrary class is impossible without a per-value class map
  (defeating the data-driven `BUCKETS` design) and the bar's `width`/`height` are
  already dynamic inline styles in the same `style={{}}`.
- Keeping them preserves **perfect** color parity (zero risk of a transcription
  error in 9 hand-mixed values).

The IN-4-flagged smell (raw literals scattered in the array, single-source-of-truth)
is a *named-constant* refactor, NOT a Tailwind migration, and is out of this
parity pass's scope.

## touchAction / overscroll inline styles converted

| line (orig) | inline style removed | utilities added |
|---|---|---|
| 695 (`<aside>`) | `{ touchAction:'pan-y', overscrollBehavior:'contain' }` | `touch-pan-y overscroll-contain` |
| 470 (drill-down scroll div) | `{ overscrollBehavior:'contain' }` | `overscroll-contain` |

Both are IN-4 §3 violation-4 convertible cases (IN-4 explicitly names
`ContextBreakdownPanel:470` and the 695 aside among the 5 convertible
`touchAction`/`overscroll` inline styles). Converted both for full consistency.

## Inline style={{}} intentionally LEFT (all genuinely dynamic — IN-4 §1 sanctioned)

- L191 `{ width: '<pct>%', backgroundColor: bucket.color }` — bar fill width is computed.
- L251 `{ height: '<pct>%', backgroundColor, minHeight: 6 }` — pillar segment height is computed.
- L477 `{ backgroundColor, height: 28, width: '100%' }` — slice-rect color is per-bucket data.

These mirror IN-4's "virtualizer `style={{ top, height }}` is genuinely dynamic —
correctly inline, leave as-is" guidance. The static-ish `height:28`/`minHeight:6`/
`width:'100%'` numerics sit *inside* the dynamic-color objects and are out of the
aim-*/touchAction scope; leaving them preserves parity and respects file scope.

## Verification

- `grep "aim-"` → NONE in file.
- `grep "touchAction\|overscrollBehavior"` (inline) → NONE.
- `grep "rgb("` → 9 (all preserved).
- `npx tsc --noEmit -p tsconfig.json` → exit 0 (no errors anywhere; none in this file).
- `npx eslint components/agent-profile/sessions/ContextBreakdownPanel.tsx` → clean (no output).

## Stylesheet — NOT deleted (correctly deferred)

`styles/sessions-browser.css` is **still imported** (`SessionsTab.tsx:24`) and
**still used** by sibling components owned by other parallel agents
(`ChatTranscript.tsx`, `MessageBubble.tsx` use `aim-*`). I did NOT `git rm` it —
the file is live. The CSS rules for my 3 now-migrated classes (`aim-bar-row-btn`,
`aim-ctx-bar-track`, `aim-ctx-bar-fill`) remain in the stylesheet as dead rules;
removing individual rules would race with the finalize step that deletes the whole
file once all agents complete. Leaving the whole-file delete to finalization is the
parallel-safe choice.

## Residual risks

1. **`ease-out` easing-curve nuance.** Tailwind `ease-out` = `cubic-bezier(0,0,0.2,1)`;
   CSS bare keyword `ease-out` = `cubic-bezier(0,0,0.58,1)`. The migrated bar-fill
   (180ms) and bar-row hover (120ms) transitions now use Tailwind's curve, a hair
   different from the original. **Imperceptible** on sub-200ms transitions, and
   IN-4's prescribed mapping uses Tailwind `ease-out` (house convention). Chose
   convention-fidelity over a one-off `[transition-timing-function:ease-out]`
   arbitrary. If pixel-perfect easing is ever required, swap `ease-out` →
   `[transition-timing-function:ease-out]` on L161/L190.
2. **`transition-colors` is a superset of CSS `transition:background-color`** on the
   bar-row button. Only `background-color` changes on hover, so the rendered result
   is identical; no extra property animates.
3. **Dead CSS rules** for my 3 migrated classes remain in `sessions-browser.css`
   until the file is deleted at finalization (intentional — see above).
