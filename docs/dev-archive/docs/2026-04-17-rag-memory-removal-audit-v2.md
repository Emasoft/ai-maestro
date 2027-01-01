# RAG-Based Memory System Removal Audit — v2

**Date:** 2026-04-17  
**Scope:** Complete removal of conversation RAG, long-term memory consolidation, CozoDB per-agent databases, and the `@huggingface/transformers` / `onnxruntime-node` embedding stack.  
**Critical constraint:** The AgentSubconscious timer/scheduler loop, Cerebellum, and all non-memory subconscious duties MUST be preserved.

---

## 1. Subconscious/Memory Coupling Analysis

The `AgentSubconscious` class (`lib/agent.ts`) is the primary coupling surface. It conflates timer infrastructure (preserve) with memory callbacks (remove).

### Timer inventory

| Timer field | Purpose | Verdict |
|---|---|---|
| `memoryTimer` | Fires `maintainMemory()` periodically | REMOVE callback, keep timer infrastructure |
| `consolidationTimer` | Schedules 2AM consolidation via `scheduleConsolidation()` | REMOVE |
| `initialDelayTimer` | Staggers first run | REMOVE the memory-specific arm |
| `messageTimer` | Calls `checkMessages()` (push notifications replaced polling) | KEEP (deprecated, config-gated) |

### Memory-coupled methods in `AgentSubconscious` (lib/agent.ts)

| Method | Lines | Action |
|---|---|---|
| `maintainMemory()` | ~419 | REMOVE — calls `runIndexDelta`, guarded by `conversationIndexerEnabled` kill-switch |
| `scheduleConsolidation()` | ~281 | REMOVE — schedules 2AM CronJob |
| `runConsolidation()` | ~325 | REMOVE — POSTs to `/api/agents/${agentId}/memory/consolidate` |
| `triggerConsolidation()` | ~360 | REMOVE — public trigger for manual consolidation |

### Non-memory methods in `AgentSubconscious` — KEEP

| Method | Lines | Why Keep |
|---|---|---|
| `checkMessages()` | ~466 | Deprecated inter-agent message polling, non-memory |
| `writeStatusFile()` | ~757 | Writes `~/.aimaestro/agents/{id}/status.json` for dashboard |
| `getStatus()` | ~725 | Returns `SubconsciousProcessStatus` (needs memory fields stripped) |
| `start()` / `stop()` | various | Timer lifecycle management |
| `setActivityState()` | various | Active/idle/disconnected interval adaptation |

### Status file fields

`writeStatusFile()` writes memory fields to the status JSON that `config-service.ts` reads back. After removal, the following fields must be removed from the status file schema and from `StatusFileContent` (config-service.ts line 77):

- `memoryCheckInterval` (line 83)
- `lastMemoryRun` (line 85)
- `lastMemoryResult` (line 87)
- `totalMemoryRuns` (line 89)
- `cumulativeMessagesIndexed` (line 91)
- `cumulativeConversationsIndexed` (line 92)
- `consolidation` (line 93–100)

---

## 2. Direct Implementation Files — REMOVE ENTIRELY

These files implement the RAG/memory feature and have no other purpose.

### lib/rag/ (entire directory — 11 files)

| File | Role |
|---|---|
| `lib/rag/embeddings.ts` | ONLY location of `@huggingface/transformers` import; exports `embedTexts()`, `vectorToBuffer()`; model `Xenova/bge-small-en-v1.5` |
| `lib/rag/ingest.ts` | JSONL conversation ingestor; called by `index-delta.ts` |
| `lib/rag/search.ts` | Hybrid search: semantic + BM25/RRF; called by `agents-memory-service.ts` and `lib/search-utility.ts` |
| `lib/rag/id.ts` | ID generation helpers for RAG records |
| `lib/rag/keywords.ts` | Keyword extraction for BM25 |
| `lib/rag/code-indexer.ts` | Code graph indexing using CozoDB; called by `agents-graph-service.ts` |
| `lib/rag/db-indexer.ts` | DB schema graph indexing using CozoDB; called by `agents-graph-service.ts` |
| `lib/rag/doc-indexer.ts` | Documentation indexing using CozoDB; called by `agents-docs-service.ts` |
| `lib/rag/pg-introspector.ts` | PostgreSQL schema introspection for graph; called by `agents-graph-service.ts` |
| `lib/rag/code-parser.ts` | AST parser used by `code-indexer.ts` |
| `lib/rag/parsers/` | Sub-directory with language-specific parsers |
| `lib/rag/schema.cozo` | CozoDB schema definition file |

### lib/memory/ (entire directory — 6 files)

