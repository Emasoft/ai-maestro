# IN-3 — Parallel Timeline Data Model for the Agent Lifeline Browser

**Scope:** read-only investigation. Define the data model for (a) a chronological event ruler, (b) a timestamped multi-column view of sessions/subagents running in parallel, (c) aggregation for 100+ concurrent lanes.

**Evidence base (sampled, not ingested whole):**
- Main session: `~/.claude/projects/-Users-USER-ai-maestro/42e2b5b0-df64-40c4-82a5-8f244b8cfe3e.jsonl` (616 records, 1.8 MB, Claude Code v2.1.62)
- 9 forked subagent sidecars: `42e2b5b0-…/subagents/agent-<id>.jsonl` (15–63 records each)
- Existing model: `types/sessions-browser.ts`, `lib/jsonl-reader.ts`, `lib/jsonl-reader-protocol.ts`, `services/sessions-timeline-service.ts`, `components/agent-profile/sessions/{ChatTranscript,useJsonlSession}.tsx/ts`

**Headline:** the *server-side* parallel-timeline model is already 90% built (TRDD-d46b42e9 "Phase 6"). Lanes, subagent enumeration, cross-file global ordering, and a Rust merge reader all exist and were verified against the live sample. The gap is (1) the **UI** still renders a single session as one vertical stream — it never consumes the multi-lane timeline API; and (2) the global ordering is a flat **merge index**, not a true **time-positioned axis** with one tick per event. Both gaps are additive, not rewrites.

---

## 1. LINKING — parent → child subagent tree: **FOUND (100% reconstructable)**

A main-session record that launches a subagent is an `assistant` record whose `message.content[]` contains a `tool_use` block with `name: "Task"` (or `"Agent"`). The link to the forked `subagents/agent-<id>.jsonl` is established through **three independent, mutually-confirming paths**. Verified: all 9 Task launchers in the sample map 1:1 onto the 9 sidecar files.

### 1a. The canonical key is `agentId` (NOT a uuid/parentUuid chain)

There is **no cross-file uuid linkage**. The subagent transcript is a *self-contained* tree: its first record has `parentUuid: null`, and the main launcher's `uuid` does **not** appear anywhere in the sidecar (verified by string search). Instead the discriminator is the short hex `agentId`, which appears in three places that all agree:

1. **The sidecar filename** — `agent-a43fb5ff08a1f64ae.jsonl` → `agentId = a43fb5ff08a1f64ae`.
2. **A top-level `agentId` field on every record inside the sidecar.** Confirmed: every record in each sidecar carries `agentId` equal to the filename id (single-valued set per file).
3. **The parent's `tool_result` text.** The `tool_result` block answering the launcher's `tool_use_id` contains, in its plain-text body, a line like:
   - synchronous (`Explore`): `agentId: a43fb5ff08a1f64ae (for resuming to continue this agent's work if needed)`
   - background (`run_in_background: true`): `Async agent launched successfully.\nagentId: a88495b0feccdc533 (internal ID - do not mention to user. …)`

   This is **unstructured text**, so a parser must regex `agentId:\s*([a-f0-9]+)` out of the result body. (It is also a security-flavoured string — Claude is told "do not mention to user" — but it is the durable link in the parent file.)

### 1b. A SECOND, *structured* relay path: `progress / agent_progress`

The main file ALSO carries `type: "progress"` records with `data.type: "agent_progress"`. These are the live streaming relay of subagent activity back into the parent. Each one carries **structured** linkage fields the text path lacks:
- `parentToolUseID` = the launcher's `tool_use.id` (e.g. `toolu_011t9DU9mWUaWoPkJG6MLVVi`)
- `toolUseID` = same value
- `data.agentId` = the child agentId
- `data.message` / `data.normalizedMessages` / `data.prompt` = a mirror of the subagent's turns

So the parent→child edge can be built **without** parsing tool_result text: join `progress.agent_progress.parentToolUseID` → the `tool_use.id` of the launcher, and `progress.agent_progress.data.agentId` → the sidecar file. Sample: 50 `agent_progress` records in the main file. **Recommendation: build the tree from `agent_progress` (structured) and use the tool_result regex only as a fallback.**

### 1c. Launch timestamp & parent→child→result timing — reconstructable

Verified timeline per launcher (a representative row):

```
a43fb5ff08a1f64ae (Explore, synchronous):
  launch(main tool_use) = 17:55:46.033   first(subagent rec) = 17:55:59.420
  last(subagent rec)    = 17:57:15.935   result(main)        = 17:57:16.017
```

