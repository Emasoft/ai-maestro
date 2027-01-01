#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# scenario-runner.sh — invoke Claude headlessly on one scenario.
#
# Usage:
#   scenario-runner.sh <scenario-number>
#
# Workflow:
#   1. Run setup-SCEN-NNN.sh (if exists) to provision fixtures
#   2. Invoke `claude -p` headlessly with the scenario-runner prompt,
#      feeding the scenario file path as the first line
#   3. Wait for the SCENARIO_DONE marker on stdout
#   4. Run cleanup-SCEN-NNN.sh (if exists) to revert fixtures
#   5. Record per-scenario result in state/results.json
#
# If Claude hits a rate limit, the auto-continue watchdog injects
# `continue` after 10 min, so this script just waits for the marker.
#
# Exit codes:
#   0  scenario passed
#   1  scenario failed (but ran to completion)
#   2  scenario partial (ran but with known issues)
#   3  setup failed
#   4  cleanup failed
#   5  unrecoverable error (no marker received)
# ──────────────────────────────────────────────────────────────

set -eu

SCEN_NUM="${1:?usage: scenario-runner.sh <scenario-number>}"
HARNESS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_ROOT="~/ai-maestro"
SCENARIOS_DIR="$PROJECT_ROOT/tests/scenarios"
PROMPT_FILE="$HARNESS_DIR/prompts/scenario-runner.prompt"
RESULTS_FILE="$HARNESS_DIR/state/results.json"
LOG_DIR="$HARNESS_DIR/logs"
mkdir -p "$LOG_DIR" "$HARNESS_DIR/state"

# Normalize scenario id to three digits: "18" → "018"
printf -v SCEN_ID "%03d" "$SCEN_NUM"

log() { printf '[runner] [SCEN-%s] %s\n' "$SCEN_ID" "$*"; }
die() { printf '[runner] [SCEN-%s] FATAL: %s\n' "$SCEN_ID" "$*" >&2; exit "${2:-5}"; }

# ── Locate the scenario file ─────────────────────────────────
scen_file=$(find "$SCENARIOS_DIR" -maxdepth 1 -name "SCEN-${SCEN_ID}_*.scen.md" -print -quit 2>/dev/null)
if [ -z "$scen_file" ]; then
    die "scenario file SCEN-${SCEN_ID}_*.scen.md not found" 3
fi
log "scenario file: $scen_file"

# ── Locate setup/cleanup scripts ─────────────────────────────
setup_script="$HARNESS_DIR/scenarios/setup-SCEN-${SCEN_ID}.sh"
cleanup_script="$HARNESS_DIR/scenarios/cleanup-SCEN-${SCEN_ID}.sh"

if [ ! -f "$setup_script" ]; then
    log "WARN: no setup script — scenario will rely on its own Phase 0"
fi
if [ ! -f "$cleanup_script" ]; then
    log "WARN: no cleanup script — relying on in-scenario CLEANUP phase"
fi

# ── Phase 1: setup ───────────────────────────────────────────
if [ -f "$setup_script" ]; then
    log "running setup"
    if ! bash "$setup_script" 2>&1 | tee -a "$LOG_DIR/SCEN-${SCEN_ID}-$(date +%Y%m%d_%H%M%S).log"; then
        die "setup script failed" 3
    fi
fi

# ── Phase 2: Claude headless invocation ──────────────────────
# We feed the scenario file path as the first line of the prompt,
# followed by a --- separator, followed by the generic runner prompt.
timestamp=$(date +%Y%m%d_%H%M%S)
log_file="$LOG_DIR/SCEN-${SCEN_ID}_${timestamp}.log"
prompt_tmp=$(mktemp "${TMPDIR:-/tmp}/scenario-runner-SCEN${SCEN_ID}-XXXXXX.prompt")

{
    printf '%s\n' "$scen_file"
    printf -- '---\n'
    cat "$PROMPT_FILE"
} > "$prompt_tmp"

log "invoking claude headless (prompt $prompt_tmp → log $log_file)"

# Use `claude --print --dangerously-skip-permissions -p "$(cat prompt)"`
# for unattended execution. --print emits stdout without interactive
# UI. The permission skip is SAFE here because the allow list we
# wrote to ~/.claude/settings.json already covers the scenarios'
# operations, AND the fixture provisioning is done by bash scripts
# outside Claude's oversight.
if ! claude --print --dangerously-skip-permissions < "$prompt_tmp" > "$log_file" 2>&1; then
    log "WARN: claude exited non-zero — checking log for completion marker"
fi

rm -f "$prompt_tmp"

# ── Phase 3: parse completion marker ─────────────────────────
# Look for SCENARIO_DONE or SCENARIO_FAIL in the LAST 20 lines
marker=$(tail -20 "$log_file" | grep -E '^SCENARIO_(DONE|FAIL)' | tail -1 || true)

if [ -z "$marker" ]; then
    log "ERROR: no completion marker in log — tail of log:"
    tail -30 "$log_file" >&2
    # Still run cleanup before bailing
    if [ -f "$cleanup_script" ]; then
        log "running cleanup anyway"
        bash "$cleanup_script" 2>&1 | tee -a "$log_file" || true
    fi
    die "no completion marker — scenario may be stuck or rate-limited" 5
fi

log "completion marker: $marker"

# ── Phase 4: cleanup ─────────────────────────────────────────
if [ -f "$cleanup_script" ]; then
    log "running cleanup"
    if ! bash "$cleanup_script" 2>&1 | tee -a "$log_file"; then
        log "WARN: cleanup script failed — orphan state may remain"
        echo "cleanup_exit=nonzero" >> "$log_file"
    fi
fi

# ── Phase 5: record result ───────────────────────────────────
# Parse: "SCENARIO_DONE 018 pass /path/to/report.md"
status=$(echo "$marker" | awk '{print $3}')
report_path=$(echo "$marker" | awk '{print $4}')

# Append to results.json — naive JSON line append
touch "$RESULTS_FILE"
{
    printf '{"scenario":"%s","status":"%s","report":"%s","log":"%s","ts":"%s"}\n' \
        "SCEN-${SCEN_ID}" "$status" "$report_path" "$log_file" "$(date -Iseconds)"
} >> "$RESULTS_FILE"

log "result: $status — report: $report_path"

case "$status" in
    pass)    exit 0 ;;
    partial) exit 2 ;;
    fail)    exit 1 ;;
    *)       exit 5 ;;
esac
