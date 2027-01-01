# Handoff — Session 3 end (2026-04-14 late night)

**Predecessors:** `2026-04-14-handoff-post-overnight-batch.md`, `2026-04-14-handoff-session2-post-migration.md`

## TL;DR

- **3 DRAFT PRs ready for review on `Emasoft/ai-maestro` (fork):**
  - **PR #10** — SCEN-018 P0-018-003 wizard celebration gate (+16 −4, 1 file) ← correct as-is
  - **PR #11** — SCEN-001 P0-001-002 authContext mandatory v2 (replaces PR #8) (+386 −47, 8 files + new test)
  - **PR #12** — SCEN-002 P0-002-002 G14c role-plugin uninstall v2 (replaces PR #9) (+117, 1 file)
- **Old PRs #8 and #9 stay OPEN as rollback reference.** Close them only after #11/#12 are approved.
- **Safety tag** `safety/before-p0-batch-20260414` → `42fb9a2f` on BOTH local and `fork` remote.
- **Classification accuracy problem discovered:** my earlier classification read proposal files but never cross-checked against current source. Many "pending" items were already fixed by in-run work in LATER scenarios. Spot-check + partial re-verification revealed AT LEAST 6 false positives.

## Current state

### Branch tips

```
feature/team-governance  42fb9a2f  (unchanged since start of session, safety-tagged)
p0-018-003-wizard-failure-ui  db427a2f  (= PR #10)
p0-001-authcontext-v2  08b00433  (= PR #11, draft)
p0-002-002-g14c-v2  59e482cf  (= PR #12, draft)
worktree-agent-a76eedfc  2874350a  (= old PR #8, stale base)
p0-002-002-deleteteam-plugin-uninstall  8a2daee5  (= old PR #9, stale base)
```

### Worktrees

```
~/ai-maestro                       42fb9a2f [feature/team-governance]  ← parent
.claude/worktrees/agent-a0f685c3  6eee4e4e [worktree-agent-a0f685c3]         ← stale orphan
.claude/worktrees/agent-a1c77782  8a2daee5 [p0-002-002-deleteteam-plugin-uninstall]  ← old PR #9
.claude/worktrees/agent-a43b458e  6eee4e4e [worktree-agent-a43b458e]         ← stale orphan
.claude/worktrees/agent-a76eedfc  2874350a [worktree-agent-a76eedfc]         ← old PR #8
.claude/worktrees/agent-a91d154f  6eee4e4e [worktree-agent-a91d154f]         ← smoke test
.claude/worktrees/agent-a94270f8  6eee4e4e [worktree-agent-a94270f8]         ← stale orphan
.claude/worktrees/agent-ac22d78a  6eee4e4e [worktree-agent-ac22d78a]         ← stale orphan
.claude/worktrees/agent-ad37fdf8  db427a2f [worktree-agent-ad37fdf8]         ← PR #10 source
.claude/worktrees/p0-001-cp        08b00433 [p0-001-authcontext-v2]          ← PR #11 source
.claude/worktrees/p0-002-002-cp   59e482cf [p0-002-002-g14c-v2]              ← PR #12 source
```

The 4 stale orphans (a0f685c3, a43b458e, a94270f8, ac22d78a) and the smoke test (a91d154f) hold no useful work. Safe to `git worktree remove --force` WHEN you approve removing them, but untracked `.claude/*` files inside them would be lost (Rule 0 warning — they pre-date the session 2 migration).

### PR state on fork

| PR | Status | Content | Action |
|---|---|---|---|
| **#8** | Open (old) | Stale base, would delete `.claude/*` on merge | **DO NOT MERGE.** Close after #11 approved. |
| **#9** | Open (old) | Stale base, same issue | **DO NOT MERGE.** Close after #12 approved. |
| **#10** | Open | WT-018#2 wizard celebration, correct | Review + merge when ready. |
| **#11** | **Draft** | WT-001#1 authContext v2 on current HEAD | Review, mark ready, merge when ready. |
| **#12** | **Draft** | WT-002#2 G14c v2 on current HEAD | Review, mark ready, merge when ready. |

## Verification findings (read this before spawning)

### Items already fixed in current HEAD (skip — DO NOT spawn implementers)

Confirmed by direct `services/element-management-service.ts` inspection + LLM Externalizer partial pass (took with a grain of salt — the externalizer needs one source file per call, not batches):