- **Launch instant** = the launcher `assistant`/`tool_use` record's `timestamp`.
- **Subagent span** = `[min, max] timestamp` across its sidecar records (`first ≈ launch + a few s`).
- **Synchronous Task** (`Explore`, no `run_in_background`): `result(main) ≈ last(subagent)` — the parent blocks until the child finishes (the result text is written when the child returns).
- **Background Task** (`run_in_background: true`): `launch ≈ result(main)` (fire-and-return), and the subagent's real span extends *long after* the result record — e.g. `afca3a51` launched 17:59:32, result 18:01:32, but its sidecar ran until **18:07:13**. This is exactly why a parallel view is needed: background children overlap each other and overlap subsequent main-thread work.

### 1d. The tree

```
main session (sessionId 42e2b5b0…, isSidechain:false)
├── tool_use Task#1 (toolu_011t9…) ──launches──▶ agent-a43fb5ff…  [Explore, sync]
├── tool_use Task#2 (toolu_01PbQ…) ──launches──▶ agent-afca3a51…  [bg]
├── tool_use Task#3 …                          ▶ agent-ae952d77…  [bg]
└── … (9 total)                                ▶ … (9 sidecars)
```

Every subagent shares the parent's `sessionId` and carries `isSidechain: true`. **`sessionId` alone does NOT separate parent from child** — the `agentId` / filename does. (No nested grandchildren in this sample, but the same `agent_progress` mechanism would recurse: a subagent that itself spawns a Task would write its own `subagents/` dir; the resolver already walks worktree subagents too.)

---

## 2. EVENT TAXONOMY + TIMESTAMPS — **sufficient for one ruler tick per event**

### 2a. Timestamps

Every record carries `timestamp` as **ISO-8601 millisecond UTC** (`2026-02-27T17:55:28.866Z`). **0 of 616 records lack a timestamp.** Millisecond precision + universal presence = a per-event absolute time axis is fully reconstructable; ties (same-ms) break on file line order.

A few records additionally carry `durationMs` (`system / turn_duration`) and the tool_result text embeds `<usage>… duration_ms: 76591</usage>` for subagents — usable to draw a *span* (start→start+duration) rather than a point, for tool calls and whole subagents.

### 2b. Record `type` distribution (main file, 616 recs)

| `type` | count | notes |
|---|---|---|
| `progress` | 261 | streaming sub-events: `hook_progress` (209), `agent_progress` (50), `waiting_for_task` (2) |
| `assistant` | 190 | model turns; carry `message.content[]` blocks + `message.usage` |
| `user` | 139 | user bubbles + tool_result carriers |
| `queue-operation` | 14 | `enqueue` (7) / `remove` (7) — message-queue bookkeeping; `isSidechain: null` |
| `system` | 12 | `compact_boundary` (1), `stop_hook_summary`, `turn_duration` |

### 2c. Classifiable event kinds (one ruler tick each)

Derived from `type` + `message.content[].type` + `data.type`:

| Event kind | Source record | Discriminator |
|---|---|---|
| **user bubble** | `type:user` | `message.content` is a string OR `content[].type === 'text'` |
| **assistant text bubble** | `type:assistant` | `content[].type === 'text'` |
| **thinking** | `type:assistant` | `content[].type === 'thinking'` (13 in sample) |
| **tool_use (native)** | `type:assistant` | `content[].type === 'tool_use'`, `name ∈ {Read,Bash,Edit,Grep,Glob,Task}` |
| **tool_use (MCP/managed)** | `type:assistant` | `content[].type === 'tool_use'`, `name ∈ {TaskCreate,TaskUpdate,TaskOutput,…}` — MCP tools surface as `mcp__server__tool` names (none in this sample, but same block shape) |
| **subagent launch** | `type:assistant` | `tool_use.name ∈ {Task,Agent}` → special "fork" tick that opens a child lane |
| **tool_result** | `type:user` | `content[].type === 'tool_result'`, joined by `tool_use_id` (127 in sample) |
| **subagent progress** | `type:progress` | `data.type === 'agent_progress'` (live child relay; `parentToolUseID` + `data.agentId`) |
| **subagent completion** | last sidecar rec OR the matching `tool_result` text | end-of-span tick |
| **hook fire** | `type:progress` | `data.type === 'hook_progress'` (`data.hookEvent`, `data.hookName`, `data.command`) |
| **waiting / blocked** | `type:progress` | `data.type === 'waiting_for_task'` (`data.taskDescription`, `data.taskType`) |
| **compaction boundary** | `type:system` | `subtype === 'compact_boundary'` — `parentUuid:null` + `logicalParentUuid` bridges the gap |
| **turn duration** | `type:system` | `subtype === 'turn_duration'` (carries `durationMs`) |
| **stop-hook summary** | `type:system` | `subtype === 'stop_hook_summary'` (carries `hookCount`, `hookErrors`, `stopReason`, `preventedContinuation`) |
| **queue op** | `type:queue-operation` | `operation ∈ {enqueue,remove}` |

