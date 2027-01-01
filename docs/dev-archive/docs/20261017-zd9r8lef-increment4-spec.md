# TRDD-ZD9R8LEF increment 4, PART A — worker spec (teams _api onto _aim_curl)

Card: design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-*.md. Measurement (read first):
reports/trdd-zd9r8lef/20261017_093855+0200-measure-increment4.md. Review findings are folded in below.

## Change — scripts/aimaestro-teams.sh only
1. `_api` (~65-90): delete the local auth_args / sudo_args arrays and the get_auth_args call. Both curl calls
   become `_aim_curl --sudo -s -w $'\n%{http_code}' --max-time "$max_time" -X "$method" ...` with every other
   argument kept exactly (body call: `printf '%s' "$body" | _aim_curl --sudo ... -H "Content-Type: application/json" --data-binary @- "${base}${path}"`).
   Credentials sent are unchanged: _aim_curl uses the same get_auth_args, and --sudo attaches the token exactly
   when AIMAESTRO_SUDO_TOKEN is set (as today). tests/unit/maestro-sudo-gate.test.ts T4 pins that.
2. The generic failure message: `_aim_curl` prints its own `Error:` line on refusal and returns 1, same as curl
   exit 1. Do NOT add a new return code to _aim_curl. Reword teams' message from
   "failed (network, curl exit ${rc})" to "failed (curl error or auth-config refusal, exit ${rc})". Keep rc 28 → 124 as is.
   grep tests/ for the old "(network, curl exit" text and update any assertion on it.
3. Line ~50 guard: `declare -F _aim_curl` instead of `declare -F _curl_cfg_lines`, same message and exit 2. Update
   its WHY comment (teams now calls _aim_curl, which renders the config BEFORE curl and refuses on failure, so a
   failing renderer can no longer send an unauthenticated request).
4. Behaviour change to state in your report: a CR/LF in the bearer, cookie or sudo token is now refused in teams
   (today it split the curl config, measured rc=0).

## Tests — tests/unit/cli-secrets-off-argv.test.ts
- The existing teams case (X5MVYUTO describe) must pass unchanged in intent.
- New case (aa): failing renderer refused. Copy aimaestro-teams.sh into a temp tree with its own
  shell-helpers/common.sh = the real one plus an appended redefinition `_curl_cfg_lines() { return 1; }`
  (or one printing nothing). AID_AUTH set. Run `teams list` (or source + `_api GET /api/teams`) with the shared
  fake curl. Assert: non-zero exit, stderr has "could not build the curl auth config", ZERO curl calls recorded.
- New case (ab): LF in AID_AUTH refused in teams: stderr has "auth credential contains a newline", zero curl calls.
- Both under SHELLS. Neuter each: (aa) restore the old `-K <(_curl_cfg_lines ...)` form → must go red on the
  zero-calls assertion; (ab) same restore → red. Record exact failing assertions; restore via backup + cmp.
- Do NOT change test (k) in this part (Part B, later).
- Ratchet: re-count with the test; set OTHER_SCRIPTS_CEILING to the measured count (expected 33) and rewrite its
  comment: the 2 teams lines moved onto _aim_curl for box 6 (failing renderer refused), not to shrink the number;
  the remaining 33 are the agent-*.sh family.

## Checks
`bash scripts/with-node.sh npx vitest run tests/unit/cli-secrets-off-argv.test.ts tests/unit/maestro-sudo-gate.test.ts tests/unit/teams-cli-timeout-classification.test.ts`
plus every other test file that runs aimaestro-teams.sh (grep tests/ for "aimaestro-teams.sh"; run them all; report
file count vs the number you passed). `/bin/bash -n scripts/aimaestro-teams.sh`. tsc --noEmit and eslint . --quiet
via `bash scripts/with-node.sh npx ...`. Do NOT edit the card. Do NOT commit.
