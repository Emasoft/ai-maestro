# JSONL Session Browser — comparison: AI Maestro vs `matt1398/claude-devtools`

**Date:** 2026-05-06 21:05 (local +0200)
**AI Maestro reference branch:** `feature/phase6-jsonl-rebase-test` @ commit `11c408d9`
**Upstream cloned at:** `downloads_dev/claude-devtools-compare/` (`6f67187`, master HEAD)
**Source TRDD:** `design/tasks/TRDD-d46b42e9-52fa-4f04-9be5-2fb4131fcdd1-jsonl-session-browser.md`

---

## 1. Executive summary

claude-devtools is a **standalone Electron desktop app** (~66 K LOC TS/TSX,
React + Zustand + Tailwind, packaged for macOS / Linux / Windows / Docker).
Its single job is post-hoc inspection of `~/.claude/` JSONL sessions: read,
chunk, render, search, export. It does NOT manage agents, run sessions, or
broker messaging — it's read-only debug tooling.

AI Maestro's JSONL browser is **embedded** in a tab of the agent profile
panel inside a much larger product (agent lifecycle, governance, messaging,
multi-host, kanban). Phases 1-5 of TRDD-d46b42e9 are shipped (Rust streaming
reader, 4 read-only routes, virtualized transcript, context breakdown panel,
search). Live tail + scroll-stability fixes landed today (commits
`cf8a5e64`, `2fcbf624`).

**Coverage estimate:** AI Maestro's browser implements ~40 % of what
claude-devtools has shipped as standalone product. The other 60 % is
cosmetic / debug-oriented affordances (per-tool viewers, command palette,
notification triggers, multi-pane layout, compaction graphs) that the TRDD
left "out of scope for v1" but that the user can clearly use today.

---

## 2. Side-by-side feature matrix

Legend: ✅ shipped, 🟡 partial, ❌ missing, ➖ N/A (out of scope)

