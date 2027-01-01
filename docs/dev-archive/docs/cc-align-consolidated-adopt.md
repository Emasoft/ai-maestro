# TRDD-2PFVKO7P consolidation stage A: ADOPT / REMOVE-WORKAROUND / DEFER

Written 2026-10-02. Inputs: the 10 stage-2 reports `docs_dev/cc-align-stage2-*.md`. Installed Claude Code: 2.1.285 (`claude --version`). Changelog text is treated as untrusted data and was only compared with the reports, never executed. Nothing in the source tree was edited; scratch files are in /tmp/cc-probe.

Markers: ✓ VERIFIED = I read the code or ran the command this session. ? INFERRED = not provable from here.

## 0. Headline

- The reports hold 8 ADOPT entries (subagents 1, plugins 1, settings 2, cli 3, ui 1), 16 DEFER entries, 0 REMOVE-WORKAROUND.
- After re-verification: 6 ADOPT stand (A1-A4 plus two optional low-value ones A5, A6), 1 ADOPT is blocked on evidence that does not exist yet (A7, the ui prompt parser), 1 is REFUTED (cli item 2, `plugin validate --json` at agent-plugin.sh:766).
- Of the 16 DEFER entries: 1 resolves to NOT-APPLICABLE by a check I ran (D1), 1 folds into A7, so 14 stay open and need a decision from the user or a live test.
- New finding that changes the plan: the existing unit test `tests/unit/context-limits.test.ts:41-43` pins `claude-fable-5` and bare `fable` to 200000, and a measurement of real transcripts shows both are wrong (see A2). That test must be flipped together with the code.

## 1. ADOPT table