| File | Role |
|---|---|
| `lib/memory/consolidate.ts` | LLM-driven memory extraction (Ollama or Claude); called by `agents-memory-service.ts` |
| `lib/memory/search.ts` | Long-term memory vector search; called by `agents-memory-service.ts` |
| `lib/memory/claude-provider.ts` | Claude API provider for consolidation |
| `lib/memory/ollama-provider.ts` | Ollama provider for consolidation |
| `lib/memory/types.ts` | Memory types (`LongTermMemory`, `MemoryCategory`, etc.) |
| `lib/memory/index.ts` | Barrel re-exports |

### CozoDB schema files

| File | Role |
|---|---|
| `lib/cozo-db.ts` | `AgentDatabase` class; wraps `cozo-node`; initializes RAG + Memory + Phase5 schemas on construction |
| `lib/cozo-schema-rag.ts` | RAG tables: `messages`, `msg_vec`, `conversations`, HNSW index |
| `lib/cozo-schema-memory.ts` | Long-term memory tables; also defines `MemoryCategory` enum used in routes |
| `lib/cozo-schema-simple.ts` | Simple/lighter schema variant; used by `index-delta.ts` |
| `lib/cozo-schema.ts` | Agent/session/project graph schema; also uses `escapeForCozo` |
| `lib/cozo-schema-phase5.ts` | Playback/transcript/export tables; only used by `lib/playback-manager.ts` (which is NOT called by production playback service) |
| `lib/cozo-utils.ts` | `escapeForCozo()` utility; imported by `config-service.ts` (line 33), `agents-graph-service.ts`, `agents-docs-service.ts`, `lib/cozo-schema.ts` |

Note: `lib/cozo-utils.ts` (`escapeForCozo`) is also used by `config-service.ts` line 33 — but grep of config-service.ts reveals this import is used nowhere in the file body for its actual CozoDB operations (the function is imported but the config-service only reads status files). This import should be removed from `config-service.ts` when removing CozoDB.

### Delta indexer

| File | Role |
|---|---|
| `lib/index-delta.ts` | Core delta indexing engine; imports `cozo-db`, `cozo-schema-simple`, `rag/ingest`; called by `maintainMemory()` directly and via HTTP |

---

## 3. Integration Files — MODIFY (not delete entirely)

These files serve other purposes but contain memory-coupled code that must be surgically removed.

### lib/agent.ts

The central runtime file. Keep the file. Remove:
- `maintainMemory()` method body (~line 419)
- `scheduleConsolidation()` method (~line 281)
- `runConsolidation()` method (~line 325)
- `triggerConsolidation()` method (~line 360)
- `memoryTimer` and `consolidationTimer` instance fields
- `import('./index-delta')` dynamic import inside `maintainMemory()`
- `AgentDatabase` instantiation inside `Agent.initialize()` (~line 823); remove `this.db` field and `getDatabase()` accessor (~line 887)
- Registration of `MemorySubsystem` inside `Agent.initialize()` — keep `VoiceSubsystem` registration
- All `SubconsciousStatus` memory fields forwarded through `getStatus()`

### lib/agent-startup.ts

`discoverAgentDatabases()` (line 22) discovers agents by scanning for `agent.db` directories. After removal, there will be no `agent.db` files, so this discovery mechanism will find nothing. Options:
- Rewrite to discover from `registry.json` directly (simpler)
- OR keep the function but make it scan `registry.json` instead of filesystem DB dirs

`initializeAllAgents()` (line 59) currently triggers the full DB init chain. After removal it just needs to start subconscious for all registry agents.

### lib/agent-db-sync.mjs

This file (`lib/agent-db-sync.mjs`) is used by `server.mjs` at startup to sync CozoDB databases. It directly imports `cozo-node` at line 93 as last-resort fallback. After removal, this entire file can be deleted or replaced with a no-op stub if `server.mjs` references it.

### lib/transcript-export.ts

Imports `AgentDatabase` from `./cozo-db` (line 11) and queries the `messages` CozoDB table via `fetchMessages()`. After removing CozoDB, this file must be rewritten to source transcripts from JSONL files directly (which is how conversations are already stored on disk at `~/.claude/projects/`). The export formats (JSON, Markdown, CSV, plaintext) can be preserved.

### lib/search-utility.ts

Imports `AgentDatabase` from `lib/cozo-db` and wraps `lib/rag/search` functions. Remove entirely or replace with a stub returning empty results.

### lib/playback-manager.ts

Imports `lib/cozo-db` and `lib/cozo-schema-phase5`. However, `services/agents-playback-service.ts` (line 47) contains the comment: `// TODO: Load playback state from CozoDB (Phase 5 -- this file is a placeholder)` and returns hardcoded/mock data. `lib/playback-manager.ts` is NOT actually called by the production playback service. Safe to remove; playback API will continue to return placeholder data.

