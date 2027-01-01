# Stage B coverage consolidation (TRDD-2PFVKO7P)

Rows: ~/ai-maestro/docs_dev/cc-align-coverage.jsonl (2627 = 2243 + 384 skipped-version bullets, one row each, sums verified by the script). Pass-1 snapshot: cc-align-coverage.pass1.jsonl. Scripts (scripts_dev/): cc_coverage_build.py, cc_coverage_pass2_run.sh, cc_coverage_pass2_grep2.py, cc_coverage_pass2_apply.py (cc_coverage_pass2_grep.py is the superseded first token grep).

## Result
- NEW ADOPT: 0. NEW DEFER: 0. Every ADOPT/DEFER below was already in a stage-2 report; the second pass re-checked each against the code and attached file:line evidence (the parser had demoted several of them to "grouped"/"inferred" because the reports put several ids on one entry).
- One report misparse corrected by hand: v2.1.251-1 (PreModelSwitch/PostModelSwitch hooks) is DEFER; the report line said "ADOPT items: none".
- Bullets without an individual verdict after pass 2: 731 non-bugfix (see "Remaining" below) plus 1248 bugfix-only (1233 filter-dropped, 15 with a report mention).
- Caveat on pass 1: the stage-2 reports give shortlist and dropped COUNTS but not the dropped ids, so for cli/mcp/settings/skills/ui-only the "hand-narrowed" status means "named in no report, shortlisted-or-dropped cannot be told apart". Only skipped-versions has real drop data (saved scores /tmp/qs1..4.json, p<0.4 in all four runs = 172 filter-dropped).

## Status counts before pass 2
| bucket | individual-verdict | inferred | grouped-verdict | hand-narrowed | filter-dropped | total |
|---|---|---|---|---|---|---|
| bugfix-only | 6 | 2 | 7 | 0 | 1233 | 1248 |
| cli | 1 | 6 | 179 | 18 | 0 | 204 |
| hooks | 8 | 2 | 14 | 0 | 0 | 24 |
| mcp | 4 | 2 | 87 | 1 | 0 | 94 |
| plugins | 7 | 0 | 109 | 0 | 0 | 116 |
| settings | 10 | 6 | 170 | 10 | 0 | 196 |
| skills | 5 | 1 | 50 | 24 | 0 | 80 |
| skipped-versions | 20 | 0 | 192 | 0 | 172 | 384 |
| subagents | 6 | 1 | 47 | 0 | 0 | 54 |
| ui-only | 11 | 1 | 16 | 199 | 0 | 227 |
| ALL | 78 | 21 | 871 | 252 | 1405 | 2627 |

## Status counts after pass 2
| bucket | individual-verdict | inferred | grouped-verdict | hand-narrowed | filter-dropped | total |
|---|---|---|---|---|---|---|
| bugfix-only | 6 | 2 | 7 | 0 | 1233 | 1248 |
| cli | 58 | 1 | 131 | 14 | 0 | 204 |
| hooks | 18 | 0 | 6 | 0 | 0 | 24 |
| mcp | 25 | 0 | 68 | 1 | 0 | 94 |
| plugins | 81 | 0 | 35 | 0 | 0 | 116 |
| settings | 98 | 1 | 88 | 9 | 0 | 196 |
| skills | 49 | 0 | 21 | 10 | 0 | 80 |
| skipped-versions | 150 | 0 | 69 | 0 | 165 | 384 |
| subagents | 34 | 0 | 20 | 0 | 0 | 54 |
| ui-only | 131 | 2 | 3 | 91 | 0 | 227 |
| ALL | 650 | 6 | 448 | 125 | 1398 | 2627 |

Pass-2 candidates: 1307 non-bugfix bullets that were not individual-verdict (the 735 in the table after, plus the 574 upgraded). Bugfix-only rows untouched: 1248, of which filter-dropped 1233.

