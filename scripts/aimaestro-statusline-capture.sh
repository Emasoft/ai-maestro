#!/usr/bin/env bash
# =============================================================================
# AI Maestro Statusline Capture — a PASS-THROUGH wrapper   (TRDD-D8OYFG35)
# =============================================================================
#
#   aimaestro-statusline-capture.sh [--] <your existing statusline command...>
#
# Claude Code supports exactly ONE `statusLine` command, so "capture the payload
# IN ADDITION to the existing status bar" can only mean wrapping it. This script
# reads stdin once, forks a detached copy to the AI Maestro ingest CLI, and hands
# the identical bytes to the command you gave it — passing that command's stdout
# and exit code through unchanged.
#
# Install (the USER's own ~/.claude/settings.json — this script never edits it):
#
#   "statusLine": {
#     "type": "command",
#     "command": "~/.local/bin/aimaestro-statusline-capture.sh <your old command>"
#   }
#
# With no inner command it runs in CAPTURE-ONLY mode: it ingests and prints
# nothing, which is the correct behaviour for a user who has no status bar yet.
#
# ── THE FIVE PROPERTIES THIS SCRIPT EXISTS TO GUARANTEE ─────────────────────
#
# 1. NOTHING EXTRA ON STDOUT, EVER. Stray output corrupts the user's status bar.
#    Our own diagnostics go to stderr, and only under AIMAESTRO_STATUSLINE_DEBUG.
#
# 2. THE CAPTURE IS DETACHED AND NON-BLOCKING. Claude Code's own doc: "If a new
#    update triggers while your script is still running, Claude Code cancels the
#    in-flight script", debounced at 300ms. A synchronous POST would stall the
#    bar and get itself cancelled. We fork, redirect the child's stdio to
#    /dev/null, and NEVER wait.
#
# 3. FAIL-SOFT ABSOLUTELY. Server down, unreachable, slow, CLI missing, mktemp
#    refused — the bar still renders. Deliberately no `set -e`, no `set -u`, no
#    `pipefail`: each of those turns a survivable hiccup into a broken status bar
#    on every keystroke, which is the one failure mode a status line cannot have.
#
# 4. THE INNER COMMAND SEES THE EXACT BYTES. stdin is captured to a temp file and
#    replayed by redirect, never through a shell variable — command substitution
#    strips trailing newlines, and this payload is not ours to alter.
#
# 5. NOTHING IS LEFT BEHIND WHEN THE CAPTURE IS CANCELLED (TRDD-4BMUJT4Z).
#    Cancellation is ROUTINE — it is what the 300ms debounce is for — and before
#    this property the cancelled path left two things behind, every tick, on
#    every machine with the status line installed:
#      (a) the already-forked ingest tree, orphaned to launchd (ppid 1) with
#          nothing left to reap it — MEASURED on the reporting host: 19-30 live
#          copies, each with a detached ingest + curl grandchild, and the curl
#          grandchild is the actual network POST, so every refresh left a
#          detached POST running;
#      (b) the payload temp file, because the EXIT trap cannot run on SIGKILL.
#    The ingest is now forked into its OWN process group and killed on the
#    cancel path, and a LEASE lets a later run reclaim what a SIGKILL left.
#    The measurements are at each site below.
#
# Environment:
#   AIMAESTRO_STATUSLINE_CLI         override the path to aimaestro-statusline.sh
#   AIMAESTRO_STATUSLINE_DEBUG       print diagnostics to stderr (off by default)
#   AIMAESTRO_STATUSLINE_LEASE_DIR   override the directory the lease lives in
# =============================================================================

_dbg() {
    if [ -n "${AIMAESTRO_STATUSLINE_DEBUG:-}" ]; then
        printf 'aimaestro-statusline-capture: %s\n' "$*" >&2
    fi
    return 0
}

