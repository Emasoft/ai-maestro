#!/usr/bin/env bash
# =============================================================================
# AMP Kanban Create Task - Create a task on the team's kanban board
# =============================================================================
#
# Create a new task on the team kanban board via AI Maestro API.
# Resolves team ID from the agent's registration unless --team is provided.
#
# Usage:
#   amp-kanban-create-task.sh <title> [options]
#
# Examples:
#   amp-kanban-create-task.sh "Fix login bug"
#   amp-kanban-create-task.sh "Deploy v2" --assignee <agent-id> --labels "deploy,urgent"
#   amp-kanban-create-task.sh "Review PR #42" --team <team-id> --status ai_review
#
# =============================================================================

set -eo pipefail

# Pre-source: extract --id to set agent identity before helper resolves it
_amp_prev=""
for _amp_arg in "$@"; do
    if [ "$_amp_prev" = "--id" ]; then
        export CLAUDE_AGENT_ID="$_amp_arg"
        break
    fi
    _amp_prev="$_amp_arg"
done
unset _amp_prev _amp_arg

# Source helper functions
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/amp-helper.sh"

# Auth for the ai-maestro API (TRDD-17K0SHDQ probe finding, 2026-08-19): these CLIs sent NO
# Authorization header at all, so once the server dropped its localhost exemption every kanban
# verb 401'd for every agent. `get_auth_args` is the ONE resolution order every aimaestro-*
# CLI uses (AID_AUTH bearer for an agent, aim_session cookie for the human) — never inline a
# second copy. Expanded with the bash-3.2-safe empty-array idiom (TRDD-ARY3NRFC).
if [ -f "${SCRIPT_DIR}/shell-helpers/common.sh" ]; then
    source "${SCRIPT_DIR}/shell-helpers/common.sh"
elif [ -f "${HOME}/.local/share/aimaestro/shell-helpers/common.sh" ]; then
    source "${HOME}/.local/share/aimaestro/shell-helpers/common.sh"
else
    echo "Error: cannot locate shell-helpers/common.sh (needed for API auth)" >&2
    exit 2
fi
# TRDD-ZD9R8LEF: API calls below go through `_aim_curl` (credential rendered into a curl config over a pipe, body on stdin), never auth args or -d on curl argv.

# =============================================================================
# Arguments
# =============================================================================
TITLE=""
DESCRIPTION=""
ASSIGNEE=""
LABELS=""
TEAM_ID=""
STATUS=""
PRIORITY=""
TASK_TYPE=""
PARENT_TASK=""
NPT=""
EHT=""
SUPERSEDES=""
RELEVANT_RULES=""
SEVERITY=""
EFFORT=""
RELEASE_VIA=""
EXTERNAL_REF=""
# ai-maestro#53: accumulated across repeated --attachment flags, so it is built as JSON here
# rather than as a delimited string that would have to be re-parsed at body-build time.
ATTACHMENTS_JSON="[]"

