# Verified Scan Report — context-limits.ts

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/lib/context-limits.ts`
**Lines:** 55
**Scan type:** Single-pass, read-once, verified (no false positives), scan-only (no edits).

## Checklist
- read: done
- scanned: done
- verified-no-false-positives: done
- report-written: done

## Findings

No issues found.

### Verification notes (why each candidate was rejected as a false positive)

- **`model.toLowerCase()` on null/undefined (line 51):** Not a defect. The parameter is typed `string`, and the JSDoc commits only to handling the empty string and unknown ids — both of which work (`''.toLowerCase().includes('[1m]')` → `false` → returns `DEFAULT_CONTEXT_LIMIT`). A `null`/`undefined` runtime input is a caller-contract violation; throwing there is consistent with the project's fail-fast directive, not a bug in this file.

- **Case sensitivity of the `[1m]` tag (lines 41, 51-52):** Correct. `EXTENDED_CONTEXT_TAG = '[1m]'` is already lowercase, and the model id is lowercased before `.includes()`. This correctly matches `[1M]`, `[1m]`, and mixed-case ids (e.g. `CLAUDE-OPUS-4-8[1M]`).

- **Substring (vs exact-key) match for `[1m]` (lines 29-33, 52):** Intentional and documented. The tag can ride on any family, so a table-key lookup would be wrong; the substring test is the deliberate design.

- **Doc/code consistency:** The header comment, the `200K`-vs-`1M` rule, and the function body all agree. The cross-file sync requirement with `rust-tools/aim-jsonl-reader/src/context.rs` is correctly flagged as a maintenance obligation (out of scope for a single-file scan; not verifiable from this file alone).

- **Exports / types:** `DEFAULT_CONTEXT_LIMIT`, `EXTENDED_CONTEXT_LIMIT`, `CONTEXT_LIMITS` (`as const`), and `contextLimitForModel` are all internally consistent; `CONTEXT_LIMITS.default`/`.extended` reference the two declared constants with no drift.