# `--` lets an inner command whose first word starts with a dash be passed
# unambiguously. We have no options of our own, so this is the whole parsing.
if [ "${1:-}" = "--" ]; then
    shift
fi

# INTERACTIVE GUARD. Everything below reads stdin unconditionally and by design —
# Claude Code always pipes the statusline JSON in, so stdin is never a TTY on the
# production path and this branch is dead there. It exists because the script is
# installed on PATH, where the FIRST thing a human or an agent does to a new
# command is run it bare or with --help to see what it is. With no arg parsing
# (deliberately — see above) that invocation fell through to the stdin capture and
# blocked FOREVER with no output: measured at 8 minutes before the caller gave up.
# A discovery attempt that hangs the caller's session is a worse failure than an
# unknown command, so answer it instead of blocking. `[ -t 0 ]` is true ONLY when
# stdin is a terminal, so this can never trigger under Claude Code, under a pipe,
# or under `< /dev/null`.
# ⚠ TWO TRIGGERS, NOT ONE — and shipping only the second was a real bug (reported by the CORE
# plugin's Claude, 2026-08-02, on ai-maestro-plugin#31).
#
# The `[ -t 0 ]` guard below fixed the 8-minute HANG, and I wrote in that comment that it "can never
# trigger under a pipe or `< /dev/null`" — treating that as a safety property when it was also the
# hole. With stdin redirected, `--help` fell through to the exec at the bottom and was run as the
# INNER COMMAND: `line 199: --help: command not found`, **exit 0**. Silent, and worse than the hang
# it replaced, because a hang is at least visible.
#
# So `--help` is answered from the ARGUMENT, independently of what stdin is. The two triggers cover
# different callers: a human at a terminal (no args, no pipe) and anyone anywhere asking `--help`.
#
# This does not weaken "it has NO options of its own; every argument is the inner command" in any way
# that matters: no real statusline is named `--help`, and the previous behaviour for that argument
# was to fail silently rather than to run anything.
usage() { cat >&2 <<'USAGE'
aimaestro-statusline-capture.sh — statusLine WRAPPER (not a standalone command)

It reads the statusline JSON Claude Code pipes on stdin, forks a detached copy to
the ingest CLI, and relays stdin byte-for-byte to the inner command you give it,
preserving that command's stdout and exit code.

  USAGE:  aimaestro-statusline-capture.sh [--] <inner-command> [args...]

  In ~/.claude/settings.json:
      "statusLine": { "type": "command",
                      "command": "aimaestro-statusline-capture.sh <your-existing-statusline>" }

  Use `--` when the inner command's first word starts with a dash.
  It has NO options of its own; every argument is the inner command.

USAGE
}

# TRIGGER 1 — an explicit help request, from ANY caller, whatever stdin is.
case "${1-}" in
    -h|--help|help) usage; exit 0 ;;
esac

# TRIGGER 2 — a human ran it bare at a terminal: no payload is coming, so say so
# rather than block. Exit 64 (EX_USAGE) because this one IS a misuse, whereas an
# explicit --help above is a correct request and exits 0.
if [ -t 0 ]; then
    usage
    echo "Refusing to run: stdin is a terminal, so there is no statusline payload to read" >&2
    echo "and this would block indefinitely. Pipe JSON in, or invoke it from settings.json." >&2
    exit 64  # EX_USAGE
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)"

# Resolve the ONE component that knows the endpoint. Never inline a URL here:
# per the decoupling invariant the CLI owns that knowledge, and this wrapper sits
# in the user's live status bar where it must stay as dumb as possible.
CLI="${AIMAESTRO_STATUSLINE_CLI:-}"
if [ -z "$CLI" ]; then
    for _candidate in \
        "${SCRIPT_DIR}/aimaestro-statusline.sh" \
        "${HOME}/.local/bin/aimaestro-statusline.sh"
    do
        if [ -x "$_candidate" ]; then
            CLI="$_candidate"
            break
        fi
    done