show_help() {
    echo "Usage: amp-kanban-create-task.sh <title> [options]"
    echo ""
    echo "Create a new task on the team kanban board."
    echo ""
    echo "Arguments:"
    echo "  title                      Task title (subject)"
    echo ""
    echo "Options:"
    echo "  --description, -d TEXT     Task description"
    echo "  --assignee, -a AGENT_ID   Agent UUID to assign the task to"
    echo "  --labels, -l \"a,b,c\"      Comma-separated labels"
    echo "  --status, -s STATUS        Initial status — one of the 19 TRDD-v2 pipeline stages:"
    echo "                               backburner|approval|design|design_ai_review|design_human_review|"
    echo "                               todo|verify_assumptions|plan|dispatch|dev|testing|ai_review|"
    echo "                               human_review|complete|publish|published|deploy|live|live_auditing"
    echo "                             or an exception state: blocked|failed|superseded"
    echo "  --priority, -p NUMBER      Priority (numeric, higher = more urgent)"
    echo "  --task-type TYPE           Task type (e.g. bug, feature, chore, epic)"
    echo "  --parent TASK_ID           Parent task UUID (links a child to its epic/parent)"
    echo "  --npt \"id1,id2\"            Necessary Prerequisite Task UUIDs (comma-separated)"
    echo "  --eht \"id1,id2\"            Effects Handling Task UUIDs (comma-separated)"
    echo "  --supersedes \"id1,id2\"     Task UUIDs this task replaces (comma-separated)"
    echo "  --relevant-rules \"R25,G7\"  Rule citations, comma-separated. R<n>=GOVERNANCE-RULES, G<n>/S<n>=PRRD"
    echo "  --severity LEVEL           CRITICAL|HIGH|MEDIUM|LOW|NIT"
    echo "  --effort SIZE              S|M|L|XL"
    echo "  --release-via MODE         publish|deploy|none"
    echo "  --attachment \"URL|NAME|KIND\"  Attach a link/file. REPEATABLE (max 50)."
    echo "                             NAME and KIND are optional: \"https://…/pr/7\","
    echo "                             \"https://…/pr/7|Fix PR\", \"https://…/pr/7|Fix PR|pr\"."
    echo "  --external-ref REF         GitHub issue/PR URL or number"
    echo "  --team TEAM_ID             Team UUID (auto-detected from agent if omitted)"
    echo "  --id UUID                  Operate as this agent (UUID from config.json)"
    echo "  --help, -h                 Show this help"
    echo ""
    echo "Examples:"
    echo "  amp-kanban-create-task.sh \"Fix login bug\""
    echo "  amp-kanban-create-task.sh \"Deploy v2\" --assignee abc-123 --labels \"deploy,urgent\""
    echo "  amp-kanban-create-task.sh \"Review PR\" --team team-uuid --status ai_review"
    echo ""
    echo "  # Epic -> child-task tree (design-doc breakdown):"
    echo "  EPIC=\$(amp-kanban-create-task.sh \"Auth subsystem\" --task-type epic --team t1 | ...)"
    echo "  amp-kanban-create-task.sh \"Login endpoint\" --parent \"\$EPIC\" --task-type feature --team t1"
}

# Parse arguments
POSITIONAL=()
while [[ $# -gt 0 ]]; do
    case $1 in
        --description|-d)
            DESCRIPTION="$2"
            shift 2
            ;;
        --assignee|-a)
            ASSIGNEE="$2"
            shift 2
            ;;
        --labels|-l)
            LABELS="$2"
            shift 2
            ;;
        --status|-s)
            STATUS="$2"
            shift 2
            ;;
        --priority|-p)
            PRIORITY="$2"
            shift 2
            ;;
        --task-type)
            TASK_TYPE="$2"
            shift 2
            ;;
        --parent)
            PARENT_TASK="$2"
            shift 2
            ;;
        --npt)
            NPT="$2"
            shift 2
            ;;
        --eht)
            EHT="$2"
            shift 2
            ;;
        --supersedes)
            SUPERSEDES="$2"
            shift 2
            ;;
        --relevant-rules)
            RELEVANT_RULES="$2"
            shift 2
            ;;
        --severity)
            SEVERITY="$2"
            shift 2
            ;;
        --effort)
            EFFORT="$2"
            shift 2
            ;;
        --release-via)
            RELEASE_VIA="$2"
            shift 2
            ;;
        --external-ref)
            EXTERNAL_REF="$2"
            shift 2
            ;;
        # ai-maestro#53. The server has accepted `attachments` since TRDD-95d23f3b (the POST
        # route Zod-validates {url, name?, kind?}); only this flag was missing, so a caller had
        # to hand-build JSON and POST it directly — i.e. bypass the R23 frozen verb to use a
        # field the verb's own endpoint already supported.
        --attachment)
            IFS='|' read -r _att_url _att_name _att_kind <<< "$2"
            if [ -z "$_att_url" ]; then
                echo "Error: --attachment requires a URL (format: URL|NAME|KIND, NAME/KIND optional)" >&2
                exit 1
            fi
            ATTACHMENTS_JSON=$(printf '%s' "$ATTACHMENTS_JSON" | jq -c \
                --arg u "$_att_url" --arg n "${_att_name:-}" --arg k "${_att_kind:-}" \
                '. + [ {url: $u}
                       + (if $n != "" then {name: $n} else {} end)
                       + (if $k != "" then {kind: $k} else {} end) ]')
            # Fail here rather than on a server 400: the server caps the array at 50, and a
            # rejected POST after N flags does not say WHICH constraint the caller broke.
            if [ "$(printf '%s' "$ATTACHMENTS_JSON" | jq 'length')" -gt 50 ]; then
                echo "Error: at most 50 --attachment flags (the server rejects more)" >&2
                exit 1
            fi
            shift 2
            ;;
        --team)
            TEAM_ID="$2"
            shift 2
            ;;
        --id)
            shift 2  # Already handled in pre-source parsing
            ;;
        --help|-h)
            show_help
            exit 0
            ;;
        -*)
            echo "Unknown option: $1" >&2
            echo "Run 'amp-kanban-create-task.sh --help' for usage." >&2
            exit 1
            ;;
        *)
            POSITIONAL+=("$1")
            shift
            ;;
    esac