`assistant` content-block totals in sample: `thinking:13, text:50, tool_use:127`. `user` content totals: `string:11, text:1, tool_result:127`.

This is a richer taxonomy than the current `TranscriptLine` (which collapses to `role + isToolEvent + toolName`). The redesign needs a discriminated-union **`TimelineEvent`** type (defined in §6).

---

## 3. PARALLELISM — **one absolute time axis across main + all subagents: YES**

### What is reconstructable

Because (i) **every** record in main and in every sidecar carries an absolute ms timestamp, and (ii) the sidecars share the parent's `sessionId` and are linked by `agentId`/`parentToolUseID`, every event from every file can be placed on **one absolute time axis**. Rendering N parallel columns — one per lane (main + one per subagent + one per worktree) — with each event at its true timestamp is fully supported by the data. Overlap is real and visible: in the sample, sidecars `a88495b0` (18:01:32→18:04:16), `a06fc91c` (18:01:32→18:03:45), `afca3a51` (18:01:32→18:07:13), `ae952d77` (18:01:33→18:04:12) all run concurrently while the main thread continues — four background children live at once.

### What's missing / where data lives (CRITICAL)

- **Subagent records are NOT interleaved into the main file.** Verified: 0 of every sidecar's uuids appear in the main file. The full subagent turns live **only** in the sidecar. The main file holds a *partial mirror* via `agent_progress` (50 records vs ~300 total subagent records), so for the timeline you MUST open the sidecars — the main file alone undercounts subagent events by ~6×.
- **The link to the parent is `agentId`, not uuid.** A naive `parentUuid` tree walk will fail across the file boundary (it's `null` at each sidecar root). Use filename / top-level `agentId` / `agent_progress.parentToolUseID`.
- **No per-event server timestamp axis yet.** The Rust reader (`open_timeline`) sorts *files* by first-timestamp and emits a flat `globalLineIndex` merge order (verified in `services/sessions-timeline-service.ts:484` + `lib/jsonl-reader-protocol.ts` `TimelineRow{laneId, globalLineIndex, …}`). That is a *merge order*, not a *time position*. Each `TimelineRow` carries `laneId` and the raw record (which has the timestamp), so the **UI can re-derive the true time position from `raw.timestamp`** — but the global index does not encode it. The redesign should add a `tsMs:number` to each row server-side (cheap: parse the timestamp already on the record) so the client doesn't re-parse.

### Already-built server pieces to reuse (do NOT rebuild)

- `services/sessions-timeline-service.ts`:
  - `resolveTimelineSources(agentId)` — enumerates main files, `--claude-worktrees-*` files, and **subagent sidecars** (`listSubagentsForSession` reads `<projectDir>/<sid>/subagents/*.jsonl`, picking up `agentId`+`slug` from a `.meta.json` sidecar or the first-line fallback). **NOTE:** the docstring in `types/sessions-browser.ts:301-306` ("Zero in v0 of this resolver") is **STALE** — the service DOES enumerate subagents (lines 357-403). Update that comment.
  - `openTimeline(agentId)` — dispatches all files to Rust, returns a `TimelineManifest{files[], lanes[], totalLines}` with per-lane `firstTimestampIso`/`lastTimestampIso`/`lineCount`. Manifest is cached on a file-set fingerprint (`abs:size:mtime`).
  - `readTimelineRange / searchTimeline / contextAt` — already lane-aware.
- Lane id convention (already chosen): `main`, `worktree:<branch>`, `subagent:<slug>` (falls back to `subagent:<agentId[:8]>`).
- API routes already exist: `GET /api/sessions-browser/agents/:id/timeline`, `…/timelines/:tid/range`, `…/timelines/:tid/search`, `…/timelines/:tid/context-at`.
- **UI gap:** `useJsonlSession.ts` calls only the **single-session** `/sessions/:sid/range`; `ChatTranscript.tsx` renders ONE vertical stream (its "two-column layout" at line 552 is selection-list + content, not parallel lanes). No component consumes the multi-lane timeline today.

---

## 4. AGGREGATION for 100+ columns — concrete strategy (no event dropped)

The data shape (flat global rows tagged with `laneId` + `tsMs`, plus a manifest of lanes with first/last/count) supports the following layered rendering. The invariant is **every recorded event is representable** — collapsing is visual, never lossy.

### 4a. Layout primitive — a fixed time axis + virtualized lane band

- **Vertical = absolute time** (the ruler). One tick per *distinct* `tsMs` (or per event when expanded). Build the ruler from the union of all lanes' timestamps; render with a virtualizer (e.g. react-window/virtuoso) keyed on the merged-and-sorted `(tsMs, laneIndex, globalLineIndex)`.
- **Horizontal = lanes.** Each lane = one file (main / subagent / worktree). Manifest already gives `lanes[].{laneId, firstTimestampIso, lastTimestampIso, lineCount}` so lane bars/positions are known before any row is fetched.

### 4b. Lane density tiers (scales to 100+)

| Lanes visible | Mode | Per-event representation |
|---|---|---|
| 1–8 | **full columns** | each event = a bubble/row at its `tsMs`; tool calls collapsible |
| 9–30 | **thin columns** (~16–24px) | each event = a colored 1-tick cell (color by event kind); hover = popover with the bubble; click = expand that lane to full width |
| 31–100+ | **lane bucketing** | group lanes by `kind` + parent (`main`, `bg-subagents`, `worktree:<b>`); render each *group* as a swimlane heat-strip where every event is a sub-pixel-to-1px mark stacked by time; a count badge shows N events; expand a group → its lanes become thin columns → expand a lane → full column |

- **Expand/collapse one-by-one:** the manifest + per-lane `lineCount` lets the UI lazily fetch only the lane(s) the user expands via `readTimelineRange` filtered to that lane's `fileIndexes`. Collapsed lanes still show their full event *density* (from the manifest count + a cheap per-lane "minute histogram" the server can add), so **no event is hidden, only summarized**.
- **Virtualization across both axes:** only on-screen time-window × on-screen lanes are materialized. The flat `globalLineIndex` makes windowed range fetches trivial; add a `tsMs`-indexed secondary lookup server-side for "fetch everything between T0 and T1 across all lanes" so the ruler can page by time, not just by index.
- **Fork edges:** draw a connector from the parent's launch tick (`tool_use Task`, found via `agent_progress.parentToolUseID`) to the child lane's first tick — this makes the tree legible even at thin-column density.

### 4c. "Represents EVERY recorded event" guarantee

- Collapsed group strip = N marks (one per event) — visually dense but lossless; the count badge equals `Σ lane.lineCount`.
- Expanding never fetches a summary — it fetches the real rows. The summary tiers are pure presentation over the same complete row set.
- Compaction boundaries (`system/compact_boundary`) render as a full-width horizontal ruler band (they affect the whole session, not one lane) using `logicalParentUuid` to stitch the pre/post halves.

---

## 5. TOKEN / COST ATTRIBUTION per event

### Where `usage` lives

- **Per assistant turn (main + sidecars):** `message.usage` on `type:assistant` records. Verified keys: `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` (plus `cache_creation`, `service_tier`, `inference_geo`, `speed`, `iterations`, `server_tool_use`). 190 main + (9..27 per sidecar) usage-bearing records. The existing `MessageUsage` type (`types/sessions-browser.ts:200`) already normalizes the 4 token fields.
- **Per whole subagent:** the parent's `tool_result` text embeds `<usage>total_tokens: 83154\ntool_uses: 13\nduration_ms: 76591</usage>` — a roll-up the platform itself computed for that child. Parse this for a per-lane total that is authoritative (no need to sum the sidecar's per-turn usages, though that should agree).

