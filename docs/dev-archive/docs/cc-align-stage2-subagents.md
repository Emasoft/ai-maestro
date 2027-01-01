# Stage 2 scan: subagents bucket (TRDD-2PFVKO7P)

## Counts
- Bullets: 54. Shortlisted for individual verdicts: 22 (the quicksilver matches were too permissive: it kept 48 of 54, so I shortlisted by hand from its matches and borderline items). ADOPT 1, REMOVE-WORKAROUND 0, DEFER 2, N/A 19 (the 32 other bullets are grouped below as N/A, product-surface only).
- Quicksilver receipt: `54 scanned · 48 matched · 18 borderline · 6.1s · jev 19.9k tok ($0.0008) · via openrouter`. Exit code 0 (one run, threshold 0.4). Dropped by the filter: 6 bullets (54-48 per the receipt; the output printed 53 item lines, so one printed row is unaccounted for by the receipt arithmetic). Lowest-scoring (0.39 to 0.27): v2.1.287-77, v2.1.271-60, v2.1.285-107, v2.1.285-78, v2.1.259-3.
- Context relevant to the addendum: ai-maestro drives agents via `tmux send-keys` (C-c, `-l '/exit'`, Enter) in lib/session-stop.ts:96-103, lib/session-restart.ts:213-254, lib/fleet-stop.ts:247, lib/agent-runtime.ts:346, and parses the pane for the exit dialog in lib/session-safe-state.ts:127-141 (`looksLikeAbandonPrompt`: "background work is running", "exit and stop tasks"). Subagent safe-state comes from the hook's chat-state `subagentCount` (lib/session-safe-state.ts:32-44), not from transcripts. ✓ VERIFIED (read).

## ADOPT
### v2.1.271-5 — "Added `omitClaudeMd` to agent frontmatter and `--agents` JSON, letting custom and plugin subagents run without user, project and local CLAUDE.md files; managed policy files still load"
- Verdict: ADOPT (low value, optional). ? INFERRED on field acceptance; verify by spawning the agent once and confirming it still answers.
- Min Claude Code version: 2.1.271. Repo: ai-maestro itself.
- Change: add `omitClaudeMd: true` to the frontmatter of ~/ai-maestro/.claude/agents/screenshot-interpreter.md (lines 1-6; read-only `tools: Read, Glob`, stateless, needs none of this repo's large CLAUDE.md/rules, which ride its cached prefix). Do NOT add it to the 4 write-capable agents (parallel-tester-agent, parallel-worker-agent, scenario-runner, scenario-improvement-implementer): they rely on project rules such as prevent-subagents-to-write-outside. `grep omitClaudeMd` over lib, services, app, scripts, .claude, rules: 0 hits, so nothing uses it yet.
- Role-plugin repos (Emasoft/ai-maestro-*-agent): same option could apply to their read-only subagents; not scanned here (see DEFER).

## DEFER
### v2.1.271-5 (plugin side) — same bullet, role-plugin subagents
- DEFER: needs a per-plugin decision on which subagents can safely drop CLAUDE.md; belongs in the role-plugin repos, not ai-maestro. Not scanned.
### v2.1.277-69 — "Removed the deprecated TaskOutput tool; Claude reads a background task's output file with Read instead, and the `taskOutputMaxChars` setting and `TASK_MAX_OUTPUT_LENGTH` no longer have any effect"
- DEFER: ai-maestro code and project rules do not reference TaskOutput, `taskOutputMaxChars` or `TASK_MAX_OUTPUT_LENGTH` (grep of lib, services, app, server.mjs, scripts, .claude (excluding chat_history), rules: only hits are old chat_history exports). ✓ VERIFIED for the repo. However the user's global rule ~/.claude/rules/turn-protocol-and-review.md says "no `TaskOutput block: true`" and the delegation rules mention `TaskOutput` to pull transcripts; those are user config outside the repo, so the user should decide whether to reword them. Min version 2.1.277.

## N/A (checked)
- v2.1.269-11 (BG_TASKS_REPORT_RUNNING): affects remote/headless sessions; ai-maestro runs interactive claude in tmux and reads `notificationType` from the hook state (lib/session-safe-state.ts:51-65). grep `BG_TASKS_REPORT_RUNNING`: 0 hits. ? INFERRED that hook idle_prompt semantics are unchanged for interactive sessions.
- v2.1.285-85 and v2.1.260-59 (background Bash timeouts/limits): no code sets or parses these; the abandon-dialog matcher (session-safe-state.ts:127-141) keys on dialog text which these bullets do not change. ✓ VERIFIED (read matcher).
- v2.1.281-134 (send now ctrl+enter / ctrl+x ctrl+s moves tools to background): ai-maestro never sends those keys; grep of send-keys in lib and services shows only C-c, Enter, literal text. ✓ VERIFIED. Note C-c behavior not mentioned in the bullet.
- v2.1.286-75, 287-87, 269-59, 277-71, 285-107 (VSCode only): no VSCode surface.
- v2.1.277-66, 271-65, 285-76 (subagent result framing, auto-mode hand-back): ai-maestro does not parse subagent results or run auto-mode logic; grep `isSidechain`/`sidechain` in lib, services, app: 0 hits outside chat_history. ? INFERRED for the plugin repos.
- v2.1.259-34 (nested subagent results in parent transcript): no reader of subagent transcripts in lib/services (same grep).
- v2.1.265-20 (`--forward-subagent-text`), v2.1.260-41, 277-67 (workflow `agent()`), 223-2: no use of those flags/APIs (grep `forward-subagent-text`: 0).
- v2.1.274-24, 274-27, 281-44, 274-53, 286-41 (background agent notification/reply wording, resume fixes): model-facing text; abandon-dialog wording families are the only pane text we match and are unchanged by these.
- v2.1.239-50 (ListAgents/SendMessage self name), 243-10, 228-17 (Write tool read-first), 247-1 (SendFeedback), 239-48 (/goal), 257-81 (/fork), 273-3 (remote-control fork), 271-38 (artifacts), 274-62 (/code-review), 269-3 (`bashEditDiffEnabled`): no references in repo.
- Artifact tool bullets (v2.1.286-42, 285-73, 285-78, 283-72, 281-143, 280-65, 277-60, 275-42, 275-49, 273-25, 271-60, 265-42), Claude Tag (273-57, 268-84), v2.1.287-7 (`gh api`), 287-77 (Windows), 267-32, 265-3 (1 GB tool-result cap), 259-3 (glab MR), 271-66 (Monitor deadlines): no code or docs in ai-maestro depend on them; `grep Artifact|Monitor` not run exhaustively (? INFERRED).

## Not found / not verified
- No REMOVE-WORKAROUND found: the existing workaround for background subagents (stale-high/low counter gate, abandon-prompt probe) is still needed; no bullet fixes the hook counter or the dialog.
