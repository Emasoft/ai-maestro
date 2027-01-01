#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# Master overnight scenario orchestrator.
#
# Runs a range of scenarios sequentially, applies the improvement
# loop after the batch, and re-runs affected scenarios to verify.
#
# Usage:
#   run-all-scenarios.sh <start>-<end> [--no-improvements]
#
# Example:
#   run-all-scenarios.sh 1-20
#   run-all-scenarios.sh 16-20 --no-improvements
#
# Designed to be launched inside a tmux session named aim-overnight.
# The companion auto-continue-watchdog.sh should be running in a
# sibling tmux window to handle rate-limit injection.
# ──────────────────────────────────────────────────────────────

set -eu

RANGE="${1:?usage: run-all-scenarios.sh <start>-<end> [--no-improvements]}"
NO_IMPROVEMENTS=""
if [ "${2:-}" = "--no-improvements" ]; then
    NO_IMPROVEMENTS=1
fi

HARNESS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="~/ai-maestro"
RESULTS_FILE="$HARNESS_DIR/state/results.json"
CHECKPOINT_FILE="$HARNESS_DIR/state/checkpoint.json"
LOG_FILE="$HARNESS_DIR/logs/master-$(date +%Y%m%d_%H%M%S).log"
mkdir -p "$HARNESS_DIR/logs" "$HARNESS_DIR/state"

exec > >(tee -a "$LOG_FILE") 2>&1

log() { printf '[master] [%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
die() { printf '[master] FATAL: %s\n' "$*" >&2; exit 1; }

# Parse range
start="${RANGE%-*}"
end="${RANGE#*-}"
if ! [[ "$start" =~ ^[0-9]+$ ]] || ! [[ "$end" =~ ^[0-9]+$ ]]; then
    die "invalid range: $RANGE (expected NNN-NNN)"
fi
if [ "$start" -gt "$end" ]; then
    die "invalid range: start ($start) > end ($end)"
fi

log "overnight batch starting — range=$start..$end pid=$$"

# ── Preflight ────────────────────────────────────────────────
log "preflight: server health check"
if ! curl -s -f http://localhost:23000/api/v1/health >/dev/null 2>&1; then
    log "preflight: server not responding — attempting pm2 restart"
    pm2 restart ai-maestro 2>&1 | tail -3 || die "pm2 restart failed"
    sleep 5
    curl -s -f http://localhost:23000/api/v1/health >/dev/null 2>&1 || die "server still not healthy after restart"
fi

# Load fixture helpers for cleanup utilities
source "$HARNESS_DIR/scripts/fixture-helpers.sh"

# Ensure tmux placeholder keeps server alive
tmux has-session -t _aim-placeholder 2>/dev/null || tmux new-session -d -s _aim-placeholder

# Kill stale cross-scenario tmux sessions
log "preflight: killing stale test sessions"
fixture_kill_tmux_by_prefix "scen0"
fixture_kill_tmux_by_prefix "scen1"
fixture_kill_tmux_by_prefix "cos-scen"
fixture_kill_tmux_by_prefix "test-"

# ── Main loop ────────────────────────────────────────────────
failed=()
passed=()
partial=()
errored=()

for n in $(seq "$start" "$end"); do
    printf -v scen_id "%03d" "$n"
    log "=== SCEN-${scen_id} START ==="

    # Update checkpoint (for resume after interruption)
    cat > "$CHECKPOINT_FILE" <<EOF
{"current":"SCEN-${scen_id}","range":"${RANGE}","start_ts":"$(date -Iseconds)","passed":${#passed[@]},"failed":${#failed[@]},"partial":${#partial[@]}}
EOF

    set +e
    bash "$HARNESS_DIR/scripts/scenario-runner.sh" "$n"
    rc=$?
    set -e

    case "$rc" in
        0) passed+=("SCEN-${scen_id}"); log "=== SCEN-${scen_id} PASS ===" ;;
        1) failed+=("SCEN-${scen_id}"); log "=== SCEN-${scen_id} FAIL ===" ;;
        2) partial+=("SCEN-${scen_id}"); log "=== SCEN-${scen_id} PARTIAL ===" ;;
        *) errored+=("SCEN-${scen_id}"); log "=== SCEN-${scen_id} ERROR rc=$rc ===" ;;
    esac
done

# ── Batch summary ────────────────────────────────────────────
log "=== BATCH SUMMARY ==="
log "PASSED (${#passed[@]}): ${passed[*]:-none}"
log "PARTIAL (${#partial[@]}): ${partial[*]:-none}"
log "FAILED (${#failed[@]}): ${failed[*]:-none}"
log "ERRORED (${#errored[@]}): ${errored[*]:-none}"

summary_report="$PROJECT_ROOT/tests/scenarios/reports/overnight-batch-${start}-${end}_$(date +%Y%m%d_%H%M%S).md"
cat > "$summary_report" <<EOF
# Overnight Batch Report

**Range:** SCEN-$(printf '%03d' "$start") to SCEN-$(printf '%03d' "$end")
**Started:** $(cat "$CHECKPOINT_FILE" 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('start_ts','?'))" 2>/dev/null || echo unknown)
**Ended:** $(date -Iseconds)
**Master log:** $LOG_FILE

## Results

| Status | Count | Scenarios |
|--------|-------|-----------|
| PASS | ${#passed[@]} | ${passed[*]:-(none)} |
| PARTIAL | ${#partial[@]} | ${partial[*]:-(none)} |
| FAIL | ${#failed[@]} | ${failed[*]:-(none)} |
| ERROR | ${#errored[@]} | ${errored[*]:-(none)} |

## Per-scenario reports

See \`tests/scenarios/reports/SCEN-NNN_*.report.md\` and the matching
\`scenario_proposed-improvements_NNN_*.md\` files.
EOF

log "summary report: $summary_report"

# ── Improvement loop ─────────────────────────────────────────
if [ -n "$NO_IMPROVEMENTS" ]; then
    log "--no-improvements flag — skipping improvement loop"
    exit 0
fi

log "=== IMPROVEMENT LOOP ==="

# Gather all proposal files from this batch
proposals=$(find "$PROJECT_ROOT/tests/scenarios/reports" -name 'scenario_proposed-improvements_*.md' -newer "$CHECKPOINT_FILE" 2>/dev/null | sort)
if [ -z "$proposals" ]; then
    log "no new proposal files — skipping improvement loop"
    exit 0
fi

log "found proposal files:"
printf '%s\n' "$proposals" | while read -r f; do log "  $f"; done

# Call apply-improvements.sh in worktree mode
if [ -f "$HARNESS_DIR/scripts/apply-improvements.sh" ]; then
    log "spawning improvement implementer in worktree"
    bash "$HARNESS_DIR/scripts/apply-improvements.sh" "$start-$end" || log "WARN: improvement loop failed"
else
    log "WARN: apply-improvements.sh not yet implemented — skipping"
fi

log "=== overnight batch complete ==="
