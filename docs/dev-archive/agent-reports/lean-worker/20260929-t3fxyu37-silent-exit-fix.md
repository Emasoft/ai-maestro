# Silent exit 1 fix — scripts/agent-plugin.sh (ai-maestro#121)

`set -euo pipefail` (aimaestro-agent.sh:31) fires on a plain failing `output=$(…)` assignment; `exit_code=$?` on the next line never runs, so the real-error branch (print_error + echo "$output") is dead and failing verbs exit 1 with zero diagnostic output.

## The 3 edits (before → after, 3 lines → 2 lines each)

### Site 1 — cmd_plugin_install (now lines 181-184, with the one WHY comment)
Before:
```bash
    # Use run_claude_command to capture full error output
    local output exit_code
    output=$(run_claude_command "$agent_dir" plugin install "$plugin" --scope "$scope" 2>&1)
    exit_code=$?
```
After:
```bash
    # Use run_claude_command to capture full error output
    # `|| exit_code=$?` is load-bearing under set -e (aimaestro-agent.sh): a plain failing assignment kills the CLI before the error branch below can print the captured output — ai-maestro#121's silent exit 1.
    local output exit_code=0
    output=$(run_claude_command "$agent_dir" plugin install "$plugin" --scope "$scope" 2>&1) || exit_code=$?
```

### Site 2 — cmd_plugin_update (now lines 488-489)
Before:
```bash
    local output exit_code
    output=$(run_claude_command "$agent_dir" plugin update "$plugin" --scope "$scope" 2>&1)
    exit_code=$?
```
After:
```bash
    local output exit_code=0
    output=$(run_claude_command "$agent_dir" plugin update "$plugin" --scope "$scope" 2>&1) || exit_code=$?
```

### Site 3 — cmd_marketplace_add (now lines 1137-1138)
Before:
```bash
    # Use run_claude_command to capture full error output
    local output exit_code
    output=$(run_claude_command "$agent_dir" plugin marketplace add "$source" 2>&1)
    exit_code=$?
```
After:
```bash
    # Use run_claude_command to capture full error output
    local output exit_code=0
    output=$(run_claude_command "$agent_dir" plugin marketplace add "$source" 2>&1) || exit_code=$?
```

The separate `exit_code=$?` line was deleted per spec: the `||` form assigns the failing status itself, and the `=0` initializer covers the success path. Comment placed at the first site only (family duplication rule). Idiom matches aimaestro-teams.sh:77 / aimaestro-message.sh:184.

## Verification

| Check | Command | Result |
|---|---|---|
| 1. Syntax | `bash -n scripts/agent-plugin.sh` | SYNTAX-OK, exit 0 |
| 2. Minimal repro of the pattern | `bash -c 'set -euo pipefail; f(){ echo x >&2; return 7; }; demo(){ local output exit_code=0; output=$(f 2>&1) \|\| exit_code=$?; echo "reached: code=$exit_code out=$output"; }; demo'` | `reached: code=7 out=x`, exit 0 — errexit no longer kills the caller; the failure status is captured and the next statement runs |
| 3. shellcheck | `shellcheck scripts/agent-plugin.sh` | exit 0, zero findings (no new warnings, no SC2xxx) |
| 4. Sourced-function harness (partial) | `bash -c 'source scripts/agent-core.sh; source scripts/agent-helper.sh; source scripts/agent-plugin.sh; set -euo pipefail; cmd_marketplace_add "t3f-probe-agent" "github:nonexistent-org-xyz/nonexistent-repo-abc"'` | exit 1, stderr `Error: Agent not found: t3f-probe-agent` — resolve_agent failed first (t3f-probe-agent does not exist locally + curl error 28 reaching the API), so the run never reached run_claude_command |

Note on check 4: as anticipated in the task brief, the harness fails earlier at resolve_agent ("Agent not found") because AID_AUTH/API preflight precedes the marketplace call. The load-bearing verification is check 2 (the exact minimal-repro pattern specified in the brief), which proves the `|| exit_code=$?` form survives errexit and reaches the error-branch statements; the live AID_AUTH re-run is left to the orchestrator per the brief.

## Files touched
- `scripts/agent-plugin.sh` (3 sites)
- this report
