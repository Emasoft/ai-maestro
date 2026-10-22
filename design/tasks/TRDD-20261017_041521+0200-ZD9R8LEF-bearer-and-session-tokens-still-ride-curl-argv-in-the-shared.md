---
trdd-id: ZD9R8LEF
title: Bearer and session tokens still ride curl argv in the shared shell helpers
column: blocked
status: tasked
created: 2026-10-17T04:15:21+0200
updated: 2026-10-22T20:27:49+0200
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
related: [X5MVYUTO, SWJRN12Z]
implementation-commits: [956b10c34, 944da2a7c, 3e1dc1a3f, 706256ac1, 82bcbea9e, e29b08f05, 1e5dd1b0f, e14e88c86, 56eca446f, b4a1844ac, a4ad601bb, f8670217b, 37e98959e, 3d3d7cc4a]
unblock-when: [trdd:RBIN12ZM]
review-after: 
pre-block-column: dev
blocked-by: [RBIN12ZM]
blocker-probe: sh -c 'for id in RBIN12ZM; do f=$(find design -iname "*${id}*.md" 2>/dev/null | head -1); c=$(grep -m1 -h "^column:" "$f" 2>/dev/null); echo "$id $c"; done | grep -qviE "column:[[:space:]](published|complete|live|failed|superseded|cancelled|refused)\$" && echo NOT-ALL-TERMINAL || echo ALL-TERMINAL'
blocker-holds-if: not-match:^ALL-TERMINAL$
eht: [Q27ZUJQ3]
---

