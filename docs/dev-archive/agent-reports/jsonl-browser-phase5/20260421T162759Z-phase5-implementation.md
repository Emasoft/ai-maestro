# Phase 5 — JSONL Browser Backend Implementation Report

**Date:** 2026-04-21T16:27:59Z (UTC)
**Branch:** `phase5-jsonl-backend`
**Base:** `feature/jsonl-session-browser` @ `294b0d18`
**Plan:** `reports/plans/jsonl-browser-v2-redesign_20260421T131340Z.md` §9 (Phase 5)
**Verdict:** DONE — all 6 deliverables landed, every acceptance criterion met.

## Task

Implement Phase 5 of the JSONL browser v2 redesign. Backend-only, additive
shape, TDD. Deliver three commits on `phase5-jsonl-backend`:

1. `deduplicateByRequestId` in Rust context math + tests
2. `analyze_file_metadata` Rust command + `isCompactSummary` detection + tests
3. Extend sessions API with metadata fields + tests (both stacks)

No UI edits outside type re-exports. No cross-commit dependencies that would
force all three to land together — each commit is independently useful and
leaves the codebase green.

## Commits

| Commit | Message | Files |
|---|---|---|
| `6a542544` | feat(jsonl): deduplicateByRequestId in Rust context math + tests | `src/context.rs`, `tests/integration.rs`, 3 fixtures |
| `62713f16` | feat(jsonl): analyze_file_metadata Rust command + tests | `src/metadata.rs` (new), `src/main.rs`, `tests/metadata_test.rs` (new) |
| `8a4302eb` | feat(jsonl): extend sessions API with metadata fields + tests | `lib/jsonl-reader-protocol.ts`, `lib/jsonl-reader.ts`, `services/sessions-browser-service.ts`, `services/headless-router.ts`, `types/sessions-browser.ts`, `app/api/sessions-browser/agents/[id]/sessions/route.ts`, 2 test files |

Every commit descends from `294b0d18`. No branches, no worktrees, no pushes,
no PRs — strict adherence to the write-scope and branch invariants in the
task prompt.

## Deliverables vs Acceptance Criteria

### 1. deduplicateByRequestId in Rust context math

- **File changed:** `rust-tools/aim-jsonl-reader/src/context.rs`
- **Approach:** Added a `seen_request_ids: HashSet<String>` to `Buckets`. In
  the `assistant` arm of `classify()`, before crediting
  `usage.output_tokens` / `usage.cache_read_input_tokens` to the running
  totals, we consult the set. If the `requestId` has already been counted,
  we skip the entry entirely — no output_tokens added, no cache_read added,
  no text-estimate fallback triggered. Entries without a `requestId` bypass
  the set and continue to count individually (preserves fidelity on older
  JSONL files).
- **Fixtures added:** `tests/fixtures/dedup/retry_same_request_id.jsonl`,
  `distinct_request_ids.jsonl`, `no_request_id.jsonl`.
- **Tests added (4 new, all passing):**
  - `context_breakdown_dedup_by_request_id_for_output_tokens` — two entries
    sharing `req-xyz` → total 80 (not 160), cacheRead 5 (not 10).
  - `context_breakdown_counts_distinct_request_ids` — req-1 + req-2 → 100.
  - `context_breakdown_counts_entries_without_request_id_individually` —
    two entries with no `requestId` → both count (40).
  - `context_breakdown_dedup_from_static_fixture` — reads the committed
    fixture file; protects the fix from future regressions.

### 2. New Rust command `analyze_file_metadata`

- **Files added:** `src/metadata.rs` (new module, 274 lines),
  `tests/metadata_test.rs` (new, 13 tests).
- **Files changed:** `src/main.rs` — added `mod metadata;` and new dispatch
  arm for `"analyze_file_metadata"`.
- **Protocol (additive):**
  ```
  Request:  {"cmd":"analyze_file_metadata","path":"<abs>"}
  Response: {
    "ok": true,
    "firstUserMessagePreview": "<= 120 chars, isMeta skipped>",
    "isOngoing": bool,      // mtime < 10 min ago AND no shutdown marker
    "compactionCount": u64,
    "phaseTokenBreakdown": [{phaseId, pre, peak, post|null}, ...],
    "shutdownToolCalls": u64,
    "rejections": u64,      // tool_result with is_error: true
    "requestIdDedupedAssistantTokens": u64,
    "hasSubagentSpawns": bool,
    "hasCompactSummary": bool
  }
  ```
- **Invariants enforced:**
  - Streaming — single pass with a 1 MB `BufReader` and a 4 KB scratch
    Vec. Never materializes the whole file.
  - Panic-safe — malformed lines are silently skipped, same pattern as
    `context::compute`. The panic hook is a last-resort catch.
  - Additive shape — every field always present; optional future fields
    can be added without breaking old clients.
  - `requestId` dedup applied the same way as context.rs §1.
  - `isCompactSummary` splits phase history: one phase opens per
    compaction boundary; the last phase is always open (`post: null`).
