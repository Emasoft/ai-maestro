# Stage 2 scan: settings bucket (TRDD-2PFVKO7P)

## Counts
- bullets: 196; shortlisted: 186 (157 matched + 29 borderline rows); dropped by the filter: 39 (196 - 157 matched)
- ADOPT 2, REMOVE-WORKAROUND 0, DEFER 3, N/A 181 (explicit single entries below + one grouped entry)
- Quicksilver: ran once, exit code 0 (no second run). Receipt: `196 scanned · 157 matched · 69 borderline · 7.6s · jev 73.4k tok ($0.0031) · via openrouter (typesafe/jev-1.13-20260917)`
- Bucket is Claude Code settings; the filter is loose (157 of 196 matched). Most bullets are managed-settings, gateway, VSCode, web or Claude Tag items with no ai-maestro surface.
- Note: the `.claude/worktrees/*` copies of the repo were ignored in all greps (stale duplicates).

## ADOPT

### v2.1.257-1  (min CC 2.1.257; repo: ai-maestro itself)
Text: "Added Claude Fable 5.1 (`claude-fable-5-1`), now the default Fable model — 1M context, $10/$50 per Mtok with $0.25/Mtok cache reads"
Verdict: ADOPT. ✓ VERIFIED (read the lines).
Evidence: no fable family in the context resolvers.
- ~/ai-maestro/lib/context-limits.ts: `NATIVE_1M_FAMILY_RE = /(?:sonnet|opus)-5(?![0-9])/` (near line 106) and `contextLimitForModel` -> a bare `claude-fable-5-1` resolves to 200K, a 5x under-report of free space (same failure class the file's header documents for Opus 5).
- ~/ai-maestro/rust-tools/aim-jsonl-reader/src/context.rs:357 `for needle in ["sonnet-5", "opus-5"]` (must mirror the TS, per the sync note at the top of context-limits.ts).
- ~/ai-maestro/lib/token-cost.ts `modelFamily`: fable matches none of opus/haiku/sonnet, so it returns FALLBACK_FAMILY (sonnet, $3/$15) and `isFallbackFamily` is true; the bullet says $10/$50.
Change: add `fable` to the native-1M regex and to the Rust needle list (version-narrow, keep the non-digit guard; bullet gives only 5.1, so check a real JSONL for the exact id and whether bare `claude-fable-5` is also 1M before widening); add a `fable` PRICES entry (10/50, cacheRead 0.25, write 12.5, 1h write 20) and a `modelFamily` branch before the sonnet check.
Verify: unit test `contextLimitForModel('claude-fable-5-1') === 1_000_000` plus the Rust twin; `modelFamily('claude-fable-5-1') === 'fable'`; compare against a real transcript under ~/.claude/projects.

### v2.1.280-1  (min CC 2.1.280; repo: ai-maestro itself)
Text: "Added Claude Opus 5.5 (`claude-opus-5-5`), now the default Opus model — 1M context, $4/$20 per Mtok with $0.20/Mtok cache reads"
Verdict: ADOPT (pricing only). ✓ VERIFIED for the code read; the price intent is ? INFERRED.
Evidence: context is fine: `opus-5(?![0-9])` matches `claude-opus-5-5` (next char is `-`), and `claude-sonnet-5-5` likewise (~/ai-maestro/lib/context-limits.ts regex; context.rs:357-364 same logic). But ~/ai-maestro/lib/token-cost.ts `modelFamily` maps EVERY id containing `opus` to the $15/$75 tier (`PRICES.opus`), so Opus 5.x is priced 3.75x too high vs the bullet's $4/$20.
Change: add an `opus5` family (4/20, write 5, 1h write 8, read 0.4... bullet says $0.20 cache read, use 0.2 as published) matched before the generic `opus` check, mirroring how `sonnet5` is handled (token-cost.ts: the `sonnet-5` check). Decide whether Opus 5.0 shares the rate (the bullet only states 5.5).
Verify: unit test `modelFamily('claude-opus-5-5')`, `modelFamily('claude-opus-4-8')` stays `opus`.

## DEFER

### v2.1.286-1, v2.1.286-43, v2.1.287-72  (min CC 2.1.286/287; repo: ai-maestro itself)
Texts: "Added a count such as \"2 of 5\" to the permission prompt when several permission requests stack up" / "Improved fetch, skill, file read, sandbox network, ... permission prompts to match the look of file edit prompts" / "Improved MCP and other tool permission prompts to show the tool call between dashed lines, matching file edit prompts"
Verdict: DEFER. ? INFERRED (cannot see the new prompt text from here).
Why relevant (screen parsing): ai-maestro parses the pane. ~/ai-maestro/lib/agent-block-state.ts:34 `SELECT_MENU_FOOTER = /Enter to select ... Esc to cancel/`, :150 `/\b(Do you want|Allow|permission)\b/` to type permission vs ask_user; ~/ai-maestro/services/agents-chat-service.ts:223-226 and :363-366 (`startsWith('Do you want to')`, `^❯\s*\d+\.`, `startsWith('Esc to cancel')`) and the separator-based prompt extraction just above :214. New "2 of 5" header and dashed-line framing can break the prompt-slice and the permission classification (misclassifying permission as ask_user lets fleet-askuser-autoanswer touch a permission prompt: ~/ai-maestro/lib/fleet-askuser-autoanswer.ts:163 invariant).
Needs: capture a real pane from CC >= 2.1.287 with a stacked permission prompt and an MCP prompt, then adjust the regexes. Note agents launch with --dangerously-skip-permissions by default (~/ai-maestro/lib/agent-registry.ts:622-623), so prompts only appear for non-default launches or protected-path writes (see v2.1.287-81 below).

### v2.1.287-79  (min CC 2.1.287; repo: ai-maestro itself)
Text: "Changed Opus 4.7+ and Fable to use a 1M context window by default on Bedrock, Vertex, Foundry and the Claude apps gateway, with no `[1m]` suffix (...)"
Verdict: DEFER. ? INFERRED. context-limits.ts treats bare opus-4.x as 200K and keys on the id only. Only matters if ai-maestro agents run on third-party providers; the id alone cannot tell the provider (same known hazard documented in the context-limits.ts header). Needs a user decision on whether to thread the agent's provider env through.

## N/A (single entries)
- v2.1.223-16 / v2.1.223-17 (DISABLE_1M_CONTEXT, unknown-model window): already documented as a known hazard in ~/ai-maestro/lib/context-limits.ts header (checked, not live). Nothing to remove. ✓
- v2.1.257-4 (SUBAGENT_MODEL_FORCE): grep -rIn CLAUDE_CODE_SUBAGENT_MODEL over lib services app scripts .claude (excluding worktrees) = only docs. Not used. ✓ (grep, ? INFERRED for absence in plugin repos)
- v2.1.257-89 (defaultMode bypassPermissions ignored in project settings): grep defaultMode over lib/services/app = 0 settings writers; ai-maestro passes the CLI flag at agent-registry.ts:622-623 and --permission-mode at services/help-service.ts:162. ✓
- v2.1.284-62 (auto mode default when no mode configured): agents get --dangerously-skip-permissions by default (agent-registry.ts:623). ? INFERRED for non-claude/empty programArgs.
- v2.1.287-81 (whole-tool Bash allow rules/hooks now prompt for writes to Anthropic profile store / credentials): relevant only to agents not on skip-permissions; ai-maestro's oauth-rotator writes credentials from the server, not via an agent Bash tool. ? INFERRED.
- v2.1.222-17 (SendMessage classified in auto mode): auto mode not used; SendMessage deny entries are deliberately never written (lib/agent-invariants.ts:64-82). ✓
- v2.1.260-11 (blockReadsOutsideWorkingDirectories): grep = 0 hits in code. ✓
- v2.1.281-5 (attribution:false): grep 'attribution' hits only unrelated TRDD wording, no settings writer. ✓
- v2.1.243-3 (promptCacheTtl, subagentPromptCacheTtl): no hits in code. Could be a future cost lever, not required. ? INFERRED
- v2.1.268-59 (TodoWrite gating by model): TodoWrite appears only in lib/converter/rewrite/tools.ts:25 name mapping. ✓
- v2.1.275-35, v2.1.282-60, v2.1.284-88, v2.1.275-60: /update-config rule shape, OTel vars in project settings, VSCode CLAUDE_CONFIG_DIR: no code writes these (grep CLAUDE_CONFIG_DIR = 0; OTel var only in old chat_history). ✓
- v2.1.281-38 / v2.1.225-2 (workspace trust prompt for `claude --bg` / `claude agents`): grep 'claude --bg' = 0; ai-maestro runs plain `claude` and auto-accepts the trust prompt by pane text: ~/ai-maestro/services/agents-core-service.ts:1958-2000 (matches 'trust this folder' or trust+folder/directory/workspace+selector). No change of that prompt in the bullets. ✓ Watch item only.

## N/A (grouped, ? INFERRED from bullet text: managed settings, gateway, Claude Apps, VSCode, web, Claude Tag, model-picker, OTel, UI polish, sandbox/permission-rule parsing; no matching ai-maestro code found by the greps above)
Count 163 ids (includes a few borderline-band items):
v2.1.229-24, v2.1.287-36, v2.1.278-1, v2.1.273-36, v2.1.260-53, v2.1.284-1, v2.1.282-58, v2.1.257-7, v2.1.261-2, v2.1.239-53, v2.1.237-2, v2.1.285-1, v2.1.281-136, v2.1.274-2, v2.1.222-16, v2.1.282-22, v2.1.282-18, v2.1.274-57, v2.1.271-64, v2.1.269-7, v2.1.269-43, v2.1.260-57, v2.1.285-5, v2.1.268-50, v2.1.284-71, v2.1.283-56, v2.1.243-51, v2.1.268-1, v2.1.282-1, v2.1.282-59, v2.1.277-1, v2.1.269-14, v2.1.268-14, v2.1.281-111, v2.1.273-13, v2.1.257-93, v2.1.283-3, v2.1.282-2, v2.1.280-80, v2.1.261-38, v2.1.223-7, v2.1.284-90, v2.1.280-3, v2.1.273-1, v2.1.287-84, v2.1.285-6, v2.1.283-2, v2.1.265-44, v2.1.243-2, v2.1.284-7, v2.1.284-53, v2.1.283-1, v2.1.280-78, v2.1.267-1, v2.1.265-43, v2.1.282-20, v2.1.280-79, v2.1.273-4, v2.1.257-85, v2.1.282-61, v2.1.281-135, v2.1.268-9, v2.1.273-38, v2.1.268-92, v2.1.275-41, v2.1.260-8, v2.1.257-86, v2.1.284-47, v2.1.260-40, v2.1.277-63, v2.1.273-23, v2.1.257-44, v2.1.287-43, v2.1.285-81, v2.1.285-90, v2.1.285-104, v2.1.268-53, v2.1.284-2, v2.1.281-1, v2.1.281-120, v2.1.277-2, v2.1.275-59, v2.1.274-45, v2.1.273-37, v2.1.257-2, v2.1.284-3, v2.1.269-5, v2.1.280-100, v2.1.274-70, v2.1.271-4, v2.1.271-84, v2.1.260-52, v2.1.260-55, v2.1.277-61, v2.1.271-68, v2.1.284-8, v2.1.268-62, v2.1.268-83, v2.1.260-54, v2.1.282-86, v2.1.257-8, v2.1.243-40, v2.1.285-86, v2.1.284-57, v2.1.277-54, v2.1.274-39, v2.1.271-91, v2.1.285-132, v2.1.285-103, v2.1.287-99, v2.1.281-8, v2.1.275-75, v2.1.274-5, v2.1.285-95, v2.1.282-71, v2.1.277-79, v2.1.277-85, v2.1.271-7, v2.1.260-46, v2.1.274-6, v2.1.223-11, v2.1.269-62, v2.1.260-5, v2.1.275-87, v2.1.243-60, v2.1.275-52, v2.1.260-45, v2.1.257-3, v2.1.238-1, v2.1.287-24, v2.1.283-74, v2.1.282-3, v2.1.277-3, v2.1.260-9, v2.1.243-6, v2.1.281-3, v2.1.271-71, v2.1.243-4, v2.1.281-2, v2.1.281-35, v2.1.275-86, v2.1.268-76, v2.1.277-82, v2.1.283-8, v2.1.281-4, v2.1.284-98, v2.1.261-39, v2.1.247-2, v2.1.269-4, v2.1.268-3, v2.1.280-62, v2.1.273-45, v2.1.247-33, v2.1.275-85, v2.1.243-53, v2.1.280-108, v2.1.274-85, v2.1.284-9, v2.1.223-1, v2.1.284-99, v2.1.277-62, v2.1.274-94, v2.1.267-50
