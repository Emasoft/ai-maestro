---
trdd-id: ZD9R8LEF
title: Bearer and session tokens still ride curl argv in the shared shell helpers
column: todo
status: tasked
created: 2026-10-17T04:15:21+0200
updated: 2026-10-17T04:18:39+0200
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
---

# Bearer and session tokens still ride curl argv in the shared shell helpers

## Approval log

- 2026-10-17T04:15:21+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.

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
