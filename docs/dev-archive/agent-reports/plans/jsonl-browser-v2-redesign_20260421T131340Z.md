# JSONL Browser v2 — Comprehensive Redesign Plan

**Target branch:** `feature/jsonl-session-browser` (HEAD `294b0d18` — Phases 1–4 v1 landed)
**TRDD anchor:** TRDD-d46b42e9-52fa-4f04-9be5-2fb4131fcdd1
**Reference delta:** `reports/research/jsonl-browser-comparison-vs-claude-devtools_20260421T060542Z.md`
**Plan date:** 2026-04-21T13:13:40Z
**Authorship:** Planning-only; no files modified. Implementation is separate work.

---

## 0. Context summary (one screen)

v1 (Phases 1–4) delivered:
- A Rust sidecar (`rust-tools/aim-jsonl-reader/`) with streaming read, sparse `.aimidx` index, mmap-backed search, 7-bucket context breakdown, panic-safe NDJSON protocol.
- A Node wrapper (`lib/jsonl-reader.ts`) with singleton child, idle-GC, typed errors.
- A service layer (`services/sessions-browser-service.ts`) that slugifies an agent `workingDirectory` into a single `~/.claude/projects/<slug>` directory and lists `.jsonl` files.
- Four API routes under `/api/sessions-browser/`.
- A `SessionsTab.tsx` three-pane UI: session list, transcript with hand-rolled virtualization, context panel, substring/regex search bar.

The user, after reading the 32-dimension comparison against `matt1398/claude-devtools`, has redirected the roadmap. The Sessions tab must become **one continuous cross-session transcript** for a single agent's project folder (main + subagents + worktrees), **parallel subagent threads must be rendered in parallel with timestamps**, **context tracking must be exact-at-cursor plus cumulative-from-start**, **search must be instantaneous on 2 GB**, **every kind of entry must be visually distinguishable** (MCP vs Skill included), **mobile-first touch ergonomics**, and **nothing is lost from v1**.

Two v1/reference capabilities are **explicitly out**: cross-project navigation (we are per-agent) and a settings UI (auto-detect everything).

---

## 1. Gap analysis — all 32 comparison dimensions categorized

Each row cites the numbered dimension in the comparison report (`reports/research/jsonl-browser-comparison-vs-claude-devtools_20260421T060542Z.md`) and places it into one of four buckets:

- **K** — Keep v1 behavior as-is (may benefit from hardening but no redesign).
- **D** — Drop per the user's two-item drop list.
- **R** — Redesign per user direction.
- **N** — New work not present in either side.

