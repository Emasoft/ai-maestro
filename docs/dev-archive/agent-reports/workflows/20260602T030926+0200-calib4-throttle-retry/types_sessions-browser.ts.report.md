# Scan Report — `types/sessions-browser.ts`

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/types/sessions-browser.ts`
**Lines:** 439
**Nature:** Pure TypeScript type-definitions module (JSONL Session Browser feature, TRDD-d46b42e9). Only `interface` / `type` declarations + doc comments — no executable logic, no runtime code, no imports.

## Summary

This is a declarations-only file: 35+ exported `interface`/`type` shapes describing server-side API responses and UI-side normalized structures. There is no control flow, no I/O, no string handling, no algorithms — the usual defect classes (null deref, race conditions, parsing bugs, silent failures, fail-fast violations) do not apply to a type file. I read all 439 lines in full and traced the documented semantics against the field declarations.

## Findings

none

### Observations (informational only — NOT defects, no action required)

- The file is internally consistent. Optional fields (`messageCount: number | null`, `firstUserText?`, `recordedSnapshot?`, etc.) are well-documented with clear back-compat rationale in the doc comments, consistent with the additive/wire-compatibility design described throughout.
- `source?: 'recorded' | 'heuristic'` (line 124) retains `'recorded'` in the union purely for wire backwards-compatibility while the doc states it is always `'heuristic'` as of the JSONL-primary refactor. This is intentional and explained in the comment (lines 117-124) — not stale code.
- `capturedAtLineIndex?` / `capturedAtTimestamp?` (lines 125-128) are explicitly marked `Deprecated` with the canonical replacement (`recordedSnapshot.*`) named. Deprecation is documented, not dangling.
- Two structurally-identical interfaces exist by design: `SearchMatch` (lines 82-86) and `HighlightedMatch` (lines 280-284). The doc on line 279 explains `HighlightedMatch` is the "UI's local line index alias" — a deliberate wire-vs-UI separation, not accidental duplication.
- `MessageRole` (`'user' | 'assistant' | 'system' | 'tool'`, line 197) and `TimelineFileKind` (line 305) are closed string-literal unions, appropriate for the best-effort JSONL schema the comments describe.
- `tsMs: number` (line 256) carries a strong documented invariant ("Always a finite number … Never NaN, never undefined") that is enforced by the *consumer* (`normalizeLine`, not in this file). The type itself correctly models it as a required non-optional `number`. No defect here — just noting the invariant lives elsewhere.

No broken references, no incongruent naming, no missing fields relative to the documented contracts, no type-level inconsistencies found.

~/ai-maestro/reports/workflows/20260602T030926+0200-calib4-throttle-retry/types_sessions-browser.ts.report.md
