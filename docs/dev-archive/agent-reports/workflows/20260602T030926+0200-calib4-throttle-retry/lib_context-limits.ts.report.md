# Scan report — `lib/context-limits.ts`

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/lib/context-limits.ts`
**Lines:** 55
**Scope:** scan only (no edits)

## Summary

Single source of truth for Claude model context-window limits. Three exported
constants (`DEFAULT_CONTEXT_LIMIT`, `EXTENDED_CONTEXT_LIMIT`, `CONTEXT_LIMITS`),
one private constant (`EXTENDED_CONTEXT_TAG = '[1m]'`), and one exported pure
function `contextLimitForModel(model: string): number`. The function lowercases
the id and returns 1M if it contains `[1m]`, else the 200K default.

## Verification performed

- **Cross-language sync claim (load-bearing):** the doc comment asserts this file
  MUST stay in sync with `rust-tools/aim-jsonl-reader/src/context.rs`
  `context_limit_for_model`. Read that Rust function directly — it is identical in
  behavior: `to_ascii_lowercase()` then `m.contains("[1m]")` → `1_000_000`, else
  `DEFAULT_CONTEXT_LIMIT = 200_000`. Same constants, same substring tag, same
  lowercasing. The Rust test asserts `claude-opus-4-8` → 200K and
  `claude-opus-4-8[1m]` → 1M, matching the TS contract. ✓ VERIFIED in sync.
- **Consumer contract:** the only importer is
  `services/sessions-browser/local-context-breakdown.ts` (lines 38, 1128-1130).
  It imports `contextLimitForModel` and `DEFAULT_CONTEXT_LIMIT` and calls the
  function only inside `summary.modelId ? contextLimitForModel(summary.modelId) : DEFAULT_CONTEXT_LIMIT`
  — so `null`/`undefined` is never passed, respecting the `model: string` signature.
  ✓ VERIFIED.
- **`as const` correctness:** `CONTEXT_LIMITS` is `{ default, extended } as const`;
  `.extended`/`.default` accesses in the function are valid keys. ✓
- **Constant values:** 200_000 and 1_000_000 match the TRDD-1657a5f4 Phase 1 rule
  quoted in the doc comment and the Rust mirror. ✓

## Findings

none

The file is correct, small, self-contained, and accurately documented. The only
external invariant it depends on (Rust-side parity) was checked and holds. No
defects found.

### Non-defect observations (no action required)

- `contextLimitForModel` is not null-safe (`model.toLowerCase()` would throw on
  `null`/`undefined`). This is by design — the signature is `model: string`, and
  the single caller guards against null before calling. Not a defect.
- `CONTEXT_LIMITS` and the two standalone constants overlap (the object just
  re-references the two consts), but this is intentional API ergonomics (named
  bag + individual exports), not duplication of a source of truth — the values
  are defined once in the standalone consts and referenced by the object.
