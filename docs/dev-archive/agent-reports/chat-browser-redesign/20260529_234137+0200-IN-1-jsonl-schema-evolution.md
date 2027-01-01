# IN-1 — Claude Code JSONL schema evolution vs the chat-history browser data layer

Read-only investigation. Maps how the Claude Code conversation `.jsonl`
schema evolved between an OLD sample (Claude Code 2.1.62–2.1.63,
`claude-opus-4-6`) and a RECENT sample (2.1.142→2.1.156, spanning
`claude-opus-4-7` and `claude-opus-4-8` incl. the 1M-context window),
and pins down exactly what the browser's data layer + context panel must
change to match.

**Headline:** The single most important finding is a **live regression** —
the recorded `/context` snapshot parser (`local-context-breakdown.ts`)
**silently drops the entire snapshot for every modern session** because
Claude Code REMOVED the "Autocompact buffer" line from `/context` output,
and the parser hard-requires it (`autocompactBuffer === null` → return
`null`). Confirmed against both snapshot encodings in the RECENT file.

## Samples

| | OLD | RECENT |
|---|---|---|
| File | `42e2b5b0-…jsonl` | `404c1511-…jsonl` |
| Lines / size | 616 / 1.9 MB | 36,126 / 35 MB |
| CC versions | 2.1.62, 2.1.63 | 2.1.142, .145, .146, .148, .150, .154, .156 |
| Models w/ usage | opus-4-6, haiku-4-5 | opus-4-7, opus-4-8, `<synthetic>` |
| Bare aliases seen | `haiku` (2) | `opus` (9), `sonnet` (4) |
| `/context` snapshots | 0 | 2 (one `system/local_command`, one `user/isMeta`) |
| `isCompactSummary:true` | (n/a) | 5 |
| `compact_boundary` records | 0 | 5 |
| `redacted_thinking` blocks | 0 | 3 |
| `isSidechain:true` | 0 | 0 (subagents are separate files) |

---

## 1. Distinct record `type`s — OLD vs RECENT

`grep -oE '"type":"[a-z_-]+"' | sort | uniq -c`. Note these counts include
nested `"type"` inside `message`/content blocks (e.g. `"type":"message"`
== assistant-message envelope; `"type":"text"`/`"thinking"`/`"tool_use"`/
`"tool_result"` == content blocks), so the table mixes top-level record
types and inner block types — both matter to the parser.

### OLD (14 type strings)
```
214 assistant        151 tool_result      261 progress
214 message          151 tool_use          50 agent_progress
165 user             108 text             209 hook_progress
151 direct            13 thinking           14 queue-operation
 12 system             2 waiting_for_task
```

### RECENT (39 type strings)
```
6173 assistant      9701 hook_success      919 last-prompt
6173 message        6751 system            919 permission-mode
4715 user          12356 attachment       4062 queue-operation
2588 tool_use       2024 hook_additional_context
2588 tool_result    2635 (tool_result)    2588 direct (legacy stream)
2536 text           1216 thinking          471 task_reminder
 140 mode            91 file-history-snapshot
 48 authentication_error   46 (synthetic model rows)
 33 queued_command  32 error    26 tool_reference  21 hook_non_blocking_error
 20 file  18 create  18 deferred_tools_delta  18 skill_listing
 16 overloaded_error  11 mcp_instructions_delta  8 date_change  8 diagnostics
  8 update  5 compact_file_reference  5 invoked_skills  5 task_status
  4 command_permissions  2 edited_text_file  2 hook_cancelled
```

### NEW top-level record types in RECENT (absent in OLD)
`attachment`, `hook_success`, `hook_additional_context`,
`hook_non_blocking_error`, `hook_cancelled`, `last-prompt`,
`permission-mode`, `mode`, `task_reminder`, `task_status`, `queued_command`,
`file`, `file-history-snapshot`, `create`, `update`, `edited_text_file`,
`skill_listing`, `invoked_skills`, `tool_reference`, `deferred_tools_delta`,
`mcp_instructions_delta`, `compact_file_reference`, `command_permissions`,
`date_change`, `diagnostics`, `authentication_error`, `overloaded_error`,
`error`. (OLD-only types now gone: `progress`, `agent_progress`,
`hook_progress`, `waiting_for_task` — replaced by the `hook_*`/`task_*`
families.)