## ADOPT / DEFER / REMOVE-WORKAROUND carrying an individual verdict (non-bugfix)
- ADOPT v2.1.251-1 (skipped-versions): cc-align-stage2-skipped-versions.md: ADOPT items: none, so no minimum version or target repository applies. The only DEFER (v2.1.251-1) would belong in the ai-maestro repo (min Claude Code 2.1.251).
- ADOPT v2.1.257-1 (settings): cc-align-stage2-settings.md: ### v2.1.257-1  (min CC 2.1.257; repo: ai-maestro itself) Text: "Added Claude Fable 5.1 (`claude-fable-5-1`), now the default Fable model — 1M context, $10/$50 per Mtok with $0.25/Mtok cache reads" Ve
- ADOPT v2.1.259-4 (cli): cc-align-stage2-cli.md: 2. v2.1.259-4 "Added `--json` to `claude plugin validate` for a machine-readable validation report" - min Claude Code: 2.1.259. Repo: ai-maestro. - Evidence ✓ VERIFIED: scripts/agent-plugin.sh:766 and
- ADOPT v2.1.268-6 (cli): pass2: lib/claude-plugin-list.ts:19-30 row type lacks errorDetails/noteDetails and :28 calls `plugin list --json`; lib/fleet-plugins-update.ts:196 runs `plugin update` without --json and treats text
- ADOPT v2.1.271-5 (subagents): cc-align-stage2-subagents.md: ### v2.1.271-5 — "Added `omitClaudeMd` to agent frontmatter and `--agents` JSON, letting custom and plugin subagents run without user, project and local CLAUDE.md files; managed policy files still loa
- ADOPT v2.1.280-1 (settings): pass2: lib/token-cost.ts:89-90,147 modelFamily maps every opus id to the opus price tier; Opus 5.5 pricing is $4/$20 (report: stage2-settings)
- ADOPT v2.1.281-114 (plugins): cc-align-stage2-plugins.md: - Text (281-114): Improved plugin hook-failure errors to name the offending plugin, and added a `claude plugin validate` warning when a shell-form hook leaves `${CLAUDE_PLUGIN_ROOT}` unquoted (it brea
- ADOPT v2.1.281-140 (cli): pass2: services/help-service.ts:162 passes the system prompt on the command line via $(cat file); a -file form is now available (rides with v2.1.283-67)
- ADOPT v2.1.281-7 (plugins): pass2: app/api/settings/marketplaces/route.ts:1703 already runs `claude plugin validate`; re-run validation of own plugins with CC>=2.1.283 (rides with v2.1.281-114)
- ADOPT v2.1.283-20 (plugins): pass2: app/api/settings/marketplaces/route.ts:1703 already runs `claude plugin validate`; re-run validation of own plugins with CC>=2.1.283 (rides with v2.1.281-114)
- ADOPT v2.1.283-21 (plugins): pass2: app/api/settings/marketplaces/route.ts:1703 already runs `claude plugin validate`; re-run validation of own plugins with CC>=2.1.283 (rides with v2.1.281-114)
- ADOPT v2.1.283-67 (cli): pass2: services/help-service.ts:162 passes `--system-prompt "$(cat file)"`; text and -file forms now combine
- ADOPT v2.1.286-44 (ui-only): cc-align-stage2-ui.md: - v2.1.286-44: "Improved Bash, PowerShell and Monitor permission prompts to show the command between dashed lines, matching file edit prompts"
- ADOPT v2.1.287-71 (ui-only): cc-align-stage2-ui.md: - v2.1.287-71: "Improved the prompt for a held message from another session to show the message between dashed lines, matching other permission prompts"
- ADOPT v2.1.287-79 (settings): pass2: lib/context-limits.ts:14-39 treats only sonnet-5/opus-5 as native 1M; Opus 4.7+/Fable need entry (report: stage2-settings)
- DEFER v2.1.259-2 (cli): pass2: agents launch with --dangerously-skip-permissions (lib/agent-registry.ts:622-623); --permission-prompts none is a policy choice
- DEFER v2.1.265-6 (cli): pass2: resume recovery relaunches with `--continue` and nudges (lib/fleet-recovery.ts:19-25 ladder esc_nudge/relaunch); effect of the CC resume change on that ladder needs a live resume test
- DEFER v2.1.275-2 (ui-only): cc-align-stage2-ui.md: - v2.1.275-2: "Added a send-now key (ctrl+enter, or ctrl+x ctrl+s) that interrupts the current turn and sends all queued messages at once; sent and queued messages show in gray until the model receive
- DEFER v2.1.275-32 (hooks): pass2: stop/restart gate depends on SubagentStop-decremented counter: lib/session-safe-state.ts:80-92 (evaluateExitGate); verify the plugin hook's matcher for empty agent type
- DEFER v2.1.275-4 (skills): pass2: no handling of syncClaudeAiSkills/syncClaudeAiPlugins: grep -rn over lib services app components server.mjs scripts .claude rules = 0 hits; agent settings are written by lib/agent-invariants.ts:167-176 (set crossSessionInbound) so a new key would go the
- DEFER v2.1.277-69 (subagents): cc-align-stage2-subagents.md: ### v2.1.277-69 — "Removed the deprecated TaskOutput tool; Claude reads a background task's output file with Read instead, and the `taskOutputMaxChars` setting and `TASK_MAX_OUTPUT_LENGTH` no longer h
- DEFER v2.1.280-38 (cli): pass2: resume recovery relaunches with `--continue` and nudges (lib/fleet-recovery.ts:19-25 ladder esc_nudge/relaunch); effect of the CC resume change on that ladder needs a live resume test
- DEFER v2.1.281-137 (cli): pass2: unattended tmux agents run --dangerously-skip-permissions (lib/agent-registry.ts:622-623); launch env only CLAUDE_CODE_NO_FLICKER (lib/client-capabilities.ts:148); decide whether to set CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT
- DEFER v2.1.281-15 (cli): pass2: resume recovery relaunches with `--continue` and nudges (lib/fleet-recovery.ts:19-25 ladder esc_nudge/relaunch); effect of the CC resume change on that ladder needs a live resume test
- DEFER v2.1.283-22 (mcp): pass2: `claude plugin details` MCP count; ai-maestro shells `claude plugin list --json` only (lib/claude-plugin-list.ts:28); no use of `plugin details` (grep 0 hits), report DEFER kept
- DEFER v2.1.285-3 (plugins): pass2: no plugin-options handling: grep for `plugin configure|user_config|--config` in lib services app scripts only hits the converter IR (lib/converter/universal-ir.ts:484-489); needs a user decision
- DEFER v2.1.285-4 (mcp): pass2: same as v2.1.285-3: no `claude plugin install --config` use in lib/services/scripts (converter IR only, lib/converter/universal-ir.ts:484-489)
- DEFER v2.1.285-51 (plugins): cc-align-stage2-plugins.md: - Verdict: DEFER (needs a user decision). ✓ VERIFIED that ai-maestro has no plugin-options handling (grep for `user_config`, `plugin configure` in lib/services/app/scripts: no hit). Adopting means a n
- DEFER v2.1.286-1 (settings): pass2: permission-prompt restyle/stack count; ai-maestro screen-parses the prompt: lib/agent-block-state.ts:34,150; services/agents-chat-service.ts:222-227 (footer 'Enter to select..Esc to cancel', 'Do you want|Allow|permission', numbered rows); needs a live p
- DEFER v2.1.286-40 (ui-only): cc-align-stage2-ui.md: - v2.1.286-40 / -56: send-now moves a subagent's / skill's running shell command to the background.
- DEFER v2.1.286-43 (settings): pass2: permission-prompt restyle/stack count; ai-maestro screen-parses the prompt: lib/agent-block-state.ts:34,150; services/agents-chat-service.ts:222-227 (footer 'Enter to select..Esc to cancel', 'Do you want|Allow|permission', numbered rows); needs a live p
- DEFER v2.1.286-56 (ui-only): pass2: report verdict kept (cc-align-stage2-ui.md: ### v2.1.275-2, v2.1.286-40 / v2.1.286-56 (min 2.1.275; r); no extra code evidence gathered in pass 2: ? INFERRED
- DEFER v2.1.287-1 (plugins): cc-align-stage2-plugins.md: ### v2.1.287-1 and v2.1.287-2 (Claude Mods, "You should know")
- DEFER v2.1.287-2 (plugins): cc-align-stage2-plugins.md: ### v2.1.287-1 and v2.1.287-2 (Claude Mods, "You should know")
- DEFER v2.1.287-72 (settings): pass2: permission-prompt restyle/stack count; ai-maestro screen-parses the prompt: lib/agent-block-state.ts:34,150; services/agents-chat-service.ts:222-227 (footer 'Enter to select..Esc to cancel', 'Do you want|Allow|permission', numbered rows); needs a live p
- REMOVE-WORKAROUND v2.1.284-36 (plugins): cc-align-stage2-plugins.md: 6. Workaround search, for completeness: lib/claude-plugin-list.ts:1-12 documents that settings.local.json can say "enabled" while the plugin is not installed. The only related fix is v2.1.284-36 (a fa

## Quicksilver receipts (single question per run, `filter --items /tmp/cov-cand.jsonl --threshold 0.5 --save /tmp/cov-qN.json`, 1307 items, provider openrouter)
| run | question | exit | receipt | scores >= 0.6 |
|---|---|---|---|---|
| 1 | add or rename a claude CLI flag, subcommand or environment variable | 0 | 1307 scanned, 2 matched, 4 borderline, 26.4s, jev 447.1k tok ($0.0188) | 66 |
| 2 | add or rename a settings.json key, hook event or hook field | 0 | 1307 scanned, 55 matched, 25 borderline, 28.9s, jev 444.5k tok ($0.0187) | 50 |
| 3 | alter subagent or agent frontmatter, or how subagents start, stop or report | 0 | 1307 scanned, 75 matched, 35 borderline, 26.2s, jev 447.1k tok ($0.0188) | 22 |
| 4 | alter the format of session transcript (.jsonl) files or session ids | 0 | 1307 scanned, 76 matched, 23 borderline, 25.8s, jev 441.8k tok ($0.0186) | 0 |
| 5 | alter a keyboard shortcut, or the text, prompts or menus shown on the terminal | 0 | 1307 scanned, 31 matched, 58 borderline, 25.6s, jev 452.3k tok ($0.0190) | 428 |
| 6 | alter plugin or marketplace installation, validation or versioning | 0 | 1307 scanned, 500 matched, 203 borderline, 26.5s, jev 448.4k tok ($0.0188) | 66 |
The receipt's "matched" count disagrees with the saved scores (the saved p values were used, as the task says p >= 0.6). Union of bullets at p >= 0.6 on any question: 565.

## How the 565 were checked (not one hand read each)
1. Identifier grep: backticked precise identifiers (flags, ALL_CAPS env vars, camelCase keys, hook names, `claude <sub>` commands, *.json files) grepped with grep -rnF over ~/ai-maestro/lib, services, app, components, server.mjs, scripts, rules, .claude/agents|skills|scripts (worktrees, tailscale-skill, code-analysis-skill excluded). 56 bullets had a hit, all read in the output: each hit was a comment or an unrelated use except the ones overridden above.
2. Screen-literal check (permission/menu/spinner/footer text): ai-maestro parses only these literals: lib/agent-block-state.ts:34 (`Enter to select .. Esc to cancel`), :150 (`Do you want|Allow|permission`), services/agents-chat-service.ts:198 (`esc to interrupt`), :222-227, services/creation-helper-service.ts:457-460 (`\S+... (\d+[ms]`), lib/session-safe-state.ts:139-141, lib/continuity-events-claude.ts:19 (`retrying in .. attempt N/M`), services/agents-core-service.ts:1984 (`trust this folder`). Matching bullets (30) were read; the permission-prompt restyles are the existing DEFER.
3. Keyword read of 102 more bullets (hook/subagent/skill/transcript/memory/slash-command words) over the printed list. Not covered: bullets with p >= 0.6 that have no backticked precise identifier and no keyword: their N/A rests on the absence of any identifier ai-maestro could consume, which is an inference (grep miss), not a per-bullet code read.
4. Transcript format question (q4): 0 bullets reached 0.6; nothing in the 2627 bullets was shown to alter .jsonl or session ids by this question.

## Remaining without an individual verdict
- 731 non-bugfix bullets (skipped-versions 234, cli 145, settings 97, ui-only 94, mcp 69, plugins 35, skills 31, subagents 20, hooks 6): p < 0.6 on all six pass-2 questions, so the task did not require a code check; they keep the report's grouped reason, or are hand-narrowed/filter-dropped with no recorded reason beyond the filter (skipped-versions: p < 0.4 in all four stage-2 runs).
- 4 inferred rows kept as inferred (verdict marked ? INFERRED): v2.1.239-2 (fullscreen renderer offer, launch env lib/client-capabilities.ts:148 sets CLAUDE_CODE_NO_FLICKER=1, unverified live; could be a low-priority live-check DEFER), plus the other inferred rows listed in the jsonl.
- Bugfix-only: 1233 filter-dropped, 15 mentioned in the stage-2 bugfix report; unchanged per instruction.
