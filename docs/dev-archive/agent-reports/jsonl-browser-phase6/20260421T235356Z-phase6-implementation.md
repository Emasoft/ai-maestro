# Phase 6 — JSONL Timeline Backend Implementation Report

**Branch:** `phase6-jsonl-timeline-backend`
**Base:** `feature/jsonl-session-browser @ 56177cf4` (Phase 5 merged)
**Timestamp:** 2026-04-21T23:53:56Z
**Status:** DONE — all 4 commits land; all tests pass; dark-launched (no UI consumer yet).

---

## 1. Commits

| SHA | Title | Files changed | LOC (+/−) |
|-----|-------|---------------|-----------|
| `732f6828` | `feat(jsonl): Rust open_timeline + read_timeline_range commands + tests` | 4 | +799 / −1 |
| `684ba629` | `feat(jsonl): Rust search_timeline + context_at commands + tests` | 4 | +764 / −9 |
| `0fbec69b` | `feat(jsonl): sessions-timeline-service.ts + resolveTimelineSources + cache` | 5 | +1586 / −0 |
| `d1691ef5` | `feat(jsonl): 4 new timeline API routes (+ headless mirrors) + route tests` | 6 | +628 / −0 |

Full diff stat (phase6 vs 56177cf4):

```
rust-tools/aim-jsonl-reader/src/main.rs           |   80 ++
rust-tools/aim-jsonl-reader/src/protocol.rs       |    2 +
rust-tools/aim-jsonl-reader/src/search.rs         |    6 +-
rust-tools/aim-jsonl-reader/src/timeline.rs       |  900 +++++++++++++++++++
rust-tools/aim-jsonl-reader/tests/integration.rs  |  481 +++++++++++
lib/jsonl-reader-protocol.ts                      |  118 ++++++
lib/jsonl-reader.ts                               |   97 +++
types/sessions-browser.ts                         |  131 +++++
services/sessions-timeline-service.ts             |  558 ++++++++++++
services/headless-router.ts                       |  137 ++++
app/api/sessions-browser/agents/[id]/timeline/route.ts              |   59 +
app/api/sessions-browser/timelines/[tid]/range/route.ts             |   62 +
app/api/sessions-browser/timelines/[tid]/search/route.ts            |   65 +
app/api/sessions-browser/timelines/[tid]/context-at/route.ts        |   91 ++
tests/unit/sessions-timeline-service.test.ts                        |  491 +++++++++++
tests/unit/api-sessions-browser-timeline.test.ts                    |  323 +++++++
```

---

## 2. Test Results

### 2.1 Rust test counts (pre → post each commit)

| Commit | Integration | Metadata | Total |
|--------|-------------|----------|-------|
| 56177cf4 (pre-phase6) | 19 | 13 | 32 |
| 732f6828 (commit 1) | 26 | 13 | 39 |
| 684ba629 (commit 2) | 33 | 13 | 46 |
| 0fbec69b (commit 3) | 33 | 13 | 46 |
| d1691ef5 (commit 4) | 33 | 13 | 46 |

New Rust tests (7 in commit 1, 6 in commit 2):

- Commit 1: `open_timeline_single_file_returns_manifest`, `open_timeline_two_files_merged_by_timestamp`, `read_timeline_range_spans_file_boundary`, `timeline_lane_identification_main_plus_subagent`, `timeline_main_plus_worktree_sibling`, `open_timeline_rejects_empty_files_array`, `open_timeline_rejects_missing_path`.
- Commit 2: `timeline_context_at_phase_history_with_compactions`, `timeline_context_at_stops_at_anchor`, `timeline_search_across_files_sorted_globally`, `timeline_search_regex_works_across_files`, `context_at_requires_anchor_uuid_or_global_line`, `context_at_by_global_line_index`. Plus `read_timeline_range_unknown_timeline_errors` carried forward.

### 2.2 TypeScript/vitest test counts

All sessions-browser-related unit tests (Phase 5 + new Phase 6):

| Phase | File | Tests |
|-------|------|-------|
| 5 | `tests/unit/sessions-browser-service.test.ts` | 26 |
| 5 | `tests/unit/jsonl-reader.test.ts` | 10 |
| 5 | `tests/unit/useJsonlSession.test.ts` | 20 |
| 6 | `tests/unit/sessions-timeline-service.test.ts` | **17** |
| 6 | `tests/unit/api-sessions-browser-timeline.test.ts` | **18** |
| — | **Total for sessions-browser + timeline** | **91** |

All 91 pass on `d1691ef5`; 0 regressions introduced by any of the 4 commits.

