#!/bin/bash
# AI Maestro Common Shell Helper Functions
# Shared utilities for all agent scripts
#
# Usage: source "$(dirname "$0")/../scripts/shell-helpers/common.sh"
# Or for installed scripts: source ~/.local/share/aimaestro/shell-helpers/common.sh

HOSTS_CONFIG="${HOME}/.aimaestro/hosts.json"

# Hosts config is cached in a simple format (no associative arrays for compatibility)
_HOSTS_LOADED=""
_SELF_HOST_ID=""
_SELF_HOST_URL=""

# Get this machine's host ID and URL from the identity API or hosts.json
# Sets: _SELF_HOST_ID, _SELF_HOST_URL
_init_self_host() {
    # Already initialized
    if [ -n "$_SELF_HOST_ID" ]; then
        return 0
    fi

    # Try identity API first (most reliable)
    # SCEN-022 BUG-001 fix (P0): authenticate the caller. This inlined the AID bearer
    # and so 401'd every HUMAN (#55); it now shares the one resolution order in
    # get_auth_args — agent → bearer, human → aim_session cookie.
    local identity
    # TRDD-ZD9R8LEF: no 2>/dev/null — it hid _aim_curl's CR/LF credential refusal; curl -s prints nothing on a refused connection.
    identity=$(_aim_curl -s --max-time 5 "http://127.0.0.1:23000/api/hosts/identity")
    if [ -n "$identity" ]; then
        _SELF_HOST_ID=$(echo "$identity" | jq -r '.host.id // empty' 2>/dev/null)
        _SELF_HOST_URL=$(echo "$identity" | jq -r '.host.url // empty' 2>/dev/null)
        if [ -n "$_SELF_HOST_ID" ] && [ -n "$_SELF_HOST_URL" ]; then
            return 0
        fi
    fi

    # Fallback: Find local host in hosts.json
    if [ -f "$HOSTS_CONFIG" ]; then
        local local_host
        local_host=$(jq -r '.hosts[] | select(.type == "local") | "\(.id)|\(.url)"' "$HOSTS_CONFIG" 2>/dev/null | head -1)
        if [ -n "$local_host" ]; then
            _SELF_HOST_ID="${local_host%%|*}"
            _SELF_HOST_URL="${local_host#*|}"
            return 0
        fi
    fi

    # Last resort: Use hostname
    _SELF_HOST_ID=$(hostname | tr '[:upper:]' '[:lower:]')
    _SELF_HOST_URL="http://${_SELF_HOST_ID}:23000"
}

# Get self host ID (this machine)
get_self_host_id() {
    _init_self_host
    echo "$_SELF_HOST_ID"
}

# Get self host URL (this machine)
get_self_host_url() {
    _init_self_host
    echo "$_SELF_HOST_URL"
}

# API_BASE — how THIS process reaches the server on THIS host.
#
# Always loopback (ai-maestro#81). This used to return get_self_host_url(), i.e.
# the LAN hostname — and on a host whose firewall drops inbound on the LAN
# interface, that hostname RESOLVES but REFUSES the connection, so every
# server-backed verb across all ~14 installed CLIs failed with a bare
# "(network)" error while the very same port answered fine on 127.0.0.1. The
# failure is invisible: "(network)" gives no hint that the BASE is the problem.
#
# A same-host caller has no reason to traverse the LAN interface. Loopback is
# also unconditionally reachable whenever the server is up: it binds `::`
# (dual-stack, which includes loopback) when Tailscale is present and
# 127.0.0.1-only otherwise.
#
# Deliberately NOT fixed by probing-then-falling-back: that spends a connect
# round-trip on every CLI invocation to discover something already known.
#
# get_self_host_url() is left ALONE on purpose — it is the URL this host
# ADVERTISES to peers, and a peer told "127.0.0.1" would call itself. Only the
# self-directed call is rewritten here; cross-host addressing goes through
# get_host_url().
get_api_base() {
    if [ -n "$AIMAESTRO_API_BASE" ]; then
        echo "$AIMAESTRO_API_BASE"
        return 0
    fi

    # Preserve the configured scheme and port; swap only the host for loopback.
    local url scheme rest port
    url="$(get_self_host_url)"
    case "$url" in
        https://*) scheme=https; rest="${url#https://}" ;;
        http://*)  scheme=http;  rest="${url#http://}"  ;;
        *)         scheme=http;  rest="$url"            ;;
    esac
    rest="${rest%%/*}"          # strip any path
    port="${rest##*:}"          # trailing :PORT, if present
    case "$port" in
        ''|*[!0-9]*) port=23000 ;;   # no port in the URL -> the project default
    esac

    echo "${scheme}://127.0.0.1:${port}"
}

# For backwards compatibility - use function instead
API_BASE="${AIMAESTRO_API_BASE:-}"

