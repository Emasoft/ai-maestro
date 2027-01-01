# MASTER BUG LIST — worktree bug recovery
**Generated:** 2026-05-04
**Source:** 9 Sonnet agents scanned 105 unique local commits across 56 unmerged worktree branches
**Per-batch reports:** `reports/bug-recovery/batch-00..08_bugs.md`

## Headline finding

**The Rule 4 fix-as-you-go architecture worked.** 104 of 105 commits scanned are already applied to current HEAD (`feature/phase6-jsonl-rebase-test`). The worktree branches are stale on a bogus base (the EnterWorktree v2.1.128 bug spawned them from `origin/main` 951 commits ago), but the actual bug-fix WORK landed in-place via direct commits on the current branch as scenarios ran.

## Aggregate scan totals

| Class | Count | All applied? |
|---|---|---|
| BUG-FIX | ~39 | yes |
| FEATURE | ~31 | yes (most) |
| TEST | ~10 | yes except a07b0972 |
| DOCS | ~13 | yes (in-repo); 1 N/A (external plugin specs) |
| INFRA | ~2 | yes |
| NOISE/MERGE | ~10 | n/a |
| **TOTAL** | **~105** | **104 applied / 1 to restore / 0 conflicting** |

## Items requiring action

### 1. `a07b0972` — RESTORE (TEST regression)

- **What:** `tests/integration/change-title-authcontext-required.test.ts` (167 lines, 6 hard-throw tests for ChangeTitle/ChangeTeam Gate 0 authContext guard).
- **Why missing:** Was committed on a worktree branch on Apr 24 2026, never replayed onto current branch. The PRODUCTION Gate 0 guard *itself* IS on HEAD — only the regression test for it is missing.
- **Risk if not restored:** A future refactor could split the Gate 0 guard across pipeline side effects without anyone noticing, because the existing `governance-title-auth.test.ts` mocks element-management-service wholesale and can't exercise the real Gate 0 hard-throw.
- **Re-application:** `git show a07b0972 -- tests/integration/change-title-authcontext-required.test.ts > tests/integration/change-title-authcontext-required.test.ts` (extract from git history, write file). Then `yarn test --run tests/integration/change-title-authcontext-required.test.ts` to verify all 6 tests pass on HEAD.

## Items NOT requiring action

### 2. `58ca775e` — already on HEAD (and improved)
- Recovery scan flagged as "unsure". Actual current HEAD has **10 tests** in `tests/unit/jsonl-reader.test.ts` (the worktree commit had 7). HEAD is strictly ahead. No action.

### 3. `fa6f7f28` — out of scope
- `docs_dev/` patch specs targeting external plugin repos: `ai-maestro-assistant-manager-agent`, `ai-maestro-maintainer-agent`, `ai-maestro-autonomous-agent`. These need to be applied in those plugins' own repos, not in `ai-maestro` itself. Defer for a separate cross-repo session.

### 4. All 102 other commits
- Already on HEAD. The corresponding bug fixes / features / tests / docs have been applied through the in-place Rule 4 fix-as-you-go process during the 26-scenario batch.

## Worktree cleanup recommendation (after this fix lands)

The 56 unmerged worktree branches and the 2 active worktrees (`agent-ab1ac9d8`, `agent-afc5e2c4`, both empty stubs) can now be:

1. Tagged as `archive/pre-v2.1.128-tainted/<branch>` for safety
2. Deleted with `git branch -D` and `git worktree remove --force`

This reclaims ~617 MB and removes noise from `git branch --no-merged`. The work they represented is verified-in-place on HEAD via this audit.
