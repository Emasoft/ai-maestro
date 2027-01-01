# Phase 3 — Build agent B (PSEUDO-TERMINAL) report

**TRDD:** 1657a5f4 · chat-history browser redesign
**Worktree:** `~/ai-maestro/.claude/worktrees/chat-history-redesign`
**Date:** 2026-05-30 08:45 +0200
**Owned surface:** `ToolUseRow.tsx` (modify) + `PseudoTerminal.tsx` (new)

---

## What was built

### 1. NEW `components/agent-profile/sessions/PseudoTerminal.tsx` (reusable, presentational, pure)

Renders an arbitrary string (tool input args / tool result output, which may
embed ANSI SGR escape codes) as a TERMINAL-STYLE block:

- **Dark background** `bg-[#0d0b11]` — the exact xterm viewport color already
  in `app/globals.css` (`.xterm .xterm-viewport { background-color: #0d0b11 }`,
  verified at globals.css:116), so a pseudo-terminal block visually matches the
  live terminal tab. Arbitrary-hex utility → idiomatic per IN-4 §4.2.
- **Monospace body** `font-mono text-[12px] leading-relaxed text-gray-100`,
  small internal padding `px-3 py-2`.
- **Chrome bar** — a faint top strip (`bg-gray-900/80 border-b border-gray-800`)
  with the three mac traffic-light dots (red/amber/emerald, all `/70`) and an
  optional uppercase label fed from the `title` prop.
- **ANSI parsing** via `parseAnsi` from `@/lib/ansi` (already exists; returns
  `AnsiSegment[] = { text, style: CSSProperties }[]`, never an empty array).
  Each segment is rendered as a React `<span className="inline align-baseline"
  style={seg.style}>{seg.text}</span>` — the text is a React-escaped child
  (NEVER innerHTML) and the only `style` is the typed `CSSProperties` object
  whose color values are clamped numeric-palette lookups (audited-safe in
  lib/ansi.ts). `align-baseline inline` keeps adjacent colored spans on one line
  (the role this previously played via the `.aim-msg-card` descendant CSS rule).
- **Props:** `{ text: string; title?: string; className?: string }`. Pure,
  no hooks, no state, no `'use client'` (matches ToolUseRow's deliberate
  server-safe nature and the "presentational + pure" requirement).
- **No-nested-scrollbars:** body is `whitespace-pre-wrap break-words` —
  long lines WRAP and the block GROWS. There is deliberately NO `overflow-x:auto`
  and no horizontal inner scroller. `tabular-nums` keeps columnar terminal
  output aligned.

### 2. `ToolUseRow.tsx` — render tool I/O through PseudoTerminal

- Added `import PseudoTerminal from './PseudoTerminal'`.
- Replaced the two plain `<pre className="whitespace-pre-wrap break-all
  text-gray-100">{inputStr/resultStr}</pre>` sections (each with a separate
  little uppercase label div) with `<PseudoTerminal text={inputStr}
  title="input" />` and `<PseudoTerminal text={resultStr} title="result" />`.
  The "input"/"result" labels now live in the PseudoTerminal chrome bar, so the
  redundant outer label divs were dropped (net −20 / +12 lines, simpler).
- The `(no payload)` empty-state kept (now self-styles its own `font-mono
  text-[10.5px] text-gray-500` since the outer wrapper no longer sets a font).
