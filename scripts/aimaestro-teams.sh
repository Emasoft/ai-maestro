#!/usr/bin/env bash
# =============================================================================
# AI Maestro Teams CLI
# =============================================================================
#
# Stable command-line wrapper around the AI Maestro teams API. Plugins
# (CHIEF-OF-STAFF, MANAGER, …) call THIS script, never the HTTP API directly:
# the skill-facing CLI here is immutable, while the server API behind it may
# change freely. New capability = new subcommand or new optional flag only.
#
# Team creation/deletion are governance actions: pass the governance password
# with --password (the body field the route expects). Membership changes
# (add-agent / remove-agent) are expressed as a full agentIds array on PUT —
# there is no per-agent subroute — so this CLI reads the team, edits the
# array, and writes it back.
#
# Auth: agent callers export AID_AUTH (Bearer); the local owner needs none.
# A sudo token, when held, is passed through AIMAESTRO_SUDO_TOKEN (X-Sudo-Token).
#
# Usage:
#   aimaestro-teams.sh list
#   aimaestro-teams.sh show <teamId>
#   aimaestro-teams.sh create --name N [--description D] [--agents u1,u2]
#       [--type T] [--cos UUID] [--password P] [--gh-owner O --gh-number N [--gh-repo R]]
#   aimaestro-teams.sh update <teamId> [--name N] [--description D]
#       [--agents u1,u2] [--orchestrator UUID|null] [--gh-owner O --gh-number N [--gh-repo R]]
#   aimaestro-teams.sh delete <teamId> [--password P] [--delete-agents]
#   aimaestro-teams.sh add-agent <teamId> <agentUUID> [--password P]
#   aimaestro-teams.sh remove-agent <teamId> <agentUUID> [--password P]
#   aimaestro-teams.sh kanban-config <teamId> --get | --set <columns-json> | --set-file <path>
#
# =============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "${SCRIPT_DIR}/shell-helpers/common.sh" ]; then
    source "${SCRIPT_DIR}/shell-helpers/common.sh"
elif [ -f "${HOME}/.local/share/aimaestro/shell-helpers/common.sh" ]; then
    source "${HOME}/.local/share/aimaestro/shell-helpers/common.sh"
else
    echo "Error: cannot locate shell-helpers/common.sh" >&2
    exit 1
fi

# WHY (TRDD-ZD9R8LEF): _api calls _aim_curl (common.sh), which renders the credential config BEFORE curl runs and
# refuses on a failing renderer, so a failing renderer can no longer send an unauthenticated request. A stale
# deployed common.sh lacking _aim_curl would fail at call time; refuse to run instead.
declare -F _aim_curl >/dev/null || { echo "Error: shell-helpers/common.sh is older than aimaestro-teams.sh — reinstall the scripts" >&2; exit 2; }
check_jq || exit 1

