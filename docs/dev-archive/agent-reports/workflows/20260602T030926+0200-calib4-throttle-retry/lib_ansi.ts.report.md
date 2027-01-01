# Scan report — lib/ansi.ts

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/lib/ansi.ts`
**Lines:** 269
**Scope:** Tiny ANSI SGR parser (`parseAnsi`, `stripAnsi`) for the JSONL session browser.

## Summary

Read in full and traced step-by-step (input walk in `parseAnsi`, CSI terminator detection in `findCsiEnd`, SGR application incl. extended 256/true-color in `applySgr`, palette math in `ansi256ToCss`). The file is clean, well-commented, and handles edge cases deliberately. No real defects found.

## Verification of the load-bearing paths

- **Empty / no-ESC input** — `parseAnsi('')` returns `[{ text: '', style: {} }]`; the trailing `if (segments.length === 0)` guard also covers a string that is pure escapes. Correct.
- **Unterminated CSI** — `findCsiEnd` returns -1 at EOL; `parseAnsi` pushes the remainder as plain text and bails. Fail-safe, no infinite loop.
- **Extended color index advance** — `38;5;N` does `i += 2`, `38;2;R;G;B` does `i += 4` (plus the loop `i++`), correctly skipping mode + components. Missing component → early bail without setting a phantom color (the documented `\x1b[38;2m` must-not-be-black case holds).
- **256-color palette math** — partitions `<16` / `>=232` (grayscale `8 + (i-232)*10` → 8..238) / else 6×6×6 cube; cube channel `k===0?0:55+k*40` → 0,95,135,175,215,255, matching xterm's published table. All correct.
- **Byte clamping** — `clampByte` guards NaN/negative→0 and >255→255 before any color math.
- **Garbage params** — `parseSgrParams` maps non-numeric tokens to `0` (a benign "reset"); acceptable and matches the lenient-parser intent.

## Findings

none

## Non-blocking observations (not defects, no action required)

- `stripAnsi`'s regex final byte `[A-Za-z]` is slightly narrower than `findCsiEnd`'s `0x40..0x7e` final-byte range, and neither strips non-CSI escapes (OSC, private `?`-params). This is consistent with the file's explicitly stated SGR/CSI-only scope for Claude Code panel output, so it is intentional, not a bug.
- An early `return` in `applySgr` on a malformed extended-color sequence abandons any later params in the *same* SGR sequence. In practice such params don't co-occur after a broken color, and the behavior is documented; acceptable design choice.