- **Unchanged (per task constraints):**
  - Props interface `{ line, expanded, onToggle }` — byte-for-byte identical;
    ChatTranscript calls it as-is (verified ChatTranscript.tsx:586-589).
  - Violet role accent (`border-violet-400/50 bg-violet-500/[0.12]`,
    `text-violet-200/300` chevron + wrench + title).
  - Expand/collapse `<button aria-expanded>` with ChevronDown/ChevronRight +
    `stopPropagation` (so toggle doesn't also pin).
  - The group-hover / group-data-[pinned] emerald glow shadows on the outer card.
  - **The ONE sanctioned vertical inner scroller** — the expanded container
    keeps `max-h-[280px] overflow-y-auto overscroll-contain`. This backs the
    virtualizer's reserved `TOOL_ROW_EXPANDED_HEIGHT = 320` slot
    (= 280 cap + ~36 header + 1 border + padding, per ChatTranscript.tsx:46-51).
    PseudoTerminal adds NO scroller of its own — wide content wraps; only this
    container scrolls vertically.

---

## Constraint compliance

| Constraint | Status |
|---|---|
| Write only inside the worktree | ✅ only `ToolUseRow.tsx` (mod) + `PseudoTerminal.tsx` (new) |
| All Bash run from worktree root | ✅ |
| No git-mutating commands | ✅ none run |
| Tailwind-utility-first, arbitrary values OK (`bg-[#0d0b11]` etc.) | ✅ |
| No new `.css` / no `sessions-browser.css` revival | ✅ (`styles/sessions-browser.css` confirmed absent, deleted in Phase 2) |
| No `innerHTML` / `dangerouslySetInnerHTML` | ✅ verified comment-only grep hits; zero real-code usage |
| No nested horizontal scrollbar (`overflow-x:auto`) | ✅ content WRAPS; only the pre-existing reserved vertical slot scrolls |
| Keep project tsc-clean (baseline 0) | ✅ `tsc --noEmit` → EXIT 0, no output |
| eslint clean on touched files | ✅ EXIT 0 |
| ToolUseRow props interface unchanged | ✅ `{ line, expanded, onToggle }` identical |

---

## Verification performed

- `npx tsc --noEmit` → `TSC_EXIT=0`, zero diagnostics (baseline was 0; preserved).
- `npx eslint <both files> --quiet` → `ESLINT_EXIT=0`.
- grep-proof that the `innerHTML` / `overflow-x` grep matches were docstring
  comments only (stripping comment lines yields no real-code matches).
- `git status --porcelain` shows only `ToolUseRow.tsx` modified + `PseudoTerminal.tsx`
  untracked among my owned surface (other M files belong to parallel/earlier
  phases — I did not touch them; diff-stat confirms ToolUseRow is my only mod).
- Import resolves: `export default function PseudoTerminal` present; import
  statement present in ToolUseRow.
- The single sanctioned vertical scroller (`max-h-[280px] overflow-y-auto`)
  is present exactly once (ToolUseRow:109), none added in PseudoTerminal.

---

## Notes / residual risks (for agent A / later phases)

1. **Virtualizer height-estimator tension (owned by agent A).** The brief asked
   to consider whether a fully-expanding no-scroll block would need the
   ChatTranscript height estimator changed. It WOULD: `TOOL_ROW_EXPANDED_HEIGHT`
   is a fixed `320` (ChatTranscript.tsx:51, owned by A). A fully-expanding
   no-scroll tool body would require measure-then-report dynamic row heights —
   a virtualizer refactor far out of scope here. **I deliberately kept the
   bounded vertical slot** (the rule's documented exception for a fixed-viewport
   virtualized list) so virtualization stays O(1) and nothing breaks. If a later
   phase wants strict no-scroll for tool payloads, the change lives in
   ChatTranscript's `rowHeight()` + the 320 constant, not in these two files.

2. **No copy button added to PseudoTerminal/ToolUseRow.** ToolUseRow has NEVER
   had a copy button — ChatTranscript.tsx:560-562 explicitly notes "Tool rows
   skip the bubble's own copy button via ToolUseRow". The bubble copy button
   lives in `MessageBubble.tsx` (agent A's surface), not here. Adding a clipboard
   button to PseudoTerminal would force `'use client'` and break ToolUseRow's
   deliberate server-safe / "props must be serializable" design (ToolUseRow.tsx
   docstring L13-17). I kept PseudoTerminal pure/presentational as the task
   required; copy stays at the bubble/transcript layer.

3. **`break-words` vs the prior `break-all`.** The prior `<pre>` used
   `break-all` (breaks at ANY char). PseudoTerminal uses `break-words`
   (word-boundary breaks) — this matches MessageBubble bodies and was flagged
   as the more readable choice in the audit (04-messagebubble-tooluse §MINOR
   "break-all can split mid-token"). Both guarantee no horizontal overflow inside
   the capped panel; `break-words` reads better for JSON/paths. Intentional
   improvement, not a regression.