| ID | Bullets (min Claude Code) | Verdict | Target repo | Files and lines it touches | Build / restart | Proof check | Effort / risk |
|---|---|---|---|---|---|---|---|
| A1 | v2.1.281-114, 281-7, 283-20, 283-21 (2.1.283) | ✓ VERIFIED, with live evidence (below) | plugin repos, as ISSUES: Emasoft/ai-maestro-janitor, Emasoft/ai-maestro-assistant-manager-agent, Emasoft/ai-maestro-integrator-agent. No edit in ai-maestro. | none in ai-maestro | none here | `claude plugin validate <repo>` shows 0 "without quotes" warnings on each repo | M (janitor has 31 hook entries) / M: quoting a shell-form hook command can break hook execution, each hook needs a run |
| A2 | v2.1.257-1 (2.1.257) | ✓ VERIFIED, scope widened: bare `claude-fable-5` is also 1M | ai-maestro | `lib/context-limits.ts` line 113 (`NATIVE_1M_FAMILY_RE`) and the header comment 16-64; `rust-tools/aim-jsonl-reader/src/context.rs` lines 342-363 (`for needle in ["sonnet-5","opus-5"]`) and tests ~385-420; `lib/token-cost.ts` line 36 (`ModelFamily`), 89-118 (`PRICES`), 147-157 (`modelFamily`), 161-165 (`isFallbackFamily`); `tests/unit/context-limits.test.ts` 41-43 (must flip); `tests/unit/token-cost.test.ts` | `yarn build` (lib/*.ts is bundled). Rust: `cargo test` in rust-tools/aim-jsonl-reader and a rebuild of that binary; how the server picks up the binary was not checked | `contextLimitForModel('claude-fable-5-1') === 1_000_000` and `('claude-fable-5')`; Rust twin; `modelFamily('claude-fable-5-1') === 'fable'`; `isFallbackFamily` false for fable; `npx tsc --noEmit`; `yarn test` | M / M (type union change; pricing numbers need a source, see note) |
| A3 | v2.1.280-1 (2.1.280) | ✓ VERIFIED for the code read; price intent is a bullet quote only | ai-maestro | `lib/token-cost.ts` 36, 89-118, 147-157 (same file as A2) ; `tests/unit/token-cost.test.ts` line 36 (currently asserts `claude-opus-5` is `opus`) | `yarn build` | `modelFamily('claude-opus-5-5') === 'opus5'`, `modelFamily('claude-opus-4-8') === 'opus'` | S / L-M (decide whether Opus 5.0 shares the 5.5 rate) |
| A4 | v2.1.271-5 (2.1.271) | ✓ VERIFIED for the code; field acceptance by 2.1.285 is ? INFERRED | ai-maestro | `.claude/agents/screenshot-interpreter.md` frontmatter, lines 1-8: add `omitClaudeMd: true` after `color: violet` (line 7). The report said lines 1-6; the closing `---` is line 8 | none (agent definitions load at session start; a new Claude Code session is needed) | spawn `screenshot-interpreter` by bare name once and ask it to report whether it sees this repo's CLAUDE.md; expect no | S / L |
| A5 | v2.1.268-6 (2.1.268) | ✓ VERIFIED that the flag exists (`claude plugin update --help` lists `--json`). The `errorDetails`/`noteDetails` row fields were NOT seen: 0 hits in `claude plugin list --json` on this machine. Value is low, see note | ai-maestro | `lib/claude-plugin-list.ts` 19-39 (type), `lib/fleet-plugins-update.ts` 196 (`updateTarget`), `tests/unit/fleet-plugins-update.test.ts` (asserts `detail` strings at 117 and 131) | `yarn build` | updated unit tests plus `claude plugin update X --scope user --json` in a throwaway workdir | S / L-M: `detail` is written into the update trail the janitor reads (comment at fleet-plugins-update.ts:~255), so changing its format is a cross-tool change |
| A6 | v2.1.283-67, 281-140 (2.1.281 by the bullet text; the flag exists in 2.1.285: `claude -p --system-prompt-file /nonexistent` answers "System prompt file not found", not "unknown option") | ✓ VERIFIED; value is cosmetic | ai-maestro | `services/help-service.ts` line 162 only: `--system-prompt "$(cat ${promptFile})"` becomes `--system-prompt-file ${promptFile}` | `yarn build` | start the help assistant and confirm the prompt applies | S / L |
| A7 | v2.1.286-44, 287-71 (2.1.286); related 286-1, 286-43, 287-72 | BLOCKED, ? INFERRED (see section 6) | ai-maestro | `services/agents-chat-service.ts` ~202-212 (conversation parser) and 336-375 (`detectTuiMenu` layer 2); `tests/services/agents-chat-service.test.ts` ~125-140 | `yarn build` | live capture of a 2.1.286+ prompt fed to `detectTuiMenu` | M / M-H |

### Verification notes per ADOPT

A1. The report said "? INFERRED for the plugin repos' content". I ran `claude plugin validate --json` (2.1.285) on the newest cached version of 10 ai-maestro plugins: 7 pass clean; 3 carry the unquoted `${CLAUDE_PLUGIN_ROOT}` warning: ai-maestro-assistant-manager-agent 2.20.1 (3 warnings), ai-maestro-integrator-agent 1.9.0 (3), ai-maestro-janitor 3.6.3 (31). All exit 0 (warnings, not failures). Caveats: these are cached installed versions, not repo HEAD, so the repos may already be fixed; confirm against HEAD before filing. The marketplace manifest at `~/.claude/plugins/marketplaces/ai-maestro-plugins` passes with 2 warnings about unknown `metadata.homepage` and `metadata.repository` (ignored by Claude Code); no marketplace name failures (283-20 does not bite). The janitor repo is a third party for rule purposes: file issues, do not edit.

A2. Real data (command: python over `~/.claude/projects/**/*.jsonl` modified in the last 20 days, 886 files with fable records): `claude-fable-5-1` appears on 29461 lines and the largest context (input + cache read + cache creation tokens) is 879,879; bare `claude-fable-5` appears on 362 lines with a largest context of 544,541; bare alias `fable` 36 lines (window unknown). Both ids exceed 200K with no `[1m]` tag, so the resolver at lib/context-limits.ts:122-127 under-reports free space for them (5x, the same failure its header documents for Opus 5). The reports' check "does bare claude-fable-5 also 1M" is answered: yes. Pricing: `modelFamily` has no fable branch, so fable falls to `FALLBACK_FAMILY` (sonnet, $3/$15) and `isFallbackFamily` returns true; the bullet says $10/$50, so cost is shown ~3.3x too low. Pricing note: the bullet gives input, output and cache read only. Cache write (5m and 1h) is not stated, and the existing rows all assume read = 0.10 x input, write = 1.25 x and 2.0 x. The bullets say cache read $0.25 on $10 (0.025x) and $0.20 on $4 (0.05x), so the multiplier pattern does not carry over. The user needs to supply or approve published rates before any number is written.

A3. Real data: `claude-opus-5-5` is the most common Opus id (60522 lines) against `claude-opus-5` 37455. `opus-5(?![0-9])` already matches `claude-opus-5-5` (next char is `-`), so context is correct and only pricing is wrong (every id containing `opus` maps to $15/$75, token-cost.ts:153). The existing test at token-cost.test.ts:36 asserts `claude-opus-5` resolves to `opus`; adding an `opus5` family forces a decision on Opus 5.0, which the bullet does not price.

A4. Frontmatter read: name, description, model `opus[1m]`, effort, tools `Read, Glob`, color. `omitClaudeMd` has 0 uses in the repo. I tried to prove acceptance with `claude plugin validate` on a copy with the field: it passes, but it also passes with a bogus field, so validate cannot discriminate. Only a spawn can. The other four agents are write-capable and rely on the rules in `.claude/rules/prevent-subagents-to-write-outside.md`; leave them alone. Unknown: whether `omitClaudeMd` also drops `.claude/rules/*.md` (the bullet says CLAUDE.md files only).

A5. See table. Recommend dropping unless a consumer for `errorDetails` exists: `updateTarget` already derives `ok` from the exit code, and the JSON form says "same exit codes", so the only gain is a richer `detail`.

A6. `SYSTEM_PROMPT` is written to a temp file at line 158-159 and expanded with `$(cat)`. The shell expansion works today (double-quoted), so this only shortens the typed line and keeps the prompt out of `ps`. Separate pre-existing defect seen while reading: `unlinkSync` is imported at line 14 and never used, and the temp file is never deleted. Not part of this change; mention only.

## 2. REMOVE-WORKAROUND

None. All 10 reports found 0. The bugfix report inventoried 9 Claude-Code-coupled workarounds (W1-W9: the abandon-dialog probe in lib/session-safe-state.ts, `background: false` pin in services/role-plugin-service.ts:116-126, worktree transcript cwd, `resets_at` normalizer, process-rename handling, 1M thresholds, TUI-menu refusal, tmux literal send-keys, `require_idle=false` CLI) and found no fixing changelog bullet for any. Weakest part: W5 and W6 are ? INFERRED from keyword search, not traced. I did not re-open the bugfix bucket (1248 bullets); it rests on keyword triage of ~340 raw matches, not per-bullet reads.

## 3. DEFER (open entries and who must decide)

| ID | Bullet(s) | Why deferred | Decider |
|---|---|---|---|
| D1 | v2.1.275-32 SubagentStop matcher | RESOLVED to NOT-APPLICABLE: the installed ai-maestro-plugin 3.2.6 `hooks/hooks.json` declares SubagentStop and SubagentStart with no `matcher` (✓ read). Only a plugin version that adds a matcher would care | none; keep as a watch item for the plugin repo |
| D2 | v2.1.271-5, plugin side | which read-only subagents in the 8 role-plugin repos can drop CLAUDE.md; not scanned | each role-plugin owner, via an issue |
| D3 | v2.1.277-69 TaskOutput removed | repo has no references (✓ grep per report). The user's global rules `~/.claude/rules/turn-protocol-and-review.md` and `delegation-and-orchestration.md` mention TaskOutput; outside this repo | the user |
| D4 | v2.1.285-3 `plugin configure` (with 285-51 and mcp item 285-4 `--config` for `.mcpb`) | needs a plugin-options UI/API and a secret-handling choice (values via stdin, never argv); no role-plugin ships a `.mcpb` that we know of | the user (product decision) |
| D5 | v2.1.287-1, 287-2 Claude Mods | a mod could change REPL frame text and confuse idle detection and `/reload-plugins` injection (agent-commands.ts:51); opt-in so inert by default; frame parsers not read | the user; needs one live run with a mod enabled |
| D6 | v2.1.287-79 1M by default on Bedrock/Vertex/Foundry/gateway | the model id cannot tell the provider; threading the agent's provider env through is a design change (same hazard documented in lib/context-limits.ts header) | the user |
| D7 | v2.1.259-2 `--permission-prompts none` | agents launch with `--dangerously-skip-permissions` (lib/agent-registry.ts:622-623) and the creation helper with `acceptEdits`; policy choice | the user |
| D8 | v2.1.285-54, 269-40, 274-25 `CLAUDE_CODE_RESUME_INTERRUPTED_TURN` | recovery today relaunches with `--continue` and nudges (lib/fleet-recovery.ts); adopting the variable is a recovery-design change | the user |
| D9 | v2.1.280-38, 265-6, 281-15 resume behaviour | may change what the fleet-recovery nudge ladder sees after `--continue`; needs a live resume test, no code edit | the orchestrator can run the test; the user decides on any code change |
| D10 | v2.1.281-137 dangerous `rm` 2-minute wait | unattended tmux agents in bypass mode now see a prompt that auto-denies after 2 min; `CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT` is not set in lib/client-capabilities.ts envVars (only CLAUDE_CODE_NO_FLICKER) | the user |
| D11 | v2.1.275-4 `syncClaudeAiSkills`/`syncClaudeAiPlugins` | agents signed in with the owner's account may load account skills and plugins ai-maestro did not install; writing `false` into agent settings is a policy choice; the settings writer was not read | the user |
| D12 | v2.1.283-22 (+ latent defect) | `scanPluginMcpServers` (services/agent-local-config-service.ts:741-760) reads only `<plugin>/.mcp.json`, never `mcpServers` in plugin.json. Separate latent defect, ✓ verified by reading app/api/settings/marketplaces/route.ts:369-372: it iterates `Object.entries(mcp)` of the whole file, so a wrapped `{"mcpServers": {...}}` file is checked as if "mcpServers" were a server and its real servers are never checked | the user for the inventory gap; the route defect is a plain bug that can be its own card |
| D13 | v2.1.275-2, 286-40, 286-56 send-now key | `interruptSession` (services/sessions-service.ts:1440-1485) could use `C-x C-s`; Escape semantics are relied on by server.mjs AutoContinue and lib/oauth-rotator/model-fallback-deps.ts:52, so not a drop-in; ctrl+enter is not portable in tmux | the user, after a live test |
| D14 | v2.1.251-1 PreModelSwitch/PostModelSwitch hooks | a possible governance hook (block model switches by title); no code today | the user |

Folded into A7: the settings entry for v2.1.286-1 (permission prompt "2 of 5" count), 286-43 and 287-72 (permission prompts get dashed-line look). They are the same evidence gap.

## 4. REFUTED / narrowed

- R1. cli ADOPT item 2 (v2.1.259-4 `plugin validate --json`) at scripts/agent-plugin.sh:766: REFUTED. The call is `if claude plugin validate "$plugin_path"; then`, with output NOT redirected, so the CLI's own report already prints to the terminal; `--json` would make it less readable. The report said "only branch on exit status", true of the code but not of what the user sees. What remains: line 945 discards output (`>/dev/null 2>&1`) and prints only "Invalid plugin". A JSON capture there would add the reason. Optional, S/L, file scripts/agent-plugin.sh only; I rate it not worth a card on its own.
- subagents report: the "Role-plugin repos... not scanned" remark stands; not refuted.
- hooks DEFER (D1): resolved, see above.

## 5. File-overlap map (items that touch the same file must go to one worker)

| File | ADOPT items |
|---|---|
| lib/token-cost.ts, tests/unit/token-cost.test.ts | A2 and A3 (one worker) |
| lib/context-limits.ts, tests/unit/context-limits.test.ts, rust-tools/aim-jsonl-reader/src/context.rs | A2 only, but must stay in sync with each other, so same worker as A2 |
| lib/claude-plugin-list.ts, lib/fleet-plugins-update.ts, tests/unit/fleet-plugins-update.test.ts | A5 only |
| services/help-service.ts | A6 only |
| .claude/agents/screenshot-interpreter.md | A4 only |
| services/agents-chat-service.ts, tests/services/agents-chat-service.test.ts | A7 only (services/creation-helper-service.ts 484 and 522 share the same separator pattern, but that code extracts the response, not permission prompts; do not touch without the capture) |
| scripts/agent-plugin.sh | R1 remnant only |
| other repos | A1 (issues) |

Only one overlap: A2 + A3. Everything else is disjoint, so A4, A5, A6, A7 can run in parallel with A2+A3. Git is serialized and the main agent commits.

## 6. Special case: A7, the `detectTuiMenu` / permission prompt parser

What the code does today (✓ read): both the conversation parser (agents-chat-service.ts ~202-240) and `detectTuiMenu` layer 2 (336-375) scan the last 10 or 15 pane rows upward, keep the LAST TWO lines matching `^[─╌═]{10,}$`, and read only the text between them for the permission indicators (`Do you want to`, `❯ N.`, `N. Yes|No|Type|Skip`, `Esc to cancel`). Layer 1 (the hook's chat-state file, lines ~296-330) is independent and catches the prompt whenever the hook fired. Agents launch with `--dangerously-skip-permissions` by default, so exposure is limited to non-default launches and protected-path prompts.

What the report claims: with 2.1.286+ the Bash prompt shows the command between two dashed lines, so the last two separators become that dashed pair, the indicators fall below the lower dashed line, and layer 2 returns `inMenu:false`. This is plausible, but it depends on the real prompt layout, which nobody has captured:

- The only fixture, tests/services/agents-chat-service.test.ts ~125-140, is a hand-written mock (separator, `Do you want to proceed?`, `❯ 1. Yes`, `2. No (Esc)`, separator) through a mocked runtime. It is not a capture. So even the 2.1.285 layout assumption (a closing solid separator below the choices) is ? INFERRED.
- The installed version is 2.1.285, so the target layout cannot be produced here.

Evidence that would confirm it:
1. `tmux capture-pane -p -S -60 -t <session>` of a REAL Bash permission prompt from Claude Code >= 2.1.286, taken while the prompt is open, from a session launched without `--dangerously-skip-permissions` in a throwaway directory (ask it to run `ls`). Same for a stacked prompt ("N of M"), an MCP-tool prompt and a Monitor prompt, at the pane width the dashboard uses.
2. A baseline capture today on 2.1.285 of a Bash prompt and a file-edit prompt. The bullets say the new Bash prompt copies the file-edit look, and that look already exists in 2.1.285, so a file-edit capture is a partial proxy available now. It does not confirm the Bash layout.
3. Feed each capture to `detectTuiMenu` (and the conversation parser) and expect `inMenu:true` / `promptType:'permission'`. Add the captures as fixtures; replace the mock-only test.

Is an accept-both parser safe without the capture? Not provably, and one of the two ways the report offers is wrong:
- Swapping to `resolveBlockState` (lib/agent-block-state.ts) is NOT equivalent. Its menu test requires the footer `Enter to select ... Esc to cancel` plus numbered rows (line 34 and ~140-150). A tool permission prompt may use a different footer, so the swap could drop detection that exists today. Do not do it.
- An additive widening (also test the lines below the bottom separator, or the last 15 lines, for indicators) cannot lose the old behaviour: the old fixture still passes. Its risks: (a) a false positive refuses chat sends to an idle agent (HTTP 409) whenever matching text sits in the tail, a visible regression; reduce it by requiring two indicators together (a `Do you want to` line AND a numbered `Yes` row); (b) it cannot be shown to fix the new layout, so it would ship as an untested guess. The failure direction is the safer one (refuse rather than type into a menu), and the permission/ask_user split used by fleet-askuser-autoanswer.ts:163 is unaffected because that comes from `resolveBlockState`, which matches `Do you want|Allow|permission` over the whole pane.
Recommendation: do not merge a parser change until at least capture 1 exists; if the user wants a stopgap, the two-indicator additive form is acceptable as a clearly-labelled unverified guard with the capture still owed.

## 7. Count checks (what the reports actually contain)

Method: I parsed `docs_dev/cc-changelog-buckets.md` for the bucket id lists and compared each report's named ids (plus range shorthand such as "280-64/76/86-91") against them.

mcp. Report: "shortlisted 92, dropped 2, ADOPT 0, DEFER 2, N/A 92". The numbers are consistent once read as: 92 shortlisted includes the 2 DEFER, so 90 shortlisted N/A, plus the 2 dropped N/A = 92 N/A; 2 + 92 = 94 bullets. Named ids: 93 of 94. Not named: v2.1.261-43 (VSCode MCP dialog; clearly N/A). Also: the report's 87 matched + 34 borderline in the receipt versus "92 printed" is the same threshold mix, no effect on verdicts.

settings. Report: "196 bullets; shortlisted 186 (157 matched + 29 borderline); dropped by the filter 39 (196-157)". 186 + 39 = 225 > 196 because "39" counts only items under the match threshold, of which 29 were re-shortlisted as borderline. The real number never shortlisted is 196 - 186 = 10, and those 10 are not named anywhere in the report: v2.1.286-83, 284-95, 283-86, 269-89, 269-96 (Claude Tag admin pages), 282-4, 268-2 (apps gateway), 277-80 (web environments), 275-39, 273-26 (Artifact tool). I read their text: all N/A. Named ids in the report: 186 (ADOPT 2, DEFER 5 ids across 2 entries, 17 single N/A, 163 grouped N/A as the report states). The report's tally "DEFER 3 / N/A 181" does not match the ids: DEFER is 4 bullets (286-1, 286-43, 287-72 in one entry, 287-79 in the other; 287-81 is only cited in text) and N/A is 163 + 17 = 180. Total still 186.

plugins. Report: 116 bullets, 107 shortlisted, 9 dropped, ADOPT 1 + DEFER 2 + N/A 104 = 107 entries (the ADOPT entry covers 4 bullet ids). All ids named except v2.1.285-51 (bundled `.mcpb` needing configuration; related to D4, N/A).

cli. Report: 204 bullets, 190 shortlisted, 14 dropped, ADOPT 3 + DEFER 4 + N/A 183 = 190. Named ids: 184; 18 not named, all remote-control, cloud, VSCode, Windows-runner or telemetry bullets (list: 287-65, 285-69, 282-34, 282-72, 282-75, 281-47, 277-73, 275-3, 275-74, 267-36, 261-14, 261-15, 261-65, 260-23, 239-13, 238-24, 238-26, 229-29); I read their text, all N/A. The report's own caveat stands: its N/A groups are grep-based and "double-listed".

skills. 80 bullets, 66 matched, 14 dropped, 1 DEFER. Parsing ranges, 2 ids not named: 282-57 and 282-63 (the `claude-api` skill and the `anthropic-skills`/`claude-ai` namespace; the report covers both topics by grep). N/A.

hooks (24/24 named) and subagents (54 named, 22 individually, 32 grouped) are consistent.

ui. 227 bullets: union of two filters 190, dropped 37, keyword triage narrowed to 107 and all 107 read, only 15 got a code-level verdict, 92 are "N/A ? INFERRED from bullet text". This is the weakest coverage of any bucket and it is the bucket where screen-layout changes hide; A7 came from its 15.

bugfix. 1248 bullets triaged by theme and keyword; no per-bullet verdicts (see section 2).

skipped-versions. 384 bullets, 211 shortlisted, 26 individually checked, 185 N/A by key-token grep only (? INFERRED).

## 8. Recommended order for the next stage

1. A2 + A3 together in one worker (token-cost, context-limits, Rust twin, the three tests), after the user approves published prices.
2. A4 (one line), A6 (one line), optionally A5, in parallel workers on disjoint files.
3. A1 as three issues in the plugin repos (after checking HEAD).
4. A7 only after the pane capture exists.
5. Give the user the D3-D14 list as one decision sheet.
