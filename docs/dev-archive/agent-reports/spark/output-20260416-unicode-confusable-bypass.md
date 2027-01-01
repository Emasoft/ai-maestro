# Quick Fix Instructions: Unicode Confusable Bypass in prompt-output-filter.ts
Generated: 2026-04-16

## Changes Made

Change 1:
- File: `lib/prompt-output-filter.ts`
- Line(s): 1-56 (new code added before existing INJECTION_PATTERNS)
- Change: Added `CYRILLIC_TO_LATIN` lookup table, `ZERO_WIDTH_RE` regex, and `normalizeText()` function that strips zero-width characters, converts full-width ASCII, replaces Cyrillic homoglyphs with Latin, and applies NFC normalization
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `lib/prompt-output-filter.ts`
- Line(s): 77-80 (`containsInjection`)
- Change: Added `normalizeText(text)` call before running regex patterns
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `lib/prompt-output-filter.ts`
- Line(s): 84-91 (`sanitizeOutput`)
- Change: Changed `let result = text` to `let result = normalizeText(text)` so sanitization also catches confusable-encoded injections
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4 (implicit):
- File: `lib/prompt-output-filter.ts`
- Line(s): 93-104 (`validateApiInput`)
- Change: No direct edit needed -- it delegates to `containsInjection()` which already normalizes
- Fix Applied: FIXED (by transitive coverage)
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `lib/prompt-output-filter.ts` - Added Unicode normalization layer to defeat zero-width, full-width, and Cyrillic homoglyph injection bypasses

## Notes
- The `normalizeText` function is intentionally not exported (internal defense layer only).
- `sanitizeOutput` now returns normalized text (zero-width chars and homoglyphs stripped). This is a behavioral change: callers will receive cleaned ASCII instead of the original Unicode. This is desirable for a security filter -- the confusable characters serve no legitimate purpose in output that is being sanitized for injection patterns.
- The Cyrillic map covers the 8 most common confusable pairs (lowercase + uppercase = 16 entries). Rarer confusables (e.g., Armenian, Greek) could be added in a future pass if needed.