# Bearer and session tokens still ride curl argv in the shared shell helpers

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-17
- DONE (details in implementation-commits and their commit messages): 1 (956b10c34) common.sh curl calls via _aim_curl; 2 (944da2a7c, 3e1dc1a3f) _aim_curl --sudo and 16 scripts off argv; 3 (706256ac1, 82bcbea9e) probe sudo token off argv; 4A (e29b08f05) teams _api via _aim_curl (box 6); 4B (1e5dd1b0f, e14e88c86) runtime guard check incl. the real list dispatch (box 8); 5a (56eca446f) agent-helper refuses a CR/LF bearer before writing its config (box 11; never written, by code reading). Gap: the worker read all 28 _build_auth_args call sites as ignoring its status (second-hand; one site, _api_request, probed with a fake curl): a refused bearer is not written, but the request still goes out with no credential (a 401 from the middleware is expected, inferred, not run against a server). Fixing it is its own box; fold into 5b unless 5b stays blocked long. Behaviour changes so far: CR/LF credentials, a missing renderer and an empty render are refused before curl runs (probe's sudo token, teams _api, _aim_curl callers); agent-helper refuses to write a CR/LF bearer, but its callers still send the request with no credential. Box 5 (a4ad601bb): four common.sh sites no longer hide _aim_curl's stderr; no new stderr measured for a refused connection only (other curl failures rely on curl -s suppressing its own text, documented, not measured); a cli-session path that is a readable directory may now print tr's error (inferred); _init_self_host may print the refusal at least once per CLI run (again at the call itself). Box 10 (37e98959e): five governance jq sites take the password on stdin; the trailing-newline case is pinned for request/approve/reject only (invalidate-password reads with read -rs, which cannot carry one); empty -Rs input binding "" was measured on jq-1.8.2 on this host only; invalid UTF-8 not measured. Box 3 run (worker, 2026-10-17): 28 script-test files, 377 tests pass under the PATH bash; the 20 files that call plain bash pass with bash resolved to /bin/bash 3.2.57 (164 tests); tests/shell/aimaestro-resolve-agent-id.test.sh 9/9 under both. Box 3 stays open: the worker did not confirm that each of those 20 files inherits the PATH override. Teams jq (3d3d7cc4a): create, delete, membership and reassign-cos take the password on stdin; orchestrator rerun 7 teams test files, 137/137; script sweep for --arg password: 0. Still on argv: governance --arg c (one-time confirmation code) and each script's own --password (owner decision). Box 12 measured (report 20261017_111321+0200-measure-box12.md): every strict verb in the 8 sudo scripts already calls maestro_sudo_ensure first and no read does; a token sent on a non-strict route is ignored, not consumed (lib/sudo-guard.ts:66-75, read not run), so box 12 is least-exposure only; recommended mechanism: a one-shot _AIM_SUDO_NEXT set by maestro_sudo_ensure, plus a static check of strict verbs against security-registry.json; test (s) pins the token on 7 reads and must flip. Box 3 closed (worker, read-only, 20261017_111505+0200-box3-close.md): 23 bash-spawning test files found from code; 20 call plain bash and all keep the inherited PATH (static read), 3 hardcode the shell; under a PATH-first bash -> /bin/bash 3.2.57 all 23 files / 260 tests pass; earlier PATH-bash run 377 pass; tests/shell 9/9 under both.
- STILL ON ARGV: the governance password on aimaestro-governance.sh's own argv (--password; owner decision, as for teams) and on jq's argv (--arg password, box below); the 12 amp/aid scripts that do not source common.sh (count carried over from a worker, not re-measured).
- NOT LEAKING (measured 2026-10-17): the 33 agent-*.sh lines (array filled by _build_auth_args = -K <file path>); they are the 33 left under the ratchet ceiling (teams _api left the count in increment 4A, e29b08f05). Correction: until increment 3, one of the 33, agent-commands.sh:317 (probe), DID leak, because it also splatted sudo_args (the sudo token) onto argv; the earlier claim that all 33 were non-leaking was false. Box 3 partial: the new cases run under /bin/bash 3.2 and PATH bash; the full script suite has not. Box 4 met for in-repo callers only (get_auth_header deletion scope is in Progress).
- NEXT ACTION: increment 5b (agent family onto _aim_curl, delete the temp dir and EXIT trap, box 2) is BLOCKED on an owner decision: may the agent CLI send a human session cookie? Reasons it matters: the janitor daemon runs aimaestro-agent.sh list and session command with no AID_AUTH and this host has a cli-session file, so a plain migration would likely make that unattended daemon act with the human credential (inferred from janitor code plus the file's presence; the daemon env and the token validity were not checked); resolve host:agent would also send the cookie to a remote host. Bearer-only => build a --bearer-only mode in _aim_curl; cookie allowed => no flag. 5b must also make the 28 call sites stop on a failed credential build. Separate exposure: resolve host:agent already sends the agent bearer to the remote host. Box 1 (in-repo scripts/**/*.sh, literal-header and array patterns): only the amp/aid scripts remain, waiting on the owner canonical-copy decision; out of scope: tailscale-skill ts_common.sh:74 (a Tailscale key) and test-amp-*.sh. aimaestro-groups.sh and aimaestro-session.sh _api: read in full, already on _aim_curl --sudo (not driven by a test). The comment at agent-helper.sh:245-249 mis-cites TRDD-39OPYXQ9.
- Installed CLIs keep the old behaviour until reinstalled via install-agent-cli.sh (yarn scripts:drift reports it); verify by the bare command name. The pre-existing api_query set -u hazard is TRDD-SWJRN12Z.

## Approval log

- 2026-10-17T04:15:21+0200 — MANDATE issued by main-agent@ai-maestro (min-approval-requirement: none). Pre-approved: issuer authority >= required approver. No approval request was sent.
- 2026-10-17T05:43:49+0200 — column → dev. increment 1 landed (956b10c34); increments 2-5 remain
- 2026-10-17T11:19:39+0200 — column → blocked. increment 5b and the amp/aid box wait on two owner decisions (session cookie; canonical amp/aid copy), see unblock-when; box 12 recorded as designed, not built (least-exposure only, per advisor)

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
- [x] Existing script tests pass under /bin/bash 3.2 and the bash on PATH.
- [ ] The sourced function API keeps working for in-repo callers during the migration, and every scripts/*.sh CLI keeps its arguments and output.
- [x] The 4 call sites that redirect 2>/dev/null surface a CR/LF refusal (follow-up 1).
- [x] teams _api goes through _aim_curl, so a failing renderer is refused there too (follow-up 2).
- [x] The ratchet ceiling is neutered: one added splat in a non-common.sh script turns test (i) red (follow-up 3). Done 2026-10-17 (neuter B4, worker report).
- [x] Test (k) checks the teams guard runs before the first _api call, not only that the line exists (follow-up 4).
- [x] One-line WHY pointers restored at the edited lookup_agent_by_* and api_query sites (follow-up 6).
- [x] aimaestro-governance.sh passes the governance password to jq without --arg (env or stdin), so it is not on jq's argv.
- [x] agent-helper.sh:240 escapes or refuses \, " and CR/LF in the token it writes into its curl config (config-line injection).
- [ ] Sudo token sent only on calls that need it, not on reads (today every _api call in the 7 sudo scripts attaches it; test (s) pins that as current behaviour and must be changed with the fix).
- [x] A sudo token containing a bare CR (no LF) is refused by _aim_curl, with a test and a neuter (today (q) covers LF only; the bearer case (e) covers both).
- [ ] Every agent-family call site stops before curl when the credential cannot be built: a test drives _api_request with a refused bearer (refusal message, non-zero status, zero curl calls), AND a static check shows no _build_auth_args call in scripts/agent-*.sh ignores its status (or 5b removes _build_auth_args, the ratchet reaches 0, and no _aim_curl call masks its status with || true).
- [x] aimaestro-teams.sh passes the password to jq without --arg at lines 226, 316, 351 and 456 (same pattern box 10 fixed in governance), with a byte-identical body test and a neuter per site.

## Progress

- 2026-10-17 increment 1 landed as 956b10c34: all 7 curl calls in scripts/shell-helpers/common.sh go through _aim_curl (credential rendered into a curl config, passed over -K <(printf ...)); fails closed on CR/LF in a credential and on an unbuildable or empty config; no implicit X-Sudo-Token. _curl_cfg_lines moved from aimaestro-teams.sh into common.sh; teams exits 2 if the sourced common.sh lacks it. Tests: tests/unit/cli-secrets-off-argv.test.ts 3 -> 16 cases, under /bin/bash 3.2 and PATH bash; every guard neutered red except the ceiling half of the ratchet (not neutered); two fail-closed neuters (N7a, N7b) reddened nothing until tests (l) and (m) were added.
- get_auth_header deleted: no caller found in the repo, the ~/.claude plugin cache, or the deployed ~/.local/share/aimaestro copy. NOT searched: other installed plugin versions, users' own scripts, third-party plugins sourcing the deployed common.sh.
- Ratchet ceiling 67 counts non-comment lines matching ${...auth...[@]} in scripts/*.sh except common.sh, a broader pattern than the earlier ~57 splat-site estimate; 67 is an upper bound on splat sites, not their count.
- Installed CLIs keep the old behaviour until reinstalled via install-agent-cli.sh; verify afterwards by the bare command name.
- Box 3 partial: the new cases run under /bin/bash 3.2 and PATH bash, but the full existing script test suite has not been run under /bin/bash 3.2.
- Follow-ups: (1) at the 4 sites that redirect 2>/dev/null (_init_self_host, lookup_agent_by_session, lookup_agent_by_directory, api_query) a CR/LF refusal message and any stderr from get_session_token's file read are lost and the caller prints its generic failure; (2) teams _api still renders its config inside <(...), so a FAILING renderer there is not guarded (a missing one is); (3) neuter the ratchet ceiling; (4) test (k) is static only: it checks the teams guard line exists, not that it runs before the first _api call; (5) split out as TRDD-SWJRN12Z; (6) restore one-line WHY pointers at the lookup_agent_by_* sites (SCEN-022 BUG-001 / #55) and the api_query site (its one-resolution-order note) whose comments the commit removed.
- 2026-10-17 increment 2: 944da2a7c adds _aim_curl --sudo (tests (n)-(r); neuters S1-S5 red per worker; P and Q re-run 2026-10-17 and verified by the orchestrator from the run output: P reddened only (p), Q only (q); restore verified (git diff 0, cmp identical)). 3e1dc1a3f migrates 16 scripts (tests (s),(s2),(t),(u),(u2), amp-kanban-cli-auth rewritten with fixed per-script site counts; neuters B1-B5 red per worker report, not re-run). Ceiling 67 -> 35.
- Coverage: 7 sudo CLIs are driven against a fake curl ((s), (t) for 3 body sites); 9 scripts are covered only statically (aimaestro-message, -portfolio, -statusline, the 2 hook GETs, and all 6 amp-kanban scripts, which refuse to run without an AMP identity).
- || true sites that turn a refusal into empty output: hook cmd_check_messages prints 0 unread on a failed fetch (pre-existing); amp-kanban main calls branch on HTTP_CODE string equality, so empty output takes the failure branch (checked); amp-kanban team-id lookups fall through to the existing no-team path.
- tests/shell/aimaestro-resolve-agent-id.test.sh is not run by yarn test; run by hand 2026-10-17 under /bin/bash and PATH bash, 9/9.
- trdd-doctor.test.ts fails on a live-corpus finding (MANDATE-FORGED on 41M8XTVK); inferred unrelated (it lints design/, no script involved), not shown failing on the pre-change commit.
