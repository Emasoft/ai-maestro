---
trdd-id: ZD9R8LEF
title: Bearer and session tokens still ride curl argv in the shared shell helpers
column: dev
status: tasked
created: 2026-10-17T04:15:21+0200
updated: 2026-10-17T05:47:08+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: none
scope: project
project-id: ai-maestro
assignee: main-agent@ai-maestro
mandate: true
mandated-by: none
approved: true
approval-judge: main-agent@ai-maestro
approval-datetime: 2026-10-17T04:15:21+0200
related: [X5MVYUTO]
implementation-commits: [956b10c34]
---

# Bearer and session tokens still ride curl argv in the shared shell helpers

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17
- DONE: increment 1 (956b10c34): every curl call in scripts/shell-helpers/common.sh goes through _aim_curl.
- NEXT ACTION: increment 2: move the direct auth-array splat sites in the other 16 scripts under scripts/ onto _aim_curl, propose first; then agent-helper.sh temp dir and trap (box 2), then teams _api onto _aim_curl (box 6), then the 12 amp/aid scripts that do not source common.sh.
- Box 1 open: the other 16 scripts, agent-helper.sh, teams _api, and the amp/aid scripts still put credentials on argv. Box 3 partial: the new cases run under /bin/bash 3.2 and PATH bash; the full script suite has not. Box 4 met for in-repo callers only (get_auth_header deletion scope is in Progress).
- Installed CLIs keep the old behaviour until reinstalled via install-agent-cli.sh.
- Split out: the pre-existing set -u hazard in api_query is TRDD-SWJRN12Z.

## Approval log

- 2026-10-17T04:15:21+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T05:43:49+0200 — column → dev. increment 1 landed (956b10c34); increments 2-5 remain

## Problem

Related: X5MVYUTO (plaintext key spill census, finding F2).
scripts/shell-helpers/common.sh get_auth_args emits -H "Authorization: Bearer <AID_AUTH>" or -H "Cookie: aim_session=<token>" as curl argv, readable via ps by any local user while curl runs. Per a worker count there are about 177 call sites, plus the amp-*.sh scripts.
scripts/agent-helper.sh was moved to a curl config file in a 0700 dir with an EXIT trap (58da6a513, regression fixed in c2680cd83); that design carries process-global state and trap surgery into every sourcing script.
Tier check 2026-10-17: get_auth_args is mentioned in 18 files under scripts/ (grep -rl, includes its definition) and in 0 of the cached plugin .sh files under ~/.claude/plugins/cache (control: 27 cached .sh files call curl); on this host the installed plugins reach these helpers only as CLIs (scan limited to .sh files in this host cache; uninstalled plugins and non-.sh callers not seen), so tier none holds while the CLIs stay unchanged. The 177 call-site figure is a worker count over this repo scripts/ only.


## Proposed fix

Replace the splat-the-array pattern with one wrapper (e.g. _aim_curl ARGS...) that feeds the auth headers to curl via -K <(printf ...) per call (no file, no global, no trap), as scripts/aimaestro-teams.sh _api now does.
Migrate agent-helper.sh and the common.sh callers to it; keep the CLI interfaces unchanged.
Out of scope: the --password CLI argument of aimaestro-teams.sh (owner decision, recorded on X5MVYUTO).

## Acceptance

- [ ] No script under scripts/ passes an Authorization, Cookie or X-Sudo-Token header on curl argv (fake-curl argv test across the helpers).
- [ ] agent-helper.sh no longer creates a temp dir or installs an EXIT trap for auth.
- [ ] Existing script tests pass under /bin/bash 3.2 and the bash on PATH.
- [ ] The sourced function API keeps working for in-repo callers during the migration, and every scripts/*.sh CLI keeps its arguments and output.
- [ ] The 4 call sites that redirect 2>/dev/null surface a CR/LF refusal (follow-up 1).
- [ ] teams _api goes through _aim_curl, so a failing renderer is refused there too (follow-up 2).
- [ ] The ratchet ceiling is neutered: one added splat in a non-common.sh script turns test (i) red (follow-up 3).
- [ ] Test (k) checks the teams guard runs before the first _api call, not only that the line exists (follow-up 4).
- [ ] One-line WHY pointers restored at the edited lookup_agent_by_* and api_query sites (follow-up 6).

## Progress

- 2026-10-17 increment 1 landed as 956b10c34: all 7 curl calls in scripts/shell-helpers/common.sh go through _aim_curl (credential rendered into a curl config, passed over -K <(printf ...)); fails closed on CR/LF in a credential and on an unbuildable or empty config; no implicit X-Sudo-Token. _curl_cfg_lines moved from aimaestro-teams.sh into common.sh; teams exits 2 if the sourced common.sh lacks it. Tests: tests/unit/cli-secrets-off-argv.test.ts 3 -> 16 cases, under /bin/bash 3.2 and PATH bash; every guard neutered red except the ceiling half of the ratchet (not neutered); two fail-closed neuters (N7a, N7b) reddened nothing until tests (l) and (m) were added.
- get_auth_header deleted: no caller found in the repo, the ~/.claude plugin cache, or the deployed ~/.local/share/aimaestro copy. NOT searched: other installed plugin versions, users' own scripts, third-party plugins sourcing the deployed common.sh.
- Ratchet ceiling 67 counts non-comment lines matching ${...auth...[@]} in scripts/*.sh except common.sh, a broader pattern than the earlier ~57 splat-site estimate; 67 is an upper bound on splat sites, not their count.
- Installed CLIs keep the old behaviour until reinstalled via install-agent-cli.sh; verify afterwards by the bare command name.
- Box 3 partial: the new cases run under /bin/bash 3.2 and PATH bash, but the full existing script test suite has not been run under /bin/bash 3.2.
- Follow-ups: (1) at the 4 sites that redirect 2>/dev/null (_init_self_host, lookup_agent_by_session, lookup_agent_by_directory, api_query) a CR/LF refusal message and any stderr from get_session_token's file read are lost and the caller prints its generic failure; (2) teams _api still renders its config inside <(...), so a FAILING renderer there is not guarded (a missing one is); (3) neuter the ratchet ceiling; (4) test (k) is static only: it checks the teams guard line exists, not that it runs before the first _api call; (5) split out as TRDD-SWJRN12Z; (6) restore one-line WHY pointers at the lookup_agent_by_* sites (SCEN-022 BUG-001 / #55) and the api_query site (its one-resolution-order note) whose comments the commit removed.
