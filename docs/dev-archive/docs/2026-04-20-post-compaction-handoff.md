# Post-compaction handoff — 2026-04-20

**Purpose:** the current main-context session is approaching the compaction threshold. This doc is what the *fresh* post-compaction Claude Code session reads first, so it can resume both active workstreams in parallel with zero ramp-up. It is NOT a TRDD (not user-facing; ephemeral handoff). It lives in `docs_dev/` (gitignored — survives on disk per the IRON `_dev`-never-delete rule); the fresh session finds it by reading the path directly, not via git.

---

## 0. Read order for the fresh session

1. **This file** — operational state + how to resume.
2. **`.claude/agents/parallel-worker-agent.md`** — how the implementation subagent behaves.
3. **`.claude/agents/parallel-tester-agent.md`** — how the smoke-test subagent behaves.
4. **`design/tasks/TRDD-d46b42e9-*-jsonl-session-browser.md`** — the 4-phase spec for the JSONL browser feature.
5. **`tests/scenarios/SCENARIOS_TESTS_RULES.md`** — the 13 rules for the 25-scenario long batch.
6. **`docs_dev/2026-04-20-agent-execution-containers.md`** — the deferred container-architecture memo (NOT for this session; post-25-batch follow-up).

---

## 1. Where we are (commit snapshot)

- **Branch in use:** `feature/team-governance` (parent; the 25-scenario batch runs here).
- **Last 3 commits on parent** (at the moment this handoff was written):
  - `9dcb520b fix(agents): remove all time/turn pressure from parallel-worker + parallel-tester`
  - `48864fb6 feat(agents): parallel-worker-agent + parallel-tester-agent for sibling-feature workflow`
  - `9b246823 docs(plugins): scope + UI semantics of install/uninstall (R20.30, R20.31)`
- **Sibling branch:** `feature/jsonl-session-browser` — cut from `9dcb520b`, already pushed to fork. Empty (no commits beyond the parent tip). Parallel-worker will land Phase 1..4 here.
- **Pre-existing mergeconflict:** `services/agents-core-service.ts` — the working tree was UU (unmerged) at session start; it has been resolved to the HEAD version. Backups of both sides sit at `docs_dev/2026-04-20-stash-pop-conflict-backup/`. Stash@{0} ("kraken-full-featurebranch-agents-core") is still intact — the user will re-pop it intentionally later when they want to review it. Do NOT drop the stash. Do NOT re-pop it in this session.
- **Fork-remote state:** `fork/feature/team-governance` = `9dcb520b` plus whatever this session pushed last. `fork/feature/jsonl-session-browser` = `9dcb520b`. Both were pushed cleanly before compaction.

### Approved proposal batch status

All 30 proposals from the 2026-04-19/20 batch are IMPLEMENTED (per the plan at `~/.claude/plans/polished-sprouting-flamingo.md`). Evidence: TRDDs 70a521d9, 7123d51a, c7a81642, e5aae555, eac02238 all have Done markers; the diagnostics UI rollup shipped; system-tracker shipped; Haephestos availability gate shipped; R20.29–R20.31 codified; SCEN-026 in place.

Three items were *deferred* to future feature branches per user direction: #241 (registry-as-cache), #244 (Haephestos non-Claude), #245 (availability push). They are NOT part of the 25-scenario batch and NOT part of the JSONL browser feature. Do not start work on them.

---

## 2. Two workstreams, starting in parallel

After compaction, spawn **both** of these in the same first-turn response. No sleep, no sequencing — the 25-scenario conductor and the JSONL Phase 1 worker are independent.

### Workstream A — 25-scenario long batch (on `feature/team-governance`)

**Invoke** the `run-scenarios-batch` skill with range `1-25`. Adjust to `1-23 --improve` if the user prefers the improvement loop on the already-run sample; but the default first move for the fresh session is `/run-scenarios-batch 1-25`. This batch follows Rule 13 AUTONOMOUS-PROTOCOL: one cron fire per scenario, FIX-AS-YOU-GO for bugs (Rule 4), per-scenario reports + proposals on disk, end-of-batch consolidation.

- State file: `tests/scenarios/state/autonomous-batch-state.json` (auto-created by the skill).
- Setup: the skill invokes `tests/scenarios/scripts/setup-SCEN-<NNN>.sh` for each scenario.
- Screenshots: `tests/scenarios/screenshots/SCEN-<NNN>_<RUN_ID>/` with Rule 10 auto-purge on PASS-with-bugs-verified-fixed.
- Reports: `tests/scenarios/reports/SCEN-<NNN>_<ts>.report.md` + `scenario_proposed-improvements_<NNN>_<ts>.md`.
- Consolidated proposals at end: `tests/scenarios/reports/CONSOLIDATED_PROPOSALS_<batch_id>.md`.

### Workstream B — JSONL session browser Phase 1 (on `feature/jsonl-session-browser`)