### services/agents-memory-service.ts (~1207 lines)

Remove entirely except for `getMetrics()` (line 1152) and `updateMetrics()` (line 1171) which are file-registry-based and not CozoDB-dependent. These two functions must be extracted to a separate service file (e.g., `services/agents-metrics-service.ts`) before the main file is deleted.

### services/agents-subconscious-service.ts

Modify (do not delete). Remove:
- `db.getMemoryStats()` call in `getSubconsciousStatus()` (lines 27–36)
- `memoryStats` field from the returned data object (line 59)
- `consolidation` field from the returned data object (line 58) — this is populated from `status.consolidation` which itself will be removed
- `triggerSubconsciousAction()` `'consolidate'` case (lines 84–94)

The `'index'` action (lines 97–106) already returns a no-op message and can also be removed.

### services/config-service.ts

Modify to strip memory fields from subconscious status aggregation:
- Remove `import { escapeForCozo } from '@/lib/cozo-utils'` (line 33)
- Remove `MemoryRunResult` import from `@/types/subconscious` (lines 37–38)
- Strip memory fields from `StatusFileContent` interface (lines 83–100)
- Strip memory fields from `AgentStatus` interface (lines 110–118)
- Remove all `totalMemoryRuns`, `lastMemoryRun`, `lastMemoryResult`, `cumulativeMessagesIndexed`, `cumulativeConversationsIndexed` aggregation logic in `getSubconsciousStatus()` (lines 424–468)
- Remove `rag_database` reference at line 849

### services/agents-graph-service.ts

This service imports from `lib/rag/code-indexer`, `lib/rag/db-indexer`, `lib/rag/pg-introspector`, and `lib/cozo-utils`. All graph features (code graph, DB schema graph) live in `lib/rag/`. Since `lib/rag/` is being removed entirely, `agents-graph-service.ts` must also be removed or gutted. The routes `app/api/agents/[id]/graph/code` and `app/api/agents/[id]/graph/db` will need to be either removed or return 410 Gone.

Decision required: graph features (code graph visualization, DB schema graph) live entirely in `lib/rag/`. If graph visualization in the UI (`components/AgentGraph.tsx`, `components/GraphVisualization.tsx`) is also being removed, this is straightforward. If graph UI is kept, a non-CozoDB replacement for graph storage is needed.

### services/agents-docs-service.ts

Imports `lib/rag/doc-indexer` and `escapeForCozo` from `lib/cozo-utils`. Documentation indexing/search feature is entirely RAG-backed. Remove the service and its routes (`app/api/agents/[id]/docs`).

### lib/system-settings.ts

Remove `conversationIndexerEnabled: boolean` field (line 17) and its default value (line 21). Update `SystemConfig` interface in `config-service.ts` to drop this field.

---

## 4. API Route Classification

### Routes to REMOVE entirely

| Route | File | Reason |
|---|---|---|
| `GET/POST /api/agents/[id]/memory` | `app/api/agents/[id]/memory/route.ts` | Pure memory |
| `GET/POST/PATCH /api/agents/[id]/memory/consolidate` | `app/api/agents/[id]/memory/consolidate/route.ts` | Pure memory |
| `GET/DELETE/PATCH /api/agents/[id]/memory/long-term` | `app/api/agents/[id]/memory/long-term/route.ts` | Pure memory; imports `MemoryCategory` from `lib/cozo-schema-memory` |
| `GET/POST /api/agents/[id]/search` | `app/api/agents/[id]/search/route.ts` | RAG search only |
| `GET/POST /api/agents/[id]/tracking` | `app/api/agents/[id]/tracking/route.ts` | Memory index tracking tables |
| `POST /api/agents/[id]/index-delta` | `app/api/agents/[id]/index-delta/route.ts` | Delta indexing |

### Routes to MODIFY (keep, strip memory fields)

| Route | File | Change |
|---|---|---|
| `GET/POST /api/agents/[id]/subconscious` | `app/api/agents/[id]/subconscious/route.ts` | Route stays; service changes propagate through |
| `GET /api/subconscious` | `app/api/subconscious/route.ts` (via config-service) | Remove memory aggregate fields from response |
| `GET/POST /api/agents/[id]/database` | `app/api/agents/[id]/database/route.ts` | Calls `agents-graph-service.ts`; remove or return 410 if graph removed |

### Routes with memory-adjacent metrics — KEEP but extract

| Route | File | Change |
|---|---|---|
| `GET/POST /api/agents/[id]/metrics` | `app/api/agents/[id]/metrics/route.ts` | Imports from `agents-memory-service` but uses only file-based `getMetrics`/`updateMetrics`; redirect import to new `agents-metrics-service.ts` |