### NEW assistant content-block types
RECENT assistant `message.content[]` blocks: `thinking` (1216),
`text` (2371), `tool_use` (2588), **`redacted_thinking`** (3, found by
grep). OLD had only `text`/`thinking`/`tool_use`. `redacted_thinking` is
the genuinely new block type.

### Thinking block shape (load-bearing)
```json
{"type":"thinking","thinking":"<reasoning>","signature":"Ep…=="}
```
The reasoning text lives in the **`thinking`** field, NOT `text`. Thinking
signatures are large opaque base64 blobs (the 2.1.x thinking-signature
feature). `redacted_thinking` blocks carry no readable field at all.

### NEW top-level record fields (union across assistant/user/system)
| Field | On record types | Meaning |
|---|---|---|
| `entrypoint` | all | `"claude-desktop"` etc. — launch surface |
| `isMeta` | user, system | synthesized/diagnostic record (e.g. the markdown `/context` snapshot) |
| `promptId` | user | groups a prompt's records |
| `origin` | user | prompt origin |
| `mcpMeta` | user | MCP-sourced metadata |
| `isVisibleInTranscriptOnly` | user | (also in OLD) render-only marker |
| `attributionPlugin`, `attributionSkill` | assistant | which plugin/skill produced the turn |
| `isApiErrorMessage`, `apiErrorStatus`, `error` | assistant, system | API-error envelopes |
| `subtype` | system | `stop_hook_summary`, `turn_duration`, `away_summary`, `scheduled_task_fire`, `api_error`, `compact_boundary`, `local_command` |
| `level` | system | log level on system records |
| `compactMetadata` | system (`compact_boundary`) | `{trigger, preTokens, postTokens, durationMs, preCompactDiscoveredTools[]}` |
| `hookCount`, `hookErrors`, `hookInfos`, `durationMs`, `hasOutput` | system | hook/telemetry detail |
| `toolUseResult` | user | rich tool-result sidecar |
| `logicalParentUuid`, `stopReason`, `retryAttempt`, `maxRetries`, `retryInMs`, `preventedContinuation`, `messageCount` | system | retry/telemetry |
| `sourceToolAssistantUUID`, `toolUseID` | user, system | tool linkage (`sourceToolAssistantUUID` also in OLD) |

`parentUuid`, `sessionId`, `isSidechain`, `requestId`, `slug`,
`timestamp`, `gitBranch`, `cwd`, `userType`, `version` exist in BOTH —
not new. **`isSidechain` is `false` on every record in both samples**;
subagent transcripts are stored in separate `<sid>/subagents/*.jsonl`
files (already resolved by `resolveTimelineSources`/`TimelineFile`), so
`isSidechain` is NOT a usable in-record subagent marker.

### The `usage` object — evolution
| Field | OLD (2.1.62) | RECENT (2.1.142–.156) |
|---|---|---|
| `input_tokens` | ✓ | ✓ |
| `output_tokens` | ✓ | ✓ |
| `cache_read_input_tokens` | ✓ | ✓ |
| `cache_creation_input_tokens` (flat) | ✓ | ✓ (still present) |
| `cache_creation` `{ephemeral_5m_input_tokens, ephemeral_1h_input_tokens}` | ✓ (nested already) | ✓ |
| `service_tier` | ✓ | ✓ |
| `inference_geo` | ✓ | ✓ |
| `server_tool_use` `{web_search_requests, web_fetch_requests}` | ✗ | ✓ NEW |
| `iterations` (array) | ✗ | ✓ NEW (always `[]` here) |
| `speed` | ✗ | ✓ NEW (`"standard"`) |

**Verified empirically (all 6,173 usage records in RECENT):** the flat
`cache_creation_input_tokens` is ALWAYS present, ALWAYS equals
`ephemeral_5m + ephemeral_1h`, never absent, never mismatched — even on
2.1.154/2.1.156 records. **The task hypothesis that 2.1.152 reports
cache-creation ONLY via the nested breakdown is NOT confirmed by this
data.** Treat it as a future-proofing concern, not a present bug: read
the flat field, but fall back to summing the nested ephemerals if the
flat field is ever absent.

---

## 2. Required data-layer changes, per file