fi
[ -z "$CLI" ] && _dbg "no aimaestro-statusline.sh found — running inner command only"

# ── The lease — the net for the SIGKILL case (TRDD-4BMUJT4Z) ─────────────────
# A trap cannot catch SIGKILL, and nothing else can either. So the case where
# this script is SIGKILLed — and the ingest tree is orphaned to launchd — is
# covered by a LATER RUN instead: this run leaves a small file naming the
# ingest's process group, and the next run reclaims whatever that lease shows
# to be abandoned.
#
# THE LEASE IS THE PARENT'S RECEIPT, AND ITS ABSENCE IS THE SIGNAL:
#   - the parent removes the lease when it exits NORMALLY, so a lease that
#     SURVIVES its parent can only mean the parent was killed before it could
#     clean up — which is exactly the SIGKILL case, and exactly the case in
#     which the ingest tree was orphaned to launchd;
#   - the ingest itself removes only its own capture copy, never the lease, so
#     the receipt outlives the ingest it is about (a receipt removed by the
#     thing it describes would be a receipt that could not describe anything).
#
# A TTL was considered and rejected. Deciding freshness from the clock needs
# the wall clock, and on bash 3.2 (still the default on macOS) there is no
# builtin clock — `date` is a FORK, and this script is on the statusline's hot
# path (MEASURED: the whole wrapper costs ~47ms, of which its own work is
# ~6ms). LIVENESS needs no clock at all: `kill -0` is a shell builtin and
# costs nothing. MEASURED: `date +%s` costs ~12ms per fork on bash 3.2.
#
# WHAT THE LEASE BLOCK ITSELF COSTS (MEASURED, 2026-10-20, this machine):
# the lease adds ~7.5ms of child CPU to a ~42ms wrapper — but the LEASE
# BEHAVIOUR is nearly free, and the cost is FILE SIZE. Replacing the whole
# lease block with an equal number of pure comment lines still measured
# ~48ms, so ~4.5ms of the ~7.5ms is bash PARSING the extra ~355 lines, and
# only ~3ms is lease behaviour (all builtins: `kill -0`, `rm`, a glob and a
# `read`). The expensive part of the reaper — `ps` — is on the ABANDONED
# path only: a PATH-shimmed counter proved `ps` is invoked ZERO times on the
# happy path, because the liveness gate is `kill -0 "$_parent"`, a builtin.
# The wrapper stays NON-BLOCKING: nothing here waits on the POST.
#
# The lease directory is a SIBLING of $TMPDIR, not a child of it: the payload
# lives in $TMPDIR and a reader of that directory expects payloads only — and
# a test that asserts an EMPTY payload directory would otherwise see this
# directory. A sibling of /tmp is not writable on every machine, so the lease
# falls back to $TMPDIR itself when the sibling is not writable.
if [ -n "${TMPDIR:-}" ]; then
    case "$TMPDIR" in
        */*) _lease_sibling="${TMPDIR%/*}" ;;
        *)   _lease_sibling="" ;;
    esac
else
    _lease_sibling=""
fi
if [ -n "${AIMAESTRO_STATUSLINE_LEASE_DIR:-}" ]; then
    LEASE_DIR="$AIMAESTRO_STATUSLINE_LEASE_DIR"
elif [ -n "$_lease_sibling" ] && [ -d "$_lease_sibling" ] && [ -w "$_lease_sibling" ]; then
    LEASE_DIR="${_lease_sibling%/}/aimaestro-statusline-lease"
else
    LEASE_DIR="${TMPDIR:-/tmp}/aimaestro-statusline-lease"
fi

# The ingest's pid, once forked. Empty until then.
CHILD=""
# This run's lease file. Empty until the lease is written.
LEASE_FILE=""

# Remove a file ONLY if its name is one of ours. A lease is a plain file in a
# temp directory, and a plain file is something anything on the machine can
# write; this reaper must not become a way to delete a path somebody else
# chose.
_lease_rm() {
    case "${1:-}" in
        *"/aimaestro-statusline."*) rm -f "$1" 2>/dev/null ;;
    esac
    return 0
}

# Is this process group still OURS?
#
# A pid can be reused and a group id IS a pid, so a lease can name a group
# that now belongs to something else entirely — and killing that would kill
# innocent processes. The group is ours only while one of its members is still
# running OUR ingest: the marker is this run's capture path, which is unique
# per run and is in the CLI's own argv (`--file <capture>`) and in the curl's
# (`--data-binary @<capture>`). MEASURED: `ps -eo pgid=,command=` lists
# every member of a group with its command line, and the marker survives the
# capture file being unlinked, because argv is fixed at exec.
_lease_group_is_ours() {
    local _pgid="$1" _marker="$2"
    [ -n "$_pgid" ] || return 1
    # A marker this short would match half the process table.
    [ ${#_marker} -ge 12 ] || return 1
    ps -eo pgid=,command= 2>/dev/null | awk -v g="$_pgid" -v m="$_marker" '
        $1 == g && index($0, m) > 0 { found = 1 }
        END { exit found ? 0 : 1 }
    '
}

# Write this run's lease. A lease that cannot be written is a lease that does
# not exist, and the tree is still killed on the cancel path — the lease only
# widens the net, it is never the only net.
_lease_write() {
    local _leader="$1" _pgid="$2" _payload="$3" _capture="$4"
    local _file

    # An ingest that has already finished needs no lease: there is no tree
    # left to reap, and a lease for it would be stale bookkeeping.
    kill -0 "$_leader" 2>/dev/null || return 0

    if [ ! -d "$LEASE_DIR" ]; then
        mkdir -p "$LEASE_DIR" 2>/dev/null || return 0
    fi
    # A lease directory that is not OURS is not ours to write into.
    [ -O "$LEASE_DIR" ] || return 0
    # Named after the PARENT's pid, so the parent's own cleanup finds it by
    # name and not only through the variable: `$$` inside the forked subshell
    # IS the parent's pid (MEASURED), so both sides agree on the name.
    _file="${LEASE_DIR}/aimaestro-statusline.$$.${_leader}.lease"
    {
        printf 'leader=%s\n' "$_leader"
        printf 'pgid=%s\n' "$_pgid"
        printf 'parent=%s\n' "$$"
        printf 'payload=%s\n' "$_payload"
        printf 'capture=%s\n' "$_capture"
    } > "$_file" 2>/dev/null || { rm -f "$_file" 2>/dev/null; return 0; }
    LEASE_FILE="$_file"
    return 0
}

# Reap every ABANDONED lease. Called at the START of this run, so the reaping
# happens on the NEXT tick rather than never.
#
# THE FAST PATH COSTS NO FORKS: a glob, a read and a `kill -0` per lease, all
# builtins. `ps` is only run for a lease that has already been judged
# abandoned, which is the rare path.
_reap_stale_leases() {
    local _lease _k _v _leader _pgid _parent _payload _capture
    [ -d "$LEASE_DIR" ] || return 0
    # A lease directory that is not OURS is not ours to read.
    [ -O "$LEASE_DIR" ] || return 0

    for _lease in "$LEASE_DIR"/aimaestro-statusline.*.lease; do
        [ -f "$_lease" ] || continue
        _leader=""; _pgid=""; _parent=""; _payload=""; _capture=""
        while IFS='=' read -r _k _v; do
            case "$_k" in
                leader)  _leader="$_v" ;;
                pgid)    _pgid="$_v" ;;
                parent)  _parent="$_v" ;;
                payload) _payload="$_v" ;;
                capture) _capture="$_v" ;;
            esac
        done < "$_lease"

        # A lease with no usable parent is unreadable bookkeeping: drop it.
        case "$_parent" in
            ''|*[!0-9]*) rm -f "$_lease" 2>/dev/null; continue ;;
        esac

        # LIVE PARENT — the wrapper that wrote this lease is still running, so
        # it is still supervising its own ingest. NEVER reap it.
        #
        # THIS IS THE GATE THAT MAKES "a fresh lease is not reaped" TRUE. It
        # is decided by LIVENESS, so it cannot expire while the ingest it
        # protects is still running: no clock, no TTL, no guess. And the
        # discriminator is the PARENT, not the ingest, because the ingest is
        # DETACHED BY DESIGN — it is meant to outlive the parent, so "the
        # ingest is alive" says nothing about whether it is an orphan. What
        # distinguishes an orphan is that the parent that was supposed to
        # clean up after it is GONE.
        if kill -0 "$_parent" 2>/dev/null; then
            continue
        fi

        # THE PARENT IS GONE. The parent exits normally by removing the lease,
        # so a lease that outlived its parent can only mean the parent was
        # killed before it could — the SIGKILL case, and exactly the case in
        # which the ingest tree was orphaned to launchd.
        #
        # Kill the group, but only if the group is still OURS (a group id is a
        # pid, and pids are reused). The group exists iff the orphaned tree
        # is still running; if the ingest finished on its own, there is
        # nothing left to kill and only bookkeeping to clean up.
        case "$_pgid" in
            ''|*[!0-9]*) ;;
            *)
                if [ "$_pgid" -gt 1 ] && kill -0 -- "-$_pgid" 2>/dev/null; then
                    if _lease_group_is_ours "$_pgid" "$_capture"; then
                        kill -TERM -- "-$_pgid" 2>/dev/null
                        kill -KILL -- "-$_pgid" 2>/dev/null
                    fi
                fi
                ;;
        esac

        # The parent is gone, so nobody else owns these files. The payload is
        # the parent's; the capture is the ingest's copy of it. Both are
        # exactly the two files the card measured leaking.
        _lease_rm "$_payload"
        _lease_rm "$_capture"
        rm -f "$_lease" 2>/dev/null
    done
    return 0
}

# The CANCEL path (TRDD-4BMUJT4Z).
#
# Claude Code's cancel reaches this script as a SIGTERM — to the script, or to
# the process GROUP the script is in, or to the script's PARENT's group. The
# ingest tree is STILL RUNNING when the cancel arrives, and it has to be
# killed by this script BEFORE it dies: the EXIT trap runs AFTER the death,
# and never runs at all on SIGKILL.
#
# ⚠ bash DEFERS a trap while a FOREGROUND child runs, so the trap fires only
# once the inner command returns. That is a property of bash, not a choice
# here, and it is part of why the LEASE exists: the lease covers the case
# where the trap never gets to run at all. MEASURED: a group cancel reaches
# the trap within 0.00s; a cancel addressed to this script ALONE is deferred
# behind the inner command for the inner's whole life (MEASURED: 7s behind an
# 8s inner).
_term_cleanup() {
    local rc=$?
    local _k _v _pgid="" _payload="" _capture="" _own=""

    if [ -n "${LEASE_FILE:-}" ] && [ -f "$LEASE_FILE" ]; then
        while IFS='=' read -r _k _v; do
            case "$_k" in
                pgid)    _pgid="$_v" ;;
                payload) _payload="$_v" ;;
                capture) _capture="$_v" ;;
            esac
        done < "$LEASE_FILE"
    fi
    # The lease may not be written yet — the cancel can land in the microsecond
    # between the fork and the write. The fork's own pid IS the group's id
    # under job control, so it is the same answer.
    if [ -z "$_pgid" ] && [ -n "${CHILD:-}" ]; then
        _pgid="$CHILD"
    fi
    case "$_pgid" in
        ''|*[!0-9]*) _pgid="" ;;
    esac

    # Kill the ingest's process GROUP — and ONLY that group. `kill -0 -- -PGID`
    # succeeds only when a group with that id exists, and the id is the
    # ingest's own pid, so it cannot name the group this script lives in. The
    # second guard is the belt to that braces: if the ingest never became a
    # group leader, the id names nothing, and we fall back to killing the
    # ingest itself rather than some group that happens to carry that number.
    if [ -n "$_pgid" ] && [ "$_pgid" -gt 1 ] && kill -0 -- "-$_pgid" 2>/dev/null; then
        _own="$(ps -o pgid= -p "$$" 2>/dev/null | tr -d ' ')"
        if [ -z "$_own" ] || [ "$_own" != "$_pgid" ]; then
            kill -TERM -- "-$_pgid" 2>/dev/null
            kill -KILL -- "-$_pgid" 2>/dev/null
        fi
    elif [ -n "${CHILD:-}" ]; then
        kill -TERM "$CHILD" 2>/dev/null
    fi

    # The payload and the ingest's copy of it go with the tree: the ingest is
    # being killed, so its own cleanup may never run. The payload is removed
    # HERE, not only by the EXIT trap, so the cancel path does not depend on
    # the EXIT trap running at all.
    #
    # Safe at this point: the inner command reads $PAYLOAD, and the only way
    # this trap runs while the inner is still reading is the group-cancel case
    # — where the same signal has already killed the inner (it is in this
    # script's own process group).
    [ -n "${_payload:-}" ] && rm -f "$_payload" 2>/dev/null
    [ -n "${_capture:-}" ] && rm -f "$_capture" 2>/dev/null
    [ -n "${CAPTURE:-}" ] && rm -f "$CAPTURE" 2>/dev/null
    [ -n "${PAYLOAD:-}" ] && rm -f "$PAYLOAD" 2>/dev/null
    # The lease goes too: this script IS the parent that owned it, and it is
    # cleaning up after itself, so the receipt must not outlive the cleanup.
    [ -n "${LEASE_FILE:-}" ] && rm -f "$LEASE_FILE" 2>/dev/null

    # Leave, with the status the status bar expects. `exit` (not `return`)
    # because a TERM trap that merely returns RESUMES the script, and the
    # script has nothing left to do.
    exit $rc
}
trap '_term_cleanup' TERM

# ── Capture stdin, in ONE pass ──────────────────────────────────────────────
# Two files, written together: $PAYLOAD is replayed to the inner command by the
# parent, $CAPTURE is the detached child's own copy. Separate files because the
# alternative is a race — the parent's cleanup and the child's read are not
# ordered, and a child reading a file the parent has already unlinked would
# silently ingest nothing. `tee` writes both from ONE read of stdin, in one
# process, where `cat` + `cp` needs two.
#
# MEASURED (2026-08-02, this machine, 10 interleaved iterations against a hanging
# ingest): tee 47ms mean, cat+cp 50ms mean, against a ~41ms floor that is just the
# two `bash` startups this design cannot avoid. So the fork is worth ~3ms and the
# WRAPPER'S OWN work is ~6ms of the ~47ms total — the honest reason to prefer tee
# is one read of stdin rather than a speed claim. (An earlier draft of this comment
# said ~10ms, extrapolated from a 140ms reading taken seconds after a test suite
# finished; a correct interleaved A/B refuted both numbers.)
#
# `tee` is SAFE here specifically because neither consumer can close early: both
# are plain file redirects, so there is no SIGPIPE and no truncation (the hazard
# that makes `cmd | tee FILE | head` produce a short FILE). And if $CAPTURE cannot
# be opened, tee still copies everything to stdout → $PAYLOAD, so the status bar
# is unaffected — only the capture is lost, which is the correct order of harm.
#
# If mktemp fails we do NOT read stdin at all, so the inner command still gets it
# straight from Claude Code. Consuming it and then failing to replay it would hand
# the user's statusline an empty payload — worse than not capturing.
PAYLOAD=""
CAPTURE=""
if PAYLOAD="$(mktemp "${TMPDIR:-/tmp}/aimaestro-statusline.XXXXXX" 2>/dev/null)"; then
    # Remove the payload on ANY exit, and set the trap the instant the file exists.
    #
    # THIS ONE IS NOT AN EDGE CASE. Claude Code's own doc: "If a new update triggers
    # while your script is still running, Claude Code cancels the in-flight script."
    # Cancellation is ROUTINE — it is what the 300ms debounce is for — so a cleanup
    # that only runs on the happy path leaks one file per cancelled tick, forever, on
    # every machine that installs this. A trailing `rm` cannot cover it; a trap can.
    #
    # SAFE ALONGSIDE THE CHILD'S OWN EXIT TRAP (verified empirically, 2026-08-02): a
    # subshell that installs its own EXIT trap REPLACES the inherited one, so the
    # detached child removes only $CAPTURE and never the $PAYLOAD the inner command
    # is still reading. The trap also leaves the exit status untouched, so the
    # pass-through of the inner's code is unaffected.
    # The lease is the PARENT's receipt for "an ingest tree exists that nothing
    # is reaping", so it is removed when the parent cleans up after itself.
    # WITHOUT THIS, every NORMAL run would leave a lease behind and the next
    # run would find a dead parent and kill a perfectly legitimate in-flight
    # ingest. The lease's whole meaning is "the parent that owned it is gone
    # WITHOUT having cleaned up" — so the parent must clean it up on the way
    # out, and only a SIGKILL (which runs no trap) leaves it behind.
    #
    # Read at trap time, not at install time: LEASE_FILE is assigned after
    # this trap is installed, and the body is evaluated when the trap FIRES.
    trap 'rm -f "$PAYLOAD" 2>/dev/null; rm -f "${LEASE_FILE:-}" 2>/dev/null' EXIT
    if [ -n "$CLI" ]; then
        CAPTURE="${PAYLOAD}.cap"
        tee "$CAPTURE" > "$PAYLOAD" 2>/dev/null
        # An unwritable (or empty) capture must not become an ingest of nothing.
        [ -s "$CAPTURE" ] || { rm -f "$CAPTURE" 2>/dev/null; CAPTURE=""; }
    else
        cat > "$PAYLOAD"
    fi
else
    PAYLOAD=""
    _dbg "mktemp failed — passing stdin straight through, no capture"
fi

# Reap what a PREVIOUS run left behind, BEFORE this run writes its own lease.
# It runs HERE, after the capture and before the fork, so that a lease left
# behind by a killed predecessor is reclaimed before this run adds its own —
# and so that the reaping never competes with the fork for the same moment.
_reap_stale_leases

# ── Fork the ingest, detached ───────────────────────────────────────────────
if [ -n "$CAPTURE" ]; then
    # JOB CONTROL FOR THE FORK ONLY — and it is the whole point of this block.
    # `set -m` puts the backgrounded subshell in its OWN process group, so the
    # whole ingest tree — the subshell, the CLI, and the curl inside it — is
    # ONE addressable unit that can be killed as one. Without it the subshell
    # lands in the PARENT's process group, which is the shape that leaks: a
    # cancel reaches the parent but not reliably the already-detached
    # grandchildren, and the ones it misses are reparented to launchd (ppid 1)
    # and run to completion with nothing left to reap them. MEASURED on this
    # machine: with `set -m` the subshell's pgid == its own pid and differs
    # from the parent's; without it the child SHARES the parent's group.
    # MEASURED: the CLI and the curl inside it INHERIT that group, so one
    # group kill reaches the whole tree.
    #
    # WHY `set -m` AND NOT `setsid`: `setsid(1)` is NOT present on macOS
    # (MEASURED: `command -v setsid` → nothing), and this script is installed
    # on the USER's machine, so it cannot depend on a tool that is not there.
    #
    # `set +m` on the line after the fork restores the default grouping for
    # everything that follows — CRUCIALLY for the inner command, which must
    # stay in the parent's group so that a cancel signalling the parent's
    # group still reaches it exactly as it did before (MEASURED: with job
    # control ON a FOREGROUND child gets its own group too, which would
    # silently change the cancel path). MEASURED: `set -m` prints no job
    # notifications to stderr in a non-interactive shell, on bash 3.2 and 5.3.
    set -m
    (
        # Ignore HUP/INT so the ingest survives Claude Code cancelling the
        # in-flight statusline script. Ignored dispositions survive exec, so
        # this covers the curl inside the CLI too. TERM is deliberately NOT
        # ignored: an operator must always be able to kill a stuck child, and
        # the CLI's own --max-time already bounds it.
        #
        # `trap - TERM` RESTORES the default disposition, which the child
        # would otherwise INHERIT from this script's cancel trap (MEASURED: a
        # subshell inherits the parent's TERM trap, and without this reset the
        # child would run the parent's cleanup itself — killing the group it
        # is standing in). This is the disposition the child had before the
        # cancel trap existed, so it is not a behaviour change for the ingest.
        trap '' HUP INT
        trap - TERM
        # Remove the copy on ANY exit, not just the happy one. A plain `rm` after
        # the call is skipped whenever the child dies early — a TERM from an
        # operator, a shell error — and each miss leaves a payload file in TMPDIR
        # forever. SIGKILL is still unreachable (nothing can trap it), so this
        # narrows the leak rather than closing it; the LEASE is the backstop
        # for that last case, not the OS temp cleaner.
        #
        # The LEASE IS NOT REMOVED HERE, deliberately. The lease is the
        # PARENT's receipt for "there is an ingest tree that nothing is
        # reaping", and a receipt removed by the thing it describes would be a
        # receipt that could never describe anything. The parent removes it
        # when the parent cleans up; if the parent is killed, it survives — and
        # its survival is what tells the next run to reclaim the tree.
        trap 'rm -f "$CAPTURE" 2>/dev/null' EXIT
        "$CLI" ingest --file "$CAPTURE"
    ) </dev/null >/dev/null 2>&1 &
    CHILD=$!
    set +m
    # NO `wait`. The whole point is that this process returns now.
    #
    # `disown` takes the job out of the shell's job table so that bash does
    # not print a job-status line ("Terminated: 15") to STDERR when the ingest
    # is killed — Claude Code may surface our stderr, and the status bar must
    # not gain a new line of noise. MEASURED: bash 3.2 prints that line for a
    # killed background job unless it is disowned; bash 5 does not.
    disown "$CHILD" 2>/dev/null

    # The lease, now that the ingest's process group is known: the group's id
    # IS the ingest's pid, because `set -m` made the subshell its own group
    # leader. A lease that cannot be written is a lease that does not exist,
    # and the tree is still killed on the cancel path — the lease only widens
    # the net, it is never the only net.
    _lease_write "$CHILD" "$CHILD" "$PAYLOAD" "$CAPTURE"
fi

# ── Hand off to the real status line ────────────────────────────────────────
# Not `exec`: we still have a temp file to remove, and exec would replace this
# shell before the cleanup could run. Running it as a child costs one fork and
# keeps stdout byte-identical either way — the inner writes straight to the
# stdout we inherited, and nothing else in this script ever writes there.
RC=0
if [ $# -gt 0 ]; then
    if [ -n "$PAYLOAD" ]; then
        "$@" < "$PAYLOAD"
        RC=$?
    else
        "$@"
        RC=$?
    fi
fi

# No explicit cleanup here — the EXIT trap above owns $PAYLOAD on this path, and
# the TERM trap owns it on the cancelled path, which a line at the bottom of the
# script never reaches. SIGKILL reaches neither, and cannot: the LEASE above is
# the only net for that case, and it is reaped by the NEXT run.
exit $RC
