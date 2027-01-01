#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# Auto-Continue Watchdog for unattended Claude CLI runs.
#
# Watches a tmux session's output pane for rate-limit / credit /
# context-too-large signatures. When one is detected, waits 10
# minutes, then injects `continue` + Enter via tmux send-keys
# (two separate commands — tmux requires them separated).
#
# Usage:
#   auto-continue-watchdog.sh <tmux-session> [retry-base-seconds]
#
# Example:
#   auto-continue-watchdog.sh aim-overnight 600
#
# The watchdog loops forever until:
#   - the target tmux session disappears, OR
#   - 3 consecutive retry attempts hit the same signature within
#     60s of injection (then it writes state/watchdog-failed.flag
#     and exits).
#
# Output is appended to logs/watchdog.log so the master orchestrator
# can audit what happened.
# ──────────────────────────────────────────────────────────────

set -eu

SESSION="${1:?usage: auto-continue-watchdog.sh <tmux-session> [retry-base-seconds]}"
RETRY_BASE="${2:-600}"  # Default 10 minutes

HARNESS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_FILE="$HARNESS_DIR/logs/watchdog.log"
STATE_DIR="$HARNESS_DIR/state"
PIPE_FILE="$STATE_DIR/tmux-pipe-${SESSION}"
FAIL_FLAG="$STATE_DIR/watchdog-failed.flag"

mkdir -p "$HARNESS_DIR/logs" "$STATE_DIR"

log() {
    printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" | tee -a "$LOG_FILE"
}

# Rate-limit / credit / context signatures. One per line so we can
# grep with `-F -f` (fixed strings, file-driven patterns). Keep these
# lower-cased because the pane content is lower-cased before grep.
SIGNATURES=$(cat <<'EOF'
rate limit
you've hit your limit
credit balance is too low
context too large
error: 429
too many requests
retry at
claude api error
api_error
usage limit
EOF
)

# Retries counter — resets when an injection succeeds without
# re-triggering within 60s.
retries=0
last_inject=0
backoff="$RETRY_BASE"

# ── Sanity checks ────────────────────────────────────────────
if ! tmux has-session -t "$SESSION" 2>/dev/null; then
    log "FATAL: tmux session '$SESSION' does not exist. Start it first with 'tmux new-session -d -s $SESSION'."
    exit 1
fi

log "watchdog started — session=$SESSION base_backoff=${RETRY_BASE}s pid=$$"
log "pipe file: $PIPE_FILE"

# Start piping the tmux pane output to a file. This lets us scan
# history without disturbing the live session. pipe-pane is a
# no-disturbance tee — the user still sees everything live.
# Make sure no prior pipe is active.
tmux pipe-pane -t "$SESSION" '' 2>/dev/null || true
tmux pipe-pane -t "$SESSION" "cat >> $PIPE_FILE"

trap 'tmux pipe-pane -t "$SESSION" "" 2>/dev/null || true; log "watchdog stopped — pid=$$"' EXIT

# Track how many bytes we have already scanned so we do not
# re-trigger on old content.
scanned=0
if [ -f "$PIPE_FILE" ]; then
    scanned=$(wc -c < "$PIPE_FILE" | tr -d ' ')
fi

# ── Main loop ────────────────────────────────────────────────
while tmux has-session -t "$SESSION" 2>/dev/null; do
    # Read only the new bytes since last scan
    if [ ! -f "$PIPE_FILE" ]; then
        sleep 2
        continue
    fi
    current_size=$(wc -c < "$PIPE_FILE" | tr -d ' ')
    if [ "$current_size" -le "$scanned" ]; then
        sleep 2
        continue
    fi
    new_chunk=$(tail -c "$((current_size - scanned))" "$PIPE_FILE" 2>/dev/null | tr '[:upper:]' '[:lower:]')
    scanned="$current_size"

    # Check each signature against the new chunk
    triggered=""
    while IFS= read -r sig; do
        [ -z "$sig" ] && continue
        if printf '%s' "$new_chunk" | grep -q -F "$sig"; then
            triggered="$sig"
            break
        fi
    done <<< "$SIGNATURES"

    if [ -z "$triggered" ]; then
        sleep 2
        continue
    fi

    now=$(date +%s)
    since_last=$((now - last_inject))
    if [ "$last_inject" -gt 0 ] && [ "$since_last" -lt 60 ]; then
        retries=$((retries + 1))
        backoff=$((backoff * 2))
        if [ "$backoff" -gt 14400 ]; then
            backoff=14400  # cap at 4 hours
        fi
        log "repeat signature '$triggered' within ${since_last}s of last inject — retry #$retries, next backoff=${backoff}s"
    else
        retries=1
        backoff="$RETRY_BASE"
        log "detected signature '$triggered' — pausing ${backoff}s before injecting continue"
    fi

    if [ "$retries" -ge 3 ]; then
        log "FATAL: 3 consecutive retries hit the same signature — giving up and writing fail flag"
        echo "$(date -Iseconds) session=$SESSION signature=$triggered retries=$retries" > "$FAIL_FLAG"
        exit 2
    fi

    sleep "$backoff"

    # CRITICAL: tmux send-keys requires "continue" and Enter to be
    # separate calls. "continue\n" is interpreted as literal text.
    log "injecting continue + Enter into $SESSION"
    tmux send-keys -t "$SESSION" "continue"
    sleep 0.2
    tmux send-keys -t "$SESSION" C-m
    last_inject="$(date +%s)"

    # Jump scanned pointer past current EOF so we do not immediately
    # re-trigger on the same buffer
    scanned="$(wc -c < "$PIPE_FILE" | tr -d ' ')"
done

log "tmux session '$SESSION' disappeared — watchdog exiting cleanly"