| Item | Current HEAD evidence |
|---|---|
| **WT-009#1** (G07b MEMBER plugin install) | Line 4637 — `if (desired.governanceTitle && desired.governanceTitle !== 'autonomous')` covers `'member'`. Fixed as part of SCEN-020 BUG-001. Comment explicitly cites SCEN-020+BUG-022. |
| **WT-012#1 / 018#4 / 022#2** (Delete folder checkbox) | Full chain wired: `DeleteAgentDialog.tsx:37` (state) → query param (`app/api/agents/[id]/route.ts:154-162`) → `services/element-management-service.ts:4194-4195` (fs.rm). |
| **WT-002#1** (DeleteTeam registry persist) | G03 loop calls `ChangeTitle` which writes registry via `updateAgent → saveAgents`. Line 3836-3838. |
| **WT-002#3** (UI delete registry persist) | `lib/agent-registry.ts:deleteAgent` calls `saveAgents(filtered)`. DELETE route awaits it via `DeleteAgent`. |
| **WT-003#1, #2** | Already APPLIED_IN_RUN per classification. `CLIENT_ALIAS_MAP` at `services/role-plugin-service.ts:818`. |
| **WT-006/7#1** (cross-client conversion) | `CreateAgent` has cross-client conversion path (`convertAndStorePlugin`, `emitForClient`). |
| **WT-010#1** (member literal store) | `ChangeTitle` Gate 14 calls `updateAgent({ governanceTitle: effectiveTitle })` — stores `'member'` literally. |
| **WT-017#2** (CreateMarketplace pipeline) | `ChangeMarketplace` function exists in `element-management-service.ts` handling `add/remove/update` actions. |
| **WT-018#1** (MAINTAINER core plugin) | G11 installs `ai-maestro-plugin` unconditionally; G08 core plugin guard enforces R17 restrictions. |

**Total skip: ~10 items.**

### Items CONFIRMED still pending (safe to spawn implementers next session)

Personally verified by reading source:

| Item | Evidence at current HEAD | Spawn target |
|---|---|---|
| **WT-006/7#2** — DeleteTeam must filter standalone titles | `element-management-service.ts:3836` calls `ChangeTitle(agentId, 'autonomous')` UNCONDITIONALLY in G03 loop. No filter for MANAGER/MAINTAINER. Strips them. | Add a filter: skip agents where `currentTitle in ['manager','maintainer']` (or better, `notIn TEAM_SCOPED_TITLES`). |
| **WT-009#2** — Clear `team:` field | G03 loop calls only `ChangeTitle` + `hibernateAgent`. No `ChangeTeam({teamId:null})` or `updateAgent({team:null})` anywhere. The `team:` string field survives. | Add `await updateAgent(agentId, { team: null })` (or equivalent) inside the G03 loop. |
| **WT-004#1** — Haephestos watchdog 2-min | `services/creation-helper-service.ts` has `WATCHDOG_TIMEOUT_MS = 2 * 60 * 1000`. Confirmed by both verification models. | Increase to e.g. 30 min, add visibilitychange cleanup, add heartbeat backoff. |
| **WT-013#1** — InstallElement hardcodes `.claude/` | EXE block uses `execFileAsync('claude', ['plugin','install',...])`. No client adapter dispatch despite G13 conversion. | Dispatch to client adapter based on agent's `program` field. |
| **WT-014#1** — Wizard env race | `services/sessions-service.ts` runs `createSession` then `setEnvironment(AGENT_WORK_DIR)` post-launch. | Pass env atomically at `createSession` via `tmux new-session -e VAR=value`. |
| **WT-017#1** — Marketplace POST direct CLI | `app/api/settings/marketplaces/route.ts` uses `execSync('claude plugin...')` directly. | Route through `ChangeMarketplace` or `ChangePlugin`. |
| **WT-022#1** — AID_AUTH post-launch | Same shape as WT-014#1 — `setEnvironment` after launch doesn't reach existing panes. | Pre-launch env via `tmux new-session -e` OR file-based secret read by CLI. |

**Total spawn targets (high confidence): 7 items.** Grouping WT-006/7#2 + WT-009#2 into one DeleteTeam PR brings it down to **6 PRs** worth of agent spawns.

### Items that need manual file inspection (session 3 did NOT verify)

These referenced files I didn't read. Next session should `Read` or `Grep` each one before deciding:

- **WT-004#2** — haephestos pipeline smoke test (new file in `tests/integration/`)
- **WT-004#3** — HELPERS sidebar card (`components/sidebar/AgentList.tsx`)
- **WT-005#1** — regression scenario file (new markdown in `tests/scenarios/`)
- **WT-005#2** — Kanban access UI (`components/sidebar/TeamListView.tsx`, `app/team-meeting/page.tsx`)
- **WT-009#3** — "Delete Agents Too" checkbox UI + API wiring (`TeamListView.tsx`, `app/api/teams/[id]/route.ts`)
- **WT-010#2** — Title Assignment Dialog registry compare (`components/governance/TitleAssignmentDialog.impl.tsx`)
- **WT-010#3** — R12 badge on team cards (`TeamListView.tsx`, `hooks/useTeamComposition.ts`)
- **WT-013#2** — rewrite SCEN-013 phases 4/6 (markdown)
- **WT-016#1** — `ChangeClient` unit test matrix (new file)
- **WT-017#3** — SCEN-023 R17 audit scenario (new markdown)
- **WT-021#1** — local install marketplace stamp (`app/api/agents/role-plugins/install/route.ts`)

**Total manual-inspect: 11 items.**

### Items deferred / out of scope

- **WT-009#4** — MANAGER role-plugin guidance → different GitHub repo (`Emasoft/ai-maestro-assistant-manager-agent`)
- **WT-019#1** — harness CDT MCP propagation → likely obsolete now that scenarios-autorunner is migrated into `.claude/`