# ---------------------------------------------------------------------------
# _api METHOD PATH [json_body] [max_time]  — see aimaestro-governance.sh for full notes.
# Prints body on 2xx; "Error: HTTP <code> — <.error>" + return 1 on >=400.
#
# max_time (TRDD-ARY3NRFC): per-call curl --max-time, default 30. Slow verbs
# (create/delete/assign-cos — the auto-COS pipeline runs ~2 min server-side)
# pass 300. AIMAESTRO_API_MAX_TIME overrides the default (test seam + operator
# escape hatch). A curl TIMEOUT (exit 28) is NOT a network failure: the server
# is still completing the operation, so retrying duplicates it. Timeout gets
# its own message + exit 124 (timeout(1) convention) so scripted callers can
# never conflate it with a refusal.
# ---------------------------------------------------------------------------
_api() {
    local method="$1" path="$2" body="${3:-}"
    local max_time="${4:-${AIMAESTRO_API_MAX_TIME:-30}}"
    local base
    base="$(get_api_base)"

    # Body goes on stdin (--data-binary @-), not `-d "$body"`: the create/delete/membership
    # bodies carry `governancePassword`/`password`, which would otherwise sit on argv.
    # WHY _aim_curl (TRDD-ZD9R8LEF): it renders the credential config BEFORE curl runs and refuses (prints its own
    # `Error:` line, returns 1) when rendering fails or a credential holds CR/LF, so a failing renderer can no longer
    # send an unauthenticated request. --sudo attaches X-Sudo-Token exactly when AIMAESTRO_SUDO_TOKEN is set.
    local resp code out rc=""
    if [ -n "$body" ]; then
        resp="$(printf '%s' "$body" | _aim_curl --sudo -s -w $'\n%{http_code}' --max-time "$max_time" -X "$method" \
            -H "Content-Type: application/json" --data-binary @- "${base}${path}")" || rc=$?
    else
        resp="$(_aim_curl --sudo -s -w $'\n%{http_code}' --max-time "$max_time" -X "$method" \
            "${base}${path}")" || rc=$?
    fi
    if [ -n "$rc" ]; then
        # curl 28 = --max-time expired. The request REACHED the server, which is
        # likely still completing it — blaming "the network" here caused the
        # duplicate-team-on-retry hazard this branch exists to prevent.
        if [ "$rc" -eq 28 ]; then
            echo "Error: request to ${path} timed out after ${max_time}s — the operation may still be completing server-side; verify with 'show'/'list' BEFORE retrying" >&2
            return 124
        fi
        echo "Error: request to ${path} failed (curl error or auth-config refusal, exit ${rc})" >&2
        return 1
    fi

    code="$(printf '%s' "$resp" | tail -n1)"
    out="$(printf '%s' "$resp" | sed '$d')"

    # Fail closed: an unparseable/missing HTTP status (e.g. curl wrote no
    # %{http_code} line, or a proxy mangled the response) must be treated as an
    # error, never silently printed as a success body — otherwise the [ -ge 400 ]
    # test would be a no-op and the empty/garbage body would flow downstream
    # (e.g. into _edit_membership's jq) as if it were a 2xx response (fail-fast).
    if ! [[ "$code" =~ ^[0-9]+$ ]]; then
        echo "Error: malformed response from ${path} (no HTTP status code)" >&2
        return 1
    fi

    if [ "$code" -ge 400 ]; then
        local err
        err="$(printf '%s' "$out" | jq -r '.error // .message // empty' 2>/dev/null)"
        echo "Error: HTTP ${code}${err:+ — ${err}}" >&2
        return 1
    fi
    printf '%s\n' "$out"
}

# Build a JSON array of strings from a comma-separated list. Empty → "[]".
_csv_to_json_array() {
    local csv="${1:-}"
    if [ -z "$csv" ]; then echo '[]'; return 0; fi
    printf '%s' "$csv" | jq -Rc 'split(",") | map(select(length > 0))'
}

