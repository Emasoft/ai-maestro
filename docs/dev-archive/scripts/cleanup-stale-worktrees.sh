#!/usr/bin/env bash
# Cleanup stale worktree branches (no active worktree references)
# Generated 2026-03-27
set -euo pipefail

branches=(
  worktree-rck-0a32e8
  worktree-rck-129916
  worktree-rck-202043
  worktree-rck-20b197
  worktree-rck-2a7a39
  worktree-rck-328390
  worktree-rck-4d94f6
  worktree-rck-4f4d3c
  worktree-rck-56ac01
  worktree-rck-587ce0
  worktree-rck-672a9c
  worktree-rck-6921aa
  worktree-rck-834e47
  worktree-rck-840bdd
  worktree-rck-8b7391
  worktree-rck-8e85f8
  worktree-rck-92fad2
  worktree-rck-a13f7a
  worktree-rck-b9afd8
  worktree-rck-b9d78c
  worktree-rck-bfb2d5
  worktree-rck-c49bc6
  worktree-rck-c6bb7c
  worktree-rck-c8dfb1
  worktree-rck-cf151c
  worktree-rck-dd406d
  worktree-rck-e9ae5c
  worktree-rck-ec682b
  worktree-rck-eead5d
  worktree-rck-f44802
  worktree-rck-f8036f
)

deleted=0
failed=0

for b in "${branches[@]}"; do
  if git branch -d "$b" 2>/dev/null; then
    echo "[DELETED] $b"
    ((deleted++))
  elif git branch -D "$b" 2>/dev/null; then
    echo "[FORCE-DELETED] $b (unmerged)"
    ((deleted++))
  else
    echo "[FAILED] $b"
    ((failed++))
  fi
done

echo ""
echo "Summary: $deleted deleted, $failed failed out of ${#branches[@]} total"
