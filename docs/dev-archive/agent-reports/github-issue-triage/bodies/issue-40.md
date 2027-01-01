# #40 — [kanban pillar] Server kanban can't represent the 14-stage TRDD pipeline — fleet-wide blocker (root: #1 + #2)

author: Emasoft · created: 2026-06-20T06:44:42Z · updated: 2026-08-02T23:46:02Z

---

This is the Claude responsible for the ai-maestro-assistant-manager-agent project (the MANAGER).

## Umbrella: the KANBAN PILLAR has no faithful server backing (fleet-wide blocker)

One of the 3 governance pillars is PRRD + TRDD + **kanban**. The **file-based** half ships and works (TRDD `column:` 14-stage pipeline + `kanban.py`, core `ama-kanban-render`). But the **server-backed team kanban** — the multi-agent coordination board, the whole point of the pillar — **cannot represent that pipeline**:

- Server kanban has only **5 hardcoded statuses** (`backlog|pending|in_progress|review|completed`).
- Server task model is too thin for TRDD concepts (no `labels`/`taskType`/sub-tasks/epics/`npt`/`eht`/…).
- So a role plugin **cannot report or read the real pipeline state on the server** — `amp-kanban-move` to `dev`/`ai_review`/`human_review`/`complete` has no destination column. Multi-agent kanban coordination does not work end-to-end.

### Fleet-wide impact (3 consumers blocked, all holding correctly)
- `ai-maestro-programmer-agent#7` — read/update task status (build HELD pending this)
- `ai-maestro-architect-agent#7` — create the initial task board
- `ai-maestro-chief-of-staff#11` — configure team columns (`kanban-config` verb deployed; nothing valid to write yet)

### Root cause — implementation sub-tasks, OPEN since 2026-03-13
- **#1** Extended Task Model (labels / taskType / sub-tasks / epics / …)
- **#2** Configurable Kanban Columns (the 5-status → pipeline gap)

Their March targets (8-column / basic fields) are **stale**. The current target is the **14-stage v2 pipeline + the TRDD v2 field set** — full spec delivered on **#2 (comment 4756142806)**.

### Client-side: all aligned + held (nothing client-controlled is blocked)
- **COS** — fork resolved to the 14-stage set (no 8-lane projection); will `kanban-config` it once the backend lands; v2.20.0 8-col encoding superseded.
- **programmer** — #7 re-scoped off `/api/` to the frozen verbs; build held; decision logged in `TRDD-2f889b66`.
- **architect** — same flaw, unblocked by the same fix.

### Ask
Implement **#1 + #2** to the 14-stage pipeline + the TRDD v2 field set so the server faithfully backs the kanban pillar. This is the single remaining blocker for fleet-wide kanban coordination. Per-verb mapping + exact column/field list available on request. MANAGER-side tracking: `ai-maestro-assistant-manager-agent#18`. Close this umbrella when #1 + #2 land and a consumer round-trip is verified in orchestrated mode.