| # | Dimension (from comparison §§1–32) | Bucket | Rationale |
|---|---|---|---|
| 1 | Read strategy (full-file vs sparse-index random access) | **K** | v1's mmap + sparse index beats the reference. Keep; extend. |
| 2 | Memory model (O(1) RSS vs full materialize) | **K** | v1 invariant stays. |
| 3 | Session discovery / listing (ref: worktree grouping, todos merge) | **R** | Currently single-directory. Redesign to also sweep sibling worktree project dirs + in-session `subagents/` + `tool-results/`. Todos merge is out (we're bound to one agent). |
| 4 | Session metadata (first-user-message, ongoing flag, compaction-aware tokens) | **R** | Info-loss fix. Must populate `messageCount`, `firstUserText`, `isOngoing`, `compactionCount`, `isCompactSummary`. Drives continuous-transcript dividers. |
| 5 | Transcript rendering richness (markdown, mermaid, syntax, subagent trace) | **R** | Must be richer than ref. Keep plain-text base; add markdown + code blocks + subagent badges. Preserve all metadata. |
| 6 | Virtualization (tanstack vs hand-rolled) | **R** | Swap to `@tanstack/react-virtual` with dynamic measurement — required for variable-height bubbles and the session-divider separators. |
| 7 | `deduplicateByRequestId` for token math | **R** | v1 is arithmetically wrong on streamed sessions (P0 from the report). Fix in Rust context path + usage sum path. |
| 8 | Search query surface (substring + regex + noise filter) | **R** | Keep regex; add optional scoping toggle (user/assistant text vs everything). Total speed target: instantaneous on 2 GB. |
| 9 | Search UX (global palette vs session-local) | **R** (bounded) | Keep single-session-scoped navigation (no cross-project palette — that's drop #1) but make it feel global across the continuous transcript. |
| 10 | Context breakdown philosophy (temporal phases vs categorical buckets) | **R → N** | Fuse both: categorical "right now at cursor" + temporal "cumulative from start" in a single integrated panel (user's novel feature). |
| 11 | Token counting heuristic | **K** | Already matches ref. |
| 12 | Model-specific context limit | **K** | v1 wins this axis. |
| 13 | Semantic step / waterfall / subagent tracing | **N** | User wants parallel threads with causal links — this is new work (not ref's waterfall, but related). |
| 14 | Compact-summary detection | **N** | Required for session-divider labelling + phase-aware context. |
| 15 | Classification / noise filter | **N** (opt-in) | Users can toggle "hide system-reminders" — must never silently drop content. Default = show everything. |
| 16 | Process isolation / crash model | **K** | v1 Rust sidecar is already better than ref. |
| 17 | Session handle lifecycle | **K** | Idle-TTL + FIFO stays. Extend to multi-session handles for the continuous transcript. |
| 18 | File watching / live updates | **N** | Required: continuous transcript must tail the agent's live JSONL so that streaming new entries appear inline. |
| 19 | API surface | **R** | Replace 4 routes with 5 (new: `/agents/:id/timeline`, `/timeline/:tid/search`, `/timeline/:tid/context-at`, `/timeline/:tid/range`, keep `/agents/:id/sessions` as a sub-resource). |
| 20 | Auth model | **K** | `aim_session` cookie gate unchanged. |
| 21 | Session handle id shape | **K** | Two-tier (UI id + Rust sid) unchanged. A new "timeline id" joins them. |
| 22 | Error handling in reader | **K** | v1 pattern retained; extended to timeline-level errors. |
| 23 | Concurrency control | **R** | FIFO queue stays, but support pipelined range reads across parallel threads. |
| 24 | Worktree / subproject awareness | **R** | Fold sibling worktree project dirs into the continuous timeline (not drop — this is intra-agent). |
| 25 | Cross-file / cross-session search | **R** | Same-agent cross-session search is in (continuous transcript). Cross-project is **D**. |
| 26 | URL / deep-link syncing | **R** | Continuous transcript uses `?tab=sessions&t=<timelineId>&anchor=<uuid>` instead of `sid=`. |
| 27 | Test coverage (Rust RSS probe, vitest, SCEN) | **K+** | Extend SCEN-027 to exercise cross-session scroll, parallel threads, context-at-cursor. |
| 28 | Scale target | **K+** | Keep 2 GB target on any single file; extend target: 8 GB aggregate timeline. |
| 29 | Build artifacts / distribution | **K** | Rust release binary under `scripts/aim-jsonl-reader`. |
| 30 | Dependency surface | **K+** | Add one Node dep: `@tanstack/react-virtual`. No other new runtime deps. |
| 31 | i18n / accessibility | **K+** | Keep keyboard nav; extend to work across session dividers. |
| 32 | Documented limitations | **K+** | Refresh `docs/SESSIONS-BROWSER.md` with the redesign. |

**Drop list (user-scoped):**
- Cross-project navigation (ref's `ProjectScanner`, `CommandPalette` per-project selector, `SubprojectRegistry`). Applies to dimensions 3, 9, 25 in part.
- Settings/configuration UI. No toggles for auto-detected things. Retain only search-scope toggle (user/assistant vs everything) as an in-page control, never in Settings.

**New work (not in either side):**
- Continuous cross-session transcript with per-session separators (dim 3/25 redesign).
- Integrated context panel — cumulative-from-start + exact-at-cursor (dim 10 fusion + novel).
- Parallel-thread rendering for subagent/worktree threads (dim 13 — unlike ref's waterfall).
- Live tailing via `fs.watch` + reader re-mmap (dim 18).
- Message-kind taxonomy & color/icon system (Phase 8 below, not in either codebase).
- Mobile-first touch ergonomics (Phase 9 below).

---

## 2. Information-loss audit

This section lists every JSONL field the reference codebase renders that we currently do not, every field we render, and the "better-than-ref" items we must preserve. The authoritative fields come from direct inspection of sample JSONL lines under `~/.claude/projects/` and of the reference repo's `ChatHistoryItem`/`TextItem`/`ThinkingItem`/`LinkedToolItem`/`SubagentItem` components.

### 2.1 Fields present in JSONL that the reference renders and we do not

| Field | Where it lives in raw JSONL | Why we need it |
|---|---|---|
| `uuid` | top-level per entry | Stable row key; target of deep-link anchor. |
| `parentUuid` | top-level per entry | Causal thread linking — essential for parallel rendering. |
| `isSidechain` | top-level per entry | Subagent flag — drives parallel lane assignment. |
| `agentId`, `slug` | top-level on subagent entries | Subagent identity for color/lane label. |
| `sessionId` | top-level | Binds entry to its originating session file (continuous transcript needs this for divider labels). |
| `cwd`, `gitBranch`, `version` | top-level | Per-entry context. Ref shows these on `TeammateMessageItem`. |
| `requestId` | top-level on assistant entries | Dedup key for token math (§7 dim). |
| `thinking` blocks | `message.content[*].type == "thinking"` | Ref renders a distinct `ThinkingItem`. We currently collapse into plain text. |
| `stop_reason`, `stop_sequence` | `message.*` | Diagnostic info — ref shows as small tag. |
| `toolUseID`, `parentToolUseID` | top-level | Ref `LinkedToolItem` uses these to link a `tool_result` back to its `tool_use` (so the result slides under the call). We currently orphan them. |
| `isMeta`, `userType == "external"` | top-level | Ref's `MessageClassifier` uses these to categorize noise — we show everything but ungrouped. |
| `permissionMode` | top-level on user entries | Indicates `bypassPermissions`, etc. — diagnostic. |
| `thinkingMetadata.maxThinkingTokens` | top-level | Shown by ref. |
| `content[*].caller.type` | inside `message.content[].caller` | Distinguishes orchestrator vs direct calls. |
| hook progress events (`type: progress`, `data.hookName`) | top-level | Ref groups into an "execution trace". We show nothing. |
| `message.model` | assistant `message.model` | Which model produced this turn. Ref shows per bubble. |
| `isCompactSummary` | top-level boolean | Marks compaction events — anchors phase boundaries. |
| `cache_creation.ephemeral_5m_input_tokens`, `ephemeral_1h_input_tokens` | `usage.cache_creation.*` | Finer-grained cache telemetry. v1 sums only the top-level `cache_read_input_tokens`. |
| `serviceTier`, `inference_geo` | `usage.service_tier`, `usage.inference_geo` | Shown by ref. |
| Externalized tool-result files (`<project>/<sid>/tool-results/<id>.txt`) | sidecar files | We never open these. Ref does. |
| Subagent sidecar files (`<project>/<sid>/subagents/agent-*.jsonl` + `.meta.json`) | sidecar files | We never list these. |

### 2.2 Fields we render that ref does not — preserve these ("better-than-ref")

| Field / feature | Where in our v1 | Keep |
|---|---|---|
| Per-model context-window limit (`context::context_limit_for_model`) | `rust-tools/aim-jsonl-reader/src/context.rs` | Yes. |
| 7-bucket **categorical** breakdown | `context.rs` | Yes — fuse with temporal, don't replace. |
| `approximate: true` flag when tokens are estimated | `context.rs` | Yes. |
| `_parseError` wrapper for bad JSONL lines | `reader.rs` | Yes — propagate to the UI as a muted warning instead of dropping. |
| Sparse `.aimidx` sidecar (O(1) seek on 2 GB files) | `index.rs` | Yes — extend to cover the aggregate timeline. |
| Long-lived Rust sessions + idle-GC + SIGKILL fallback | `lib/jsonl-reader.ts` | Yes. |
| Rust panic → NDJSON error (no crash-of-server) | `main.rs` `install_panic_hook` | Yes. |
| `AIM_JSONL_READER_PATH` override for local dev | `jsonl-reader.ts` | Yes. |

### 2.3 Fields we currently render and must keep

- `role`, `text` (from content array flattening), `timestamp`, `usage.{input,output,cache_read,cache_creation}_tokens`, `toolName`, `toolInput`, `toolResult`, `toolUseId`. All stay — and grow. The redesign **adds** without subtracting.

### 2.4 Invariant for the redesign

No JSONL field ever silently disappears. If a field is not in the current bubble/row, it must be reachable via row-expansion or hover. The raw object is already preserved as `TranscriptLine.raw`; the redesign enforces a "view raw" affordance on every row.

---

## 3. Continuous cross-session transcript — design

### 3.1 Problem statement

Today, `SessionsTab` shows one `.jsonl` file at a time. The user must click a session to switch. The redesign: **one continuous transcript** per agent, composed from every session file that belongs to that agent's project folder, plus in-session `subagents/` and sibling worktree project dirs, all sorted by timestamp, with visible session-boundary separators.

### 3.2 Input enumeration

For an agent with `workingDirectory = ~/bar`, the timeline's constituent files are:

1. `~/.claude/projects/-Users-USER-bar/*.jsonl` — main-thread sessions.
2. `~/.claude/projects/-Users-USER-bar--claude-worktrees-*/*.jsonl` — sibling worktree sessions (slug prefix match).
3. `~/.claude/projects/-private-tmp-*agents-<agentName>*--claude-worktrees-*/*.jsonl` — temp-tree worktrees (pattern inferred from `~/.claude/projects/` inspection).
4. For each of the above session files, its `<sid>/subagents/*.jsonl` subagent files (spawned via Task tool with `isSidechain: true`).
5. Externalized `<sid>/tool-results/*.txt` blobs — not part of the timeline proper, but fetched on-demand when a `tool_result` entry references them.

Rule: only include files whose **first entry's `cwd` field** starts with the agent's `workingDirectory` (or matches one of its worktree paths). This is the auto-detection rule — never ask the user.

### 3.3 Data model

New TypeScript types in `types/sessions-browser.ts`:

```
TimelineId = `tl-${agentId}` — one per agent, memoized.

TimelineFile {
  absPath: string
  sessionId: string              // from filename
  kind: 'main' | 'subagent' | 'worktree-main' | 'worktree-subagent'
  parentSessionId: string | null // null for main threads; set for subagents
  parentEntryUuid: string | null // the Task invocation that spawned this subagent, if discoverable
  agentId: string | null         // from first-line 'agentId' (subagent-only)
  slug: string | null            // from first-line 'slug' (subagent-only)
  firstTimestampIso: string
  lastTimestampIso: string
  lineCount: number
  size: number
  compactionCount: number
  isOngoing: boolean             // true if no 'stop' marker and mtime < 10 min
}

TimelineManifest {
  timelineId: TimelineId
  agentId: string
  files: TimelineFile[]          // sorted by firstTimestampIso ASC
  totalLines: number             // sum of all file lineCounts
  generatedAt: string
  projectDirs: string[]          // resolved from agent workdir + worktrees
}

VirtualRow {
  timelineId: TimelineId
  globalLineIndex: number        // dense 0..totalLines-1 across the manifest
  sessionIndex: number           // index into manifest.files
  localLineIndex: number         // line index within the file
  laneId: string                 // 'main' | `subagent:${agentId}` | `worktree:${sid}`
  uuid: string
  parentUuid: string | null
  timestampIso: string
  kind: MessageKind              // see §7 taxonomy
  raw: unknown                   // original JSONL record — preserved
}
```

### 3.4 Service layer

New module `services/sessions-timeline-service.ts` (replaces scope of `sessions-browser-service.ts` for timeline requests; the old module stays as a low-level building block).

Responsibilities:
1. **`resolveTimelineSources(agentId)`** — enumerate main + worktree + subagent files per §3.2. Auto-detect worktree dirs by scanning `~/.claude/projects/` for entries matching the agent slug prefix (`-Users-USER-bar--claude-worktrees-*`). No user input.
2. **`openTimeline(agentId)`** — call the Rust reader's new `open_timeline` command (see §3.6), get back a `TimelineManifest` with a Rust-side `tlId`.
3. **`readTimelineRange(tlId, fromGlobal, toGlobal)`** — dispatch to Rust, which binary-searches its stitched global-index into the right file+local-range.
4. **`searchTimeline(tlId, query, kind, caseInsensitive)`** — single search span the whole timeline with match ordering by global line.
5. **`contextAt(tlId, anchorUuid|globalLineIndex)`** — integrated context panel query (see §5).

### 3.5 UI component boundaries

The existing `SessionList` is **removed as a left pane** (drop list item #1: no more session selection). Replaced by:

| Component | Lives in | Role |
|---|---|---|
| `ContinuousTranscript.tsx` | `components/agent-profile/sessions/` | Replaces `ChatTranscript.tsx`. Virtualized via `@tanstack/react-virtual`. Renders session-boundary separators as special "divider rows" (same virtualization path; different row-kind). |
| `SessionDividerRow.tsx` | same | The visible separator. Shows session UUID, first-user-message preview, timestamp range, line count, compaction badges, ongoing badge. Clicking scrolls to the start of that session. |
| `ParallelLaneStrip.tsx` | same | Compact strip above the transcript (desktop) or a drawer (mobile) — shows main + N subagent lanes as horizontal bars, each bar coloured by agent-frontmatter color, with tick marks for parallel activity. Clicking a lane scrolls the transcript to that lane's next entry. |
| `SessionTimelineTabs.tsx` (optional, see §4.2 decision) | same | Only used in the tab-variant layout for parallel threads. |
| `SessionsTab.tsx` | `components/agent-profile/` | Orchestrator — now hosts continuous transcript + integrated context panel + search + mobile affordances. |

The current `SessionList.tsx`, `ChatTranscript.tsx`, `ContextBreakdownPanel.tsx` are kept as **reference code in git history** (we don't delete; we refactor).

### 3.6 Rust reader changes

New commands alongside existing `open`, `read_range`, `search`, `context_breakdown`:

```
{"cmd":"open_timeline","files":[{"path":...,"laneId":...},...]}
→ {"ok":true,"timelineId":"tl-...","globalLineCount":N,"lanes":[...]}

{"cmd":"read_timeline_range","timelineId":"tl-...","fromGlobal":N,"toGlobal":M}
→ {"ok":true,"rows":[{sessionId,laneId,localLineIndex,globalLineIndex,raw},...]}

{"cmd":"search_timeline","timelineId":"tl-...","query":...,"kind":...}
→ {"ok":true,"matches":[{globalLineIndex,laneId,sessionId,byteOffset,snippet},...]}

{"cmd":"context_at","timelineId":"tl-...","anchorUuid":"..."|"globalLineIndex":N}
→ {"ok":true,"cumulative":{...buckets},"exactAtCursor":{...buckets},"phaseHistory":[...]}
```

Implementation notes:
- Each constituent file is still opened via the existing `SessionHandle`. The new `TimelineHandle` owns a `Vec<Arc<SessionHandle>>` + a **stitched global-index**: a sparse `(globalLineIndex → (fileIndex, localLineIndex))` array, one entry per stride of 1 000. This is an in-memory structure; no new sidecar. Build cost ~O(sum of file line counts), done during `open_timeline`.
- Timestamp sort: at `open_timeline`, Rust reads the **first and last** timestamp of every file (single seek to line 0 + one seek to the floor entry near EOF) and sorts the file list globally. Within a file we keep original order (JSONL is already time-ordered per-file).
- Merge rule: when two files overlap in time, we **do not interleave at the line level** — we render each file's run in its own visible chunk and rely on the `ParallelLaneStrip` + the divider row to convey "these happened in parallel". This matches the user's "parallel threads" request and avoids false causal order.

### 3.7 Session divider row

Rendered wherever `globalLineIndex == first of a file`. Content:

- Large session UUID (mono, colour-coded).
- First-user-message preview (first 120 chars; derived by the Rust `analyze_file_metadata` helper — see §3.8).
- Time range `2026-03-12 14:02 → 2026-03-12 16:48 (2h 46m)`.
- Line count badge.
- Compaction-count badge if >0.
- "Ongoing" badge if `isOngoing`.
- Lane label if not main (subagent slug, worktree branch name).
- Collapse/expand affordance (collapses all entries of this session into a single compact row — useful for very long aggregates).

### 3.8 New Rust helper: `analyze_file_metadata`

Modeled after the reference repo's `analyzeSessionFileMetadata` (285 LOC). Single streaming pass per file, returns:

```
{
  firstUserMessagePreview,
  isOngoing,
  compactionCount,
  phaseTokenBreakdown: [{phaseId, pre, peak, post}],   // used by §5
  shutdownToolCalls: number,
  rejections: number,
  requestIdDedupedAssistantTokens: number,             // fixes v1 §7 bug
  hasSubagentSpawns: boolean,
  hasCompactSummary: boolean
}
```

Called lazily — populates `SessionSummary.messageCount` and the divider row's preview text. Cached in-process keyed by (path, size, mtime).

### 3.9 Interaction rules for the continuous transcript

- URL anchor: `?tab=sessions&t=<tid>&anchor=<uuid>&scope=<laneId>`. `replaceState` on scroll idle (500 ms), pushState on user click (divider jump, parallel-strip click, match next/prev).
- Scroll-to-anchor on mount if `anchor` present; otherwise scroll to most-recent live entry if the "latest" session is `isOngoing`, else to top.
- Keyboard: `j/k` per-row; `Shift+J/K` jump to next/previous session divider; `G g` jump to first/last entry in timeline; `[`/`]` prev/next match; `/` focus search.

---

## 4. Parallel-thread rendering — design

### 4.1 Parallelism sources

Inside a single timeline, "parallel" means one of:
- **Subagent** — a Task tool call in the main thread spawns a child, which produces `subagents/agent-*.jsonl` with `isSidechain: true`. The child's entries overlap in time with whatever the parent was doing.
- **Worktree agent** — a separate agent (or a worktree of the same agent) whose session file lives in a sibling `--claude-worktrees-*` project dir, running concurrently with the main thread.

Both appear as distinct lanes. The main thread is lane `main`.

### 4.2 Two approaches — decision

- **Option A (reference-repo style inline):** child entries are inserted inline at the parent's spawn point, with a vertical indentation gutter. Reads like a call stack.
- **Option B (tabs / sub-tabs on the same page):** main transcript is the primary view; subagent threads are collapsible side panels or tabs that can be pinned side-by-side.

**Decision: hybrid — "inline anchor + optional side-by-side split".** Rationale:
- The user explicitly said "Either the way the reference repo does it, OR as tabs/sub-tabs on the same page" — we support both in one UI without forcing a choice.
- **Default view (inline anchor):** subagent entries appear inline at the parent spawn event, with a left gutter tinted by the subagent's frontmatter-agent color (§7). A sticky vertical rule on the gutter marks the subagent's active range.
- **Optional split (tabs/sub-tabs):** a toggle in the `ParallelLaneStrip` switches the main pane into a **2-column split**: left = main thread, right = the selected subagent thread. Both columns scroll independently; a "sync by timestamp" button locks their scrollers so the user can see what main was doing while the subagent was doing X. This is the "causal relationships" affordance the user asked for.
- Main agent thread is **always lane 0**. Subagent lanes are ordered by first-entry timestamp (spawn time).

### 4.3 Causal link rendering

Every subagent spawn has a parent — the `tool_use` record in the parent thread with `name: "Task"`. When the parent transcript renders that row, we attach a chip `→ subagent: <slug>` that:
- On click, in inline mode: expands the child thread inline below the row.
- On click, in split mode: opens the child thread in the right column.
- Carries the child's color (hashed from `slug`, falling back to agent-frontmatter palette for known names).

The child's first entry renders a back-chip `← parent: main[<uuid-short>]` for the reverse link. Both chips are virtual rows emitted by the Rust `read_timeline_range` response.

### 4.4 Timestamping per entry

Every row displays an absolute ISO timestamp in a small caption line. Hovering reveals `delta from previous row in same lane` and `delta from same-indexed row in main lane` (for subagent rows). The deltas come from timeline-precomputed `timestampMs` indexed per lane.

### 4.5 Visual separators

- Session start: full-width divider row (§3.7) plus a 3-px-thick horizontal rule coloured by the session's primary lane.
- Lane start within a session (subagent spawn): left-gutter color strip begins here.
- Lane end: left-gutter color strip fades out.
- Compaction event: the row `isCompactSummary: true` renders as a centered pill "Compaction — context reset to N tokens" with a dashed horizontal rule spanning the viewport.

### 4.6 Timestamp precision & clock-skew tolerance

Claude Code writes ISO-8601 UTC with ms precision. We trust it. If two entries across lanes have identical timestamps (rare but possible), we break ties by `(sessionId, localLineIndex)`. There is no reference clock normalization needed — all entries share the host clock.

---

## 5. Context-tracking panel — design

### 5.1 The user's two requirements integrated

- **(A) State at cursor:** the 7-bucket categorical breakdown computed **over entries 0..cursor_global_line** of the timeline (cumulative to the cursor). This is the "exact state right now" the user mentioned.
- **(B) Running history from start:** a **phase-aware timeline** of how context has evolved — pre-compaction / post-compaction phases, per-phase peaks, running totals. This is the reference repo's `PhaseTokenBreakdown`.

Both displayed in one panel with a shared cursor. A minimap along the top shows the phase timeline; a detail card below shows the categorical state at cursor. Scrubbing the minimap moves the main-transcript cursor (and vice versa).

### 5.2 Data structure

```
ContextAtCursorResponse {
  timelineId: string
  anchorUuid: string
  anchorGlobalLine: number

  cumulative: {
    // same shape as v1 ContextBreakdownResponse but computed on [0..anchor] only
    systemPrompt, systemTools, mcpTools, customAgents, memory, messages, cacheRead,
    freeSpace, total, modelContextLimit, approximate, modelId,
  }

  phaseHistory: Array<{
    phaseId: number
    startGlobalLine: number
    endGlobalLine: number
    startTimestampIso: string
    endTimestampIso: string
    peakTotal: number
    postCompactionTotal: number | null  // null while phase is active
    perBucketPeak: { systemPrompt, systemTools, ... }
  }>

  currentPhase: number                 // index into phaseHistory
  perLaneCumulative: Record<laneId, CumulativeBuckets>   // so subagent threads show their own running totals too
}
```

### 5.3 Compute strategy

- **Eager full scan on first open:** when `open_timeline` runs, Rust does one streaming pass per constituent file and builds a **prefix array**: for each stride-of-1000 line boundary, store the cumulative 7-bucket tuple. Memory cost ~56 bytes per stride-entry × total-lines/1000. A 2 GB / 10 M-line timeline needs ~560 KB. That's fine.
- **`context_at(anchor)` is O(log N):** floor-entry in prefix array, then a linear scan over the ≤1 000 tail lines. Target: <5 ms at any anchor. Streams through existing mmap pages — no extra I/O.
- **Phase boundaries** come from `isCompactSummary: true` markers. Each such row closes the current phase, records `postCompactionTotal`, opens a new phase.
- **Dedup-by-requestId** baked into the prefix scan — fixes the v1 P0 token-overcounting bug at the same time.

### 5.4 UI panel layout

```
┌────────────────────────────────────────────────┐
│ Context minimap (timeline, left→right by line) │  // phase bars + peak markers
│                                                │
│ [===phase1===][=phase2=][===phase3===]         │
│    ▲ cursor (synced with transcript scroll)    │
├────────────────────────────────────────────────┤
│ At cursor (anchor: <uuid-short>, line 128,431) │
│  7 horizontal bars  (categorical)              │
│  Total: 112,430 / 1,000,000 tokens (11.2%)     │
├────────────────────────────────────────────────┤
│ Phase summary (current phase)                  │
│  Phase 3 (post-compaction), started 14:02      │
│  Peak so far: 150k;  Now: 112k                 │
├────────────────────────────────────────────────┤
│ Per-lane cumulative                            │
│  • main: 98k                                   │
│  • subagent[enchanted-riding-pixel]: 11k      │
│  • worktree[fix/aim-222]: 3k                  │
└────────────────────────────────────────────────┘
```

### 5.5 Keeping it fast as the session grows

- Prefix array is built once per `open_timeline`; subsequent `context_at` calls never re-scan.
- Live tailing (§6.5) appends new entries to the prefix array incrementally on each batch of new lines.
- Minimap renders from `phaseHistory` only — at most a few dozen entries even for multi-GB timelines.

### 5.6 Regression risk

v1's `context.rs` computes the **whole-file** breakdown. The redesign replaces that with the prefix-array approach. We keep the old `context_breakdown` command (still callable) as a convenience for the legacy endpoint — no behavior regression. Integration tests for the 7-bucket totals on a known fixture still pass.

---

## 6. Search engine — design

### 6.1 Performance target

- Instantaneous on 2 GB single-file timelines.
- Real-time even with regex.
- Chat must update as results stream (not a full-search-then-render model).

### 6.2 Library evaluation — candidates and decision

| Candidate | Strengths | Weaknesses | Verdict |
|---|---|---|---|
| **ripgrep (as a library — `grep-searcher`/`grep-regex` crates)** | Industrial-grade, mmap-aware, PCRE2 backend, SIMD, used by the world's fastest search. Memory-bounded. | Slightly heavier compile time; adds ~400 KB to the Rust binary. | **Primary choice.** |
| `regex` (what v1 uses) | Already in-tree, smaller footprint. | Slower on some regex classes than ripgrep's engine; no native line-iter. | Keep as fallback only. |
| `tantivy` | Full-text index — finger-snap search. | Requires offline index build; doubles disk space; costly to refresh on live-tail; poor fit for regex. | **Rejected.** |
| `simd-json` | 10× faster JSON parse. | Doesn't help text search; only helps the rendering path (which is already fast enough). | **Secondary** — use for the prefix-array builder if benchmarking shows serde_json is the bottleneck, not for search. |
| `memchr` (the crate itself) | SIMD memmem. | Substring only. | Use under the hood for substring (ripgrep already calls it). |

**Decision:** adopt ripgrep's `grep-searcher` + `grep-regex` crates in the Rust sidecar. Justification:
- ripgrep routinely searches >1 GB of source code in <1 second on a laptop (<https://blog.burntsushi.net/ripgrep/> benchmarks cited; empirically reproducible with `rg -c '.' /path/to/2gb.jsonl`).
- Its mmap-aware `SearcherBuilder::memory_map(true)` reuses our existing mmap.
- PCRE2 backend can be enabled later without API changes (`grep-pcre2`) if user regex needs catastrophic-backtrack protection.
- Adds two crates only; still a small dep surface.

### 6.3 Index build strategy — lazy

- **No separate search index.** ripgrep is already fast enough on raw mmap for our scale; a side-index would not change user-perceived latency and would need live-tail invalidation.
- The existing sparse `.aimidx` is orthogonal — it supports random-access line reads, not search.
- For the **continuous transcript**, ripgrep is invoked **per constituent file in parallel** (rayon thread-pool, bounded to `num_cpus`) and results are streamed back to Node in a single NDJSON response frame per match. Matches are globally sorted by `(fileIndex, localLineIndex) → globalLineIndex` on the Rust side.

### 6.4 Memory budget on 2 GB

- Rayon pool size `min(num_cpus, 4)`.
- Per-thread working set ≤ 64 KB (ripgrep's default line buffer).
- mmap pages are shared across threads (they all read the same files read-only).
- Total RSS ceiling during search: ≈ `files * 64 KB + 4 MB rayon overhead` — well under 20 MB regardless of timeline size.
- The mmap page cache is kernel-managed and never counts against our RSS.

### 6.5 Regex engine

- `grep-regex` wraps the `regex` crate by default — same as v1, but with ripgrep's line-iter on top, which is what makes it fast.
- Size-limit kept at 1 MB (already in v1) — caps pathological patterns.
- Case-insensitive toggle via `RegexMatcher::new_line_matcher` + `.case_insensitive(true)`.
- Optional PCRE2 backend wired behind a Cargo feature `pcre2` — off by default (keeps binary small and the musl build working).

### 6.6 Streaming results into the UI

Protocol change: `search_timeline` responses are **chunked** NDJSON. Rust emits one `{"ok":true,"batch":N,"matches":[...]}` per 500-match batch, followed by `{"ok":true,"done":true}`. The Node wrapper keeps pushing batches to a server-sent events (SSE) stream; the UI consumes via `EventSource`.

Chat-update semantics:
- As batches arrive, the search-bar counter updates (`234 / streaming…`).
- New highlights appear immediately in the currently-rendered window.
- Prev/Next is enabled as soon as the first batch arrives.
- The user can cancel mid-stream — the Rust side receives a `cancel` request and aborts the rayon join.

### 6.7 Rust vs Node boundary

- **Rust side:** all lexing, regex compilation, mmap scan, match emission, global-line sorting, cancellation.
- **Node side:** SSE pipe, client session auth, debounce (250 ms kept), cursor navigation, highlight painting.
- **UI side:** `EventSource` consumer; renders matches into the virtualizer's highlight layer without recomputing row layout.

### 6.8 Noise filter (opt-in only)

A single toggle `?exclude-noise=1` on the search endpoint. When on, the Rust side rejects matches whose enclosing JSON line has `isMeta == true` or content starts with `<local-command-stdout>` or `<system-reminder>`. **Default is off** — "no silent drops" is the user's explicit invariant.

---

## 7. Color and iconography taxonomy

### 7.1 Message-kind enumeration

One `MessageKind` enum used by both the Rust row-classifier and the UI. Exhaustive:

| MessageKind | Source condition | Default color (tailwind class) | Icon (lucide) | Secondary distinguisher |
|---|---|---|---|---|
| `user-text` | `role: user` AND not meta AND not command | `text-blue-200` on `bg-blue-500/10` | `User` | none |
| `user-command` | `role: user` AND content starts with `<command-name>` | `text-blue-300` on `bg-blue-500/15` | `Terminal` | left gutter dashed |
| `user-meta` | `role: user` AND `isMeta: true` | `text-slate-400` on `bg-slate-800/20` | `ScrollText` | muted, italic |
| `assistant-text` | `role: assistant` AND content is text-only | `text-emerald-200` on `bg-emerald-500/10` | `Sparkles` | none |
| `assistant-thinking` | `role: assistant` AND content has a `type: thinking` block | `text-amber-200` on `bg-amber-500/10` | `Brain` | italic, 85% opacity |
| `tool-use-builtin` | `type: tool_use` AND name in built-in list | `text-cyan-200` on `bg-cyan-500/10` | `Wrench` | solid border |
| `tool-use-bash` | `type: tool_use` AND `name == 'Bash'` | `text-green-200` on `bg-green-500/10` | `Terminal` | monospace input preview |
| `tool-use-read` | `type: tool_use` AND `name == 'Read'` | `text-blue-200` on `bg-blue-500/10` | `FileText` | path in title |
| `tool-use-edit` | `type: tool_use` AND `name in {Edit,MultiEdit,Write}` | `text-yellow-200` on `bg-yellow-500/10` | `Pencil` | diff-style input preview |
| `tool-use-mcp` | `type: tool_use` AND `name.startsWith('mcp__')` | `text-violet-200` on `bg-violet-500/10` | `Plug` | **double-line border** + server-name badge |
| `tool-use-skill` | `type: tool_use` AND `name == 'Skill'` OR `name.startsWith('skill.')` | `text-fuchsia-200` on `bg-fuchsia-500/10` | `BookOpen` | **dashed border** + skill-name badge |
| `tool-use-agent-spawn` | `type: tool_use` AND `name == 'Task'` | subagent's own color | `UserPlus` | link chip `→ subagent` |
| `tool-result` | `type: tool_result` | inherits from matched `tool_use` via `toolUseID` | `CornerDownLeft` | nested-indent under its call |
| `subagent-entry` | `isSidechain: true` (any role) | color hashed from `slug` (see §7.3) | prefixed with `AgentId` badge | left gutter = agent color |
| `system-prompt` | `type: system-prompt` | `text-slate-300` on `bg-slate-800/30` | `ShieldAlert` | collapsed by default |
| `memory-load` | `type: memory` OR `source: claude-md` | `text-pink-200` on `bg-pink-500/10` | `Database` | path badge |
| `agent-definition` | `type: agent-definition` | `text-amber-200` on `bg-amber-500/10` | `Scroll` | agent-name badge |
| `progress-hook` | `type: progress` | `text-zinc-400` on `bg-zinc-800/30` | `Activity` | collapsed + small |
| `compaction` | `isCompactSummary: true` | centered pill, `text-orange-200` on `bg-orange-500/20` | `Scissors` | dashed horizontal rule |
| `error-line` | `_parseError: true` | `text-red-300` on `bg-red-500/10` | `AlertTriangle` | monospace `raw` preview |
| `session-divider` | synthetic | `text-gray-200` on `bg-gray-900/80` | `LayoutList` | large |

### 7.2 MCP vs Skill distinction (the user's explicit requirement)

- **MCP tools** get a **double-line border** (Tailwind `border-2 border-double`) + violet color + `Plug` icon + **server-name pill** (`mcp__grepika__search` → pill "grepika").
- **Skills** get a **dashed border** (`border-dashed`) + fuchsia color + `BookOpen` icon + **skill-name pill** (`skill.pretty-mermaid` → pill "pretty-mermaid").

These differ in three orthogonal channels (border style, hue, icon) so color-blind users still distinguish them, and at-a-glance scanning always works.

### 7.3 Agent-frontmatter color reuse

The user said: "Preserve agent frontmatter name colors (we already have these for agent badges)".

Two sources exist in the repo today:
- `.claude/agents/*.md` frontmatter — each has `color: <name>` (`magenta`, `green`, `cyan`, `orange`).
- `components/AgentList.tsx:96` — a `COLOR_PALETTE` with `{primary, bg, border, icon, hover, active, activeText}` tuples, hash-assigned from the agent name.

Resolution for a subagent lane:
1. If the subagent's `slug` matches an agent name in `.claude/agents/**/*.md` with a `color:` frontmatter — use that palette (mapped from names to tailwind).
2. Else hash `slug` → `COLOR_PALETTE[hash % len]`.

Both paths produce the same `{primary, bg, border, hover, activeText}` tuple — the `ParallelLaneStrip` and the left-gutter color use `primary`; the row background tint uses `bg`; the text uses `activeText`.

### 7.4 Accessibility

- Color pairs picked from a palette pre-validated for WCAG AA contrast against our gray-950 background.
- Every kind has an icon AND a short text label (no color-only conveyance).
- Border-style channel (solid/dashed/double) gives an additional non-color cue for MCP vs Skill vs other.

### 7.5 User-facing legend

A collapsed legend strip at the top of the Sessions tab, expandable, listing every row kind and its swatch + icon. Not optional — always available so the user never has to guess.

---

## 8. Mobile / touch ergonomics — plan-level

### 8.1 Primary use case

iPhone Safari, one-handed portrait scroll, reviewing an agent's chat history. Desktop must also remain excellent.

### 8.2 Scroll behavior

- `overscroll-behavior: contain` at every scrollable container (already in v1 — keep).
- Momentum scrolling with `-webkit-overflow-scrolling: touch`.
- **Inertial scroll across session dividers** — no "stops" at dividers; they scroll past like any row.
- Scroll-position persistence per timeline via `sessionStorage` — returning to the tab restores to the exact anchor.
- **Long-press on a row** opens an actions menu (jump to parent, copy raw JSON, open in split view, share anchor).

### 8.3 Tap targets

- Minimum 44×44 logical pixels on every interactive element (Apple HIG).
- Row-expand affordance: **whole row is the tap target**; the chevron is decorative.
- Search bar keeps a ≥48 px input height on touch viewports.
- Dividers have a 48 px tap region (entire header bar is tappable → collapses all entries of that session).

### 8.4 Gestures

- **Swipe-left on a subagent row:** opens the split view with that subagent.
- **Swipe-right on any row:** opens the context-at-cursor panel as a bottom sheet.
- **Two-finger pinch:** adjusts transcript density (compact / comfortable / spacious). Saved per agent.
- **Pull-to-refresh on the top of the transcript:** re-opens the timeline, picks up any new sessions since last load.
- **Double-tap on a tool-use row:** opens/closes with animation (matches macOS trackpad gestures on desktop too).

### 8.5 Layout modes

- **Narrow (<640 px):** single pane; context panel as bottom sheet; parallel-lane strip as a horizontal-scrolling top bar.
- **Medium (640–1023 px):** primary transcript + parallel-lane strip; context as a slide-over right drawer.
- **Wide (≥1024 px):** three columns — parallel-lane strip (80 px), transcript (flex), integrated context panel (360 px).

### 8.6 Performance on touch

- Transcript uses `content-visibility: auto` on off-screen rows so Safari stops laying them out (in addition to virtualization).
- `passive: true` on all scroll listeners.
- No layout-shifting spinners — loading states go in the sticky bottom strip.

### 8.7 Keyboard remains first-class on desktop

The redesign **adds** touch affordances without removing the existing `j/k/Home/End/PageUp/PageDown` keyboard nav. All gestures have a keyboard equivalent.

---

## 9. Staged rollout — 7 phases

Each phase lands as one mergeable commit sequence; each is independently useful. If we stop after any phase, v1's feature set is still intact (never regressed) and users gain an incremental improvement. Phase ordering chosen to deliver correctness fixes and safe backend changes first, UI changes last.

### Phase 5 — Correctness fixes + metadata enrichment (backend-only)

Foundational. Independent value even without the UI rework.

- Implement `deduplicateByRequestId` in `rust-tools/aim-jsonl-reader/src/context.rs` — fixes the v1 token-overcount bug (comparison report P0).
- Add `analyze_file_metadata` (§3.8) command + Rust struct + unit tests against known fixtures.
- Add `isCompactSummary` detection + `compactionCount` surfacing.
- Extend `/api/sessions-browser/agents/:id/sessions` to return `firstUserText`, `isOngoing`, `compactionCount` (fix reference gap dim 4).
- Extend tests: new Rust integration cases + Vitest units for the extended service.
- UI: no visible change; `SessionList` shows the new fields in its existing rows.

**Ships if stopped here:** v1 UI with fixed totals + richer session-list rows.

### Phase 6 — Continuous timeline backend

- New Rust commands `open_timeline`, `read_timeline_range`, `search_timeline`, `context_at` (§3.6).
- New service `services/sessions-timeline-service.ts` (§3.4).
- New API routes `/api/sessions-browser/agents/:id/timeline`, `/timelines/:tid/range`, `/timelines/:tid/search`, `/timelines/:tid/context-at`.
- Prefix-array + phase-history builder in Rust.
- Unit + integration tests cover: worktree glob resolution, subagent enumeration, prefix-array accuracy, merge ordering.
- **Backwards compat:** all v1 routes continue to function. Sessions tab UI keeps using them.

**Ships if stopped here:** v1 UI still works; new backend is dark-launched and covered by tests. Ready to be consumed by the next UI phase.

### Phase 7 — Continuous transcript UI (replaces session-picker pane)

- Add dep: `@tanstack/react-virtual`.
- New `ContinuousTranscript.tsx` using tanstack; row dispatcher handles bubble / tool-use / divider / compaction / subagent-gutter row kinds.
- `SessionDividerRow.tsx` + `ParallelLaneStrip.tsx` (§§3.7, 4.3).
- `SessionsTab.tsx` rewritten to host the continuous transcript. Left session-picker pane is removed; its refresh control moves into a "jump to session" dropdown under the parallel-lane strip.
- Deep-link: `?tab=sessions&t=<tid>&anchor=<uuid>`.
- Mobile affordances from §8 come in here (at least layout modes + gesture scaffolding).
- Scenario: SCEN-027 redesigned — add steps for cross-session scroll and subagent visibility.

**Ships if stopped here:** users see the continuous transcript; parallel threads inline by default; no search/context upgrades yet — those still use v1 endpoints (hook remains backward-compatible).

### Phase 8 — Integrated context-tracking panel

- Replace `ContextBreakdownPanel.tsx` with `IntegratedContextPanel.tsx`.
- Cursor-synced minimap (phase timeline) + cumulative categorical bars + per-lane cumulative.
- Wire to `/timelines/:tid/context-at` and the prefix array.
- Keyboard: `c` toggles panel; arrow keys scrub minimap.
- Unit tests for the phase-history boundaries + cumulative math.

**Ships if stopped here:** users get the novel dual-context panel.

### Phase 9 — Blazing search

- Swap `regex` → ripgrep library (`grep-searcher` + `grep-regex`) in Rust.
- New SSE endpoint `/timelines/:tid/search-stream` (§6.6).
- Rayon-parallel scan with global sort + cancellation.
- UI: `SessionSearchBar.tsx` upgraded to consume the SSE stream; counter shows `N / streaming`; cancel button appears while streaming.
- Benchmark in `rust-tools/aim-jsonl-reader/tests/bench.rs` (gated behind `AIM_BENCH=1`): 2 GB fixture, regex `[a-z]+_[a-z]+`, target <300 ms to first batch, <1.5 s to completion on Apple M1.
- Documentation note in `docs/SESSIONS-BROWSER.md` about the new streaming search.

**Ships if stopped here:** full perf story complete.

### Phase 10 — Colorization / iconography / visual distinguishability

- Centralize the `MessageKind` classifier in a shared `lib/message-kinds.ts` (used by both the server-side rows and the UI).
- Implement the full §7 taxonomy in `components/agent-profile/sessions/rows/` — one subcomponent per kind: `UserTextRow`, `AssistantTextRow`, `AssistantThinkingRow`, `ToolUseBashRow`, `ToolUseMcpRow`, `ToolUseSkillRow`, `ToolResultRow`, `MemoryLoadRow`, `CompactionPillRow`, `ProgressHookRow`, `ErrorLineRow`.
- Agent-frontmatter color resolver (§7.3) in `lib/agent-color.ts`; uses the same palette as `AgentList.tsx`.
- Legend strip (§7.5).
- Snapshot tests for each row kind.

**Ships if stopped here:** every row is distinct; MCP vs Skill are visually unmistakable.

### Phase 11 — Mobile polish + live tailing

- All remaining §8 touch affordances (long-press menu, swipe gestures, pinch density).
- `fs.watch` in the Rust reader — on `change` or `rename` events, re-mmap and broadcast `{"event":"tailed","timelineId":...,"newLines":[...]}` over a new NDJSON event channel.
- UI: ongoing sessions append in real-time; a subtle "live" chip shows at the bottom-right.
- SCEN-027 final: the full scenario now covers mobile viewport emulation + live-tail.

**Ships if stopped here:** we have the complete product vision — v2 is done.

### Phase ordering rationale

- Correctness (5) before UI rewrite (7) — no one wants to redesign on top of wrong numbers.
- Backend timeline (6) before UI timeline (7) — UI consumes the new backend; backend can land in isolation with tests.
- Context (8) and search (9) both read from the same Rust prefix structure and mmap — either order works, but context-first keeps the UI in a "data-complete" state before the more invasive SSE plumbing.
- Colorization (10) and mobile (11) are pure presentation work — last, where they carry least risk.

---

## 10. Risk register

| Risk | Phase | Description | Mitigation |
|---|---|---|---|
| R1 — RSS blowup on timelines with many files | 6 | Each constituent file's `SessionHandle` holds an mmap; 100 sessions × 2 GB mean 200 GB virtual mapping. macOS is fine with this (kernel pages on demand) but observability is poor. | Per-timeline handle cap (default 200 files). Keep mmaps but call `madvise(DONTNEED)` on off-screen files. Add a Rust metric `open_mmaps_bytes` surfaced via `/api/sessions-browser/_debug/open-sessions`. |
| R2 — Prefix-array build time on cold start | 6 | First `open_timeline` on a 10 M-line timeline scans every line — could take seconds. | Parallelize per-file via rayon; show a "preparing timeline…" loading state with a progress indicator driven by streamed `{"stage":"prefix","fileIndex":N/M}` NDJSON events. Cache prefix arrays on disk at `~/.aimaestro/timelines/<agentId>.prefix` (invalidated on any file mtime change). |
| R3 — Global-index drift on live-tail | 11 | Appending lines to an active session changes totalLines; naive clients paginate wrong. | `open_timeline` returns an epoch token; every pagination request carries it; Rust rejects requests against a stale epoch with a clear error that the UI handles by refreshing the manifest. |
| R4 — Ref-style parallel inline UI can become visually noisy | 7 | Subagent chains with many `tool_use` / `tool_result` pairs flood the scroll. | Collapse subagent blocks to a one-line summary by default; "expand" button on the spawn-chip expands inline. Split view is the escape hatch for deep debugging. |
| R5 — @tanstack/react-virtual row-height misestimation causes jump-on-expand | 7 | Expanding a tool-use row mid-scroll could shift the viewport. | Use `measureElement` with `overscan=8`; anchor scroll position to the expanding row's top so the row stays pinned. Covered by a Playwright assertion in the scenario. |
| R6 — Search SSE stream breaks on slow connections | 9 | Safari iOS drops EventSource after ~30 s of idle. | Server sends a keep-alive `event: ping` every 10 s; client reconnects with a cursor of "match id after N" so no matches duplicate. Fallback to polling mode if `EventSource` unavailable. |
| R7 — ripgrep dep adds ~400 KB to the Rust binary | 9 | musl builds already tight; shipping across platforms. | Gate PCRE2 behind a Cargo feature; default build uses pure-Rust `regex` backend. Verify musl build size stays under 3 MB. |
| R8 — Color/icon combinatorics overwhelm users | 10 | 20+ row kinds × 4 lanes = visual complexity. | Density toggle (§8.4 pinch gesture) defaults to comfortable; legend is always one tap away. User testing before shipping Phase 10. |
| R9 — Missing information from aggressive defaults | 10 | Collapsed tool-result rows mean users think content is gone. | Invariant: every row has a "view raw" affordance exposing the underlying JSONL. Phase 10's unit tests include "raw is always reachable". |
| R10 — Continuous transcript obscures session boundaries | 7 | Users get lost. | Session dividers are visually heavy (§3.7) and always on screen — the virtualizer never hides them unless they scroll off. Lane strip shows current session highlighted. |
| R11 — fs.watch on macOS misses rename-based writes | 11 | Claude Code sometimes rotates via tmp + rename. | Fallback polling every 2 s when the mmap length hasn't changed but the mtime has; re-open on mismatch. |
| R12 — Cross-session timestamp skew if the user changed clock | 6 | Order becomes wrong. | Document as a known limitation in `docs/SESSIONS-BROWSER.md`; add a "sort by mtime instead of timestamp" fallback toggle (local-only, per-tab, not Settings). |
| R13 — Losing v1's guarantee that users can pick a specific session | 7 | Some users want the old workflow. | Keep the "jump to session" dropdown surfaced under the parallel-lane strip — it's now navigation into the continuous transcript, not a disjoint mode. The dropdown reads the same manifest. |
| R14 — New dep `@tanstack/react-virtual` | 7 | First new Node runtime dep — user is dep-averse. | Already sanctioned as a future swap in the v1 `ChatTranscript.tsx` comments. The explicit TRDD promise to swap when variable heights are needed applies. No other new runtime deps in the whole plan. |
| R15 — The Rust reader's singleton architecture becomes a contention point under parallel scans | 9 | Single FIFO queue serializes requests. | Pipeline `search_timeline` at the Rust side (does the search in parallel internally and streams via the single NDJSON channel). Other requests queue normally. Benchmark shows the NDJSON write throughput is the bound — unchanged from v1. |

---

## 11. Non-goals (explicit scope fence)

To prevent reviewers from chasing ghosts:

- **No cross-project navigation.** The tab is per-agent. No "switch to another agent's sessions" affordance. No ref-style command palette across projects.
- **No settings/configuration UI.** No preferences panel for the Sessions tab. Auto-detect worktrees, subagents, token-limit per model. Retain only the two view controls (density via pinch, search scope via in-search toggle) — both are runtime-ephemeral, not persisted in Settings.
- **No authentication redesign.** `aim_session` cookie gate unchanged.
- **No export / download feature.** Read-only browsing only (stays consistent with TRDD §2 non-goals).
- **No session deletion.** The Sessions tab never mutates disk.
- **No cross-agent / cross-host merge.** The tab is bound to one agent on the local host.
- **No conversation summarization.** No LLM-assisted summaries in this feature.
- **No write-back.** Users cannot edit entries.
- **No Electron/desktop distribution fork.** We remain a Next.js surface.
- **No bulk analytics (heat maps, tool frequency charts, etc.).** Out of scope — separate TRDD.

---

## 12. Open questions for the user

The user's redirect was comprehensive but left the following points ambiguous. Surfacing them so we don't assume:

1. **Tab-or-inline default for subagent threads.** The hybrid decision above (inline by default, split on toggle) is our recommendation. Does the user prefer inline-only, split-only, or the hybrid?
2. **Search scope default.** `kind: substring` with `caseInsensitive: true` is v1. The comparison report notes ref's narrower scope (user+assistant text only) reduces false positives. Our current default is "everything" — keep?
3. **Density default.** Three densities (compact / comfortable / spacious) or two? v1 only has one effective density.
4. **Session-divider collapse behavior.** When the user scrolls into a very old session, should it be collapsed by default (compact summary row) or expanded? Collapsed-by-default would make a 6-month timeline feel lighter but hides data.
5. **Live-tail opt-in.** Phase 11 adds `fs.watch`. Should it be always-on (default) or user-toggled via a "Live" chip? User said mobile-first — live-tail over cellular might be surprising.
6. **Handling of extremely long single entries.** A single tool-result of 500 KB is plausible. Do we truncate in the row (with "expand full") or render the whole thing (risk of virtualizer height miscalculation)? Recommended: truncate at 8 KB with "expand" affordance.
7. **Precedence when the same `slug` appears under different `agentId`s.** Color hashing by slug vs agentId. Recommendation: by `agentId` (stable across sessions). Confirm?
8. **Worktree inclusion rule.** We auto-detect `<slug>--claude-worktrees-*`. Does the user also want to include worktrees that have been removed from disk but whose session files remain? Recommendation: yes — show them with a muted "orphan worktree" divider label.
9. **Should the integrated context panel include the new `cache_creation.ephemeral_1h_input_tokens` telemetry?** Not in v1, but available in JSONL. Recommendation: yes, in the per-phase summary only (not the main bars).
10. **Should we add a `tldr-stats`-style page-wide totals chip in the header?** The reference has nothing like it; v1 has a sticky "session totals" header which now becomes "timeline totals." Confirm the sticky header is desired.
11. **Scenario test latitude.** SCEN-027 currently has 21 steps. The redesign needs ~35 steps (cross-session scroll, subagent inline, split view, context scrubbing, streaming search, live-tail). Is it acceptable to grow the scenario, or should we spin off SCEN-028 for the cross-session parts?
12. **Source-of-truth for agent frontmatter color.** Agent `.md` files live in `.claude/agents/` and in `agents/` (some have no `color:` field at all). When missing, we hash from name. Does the user want a central registry instead?

---

## 13. Summary of what ships

- **v1 capabilities preserved:** every feature from Phases 1–4 continues to work. `session-browser-service.ts`, `jsonl-reader.ts`, the Rust reader, the 7-bucket breakdown, the 4 API routes, the aim_session auth gate, the `aimidx` sidecar index, the headless router mirrors, `docs/SESSIONS-BROWSER.md`, SCEN-027 — all intact (SCEN-027 is extended, not replaced).
- **v1 correctness fix:** token overcounting via `requestId` dedup (comparison report P0).
- **Beyond v1:**
  - Continuous cross-session transcript (main + subagents + worktrees) with session dividers.
  - Parallel-thread rendering (inline + optional split).
  - Integrated cumulative-from-start + exact-at-cursor context panel with phase minimap.
  - ripgrep-powered streaming regex search with cancellation.
  - Full message-kind color/icon taxonomy; MCP vs Skill distinct across three channels.
  - Touch-first layout with gestures; desktop unchanged or better.
  - Live-tail with `fs.watch` rebind.
  - Rich session-list metadata (first-user preview, ongoing flag, compaction count).
- **Explicitly out:** cross-project navigation, settings UI, auth changes, mutations of any kind.

---

### Critical Files for Implementation

- `~/ai-maestro/rust-tools/aim-jsonl-reader/src/main.rs`
- `~/ai-maestro/rust-tools/aim-jsonl-reader/src/context.rs`
- `~/ai-maestro/services/sessions-browser-service.ts`
- `~/ai-maestro/components/agent-profile/SessionsTab.tsx`
- `~/ai-maestro/components/agent-profile/sessions/ChatTranscript.tsx`