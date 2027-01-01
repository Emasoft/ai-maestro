# Stage 2 scan: ui-only bucket (TRDD-2PFVKO7P), lines 799-1028

## Counts
- Bullets: 227
- Quicksilver filter 1 ("alters a keyboard shortcut or what a key press does?"): exit 0, 48 matched + 8 borderline, 11.5s, 76.2k jev tok ($0.0032)
- Quicksilver filter 2 ("alters text, prompts, menus or markers on the terminal screen?"): exit 0, 150 matched + 61 borderline, 9.7s, 77.1k jev tok ($0.0032)
- Union (matched + borderline) = 190 bullets; DROPPED by both filters = 37 (227 - 190)
- Filter 2 is very broad (it matched 82% of the bucket). I narrowed the union by a keyword triage (prompt, esc, interrupt, permission, ctrl+, queued, spinner, dialog, menu, ...) to 107 bullets, read all 107, and gave a verdict to the 15 that touch code I found. The other 92 are purely cosmetic or belong to surfaces ai-maestro never drives (VSCode, web, `claude agents` view, /config, /plugin, /tasks, /workflows lists); NOT-APPLICABLE, ? INFERRED from bullet text, not individually code-checked.
- ADOPT 1 (two bullets, same fix) · REMOVE-WORKAROUND 0 · DEFER 1 (two bullets) · NOT-APPLICABLE 11 checked

## Code that drives or parses the Claude screen (found first)
- Keystrokes sent: C-c, literal `/exit`, Enter, Escape, `continue`+Enter, `q` (copy mode), empty+Enter (trust prompt): lib/session-stop.ts:96-103,159; lib/session-restart.ts:213-254; server.mjs:499-515; lib/agent-runtime.ts:257,345-353; services/sessions-service.ts:1462; services/agents-core-service.ts:1970-1990; lib/fleet-stop.ts:246.
- Screen parsers: services/agents-chat-service.ts:185-240 and 336-385 (separator regex `^[─╌═]{10,}$`, permission indicators), services/creation-helper-service.ts:440-580 (spinner `\S+…\s+\(\d+[ms]`, "esc to interrupt", separators, `❯`), lib/agent-block-state.ts:20-175 (footer `Enter to select … Esc to cancel`, numbered choice rows), lib/session-safe-state.ts:127-140 (`looksLikeAbandonPrompt`).
- Idle detection for sends is activity based (`isSessionIdle`), not screen based.

## ADOPT

### v2.1.286-44 and v2.1.287-71 (min Claude Code 2.1.286; repo: ai-maestro, this repo) ? INFERRED rendering, ✓ VERIFIED code
- v2.1.286-44: "Improved Bash, PowerShell and Monitor permission prompts to show the command between dashed lines, matching file edit prompts"
- v2.1.287-71: "Improved the prompt for a held message from another session to show the message between dashed lines, matching other permission prompts"
- Why it matters: both parsers pick the LAST TWO separator lines in the last 10-15 pane rows and read only the text between them. `╌` counts as a separator (agents-chat-service.ts:208, 349; creation-helper-service.ts:490-500). With a dashed pair around the command, the last two separators are the dashed pair, the text between them is the command, and `Do you want to` / `1. Yes` sit BELOW the bottom dashed line, so `hasPermissionIndicator` is false. Effect: `detectTuiMenu` layer 2 (agents-chat-service.ts:336-378) returns `inMenu:false` and a chat message is typed into a permission menu (the exact P0-003 failure its header describes); the conversation view reports no permission prompt. Layer 1 (hook chat-state file, :296-330) still catches it when the hook fired, so exposure is the no-hook case.
- Change: in both detectors, also test the lines AFTER the bottom separator (or the whole last-15 tail) for the permission indicators, or replace the separator logic with `resolveBlockState(pane)` from lib/agent-block-state.ts (it keys on footer + choice rows, no separators, and already returns `reason:'permission'`). Smallest edit: in agents-chat-service.ts:350-375 and :210-235 add `recentLines.slice(bottomSep+1)` to the `promptContent` search.
- Verify: capture a live pane showing a Bash permission prompt on CC >= 2.1.286 (`tmux capture-pane -p`), feed it to `detectTuiMenu` / the conversation parser; expect inMenu true / promptType 'permission'. No test fixture exists for the dashed variant today.

## DEFER

### v2.1.275-2, v2.1.286-40 / v2.1.286-56 (min 2.1.275; repo: ai-maestro) ? INFERRED
- v2.1.275-2: "Added a send-now key (ctrl+enter, or ctrl+x ctrl+s) that interrupts the current turn and sends all queued messages at once; sent and queued messages show in gray until the model receives them"
- v2.1.286-40 / -56: send-now moves a subagent's / skill's running shell command to the background.
- Possible use: `interruptSession` (services/sessions-service.ts:1440-1485) sends Escape and observes; a deliver-now path could type the message then send `C-x C-s` instead of Escape + retry. Needs a user decision (ctrl+enter is not portable in tmux; ctrl+x ctrl+s is) and a live test; Escape semantics are relied on by server.mjs AutoContinue and lib/oauth-rotator/model-fallback-deps.ts:52, so not a drop-in.

## NOT-APPLICABLE (checked)
- v2.1.280-11 (stray `n`/`y` in dialogs): ai-maestro never sends y/n; grep of send-keys/sendKeys in lib, services, server.mjs found only Escape, Enter, C-c, `q`, `/exit`, literal commands. ✓
- v2.1.260-51, v2.1.280-61, v2.1.238-36 (ctrl+l / cmd+k): no C-l sent anywhere (same grep). ✓
- v2.1.261-40, v2.1.239-52 (word-editing keys, keybindingFlavor): only C-u is configured as `clearLine` (lib/client-capabilities.ts:145) and `clearLine` has zero consumers outside that table (grep). ✓
- v2.1.228-16 (terminal title spinner glyphs): no `pane_title` / `#{pane_title}` read in lib, services, server.mjs. ✓
- v2.1.271-52, v2.1.283-53, v2.1.268-32 (spinner wording, compaction spinner, wrapping): creation-helper-service.ts:455-462 matches `<word>… (<N>s|m` so new wording likely still matches, but the compaction spinner now counts streaming tokens and its exact format is not in the bullet; low risk, not run live. ? INFERRED
- v2.1.287-86 (oldest permission prompt first): ai-maestro does not answer prompts by position; agent-block-state.ts CHOICE_ROW is generic. ✓
- v2.1.247-3 (extra "Yes, and switch to auto mode" option): choice rows parsed generically (agent-block-state.ts:36-37); no code sends a fixed digit. ✓
- v2.1.281-123 (Ctrl+C/Ctrl+D cancel plugin dialogs): stop sequence sends C-c first (session-stop.ts:101); no conflict. ✓
- v2.1.287-68, v2.1.286-53, v2.1.282-65 (colors/styling): no color-dependent parsing; ANSI stripped by capture-pane -p. ✓
- v2.1.239-2 (fullscreen renderer on more setups): ai-maestro already sets CLAUDE_CODE_NO_FLICKER=1 (client-capabilities.ts:148) and treats the pane as alternate buffer (fleet-continuity.ts:96-100). ? INFERRED
- v2.1.287-3, v2.1.257-11, v2.1.282-42/-86 (`claude agents` view, agent panel footer): ai-maestro does not use that view.
- v2.1.280-92, v2.1.269-53, v2.1.268-46 (paste markers, kitty keys, fullscreen repaint): ai-maestro types literal text via `send-keys -l` into tmux, no paste markers or kitty protocol. ? INFERRED
