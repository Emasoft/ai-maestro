# TRDD-ZD9R8LEF increment 3 — worker spec (sudo token off curl argv in `probe`)

Owning card: design/tasks/TRDD-20261017_041521+0200-ZD9R8LEF-bearer-and-session-tokens-still-ride-curl-argv-in-the-shared.md
Measurement: reports/trdd-zd9r8lef/20261017_092107+0200-measure-increment3.md (read it first).

## The defect (measured)
scripts/agent-commands.sh:313-317 (cmd_probe) builds `sudo_args=(-H "X-Sudo-Token: ${AIMAESTRO_SUDO_TOKEN}")`
and splats it onto curl's argv. Reproduced for humans and agents: `aimaestro-agent.sh probe agt` puts the
token on argv of the 4th curl call.

## Change 1 — scripts/agent-commands.sh (only lines ~311-317)
- Delete the `sudo_args` array.
- When AIMAESTRO_SUDO_TOKEN is non-empty:
  - refuse with print_error + `return 1` BEFORE curl runs if the token contains `$'\n'` or `$'\r'`;
  - render the config by REUSING common.sh's renderer (no new escaping copy):
    `sudo_cfg="$(_curl_cfg_lines -H "X-Sudo-Token: ${AIMAESTRO_SUDO_TOKEN}")"`;
  - refuse (print_error + return 1) if `declare -F _curl_cfg_lines` fails (stale deployed common.sh)
    or if the render fails or comes out empty (fail-open guard, mirror _aim_curl in common.sh).
- Pass it as an extra `-K <(printf '%s\n' "$sudo_cfg")` on the SAME curl line, keeping the existing
  `"${auth_args[@]+"${auth_args[@]}"}"` splat on that one line (the ratchet ceiling of 35 must stay 35).
  With no sudo token, either omit the extra -K (two curl branches) or pass an empty config — your choice,
  but no token = no X-Sudo-Token anywhere.
- WHY comment at the site (TRDD-ZD9R8LEF): argv is world-readable via ps; the one-shot token could be
  raced and spent; this is a stopgap until the agent family moves wholesale onto _aim_curl (which would
  also add a human Cookie header — a separate behaviour change, deliberately not made here).
- Behaviour change to mention in your report: a token with CR/LF now aborts probe.

## Change 2 — tests/unit/cli-secrets-off-argv.test.ts
The existing fake curl (lines ~39-50) keeps only the LAST call's argv and does not honour `-o`.
`probe` first calls resolve_agent (needs `-o FILE` body `{"agents":[{"id":"a1","name":"agt","alias":"agt"}]}`
and `200` on stdout), then `/api/hosts/identity`, then the probe (needs body with `.status`).
Add the minimum harness needed (prefer a separate fake for this describe block over changing the shared
one; if you change the shared one, every existing case must still pass) that: appends EVERY call's argv,
records the contents of EVERY -K (file and /dev/fd pipe) per call, answers as above.
New cases, each under /bin/bash and PATH bash, AID_AUTH unset (human) — add one agent run (AID_AUTH set) too:
- (v) token absent from ALL argv; positive control: some argv contains `/api/agents/a1/probe`;
  the probe call's configs contain `header = "X-Sudo-Token: <tok>"`. Use a token with `"` and `\` and
  assert the escaped form.
- (w) LF in token: specific error message on stderr, and NO argv contains `/probe`.
- (x) CR-only token: same as (w).
Correct the ratchet comment at ~line 102: line agent-commands.sh:317 was counted but WAS leaking until
this fix; restate it truthfully. Ceiling stays 35 — re-count with the test, don't just assert.

## Neuters (run each, record exact failing test names, restore with a backup copy + `cmp`)
- N1: revert agent-commands.sh to the old argv form → (v) must go red ON THE ARGV ASSERTION (token found), not on exit code.
- N2: remove the CR/LF check → (w) and (x) red, (v) green.
- N3: make the render produce empty output → refusal fires (add a case if cheap; else state not covered).

## Checks
`bash scripts/with-node.sh npx vitest run tests/unit/cli-secrets-off-argv.test.ts tests/unit/amp-kanban-cli-auth.test.ts`
(check FILE count matches), `bash -n scripts/agent-commands.sh` under /bin/bash, shellcheck on the file if
installed, `bash scripts/with-node.sh npx tsc --noEmit`, `bash scripts/with-node.sh npx eslint . --quiet`.

## Card update (after code is green), via trddgrep only
Replace in the STATE block the clause "NOT LEAKING (measured 2026-10-17): the 33 agent-*.sh lines" so it says
the 33 lines were non-leaking EXCEPT agent-commands.sh:317 (sudo token on argv), fixed in increment 3.
Use: `AIM_PILLAR_ALLOW_WRITE=1 trddgrep edit ZD9R8LEF --expect "<exact old text>" --replace "<new>"`.
Do NOT commit; the orchestrator commits.
