# Phase 5 — WRONG-BASE ABORT (FAILED)

**Status:** FAILED — aborted before any code changes were made.
**Reason:** Worktree was cut from the wrong base branch. The prompt's explicit fast-fail condition was triggered.
**Rule invoked:** Prompt §PARENT BRANCH — VERIFIED: *"If somehow the worktree is on another base (e.g. 9e9db9a0 origin/main), STOP and return FAILED with the wrong-base diagnosis — do NOT try to rebase."*

---

## Diagnosis

### What the prompt required

The parent session was supposed to be on `feature/jsonl-session-browser` @ `294b0d18`, and the worktree was supposed to be cut from that commit (or a descendant).

The prompt required:
```
git log --oneline -3                         # HEAD must descend from 294b0d18
git rev-parse feature/jsonl-session-browser  # must exist and match
```

### What I found instead

```
HEAD:           9e9db9a097dc2341f140cc31f1057c928fbc9dd5
HEAD branch:    worktree-agent-afc5e2c4
HEAD subject:   Merge pull request #332 from 23blocks-OS/fix/terminal-cutoff-backpressure (v0.29.8)
HEAD lineage:   descends from origin/main, NOT from feature/jsonl-session-browser
```

`9e9db9a0` is the tip of `origin/main` (the commit mentioned in the prompt's own fast-fail example text).

### Ancestry checks

All three ancestry checks confirm the wrong-base diagnosis:

| Check | Command | Result |
|---|---|---|
| Required base is an ancestor of HEAD | `git merge-base --is-ancestor 294b0d18 HEAD` | **NO** (exit 1) |
| Target branch is an ancestor of HEAD | `git merge-base --is-ancestor feature/jsonl-session-browser HEAD` | **NO** (exit 1) |
| Merge-base between HEAD and target branch | `git merge-base HEAD feature/jsonl-session-browser` | `2cbc859ead97082a9295e279416c0f8c06cf8513` (a pre-divergence commit, weeks old) |

The merge base is `2cbc859e`, a shared ancestor that predates both `9e9db9a0` (origin/main tip) and `294b0d18` (feature/jsonl-session-browser tip). This means the two branches have diverged — HEAD (my worktree) is on the origin/main lineage, and `feature/jsonl-session-browser` is on a separate lineage that branched off earlier.

### Worktree list

```
~/ai-maestro                                  294b0d18 [feature/jsonl-session-browser]   (MAIN CHECKOUT — correct branch)
~/ai-maestro/.claude/worktrees/agent-ab1ac9d8 9e9db9a0 [worktree-agent-ab1ac9d8]         (another worktree on origin/main)
~/ai-maestro/.claude/worktrees/agent-afc5e2c4 9e9db9a0 [worktree-agent-afc5e2c4] locked  (THIS worktree — wrong base)
```

The main checkout is correctly on `feature/jsonl-session-browser` @ `294b0d18`. But my worktree (`agent-afc5e2c4`) was created from `9e9db9a0` (origin/main tip), not from the main checkout's current branch.

### Why this matters for Phase 5

Phase 4 of the JSONL browser redesign landed on `feature/jsonl-session-browser` at commit `294b0d18` and its ancestors:

```
294b0d18 test(jsonl-reader): SCEN-027 + docs + README link (Phase 4)
92799e5f test(jsonl-reader): unit tests for useJsonlSession helpers (Phase 3)
69920347 feat(jsonl-reader): wire Sessions tab into AgentProfilePanel (Phase 3)
...
```

Phase 5 must build on top of that — the prompt's deliverable list explicitly extends files and types that exist on that branch (`rust-tools/aim-jsonl-reader/src/context.rs`, `services/sessions-browser-service.ts`, `lib/jsonl-reader.ts`, `lib/jsonl-reader-protocol.ts`, `types/sessions-browser.ts`, etc.). Without that parent commit in my ancestry, those files either don't exist on my HEAD or exist in an earlier, incompatible form — implementing Phase 5 here would either fail to apply cleanly or silently overwrite Phase 3/4 work when eventually merged.

### Why I did not try to rebase or fast-forward

The prompt explicitly forbids it:

> If somehow the worktree is on another base (e.g. 9e9db9a0 origin/main), STOP and return FAILED with the wrong-base diagnosis — **do NOT try to rebase**.

Additional self-imposed reasons a rebase would be wrong here:

1. **Risk of silent drift.** A rebase from `2cbc859e` to `294b0d18` across weeks of divergent history would pull hundreds of commits and touch potentially hundreds of files in my worktree — any conflict resolution would be a judgement call that the parent session should make, not me.
2. **Locked worktree.** `git worktree list` shows this worktree as `locked`, which typically means the parent has pinned it deliberately. Unlocking and mutating it uninvited violates the parent's assumptions.
3. **CLAUDE.md Rule 0 / IRON RULES.** "NEVER update the git config. NEVER run destructive git commands (reset --hard, force push, etc.) unless explicitly requested." A wrong-base rebase is exactly the kind of structural operation that needs explicit parent approval.
4. **Parent-session visibility.** Returning FAILED makes the wrong-base condition loud and immediate. Attempting to rebase silently would either succeed (producing Phase 5 code built on an unexpected history) or fail with conflicts (leaving the worktree half-rebased and harder to recover).

## What the parent session likely needs to do

One of the following (parent's call, not mine):

1. **Re-create this worktree from the correct base.** From the main checkout on `feature/jsonl-session-browser`:
   ```bash
   cd ~/ai-maestro
   git worktree remove --force .claude/worktrees/agent-afc5e2c4
   git worktree add -b <new-branch-name> .claude/worktrees/agent-afc5e2c4 feature/jsonl-session-browser
   ```
   Then re-spawn the Phase 5 subagent against the refreshed worktree.

2. **Cherry-pick / rebase this worktree's branch.** If for some reason the existing worktree branch must be preserved, the parent can `git -C .claude/worktrees/agent-afc5e2c4 rebase feature/jsonl-session-browser` (accepting all the conflicts that may arise) and only then re-spawn. This is materially riskier because of the weeks of divergence, and I recommend option 1.

3. **Move Phase 5 scope to a fresh worktree** cut cleanly from `feature/jsonl-session-browser`. Cleanest option.

## Plan deviations

None. No code was changed. No commits were attempted. No builds or tests were run.

The only artifact produced during this abort is this report file itself (at `reports/jsonl-browser-phase5/` per Rule 14 REPORTS-TO-PROJECT-ROOT in the tests/scenarios rules doc).

## Risks observed

None new. The wrong-base situation is itself the risk, and it was detected at the earliest possible moment (the first non-Skill tool call).

## Verification commands (reproducible)

```bash
# Confirm worktree is at the wrong commit
git rev-parse HEAD
# => 9e9db9a097dc2341f140cc31f1057c928fbc9dd5

# Confirm target branch exists and is at the expected commit
git rev-parse feature/jsonl-session-browser
# => 294b0d1801201d2c48ffef63469414adc8409a01

# Confirm required base is NOT in HEAD's ancestry
git merge-base --is-ancestor 294b0d18 HEAD; echo "exit=$?"
# => exit=1  (means NOT an ancestor)

# Show actual merge base (shared ancestor)
git merge-base HEAD feature/jsonl-session-browser
# => 2cbc859ead97082a9295e279416c0f8c06cf8513  (pre-divergence commit)
```

## Return value

```
[FAILED] Phase 5 — worktree cut from origin/main (9e9db9a0), not from feature/jsonl-session-browser (294b0d18). Cannot implement without the Phase 3/4 ancestor commits.
Report: ~/ai-maestro/reports/jsonl-browser-phase5/20260421T160627Z-phase5-WRONG-BASE-ABORT.md
Branch: worktree-agent-afc5e2c4
```