show_help() {
    cat <<'EOF'
aimaestro-teams.sh — AI Maestro teams CLI

Commands:
  list                          List all teams
  show <teamId>                 Show one team
  create --name N [flags]       Create a team (governance action)
      --description D
      --agents u1,u2            comma-separated agent UUIDs
      --type T
      --cos UUID                chief-of-staff agent UUID
      --password P              governance password (required for agent callers)
      --gh-owner O --gh-number N [--gh-repo R]
                                attach a GitHub Projects-v2 board (number = the
                                /projects/<n> segment; repo OPTIONAL — absent =
                                org/user-level board, browse-only kanban, #133)
  update <teamId> [flags]       Update a team (PUT)
      --name N | --description D | --agents u1,u2
      --orchestrator UUID|null  set/clear the orchestrator slot
      --cos UUID | --remove-cos assign/clear the chief-of-staff (#64; MANAGER by AID, no password)
      --gh-owner O --gh-number N [--gh-repo R]
  delete <teamId> [flags]       Delete a team (governance action)
      --password P              governance password
      --delete-agents           cascade-delete the team's agents
  add-agent <teamId> <agentUUID>    [--password P]   add one member (read+PUT)
  remove-agent <teamId> <agentUUID> [--password P]   remove one member (read+PUT)
  kanban-config <teamId> [flags]    Get or set the team's kanban columns
      --get                     print the current column config
      --set <columns-json>      set columns (inline JSON array, 1..20 items)
      --set-file <path>         set columns from a JSON-array file
  tasks <teamId>                List the team's kanban tasks (GET /api/teams/<id>/tasks)
  stats                         ALL-teams aggregate task/doc counts (no teamId; #64)
  reassign-cos <teamId> <agentUUID> [--password P]
                                Alias of `update --cos` (MANAGER by AID; --password is USER/UI only)
  help

Environment:
  AID_AUTH               Bearer token for agent callers (REQUIRED — no localhost exemption)
  AIMAESTRO_SUDO_TOKEN   X-Sudo-Token passthrough for strict routes (optional)
  AIMAESTRO_API_BASE     Override the API base URL (default: this host)
  AIMAESTRO_API_MAX_TIME Override the default request timeout in seconds (default 30;
                         slow verbs create/delete/assign-cos use 300 regardless).
                         On timeout the CLI exits 124 with a verify-before-retry
                         message — the operation may still complete server-side.
EOF
}

cmd_list() { _api GET "/api/teams"; }

cmd_show() {
    local id="${1:-}"
    [ -z "$id" ] && { echo "Error: teamId required" >&2; return 1; }
    _api GET "/api/teams/${id}"
}

# GitHub Projects-v2 flag contract (ai-maestro#137): the board identity is owner + NUMBER —
# CreateTeamSchema/UpdateTeamSchema require `number` and are .strict(), so a payload without it
# is rejected on EVERY call (the pre-fix CLI emitted {owner, repo} and could never attach a
# board). `repo` is OPTIONAL since #133: absent = org/user-level board (browse-only kanban).
# The number must be a positive integer HERE because jq's `tonumber` would otherwise abort the
# whole payload build with an opaque error.
_validate_gh_project_flags() {
    local gho="$1" ghr="$2" ghn="$3"
    if [ -z "$gho" ] && [ -z "$ghr" ] && [ -z "$ghn" ]; then return 0; fi
    if [ -z "$gho" ] || [ -z "$ghn" ]; then
        echo "Error: --gh-owner and --gh-number must be given together (--gh-repo is optional; absent = org/user-level board)" >&2
        return 1
    fi
    case "$ghn" in
        ''|*[!0-9]*) echo "Error: --gh-number must be a positive integer (the /projects/<n> segment)" >&2; return 1 ;;
    esac
    [ "$ghn" -ge 1 ] || { echo "Error: --gh-number must be >= 1" >&2; return 1; }
    return 0
}

cmd_create() {
    local name="" description="" agents="" type="" cos="" password="" gh_owner="" gh_repo="" gh_number=""
    while [ $# -gt 0 ]; do
        case "$1" in
            --name)        name="$2";        shift 2 ;;
            --description) description="$2"; shift 2 ;;
            --agents)      agents="$2";      shift 2 ;;
            --type)        type="$2";        shift 2 ;;
            --cos)         cos="$2";         shift 2 ;;
            --password)    password="$2";    shift 2 ;;
            --gh-owner)    gh_owner="$2";    shift 2 ;;
            --gh-repo)     gh_repo="$2";     shift 2 ;;
            --gh-number)   gh_number="$2";   shift 2 ;;
            *) echo "Error: unknown flag for 'create': $1" >&2; return 1 ;;
        esac
    done
    [ -z "$name" ] && { echo "Error: --name required" >&2; return 1; }
    _validate_gh_project_flags "$gh_owner" "$gh_repo" "$gh_number" || return 1
    local agents_json
    agents_json="$(_csv_to_json_array "$agents")"
    # Start from required name, then conditionally add each optional field so the
    # body carries only what the caller actually set (the route uses .strict()).
    local body
    # TRDD-ZD9R8LEF: the password goes to jq on stdin (-Rs keeps every byte), never `--arg`, so it
    # stays off jq's argv, which is world-readable via ps.
    body="$(printf '%s' "$password" | jq -Rsc \
        --arg name "$name" --arg desc "$description" --argjson agents "$agents_json" \
        --arg type "$type" --arg cos "$cos" \
        --arg gho "$gh_owner" --arg ghr "$gh_repo" --arg ghn "$gh_number" '
        . as $password | {name: $name}
        + (if $desc     != "" then {description: $desc} else {} end)
        + (if ($agents | length) > 0 then {agentIds: $agents} else {} end)
        + (if $type     != "" then {type: $type} else {} end)
        + (if $cos      != "" then {chiefOfStaffId: $cos} else {} end)
        + (if $password != "" then {governancePassword: $password} else {} end)
        + (if $gho      != "" then {githubProject: ({owner: $gho, number: ($ghn | tonumber)}
                                    + (if $ghr != "" then {repo: $ghr} else {} end))} else {} end)')"
    maestro_sudo_ensure || return 1  # strict route (TRDD-9MZQ4T7E)
    _api POST "/api/teams" "$body" 300  # auto-COS spawn + plugin install ~2 min (TRDD-ARY3NRFC)
}