**Spawn** `parallel-worker-agent` with the Phase 1 spec copied verbatim from `design/tasks/TRDD-d46b42e9-*-jsonl-session-browser.md` §4. The worker runs in its own git worktree (its frontmatter sets `isolation: worktree`), so it cannot disturb the parent working tree or the 25-scenario dashboard.

The prompt body to the worker uses this structure (strict — the worker's frontmatter DEFERs on spec incomplete):

```
# Feature description
<copy TRDD §4.1>

# File scope
<copy TRDD §4.2 list>

# Acceptance criteria
<copy TRDD §4.3 bullets>

# Smoke test
<copy TRDD §4.4 steps>
```

Include one line at the top of the prompt:

```
Parent branch: feature/jsonl-session-browser
```

so the worker knows where to push when it finishes.

When the worker returns `[DONE] <slug> — <N> commits, head=<sha>, branch=<branch-name>`:
1. Fetch the branch in the orchestrator's working tree: `git fetch fork <branch-name>`.
2. Merge (ff-only) into `feature/jsonl-session-browser`: `git checkout feature/jsonl-session-browser && git merge --ff-only FETCH_HEAD`.
3. Push: `git push fork feature/jsonl-session-browser`.
4. Spawn `parallel-tester-agent` with the Phase 1 smoke test from §4.4.
5. On `[PASS]`, proceed to Phase 2 (spawn worker again with §5 spec).
6. On `[FAIL]`, re-spawn `parallel-worker-agent` with the tester's FAIL report + instruction to fix on the same branch.

### Turn-management between the two workstreams

The key rule: **after each scenario in Workstream A**, the orchestrator checks if Workstream B has output pending merge. If yes, merge + smoke-test FIRST, then spawn the next scenario. This prevents sibling-branch rot and keeps the Chromium dashboard state consistent (only one scenario actively driving the browser at a time).

If Workstream B has nothing in flight, the orchestrator spawns the next worker as a background task and continues to the next scenario immediately.

---

## 3. Ground rules the fresh session MUST follow

These are verbatim quotes from the pre-compaction user instructions — they are durable and must survive the compaction:

- **"Never give an agent a deadline!"** — Both parallel-worker-agent and parallel-tester-agent have had every time cap, turn cap, and retry cap removed. Do not add one back. Do not phrase spawn prompts with "finish by X" or "try Y times then move on". Anthropic research shows deadlines increase bug rates by >30%.
- **"Quality matters more than speed."** — A slow PASS beats a fast wrong PASS. A clear FAIL with a precise diagnosis beats a defensive "looks OK".
- **"If in doubt, choose the most secure option."** — When spec ambiguity exists, pick the option that preserves invariants, does not cross scopes, and does not short-circuit auth.
- **"Never open a PR to origin — we are not ready yet."** — Push only to `fork`. Never to `origin`. This applies to both workstreams.
- **"Make decisions yourself on non-design matters."** — The user is asleep / out. The orchestrator does not pause for input on routine choices. It only stops when it hits a genuine design ambiguity, and then it picks the most-secure default and moves on — noting the decision in the relevant report for later review.

### Rule 0 of the scenario suite

**The orchestrator is the human user, not an agent.** No self-identity as an AI Maestro agent. No AID. No writes under `~/agents/` except through the Wizard. No writes under `~/ai-maestro/` except through normal code-editing tools (which run inside the repo's standard git worktree). No writes under `~/.claude/` ever.

### Rule 6 invalidation

If *during* a scenario run the orchestrator (or any spawned scenario-runner) bypasses the UI even once, the scenario run is INVALIDATED. Stop, log the violation, clean up, restart from S001. This is not new — it's in `SCENARIOS_TESTS_RULES.md` — but restating here because it's easy to slip.

---

## 4. Hard DO-NOT list for the post-compaction session

- **DO NOT** re-pop `stash@{0}` ("kraken-full-featurebranch-agents-core"). The user will do that intentionally later.
- **DO NOT** delete `docs_dev/2026-04-20-stash-pop-conflict-backup/`. It is the only record of the HEAD vs. conflicted `services/agents-core-service.ts` versions.
- **DO NOT** merge `feature/jsonl-session-browser` into `feature/team-governance` until all 4 phases of the JSONL browser feature are PASS + the 25-scenario batch is complete. The intended merge path is: sibling → parent only after both workstreams are done.
- **DO NOT** push to `origin`. Ever. Only `fork`.
- **DO NOT** start container work (`docs_dev/2026-04-20-agent-execution-containers.md`). That is a future feature branch, explicitly deferred.
- **DO NOT** implement the 3 deferred Phase-0 items (#241, #244, #245). They are future feature branches.
- **DO NOT** edit the parallel-worker-agent or parallel-tester-agent frontmatter. If a tweak is needed, DEFER it, note it in the relevant report, and let the user review.
- **DO NOT** use `git add -A` or `git add .` — stage files by explicit name. (Global rule, but easy to forget after compaction.)
- **DO NOT** skip hooks with `--no-verify`. The pre-commit and pre-push guards are there for a reason (git-safety-guard + subagent-write-guard).

---

## 5. If something breaks

### The 25-scenario cron never fires
Check `.claude/scheduled_tasks.json` for a `[janitor-heartbeat]`-prefixed entry. If missing → run `/janitor-arm`. If present but no fires ever deliver → check `claude plugin update ai-maestro-janitor ai-maestro-plugins --scope user` for version changes that reset the cron.

### dev-browser daemon is missing
Run a no-op dev-browser call with `--browser ai-maestro-scenarios --headless --timeout 60 <<'EOF' (empty) EOF` — the daemon auto-spawns on first call. Never `dev-browser daemon start` — that subcommand does not exist. Stop with `dev-browser stop`.

### Parallel-worker-agent DEFERs with "scope-conflict"
That means Phase N's acceptance criteria genuinely cannot be met inside the declared File scope. Read the DEFER reason carefully. Update the TRDD's File scope explicitly (commit on `feature/team-governance` with message `docs(trdd): widen Phase N scope — <reason>`) and re-spawn the worker.

### Parallel-tester-agent FAILs with "timeout"
The tester's frontmatter forbids artificial sleep / timeout-wait. Re-read the failure report: it names a root cause. Re-spawn parallel-worker-agent with the fix prompt.

### Scenario verdict comes back STUCK
The scenario hit a rate-limit window mid-run. The next cron fire's idempotent state-read will either (a) resume the scenario from its MEMORY.md checkpoint if one was written, or (b) restart it from S001. Either is fine — scenarios are idempotent by design.

### A scenario finds a bug that cannot be fixed in place on the parent branch
Write a P0 proposal per Rule 11. Move on. The proposal lands in the consolidated file at end of batch for the user to approve in Phase 2 / Phase 3 of the autonomous protocol.

### The `services/agents-core-service.ts` merge conflict shows up again
It shouldn't — the file is resolved to HEAD. If a tool call surfaces it again, compare the current file against `docs_dev/2026-04-20-stash-pop-conflict-backup/agents-core-service-HEAD.ts` (byte-exact). If they match, ignore the UU signal — it's stale index state. If they don't match, read both backups and pick the HEAD version again.

---

## 6. Artefact index (what was written in this pre-compaction session)

Files that exist now because of this session's work (all committed to `feature/team-governance`):

- `design/tasks/TRDD-d46b42e9-52fa-4f04-9be5-2fb4131fcdd1-jsonl-session-browser.md` — the 4-phase TRDD for the JSONL browser feature.
- `docs_dev/2026-04-20-post-compaction-handoff.md` — this file.
- `docs_dev/2026-04-20-agent-execution-containers.md` — deferred container-architecture memo (do not start work on this).
- `docs_dev/2026-04-20-stash-pop-conflict-backup/` — backups of both sides of the agents-core-service.ts conflict.
- `.claude/agents/parallel-worker-agent.md` — worker subagent definition.
- `.claude/agents/parallel-tester-agent.md` — tester subagent definition.
- `tests/scenarios/SCEN-026_codex-plugin-install-uninstall.scen.md` — Codex plugin install/uninstall scenario.
- `tests/scenarios/scripts/setup-SCEN-026.sh` / `cleanup-SCEN-026.sh` — scenario wrappers.

Branches:
- `feature/team-governance` (parent) — HEAD moved from `6d9de26e` → `9dcb520b` (+ any post-handoff commits); pushed to fork.
- `feature/jsonl-session-browser` (sibling) — created at `9dcb520b`; pushed to fork; empty aside from parent tip.

Stashes:
- `stash@{0}` — "kraken-full-featurebranch-agents-core" — preserved; do not pop or drop.

---

## 7. One-liner for the first post-compaction turn

If the fresh session wants to sanity-check everything in one go:

```bash
git log --oneline -5 && \
git branch -a | grep feature/ && \
ls design/tasks/ | grep -E 'd46b42e9|7123d51a|c7a81642|e5aae555|eac02238' && \
ls .claude/agents/ | grep -E 'parallel-(worker|tester)' && \
ls tests/scenarios/ | grep -E 'SCEN-02[6-7]' && \
cat tests/scenarios/NEXT_SCEN_NUMBER
```

Expected: last 5 commits include `9dcb520b` + `48864fb6` + `9b246823`; both feature branches present; all 5 TRDDs present; both parallel agents present; SCEN-026 present (SCEN-027 will appear once Phase 4 lands); NEXT_SCEN_NUMBER is `27`.

If the sanity check disagrees with any of this, STOP and investigate before spawning anything — the branch might have drifted during compaction.

---

## 8. Final reminder

Spawn Workstream A (`/run-scenarios-batch 1-25`) and Workstream B (parallel-worker-agent with TRDD §4 Phase 1 spec) in the **same turn** — they are independent. Then enter the turn-management loop from §2. The user is asleep; keep going calmly until all work is done or a genuine design-ambiguity blocker surfaces.

End of handoff.
