# Stage 2 bugfix-only scan (TRDD-2PFVKO7P), goal REMOVE-WORKAROUND

Counts: bullets 1248 (bucket lines 1029-2278) | shortlisted 7 themes, ~340 unique raw matches triaged by keyword | ADOPT 0 | REMOVE-WORKAROUND 0 | DEFER 0 | N/A all examined.

## Workaround inventory
/tmp/cc-workarounds.txt (70 lines, first grep) and /tmp/cc-workarounds2.txt (57 lines: app, components, design, rules, tests, LOCAL memory, filtered for claude/tmux/TUI terms). Most hits are plain version mentions, the tailscale-skill docs (not CC), or scenario-test litter. Real CC-coupled workarounds found:

| # | Where | What it works around |
|---|---|---|
| W1 | lib/session-safe-state.ts:1-20,128-140 | CC abandon dialog on /exit with background subagents; hook counter stale-LOW (ai-maestro-plugin#17, plugin bug not CC) |
| W2 | services/role-plugin-service.ts:116-126 | `background: false` pin for `context: fork` skills (CC 2.1.218 default) |
| W3 | lib/settings-watch-targets.ts:38-67 | worktree transcripts filed under parent project dir; slug never decoded |
| W4 | lib/statusline-normalize.ts:9 | resets_at ISO vs epoch (CC 2.1.138 change) |
| W5 | lib/fleet-continuity.ts:281 | claude process renames itself to its version |
| W6 | lib/context-limits.ts:25-64 | 1M thresholds, CLAUDE_CODE_DISABLE_1M_CONTEXT |
| W7 | services/agents-chat-service.ts:273 | refuses chat send when TUI menu open (a design choice, explicitly not an auto-Esc hack) |
| W8 | lib/agent-runtime.ts:337-351, session-restart.ts:69, session-stop.ts:76 | tmux send-keys literal mode (no delay/chunk hack found) |
| W9 | scripts/aimaestro-session.sh:215, agent-session.sh:212, memory prompt-provenance M4RB8T2K | `require_idle=false` CLI workaround (ai-maestro server gate, not CC) |

## Quicksilver runs (one filter per theme, threshold 0.5, all exit code 0, input 1248 bullets)
| run | theme | matched | borderline | dropped by filter |
|---|---|---|---|---|
| a | background subagents / exit dialog / idle | 94 | 61 | 1093 |
| b | statusline, context window, model ids | 49 | 25 | 1174 |
| c | project dir / cwd / worktree / settings watch | 81 | 30 | 1137 |
| d | typing, paste, Esc, tmux, keystrokes | 79 | 46 | 1123 |
| e | process title, --version | 4 | 7 | 1237 |
| f | context fork, skills, subagent frontmatter | 33 | 33 | 1182 |
| g | TodoWrite / Task tools | 2 | 1 | 1245 |
Receipt (run a): 1248 scanned, 94 matched, 61 borderline, 32.2s, jev 437.6k tok ($0.0184), ~41.7k Claude tokens not read. The qs output was then narrowed by keyword regex over the same JSONL (idle_prompt/abandon, statusline, worktree/cwd, tmux/paste/Esc, process title, context: fork, 1M, Task tools, transcript, plugins) and matched fixes were compared with W1-W9 by reading code.

## Verdicts (all NOT-APPLICABLE)
- W1 abandon dialog. No bullet in 1029-2278 changes /exit behaviour with background agents or the dialog wording; v2.1.286-63 (/exit worktree removal order) and v2.1.280-44 (Ctrl+C with background subagents) do not touch it. The stale counter bug is in ai-maestro-plugin, not CC. Keep. ✓ VERIFIED (read session-safe-state.ts:1-20,128-140; searched idle_prompt|abandon|/exit|subagentCount).
- W2 `background: false`. v2.1.287-44 and v2.1.275-7 only fix stream-json/SDK output of `context: fork` skills; the default-background behaviour is unchanged, pin still required. ✓ VERIFIED (role-plugin-service.ts:116-126).
- W3 worktree transcript cwd. Worktree bullets (v2.1.286-29, v2.1.222-1, v2.1.260-30 etc.) concern isolation, CLAUDE.md loading and task-output errors, not transcript filing; code reads the transcript's own cwd, immune anyway. Keep. ✓ VERIFIED (settings-watch-targets.ts:38-67).
- W4 resets_at. v2.1.243-36 (rate_limits stale pre-reset percentage after idle) is a value fix, shape unchanged; normalizer tolerates both formats and is boundary code. No stale-percentage workaround exists in repo (grep pre-reset|window reset found only oauth-rotator cooldown TTL, which handles /api/oauth/usage, not the statusline). Keep. ✓ VERIFIED.
- W5 process rename: no bullet concerning process title or --version in bucket (run e matches were ripgrep/VSCode). ? INFERRED beyond the keyword search.
- W6 1M thresholds: v2.1.260-47 (auto-compact near 1M), v2.1.273-15 (advisor turns counted double) change auto-compact timing, not the window sizes ai-maestro computes; no workaround for them in context-limits.ts. N/A, ? INFERRED (read only the header comment, lines 25-64 not fully traced).
- W7/W8 terminal handling. Typing/paste bullets (v2.1.283-37 type-ahead, v2.1.282-27 bracketed paste, v2.1.261-5 dropped keys, v2.1.265-19 two-key shortcut timeout in tmux) fix interactive keyboard input; ai-maestro uses `send-keys -l` plus Enter and has no delay/chunk/retry hack to remove (grep for sleep/delay near Enter/paste in lib, services, server.mjs, scripts/*.sh: none). Keep. ✓ VERIFIED by grep, ? INFERRED for tmux behaviour. Possible future benefit only: v2.1.283-37 and v2.1.261-5 may reduce lost-keystroke risk, no code change.
- W9: not a CC bug; no CC fix applies.
- v2.1.286-28 (foreground subagents missing TaskCreate/TodoWrite): memory atom ATOM-TRDC-0008 in trdd-conventions.md records the 2.1.233 default removal, which is not a bug fix; N/A.

Searched but nothing found: no code or doc comment in lib, services, server.mjs, scripts, .claude, app, components, design, rules or tests says "until CC fixes X" for an item matched by this bucket. Unverified: scripts/*.sh bodies beyond grep, tests/ fixtures.