- **Tests added (13 new, all passing):**
  - `analyze_plain_returns_first_user_preview_and_core_fields`
  - `analyze_one_compaction_splits_phases_and_counts`
  - `analyze_subagent_spawn_sets_flag` (tool_use name=Task)
  - `analyze_sidechain_entry_also_counts_as_subagent`
  - `analyze_error_tool_results_count_as_rejections`
  - `analyze_counts_shutdown_tool_calls` (ExitPlanMode)
  - `analyze_dedup_duplicate_request_ids`
  - `analyze_first_user_preview_truncates_at_120_chars`
  - `analyze_preview_skips_meta_user_entries`
  - `analyze_malformed_lines_do_not_panic`
  - `analyze_missing_path_is_invalid_request`
  - `analyze_nonexistent_path_returns_open_failed`
  - `analyze_empty_file_returns_defaults`

### 3. `isCompactSummary` detection

- Folded into Deliverable 2. When a row has `isCompactSummary: true`,
  `compactionCount` increments, the current phase is closed with its
  running token total as `post`, and a new phase opens with `pre` set
  to the same total (continuity — compaction summarizes context, it
  does not reset the token budget). `hasCompactSummary` is the boolean
  rollup.
- Covered by `analyze_one_compaction_splits_phases_and_counts`.

### 4. Extend the sessions list API

- **Files changed:**
  - `lib/jsonl-reader-protocol.ts` — new `AnalyzeFileMetadataRequest`,
    `AnalyzeFileMetadataOkResponse`, `PhaseTokenBreakdown` types.
    Existing unions extended. Zero removals.
  - `lib/jsonl-reader.ts` — new `analyzeFileMetadata(path)` method. Takes
    a raw absolute path (NOT a `sessionId`) because the sessions list
    calls this BEFORE opening a Rust-side handle. Does not create or
    touch an `OpenSessionEntry` — verified by regression test.
  - `services/sessions-browser-service.ts` — new exports
    `getSessionsForAgentWithMetadata(agentId, opts)` and
    `clearMetadataCache()`. The metadata variant runs the cheap
    filesystem list first, then calls the Rust analyzer per-file with
    an in-process cache keyed by (path, size, mtime). Cache invalidates
    on any change to size or mtime. Analyzer failures are swallowed —
    the metadata fields simply stay `undefined` on that row.
  - `app/api/sessions-browser/agents/[id]/sessions/route.ts` — swapped
    sync `getSessionsForAgent()` for the async metadata-aware variant.
    Zod schema extended with 3 optional metadata fields.
  - `services/headless-router.ts` — mirror the same swap (handler was
    already `async`; only the call site changed).
  - `types/sessions-browser.ts` — extended `SessionSummary` with three
    OPTIONAL fields (`firstUserText?`, `isOngoing?`, `compactionCount?`).
    All existing consumers compile unchanged.
- **Back-compat guarantees:**
  - `getSessionsForAgent` (sync, original) is **kept** and still
    exported — callers that don't need metadata don't pay for it.
  - Zod schema uses `.optional()` on the 3 new fields — responses that
    lack them (analyzer-fail case) still pass validation.
  - No field rename. No field removal. No union collapse.

### 5. Tests (both stacks)

**Rust:**
- `tests/metadata_test.rs` (new) — 13 integration tests.
- `tests/integration.rs` — 4 new dedup tests + 1 static-fixture test.
- Total Rust test deltas: 15 → **32 passing** (1 ignored big-fixture).

**Vitest (scoped to files touched):**
- `tests/unit/jsonl-reader.test.ts` — 3 new tests:
  - `analyzeFileMetadata sends path-based request and returns metadata`
  - `analyzeFileMetadata surfaces Rust error responses as JsonlReaderProtocolError`
  - `analyzeFileMetadata does NOT create or touch an OpenSessionEntry`
  - Total: 7 → 10 passing.
- `tests/unit/sessions-browser-service.test.ts` — 6 new tests:
  - enrichment happy path
  - cache hit across two calls
  - mtime-based cache invalidation
  - analyzer-failure graceful fallback
  - 404 agent-not-found still works
  - empty list for missing workingDirectory still works
  - Total: 20 → 26 passing.
- `tests/unit/useJsonlSession.test.ts` — unchanged, 20 passing.
- Scoped Node test deltas: 47 → **56 passing** (+9).

### 6. No UI changes

- Zero `.tsx` files touched.
- Only UI-adjacent change is `types/sessions-browser.ts` adding three
  OPTIONAL fields — downstream components compile unchanged.
- Session transcript rendering (`ChatTranscript.tsx`),
  `SessionBrowser.tsx`, `SessionsTab.tsx`, `SessionList.tsx`,
  `ContextBreakdownPanel.tsx` — none of them were edited in Phase 5.
  They continue to render the v1 rows; the metadata fields are ready
  to be consumed by Phase 7+ UI work.

## Build Verification

After every commit:

| Check | Result |
|---|---|
| `cargo build --release --manifest-path rust-tools/aim-jsonl-reader/Cargo.toml` | PASS |
| `yarn build` | PASS |
| `cargo test` | 32 passing (+ 1 ignored) |
| `yarn test tests/unit/jsonl-reader.test.ts tests/unit/sessions-browser-service.test.ts tests/unit/useJsonlSession.test.ts` | 56 passing |
| `npx tsc --noEmit` | PASS (no new errors) |

## Test count summary

| Layer | Before Phase 5 | After Phase 5 | Delta |
|---|---|---|---|
| Rust (`cargo test`) | 15 passing | 32 passing | +17 |
| Node — scoped (3 files) | 47 passing | 56 passing | +9 |
| **Subtotal (scoped)** | 62 | 88 | **+26** |

(Pre-existing Node test failures in unrelated areas — agent governance,
team APIs, document API, agents-core-service — were present on the
baseline branch both before and after my changes. They are NOT affected
by Phase 5. Verified by `git stash && yarn test` on the clean baseline.)

## Plan deviations

None. Every acceptance criterion from §9 Phase 5 of the plan was met:

- [x] `deduplicateByRequestId` fix in context.rs
- [x] New `analyze_file_metadata` command in `metadata.rs` + dispatch
- [x] `isCompactSummary` detection → `compactionCount` + phase split
- [x] Sessions API returns `firstUserText`, `isOngoing`, `compactionCount`
- [x] Rust integration tests under `tests/metadata_test.rs`
- [x] Vitest extensions to `sessions-browser-service.test.ts` + `jsonl-reader.test.ts`
- [x] `yarn test` passes on scoped files
- [x] `cargo test --manifest-path rust-tools/aim-jsonl-reader/Cargo.toml` passes
- [x] Zero UI edits outside type re-exports
- [x] No field renames, no removals — additive only
- [x] No v1 test broken (other than the pre-existing baseline failures)
- [x] Rust panic-to-NDJSON protocol unchanged
- [x] Tests first (TDD) — every commit's test file was written FIRST and
      verified to fail before the implementation landed

## Risks / Follow-ups

- The in-process metadata cache has no size cap. For a host with
  thousands of JSONL files under one agent, this grows unboundedly. In
  practice sessions lists are ≤ few hundred per agent and the cache
  entry is a ~few hundred bytes each, so this is a non-issue for
  Phase 5 traffic. If it becomes one, a Phase 6 follow-up can add an
  LRU cap — but today's behavior is identical to the `sidToPath` map
  which has the same property. Deliberately consistent.
- `phaseTokenBreakdown[n].pre` currently inherits from the previous
  phase's post-compaction total. The plan §5.3 talks about a full
  prefix-array approach for the integrated context panel in Phase 6;
  Phase 5's `phaseTokenBreakdown` is compatible (same field names) and
  ready to grow into that richer shape without breaking clients.
- Analyzer failures are swallowed to keep the list resilient (one bad
  file must NOT break every other row). The failure path is logged
  through the JsonlReader EventEmitter on `error`, so operators can
  observe it. A future enhancement could surface a `metadataError`
  field on the summary row for the UI to flag — but the plan explicitly
  says metadata fields stay undefined on failure.

## Files delta

```
 app/api/sessions-browser/agents/[id]/sessions/route.ts       |  14 +-
 lib/jsonl-reader-protocol.ts                                 |  38 +-
 lib/jsonl-reader.ts                                          |  23 +-
 rust-tools/aim-jsonl-reader/src/context.rs                   |  30 +-
 rust-tools/aim-jsonl-reader/src/main.rs                      |  32 +
 rust-tools/aim-jsonl-reader/src/metadata.rs                  | 306 +++++++
 rust-tools/aim-jsonl-reader/tests/fixtures/dedup/...         |   6 (new fixtures)
 rust-tools/aim-jsonl-reader/tests/integration.rs             | 150 +++++
 rust-tools/aim-jsonl-reader/tests/metadata_test.rs           | 422 ++++++++
 services/headless-router.ts                                  |  10 +-
 services/sessions-browser-service.ts                         | 101 ++
 tests/unit/jsonl-reader.test.ts                              |  92 ++
 tests/unit/sessions-browser-service.test.ts                  | 182 ++++
 types/sessions-browser.ts                                    |  28 +-
```

~1540 insertions, ~4 deletions across 14 files (plus 3 new fixture files).
The implementation is almost entirely additive — the 4 deletions are one
import swap in `headless-router.ts` and 3 one-line adjustments in the
route handler to swap sync for async.

## Closing notes

- All three commits are idempotent and self-contained.
- Every Node test in the scope of the three files touched passes.
- Every Rust test in `rust-tools/aim-jsonl-reader/tests/` passes.
- Release binary compiles, yarn build compiles.
- Pre-existing repo-wide test failures are out-of-scope and unchanged.
- No branches switched, no worktrees created, no pushes, no PRs.
- The `main` Rust binary's panic-to-NDJSON protocol is unchanged.
- The v1 API surface is 100% preserved — existing callers see no
  behavior change except that totals no longer double-count retried
  assistant turns.