cmd_update() {
    local id="${1:-}"; shift || true
    [ -z "$id" ] && { echo "Error: teamId required" >&2; return 1; }
    local name="" description="" agents="" agents_set="false" orchestrator="" orchestrator_set="false" gh_owner="" gh_repo="" gh_number=""
    local cos="" cos_set="false"
    while [ $# -gt 0 ]; do
        case "$1" in
            --name)         name="$2";        shift 2 ;;
            --description)  description="$2"; shift 2 ;;
            --agents)       agents="$2"; agents_set="true"; shift 2 ;;
            --orchestrator) orchestrator="$2"; orchestrator_set="true"; shift 2 ;;
            --gh-owner)     gh_owner="$2";    shift 2 ;;
            --gh-repo)      gh_repo="$2";     shift 2 ;;
            --gh-number)    gh_number="$2";   shift 2 ;;
            --cos)          cos="$2"; cos_set="true"; shift 2 ;;
            --remove-cos)   cos=""; cos_set="true"; shift ;;
            *) echo "Error: unknown flag for 'update': $1" >&2; return 1 ;;
        esac
    done
    _validate_gh_project_flags "$gh_owner" "$gh_repo" "$gh_number" || return 1
    # --cos routes to the dedicated chief-of-staff route (#64 canonical surface).
    # The team PUT deliberately STRIPS chiefOfStaffId (defense-in-depth), so moving
    # the COS slot MUST go through POST /api/teams/<id>/chief-of-staff. AID-MANAGER
    # auth, NO governance password (R29/R32) — RIFM4UXN Option A. `--cos ""` /
    # `--remove-cos` clears the slot (agentId: null). Runs before the field PUT so
    # a failure fails fast, and an agent supplies no password (the route reads AID).
    if [ "$cos_set" = "true" ]; then
        local cos_body
        if [ -n "$cos" ]; then
            cos_body="$(jq -nc --arg a "$cos" '{agentId: $a}')"
        else
            cos_body="$(jq -nc '{agentId: null}')"
        fi
        _api POST "/api/teams/${id}/chief-of-staff" "$cos_body" 300 || return 1  # COS plugin install (TRDD-ARY3NRFC)
    fi
    # orchestrator: literal "null" clears the slot (JSON null); a UUID sets it.
    local orch_json="null"
    if [ "$orchestrator_set" = "true" ] && [ "$orchestrator" != "null" ]; then
        orch_json="$(jq -nc --arg o "$orchestrator" '$o')"
    fi
    local agents_json="[]"
    [ "$agents_set" = "true" ] && agents_json="$(_csv_to_json_array "$agents")"
    local body
    body="$(jq -nc \
        --arg name "$name" --arg desc "$description" \
        --argjson agents "$agents_json" --arg agents_set "$agents_set" \
        --argjson orch "$orch_json" --arg orch_set "$orchestrator_set" \
        --arg gho "$gh_owner" --arg ghr "$gh_repo" --arg ghn "$gh_number" '
        {}
        + (if $name != "" then {name: $name} else {} end)
        + (if $desc != "" then {description: $desc} else {} end)
        + (if $agents_set == "true" then {agentIds: $agents} else {} end)
        + (if $orch_set == "true" then {orchestratorId: $orch} else {} end)
        + (if $gho != "" then {githubProject: ({owner: $gho, number: ($ghn | tonumber)}
                               + (if $ghr != "" then {repo: $ghr} else {} end))} else {} end)')"
    # Only PUT team fields when at least one non-COS field was given. When --cos
    # was the ONLY flag, the body is "{}" and the chief-of-staff POST above already
    # did the work — skip the redundant empty PUT.
    if [ "$body" != "{}" ]; then
        maestro_sudo_ensure || return 1  # strict route (TRDD-9MZQ4T7E)
        _api PUT "/api/teams/${id}" "$body"
    fi
}

cmd_delete() {
    local id="${1:-}"; shift || true
    [ -z "$id" ] && { echo "Error: teamId required" >&2; return 1; }
    local password="" delete_agents="false"
    while [ $# -gt 0 ]; do
        case "$1" in
            --password)      password="$2"; shift 2 ;;
            --delete-agents) delete_agents="true"; shift ;;
            *) echo "Error: unknown flag for 'delete': $1" >&2; return 1 ;;
        esac
    done
    local body
    # TRDD-ZD9R8LEF: the password goes to jq on stdin (-Rs keeps every byte), never `--arg`, so it
    # stays off jq's argv, which is world-readable via ps.
    body="$(printf '%s' "$password" | jq -Rsc --argjson da "$delete_agents" '
        . as $p | {}
        + (if $p != "" then {password: $p} else {} end)
        + (if $da then {deleteAgents: true} else {} end)')"
    # Always send a body (even "{}") so the route's JSON parse is satisfied.
    maestro_sudo_ensure || return 1  # strict route (TRDD-9MZQ4T7E)
    _api DELETE "/api/teams/${id}" "$body" 300  # cascade delete ~2 min (TRDD-ARY3NRFC)
}