# Get URL for a host by id or name using jq (no associative arrays needed)
# Usage: get_host_url "mac-mini" or get_host_url "juans-mbp"
get_host_url() {
    local host_id="$1"
    _init_self_host

    # Check if this is the self host (case-insensitive)
    local host_id_lower=$(echo "$host_id" | tr '[:upper:]' '[:lower:]')
    local self_id_lower=$(echo "$_SELF_HOST_ID" | tr '[:upper:]' '[:lower:]')

    # BACKWARDS COMPATIBILITY: "local" always means this machine
    if [ "$host_id_lower" = "local" ]; then
        echo "$_SELF_HOST_URL"
        return 0
    fi

    if [ "$host_id_lower" = "$self_id_lower" ]; then
        echo "$_SELF_HOST_URL"
        return 0
    fi

    # No config file means only self is available
    if [ ! -f "$HOSTS_CONFIG" ]; then
        echo "Error: Unknown host '$host_id' (no hosts.json config)" >&2
        return 1
    fi

    # Query the hosts.json directly with jq (case-insensitive)
    local url
    url=$(jq -r --arg id "$host_id_lower" '.hosts[] | select((.id | ascii_downcase) == $id and .enabled == true) | .url' "$HOSTS_CONFIG" 2>/dev/null | head -1)

    # Try matching by name if id didn't work
    if [ -z "$url" ] || [ "$url" = "null" ]; then
        url=$(jq -r --arg name "$host_id" '.hosts[] | select((.name | ascii_downcase) == ($name | ascii_downcase) and .enabled == true) | .url' "$HOSTS_CONFIG" 2>/dev/null | head -1)
    fi

    if [ -n "$url" ] && [ "$url" != "null" ]; then
        echo "$url"
        return 0
    fi

    echo "Error: Unknown host '$host_id'" >&2
    return 1
}

# Check if a host exists
host_exists() {
    local host_id="$1"
    get_host_url "$host_id" >/dev/null 2>&1
}

# Check if a host ID refers to this machine (handles "local" for backwards compatibility)
is_self_host() {
    local host_id="$1"
    _init_self_host

    local host_id_lower=$(echo "$host_id" | tr '[:upper:]' '[:lower:]')
    local self_id_lower=$(echo "$_SELF_HOST_ID" | tr '[:upper:]' '[:lower:]')

    # BACKWARDS COMPATIBILITY: "local" always means this machine
    if [ "$host_id_lower" = "local" ]; then
        return 0
    fi

    # Check against actual self host ID
    if [ "$host_id_lower" = "$self_id_lower" ]; then
        return 0
    fi

    return 1
}

# List all available hosts
list_hosts() {
    _init_self_host
    echo "${_SELF_HOST_ID}: ${_SELF_HOST_URL} (this machine)"

    if [ -f "$HOSTS_CONFIG" ]; then
        # List remote hosts only (not the local one, and not legacy "local" entries)
        jq -r --arg self "$_SELF_HOST_ID" '.hosts[] | select(.enabled == true and (.id | ascii_downcase) != ($self | ascii_downcase) and (.id | ascii_downcase) != "local" and .type != "local") | "\(.id): \(.url)"' "$HOSTS_CONFIG" 2>/dev/null
    fi
}

# Legacy function for compatibility - now a no-op since we query directly
load_hosts_config() {
    _HOSTS_LOADED="1"
}

# Get the current tmux session name (optional - may not be in tmux)
get_session() {
    local session
    session=$(tmux display-message -p '#S' 2>/dev/null)
    if [ -z "$session" ]; then
        # Not in tmux - this is OK for external agents
        return 1
    fi
    echo "$session"
}

# Auto-detect agent identity from git repo name
# Returns repo name if in a git repository, empty otherwise
get_repo_name() {
    local repo_root
    repo_root=$(git rev-parse --show-toplevel 2>/dev/null)
    if [ -n "$repo_root" ]; then
        basename "$repo_root"
    fi
}

