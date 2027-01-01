# TRDD Verification — Implemented TRDDs exist & are consistent in code

**Dimension:** trdd-verify-implemented
**Repo:** ~/ai-maestro (branch `governance-rules`)
**Scope:** Verify that TRDDs marked terminal/completed have their cited code present + consistent, and that the recent kanban work (#40/#1/#2) is grounded in code. Read-only audit; every claim re-read at file:line.

---

## Inventory of terminal-state TRDDs

`grep` of `design/tasks/` + `design/archived/` for terminal columns/status:

| TRDD | State | Verdict |
|---|---|---|
| `TRDD-1657a5f4` chat-history-browser-redesign | `status: completed` | **VERIFIED present** |
| `TRDD-d77a7d6e` secure-auto-restore | `status: superseded` | (terminal, not a completed-impl claim — skipped) |
| `design/archived/*` (4: 593e0d15, 2ee0c2d8, f4a8fa1c, f9f71e4a) | archived/completed | spot-checked f4a8fa1c (IDOR) — was the focus of recent security commit `a64587de`; archive-state consistent |

**Critical context:** The recent kanban pillar work (commits `f43e1f62` → `6e1eeb57`, issues #40/#1/#2) is **NOT** tracked by any `completed` TRDD. The only TRDD that references it is `TRDD-903b7a20` (overnight-fleet-readiness), which is `column: dev` (in-progress). The kanban commits self-label "Wave 1 of 2 (core); Wave 2 = the API / services / hooks / UI / AMP-verb consumers." So the partials found below are on **acknowledged in-progress** work, not contradicted "completed" claims.

---

## A. Kanban pillar (#40/#1/#2) — code grounding for the recent commits

### A1. `types/task.ts` — COMPLIANT
- `DEFAULT_STATUSES` = the 17 ids (14 lifecycle backburner..live_auditing + blocked/failed/superseded), `types/task.ts:19-37`. Matches commit `f43e1f62` claim exactly.
- `Task` interface carries every TRDD-v2 field claimed: `severity`/`effort`/`parentTask`/`npt`/`eht`/`supersedes`/`supersededBy`/`relevantRules`/`releaseVia`/`implementationCommits`/`lastTestResult`/`publishedVersion`/`liveSince`, `types/task.ts:67-79`. All optional/additive. ✓

### A2. `types/team.ts` — COMPLIANT
- `DEFAULT_KANBAN_COLUMNS` = 17 columns with label/color/icon, `types/team.ts:37-55`; ids+order **match** `DEFAULT_STATUSES` 1:1 (re-read both). ✓
- `KanbanColumnConfig.roles?` added with doc comment "Governance titles allowed to move a task INTO this column", `types/team.ts:27-28`. (Enforcement gap — see C3.)

### A3. `lib/task-registry.ts` — COMPLIANT
- `STATUS_MIGRATION` map (`backlog→backburner, pending→todo, in_progress→dev, review→ai_review, completed→complete`), `:26-32`; `migrateStatus()` idempotent passthrough `:39-41`. Matches commit claim.
- `loadTasks` applies `migrateStatus` at read time so no task is orphaned, `:81`. ✓
- `createTask` (`:188-191`) + `updateTask` (`:258-260`) validate target status against `validStatusesForTeam` (team `kanbanConfig` ids, else `DEFAULT_STATUSES`), `:49-52`. ✓
- Tests are real: migration mapping + idempotency + custom-passthrough `tests/task-registry.test.ts:548-566`; loadTasks normalization `:598`; new-field round-trip `:651-675`; default status `todo` `:198-201`. ✓

### A4. `hooks/useTasks.ts` — COMPLIANT
- Memos repointed to NEW ids: `pendingTasks→'todo'`, `inProgressTasks→'dev'`, `completedTasks→'complete'`, `:184-186`, with an explicit migration comment `:180-183`. `tasksByStatus` is a dynamic `Record<string, ...>` keyed on live status `:188-195`. Matches commit `202851ce`. ✓

### A5. `components/team-meeting/TaskKanbanBoard.tsx` — COMPLIANT
- Renders columns dynamically: `const cols = kanbanColumns || DEFAULT_KANBAN_COLUMNS` `:79`; `columns.map(...)` `:785`; imports `KanbanColumnConfig` + `DEFAULT_KANBAN_COLUMNS` `:11-12`. Matches commit `74c6ce4c` ("render the 17-column board from dynamic config"). ✓

### A6. `scripts/amp-kanban-create-task.sh` — COMPLIANT
- Accepts all TRDD-v2 flags: `--status` (lists the 14 stages + 3 exceptions, `:69-72`), `--parent/--npt/--eht/--supersedes/--relevant-rules/--severity/--effort/--release-via` (`:75-82`, parsed `:114-154`, injected into JSON body via jq `:252-284`). Matches commit `6e1eeb57`. The 4 scripts present: create-task, move, list, archive. ✓

### A7. `lib/github-project.ts` — COMPLIANT
- 14-stage status mapping for GH Project Status field: legacy→new normalization (`:26-29`, `:363-378`), default `backburner` for unset (`:365`, `:814`), new-name passthrough; TRDD-v2 metadata round-trips as prefixed issue labels in `createTask` (`:17-40`). Matches commit `84630051` ("GitHub-project mapping"). ✓

### A8. `services/teams-service.ts` / `services/headless-router.ts` — MOSTLY COMPLIANT (parity drift, see C)
- teams-service `CreateTaskParams` accepts severity/effort/parentTask/npt/eht/supersedes/relevantRules/releaseVia `:116-123`; githubProject link plumbed `:438-457`. ✓
- headless-router create-task forwards the same 8 fields `:2010-2016, 2098-2106`; kanban-config endpoint shape-validates `roles?` `:2151-2155`. ✓

---

## B. `TRDD-1657a5f4` chat-history-browser-redesign (`status: completed`) — COMPLIANT

Every cited artifact present + key fixes landed:
- `components/agent-profile/SessionsTab.tsx` ✓; `components/agent-profile/sessions/useJsonlSession.ts` ✓ (TRDD abbreviated the path to `useJsonlSession.ts`); `app/api/sessions-browser/` ✓; `rust-tools/aim-jsonl-reader/` ✓.
- Merge commit `841088dd` exists ("merge: chat-history-browser redesign (TRDD-1657a5f4)") ✓; guard-tests commit `e821a2db` exists ✓.
- `confineToProjectsStore` path-traversal guard present in `services/sessions-browser-service.ts` + the 3 cited route files ✓.
- **Cited P0 fix — Opus 1M context limit (both mirrors):** TS `services/sessions-browser/local-context-breakdown.ts` uses `[1m]` detection, 200_000 default (`:94, :1008-1010`); Rust `rust-tools/aim-jsonl-reader/src/context.rs` returns 1M only when `[1m]` marker present (`:340`), default 200_000 (`:31`), with regression tests asserting `claude-opus-4-8`→200K and `[1m]`→1M (`:353-355`). ✓

No missing/contradicted code for this completed TRDD.

---

## C. Gaps (all on the IN-PROGRESS `TRDD-903b7a20`, owner=ai-maestro, low/med severity)

### C1. PARTIAL — Next.js task-create route accepts but silently DROPS TRDD-v2 fields
`app/api/teams/[id]/tasks/route.ts:27-39` — the Zod schema accepts+validates severity/effort/parentTask/npt/eht/supersedes/supersededBy/relevantRules/releaseVia/implementationCommits/lastTestResult/publishedVersion/liveSince (so the route no longer 400s). BUT `safeParams` (`:105-130`) stops forwarding at `prUrl` (`:118`); NONE of the TRDD-v2 fields reach `createTeamTask`. The code comment (`:122-129`) honestly states forwarding is deferred to the services-wave. Net effect: in **full (Next.js) mode** a client gets HTTP 200 yet the fields are never persisted — a silent data-loss footgun until Wave 2 lands. Severity MEDIUM (silent drop, but accept-and-ignore is fail-soft and the TRDD is explicitly in-progress).

### C2. PARTIAL — full-mode vs headless-mode field-forwarding drift
Headless `services/headless-router.ts:2010-2016` DOES forward severity/effort/parentTask/npt/eht/supersedes/relevantRules/releaseVia into `createTeamTask`, while the Next.js route (C1) forwards none. Additionally NEITHER mode forwards `supersededBy`/`implementationCommits`/`lastTestResult`/`publishedVersion`/`liveSince` (teams-service `CreateTaskParams` `:116-123` only reaches `releaseVia`). The two server modes therefore persist different subsets of the same documented schema. Severity LOW (correctness/consistency, not exploitable).

### C3. PARTIAL — `roles?` per-column move-permission declared but NOT enforced
`KanbanColumnConfig.roles?` (`types/team.ts:27-28`) is documented as "Governance titles allowed to move a task INTO this column" and the commit `f43e1f62` calls it "per-column move-permission, per the #2 spec". It is **stored + shape-validated only** (`services/headless-router.ts:2151-2155`). `updateTask` (`lib/task-registry.ts:258-260`) validates the target status is a legal column but performs NO governanceTitle check against `column.roles`. Grep across `lib/ services/ app/api/ components/` found zero move-time enforcement of `col.roles`. So the permission is currently inert. Severity MEDIUM (a documented access-control field that does nothing could give a false sense of move-protection; but it is on in-progress Wave-2 work).

---

## Self-verification
Every file:line above was opened and re-read (not bare grep). No "completed" TRDD has missing or contradicted code. All three gaps are on `TRDD-903b7a20` which is `column: dev` (in-progress, self-labeled "Wave 1 of 2") — recorded as partials, not as broken completed-work. Owner for all = ai-maestro (this repo).
