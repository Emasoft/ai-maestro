# Handoff — Session 2 post-migration (2026-04-14 late session)

**Predecessor:** [2026-04-14-handoff-post-overnight-batch.md](2026-04-14-handoff-post-overnight-batch.md)

## TL;DR

- Migrated the `scenarios-autorunner` plugin into the ai-maestro project itself (`.claude/`). The plugin is uninstalled; the agents, skills, scripts, and hooks now live in `.claude/agents/`, `.claude/skills/`, `.claude/scripts/`, `.claude/settings.json`.
- Established **1 canonical + 2 symlinks** for the scenarios rules file: `tests/scenarios/SCENARIOS_TESTS_RULES.md` is the only real file; `.claude/rules/SCENARIOS_TESTS_RULES.md` and `.claude/skills/scenarios-rules/references/rules.md` are symlinks to it. Cannot drift.
- Rule 12 renamed from STEP-UP-AUTH → SUDO-MODE across all migrated files to match the canonical.
- Wrote a project-scoped write-guard hook at `.claude/scripts/subagent-write-guard.sh`. Both subagents (`scenario-runner`, `scenario-improvement-implementer`) have `PreToolUse` entries in their frontmatter pointing at it.
- Built a P0 digest at `docs_dev/2026-04-14-p0-digest-raw.md` listing 58 P0 items extracted from the 22 overnight proposal files (SCEN-001..022).
- **Blocker hit mid-session**: the Agent tool schema in THIS session was generated at session start and only lists `scenarios-autorunner:scenario-improvement-implementer` (plugin-namespaced). That plugin version does NOT carry the new write-guard hook. The project-scoped bare-name version (`scenario-improvement-implementer` from `.claude/agents/`) is only spawnable after a session restart refreshes the tool schema.
- **User decision**: defer P0 spawning to next session (option 1) so the next session can spawn the project-scoped implementer with working guards.

## This session's commits (on `feature/team-governance`)

```
42fb9a2f docs(claude): one source of truth for scenarios rules — symlink the duplicates
95770e8e docs(claude): align Rule 12 name with canonical SCENARIOS_TESTS_RULES.md
95fa9adb fix(claude): scrub plugin-era references after scenarios migration
82e7f78e feat(claude): migrate scenarios-autorunner plugin into project scope
5ada79da feat(claude): project-scoped subagent write-guard
a893721e chore(overnight): pre-P0-batch checkpoint ← base (from session 1)
```

11 commits ahead of `fork/feature/team-governance`. Not pushed. Do not push without user approval.

## What the next session MUST do

### Step 0 — Verify the write-guard is actually spawnable by bare name

After Claude Code restart, the Agent tool schema should list `scenario-improvement-implementer` as a bare subagent type (from `.claude/agents/`). Confirm by doing one test spawn:

```
Agent({
  subagent_type: "scenario-improvement-implementer",
  description: "write-guard smoke test",
  prompt: "Run Bash: echo ok > /tmp/project-shadow-smoke-test.log. Then Return: [DONE] smoke test - wrote log file",
  isolation: "worktree"
})
```

Expected: the agent spawns in a worktree, the Bash call triggers the PreToolUse hook, the hook allows `/tmp/...` writes, the log file is written, and the agent returns. If the bare name is not resolvable, fall back to prompt-based constraint (Option B from `.claude/rules/prevent-subagents-to-write-outside.md`).

If the smoke test passes, the hook is wired up and real P0 spawns are safe.

### Step 1 — Handle the 2 existing completed batch-2 worktrees first

Two worktrees from session 1 contain real completed P0 implementations that never got pushed:

| Worktree dir | Branch | Commit | Source | Content |
|---|---|---|---|---|
| `.claude/worktrees/agent-a76eedfc` | `worktree-agent-a76eedfc` | `2874350a` | SCEN-001 P0-001 | `feat(governance): make authContext mandatory positional arg on ChangeTitle/ChangeTeam`. 386 lines changed, includes `tests/integration/governance-title-auth.test.ts`, 6/6 tests pass. |
| `.claude/worktrees/agent-a1c77782` | `p0-002-002-deleteteam-plugin-uninstall` | `8a2daee5` | SCEN-002 P0-002-002 | `feat(governance): add G14c role-plugin uninstall on title release`. 117 lines added to `services/element-management-service.ts`. |

Both branch from `a893721e` (4 commits behind current HEAD). To ship them:

```bash
# In each worktree:
cd .claude/worktrees/agent-a76eedfc
git rebase feature/team-governance  # pick up the 4 recent commits
npx tsc --noEmit                     # must pass
yarn build                           # must pass
# If both pass: push to fork
git push -u fork worktree-agent-a76eedfc
# Then from parent repo:
gh pr create --base feature/team-governance --head worktree-agent-a76eedfc --repo Emasoft/ai-maestro \
  --title "fix: P0-001 from SCEN-001 — authContext mandatory on ChangeTitle/ChangeTeam" \
  --body "..."
```