# Lookup agent by tmux session name in registry
# AGENT-FIRST: The registry owns the mapping, not the session name format
# Returns agent info if found, empty if not
lookup_agent_by_session() {
    local session_name="$1"
    local api_url
    api_url=$(get_api_base)

    local response
    # SCEN-022 BUG-001 fix (P0), extended for #55: agent -> bearer, human -> cookie (one resolution order: get_auth_args via _aim_curl).
    # TRDD-ZD9R8LEF: no 2>/dev/null — it hid _aim_curl's CR/LF credential refusal; curl -s prints nothing on a refused connection.
    response=$(_aim_curl -s --max-time 5 "${api_url}/api/agents")

    if [ -z "$response" ]; then
        return 1
    fi

    # Find agent that owns this tmux session
    # Agents can have multiple sessions, so we check the sessions array
    local agent_info
    agent_info=$(echo "$response" | jq -r --arg session "$session_name" '
        .agents[] |
        select(
            (.session.tmuxSessionName == $session) or
            (.sessions[]? | .tmuxSessionName == $session)
        ) |
        "\(.id)|\(.name)|\(.alias // .name)"
    ' 2>/dev/null | head -1)

    if [ -n "$agent_info" ] && [ "$agent_info" != "null" ]; then
        echo "$agent_info"
        return 0
    fi

    return 1
}

# Check if jq is available
check_jq() {
    if ! command -v jq &> /dev/null; then
        echo "Error: jq is required but not installed" >&2
        echo "Install with: brew install jq" >&2
        return 1
    fi
}

# Lookup agent by working directory in registry
# Returns agent info if found, empty if not
lookup_agent_by_directory() {
    local current_dir="$1"
    local api_url
    api_url=$(get_api_base)

    # Query the agents API and find agent with matching workingDirectory
    local response
    # SCEN-022 BUG-001 fix (P0), extended for #55: agent -> bearer, human -> cookie (one resolution order: get_auth_args via _aim_curl).
    # TRDD-ZD9R8LEF: no 2>/dev/null — it hid _aim_curl's CR/LF credential refusal; curl -s prints nothing on a refused connection.
    response=$(_aim_curl -s --max-time 5 "${api_url}/api/agents")

    if [ -z "$response" ]; then
        return 1
    fi

    # Find agent where workingDirectory matches or is parent of current_dir
    local agent_info
    agent_info=$(echo "$response" | jq -r --arg dir "$current_dir" '
        .agents[] |
        select(.workingDirectory != null and ($dir | startswith(.workingDirectory))) |
        "\(.id)|\(.name)|\(.alias // .name)"
    ' 2>/dev/null | head -1)

    if [ -n "$agent_info" ] && [ "$agent_info" != "null" ]; then
        echo "$agent_info"
        return 0
    fi

    return 1
}

# Resolve an agent ref (UUID, name, or alias) to its UUID via GET /api/agents?q=.
# Prints the UUID and returns 0, or prints an "Error: ..." to stderr and returns 1.
#
# WHY THIS IS SHARED (TRDD-17K0SHDQ, ai-maestro#46 defect class; also flagged as
# TRDD-COOLOZ1N hub box 4): this used to be pasted byte-identical into
# aimaestro-panel.sh, aimaestro-session.sh, and aimaestro-continuity.sh, and its
# multi-match branch was `jq -r '.agents[0].id // empty'` — SILENT FIRST-MATCH-WINS
# over an unsorted substring search. A ref that happened to match more than one
# agent resolved to WHICHEVER agent the server listed first, with no warning to
# the caller and no way to tell it had happened. Three copies meant the fix had to
# land three times (and be kept in sync forever); one shared definition means it
# lands once.
#
# The new contract: 0 matches -> refuse. 1 match -> use it. N>1 matches -> use it
# ONLY when exactly one candidate's `.name` equals the ref EXACTLY (case-sensitive
# first; if none match case-sensitively, fall back to a case-insensitive compare
# and accept it only if that too is unique). Anything else is a HARD FAIL that
# lists every candidate's NAME — never its uuid. Printing a stranger's uuid in an
# error message is the exact impersonation-invitation defect commit 1af95d49
# ("the identity refusal must not hand the caller a peer's uuid", ai-maestro#46)
# removed from amp-helper.sh; this resolver must not reintroduce it here.
_resolve_agent_id() {
    local ref="${1:-}"
    [ -z "$ref" ] && { echo "Error: agent (UUID or name) required" >&2; return 1; }

    # `self` / `<self>` — the CALLER's own agent, derived server-side from its AID
    # (GET /api/agents/me, self-only-by-construction; TRDD-COOLOZ1N ruling 2). The
    # bracketed form matches the fleet docs' notation; the bare form is what a hand
    # types. An agent literally NAMED "self" remains reachable by UUID — the token
    # takes priority here because "act on myself" must never silently resolve to a
    # similarly-named stranger.
    if [ "$ref" = "self" ] || [ "$ref" = "<self>" ]; then
        local base resp
        base="$(get_api_base)"
        resp="$(_aim_curl -s --max-time 30 "${base}/api/agents/me")" || {
            echo "Error: request to /api/agents/me failed (network)" >&2
            return 1
        }
        if ! printf '%s' "$resp" | jq -e . >/dev/null 2>&1; then
            echo "Error: invalid response from /api/agents/me (not JSON)" >&2
            return 1
        fi
        local self_id
        self_id="$(printf '%s' "$resp" | jq -r '.id // empty')"
        if [ -z "$self_id" ]; then
            local err
            err="$(printf '%s' "$resp" | jq -r '.error // .message // empty')"
            echo "Error: could not resolve self${err:+ — ${err}} (self requires AID_AUTH; a human caller names the agent explicitly)" >&2
            return 1
        fi
        printf '%s\n' "$self_id"
        return 0
    fi

    # Already a UUID — the API's own isValidUuid gate will reject a bad one.
    if [[ "$ref" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
        printf '%s\n' "$ref"
        return 0
    fi

    # Reject anything that is not a plain tmux-safe name before it reaches a URL.
    if [[ ! "$ref" =~ ^[a-zA-Z0-9_-]+$ ]]; then
        echo "Error: invalid agent identifier '${ref}'" >&2
        return 1
    fi

    local base encoded
    base="$(get_api_base)"
    encoded="$(printf '%s' "$ref" | jq -sRr @uri)"

    local resp
    resp="$(_aim_curl -s --max-time 30 "${base}/api/agents?q=${encoded}")" || {
        echo "Error: request to /api/agents failed (network)" >&2
        return 1
    }

    # A non-JSON response (proxy error page, HTML 502) must be a FAILURE, never
    # "agent not found" — collapsing could-not-run into no-findings is the exact
    # conflation the repo's three-exit-code discipline exists to prevent.
    if ! printf '%s' "$resp" | jq -e . >/dev/null 2>&1; then
        echo "Error: invalid response from /api/agents (not JSON)" >&2
        return 1
    fi

    local count
    count="$(printf '%s' "$resp" | jq '.agents | length' 2>/dev/null)"
    [ -z "$count" ] && count=0

    if [ "$count" -eq 0 ]; then
        echo "Error: agent not found: ${ref}" >&2
        return 1
    fi

    if [ "$count" -eq 1 ]; then
        printf '%s' "$resp" | jq -r '.agents[0].id'
        return 0
    fi

    # N>1: only trust an unambiguous EXACT name match — never the unsorted
    # search's first hit.
    local exact_ids exact_count
    exact_ids="$(printf '%s' "$resp" | jq -r --arg r "$ref" '[.agents[] | select(.name == $r)] | .[].id')"
    exact_count="$(printf '%s' "$exact_ids" | grep -c . || true)"
    if [ "$exact_count" -eq 1 ]; then
        printf '%s\n' "$exact_ids"
        return 0
    fi

    if [ "$exact_count" -eq 0 ]; then
        local ci_ids ci_count
        ci_ids="$(printf '%s' "$resp" | jq -r --arg r "$ref" \
            '[.agents[] | select((.name | ascii_downcase) == ($r | ascii_downcase))] | .[].id')"
        ci_count="$(printf '%s' "$ci_ids" | grep -c . || true)"
        if [ "$ci_count" -eq 1 ]; then
            printf '%s\n' "$ci_ids"
            return 0
        fi
    fi

    local names
    names="$(printf '%s' "$resp" | jq -r '[.agents[].name] | join(", ")')"
    echo "Error: ambiguous agent ref '${ref}' — matches ${count} agents: ${names}" >&2
    echo "Use the exact agent name or its agent id instead." >&2
    return 1
}

# Initialize common variables - AGENT-FIRST approach
# Sets: SESSION (optional), AGENT_ID, HOST_ID
#
# Identity resolution priority:
#   1. Environment variables (explicit override)
#   2. Tmux session → Registry lookup (find agent that OWNS this session)
#   3. Working directory → Registry lookup (for sessionless agents)
#   4. Git repo name (external agent identity fallback)
#
# AGENT-FIRST PRINCIPLE:
#   - The agent registry is the source of truth for identity
#   - Session names are just names, not encoded identities
#   - An agent can have multiple sessions (future support)
#   - Sessions are properties of agents, not the other way around
#
# Environment variables:
#   AI_MAESTRO_AGENT_ID  - Agent identifier (name, alias, or UUID)
#   AI_MAESTRO_HOST_ID   - Host identifier (optional, defaults to self)
#
init_common() {
    check_jq || return 1

    # Reset variables
    SESSION=""
    AGENT_ID=""
    HOST_ID=""

    # Priority 1: Explicit identity via environment variables
    if [ -n "$AI_MAESTRO_AGENT_ID" ]; then
        AGENT_ID="$AI_MAESTRO_AGENT_ID"
        HOST_ID="${AI_MAESTRO_HOST_ID:-$(get_self_host_id)}"
    fi

    # Priority 2: Tmux session → Registry lookup
    # AGENT-FIRST: Query the registry to find which agent owns this session
    if [ -z "$AGENT_ID" ]; then
        SESSION=$(get_session 2>/dev/null) || true
        if [ -n "$SESSION" ]; then
            local agent_info
            agent_info=$(lookup_agent_by_session "$SESSION" 2>/dev/null)

            if [ -n "$agent_info" ]; then
                # Parse: id|name|alias
                AGENT_ID=$(echo "$agent_info" | cut -d'|' -f1)
                HOST_ID=$(get_self_host_id)
            fi
        fi
    fi

    # Priority 3: Lookup agent by working directory in registry
    # For agents without active sessions (external, sessionless)
    if [ -z "$AGENT_ID" ]; then
        local current_dir
        current_dir=$(pwd)
        local agent_info
        agent_info=$(lookup_agent_by_directory "$current_dir" 2>/dev/null)

        if [ -n "$agent_info" ]; then
            # Parse: id|name|alias
            AGENT_ID=$(echo "$agent_info" | cut -d'|' -f1)
            HOST_ID=$(get_self_host_id)
        fi
    fi

    # Priority 4: Auto-detect from git repo name (external agent identity)
    # This is a fallback for agents not registered in AI Maestro
    if [ -z "$AGENT_ID" ]; then
        local repo_name
        repo_name=$(get_repo_name)
        if [ -n "$repo_name" ]; then
            AGENT_ID="$repo_name"
            HOST_ID="${AI_MAESTRO_HOST_ID:-$(get_self_host_id)}"
            # Inform user about auto-detected identity
            echo "ℹ️  Using repo-based identity: ${AGENT_ID}@${HOST_ID}" >&2
            echo "   Register this agent or set AI_MAESTRO_AGENT_ID to override" >&2
        fi
    fi

    # Final check: Agent must have an identity
    if [ -z "$AGENT_ID" ]; then
        echo "Error: No agent identity found" >&2
        echo "" >&2
        echo "Options:" >&2
        echo "  1. Set environment variable: export AI_MAESTRO_AGENT_ID='my-agent'" >&2
        echo "  2. Register your tmux session: register-agent-from-session.mjs" >&2
        echo "  3. Run from an agent's working directory (registered in AI Maestro)" >&2
        echo "  4. Run from within a git repository" >&2
        return 1
    fi

    export SESSION
    export AGENT_ID
    export HOST_ID
}

# ─────────────────────────────────────────────────────────────────────────────
# THE TWO CALLERS (ai-maestro#55)
#
# An AGENT authenticates with its AID bearer token. A HUMAN authenticates with the
# `aim_session` cookie the dashboard login issues. Until now these helpers emitted
# ONLY the bearer, so every `aimaestro-*.sh` 401'd for a human — which is why the
# MANAGER could not run the #46 identity test from a dev session, and why the script
# layer was, for the human who owns the machine, unusable.
#
# Resolution order (first match wins):
#   1. $AID_AUTH               — an agent presents its own identity; it must win.
#   2. $AIMAESTRO_SESSION      — an explicit session token (CI, a one-off shell).
#   3. ~/.aimaestro/cli-session — the token `aimaestro-governance.sh login` writes.
#
# THE PASSWORD IS NEVER PART OF THIS. It is not an argument, not an env var, and
# never reaches these helpers: `login` prompts for it on the TTY, exchanges it for a
# session token once, and only the TOKEN is ever stored or sent. A password on argv
# leaks through `ps` and shell history (TRDD-E9BZ5P7S); an env var leaks into every
# child process.
# ─────────────────────────────────────────────────────────────────────────────

# Path of the session token written by `aimaestro-governance.sh login`.
cli_session_file() {
    echo "${AIMAESTRO_SESSION_FILE:-${HOME}/.aimaestro/cli-session}"
}

# Read the human's session token: $AIMAESTRO_SESSION, else the login file. Empty if
# neither exists (an unauthenticated human — the caller will get a 401 and a hint).
get_session_token() {
    if [ -n "${AIMAESTRO_SESSION:-}" ]; then
        printf '%s' "$AIMAESTRO_SESSION"
        return 0
    fi
    local f
    f="$(cli_session_file)"
    if [ -r "$f" ]; then
        tr -d '\r\n' < "$f"
    fi
}

# _curl_cfg_lines ARGS... — render the secret-bearing `-H "Name: value"` pairs as curl
# config lines (`header = "Name: value"`) for `curl -K <(...)`.
# TRDD-X5MVYUTO F2: the bearer / session cookie / sudo token used to be `-H` arguments on
# curl's command line, readable via `ps` by any local user while the call runs. Read via
# `-K <(...)` they travel over an anonymous pipe (/dev/fd/N) — never on argv, never on disk.
_curl_cfg_lines() {
    local v
    for v in "$@"; do
        [ "$v" = "-H" ] && continue
        printf 'header = "%s"\n' "$(printf '%s' "$v" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
    done
}

# Build auth args array for curl calls (-H pairs).
# Usage: local -a auth_args; get_auth_args auth_args
# New code should call `_aim_curl` instead of splatting this array onto curl: the array ends up
# on curl's argv, where any local user can read the credential via `ps` (TRDD-ZD9R8LEF).
get_auth_args() {
    # NO `local -n` here (TRDD-ARY3NRFC): namerefs need bash >= 4.3, and macOS ships
    # /bin/bash 3.2 — with the system bash first on PATH every CLI died at this line
    # BEFORE any request ("local: -n: invalid option"), which also made the test suite
    # PATH-dependent. eval-assign is 3.2-safe; the single-quoted RHS defers expansion of
    # the token variables to execution time, so their values are never parsed as code
    # beyond ordinary double-quote expansion in the caller's own shell.
    local _arr_name="$1"
    if [ -n "${AID_AUTH:-}" ]; then
        eval "${_arr_name}"'=(-H "Authorization: Bearer ${AID_AUTH}")'
        return 0
    fi
    local _tok
    _tok="$(get_session_token)"
    if [ -n "$_tok" ]; then
        eval "${_arr_name}"'=(-H "Cookie: aim_session=${_tok}")'
    else
        eval "${_arr_name}"'=()'
    fi
}

# _aim_curl [--sudo] CURL_ARGS... — `curl` with the caller's credential attached.
# WHY (TRDD-ZD9R8LEF): the bearer / session cookie used to be `-H` arguments splatted onto
# curl's argv, readable by any local user via `ps` while the call runs. Here the credential
# is rendered into a curl config and handed over `-K <(...)` (an anonymous /dev/fd pipe),
# so it is never on any argv and never on disk. The X-Sudo-Token header is OPT-IN via a
# leading `--sudo` (consumed here, never forwarded to curl): sudo tokens are one-shot, so an
# implicit header would spend one on the wrong request. It joins the same array as the auth
# header so it is rendered into the config too, and the CR/LF check below covers it.
# FAIL-OPEN GUARD: if the renderer were missing or failed INSIDE `<(...)`, curl would read an
# empty config and send the request with NO auth, silently. So the config is rendered into a
# variable first and the call is refused when that fails or comes out empty for a non-empty
# credential. printf is a builtin, so the value reaches curl's config pipe without an argv.
# A CR/LF in a credential would inject extra config lines, so that is refused too.
_aim_curl() {
    local _aim_sudo=0
    if [ "${1:-}" = "--sudo" ]; then _aim_sudo=1; shift; fi
    local -a _aim_a=()
    get_auth_args _aim_a
    if [ "$_aim_sudo" = 1 ] && [ -n "${AIMAESTRO_SUDO_TOKEN:-}" ]; then
        _aim_a+=(-H "X-Sudo-Token: ${AIMAESTRO_SUDO_TOKEN}")
    fi
    local _aim_v
    for _aim_v in "${_aim_a[@]+"${_aim_a[@]}"}"; do
        case "$_aim_v" in
            *$'\n'*|*$'\r'*)
                echo "Error: auth credential contains a newline; refusing to build a curl config" >&2
                return 1
                ;;
        esac
    done
    local _aim_cfg
    _aim_cfg="$(_curl_cfg_lines "${_aim_a[@]+"${_aim_a[@]}"}")" || {
        echo "Error: could not build the curl auth config" >&2
        return 1
    }
    if [ "${#_aim_a[@]}" -gt 0 ] && [ -z "$_aim_cfg" ]; then
        echo "Error: could not build the curl auth config" >&2
        return 1
    fi
    curl -K <(printf '%s\n' "$_aim_cfg") "$@"
}
# ---------------------------------------------------------------------------
# Make an API query with common error handling
# Usage: api_query "GET" "/api/agents/${AGENT_ID}/endpoint" [extra_curl_args...]
# Authenticates the caller: AID bearer for an agent, aim_session cookie for a human.
api_query() {
    local method="$1"
    local endpoint="$2"
    shift 2
    local extra_args=("$@")

    local api_base
    api_base=$(get_api_base)
    local url="${api_base}${endpoint}"
    local response

    # TRDD-SWJRN12Z: bash 3.2 (macOS /bin/bash) aborts on an empty "${a[@]}" under set -u; the [@]+ form expands to nothing instead.
    # ONE resolution order for every caller (get_auth_args via _aim_curl); this used to inline the bearer, so it 401'd every human even after the helper learned the cookie.
    # TRDD-ZD9R8LEF: no 2>/dev/null — it hid _aim_curl's CR/LF credential refusal; curl -s prints nothing on a refused connection.
    response=$(_aim_curl -s --max-time 30 -X "$method" "${extra_args[@]+"${extra_args[@]}"}" "$url")

    if [ -z "$response" ]; then
        echo "Error: API request failed" >&2
        return 1
    fi

    # Check for success field in response
    local success
    success=$(echo "$response" | jq -r '.success // "true"' 2>/dev/null)

    if [ "$success" = "false" ]; then
        local error
        error=$(echo "$response" | jq -r '.error // "Unknown error"' 2>/dev/null)
        echo "Error: $error" >&2
        return 1
    fi

    echo "$response"
}

# ─────────────────────────────────────────────────────────────────────────────
# MAESTRO sudo gate for strict routes (TRDD-9MZQ4T7E).
#
# The server classifies destructive routes "strict" (security-registry.json) and
# refuses a human (cookie) caller without a fresh one-shot X-Sudo-Token. Agents
# are exempt BY DESIGN (R32 dual-path: an AID bearer authorizes via the R28
# three-check, never sudo), so this helper is a NO-OP whenever $AID_AUTH is set —
# the agent path must stay byte-identical, and the human's password must never be
# something an agent possesses.
#
# For the human there is exactly ONE principal, MAESTRO (USER ruling 2026-07-13:
# "other non MAESTRO users are not contemplated"), and one flow:
#   TTY prompt → POST /api/auth/sudo-password → AIMAESTRO_SUDO_TOKEN, which _api
#   already forwards as X-Sudo-Token.
#
# FAIL-CLOSED, deliberately: no TTY and no pre-acquired token ⇒ return 1 and the
# caller performs NOTHING. There is no dev-token fallback here on purpose — login
# has one because a session cookie is a standing credential; sudo exists to prove
# a human is AT THE KEYBOARD RIGHT NOW, which is exactly what an unattended path
# cannot prove.
#
# THE PASSWORD NEVER TOUCHES ARGV OR THE ENVIRONMENT (TRDD-E9BZ5P7S): it is read
# with `read -rs` from /dev/tty into a shell variable, serialized by jq READING
# STDIN (`-Rn 'input'` — never `--arg`, which is world-readable via ps), sent by
# curl READING STDIN (`-d @-`), and unset before this function returns. Only the
# short-lived one-shot TOKEN is exported.
#
# Tokens are ONE-SHOT server-side: call this immediately before EACH strict
# request. A pre-set AIMAESTRO_SUDO_TOKEN is honored untouched (tests / a caller
# that minted its own); if the server already consumed it, the request's 403 is
# the honest outcome.
# Usage:  maestro_sudo_ensure || return 1
# The gate's own SIGINT handler. It runs the caller's prior trap SYNCHRONOUSLY
# instead of re-raising, because `kill -INT $$` INSIDE a trap is DEFERRED until
# that trap returns — bash will not re-enter a trap it is already running. The
# previous one-liner re-raised and then ran `stty -echo` for the resume case, so
# the deferred signal reached the caller's trap with echo already back OFF: at a
# real pty the caller saw `-echo`, and a ^C at the prompt left the user's terminal
# echo-off for good. Running the body here puts the ordering under our control.
_maestro_sudo_on_int() {
    stty echo < /dev/tty 2>/dev/null
    trap - RETURN
    # The body out of `trap -p INT`'s own output, unquoted by bash itself:
    # `set -- trap -- 'BODY' SIGINT`, in a subshell so positionals stay isolated.
    local _spec="${_MAESTRO_PREV_INT:-}" _b
    _b="$(eval "set -- ${_spec}"; printf '%s' "${3-}")"
    eval "${_spec:-trap - INT}"                # the caller's trap is live again, never disarmed
    unset _MAESTRO_PREV_INT
    # ONLY a genuinely ABSENT trap re-raises, and that is a test on the SPEC, never on the
    # BODY: `trap '' INT` (SIGINT ignored) has an empty body but is very much a trap, and
    # there the kill is a no-op — the read would resume with echo still ON and put the
    # password on screen. Measured at a pty; the body test leaked, the spec test does not.
    # Both kinds survive the command substitution that captured the spec, but for TWO
    # different reasons: an IGNORED disposition is inherited by a subshell (POSIX), while a
    # CAUGHT one is reset there and comes back only because bash's `trap -p` special-cases
    # it. Measured on this machine's /bin/bash 3.2.57 — the version the shebang resolves to
    # on stock macOS — because a modern bash agreeing proves nothing about the old one.
    if [ -z "$_spec" ]; then kill -INT $$; return; fi
    # Re-disable on the way OUT, on WHATEVER path leaves this function. Not a trailing
    # line: a caller body ending in `return` (`trap 'cleanup; return' INT`) returns from
    # HERE, and skipped it — also measured leaking. `exit` skips this trap, which is
    # exactly right, because a dying script must leave the terminal usable.
    trap 'stty -echo < /dev/tty 2>/dev/null; trap - RETURN' RETURN
    eval "$_b"
}

maestro_sudo_ensure() {
    # Agent path: AID authorizes, sudo does not apply. Must stay first — see above.
    if [ -n "${AID_AUTH:-}" ]; then
        return 0
    fi
    # Pre-acquired token (a test, or a wrapper that minted one): honored as-is.
    if [ -n "${AIMAESTRO_SUDO_TOKEN:-}" ]; then
        return 0
    fi
    # Fail closed without a real terminal: sudo proves keyboard presence.
    # A real OPEN probe, not `[ -r /dev/tty ]`: access(2) answers true even for a
    # process with NO controlling terminal (measured: a session-less spawn then
    # died on the read with three bash "Device not configured" lines instead of
    # this refusal). Opening it is the only test that matches what read/printf do.
    if ! { : < /dev/tty; } 2>/dev/null || ! { : > /dev/tty; } 2>/dev/null; then
        echo "Error: this operation is strict (sudo-gated) and needs the MAESTRO password from a terminal." >&2
        echo "       Non-interactive callers must pre-mint a token into AIMAESTRO_SUDO_TOKEN." >&2
        echo "       The password itself is NEVER accepted as an argument or env var (argv is world-readable via ps)." >&2
        return 1
    fi
    local _pw _body _resp _tok
    # Echo OFF before the prompt, not only inside `read -rs`: keystrokes that land in the gap
    # between the prompt and the read (a paste, typeahead) are echoed by the tty line
    # discipline and the password appears on screen — measured by the node-pty harness
    # (TRDD-Q758CX98). Restored on return and on Ctrl-C, which is then re-raised so the
    # script still dies. Belt and braces with -s: this ORDER is pinned by a source test.
    # If the caller's INT trap RETURNS (aimaestro-agent.sh's cleanup does), bash resumes the
    # interrupted read — so echo is switched OFF again once that trap has returned, or the
    # password typed next would be on screen (measured, TRDD-2PCZ6L5W). See
    # _maestro_sudo_on_int for why that cannot be done after a `kill -INT $$`.
    # The caller's own INT trap (aimaestro-agent.sh:84 has one) is SAVED and re-installed,
    # never reset to default: `trap - INT` would silently disarm it for the rest of the run.
    # Not a `local`: a RETURN trap runs as the function unwinds, when locals may be gone.
    _MAESTRO_PREV_INT="$(trap -p INT)"
    stty -echo < /dev/tty 2>/dev/null
    trap '_maestro_sudo_on_int' INT
    trap 'stty echo < /dev/tty 2>/dev/null; trap - RETURN; eval "${_MAESTRO_PREV_INT:-trap - INT}"; unset _MAESTRO_PREV_INT' RETURN
    printf 'MAESTRO password (sudo, one-shot): ' > /dev/tty
    IFS= read -rs _pw < /dev/tty
    printf '\n' > /dev/tty
    stty echo < /dev/tty 2>/dev/null
    if [ -z "$_pw" ]; then
        echo "Error: empty password — strict operation refused (fail-closed)." >&2
        return 1
    fi
    # Secret via STDIN at every hop — jq -Rn 'input' and curl -d @- (see header).
    _body="$(printf '%s' "$_pw" | jq -Rnc '{password: input}')"
    unset _pw
    local _base
    _base="$(get_api_base)"
    _resp="$(printf '%s' "$_body" | _aim_curl -s --max-time 15 -X POST \
        -H "Content-Type: application/json" -d @- "${_base}/api/auth/sudo-password")"
    unset _body
    _tok="$(printf '%s' "$_resp" | jq -r '.token // empty' 2>/dev/null)"
    if [ -z "$_tok" ]; then
        local _err
        _err="$(printf '%s' "$_resp" | jq -r '.error // empty' 2>/dev/null)"
        echo "Error: sudo exchange refused${_err:+ — ${_err}} — no token minted, nothing was performed." >&2
        return 1
    fi
    export AIMAESTRO_SUDO_TOKEN="$_tok"
    return 0
}

# Format and display JSON results nicely
format_result() {
    local response="$1"
    local field="${2:-.result}"
    echo "$response" | jq "$field" 2>/dev/null
}

# ============================================================================
# PATH Setup Functions (for installers)
# ============================================================================

# Setup ~/.local/bin in PATH - works on both macOS and Linux
# Usage: setup_local_bin_path [--quiet]
# Returns: 0 if PATH is configured, 1 if manual action needed
setup_local_bin_path() {
    local quiet=false
    if [ "$1" = "--quiet" ]; then
        quiet=true
    fi

    local INSTALL_DIR="$HOME/.local/bin"

    # Detect the appropriate shell config file
    local SHELL_RC=""
    if [[ "$SHELL" == *"zsh"* ]]; then
        SHELL_RC="$HOME/.zshrc"
    elif [[ "$SHELL" == *"bash"* ]]; then
        # On Linux, .bashrc is standard. On macOS, .bash_profile is often used.
        if [ -f "$HOME/.bashrc" ]; then
            SHELL_RC="$HOME/.bashrc"
        elif [ -f "$HOME/.bash_profile" ]; then
            SHELL_RC="$HOME/.bash_profile"
        else
            SHELL_RC="$HOME/.bashrc"
        fi
    else
        # Fallback: check what exists
        if [ -f "$HOME/.zshrc" ]; then
            SHELL_RC="$HOME/.zshrc"
        elif [ -f "$HOME/.bashrc" ]; then
            SHELL_RC="$HOME/.bashrc"
        else
            SHELL_RC="$HOME/.profile"
        fi
    fi

    # Check if already in PATH
    if [[ ":$PATH:" == *":$INSTALL_DIR:"* ]]; then
        [ "$quiet" = false ] && echo "✅ ~/.local/bin is already in PATH"
        return 0
    fi

    # Dual guard: check for AI Maestro marker OR existing .local/bin PATH entry
    # Use pattern that requires /.local/bin to end at a word boundary (: " ' or EOL) to prevent
    # false positives like /.local/bin-extra matching
    if grep -qF "# AI Maestro" "$SHELL_RC" 2>/dev/null || grep -qE '/\.local/bin(["'"'"':]|$)' "$SHELL_RC" 2>/dev/null; then
        [ "$quiet" = false ] && echo "✅ PATH configured in $SHELL_RC (restart terminal or run: source $SHELL_RC)"
        # Add to current session
        export PATH="$HOME/.local/bin:$PATH"
        return 0
    fi

    # Add to shell config with marker comment to prevent future duplicates
    echo "" >> "$SHELL_RC"
    echo "# AI Maestro PATH (added by installer)" >> "$SHELL_RC"
    echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$SHELL_RC"

    # Add to current session
    export PATH="$HOME/.local/bin:$PATH"

    [ "$quiet" = false ] && echo "✅ Added ~/.local/bin to PATH in $SHELL_RC"
    [ "$quiet" = false ] && echo "   Restart terminal or run: source $SHELL_RC"

    return 0
}

# Verify scripts are accessible in PATH
# Usage: verify_scripts_in_path "script1.sh" "script2.sh" ...
verify_scripts_in_path() {
    local all_found=true
    for script in "$@"; do
        if command -v "$script" &> /dev/null; then
            echo "✅ $script is accessible"
        else
            echo "⚠️  $script not in PATH yet"
            all_found=false
        fi
    done

    if [ "$all_found" = false ]; then
        echo ""
        echo "Restart your terminal or run: source ~/.bashrc (or ~/.zshrc)"
    fi
}