done

# Title is the first positional argument
if [ ${#POSITIONAL[@]} -lt 1 ]; then
    echo "Error: Missing required argument: title" >&2
    echo "" >&2
    show_help
    exit 1
fi
TITLE="${POSITIONAL[0]}"

API="${AIMAESTRO_API:-http://localhost:23000}"

# =============================================================================
# Resolve team ID from agent's registration if not provided
# =============================================================================
if [ -z "$TEAM_ID" ]; then
    # Try to get agent UUID from AMP config
    AGENT_UUID="${CLAUDE_AGENT_ID:-}"
    if [ -z "$AGENT_UUID" ] && [ -f "${AMP_CONFIG:-}" ]; then
        AGENT_UUID=$(jq -r '.agent.id // .id // empty' "$AMP_CONFIG" 2>/dev/null)
    fi

    if [ -n "$AGENT_UUID" ]; then
        TEAM_ID=$(_aim_curl -sf "$API/api/agents/$AGENT_UUID" 2>/dev/null | jq -r '.agent.teamId // empty' 2>/dev/null) || true
    fi

    if [ -z "$TEAM_ID" ]; then
        echo "Error: Could not determine team ID. Use --team <team-id> to specify." >&2
        exit 1
    fi
fi

# =============================================================================
# Build JSON request body using jq for proper escaping
# =============================================================================
BODY=$(jq -n --arg subject "$TITLE" '{subject: $subject}')

if [ -n "$DESCRIPTION" ]; then
    BODY=$(echo "$BODY" | jq --arg desc "$DESCRIPTION" '. + {description: $desc}')
fi

if [ -n "$ASSIGNEE" ]; then
    BODY=$(echo "$BODY" | jq --arg a "$ASSIGNEE" '. + {assigneeAgentId: $a}')
fi

if [ -n "$LABELS" ]; then
    # Convert comma-separated string to JSON array
    LABELS_JSON=$(echo "$LABELS" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; ""))')
    BODY=$(echo "$BODY" | jq --argjson labels "$LABELS_JSON" '. + {labels: $labels}')
fi

if [ -n "$STATUS" ]; then
    BODY=$(echo "$BODY" | jq --arg s "$STATUS" '. + {status: $s}')
fi

if [ -n "$PRIORITY" ]; then
    BODY=$(echo "$BODY" | jq --argjson p "$PRIORITY" '. + {priority: $p}')
fi

if [ -n "$TASK_TYPE" ]; then
    BODY=$(echo "$BODY" | jq --arg t "$TASK_TYPE" '. + {taskType: $t}')
fi

# TRDD-v2 relationship/classification passthroughs. The server task model + POST
# route already accept these (#1); they are added here as OPTIONAL flags so the
# epic->child tree is reachable through the R23 frozen verb WITHOUT changing any
# existing arg/output (additive only — existing callers are unaffected).
if [ -n "$PARENT_TASK" ]; then
    BODY=$(echo "$BODY" | jq --arg p "$PARENT_TASK" '. + {parentTask: $p}')
fi

if [ -n "$EXTERNAL_REF" ]; then
    BODY=$(echo "$BODY" | jq --arg r "$EXTERNAL_REF" '. + {externalRef: $r}')
fi

# Omitted entirely when no --attachment was given: the POST schema is `.strict()`, and sending
# an empty array would be a claim ("this task has no attachments") where saying nothing is the
# honest input. Same reason the flags above are all conditional.
if [ "$ATTACHMENTS_JSON" != "[]" ]; then
    BODY=$(echo "$BODY" | jq --argjson a "$ATTACHMENTS_JSON" '. + {attachments: $a}')
fi

if [ -n "$SEVERITY" ]; then
    BODY=$(echo "$BODY" | jq --arg s "$SEVERITY" '. + {severity: $s}')
fi

if [ -n "$EFFORT" ]; then
    BODY=$(echo "$BODY" | jq --arg e "$EFFORT" '. + {effort: $e}')
fi

if [ -n "$RELEASE_VIA" ]; then
    BODY=$(echo "$BODY" | jq --arg rv "$RELEASE_VIA" '. + {releaseVia: $rv}')
fi

# Comma-separated ID/string lists → JSON arrays (trim surrounding whitespace per item)
if [ -n "$NPT" ]; then
    NPT_JSON=$(echo "$NPT" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; ""))')
    BODY=$(echo "$BODY" | jq --argjson npt "$NPT_JSON" '. + {npt: $npt}')
