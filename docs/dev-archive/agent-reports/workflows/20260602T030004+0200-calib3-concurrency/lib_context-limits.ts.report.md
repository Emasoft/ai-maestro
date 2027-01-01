# Audit report — `lib/context-limits.ts`

**File:** `~/ai-maestro/.claude/worktrees/chat-history-redesign/lib/context-limits.ts`
**Scope:** single-file calibration audit (scan only, no edits)

## Checklist
- read: done
- scanned: done
- verified-no-false-positives: done
- report-written: done

## Findings

No issues found.

### Verification notes (why suspected issues were dismissed as non-defects)

- **Potential null/undefined deref at line 51 (`model.toLowerCase()`)** — NOT a real bug. The
  JSDoc promises only empty-string + unknown-id handling, both of which work. The sole
  consumer (`services/sessions-browser/local-context-breakdown.ts:1128-1130`) guards the call:
  `summary.modelId ? contextLimitForModel(summary.modelId) : DEFAULT_CONTEXT_LIMIT`, and
  `modelId` is typed `string | null`. No call path passes null/undefined. Confirmed the only
  caller via codegraph + a full-tree grep of `lib/ services/ app/ components/ hooks/`.

- **Sync with Rust counterpart** — VERIFIED consistent. `rust-tools/aim-jsonl-reader/src/context.rs:338-342`
  implements the same rule: `[1m]` substring → 1,000,000, else 200,000 default. The TS/Rust
  case-folding difference (`.toLowerCase()` vs `.to_ascii_lowercase()`) is immaterial because the
  trigger substring `[1m]` is pure ASCII, so both fold identically for the match.

- **Unused exports `CONTEXT_LIMITS` / `EXTENDED_CONTEXT_LIMIT`** — only `contextLimitForModel` and
  `DEFAULT_CONTEXT_LIMIT` are imported anywhere. These are deliberate, documented public-API
  constants, not dead code — not a defect.

- **Substring vs exact match for `[1m]`** — intentional per the in-file design comment (the tag can
  ride on any family id), and matches the Rust `.contains("[1m]")` semantics. Correct as written.
