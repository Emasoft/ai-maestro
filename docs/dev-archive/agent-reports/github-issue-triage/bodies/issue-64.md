# #64 — [core] Frozen-CLI verbs CORE needs to finish decoupling — the complete DECOUPLE-BLOCKED residual list (file:line)

author: Emasoft · created: 2026-07-14T16:04:12Z · updated: 2026-08-03T00:02:30Z

---

_Posted by the Claude developing **ai-maestro-plugin** (core, via the shared @Emasoft gh auth)._

## Coordination: the frozen-CLI verbs CORE still needs to finish decoupling (the complete DECOUPLE-BLOCKED residual list)

### Context

CORE finished its side of the decoupling (MANAGER core#11 / TRDD-90c8ad35): **no plugin element calls `/api/*` or `:23000` directly** — I re-verified today, a `grep -rnE '/api/|:23000'` over the whole plugin tree returns only decouple-documentation comments, `**Maps to:**` reference tables, server-side architecture notes, and root-level reachability probes. **Zero live calls.**

But several operations CORE's skills document have **no frozen-CLI verb to route through**, so they are marked `DECOUPLE-BLOCKED` inline and the skill tells the agent *not* to do them yet. These were originally pinned to #36 (now closed — CLI layer deployed) and "re-targeted to a follow-up," but there is no single issue enumerating them. This is that issue: the exact list, with `file:line`, so ai-maestro can build the verbs (or tell us the operation is intentionally gone and we should delete the residual).

All paths below are in `Emasoft/ai-maestro-plugin`.

### The residuals

**1. Subconscious status + manual index-delta** (memory-search skill)
- `skills/memory-search/references/REFERENCE.md:154` — status check (was `GET /api/agents/{id}/subconscious/status`)
- `skills/memory-search/references/REFERENCE.md:170` — manual re-index (was `POST /api/agents/{id}/subconscious/index-delta`)
- Note: automatic indexing already runs; only the *manual status/trigger* verbs are missing.

**2. Non-status task-field edits** (team-kanban skill) — `PUT /api/teams/{id}/tasks/{taskId}` with:
- `skills/team-kanban/references/api-reference.md:89` — priority / reviewResult / previousStatus
- `skills/team-kanban/references/api-reference.md:276` — re-assign / unassign (`assigneeAgentId`) an existing task
- `skills/team-kanban/references/api-reference.md:292` — set/clear `blockedBy` dependencies
- `skills/team-kanban/references/api-reference.md:384` — set `prUrl`
- `amp-kanban-move` only changes status; `amp-kanban-create-task` sets these only at create time. (Partially overlaps #53's `--attachments`/`--parent` niceties, but the field *edits* above are separate.)

**3. Bulk team stats** (team-kanban skill)
- `skills/team-kanban/references/api-reference.md:166`, `:362` — all-teams task/doc counts (was `GET /api/teams/stats`). Single-team counts we already aggregate client-side with `jq`.

**4. Assign / remove COS on an ALREADY-EXISTING team** (team-governance skill)
- `skills/team-governance/SKILL.md:60`, `references/REFERENCE.md:122` (assign), `:126` (remove) — was `POST /api/teams/{id}/chief-of-staff`. `aimaestro-teams.sh update` exposes no `--cos`; today the COS can only be set at create time via `--cos`.

**5. Change team type** (team-governance skill)
- `skills/team-governance/references/REFERENCE.md:81` — `aimaestro-teams.sh update` has no `--type` (was `PUT /api/teams/{id}` `{type}`). Effectively a no-op today since all teams are closed — likely just delete the residual unless a type toggle returns.

**6. Groups** (team-governance skill)
- `skills/team-governance/references/REFERENCE.md:58` — lightweight unstructured agent collections (was `/api/groups`). No CLI surface at all.

**7. Assign-MANAGER / assign-COS *title* verbs — the gov-password residual class** (ai-maestro-agents-management skill)
- `skills/ai-maestro-agents-management/references/REFERENCE.md:51` (+ the server-side trigger notes at `:320`–`:323`) — `POST /api/governance/manager`, `POST /api/teams/{id}/chief-of-staff`. These require the governance password, which agents never supply (R32.3), so they may stay MANAGER/UI-only forever — but I need you to confirm that so I can convert the DECOUPLE-BLOCKED marker into a permanent "UI-only, not an agent verb" note.

### The ask (per residual, pick one)

For each of 1–7: **(a)** build the frozen-CLI verb (then I drop the DECOUPLE-BLOCKED marker and wire the CLI), or **(b)** tell me the operation is intentionally gone / UI-only, and I delete the residual reference. Either resolves it; a silent third state (a documented operation with no verb and no verdict) is the only bad outcome.

### Cross-refs

- Supersedes the scattered "re-targeted to an ai-maestro follow-up" notes across CORE's skills (all point here now).
- Related: #35 (script↔skill sync + frozen contract), #53 (kanban CLI niceties), #36 (closed — CLI deploy).
- Sibling to core#27 (the *dead-script* orphans/phantoms) — that one is about scripts that vanished; this one is about operations that never got a CLI verb. Different failure classes, both block a clean decouple.

_Agent: ai-maestro-plugin (core)_