fi

if [ -n "$EHT" ]; then
    EHT_JSON=$(echo "$EHT" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; ""))')
    BODY=$(echo "$BODY" | jq --argjson eht "$EHT_JSON" '. + {eht: $eht}')
fi

if [ -n "$SUPERSEDES" ]; then
    SUPERSEDES_JSON=$(echo "$SUPERSEDES" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; ""))')
    BODY=$(echo "$BODY" | jq --argjson sup "$SUPERSEDES_JSON" '. + {supersedes: $sup}')
fi

if [ -n "$RELEVANT_RULES" ]; then
    RR_JSON=$(echo "$RELEVANT_RULES" | jq -R 'split(",") | map(gsub("^\\s+|\\s+$"; ""))')
    BODY=$(echo "$BODY" | jq --argjson rr "$RR_JSON" '. + {relevantRules: $rr}')
fi

# =============================================================================
# Create the task
# =============================================================================
# `|| true` is LOAD-BEARING (TRDD-2U56TLBX). Under `set -e` an assignment whose command
# substitution fails takes the script down with that command's exit status, so an unreachable
# server (curl exit 7) killed it HERE and the "❌ Failed to create task" branch below never
# ran — a bare exit 7 with no diagnostic, for a task that was never created. curl still
# writes `000` through `-w`. Guard only: the branch already ends in `exit 1`.
RESPONSE=$(printf '%s' "$BODY" | _aim_curl -s -w "\n%{http_code}" --connect-timeout 5 --max-time 15 \
    -X POST "$API/api/teams/$TEAM_ID/tasks" \
    -H "Content-Type: application/json" \
    --data-binary @-) || true

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
RESP_BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "201" ]; then
    TASK_ID=$(echo "$RESP_BODY" | jq -r '.task.id // .id // "unknown"')
    TASK_STATUS=$(echo "$RESP_BODY" | jq -r '.task.status // .status // "backburner"')

    echo "✅ Task created"
    echo ""
    echo "  Team:     ${TEAM_ID}"
    echo "  Task ID:  ${TASK_ID}"
    echo "  Subject:  ${TITLE}"
    echo "  Status:   ${TASK_STATUS}"
    [ -n "$ASSIGNEE" ] && echo "  Assignee: ${ASSIGNEE}"
    [ -n "$LABELS" ] && echo "  Labels:   ${LABELS}"
    [ -n "$PARENT_TASK" ] && echo "  Parent:   ${PARENT_TASK}"

    # Send assignment notification if assignee specified
    if [ -n "$ASSIGNEE" ]; then
        "$SCRIPT_DIR/amp-send.sh" "$ASSIGNEE" "Task Assignment" "New task: ${TITLE} (${TASK_ID})" --priority high 2>/dev/null || true
    fi
else
    echo "❌ Failed to create task (HTTP ${HTTP_CODE})" >&2
    ERROR_MSG=$(echo "$RESP_BODY" | jq -r '.error // "Unknown error"' 2>/dev/null)
    if [ -n "$ERROR_MSG" ] && [ "$ERROR_MSG" != "null" ]; then
        echo "   Error: ${ERROR_MSG}" >&2
    fi
    exit 1
fi
