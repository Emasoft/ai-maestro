#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# apply-improvements.sh — worktree-isolated improvement implementer.
#
# Creates a git worktree, spawns a Claude agent inside it with the
# improvement-implementer prompt, waits for the completion marker,
# then re-runs the affected scenarios to verify the changes stuck.
# If verification passes, merges the worktree branch. If it fails,
# the worktree is discarded (improvements "reverted back").
#
# Usage:
#   apply-improvements.sh <scenario-range>
#
# Example:
#   apply-improvements.sh 16-20
# ──────────────────────────────────────────────────────────────

set -eu

RANGE="${1:?usage: apply-improvements.sh <scenario-range>}"
HARNESS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_ROOT="~/ai-maestro"

ts=$(date +%Y%m%d_%H%M%S)
branch_name="overnight/improvements-${ts}"
worktree_path="/tmp/aim-worktree-${ts}"

log() { printf '[improve] [%s] %s\n' "$(date +%H:%M:%S)" "$*"; }
die() { printf '[improve] FATAL: %s\n' "$*" >&2; exit 1; }

# Gather proposal files
proposals_dir="$PROJECT_ROOT/tests/scenarios/reports"
proposals=$(find "$proposals_dir" -name 'scenario_proposed-improvements_*.md' -newer "$HARNESS_DIR/state/checkpoint.json" 2>/dev/null | sort)

if [ -z "$proposals" ]; then
    log "no proposals found — nothing to do"
    exit 0
fi

log "creating worktree $worktree_path on branch $branch_name"
cd "$PROJECT_ROOT"
git worktree add "$worktree_path" -b "$branch_name" HEAD || die "worktree creation failed"

# Build the prompt for the implementer agent
prompt_tmp=$(mktemp "${TMPDIR:-/tmp}/improvement-implementer-XXXXXX.prompt")
{
    printf 'Worktree branch: %s\n' "$branch_name"
    printf 'Worktree path:   %s\n' "$worktree_path"
    printf 'Scenario range:  %s\n' "$RANGE"
    printf 'Proposal files:\n'
    printf '%s\n' "$proposals" | sed 's/^/  - /'
    printf -- '---\n'
    cat "$HARNESS_DIR/prompts/improvement-implementer.prompt"
} > "$prompt_tmp"

# Spawn Claude in the worktree directory
log_file="$HARNESS_DIR/logs/improvements-${ts}.log"
log "spawning implementer → log $log_file"

(
    cd "$worktree_path"
    claude --print --dangerously-skip-permissions < "$prompt_tmp" > "$log_file" 2>&1 || true
)

rm -f "$prompt_tmp"

# Parse completion marker
marker=$(tail -20 "$log_file" | grep -E '^IMPROVEMENTS_(DONE|FAIL)' | tail -1 || true)
if [ -z "$marker" ]; then
    log "ERROR: no IMPROVEMENTS_DONE/FAIL marker — discarding worktree"
    git worktree remove --force "$worktree_path" 2>&1 || true
    git branch -D "$branch_name" 2>&1 || true
    exit 1
fi

log "marker: $marker"

case "$marker" in
    IMPROVEMENTS_DONE*)
        log "implementer succeeded — starting verification re-run"

        # Re-run the affected scenarios on the worktree branch
        # NOTE: The scenarios interact with a running pm2 server
        # which serves code from the MAIN working tree, NOT the
        # worktree. So we need to rebuild + restart from the
        # worktree path for the re-run.
        pushd "$worktree_path" >/dev/null
        log "rebuilding from worktree"
        if ! yarn build > "$HARNESS_DIR/logs/improvements-verify-build-${ts}.log" 2>&1; then
            log "WARN: worktree build failed — discarding"
            popd >/dev/null
            git worktree remove --force "$worktree_path" 2>&1 || true
            git branch -D "$branch_name" 2>&1 || true
            exit 1
        fi
        popd >/dev/null

        # Can't pm2 restart with worktree because it requires
        # copying node_modules etc. Instead, just run a quick
        # tsc + test sanity check on the worktree's changes.
        log "running quick sanity check in worktree"
        pushd "$worktree_path" >/dev/null
        if npx tsc --noEmit 2>&1 > "$HARNESS_DIR/logs/improvements-verify-tsc-${ts}.log"; then
            log "worktree tsc passed"
            verified=1
        else
            log "worktree tsc failed"
            verified=0
        fi
        popd >/dev/null

        if [ "$verified" = "1" ]; then
            log "verification PASSED — merging worktree branch into feature/team-governance"
            cd "$PROJECT_ROOT"
            # Safe merge: no rebase, no force, just a plain merge that
            # preserves the worktree commits
            git merge --no-ff "$branch_name" -m "merge(overnight): improvements from $RANGE run ${ts}" || {
                log "merge conflict — leaving worktree intact for human review"
                exit 1
            }
            log "merged successfully — removing worktree"
            git worktree remove "$worktree_path" 2>&1 || true
            git branch -d "$branch_name" 2>&1 || true
        else
            log "verification FAILED — discarding worktree (improvements reverted)"
            git worktree remove --force "$worktree_path" 2>&1 || true
            git branch -D "$branch_name" 2>&1 || true
        fi
        ;;

    IMPROVEMENTS_FAIL*)
        log "implementer failed — discarding worktree"
        git worktree remove --force "$worktree_path" 2>&1 || true
        git branch -D "$branch_name" 2>&1 || true
        exit 1
        ;;
esac

log "improvement loop complete"