| Capability | claude-devtools | AI Maestro | Notes |
|---|:---:|:---:|---|
| **Phase 1 — streaming reader** | ✅ Node fs streams + LRU cache | ✅ Rust binary (~2 600 LOC) over NDJSON stdio | AI Maestro is more memory-efficient on >500 MB files; claude-devtools relies on V8 heap. |
| **Phase 2 — read-only HTTP/IPC** | ✅ 4 IPC + 4 HTTP routes | ✅ 4 HTTP routes (`/list`, `/range`, `/context-breakdown`, `/search`) | Equivalent. |
| Session list (per project) | ✅ | ✅ | Both sort by mtime DESC, show size + lastModified, lazy `messageCount`. |
| First-user-message preview on list rows | ✅ "first message" snippet | ✅ Phase 5 metadata analyzer | Equivalent. |
| Ongoing-session flag | ✅ | ✅ | Both detect in-flight sessions. |
| Compaction-count badge | ✅ inline in list | ✅ Phase 5 analyzer field | Equivalent. |
| Virtualized transcript | ✅ react-virtual | ✅ Custom scroll/binary-search virtualizer (`ChatTranscript.tsx`) | Both render 10 K rows without jank. |
| **Live-tail (typing in terminal updates view)** | ✅ FileWatcher debounced 100 ms | ✅ 2 s polling + statSync cache invalidation | Just landed in `2fcbf624`. claude-devtools is reactive; ours is poll-based. |
| Per-message token badge (in/out/cache) | ✅ | ✅ `MessageBubble.tsx` | Equivalent. |
| Sticky aggregate-token header | ✅ | 🟡 | We compute `sumUsage` but don't display a sticky header card. Easy add. |
| **Context breakdown panel** | ✅ 7 categories, per-turn discriminated unions | 🟡 7 buckets total per session | We compute totals (systemPrompt / systemTools / mcpTools / customAgents / memory / messages / freeSpace / cacheRead). claude-devtools tracks PER-TURN injection objects with deep-link IDs. Big gap. |
| Per-turn token attribution | ✅ `ContextInjection` discriminated union (6 variants) | ❌ | We have a session total only. Implementing requires rust-side per-turn bucket tracking + a `ContextStats` shape on the wire. |
| @-mentioned-files tracking | ✅ `MentionedFileInjection` with disk-existence check | ❌ | We don't even attempt to detect `@filename` references. |
| Thinking-vs-text split | ✅ `ThinkingTextInjection` per turn | ❌ | We currently treat thinking as just another assistant text block. |
| Team-coordination tokens (SendMessage, TaskCreate, etc.) | ✅ `TeamCoordinationInjection` | ❌ | We don't surface AMP/Team tool overhead anywhere. |
| Context phases (compaction resets injections) | ✅ `ContextPhaseInfo`, `processSessionContextWithPhases` | ❌ | We don't model compaction at all in the breakdown. |
| **Compaction visualization** | ✅ `CompactBoundary.tsx` interactive expand/collapse | ❌ | Inline marker in the transcript showing where compaction occurred — we just render the messages contiguously without distinguishing the boundary. |
| **Tool call inspector (specialized viewers)** | ✅ Read / Edit / Bash / Glob / Grep / WebFetch / Task | 🟡 generic `ToolUseRow.tsx` | We render `tool_use` and `tool_result` as generic JSON-ish rows. claude-devtools has dedicated viewers: `CodeBlockViewer`, `DiffViewer`, `MarkdownViewer`, `MermaidViewer`. Big UX gap. |
| Inline diff viewer for Edit | ✅ `DiffViewer.tsx` | ❌ | We show old/new strings as raw text. |
| Syntax-highlighted Read | ✅ `CodeBlockViewer.tsx` + `syntaxHighlighter.ts` | ❌ | No syntax highlighting at all. |
| Markdown render of tool output | ✅ `MarkdownViewer` + `react-markdown` | ❌ | Plain text. |
| Mermaid render | ✅ `MermaidViewer.tsx` | ❌ | — |
| **Subagent execution trees** | ✅ `SubagentItem.tsx` + `ExecutionTrace.tsx` recursive | ❌ | When Claude spawns a subagent (Task tool), we don't render the subagent's tools as a nested tree — just inline. |
| Task/Subagent filtering | ✅ filters out duplicate Task tool_use when subagent exists | ❌ | We render both, leading to duplication when sessions reference task agents. |
| **Teammate messages (`<teammate-message>` tags)** | ✅ parsed and rendered as `TeammateMessageItem` cards | ❌ | We render the raw XML in the transcript. |
| Team detection metadata (`process.team`) | ✅ `SubagentResolver` enriches teammate metadata | ❌ | We don't model teams in the transcript view. |
| **Search (substring/regex, debounced, scroll-to-match)** | ✅ Cmd+F per-tab, Cmd+K global | 🟡 per-session search bar | We have substring search with prev/next match navigation in the active session. We do NOT have cross-session search nor a command palette. |
| Cross-session search | ✅ Cmd+K command palette | ❌ | — |
| Command palette (Cmd+K UX) | ✅ `CommandPalette.tsx` | ❌ | — |
| Multi-pane layout (multiple sessions side-by-side) | ✅ drag-and-drop tabs | ❌ | Only one session visible at a time. |
| Drag-and-drop tabs | ✅ | ❌ | — |
| **Notification triggers** (.env access, errors, high tokens, regex on any field) | ✅ `NotificationManager.ts` + UI | ❌ | We have AMP push-notifications but nothing field-driven on the JSONL stream. |
| Custom regex triggers | ✅ | ❌ | — |
| **Session export** | ✅ `sessionExporter.ts` (markdown / JSON) | ❌ | — |
| **SSH remote sessions** | ✅ reads `~/.ssh/config`, agent forwarding, key auth | ➖ | Out of scope: AI Maestro accesses remote agents through Tailscale + AMP, not SSH-bridged JSONL. |
| **Standalone Docker / web** | ✅ `docker compose up` → port 3456 | ➖ | AI Maestro is the host platform; running the JSONL browser standalone is not a use case. |
| **Theming (dark + light)** | ✅ CSS variables + `useTheme` | 🟡 dark by default; light theme experimental | Not blocking. |
| **Path-display utilities** (project decoder, encoded slash mapping) | ✅ `pathDecoder.ts` | ✅ `slugifyWorkingDirectory()` | Equivalent. |
| **JSONL parser type guards** | ✅ `isParsedRealUserMessage` etc. | 🟡 inline checks | We don't expose well-named guards; the renderer does ad-hoc shape checks. |
| **Test coverage** | ✅ Vitest, ~50 test files | ✅ Vitest, 11 + 20 + 26 = 57 tests across reader / hook / service | Comparable shape; ours is more focused on contract correctness, theirs on UI state slices. |

---

## 3. What we have that they don't

- **Embedded in a live agent-management UI.** Sessions tab is reachable
  from the Agent Profile panel — claude-devtools is a separate desktop
  app you alt-tab to.
- **Rust-backed reader with sparse sidecar index.** Memory profile is
  flat across multi-GB sessions. claude-devtools relies on V8.
- **Multi-host / Tailscale awareness.** The route layer takes a
  `?path=<abs>` so sessions on remote-but-mounted dirs resolve
  identically.