**Total deferred: 2 items.**

## Grand total accounting (36 items)

| Category | Count |
|---|---|
| ✅ Already PR'd this + prior sessions (PRs #10, #11, #12) | 3 |
| ✅ Already fixed in HEAD (skip) | ~10 |
| ⏳ Verified pending, ready to spawn | 7 (collapse to 6 PRs via DeleteTeam merge) |
| ❓ Needs manual file inspection | 11 |
| 🚫 Out of scope / deferred | 2 |
| **Remainder unaccounted in this handoff** | ~3 |

## What to do in the next session (in order)

### 1. Review + merge (or reject) the 3 draft PRs

- PR #10 — plain review, merge when happy
- PR #11 — compare against closed PR #8 if curious; merge when happy; close PR #8
- PR #12 — same, close PR #9 after

### 2. Spawn implementers for the 7 verified-pending items

Use the proven workflow:

```
Agent({
  subagent_type: "scenario-improvement-implementer",
  isolation: "worktree",
  description: "WT-NNN#N implementer",
  prompt: <detailed prompt — see PR #10's spawn as template>
})
```

First step of every agent prompt: `git checkout -B <descriptive-branch> feature/team-governance` (aligns from the stale `origin/main` base the `isolation: worktree` machinery uses by default).

**Merge opportunity:** WT-006/7#2 + WT-009#2 both touch `DeleteTeam` G03 loop. One agent, one PR.

### 3. Manually inspect the 11 unknown items

Read each referenced file. Classify as FIXED / PENDING / OBSOLETE. Some may collapse (e.g., the 3-scenarios-same-root-cause pattern). Only spawn for confirmed-pending.

### 4. Clean up stale worktrees (with user approval)

After the draft PRs are merged, these worktrees can be removed:

```bash
git worktree remove --force .claude/worktrees/agent-a0f685c3   # stale orphan
git worktree remove --force .claude/worktrees/agent-a43b458e   # stale orphan
git worktree remove --force .claude/worktrees/agent-a94270f8   # stale orphan
git worktree remove --force .claude/worktrees/agent-ac22d78a   # stale orphan
git worktree remove --force .claude/worktrees/agent-a91d154f   # smoke test
git worktree remove --force .claude/worktrees/agent-a76eedfc   # old PR #8 (after merging #11 + closing #8)
git worktree remove --force .claude/worktrees/agent-a1c77782   # old PR #9 (after merging #12 + closing #9)
git worktree remove --force .claude/worktrees/agent-ad37fdf8   # PR #10 source (after merging)
git worktree remove --force .claude/worktrees/p0-001-cp        # PR #11 source (after merging)
git worktree remove --force .claude/worktrees/p0-002-002-cp    # PR #12 source (after merging)
```

These worktrees contain only working-directory copies; their commits are preserved in the branches (and on fork via pushed branches for #11, #12).

## Lessons learned this session (add to CLAUDE.md as needed)

1. **`isolation: worktree` branches from `origin/main`, not the current checked-out branch.** Always align via `git checkout -B <branch> feature/team-governance` as the first step inside any spawned implementer. Confirmed twice in this session.

2. **Proposal files are frozen in time.** A P0 can be marked "pending" in SCEN-009's proposal file because the proposal was written before SCEN-020's in-run fix landed. Always verify against current source code before spawning an implementer — otherwise you burn 100K subagent tokens re-implementing something that's already in place, and may even introduce regression.

3. **`cherry-pick` is the right tool for PR rebase.** When PR branches are based on a stale parent but the diff area wasn't touched by the session's new commits, `git cherry-pick <sha>` on a fresh branch from current HEAD produces a clean replay without history rewriting or force-push. This worked for PRs #11 and #12.

4. **Safety tags are cheap insurance.** `git tag safety/before-p0-batch-YYYYMMDD feature/team-governance` + `git push fork safety/...` creates a multi-layer restore point (local tag + local reflog + remote ref). Do this before ANY batch operation on a branch with significant uncommitted-elsewhere work.

5. **LLM Externalizer `code_task` is ONE file at a time.** It auto-batches large file lists but each call still processes files in isolation — the LLM cannot cross-reference file A against file B if they're in different batches. Wrong tool for "verify all 29 proposals against all 20 source files". Right tool: Read + Grep from the parent session, surgically.

6. **DRAFT PRs are the right default for autonomous batches.** `gh pr create --draft` lets the user preview on GitHub before the PR enters "ready for review" state. Old PRs can stay OPEN as rollback reference during the transition.

## Resume command

```bash
cd ~/ai-maestro
claude --continue
```

First message:

```
Read docs_dev/2026-04-14-handoff-session3-p0-drafts.md and resume. First review the 3 draft PRs (#10, #11, #12) on Emasoft/ai-maestro fork. Then inspect the 11 "needs manual" P0 items and classify each as FIXED/PENDING. Then spawn implementer agents for the verified-pending items (6-7 PRs worth). Use DRAFT PRs throughout. Never merge, never touch feature/team-governance branch pointer, never push to origin (23blocks-OS/ai-maestro), only push to fork (Emasoft/ai-maestro).
```