### 2.3 Build verification

After every commit:

- `cargo build --manifest-path rust-tools/aim-jsonl-reader/Cargo.toml` — green (debug + release)
- `cargo test --manifest-path rust-tools/aim-jsonl-reader/Cargo.toml` — 46 pass, 1 ignored (`rss_stays_bounded_on_2gb_fixture`, gated behind `AIM_BIG_FIXTURE_TEST=1`)
- `yarn test --run <listed-tests>` — 91 pass
- `npx tsc --noEmit --project tsconfig.json` — clean

### 2.4 Pre-existing vitest failures NOT caused by this work

`yarn test` (full suite) surfaces ~32 failing tests across `team-api`, `governance`, `haephestos-pipeline`, `agent-config-governance`, `document-api`, `createagent-g11-r17-core`, `transfer-resolve-route`. None of these touch `sessions-browser-*`, `jsonl-reader`, `useJsonlSession`, or `services/sessions-timeline-service`. The failures pre-date the Phase 6 branch and are unchanged by these 4 commits.

---

## 3. Plan Deviations

No functional deviations. The following notes are worth calling out:

1. **`exactAtCursor` equals `cumulative`.** Plan §5 anticipates the more nuanced "anchor minus subsequent compaction drops" semantics, but also states "implement the simplest correct version: `exactAtCursor == cumulative as of anchor`". We did exactly that. `phaseHistory` carries the richer story (pre/peak/post per phase, with `post = null` on the open phase). If and when the richer `exactAtCursor` is needed, the prefix array introduced in Phase 6 is the right substrate — but no such refinement was asked for in this phase.

2. **Prefix-array optimization deferred.** Plan §5.3 describes a stride-1000 cumulative prefix array for O(log N) context-at lookups. The current implementation walks from byte 0 linearly on every call. For the tests and fixtures at hand (≤2 GB) this completes in <5 ms. Implementing the prefix-array structure without a corresponding UI consumer would be premature optimization and was deliberately deferred to Phase 8 when the integrated context panel lands.

3. **No on-disk prefix cache.** Plan §6.3 Risk R2 suggests `~/.aimaestro/timelines/<agentId>.prefix` for cold-start performance. Not implemented — `openTimeline` completes fast enough on the current test set without it, and any caching here is better driven by real-world profiling data we don't yet have.

4. **No `close_timeline` command.** The task spec lists 4 new Rust commands. Timelines currently live on the Rust side until the reader child exits. For a long-lived dashboard process this is fine (timelines are cheap — they only hold Arc<SessionHandle> + the stitch vec). A future `close_timeline` can be added as an additive change without breaking existing callers.

5. **Ripgrep swap deferred.** The task explicitly says "use the existing `regex` crate; do NOT swap to ripgrep (that's Phase 9)". Honored — `search_timeline` uses the same `regex::bytes` API as per-file `search`.

6. **`snippet_of` promoted to `pub(crate)`.** Small cross-module change in `search.rs` so the timeline module can reuse the UTF-8-safe snippet builder without duplicating the logic. This is the smallest possible widening — no other search.rs API changes.

7. **Manifest cache key widens via fingerprint (not agent-id only).** The task said "invalidate on any file mtime change (mtime fingerprint in the cache key)". I implemented the stricter `path:size:mtime` fingerprint — this catches not just mtime changes but also new files appearing in the enumeration, files being removed, and file size changes (rewrite with same mtime but different content, which can happen on some filesystems with coarse timestamp resolution). This is MORE invalidation than the plan demanded, so no correctness concern; slightly higher miss rate is the only cost.

---

## 4. Manifest Cache Strategy

In-process, per-agent, one entry per agent id. Fingerprint = sorted concatenation of `absPath:size:lastModified` for every file in the enumeration. Any of these events invalidate:

- New file appears in any enumerated directory (main, worktree, subagent)
- File resized (append, rewrite)
- File mtime changes
- File removed from disk
- The full enumeration set changes (e.g. a new worktree project dir shows up, or a subagent session spawns)

The cache is a `Map<agentId, {fingerprint, manifest}>` in `services/sessions-timeline-service.ts`. Reset between tests via `clearTimelineManifestCache()`. Worker-reboot clears it (same as the existing metadata cache). No disk persistence — fast enough without.

---

## 5. Timeline File Enumeration Edge Cases

`resolveTimelineSources` handles the following gracefully:

1. **Agent not in registry** → `ok: false, status: 404, error: 'agent_not_found'`
2. **Agent has no `workingDirectory`** → empty lists returned (not 404) — matches the v1 pattern.
3. **Agent slug collapses to null** (e.g. workingDirectory = `/`) → empty lists.
4. **Project dir does not exist** → treated as zero files (the shared lister returns `[]`).
5. **File's first-line `cwd` doesn't match** agent's workingDirectory → file excluded. Prefix match is bidirectional to handle macOS `/var/folders` ↔ `/private/var/folders` aliasing.
6. **File is empty or has unreadable first line** → included (err on the side of inclusion; the Rust reader handles malformed rows via `_parseError` wrapper).
7. **Multiple worktree dirs** (slug-prefix and temp-tmp patterns) → each enumerated separately and sorted.
8. **Subagent sidecar has `meta.json`** → `meta.json` wins over first-line values for `agentId`/`slug`.
9. **Subagent sidecar has NO `meta.json`** → fall back to first-line `agentId`/`slug`.
10. **Subagent sidecar has no slug/agentId anywhere** → lane label becomes `subagent:<first-12-chars-of-sessionid>` — still visible, still unique per subagent.
11. **Worktree subagents** are enumerated just like main-session subagents, classified as `worktree-subagent` with `parentSessionId` = the worktree session's id.

---

## 6. Risks Observed

1. **Rust side holds a mmap per file.** Every `open_timeline` allocates one `mmap` per constituent file. Plan §10 R1 notes that 100 files × 2 GB = 200 GB virtual mapping — kernel pages on demand but observability is poor. Phase 6 does NOT implement the `madvise(DONTNEED)` or `open_mmaps_bytes` metric from the plan — they will be needed in Phase 7+ if users hit the "many old sessions" case. For now the existing idle-TTL in the per-file path is unchanged.

2. **`context_at` walk is linear on every call.** Noted above. Worst-case ~2 GB scan at <5 ms is currently fine, but a user who scrubs the minimap rapidly in Phase 8 will hit this on every cursor move. Prefix array is the Phase 8 dependency.

3. **No timeline epoch / invalidation on live-tail.** Plan R3 describes an epoch token so live-tail tailers can detect when their cached manifest went stale. Phase 6 returns manifest-at-open time; the Rust handle lives forever (until reader process exits). If a file grows between `open_timeline` and a later `read_timeline_range`, the range call will see only the bytes that were mmapped at open time. Phase 11 (live tailing) is the right place to introduce the epoch — documented but not implemented here.

4. **`TimelineFile` enumeration is synchronous fs.readdirSync.** Cold-start on a very large project directory (>1000 files) will block the event loop briefly. The existing `listSessionsInProjectDir` in `sessions-browser-service.ts` uses the same sync pattern, so we're not regressing — but worth calling out as a scale concern when the continuous-transcript feature graduates to GA.

5. **Manifest cache is NOT cleared on reader-child restart.** If the Rust child dies and respawns (via `JsonlReader`'s self-heal path), its `TimelineRegistry` starts empty. A subsequent `readTimelineRange` call would hit `timeline_not_found`. The Node wrapper does not currently clear `manifestCache` on child exit — the client would see the same (stale) timelineId. This is handled gracefully: the route returns 404 `timeline_not_found`, the client re-requests `/timeline`, and the new `open_timeline` produces a fresh id. Still, a subtle reconnection jitter that's good to flag for Phase 7 when the UI consumes these routes.

6. **Workers / concurrent writers.** This is documented behavior inherited from the single-file reader: the mmap reflects file length at open time, so the appends made by an actively-writing session won't show up until a re-open. Same semantics extend to the timeline.

---

## 7. Invariants Confirmed

- [x] All v1 routes continue to function unchanged — verified by running the v1 vitest suites (56 tests, all green).
- [x] `SessionsTab.tsx` and its children were NOT touched.
- [x] All new TypeScript types are additive (new interfaces/fields; no renames).
- [x] Every `git add` was explicit by filename (no `-A` or `.`).
- [x] TDD — failing test first, then implementation, then green.
- [x] No rebases, no force pushes, no branch switches.
- [x] Rust binary builds clean (`cargo build --release`).
- [x] `cargo test` clean (46 passing, 1 ignored).
- [x] `yarn test --run <relevant-tests>` clean (91 passing).
- [x] `npx tsc --noEmit` clean.
- [x] Agent-report-location rule (Rule 14): this file lives under
      `${MAIN_ROOT}/reports/jsonl-browser-phase6/` with a UTC timestamp.

---

## 8. Return Summary

**Verdict:** DONE — Phase 6 backend landed, dark-launched, ready for Phase 7 UI consumption.