### Routes using CozoDB indirectly — assess separately

| Route | File | Status |
|---|---|---|
| `GET/POST /api/agents/[id]/export` | `app/api/agents/[id]/export/` | Uses `lib/transcript-export.ts` which queries CozoDB `messages` table; needs rewrite to read JSONL directly |
| `GET/POST /api/agents/[id]/playback` | `app/api/agents/[id]/playback/route.ts` | Calls placeholder service, effectively no CozoDB dependency in production |

---

## 5. UI Components and Hooks Analysis

### Components to REMOVE entirely

| Component | File | Reason |
|---|---|---|
| `MemoryViewer` | `components/MemoryViewer.tsx` | Full UI for long-term memory; calls `/api/agents/${agentId}/memory/long-term` and `/api/agents/${agentId}/memory/consolidate` |

### Components to MODIFY

| Component | File | Change Required |
|---|---|---|
| `SubconsciousStatus` | `components/SubconsciousStatus.tsx` | Remove display of `totalMemoryRuns`, `cumulativeMessagesIndexed`, `lastMemoryRun`, `lastMemoryResult`; keep running/stopped indicator |
| `AgentSubconsciousIndicator` | `components/AgentSubconsciousIndicator.tsx` | Remove `memoryStats` display (totalMessages, totalConversations, totalVectors), `lastMemoryRun`, `totalMemoryRuns`; keep running/idle indicator |
| `WorkTree` | `components/WorkTree.tsx` | `rebuildMemory()` function (line 221) calls `/api/agents/${agentId}/memory` then `/api/agents/${agentId}/index-delta`; remove this function and its UI trigger |
| `AgentList` | `components/AgentList.tsx` | Imports and renders `SubconsciousStatus` (line 38, 1449); update to render trimmed version |

### Components to assess (graph visualization)

| Component | File | Dependency |
|---|---|---|
| `AgentGraph` | `components/AgentGraph.tsx` | Calls `/api/agents/${agentId}/graph/code` — entirely RAG/CozoDB backed |
| `GraphVisualization` | `components/GraphVisualization.tsx` | Calls `/api/agents/${agentId}/graph/code` and `/graph/db` |

If graph visualization is also being removed, `AgentGraph.tsx` and `GraphVisualization.tsx` must be removed and their usage sites in `app/page.tsx` and `components/zoom/AgentCardView.tsx` cleaned up.

### app/page.tsx

- Line 17: `import { AgentSubconsciousIndicator }` — keep (component stays, trimmed)
- Lines 62–63: `const MemoryViewer = dynamic(...)` — REMOVE
- Line 1077: `<MemoryViewer ...>` — REMOVE
- Line 907: `<AgentSubconsciousIndicator ...>` — keep (component stays)

### components/zoom/AgentCardView.tsx

- Lines 42–44: `const MemoryViewer = dynamic(...)` — REMOVE
- Line 293: `<MemoryViewer ...>` — REMOVE

---

## 6. Skills, Scripts, and External Tools

### Shell scripts to REMOVE

| File | Reason |
|---|---|
| `scripts/memory-search.sh` | Wraps `/api/agents/${agent_id}/search` RAG endpoint |
| `scripts/memory-helper.sh` | Helper for memory API calls |

### Graph shell scripts — assess separately

| File | Status |
|---|---|
| `scripts/graph-index-delta.sh` | Calls `/api/agents/${id}/index-delta` via the graph API; remove if graph feature removed |
| `scripts/graph-find-related.sh` | Graph query script |
| Other `scripts/graph-*.sh` files | All graph-feature scripts |
| `install-graph-tools.sh` | Installs graph shell tools; update or remove |

### Settings route reference

`app/api/settings/host-tools/route.ts` line 140 lists `graph-describe.sh`, `graph-find-callers.sh`, `graph-index-delta.sh` as required tools. This validation must be updated or removed when graph tools are removed.

### scripts/remote-install.sh

Line 428 includes `graph-describe.sh`, `graph-find-callers.sh`, `graph-find-callees.sh` in an install array. Update or remove these entries.

---

## 7. Dependency Analysis

### package.json — npm packages to REMOVE

| Package | Line | Purpose | Safe to Remove? |
|---|---|---|---|
| `@huggingface/transformers` (^3.8.1) | 46 | Embedding model loading; used ONLY in `lib/rag/embeddings.ts` | Yes — zero other imports |
| `onnxruntime-node` (^1.21.0) | 70 | ONNX runtime for model inference; peer of `@huggingface/transformers` | Yes |
| `cozo-node` (^0.7.6) | 59 | Embedded CozoDB database; used by `lib/cozo-db.ts`, `lib/agent-db-sync.mjs` | Yes — after all CozoDB code removed |