Same for the second worktree. **Do not merge**. The user approves PRs manually.

If a rebase conflicts, stop and ask the user — don't resolve blind.

### Step 2 — Clean up 4 orphan worktrees (if user approves)

4 stale worktrees point at `6eee4e4e` (pre-SEC-PHASE-1c v0.27.0), 72 commits behind current HEAD, with only untracked `.claude/` files. Never committed anything:

```
.claude/worktrees/agent-a0f685c3
.claude/worktrees/agent-a43b458e
.claude/worktrees/agent-a94270f8
.claude/worktrees/agent-ac22d78a
```

These hold no real work. Rule 0 says never delete uncommitted files without permission — **ASK the user** before running `git worktree remove`. If they approve, one-liner per worktree:

```bash
git worktree remove --force .claude/worktrees/agent-a0f685c3
```

### Step 3 — Resume P0 spawning (task #137)

Read `docs_dev/2026-04-14-p0-digest-raw.md` — 58 P0 items across 22 scenarios. Mark the 2 already-completed ones (P0-001-001, P0-001-002 from SCEN-001 and P0-002-002 from SCEN-002) as DONE — they're the content of the two worktrees in Step 1.

Remaining ~55 P0s need implementers. Per scenario breakdown:

| SCEN | P0s | notes |
|---|---|---|
| 001 | 2 | both DONE in `worktree-agent-a76eedfc` |
| 002 | 3 | P0-002-002 DONE; 2 remaining (P0-002-001 registry.json drift, P0-002-003 UI delete not persisted) |
| 003 | 2 | wizard client normalization; filters |
| 004 | 5 | Haephestos plugin creation issues |
| 005 | 6 | manager-gate team lifecycle |
| 006 | 2 | codex client gate |
| 007 | 3 | mixed clients gate |
| 008 | 2 | no-plugin client gate |
| 009 | 4 | MANAGER-driven team creation |
| 010 | 3 | R12 partial team detection |
| 011 | 1 | R15 written orders workflow |
| 012 | 2 | R17 core plugin enforcement |
| 013 | 2 | R17 core plugin codex |
| 014 | 2 | mobile (SCEN-016 is the responsive work) |
| 015 | 2 | AMP end-to-end |
| 016 | 1 | R18 change-client (already DONE in main branch — P0 may be obsolete) |
| 017 | 6 | R17 UI disable protection (fresh scenario) |
| 018 | 5 | MAINTAINER lifecycle |
| 019 | 2 | marketplace lifecycle |
| 020 | 0 | core plugins unchangeable (all P0s already shipped) |
| 021 | 1 | user/local scope isolation |
| 022 | 0 | MANAGER autonomous config ops (all P0s already shipped) |

For each remaining P0:
1. Spawn a bare-name `scenario-improvement-implementer` with `isolation: "worktree"` and the specific P0 ref
2. The write-guard hook fires on every Bash/Edit/Write
3. Agent returns a branch name
4. Parent verifies tsc + build + tests, pushes to fork, creates PR
5. Record PR URL in `tests/scenarios/reports/overnight-p0-pr-list.md`
6. **Never merge**

Use a ~60s cooldown between spawns if rate limits hit. Budget 5-10 P0s per session before checkpointing.

## Files to read in order (next session)

1. This handoff file
2. Previous handoff: `docs_dev/2026-04-14-handoff-post-overnight-batch.md`
3. P0 digest: `docs_dev/2026-04-14-p0-digest-raw.md`
4. The write-guard rule: `.claude/rules/prevent-subagents-to-write-outside.md`
5. The canonical rules: `tests/scenarios/SCENARIOS_TESTS_RULES.md`
6. The improvement implementer agent: `.claude/agents/scenario-improvement-implementer.md`

## Open tasks (pending / in_progress)

- **#137 in_progress** — Process P0 proposals as separate PRs (THE active work)
- **#140 pending** — Rate-limit retry experiment (TRDD-1222f06a)
- **#141 pending** — Scenarios-autorunner v2 with dev-browser (TRDD-f79f6047) — note this is partly obsolete since the plugin was dissolved into `.claude/`, but the v2 design ideas about persistent Chromium, UI-driven cleanup, and rate-limit outer wrappers still apply as refactor targets
- **#113 pending** — R20 v3.6.0 disk migration
- **#131 pending** — Add MAINTAINER_POLL_INTERVAL_MS env var
- **#115 pending** — VPN-wide human chatroom (backlog)

## Resume command

```bash
# In the current session:
/exit

# Then:
cd ~/ai-maestro
claude --continue
```

First message to the new session:

```
Read docs_dev/2026-04-14-handoff-session2-post-migration.md and resume from Step 0 (write-guard smoke test via bare-name scenario-improvement-implementer). Then Step 1 (verify + push the 2 batch-2 worktrees), then Step 3 (spawn remaining P0 implementers in small batches). NEVER merge any PR, NEVER push to origin, only push to fork.
```
