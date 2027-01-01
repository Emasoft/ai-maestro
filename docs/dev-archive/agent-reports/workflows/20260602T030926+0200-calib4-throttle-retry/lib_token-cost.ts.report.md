# Scan report — `lib/token-cost.ts`

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/lib/token-cost.ts`
**Lines:** 243
**Scope:** scan-only (no edits). Token-cost approximation module (TRDD-1657a5f4 Phase 4).

## Summary

Single-purpose pure module: resolves a Claude model id to a pricing family by
substring, then prices the four token buckets at a 2026 indicative API-rate
table. No I/O, no async, no mutation, no external state. Five exported functions
plus four exported constants/types. I read the whole file and cross-checked the
`MessageUsage` contract it depends on (`types/sessions-browser.ts:200-204`): the
four token fields (`inputTokens`, `outputTokens`, `cacheReadTokens`,
`cacheCreationTokens`) are all required `number`s, and the field names in this
module match exactly — so no `undefined`→`NaN` arithmetic risk from the type
contract.

Verified design intents that initially look suspicious but are correct:
- Billing the entire `cacheCreationTokens` at the `cacheWrite` (5m) rate matches
  the documented decision in `types/sessions-browser.ts:215-218` (the 1h-split
  field is additive metadata only). Not a bug.
- `modelFamily` / `isFallbackFamily` agree on the same null + substring logic, so
  `costBreakdown.isFallback` can never contradict the family it actually priced.
- `formatUsd` guards `!Number.isFinite(n) || n <= 0` first, so `NaN`, `Infinity`,
  and negatives all collapse to `"$0.00"` before `toFixed` is reached.

## Findings

none

### Informational (not defects)

- **INFO — two summation paths for the same total.** `approxCostUsd` (line 136)
  sums the four raw `tokens × rate` products and divides by `1e6` once;
  `costBreakdown.approxUsd` (line 201) sums four *already-divided* bucket `.usd`
  floats. The doc on line 153 states they "equal {@link approxCostUsd} for the
  same inputs". For realistic token counts the two agree to the cent, but IEEE-754
  rounding can make them differ in the last sub-cent digit (e.g. four divisions
  accumulating rounding vs. one). This is immaterial because every figure is an
  explicit approximation rendered with a `~`/"approx" prefix and the
  `APPROX_COST_CAVEAT`, and `formatUsd` quantizes to ≤4 decimals anyway. Recorded
  only so a future reader who asserts strict bit-equality between the two values
  in a test knows it is not guaranteed by construction. No change recommended.

- **INFO — order-dependence comment is accurate.** `modelFamily` checks `opus` →
  `haiku` → `sonnet` and the comment (lines 105-107) correctly notes the families
  are mutually-exclusive substrings today, so order is currently irrelevant. The
  fallback-to-sonnet behaviour is intentional and documented.
