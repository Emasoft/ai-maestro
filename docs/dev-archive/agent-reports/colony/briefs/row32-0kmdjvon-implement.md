# Brief — ledger row 32 (lean-worker, dispatched 2026-09-06 ~02:50)

KNOWN TIGHTENING (review fork, 02:55): "optionally one small helper file" is WITHDRAWN — no new file except the test; if no reachable in-lib notification helper exists, leave the COS-notification box unticked and say why.

Bounded implementation task. Repo: ~/ai-maestro (branch governance-rules, Node 22 via `bash ~/ai-maestro/scripts/with-node.sh <cmd>`). Do NOT commit or push. No `yarn build`, no full `yarn test` (machine load is far above the project's gate). No autonomous project work beyond this brief (RULE 1).

CARD: `find ~/ai-maestro/design -maxdepth 2 -iname "TRDD-*0KMDJVON*.md" -type f` — one file in design/tasks/. Read it in FULL, STATE block first. It is a USER mandate (already approved).

THE LOAD-BEARING FACT (from the card's STATE block, verbatim): "implement `freezeIncompleteTeam(teamId)` as a NEW function. Do **not** reuse or extend `blockAllTeams()`." The card explains a DEADLOCK TRAP: `blockAllTeams()` would hibernate the CHIEF-OF-STAFF too, and the COS is the only agent that can complete the team. Read that paragraph before writing a line.

STEPS:
1. `wc -l ~/ai-maestro/lib/team-registry.ts`; Read it whole (chunk only if >2000 lines). Find `blockAllTeams` and the team type (`agentIds`, `chiefOfStaffId`). Find the five R12.1 titles: `grep -n "R12.1" ~/ai-maestro/docs/GOVERNANCE-RULES.md` and read that rule. Find how agents are looked up and tombstoned (`grep -rn "tombstone\|isTombstoned\|deletedAt" ~/ai-maestro/lib/agent-registry.ts | head -20`) and how the existing code hibernates an agent (grep `hibernate` in lib/team-registry.ts and lib/).
2. Implement in `~/ai-maestro/lib/team-registry.ts`, as NEW exported functions, using the Edit tool (never sed/scripts):
   - `export function isTeamComplete(team): boolean` — true iff all 5 R12.1 titles are present among the team's LIVE (non-tombstoned) agents.
   - `export async function freezeIncompleteTeam(teamId)` (sync if the surrounding code is sync) — hibernates `team.agentIds` MINUS `team.chiefOfStaffId`; never touches the COS; no-op when the team is complete. Reuse existing helpers for hibernation/lookup (do not duplicate). Add a WHY comment at the function naming the deadlock trap and the card id TRDD-0KMDJVON.
   - COS notification (the card's box about an AMP message / injected directive naming the missing titles): implement ONLY if an existing in-lib helper sends a directive to an agent (grep `inject\|sendAmp\|amp-send\|notifyAgent` in lib/ and services/). If none is reachable from lib/team-registry.ts without a new dependency cycle, leave that box unticked and record the reason.
   - Call-site wiring into pipelines (createNewTeam / ChangeTeam / DeleteAgent / ChangeTitle in services/element-management-service.ts): DO NOT wire in this pass — those are transaction-gated pipelines needing compensations (R50/R51). Record the exact candidate call sites (file:line) in your report instead. Touch at most 3 files total (lib/team-registry.ts, one new test; NO other new file).
3. One test file `~/ai-maestro/tests/unit/team-registry-freeze-incomplete.test.ts` (vitest; mirror the style of an existing `tests/unit/team-registry*.test.ts` if one exists — check with `find`). Real code, no mocks of the function under test; tests: (a) complete team → isTeamComplete true and freeze is a no-op; (b) incomplete team → every non-COS agent hibernated, COS untouched; (c) a tombstoned agent does not count toward completeness. Each test has a one-line docstring/description.
4. Verify: `bash ~/ai-maestro/scripts/with-node.sh yarn --cwd ~/ai-maestro -s vitest run tests/unit/team-registry-freeze-incomplete.test.ts > ~/ai-maestro/reports/lean-worker/tmp-r32-vitest.txt 2>&1; echo rc=$?` then read the file; and `bash ~/ai-maestro/scripts/with-node.sh npx --prefix ~/ai-maestro tsc --noEmit -p ~/ai-maestro > ~/ai-maestro/reports/lean-worker/tmp-r32-tsc.txt 2>&1; echo rc=$?`. Both must be rc=0; fix until they are. NEUTER RUN (mandatory): temporarily make freezeIncompleteTeam also hibernate the COS, re-run the test file, confirm test (b) reddens, revert. Record the red test name.
5. Card bookkeeping via `trddgrep` only (run `trddgrep edit --help` / `trddgrep append --help` first; boxes tick with `trddgrep check-box <id> <n>`): tick ONLY the boxes that landed; append ONE Approval-log line built in full by you (the verb prepends nothing): `trddgrep append 0KMDJVON "## Approval log" "- $(date +%Y-%m-%dT%H:%M:%S%z) — implemented isTeamComplete + freezeIncompleteTeam in lib/team-registry.ts (new functions, blockAllTeams untouched); test tests/unit/team-registry-freeze-incomplete.test.ts green (<n> tests), neuter reddened <test name>; tsc clean; call-site wiring deferred: <file:line list>. Uncommitted — coordinator commits."` No home paths in the card. Never type a timestamp; always `$(date …)`.

Write scope: lib/team-registry.ts, the new test file, the 0KMDJVON card, and files under ~/ai-maestro/reports/lean-worker/. NOTHING else — never services/, never other cards, never `git` write commands.

REPORT: `~/ai-maestro/reports/lean-worker/$(date +%Y%m%d_%H%M%S%z)-0kmdjvon-implement.md` — files changed (paths + line ranges), test names + pass count, neuter result, tsc rc, boxes ticked/unticked with reasons, deferred call sites.

REPORTING RULES:
- Return ONLY: "[DONE/FAILED] row32 0KMDJVON - <n> tests green, tsc rc=<n>, boxes <k>/<m>. Report: <filepath>"
- Max 2 lines. No code blocks.