All three packages are large native binaries. Removing them will meaningfully reduce `node_modules` size and eliminate native build dependencies (`.node` files).

### Internal dependency chain

```
@huggingface/transformers + onnxruntime-node
  ← lib/rag/embeddings.ts
      ← lib/rag/ingest.ts
          ← lib/index-delta.ts
              ← lib/agent.ts (maintainMemory)
              ← app/api/agents/[id]/index-delta/route.ts
              ← services/agents-memory-service.ts

cozo-node
  ← lib/cozo-db.ts
      ← lib/agent.ts (Agent class)
      ← lib/agent-db-sync.mjs
      ← lib/transcript-export.ts
      ← lib/playback-manager.ts
      ← lib/cozo-schema-*.ts
      ← services/agents-memory-service.ts
      ← services/agents-graph-service.ts
      ← services/agents-docs-service.ts
```

---

## 8. Documentation Mentions

### CLAUDE.md

`CLAUDE.md` lines 228–241 ("Subconscious runs LOCAL to the agent" + "Subconscious timers") explicitly documents `maintainMemory()` and `triggerConsolidation()` as subconscious timer callbacks, and references CozoDB (`~/.aimaestro/agents/<id>/`) as the target of local file access. These sections must be updated to reflect post-removal reality.

The statement at line 234 — "The subconscious does NOT need remote API calls to access agent data - everything is local" — remains accurate but the motivation changes (no more DB writes).

### docs_dev files

`docs_dev/skill-governance-compatibility-P10.md` line 78 mentions `memory-search` skill as read-only. If the skill is removed, remove this reference.

No dedicated memory removal planning docs exist yet in `docs_dev/`.

---

## 9. Storage Files and Runtime Artifacts

### Per-agent database files

- Location: `~/.aimaestro/agents/{uuid}/agent.db` (SQLite via CozoDB)
- One file per agent; size varies based on indexed conversation history
- Safe to delete after removing all CozoDB code
- No other application component reads these files outside of `lib/cozo-db.ts` and `lib/agent-db-sync.mjs`

### Status files (KEEP)

- Location: `~/.aimaestro/agents/{uuid}/status.json`
- Written by `writeStatusFile()` in `AgentSubconscious` — this function must be preserved
- After removal, the file will no longer contain memory-specific fields
- `config-service.ts` reads these files for the global `/api/subconscious` endpoint — the reader must be updated to ignore removed fields

### Kill switch / system settings

`lib/system-settings.ts` has `conversationIndexerEnabled: boolean` (default `true`). This is the kill switch checked at `lib/agent.ts:425` inside `maintainMemory()`. When `maintainMemory()` is removed, the kill switch itself becomes dead code and should be removed from the settings schema.

---

## 10. Tests Analysis

There are **no dedicated RAG/memory test files** in the test suite. The `tests/` directory was fully audited; no file imports from `services/agents-memory-service`, `lib/cozo-db`, `lib/cozo-schema-*`, `lib/rag/`, `lib/memory/`, or `lib/index-delta`. The 26 test files that matched a broad `memory|cozo|rag|embed` search all used those words in comments or string literals unrelated to the memory system (e.g., "in-memory fsStore" means a vitest mock, not CozoDB).

**Risk:** Removing these files will not break any existing tests. However, no tests existed to validate memory behavior, so post-removal regression can only be detected via integration/E2E tests or manual verification.

**Recommendation:** After removal, add a smoke test that confirms the subconscious timer starts and `writeStatusFile()` fires correctly without memory dependencies.

---

## 11. Risks and Hidden Dependencies

### Risk 1 — Agent startup discovery breaks silently (HIGH)

`lib/agent-startup.ts` discovers agents by scanning `~/.aimaestro/agents/` for **directories** that contain `agent.db`. After removing CozoDB, no `agent.db` files will exist, so `discoverAgentDatabases()` will return an empty array and no subconscious processes will start. This is a silent regression — the server starts cleanly but no background processing happens.

**Fix:** Before removing CozoDB code, rewrite `discoverAgentDatabases()` to discover agents from `registry.json` instead of the filesystem DB dirs. This is actually cleaner and aligns with the "registry as source of truth" principle documented in CLAUDE.md line 212.

### Risk 2 — agents-metrics-service extraction must precede agents-memory-service deletion (HIGH)

`getMetrics()` and `updateMetrics()` in `services/agents-memory-service.ts` (lines 1152–1200) are NOT memory-coupled — they use `getAgentFromFileRegistry`/`incrementAgentMetric` from `lib/agent-registry.ts`. The `app/api/agents/[id]/metrics/route.ts` imports from `agents-memory-service`. If `agents-memory-service.ts` is deleted before extracting these two functions, the metrics API will break.

