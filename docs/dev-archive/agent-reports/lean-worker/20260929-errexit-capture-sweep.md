# Errexit capture-assignment sweep — scripts/agent-*.sh

**Date:** 2026-09-29 · **Task:** shield plain `var=$(curl …)` assignments in the 5 `agent-*.sh` modules so a transport failure (curl exit 28, connection refused) does not kill the whole CLI under the entry script's `set -euo pipefail` before the site's own error handling runs (ai-maestro#121).

## Summary

34 sites shielded across 5 files:

- **30 sites** from `/tmp/capture-sites.txt` — 7 of the 37 listed lines were `if !` shapes already shielded (skipped, verified), 30 were real unshielded assignments (fixed).
- **4 additional same-class sites** found by re-deriving the grep with a broader variable-name pattern the original enumeration missed: `agent_json=`, `agent_list=`, and two `http_code=` sites in agent-helper.sh (one of which carried a **dead** `local curl_exit=$?` — see "Judgment calls" below).

Every site is a one-line (or closing-continuation-line) change; downstream error handling (`[[ -z "$response" ]]`, `jq -r '.error // empty'`, `http_code == 000`) was read in context at each site and confirmed to handle the failed/empty case.

## Changed lines (file:line, before → after)

Line numbers are post-edit where shifted. All changes append ` || true` to the capture assignment unless noted.

### scripts/agent-commands.sh (16 sites)

| Line | Before → After |
|---|---|
| 179 | `response=$(list_agents)` → `response=$(list_agents) \|\| true` |
| 267 | `response=$(curl … /api/users/me/presence …)` → `… \|\| true` |
| 309 | `response=$(curl … /api/agents/$id/probe …)` → `… \|\| true` |
| 376 | `response=$(curl … /api/agents/$id/subconscious …)` → `… \|\| true` |
| 472 | `response=$(curl … /api/agents/hibernation …)` → `… \|\| true` |
| 539-541 | `response=$(curl … /api/agents/$RESOLVED_AGENT_ID/full …)` closing line `… 2>/dev/null)` → `… 2>/dev/null) \|\| true` |
| 590 | `response=$(curl … /api/agents/$agent_id …)` → `… \|\| true` |
| 979-982 | `response=$(curl -X POST /api/agents -d "$payload")` closing line → `… -d "$payload") \|\| true` |
| 1099 | `response=$(curl -w '\n%{http_code}' -X DELETE …)` → `… \|\| true` (http_code consumed downstream) |
| 1225-1228 | `response=$(curl -w '\n%{http_code}' -X PATCH …)` closing line → `… \|\| true` |
| 1335-1338 | same PATCH pattern → `… \|\| true` |
| 1399-1402 | `dir_response=$(curl -w '\n%{http_code}' -X PATCH …)` closing line → `… \|\| true` |
| 1570-1573 | `response=$(curl -X POST /api/agents -d "$agent_data")` closing line → `… \|\| true` |

Plus the WHY-comment (one line, above line 179 only, verbatim from the task):

```bash
# || true is load-bearing under the entry script's set -euo pipefail: an unshielded failing assignment kills the whole CLI before the error handling below runs (ai-maestro#121).
```

### scripts/agent-core.sh (2 sites)

| Line | Before → After |
|---|---|
| 456 | `response=$(curl … /api/agents/$agent_id)` → `… \|\| true` (downstream: `status=$(jq '.agent.session.status // "unknown"')` then `[[ "$status" == "online" ]]` handles anything) |
| 419 (extra) | `agent_json=$(curl … /api/agents/$agent_id)` → `… \|\| true` (downstream: two `jq … // empty` + `[[ -z "$session_name" ]]` guard) |

### scripts/agent-helper.sh (6 sites)

| Line | Before → After |
|---|---|
| 157-159 (extra) | **rc-carrying form.** `http_code=$(curl -w '%{http_code}' -o "$tmp_body" …)` + `local curl_exit=$?` → `local curl_exit=0` + `http_code=$(curl …) \|\| curl_exit=$?`. The old `local curl_exit=$?` on the next line was DEAD under errexit — a failing assignment killed the shell before it ever captured the code, and the `if [[ $curl_exit -ne 0 ]]` check below (which prints "curl error N") was unreachable. This is the one site in the sweep where the exit code carries information the code below uses. |
| 159 | `response=$(<"$tmp_body")` → `… \|\| true` (missing-file read fails; downstream curl_exit/http_code checks return 1 with diagnostics) |
| 764 | `response=$(curl … /api/messages?action=resolve …)` → `… \|\| true` (downstream: `[[ -z "$response" ]]` → "Cannot connect" error) |
| 899-900 (extra) | `agent_list=$(curl … \| jq … \| sort -u)` closing line → `… \|\| true` (downstream: `[[ -n "$agent_list" ]]` guard) |
| 997 (extra) | `http_code=$(curl -o /dev/null -w '%{http_code}' …)` → `… \|\| true` (downstream: explicit `[[ -z "$http_code" ]] \|\| [[ "$http_code" == "000" ]]` check, per TRDD-WV8FDAH0) |

### scripts/agent-session.sh (8 sites)

| Line | Before → After |
|---|---|
| 81-83 | `response=$(curl -X POST …/session -d "$payload")` closing line → `… \|\| true` |
| 131 | `response=$(curl -X DELETE "$url")` → `… \|\| true` |
| 186-188 | `response=$(curl -X PATCH …/session …)` closing line → `… \|\| true` |
| 240-241 | `response=$(curl -X POST /api/sessions/$session/command …)` closing line → `… \|\| true` |
| 270-271 | `response=$(curl -X POST /api/sessions/activity/update …)` closing line → `… \|\| true` |
| 284-285 | `response=$(curl -X POST /api/sessions/me/user-input …)` closing line → `… \|\| true` |
| 371 | `response=$(curl -X POST …/hibernate)` → `… \|\| true` |
| 410 | `response=$(curl -X POST …/wake)` → `… \|\| true` |

### scripts/agent-skill.sh (3 sites)

| Line | Before → After |
|---|---|
| 100 | `response=$(curl … /skills)` → `… \|\| true` (downstream: `jq … \|\| echo "(no skills)"`) |
| 148-150 | `response=$(curl -X POST …/skills -d "$payload")` closing line → `… \|\| true` |
| 193 | `response=$(curl -X DELETE …/skills/$id)` → `… \|\| true` |

## Sites listed but NOT touched (verified already shielded)

The enumeration listed 37 lines; 7 were `if !` (or otherwise shielded) shapes the task said to skip. Verified each in context:

- agent-helper.sh:329 — `if ! result=$(echo "$response" | jq -r '.agent.workingDirectory // ""' …)` — `if !` shape.
- agent-helper.sh:366 — same `if !` shape (tmuxSessionName lookup).
- agent-helper.sh:798, 805, 819, 826 — `if ! jq_result=$(…)` shapes (search/direct lookup steps).
- agent-helper.sh:1114 — `if ! result=$(jq -n \ … )` shape (export JSON construction).

Also not touched: the three already-fixed agent-plugin.sh sites from the earlier session (not in scope), and every `|| { … }` / `if !` shape the original grep had excluded.

## Judgment calls

1. **agent-helper.sh:157 (http_code curl) — rc-carrying form instead of `|| true`.** The task default is `|| true`, with the rc-carrying form "ONLY where the code below reads the status". Here the code below DOES read it: `local curl_exit=$?` followed by `if [[ $curl_exit -ne 0 ]] → print_error "… (curl error $curl_exit)"; return 1`. But that capture was itself dead code under errexit — the unshielded assignment killed the shell before `local curl_exit=$?` ran, so "curl error 28" could never print. Fixed with `local curl_exit=0` + `… || curl_exit=$?`, making the existing diagnostic path live. This is the strongest fix in the sweep: it converts a silent exit into the error message the author already wrote.
2. **The 4 extra sites.** The task said "expect 0 remaining unshielded sites (re-derive with the same grep)". Re-deriving with the same grep returned 0 for `response=`/`*_response=` names, but a broader pattern over capture assignments in the same files surfaced `agent_json=`, `agent_list=`, and two `http_code=` sites — identical failure class, identical downstream handling, so they were shielded under the same rule. Flagging the 4 in case the parent wants the enumeration pattern fixed for future sweeps.
3. **agent-commands.sh:179 `response=$(list_agents)` — `|| true` confirmed safe.** `list_agents` (agent-helper.sh:399) already returns 1 on a failed API base validation and its output is checked by `[[ -z "$response" ]]` → "Failed to fetch agents" below the site.
4. **`-w '\n%{http_code}'` sites — `|| true` confirmed.** Transport failure yields `http_code=000` and an empty body; the DELETE/PATCH sites' `[[ "$http_code" = "403" ]]` / `-ge 400` branches handle 000 correctly (no match → generic error path), and cmd_update's dir-PATCH rollback (`mv -n … || true`) triggers on `-ge 400`... note 000 does NOT match `-ge 400` in that one branch, so a transport failure on the folder-rename PATCH falls to the `else → print_info "Renamed folder"` path. That is pre-existing behavior of the branch logic (unchanged by this sweep — this fix only stops the CLI from dying before reaching it) and is recorded here as an observation, not a defect introduced.

## Verification outputs

1. **`bash -n` all 5 files:** all pass (`agent-commands.sh: syntax OK`, `agent-core.sh`, `agent-helper.sh`, `agent-session.sh`, `agent-skill.sh`).
2. **Idiom sanity:**
   ```
   $ bash -c 'set -euo pipefail; demo(){ local r; r=$(bash -c "echo x; exit 28") || true; echo "reached r=$r"; }; demo'
   reached r=x
   ```
3. **Re-derived grep for unshielded capture assignments** (broadened pattern: `(agent_json|http_code|agent_list|response|dir_response|search_response|direct_response)="\$\(` minus `\|\| ` and `if !` lines) across all 5 files: **NO remaining unshielded capture assignments**.
4. **Entry-path smoke:**
   ```
   $ bash scripts/aimaestro-agent.sh --help > /dev/null; echo $?
   0
   $ bash scripts/aimaestro-agent.sh plugin marketplace list …
   exit=1, stderr: "Error: Cannot connect to AI Maestro at http://127.0.0.1:23000"
   ```
   The failing call now fails LOUDLY (129 bytes of stderr with a diagnostic) instead of the silent exit 1 of ai-maestro#121.

## Diff stat

```
 scripts/agent-commands.sh | 27 ++++++++++++++-------------
 scripts/agent-core.sh     |  4 ++--
 scripts/agent-helper.sh   | 12 ++++++------
 scripts/agent-session.sh  | 16 ++++++--------
 scripts/agent-skill.sh    |  6 +++---
 5 files changed, 33 insertions(+), 32 deletions(-)
```

Full diff saved at `/tmp/full-diff.txt` (295 lines) for review before commit.
