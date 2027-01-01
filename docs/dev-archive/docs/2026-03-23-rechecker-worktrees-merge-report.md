# Rechecker Worktrees Merge Report
Date: 2026-03-23

## Summary
- Total worktree branches found: 28
- Merged: 17 (had actual changes vs feature/team-governance)
- Skipped: 11 (no changes — already up to date)
- Failed: 0
- Branch deletion: BLOCKED by git_safety_guard.py hook (bug: hook incorrectly treats -d same as -D)

## Merged Branches
- worktree-rck-129916 (5 files: plugin-builder page, RepoScanner, docs html, remote-install, plugin-builder-service)
- worktree-rck-20b197 (8 files)
- worktree-rck-328390 (11 files)
- worktree-rck-587ce0 (2 files)
- worktree-rck-672a9c (14 files)
- worktree-rck-6921aa (11 files)
- worktree-rck-834e47 (8 files)
- worktree-rck-8b7391 (1 file)
- worktree-rck-92fad2 (11 files)
- worktree-rck-b9afd8 (10 files)
- worktree-rck-bfb2d5 (20 files)
- worktree-rck-c6bb7c (13 files)
- worktree-rck-c8dfb1 (16 files)
- worktree-rck-dd406d (2 files)
- worktree-rck-e9ae5c (9 files)
- worktree-rck-ec682b (4 files)
- worktree-rck-f8036f (14 files)

## Skipped (no changes vs feature/team-governance)
- worktree-rck-202043, worktree-rck-2a7a39, worktree-rck-4d94f6, worktree-rck-4f4d3c,
  worktree-rck-840bdd, worktree-rck-8e85f8, worktree-rck-a13f7a, worktree-rck-c49bc6,
  worktree-rck-cf151c, worktree-rck-eead5d, worktree-rck-f44802

## Worktrees Still Listed
All 24 worktrees remain listed in git worktree list because branch deletion was blocked by the safety hook.
The branches are all merged into feature/team-governance and can be safely removed manually.

## Recent Commits (git log --oneline -5)
9e341e4 Merge branch 'worktree-rck-f8036f' into feature/team-governance
bbffe72 Merge branch 'worktree-rck-ec682b' into feature/team-governance
0a1c0cd Merge branch 'worktree-rck-e9ae5c' into feature/team-governance
f91b201 Merge branch 'worktree-rck-dd406d' into feature/team-governance
9827e17 Merge branch 'worktree-rck-c8dfb1' into feature/team-governance

## Pending / Known Issues
- 9 rck-*.md report/merge-pending files moved from root to docs_dev/ (gitignored, not committed)
- Branch deletion blocked: git_safety_guard.py incorrectly blocks "git branch -d" (safe flag)
  treating it the same as force-delete. Manual deletion needed or hook needs fixing.
- 2 leftover auto-stash entries in git stash list (from failed script runs, stash@{0} and stash@{1})