- **Live-tail polling with append-aware reader cache.** Today's commits
  `cf8a5e64` + `2fcbf624` make the transcript update as the agent types,
  with statSync-based cache invalidation. claude-devtools achieves the
  same via FileWatcher reactivity.
- **Stable-on-poll React effects.** After today's fix, polling does NOT
  reset transcript scroll or blank the breakdown panel. Sibling apps
  routinely get this wrong; our `sessionsRef` pattern is robust.
- **AIO-routed mutations.** No mutations from JSONL browser code (it's
  read-only) — but the surrounding agent-mutation surface goes through
  R21 AIO pipelines, which is materially better than ad-hoc IPC.

---

## 4. What's complete (parity or better)

- ✅ Streaming reader + open / close / read_range / search /
  context_breakdown / analyze_file_metadata commands.
- ✅ Session list with metadata-enriched rows (size, mtime, message
  count, first-user preview, ongoing flag, compaction count).
- ✅ Virtualized transcript at 10 K row scale.
- ✅ Per-message token badges (`in:.. out:.. cache:..`).
- ✅ Live-tail (post-`2fcbf624`).
- ✅ Cross-worker `?path=` resilience (SCEN-027 BUG-001 fix).
- ✅ Idle GC of reader handles (30 min TTL).
- ✅ Mode-coherence guards on the surrounding `.next/` build (today's
  `11c408d9`) — defensive, not strictly part of the browser.

---

## 5. What's partial (started but visibly thinner)

- 🟡 **Context breakdown.** Session-level totals only; no per-turn
  attribution, no compaction-aware phases, no thinking-vs-text split,
  no team-coordination overhead, no @-mention tracking.
- 🟡 **Search.** Substring within a single session; no regex toggle in
  UI (the route accepts `kind: 'regex'` but the search bar doesn't
  expose it), no cross-session aggregation, no command-palette shortcut.
- 🟡 **Tool rendering.** A single `ToolUseRow.tsx` renders every tool
  generically. No syntax highlighting, no diff viewer, no markdown,
  no mermaid.
- 🟡 **Aggregate-token header.** We compute `sumUsage()` but don't
  surface it as a sticky header card at the top of the transcript.
- 🟡 **Type guards** for message classification — the upstream
  `isParsedRealUserMessage` / `isParsedInternalUserMessage` etc.
  pattern is cleaner than our inline `r.role === 'user' && ...` checks.

---

## 6. What's missing entirely

In rough order of user-visible value:

1. **Specialized tool viewers** (Read syntax-highlight, Edit inline
   diff, Bash output formatting, Markdown / Mermaid render). High UX
   payoff per LOC.
2. **Subagent execution trees.** Today, when Claude spawns a Task /
   subagent, the subagent's tool calls render flat in the parent
   transcript. claude-devtools renders them as a collapsible nested
   tree with its own metrics rollup. Important for AI Maestro because
   we DO use subagents heavily (scenario-runner, parallel-fixer, etc.).
3. **Per-turn context-injection tracking.** The discriminated-union
   `ContextInjection` type with 6 variants + `ContextPhaseInfo` is the
   single biggest gap on the breakdown side. Required to ship a
   "what consumed this turn's tokens?" answer rather than
   "what consumed this session's tokens?".
4. **Compaction visualization** — `CompactBoundary` inline marker in
   the transcript with collapse/expand. Materially improves debugging
   sessions that have hit 200 K context.
5. **Teammate-message rendering.** Today AI Maestro embeds
   `<teammate-message>` tags from AMP and we render the raw XML. Should
   render as a styled card with sender + summary.
6. **Cross-session search / Cmd+K command palette.** Searching all of
   an agent's `.jsonl` files at once. Today we search within the
   currently-selected session only.
7. **Multi-pane layout** (multiple sessions / agents visible
   simultaneously). Less critical because AI Maestro can open multiple
   browser tabs each with a different agent, but native multi-pane
   would be nice.
8. **Notification triggers** on JSONL fields (`.env` access, errors,
   high-token turns, custom regex on any field). AI Maestro already
   has push notifications via AMP; the JSONL-driven ones are
   additional.
9. **Session export** to markdown / JSON. Useful for sharing debug
   evidence in TRDDs and PR descriptions.
10. **Aggregate-token sticky header.** Lowest LOC effort, biggest
    quick-win on transcript readability.

---

## 7. Recommended priority order to close the gap

Each item is sized as "S" (≤1 day), "M" (~3 days), "L" (≥1 week).