### Roll-up model

- **Per bubble/event:** attach `usage` to the assistant event that carries it; user/tool_result/thinking events have no own usage (thinking tokens are folded into the assistant turn's `output_tokens`).
- **Per subagent / per lane:** sum `message.usage` across the lane's assistant records → compare against the parent's `<usage>total_tokens>`. Surface both (computed vs platform-reported) so drift is visible — same pattern the codebase already uses for context (`recordedSnapshot` vs heuristic, `ContextBreakdownResponse`).
- **Per session (top lane):** Σ main-thread assistant usage **+** Σ each subagent's reported `total_tokens` (children's tokens are NOT in the main file's usage records, so they must be added from the sidecars / tool_result rollups, else the session total undercounts by the subagent cost).
- **Cache economics:** show `cache_read_input_tokens` vs `input_tokens` per turn (high cache-read = cheap turn). Cost = price(model) applied to `input_tokens` (uncached) + `cache_creation_input_tokens` (write premium) + `cache_read_input_tokens` (read discount) + `output_tokens`; `modelId` for pricing comes from the assistant record / manifest (`TimelineBuckets.modelId`).

---

## 6. Proposed data model (additive over the existing Phase-6 types)

The existing `TimelineFile`, `TimelineFileKind`, `TimelineManifest`, `TimelineLaneSummary`, `VirtualRow` (in `types/sessions-browser.ts`) stay. Add a **normalized per-event layer** the UI renders from, and a **tsMs** on the wire row.

```ts
// 1) Add a true time coordinate to the wire row (server parses raw.timestamp once).
interface VirtualRow {            // existing — ADD:
  tsMs: number | null             // Date.parse(raw.timestamp); null only if a row truly lacks one
}

// 2) Discriminated union the UI builds from each VirtualRow.raw.
type TimelineEventKind =
  | 'user' | 'assistant-text' | 'thinking'
  | 'tool-use' | 'tool-result' | 'subagent-launch' | 'subagent-progress'
  | 'subagent-done' | 'hook' | 'waiting' | 'compact-boundary'
  | 'turn-duration' | 'stop-hook' | 'queue-op'

interface TimelineEvent {
  laneId: string                  // which column
  globalLineIndex: number         // stable merge order (tie-break)
  tsMs: number                    // absolute position on the ruler
  kind: TimelineEventKind
  // linkage
  agentId: string | null          // child lane id, for launch/progress/done
  parentToolUseId: string | null  // edge back to the launching tool_use
  toolUseId: string | null        // for tool-use ↔ tool-result join
  toolName: string | null         // native or mcp__server__tool
  // body (lazy — only when the lane/event is expanded)
  text?: string
  usage?: MessageUsage            // assistant turns only
  durationMs?: number             // tool spans / turn-duration / subagent rollup
  raw: unknown
}

// 3) Lane descriptor for the column header + density tiers.
interface TimelineLane {
  laneId: string
  kind: TimelineFileKind          // main | subagent | worktree-main | worktree-subagent
  parentLaneId: string | null     // for fork-edge drawing (main's laneId)
  agentId: string | null
  slug: string | null
  firstTsMs: number
  lastTsMs: number
  eventCount: number              // == TimelineLaneSummary.lineCount
  tokenTotal: number | null       // platform-reported <usage>total_tokens, when present
}
```

Server changes are minimal: (a) populate `tsMs` in the Rust `TimelineRow` (the timestamp is already on each record); (b) optionally add a `GET …/timelines/:tid/lanes` density endpoint returning per-lane per-minute histograms for the 100+-lane heat-strips; (c) fix the stale "Zero in v0" comment in `types/sessions-browser.ts:301-306`.

---

## 7. Concrete next steps (build order)

1. **Wire `tsMs` onto timeline rows** (Rust reader → `TimelineRow`/`VirtualRow`) so the client has a time coordinate without re-parsing.
2. **New UI hook `useTimeline(agentId)`** consuming `GET …/agents/:id/timeline` (manifest) + `…/timelines/:tid/range` (lane-tagged rows) — parallel to the existing single-session `useJsonlSession`.
3. **`TimelineView` component:** vertical absolute-time ruler + horizontal virtualized lanes; build `TimelineEvent[]` from rows via the §6 union; draw fork edges from `parentToolUseId`.
4. **Density tiers** (§4b) gated on visible-lane count; lazy per-lane fetch on expand.
5. **Token roll-up panel** reusing `MessageUsage` + parsing the per-subagent `<usage>` rollup; show computed-vs-reported drift.

**Bottom line:** the parent→child linking is fully recoverable (via `agentId` filename / top-level field / structured `agent_progress.parentToolUseID`), every event has a ms timestamp, subagent bodies live only in sidecars (must be opened, not derived from the main file), and a complete lane/manifest/global-order substrate already exists server-side. The redesign is an **additive UI + a `tsMs` field**, not a data-model rebuild.