# add-agent / remove-agent: there is no per-agent subroute. Read the team's
# current agentIds, edit the set, and PUT the whole array back.
_edit_membership() {
    local mode="$1" id="$2" agent="$3" password="$4"
    [ -z "$id" ] || [ -z "$agent" ] && { echo "Error: teamId and agentUUID required" >&2; return 1; }
    local team
    team="$(_api GET "/api/teams/${id}")" || return 1
    # Fail-fast: the response MUST be a JSON object. If jq cannot parse it (or it
    # is not an object), abort — do NOT fall back to an empty array, because on
    # `add` that would PUT agentIds=[<new>] and silently WIPE every existing
    # member (read-modify-write clobber). A genuinely member-less team is the
    # legitimate `.agentIds // []` case below; an unparseable body is not.
    if ! printf '%s' "$team" | jq -e 'type == "object"' >/dev/null 2>&1; then
        echo "Error: could not read team ${id} (unexpected response shape)" >&2
        return 1
    fi
    local current
    current="$(printf '%s' "$team" | jq -c '.agentIds // []' 2>/dev/null)"
    [ -z "$current" ] && current='[]'
    local next
    if [ "$mode" = "add" ]; then
        next="$(printf '%s' "$current" | jq -c --arg a "$agent" '(. + [$a]) | unique')"
    else
        next="$(printf '%s' "$current" | jq -c --arg a "$agent" 'map(select(. != $a))')"
    fi
    local body
    # TRDD-ZD9R8LEF: the password goes to jq on stdin (-Rs keeps every byte), never `--arg`, so it
    # stays off jq's argv, which is world-readable via ps.
    body="$(printf '%s' "$password" | jq -Rsc --argjson agents "$next" '
        . as $p | {agentIds: $agents}
        + (if $p != "" then {governancePassword: $p} else {} end)')"
    maestro_sudo_ensure || return 1  # strict route (TRDD-9MZQ4T7E)
    _api PUT "/api/teams/${id}" "$body"
}

cmd_add_agent() {
    local id="${1:-}" agent="${2:-}"; shift 2 2>/dev/null || true
    local password=""
    while [ $# -gt 0 ]; do
        case "$1" in
            --password) password="$2"; shift 2 ;;
            *) echo "Error: unknown flag for 'add-agent': $1" >&2; return 1 ;;
        esac
    done
    _edit_membership add "$id" "$agent" "$password"
}

cmd_remove_agent() {
    local id="${1:-}" agent="${2:-}"; shift 2 2>/dev/null || true
    local password=""
    while [ $# -gt 0 ]; do
        case "$1" in
            --password) password="$2"; shift 2 ;;
            *) echo "Error: unknown flag for 'remove-agent': $1" >&2; return 1 ;;
        esac
    done
    _edit_membership remove "$id" "$agent" "$password"
}

# kanban-config <teamId> --get | --set <columns-json> | --set-file <path>
# GET/PUT the team's kanban column configuration (COS #11 — the CLI face of the
# Configurable Kanban Columns feature). The PUT body is {columns:[{id,label,
# color[,icon]}, …]} — 1..20 strict items, validated server-side.
cmd_kanban_config() {
    local id="${1:-}"; shift || true
    [ -z "$id" ] && { echo "Error: teamId required" >&2; return 1; }
    local mode="" columns_json="" columns_file=""
    while [ $# -gt 0 ]; do
        case "$1" in
            --get)      mode="get"; shift ;;
            --set)      mode="set"; columns_json="$2"; shift 2 ;;
            --set-file) mode="set"; columns_file="$2"; shift 2 ;;
            *) echo "Error: unknown flag for 'kanban-config': $1" >&2; return 1 ;;
        esac
    done
    [ -z "$mode" ] && { echo "Error: kanban-config needs --get, --set <columns-json>, or --set-file <path>" >&2; return 1; }
    if [ "$mode" = "get" ]; then
        _api GET "/api/teams/${id}/kanban-config"
    else
        if [ -n "$columns_file" ]; then
            [ -f "$columns_file" ] || { echo "Error: file not found: $columns_file" >&2; return 1; }
            columns_json="$(cat "$columns_file")"
        fi
        [ -z "$columns_json" ] && { echo "Error: --set requires a JSON array of columns (or use --set-file)" >&2; return 1; }
        if ! printf '%s' "$columns_json" | jq -e 'type == "array"' >/dev/null 2>&1; then
            echo 'Error: columns must be a JSON array, e.g. [{"id":"todo","label":"To Do","color":"#888888"}]' >&2
            return 1
        fi
        local body
        body="$(jq -nc --argjson cols "$columns_json" '{columns: $cols}')"
        _api PUT "/api/teams/${id}/kanban-config" "$body"
    fi
}