**Fix:** Extract `getMetrics()` and `updateMetrics()` to `services/agents-metrics-service.ts` and update the route import BEFORE deleting `agents-memory-service.ts`.

### Risk 3 — transcript-export.ts queries CozoDB `messages` table (MEDIUM)

`lib/transcript-export.ts` uses `AgentDatabase` to query the `messages` table. After removing CozoDB, transcript export will fail with a runtime error. This affects `app/api/agents/[id]/export/`. The fix is to rewrite `fetchMessages()` to read directly from JSONL files — which is the same data source that was indexed into CozoDB in the first place.

### Risk 4 — lib/agent-db-sync.mjs called from server.mjs at startup (MEDIUM)

`lib/agent-db-sync.mjs` is imported/called in `server.mjs` at server startup to create missing `agent.db` files. After removing CozoDB:
- If `server.mjs` still calls `syncAgentDatabases()`, it will fail to import `cozo-node`
- Verify `server.mjs` reference and remove the call

**Action:** Check `server.mjs` for `import.*agent-db-sync` and remove the sync call.

### Risk 5 — cozo-utils.ts imported by config-service.ts (LOW)

`services/config-service.ts` line 33 imports `escapeForCozo` from `lib/cozo-utils`. However, no use of `escapeForCozo` appears in the config-service code body — it is an unused import. Removing `lib/cozo-utils.ts` will cause a TypeScript compile error unless this import is also removed.

### Risk 6 — MemoryCategory type used in long-term route (LOW)

`app/api/agents/[id]/memory/long-term/route.ts` imports `MemoryCategory` from `lib/cozo-schema-memory`. Since the entire route is being removed, this is automatically resolved when the route file is deleted. No other file imports `MemoryCategory`.

### Risk 7 — agents-graph-service and agents-docs-service are entirely RAG-backed (MEDIUM)

Both services live outside `lib/rag/` but are entirely backed by it:
- `services/agents-graph-service.ts` — imports from `lib/rag/code-indexer`, `lib/rag/db-indexer`, `lib/rag/pg-introspector`
- `services/agents-docs-service.ts` — imports from `lib/rag/doc-indexer`

If these services are not removed, they will fail to import after `lib/rag/` is deleted. Graph visualization components (`AgentGraph.tsx`, `GraphVisualization.tsx`) will also break. The removal scope must extend to include these services and their routes, or they must be replaced before `lib/rag/` is deleted.

### Risk 8 — headless-router.ts routes include index-delta (LOW)

`services/headless-router.ts` line 1107 registers a POST route for `/api/agents/:id/index-delta` calling `runDeltaIndex`. When `agents-memory-service.ts` is removed, this route registration will fail at import time. The headless-router import block at line 67 includes `runDeltaIndex` — remove this import and the route registration block.

### Risk 9 — WorkTree component "Rebuild Memory" button (LOW)

`components/WorkTree.tsx` has a `rebuildMemory()` function (line 221) that calls `/api/agents/${agentId}/memory` (POST) then `/api/agents/${agentId}/index-delta` (POST). After removing these routes, clicking this button will show a silent failure. The button must be removed from the UI.

### Risk 10 — Status file stale-data problem on upgrade (LOW)

Existing `status.json` files will contain `lastMemoryRun`, `totalMemoryRuns`, etc. fields after deployment. `config-service.ts` reads these files and will attempt to aggregate removed fields. The updated reader must gracefully handle both old-format files (with memory fields) and new-format files (without). Use `|| 0` / `|| null` defaults, which the current code already does, so this is low risk.

---

## 12. Feature Surface Description

What is being removed, as visible to an end user:

1. **Conversation memory indexing** — automatic background indexing of all Claude Code conversation JSONL files into CozoDB for semantic search
2. **Semantic search over conversations** — `/api/agents/[id]/search` endpoint and any UI using it (hybrid BM25 + vector search with Reciprocal Rank Fusion)
3. **Long-term memory consolidation** — nightly 2AM LLM-extracted memory summaries stored in a warm/long-term tier with categories
4. **Long-term memory viewer** — `MemoryViewer.tsx` tab showing memory cards with edit/delete
5. **Memory rebuild button** — "Rebuild Memory" action in WorkTree component
6. **Subconscious memory stats** — `totalMemoryRuns`, `lastMemoryRun`, `cumulativeMessagesIndexed` fields in SubconsciousStatus and AgentSubconsciousIndicator UI
7. **Code graph indexing** — `AgentGraph.tsx` code dependency graph visualization backed by `lib/rag/code-indexer.ts`
8. **DB schema graph** — PostgreSQL schema visualization backed by `lib/rag/db-indexer.ts`
9. **Documentation indexing** — `lib/rag/doc-indexer.ts` for indexing markdown docs
10. **Transcript export via DB** — export feature currently reads from CozoDB `messages` table (will be rewritten to read JSONL directly)
11. **Per-agent CozoDB databases** — `~/.aimaestro/agents/{uuid}/agent.db` files (multiple GB per agent for active users)
12. **Heavy native dependencies** — `@huggingface/transformers` (350MB+ with models), `onnxruntime-node` (100MB+ native binary), `cozo-node` (native binary)