### A. `types/sessions-browser.ts`

| # | Change | Evidence |
|---|---|---|
| A1 | `MessageUsage` (line 200) only has `inputTokens/outputTokens/cacheReadTokens/cacheCreationTokens`. Optionally add `cacheCreation5m`/`cacheCreation1h` (from nested `cache_creation`) so the panel can show ephemeral split, and `serverToolUse`. Not strictly required, but the nested data is now richer than the flat field. | usage table above |
| A2 | `RawRecord.message.usage` / `usage` inline types (useJsonlSession.ts 43–55, mirrored here conceptually) miss `cache_creation`, `server_tool_use`, `iterations`, `speed`, `service_tier`, `inference_geo`. Add the nested `cache_creation` shape so the fallback sum (A-fallback below) is type-safe. | usage table |
| A3 | `RecordedContextSnapshotWire` (line 146) hard-codes `autocompactBuffer: number`. Since the CLI dropped that line, make it `autocompactBuffer: number \| null` (or `?`) end-to-end. Also add optional `systemTools`/`mcpTools` because the NEW markdown form lists "MCP tools (deferred)" and "System tools (deferred)" as their own categories. | §3 + snapshot extract |
| A4 | `ContextElementsWire.autocompactBuffer` is `ConstantBucketWire` (line 189) — keep, but its note must say "reserved internally; no longer surfaced by /context". | §3 |
| A5 | No type knows about `redacted_thinking` / `thinking`-as-content. If the redesign wants to render reasoning, add a `thinkingText?` field to `TranscriptLine` (line 213) and a `hasRedactedThinking?` flag. | content-block scan |

### B. `lib/jsonl-reader.ts`

**No usage/model/context logic lives here** (verified by grep — it is pure
file I/O: range reads + substring/regex search). **Zero changes needed**
for schema evolution. The schema-sensitive code is entirely in the Rust
reader + `local-context-breakdown.ts`. (One soft note: it's the byte/line
reader, so it is automatically robust to new record types — they pass
through as opaque lines.)

### C. Rust reader — `rust-tools/aim-jsonl-reader/src/context.rs`

| # | Change | Evidence (line) |
|---|---|---|
| C1 | **Model-limit bug (HIGH).** `context_limit_for_model` returns **1,000,000 for ANY `claude-opus-4*`** (335–341). Plain Opus 4.6/4.7/4.8 default to **200K**; only the `[1m]` extended-context variant is 1M. This over-reports free space by 800K for standard-context Opus sessions. Fix: default opus-4 to 200K and only return 1M when the model id (or the recorded snapshot) signals the 1M variant. Better: have the heuristic DEFER to the recorded snapshot's own `/ <limit>` when one exists. | 335–341 |
| C2 | **Bare-alias miss.** `opus`/`sonnet`/`haiku` aliases (seen 9/4 times in RECENT) don't match `claude-opus-4*` → fall to DEFAULT 200K. Add alias matches (`m == "opus"` etc.) — though opus alias should map to the family default, NOT auto-1M. | model id counts |
| C3 | `usage_field` (328) reads only the FLAT `cache_creation_input_tokens`. Fine today (flat always present & equal to nested sum), but add a fallback: if flat absent, sum `usage.cache_creation.{ephemeral_5m,ephemeral_1h}_input_tokens`. Future-proofs against the 2.1.152 hypothesis. | usage table |
| C4 | `classify` cache-creation attribution (221–227): first cache-creation → `system_prompt`, rest → `messages`. With 1h-ephemeral caching now dominant (`ephemeral_1h_input_tokens` carries the whole prompt), this heuristic still works but should be reviewed against the recorded snapshot's much smaller `System prompt` (2.2k) vs what cache_creation attributes. Low priority — the recorded snapshot is the truth source when present. | 221–227 |
| C5 | `BUILTIN_TOOL_NAMES` (33–37) is stale vs new tools: missing `CronCreate/Delete/List`, `TaskCreate/Update/Get/List/Stop`, `Team*`, `EnterWorktree/ExitWorktree`, `ListMcpResourcesTool/ReadMcpResourceTool`, `SendMessage`. New tools fall through to `system_tools` anyway (else-branch, 254–256) so the bucket total is unaffected, but if any per-tool attribution is ever added, refresh this list. | 33–37 + compactMetadata.preCompactDiscoveredTools |
| C6 | The classifier ignores the new top-level types (`hook_success`, `attachment` ×12356, `queue-operation`, `task_reminder`, …) — correct, they don't consume model context. No change required, but worth a comment that the `_ =>` arm (268) now swallows ~30 new types intentionally. | type counts |