# tasks <teamId> — list the team's kanban tasks (GET). #45: the AMAMA
# status-reporting skill needs team kanban statuses through a FROZEN CLI verb
# (the decoupling invariant) instead of a direct /api/teams/<id>/tasks call.
cmd_tasks() {
    local id="${1:-}"
    [ -z "$id" ] && { echo "Error: teamId required" >&2; return 1; }
    _api GET "/api/teams/${id}/tasks"
}

# stats — ALL-TEAMS aggregate counts (ai-maestro#64 residual 3).
#
# Takes NO teamId, deliberately. Per-team counts were always obtainable by
# aggregating `tasks <id>` client-side with jq; what had no CLI surface was the
# fleet-wide aggregate, which is one route call instead of N+1.
cmd_stats() { _api GET "/api/teams/stats"; }

# reassign-cos <teamId> <agentUUID> [--password P] — reassign the team's
# chief-of-staff via the dedicated route (POST /api/teams/<id>/chief-of-staff).
# ALIAS of the #64-canonical `update --cos <uuid>` (RIFM4UXN Option A). Both hit
# the same route; `update --cos` is the surface the CORE skills teach. Kept as a
# thin alias so existing callers keep working. --password is OPTIONAL — a MANAGER
# authenticates by AID (R32), the flag is the USER/UI path only. The team PUT
# deliberately STRIPS chiefOfStaffId, so moving the COS slot always goes here.
cmd_reassign_cos() {
    local id="${1:-}" agent="${2:-}"; shift 2 2>/dev/null || true
    [ -z "$id" ] || [ -z "$agent" ] && { echo "Error: teamId and the new COS agentUUID are required" >&2; return 1; }
    local password=""
    while [ $# -gt 0 ]; do
        case "$1" in
            --password) password="$2"; shift 2 ;;
            *) echo "Error: unknown flag for 'reassign-cos': $1" >&2; return 1 ;;
        esac
    done
    # RIFM4UXN Option A: --password is OPTIONAL. A MANAGER agent authenticates by
    # AID (AID_AUTH Bearer, sent by _api) and supplies NO governance password
    # (R32 — an agent never supplies the governance password). --password is only
    # the USER/UI convenience path; include it in the body only when given.
    local body
    if [ -n "$password" ]; then
        # TRDD-ZD9R8LEF: the password goes to jq on stdin (-Rs keeps every byte), never `--arg`, so it
        # stays off jq's argv, which is world-readable via ps.
        body="$(printf '%s' "$password" | jq -Rsc --arg a "$agent" '{agentId: $a, password: .}')"
    else
        body="$(jq -nc --arg a "$agent" '{agentId: $a}')"
    fi
    _api POST "/api/teams/${id}/chief-of-staff" "$body" 300  # COS plugin install (TRDD-ARY3NRFC)
}

case "${1:-help}" in
    list)         shift; cmd_list "$@" ;;
    show)         shift; cmd_show "$@" ;;
    create)       shift; cmd_create "$@" ;;
    update)       shift; cmd_update "$@" ;;
    delete)       shift; cmd_delete "$@" ;;
    add-agent)    shift; cmd_add_agent "$@" ;;
    remove-agent) shift; cmd_remove_agent "$@" ;;
    kanban-config) shift; cmd_kanban_config "$@" ;;
    tasks)        shift; cmd_tasks "$@" ;;
    stats)        shift; cmd_stats "$@" ;;
    reassign-cos) shift; cmd_reassign_cos "$@" ;;
    help|--help|-h) show_help ;;
    --version|-v) echo "aimaestro-teams.sh v1.2.0" ;;
    *) echo "Error: unknown command: $1" >&2; echo "" >&2; show_help; exit 1 ;;
esac