---

## 13. Phased Removal Plan

Execute in strict order. Each phase must build and pass `yarn test` before proceeding.

---

### Phase 0 — Preparation (no deletions)

**Goal:** Extract the two non-memory functions from `agents-memory-service.ts` before it is deleted, and rewrite agent discovery before removing CozoDB.

1. Create `services/agents-metrics-service.ts` containing `getMetrics()` and `updateMetrics()` extracted verbatim from `agents-memory-service.ts`
2. Update `app/api/agents/[id]/metrics/route.ts` to import from `services/agents-metrics-service`
3. Rewrite `lib/agent-startup.ts` `discoverAgentDatabases()` to read from `registry.json` instead of scanning for `agent.db` dirs
4. Verify build: `yarn build && yarn test`

---

### Phase 1 — Remove timer callbacks from AgentSubconscious

**Goal:** Disable all memory timer callbacks without deleting the timer infrastructure or any downstream file.

1. In `lib/agent.ts`, remove `maintainMemory()`, `scheduleConsolidation()`, `runConsolidation()`, `triggerConsolidation()` method bodies (replace with no-op stubs initially)
2. Remove `memoryTimer` and `consolidationTimer` fields and their `clearInterval`/`clearTimeout` cleanup
3. Remove `AgentDatabase` construction from `Agent.initialize()` and remove `getDatabase()` method
4. Remove `MemorySubsystem` registration from `Agent.initialize()`
5. Update `getStatus()` to drop memory fields (`memoryCheckInterval`, `lastMemoryRun`, etc.)
6. Update `writeStatusFile()` to not write memory fields
7. Update `lib/agent.ts` imports to remove `./index-delta`, `./cozo-db`, `./cerebellum/memory-subsystem` references
8. Verify build: `yarn build && yarn test`

---

### Phase 2 — Remove memory-specific service and API routes

**Goal:** Delete the memory service and its routes. Strip memory from subconscious service and config service.

1. Delete `services/agents-memory-service.ts`
2. Delete API route files: `memory/route.ts`, `memory/consolidate/route.ts`, `memory/long-term/route.ts`, `search/route.ts`, `tracking/route.ts`, `index-delta/route.ts`
3. Remove `index-delta` and `memory` route registrations from `services/headless-router.ts`
4. Modify `services/agents-subconscious-service.ts` to remove `db.getMemoryStats()` call, `memoryStats` return field, and `'consolidate'` action case
5. Modify `services/config-service.ts` to remove `escapeForCozo` import, `MemoryRunResult` import, and memory aggregation fields from `getSubconsciousStatus()`
6. Remove `conversationIndexerEnabled` from `lib/system-settings.ts`, `SystemConfig` interface in `config-service.ts`, and its handler in `app/api/config/route.ts`
7. Verify build: `yarn build && yarn test`

---

### Phase 3 — Remove UI components and update remaining components

**Goal:** Remove memory viewer UI. Strip memory fields from subconscious status components.

1. Delete `components/MemoryViewer.tsx`
2. Remove `MemoryViewer` dynamic import and usage from `app/page.tsx` (lines 62–63, 1077)
3. Remove `MemoryViewer` dynamic import and usage from `components/zoom/AgentCardView.tsx` (lines 42–44, 293)
4. Strip memory display fields from `components/SubconsciousStatus.tsx` (`totalMemoryRuns`, `cumulativeMessagesIndexed`, `lastMemoryRun`)
5. Strip memory display fields from `components/AgentSubconsciousIndicator.tsx` (`memoryStats`, `lastMemoryRun`, `totalMemoryRuns`)
6. Remove `rebuildMemory()` function and its UI button from `components/WorkTree.tsx`
7. Verify build: `yarn build && yarn test`

---

### Phase 4 — Remove graph and docs services (decision gate)

**Goal:** Remove the graph/docs features that are exclusively RAG-backed.

*Requires explicit decision: are graph visualization features (AgentGraph, GraphVisualization) being removed?*