### D. `useJsonlSession.ts`

| # | Change | Evidence (line) |
|---|---|---|
| D1 | `HIDDEN_RECORD_TYPES` (81–92) does NOT list the ~28 new noise types. `hook_success` (9701), `attachment` (12356), `queue-operation` (4062), `task_reminder` (471), `mode` (140), `hook_additional_context` (2024), `tool_reference`, `skill_listing`, `deferred_tools_delta`, `mcp_instructions_delta`, `date_change`, `diagnostics`, `command_permissions`, `queued_command`, `authentication_error`, `overloaded_error`, `error`, `create`/`update`/`file`/`edited_text_file`, `compact_file_reference`, `invoked_skills`, `last-prompt` (already in), etc. These currently fall to `extractRole`→`'system'` and, if they have no text, are caught by the `t==='system'` empty-content heuristic (123–126) — but many are NOT `type:'system'`, so they render as empty `USER`/`SYSTEM` rows and clutter the transcript (the exact bug the set was created to fix). **Add the new types to the set.** | 81–128 |
| D2 | `extractText` (130–148) only pulls `b.text` from content blocks → **`thinking` and `redacted_thinking` content is silently dropped** (thinking text is in `b.thinking`, not `b.text`). For the redesign, optionally extract `b.thinking` into a separate `thinkingText` so reasoning can be shown collapsed. Today this is "lost but harmless"; flag for the redesign. | 130–148 |
| D3 | `extractUsage`/`extractUsage`-derived `MessageUsage` (150–166) reads only the four flat fields. Add nested fallback: if `cache_creation_input_tokens` absent, sum `u.cache_creation.{ephemeral_5m,ephemeral_1h}_input_tokens`. Optionally expose the ephemeral split + `server_tool_use`. | usage table |
| D4 | `sumUsage` (243–259) is correct given D3 (it sums whatever `extractUsage` produced). No standalone change beyond inheriting the nested fallback. NOTE it does NOT dedupe by `requestId` (the Rust `context.rs` does — 200–204). If `sumUsage` ever drives a displayed "total tokens" number, retried turns (same `requestId`) will be double-counted. Consider mirroring the dedupe. | 243–259 |
| D5 | There is **no `contextLimitForModel` in this file** (grep confirmed). The TS limit lives in `local-context-breakdown.ts` (846). So C1's fix is needed in TWO places: Rust `context.rs` AND `local-context-breakdown.ts` — they are independent mirrors and BOTH have the `claude-opus-4*`→1M bug. | grep |
| D6 | `extractToolInfo` (168–210) handles top-level `tool_use`/`tool_result` and content-array `tool_use`, but NOT the new top-level `tool_reference` record type (26). If those should render as tool rows, add handling; otherwise add to HIDDEN set (D1). | type counts |

### E. CONTEXT PANEL — `ContextBreakdownPanel.tsx`

The panel is a pure renderer of the server `ContextBreakdownResponse` +
`recordedSnapshot`. It does NOT itself parse JSONL. Its issues are
downstream of the parser:

| # | Change | Evidence (line) |
|---|---|---|
| E1 | **Misses nested cache_creation? — N/A at panel level.** The panel renders `breakdown.cacheRead` only as a number; it has **no dedicated `cacheRead` bucket** in the `BUCKETS` array (69–76: systemPrompt, systemTools, mcpTools, customAgents, memory, skills, messages, autocompactBuffer, freeSpace). `cacheRead` is read elsewhere (453+ uses `modelContextLimit`) but the cache_creation ephemeral split is never surfaced. If the redesign wants to show "X cached (5m) / Y cached (1h)", the panel + wire types (A1/A2) must carry it. | 69–76 |
| E2 | **Drops cacheRead?** `cacheRead` survives on the wire (`ContextBreakdownResponse.cacheRead`, types line 112) and Rust emits it (context.rs 103), but the panel BUCKETS array doesn't render it as a visible segment — it's effectively invisible in the bars/pillar view. Add a cacheRead bucket or a header stat. | BUCKETS 69–76 |
| E3 | **Opus 4.8 / 1M limit:** the panel takes `breakdown.modelContextLimit` verbatim (453, 564, 582) — so it's correct IFF the server (C1/D5) computes the limit correctly. Today, for a standard-context Opus session the server hands it 1M (the bug), so the panel draws 1M and under-fills the bar. Fix is server-side (C1/D5); panel needs no change once the server is right. `formatTokenNumber` already handles ≥1M (`.toFixed(2)}M`, line 95). | 95, 453 |
| E4 | **Thinking tokens:** the panel has no thinking/reasoning segment. Thinking tokens are folded into `output_tokens` at the message level (so they're inside `messages`), which matches Claude's own `/context` (no separate thinking line). No required change — but note the bucket "Messages" silently includes reasoning. | context.rs 258–262 |
| E5 | **Autocompact buffer bucket** (75) and its drill-down (381–396) assume a real number. Since `recordedSnapshot.autocompactBuffer` is now `null` for modern sessions (§3), the recorded-vs-heuristic comparison column for that row must gracefully render "—" instead of comparing against `null`. `recordedKey: 'autocompactBuffer'` (75) will read `null`. | 75, 271–276 |
| E6 | The "missing inventory" warning (271–276) fires when the snapshot reports tokens for a bucket but the local enumerator returns none. With the new "MCP tools (deferred)"/"System tools (deferred)" snapshot categories (which the heuristic buckets as systemTools/mcpTools), verify the comparison maps them correctly once A3/§3 land. | 271–276 |

---

## 3. The `/context` snapshot capture format — CHANGED, parser BROKEN

### Where it lives (two encodings, both in RECENT)
The full `/context` breakdown appears in **two** records per invocation:
1. `type:"system", subtype:"local_command"` — `content` is a single
   string with ANSI escapes + the dice-glyph context meter (this is what
   `parseRecordedContextSnapshot` scans, filtering `subtype==='local_command'`
   + `content` includes `"Context Usage"` and `"Estimated usage by category"`).
2. `type:"user", isMeta:true` — a clean **markdown** rendering of the same
   data (different category list, see below). The parser ignores this one.

### The ANSI `local_command` content (what the parser actually reads), ANSI-stripped:
```
<local-command-stdout> Context Usage
… Opus 4.8
… claude-opus-4-8
… 494k/1m tokens (49%)
… Estimated usage by category
  ⛁ System prompt: 2.2k tokens (0.2%)
  ⛁ Custom agents: 19.5k tokens (1.9%)
  ⛁ Memory files: 134.2k tokens (13.4%)
  ⛁ Skills: 61.3k tokens (6.1%)
  ⛁ Messages: 338.9k tokens (33.9%)
  ⛶ Free space: 443.9k (44.4%)

MCP tools · /mcp (loaded on-demand)
└ 82 tools · 0 tokens
Custom agents · /agents  └ 105 agents · 19.5k tokens
Memory files · /memory   └ 25 files · 134.2k tokens
Skills · /skills         └ 735 skills · 61.3k tokens
```

### Parser behaviour against this content (tested live)
| `grab(label)` | Result |
|---|---|
| System prompt | MATCH 2.2k |
| Custom agents | MATCH 19.5k |
| Memory files | MATCH 134.2k |
| Skills | MATCH 61.3k |
| Messages | MATCH 338.9k |
| Free space | MATCH 443.9k |
| **Autocompact buffer** | **NO MATCH** |
| MCP tools (as a `<label>: <num>` row) | NO MATCH (now a "82 tools · 0 tokens" sub-line) |
| System tools | NO MATCH (no such line in ANSI form) |
| total regex `(…)/(…)\s*tokens` | MATCH (`494k`, `1m`) ✓ |

### THE BUG (HIGH PRIORITY — live regression)
`parseContextFields` (958–1036) computes `autocompactBuffer =
grab('Autocompact buffer')` (996), then the null-guard at **1010–1022**
returns `null` for the WHOLE snapshot if `autocompactBuffer === null`.
**Claude Code REMOVED the "Autocompact buffer" line from `/context`
output** (confirmed absent in BOTH the ANSI `local_command` AND the
markdown `user/isMeta` encodings). Therefore:

> **For every session recorded on a modern Claude Code, `parseRecordedContextSnapshot`
> returns `null`, `recordedSnapshot` is dropped, and the panel shows
> "No `/context` snapshot in this session — heuristic only" even when a
> `/context` was actually run.** The side-by-side comparison feature is
> dead on all current data.

**Fix:** make `autocompactBuffer` optional in the null-guard (treat
`null` as "not reported" → emit `autocompactBuffer: null`, keep the rest).
Propagate `number | null` through `ParsedContextSnapshot`,
`RecordedContextSnapshot`, `RecordedContextSnapshotWire` (A3), and render
"—" in the panel (E5).

### Second format change (markdown variant categories)
The `user/isMeta` markdown form uses a DIFFERENT, richer category set:
```
| System prompt          | 2.2k   | 0.2% |
| MCP tools (deferred)   | 25.8k  | 2.6% |   ← NEW category, not in old format
| System tools (deferred)| 11.5k  | 1.2% |   ← NEW category
| Custom agents          | 19.5k  | 1.9% |
| Memory files           | 134.2k | 13.4%|
| Skills                 | 61.3k  | 6.1% |
| Messages               | 338.9k | 33.9%|
| Free space             | 443.9k | 44.4%|
```
The OLD parser format expected a header like `"91.6k/1m tokens (9%)"` with
the literal word `tokens` — the ANSI form still has it (`494k/1m tokens`),
so the total regex still matches THAT encoding. But the markdown form
writes `**Tokens:** 494k / 1m (49%)` (NO `tokens` word, spaces around `/`),
which the `totalRe` would NOT match — so the parser cannot fall back to
the cleaner markdown record even if pointed at it. If the redesign
switches to parsing the markdown form (more stable, real table), the
header regex AND category labels (add "MCP tools (deferred)",
"System tools (deferred)") must be rewritten.

### Model-id extraction still OK
`/\b(claude-(?:opus|sonnet|haiku)-[\d-]+(?:-[a-z0-9]+)?)/i` matches
`claude-opus-4-8` ✓ and strips the `[1m]` suffix correctly per the
comment (1005–1008). No change needed there.

---

## Summary counts

- **Schema changes identified: 9** — (1) ~28 new top-level record types,
  (2) `redacted_thinking` content block, (3) thinking text moved out of
  `text` into `thinking`, (4) new usage fields `server_tool_use`/`iterations`/`speed`,
  (5) new top-level fields `attributionPlugin/Skill`/`isApiErrorMessage`/`entrypoint`/`isMeta`/`promptId`/`origin`/`mcpMeta`/`compactMetadata`/`level`/`subtype`/`toolUseResult`,
  (6) new system subtype `compact_boundary` (+rich `compactMetadata`),
  (7) `/context` snapshot DROPPED the "Autocompact buffer" line,
  (8) `/context` markdown variant added "MCP tools (deferred)"/"System tools (deferred)" categories + a `**Tokens:** X / Y (Z%)` header w/o the word `tokens`,
  (9) 1M-context Opus models / bare `opus`/`sonnet` aliases now present.
- **Data-layer updates needed: 18** — A1–A5 (types), B none, C1–C6 (Rust),
  D1–D6 (useJsonlSession), E1–E6 (panel). (Counting the actionable items:
  5 + 0 + 6 + 6 + 6 = 23 line items across 5 files; deduped to ~18 distinct
  fixes since several are the same fix mirrored in Rust+TS, e.g. the
  opus-4→1M limit bug = C1=D5, and the cache-creation nested fallback =
  C3=D3.)

**Top 3 by priority:**
1. **`/context` snapshot parser autocompactBuffer null-guard** (§3 / E5 /
   A3) — live regression, kills the recorded-vs-heuristic comparison on
   ALL modern sessions.
2. **`claude-opus-4*`→1M context-limit bug** (C1 = D5) — over-reports free
   space by 800K on standard-context Opus sessions; mirrored in Rust
   `context.rs:337` AND `local-context-breakdown.ts:849`.
3. **HIDDEN_RECORD_TYPES stale** (D1) — ~28 new noise types render as
   empty rows, the exact clutter the set exists to suppress.