| Priority | Task | Size | Rationale |
|:-:|---|:-:|---|
| 1 | Sticky aggregate-token header | S | Already computing sumUsage; just needs a presentational component. |
| 2 | Specialized tool viewers (Read syntax-highlight, Edit diff) | M | Highest UX impact, no rust-side change required. |
| 3 | Subagent execution trees | M | AI Maestro uses subagents heavily — current rendering buries their work. |
| 4 | Teammate-message cards | S | Pure renderer work; the `<teammate-message>` tag is already in the data. |
| 5 | Compaction visualization | S | Detect compaction marker and render `CompactBoundary` inline. |
| 6 | Per-turn context-injection tracking | L | Requires rust-side bucket tracker + new wire shape + UI. Highest single-feature LOC cost. |
| 7 | Cross-session search + Cmd+K | M | Reuse existing search, add a global aggregator + keyboard shortcut. |
| 8 | Notification triggers | M | New rule engine + UI; nice but not critical. |
| 9 | Session export | S | Read existing range, format markdown. |
| 10 | Multi-pane layout | L | Significant Zustand/state-management refactor. |

If we can pick only ONE next: **#2 specialized tool viewers**. They are the
single most-visible difference between the two products to a user landing
on the Sessions tab and clicking into a session — claude-devtools "feels
real" because of those, and ours "feels like a JSONL dump".

If we can pick only TWO: add **#3 subagent trees** because it directly
addresses an AI Maestro-specific pain point (we have more subagents than
the average user).

---

## 8. Architectural notes worth borrowing

These design choices in claude-devtools transferred verbatim into our
codebase as recommended changes:

- **Discriminated-union `ContextInjection` type.** Already a TypeScript
  best practice but they push it harder than we do; would clean up our
  contextTracker considerably.
- **`isMeta` flag handling.** They distinguish "real user message" from
  "internal user message (tool result)" via the `isMeta: false` test.
  We have similar logic spread across the renderer; concentrating it
  into one type-guard module would help.
- **Chunk-based timeline.** Their `UserChunk` / `AIChunk` /
  `SystemChunk` / `CompactChunk` split is a clean way to model the
  transcript. Our current model treats every line as a TranscriptLine
  with a `role` discriminator — works but loses the natural grouping
  of "user turn → assistant chain → system" that the chunk model
  gives you.
- **Their tool-summary helpers** in `toolSummaryHelpers.ts` map
  every Claude Code tool to a single readable summary string — useful
  for our future specialized-viewer work to fall back on.
- **Their renderer-side LRU cache** for parsed JSONL rows (separate
  from the rust-side index). Keeps the React tree from re-parsing on
  scroll. We already get most of this from the virtualizer, but a
  parsed-row cache would help keyboard-navigation perf.

---

## 9. Where claude-devtools is OUT of scope for AI Maestro

Listing these explicitly so we don't accidentally over-build:

- **SSH remote sessions** — AI Maestro uses Tailscale + AMP for
  multi-host. SSH bridging is duplicate plumbing.
- **Standalone Docker deployment** — AI Maestro is the host. There's no
  scenario where we'd ship the browser as a separate container.
- **Electron packaging / installers** — we're a server-rendered web app.
- **Cross-platform builds (Windows .exe, Linux .deb/.rpm)** — same
  reason.
- **Homebrew cask** — same.
- **Cloud sync of preferences** — N/A, settings live in the agent
  registry.

---

## 10. One-screen summary

```
JSONL browser shipped state
═══════════════════════════════════════════════════════════════
            claude-devtools         AI Maestro          Δ
─────────────────────────────────────────────────────────────
Phase 1-2   ✅ shipped              ✅ shipped          parity
Phase 3 UI  ✅ rich tool viewers    🟡 generic rows     M effort
Phase 4-5   ✅ deep context model   🟡 session totals   L effort
Live tail   ✅ FileWatcher          ✅ poll + statSync  parity
Search      ✅ in + cross-session   🟡 in-session only  M effort
Subagents   ✅ recursive trees      ❌ flat             M effort
Teammates   ✅ card rendering       ❌ raw XML          S effort
Compaction  ✅ inline boundary      ❌ none             S effort
Notifs/triggers ✅ regex engine     ❌ none             M effort
Export      ✅ md/json              ❌ none             S effort
Multi-pane  ✅ drag-drop tabs       ❌ single session   L effort

Coverage:   ~60 % shipped, ~40 % gap.
Top quick wins (≤1d each): aggregate header, teammate cards,
compaction marker, session export.
Top high-value (M effort): tool viewers, subagent trees, search.
Top architectural (L effort): per-turn context tracking,
multi-pane layout.
```