If yes:
1. Delete `services/agents-graph-service.ts` and `services/agents-docs-service.ts`
2. Delete `app/api/agents/[id]/graph/` and `app/api/agents/[id]/docs/` routes
3. Delete `components/AgentGraph.tsx` and `components/GraphVisualization.tsx`
4. Update `app/api/agents/[id]/database/route.ts` to return 410 or remove it
5. Remove graph tool references from `app/api/settings/host-tools/route.ts`

If no (keep graph/docs features):
- A non-CozoDB replacement for graph storage must be designed before removing `lib/rag/`
- This is a blocker for Phase 5

8. Verify build: `yarn build && yarn test`

---

### Phase 5 — Remove CozoDB library files

**Goal:** Remove all CozoDB schema files and `lib/cozo-db.ts`.

Prerequisites: Phase 4 complete. No remaining importer of `lib/cozo-db.ts` or any `lib/cozo-schema-*.ts`.

1. Rewrite `lib/transcript-export.ts` to read JSONL files directly (removes `AgentDatabase` dependency)
2. Verify `lib/playback-manager.ts` is truly unreachable from production — then delete it
3. Delete `lib/cozo-db.ts`
4. Delete `lib/cozo-schema-rag.ts`, `lib/cozo-schema-memory.ts`, `lib/cozo-schema-simple.ts`, `lib/cozo-schema.ts`, `lib/cozo-schema-phase5.ts`
5. Delete `lib/cozo-utils.ts` (after confirming zero remaining importers)
6. Delete or rewrite `lib/agent-db-sync.mjs` — check `server.mjs` for import and remove the call
7. Delete `lib/agent-db-sync.ts` (TypeScript companion)
8. Verify `server.mjs` no longer references `agent-db-sync`
9. Verify build: `yarn build && yarn test`

---

### Phase 6 — Remove RAG and memory library directories

**Goal:** Delete `lib/rag/` and `lib/memory/` entirely.

Prerequisites: Phase 5 complete. No remaining importer.

1. Delete `lib/rag/` (entire directory: 11 files + parsers subdirectory)
2. Delete `lib/memory/` (entire directory: 6 files)
3. Delete `lib/index-delta.ts`
4. Delete `lib/search-utility.ts`
5. Verify build: `yarn build && yarn test`

---

### Phase 7 — Remove scripts, tools, and update docs

**Goal:** Remove shell scripts, update installation scripts and documentation.

1. Delete `scripts/memory-search.sh`
2. Delete `scripts/memory-helper.sh`
3. If graph removed: delete `scripts/graph-*.sh` files
4. Update `scripts/remote-install.sh` to remove graph tool install references
5. Update `install-graph-tools.sh` (remove or update)
6. Update `CLAUDE.md` sections on subconscious timers (lines 228–241) to remove memory references
7. Update `types/subconscious.ts` to remove `MemoryRunResult`, `MemoryStats`, and memory fields from `SubconsciousProcessStatus` and `GlobalSubconsciousStatus`
8. Verify build: `yarn build && yarn test`

---

### Phase 8 — Remove npm packages

**Goal:** Remove native dependencies.

Prerequisites: Phase 6 complete. Zero remaining imports of these packages.

1. `yarn remove @huggingface/transformers onnxruntime-node cozo-node`
2. Verify `package.json` no longer lists these packages
3. Verify `yarn build && yarn test`

---

### Phase 9 — Data cleanup (production)

**Goal:** Remove per-agent database files from production machines.

1. Back up all `~/.aimaestro/agents/{uuid}/agent.db` files to cold storage (optional but recommended)
2. Delete all `agent.db` files: `find ~/.aimaestro/agents -name "agent.db" -delete`
3. Verify `discoverAgentDatabases()` (rewritten in Phase 0) correctly discovers agents via registry

---

### Summary table

| Phase | Key Action | Files Touched | Blocking Risk |
|---|---|---|---|
| 0 | Extract metrics service, rewrite agent discovery | 3 files modified | Risk 1, 2 |
| 1 | Disable memory timer callbacks | `lib/agent.ts` | None if Phase 0 done |
| 2 | Delete memory service + API routes, strip services | 10+ files deleted/modified | Risk 5, 8 |
| 3 | Remove memory UI | 5+ files modified, 1 deleted | None |
| 4 | Remove graph/docs services (decision gate) | 6+ files | Risk 7 |
| 5 | Remove CozoDB library files | 8+ files deleted | Risk 3, 4 |
| 6 | Remove lib/rag/ and lib/memory/ | 20+ files deleted | None if Phase 5 done |
| 7 | Scripts + docs cleanup | 5+ files | None |
| 8 | Remove npm packages | `package.json` | Phase 6 must be complete |
| 9 | Production data cleanup | `~/.aimaestro/agents/*/agent.db` | Phase 1–8 deployed |
