# ZD9R8LEF increment 3 review fixes
1. Observed probe curl calls (fake curl, no session, sudo token set): 0 GET /api/sessions, 1 GET /api/agents?q=agt (resolve_agent = two calls), 2 /api/hosts/identity (-K config), 3 /api/agents/a1/probe (-K config). Comment corrected accordingly.
2. (z4) added in tests/unit/cli-secrets-off-argv.test.ts under SHELLS. Neuter (deleted declare -F guard, scripts/agent-commands.sh lines 326-329): only the message assertion failed (expected stderr to contain '_curl_cfg_lines missing'); the rc assertion passed (failure came from the later empty-config path) and no /probe call. Restored from scratchpad backup, cmp identical.
3. Card line 30 edited via trddgrep (two replacements), updated bumped.
Checks: vitest 1 file, 34 tests passed; eslint --quiet and tsc --noEmit results in summary line.
