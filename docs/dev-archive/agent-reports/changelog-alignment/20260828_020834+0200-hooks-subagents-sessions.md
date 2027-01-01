# Claude Code changelog alignment — hooks / subagents / sessions

Scope: `~/ai-maestro` repo only. Read-only scout.

## 1. Hooks shipped/configured by this repo

Live hook registration is `.claude/settings.json` only (`.claude/settings.local.json` has no
`hooks` key). Two hooks:

- `.claude/settings.json:76-84` — `PreToolUse` matcher `Bash` → `.claude/scripts/git-restore-guard.sh`
- `.claude/settings.json:86-94` — `SessionStart` matcher `startup|resume` → `.claude/scripts/archive-old-reports.sh`

Plus 4 project-scoped **agent-level** `PreToolUse` hooks (frontmatter `hooks:`, matcher
`Write|Edit|MultiEdit|NotebookEdit|Bash`) all pointing at `.claude/scripts/subagent-write-guard.sh`:
`.claude/agents/parallel-worker-agent.md:9-13`, `parallel-tester-agent.md:10-13`,
`scenario-improvement-implementer.md:11-14`, `scenario-runner.md:14-17`.

**Finding 1 — CLEAR, not affected.** All three scripts communicate exclusively via **exit code +
stderr** (traditional protocol), never stdout. `git-restore-guard.sh:122` (`sys.exit(2)`, message on
`file=sys.stderr`), `archive-old-reports.sh:69` (`echo … >&2`), `subagent-write-guard.sh:112-116,232-246`
(`cat >&2 <<EOF … exit 2`). None ever print a `{`-prefixed line to stdout, so the new "invalid-JSON-on-
stdout is a hard hook error" behavior cannot fire here. `subagent-write-guard.sh:226` (`printf '%s'
"$output"`) is a plain shell function's return value captured via `$(...)`, not hook stdout.

## 2. Hook `if:` Bash-matcher condition over-firing

**Finding 2 — N/A, not present.** Grepped the whole `.claude/` and `rules/` tree for hook `if:`
fields (the newer condition syntax like `Bash(cat *)`). Every `if:` hit in the repo is inside
`.claude/chat_history/*.md` (archived GitHub Actions YAML snippets in old transcripts) — not
project config. This repo's hooks use only the `matcher` field (a tool-name regex: `"Bash"`,
`"Write|Edit|MultiEdit|NotebookEdit|Bash"`), which is unrelated to the Bash-command `if:`
condition the changelog item describes. No reliance on the old behavior exists to break.

## 3. `${CLAUDE_PLUGIN_ROOT}` in hook/error strings

**Finding 3 — N/A.** `grep -rl CLAUDE_PLUGIN_ROOT .claude/ rules/` returns nothing outside
`chat_history/`. This repo ships no plugin of its own with hooks; the project-scoped hooks above
all use `${CLAUDE_PROJECT_DIR}`, never `${CLAUDE_PLUGIN_ROOT}`.

## 4. Subagent-completion / maxTurns handling

**Finding 4 — STALE / OPPORTUNITY.** `tests/scenarios/SCENARIOS_TESTS_RULES.md:1223-1224` (mirrored
at `.claude/rules/SCENARIOS_TESTS_RULES.md:1223-1224`), the Rule 13 autonomous cron prompt's `RUN`
case:
```
Spawn the scenario-runner agent via the Agent tool for that SCEN.
Wait for the runner's 2-line return. Parse verdict.
```
This unconditionally treats whatever the Agent tool returns as the final verdict and feeds it
straight into the state-machine update (`scenarios.<SCEN>.verdict = parsed`, a commit, a possible
screenshot purge). It never checks for the harness's new "output marked PARTIAL, hint to continue
via SendMessage" signal when `scenario-runner` (no explicit `maxTurns` cap set —
`.claude/agents/scenario-runner.md:4` only sets `model: opus[1m]`, so it inherits the default) hits
its turn limit mid-scenario. Two concrete risks: (a) a truncated agent reply can be silently
recorded as `scenarios.<SCEN>.verdict`/committed as if the scenario finished; (b) the harness's own
partial-marker vocabulary and the scenario's own `PASS|FAIL|PARTIAL|STUCK` verdict vocabulary
(`SCENARIOS_TESTS_RULES.md:598`) both use the literal word "PARTIAL" for unrelated meanings, so a
naive text parse of the return is now ambiguous between "harness truncated me" and "the scenario
itself is PARTIAL". Rule 15 (`SCENARIOS_TESTS_RULES.md` §15, the heartbeat mechanism) already
guards the SEPARATE case of a dead/rate-limited runner (heartbeat never cleared → stale-detection
recovers it), but a maxTurns-truncated return is not that case — the runner is alive and DID return
something, just not a final one. The cron prompt should check for the harness partial marker before
parsing/committing, and continue the run via `SendMessage` per the new hint instead.

## 5. Git worktrees / stale-session sweeps

**Finding 5 — CLEAR, no duplication.** `grep -rl '\.claude/worktrees\|git worktree remove|prune'`
and `grep -rl '~/.claude/sessions'` across `lib/`, `services/`, `scripts/`, `.claude/` return no
hits (the lone `lib/settings-watch-targets.ts:41` mention is prose documenting a discovery module
that "ships dark… not wired into the server", no cleanup logic). Two agent definitions
(`parallel-worker-agent.md`, `scenario-improvement-implementer.md`) rely on Claude Code's own
`isolation: worktree` feature and its automatic worktree creation/cleanup — they implement no
competing sweep, so the new "retention sweep no longer removes self-created worktrees" protection
is a strict improvement with nothing here to fight it. `lib/fleet-recovery.ts` / `claude-conversation.ts`
build ai-maestro's OWN `claude --continue` relaunch inside tmux panes it manages directly (its
`relaunch`/`force_restart` recovery rungs) — this is orthogonal to Claude Code's internal `claude
agents` background-session bookkeeping the changelog describes (no evidence this repo invokes
`claude agents` at all), so no duplication/fight there either.

## 6. Rules/docs asserting now-false claims

Beyond Finding 4 (the cron prompt), no other rule text in `.claude/rules/*.md` or
`tests/scenarios/SCENARIOS_TESTS_RULES.md` makes a claim invalidated by the listed changes.
`prevent-subagents-to-write-outside.md` documents CC 2.1.216/2.1.221 platform-level worktree/write
enforcement history and is consistent with (not contradicted by) the new retention-sweep worktree
protection.

## Summary

| # | Area | Verdict |
|---|---|---|
| 1 | Hook stdout JSON | clear — stderr/exit-code only |
| 2 | Bash `if:` matcher | N/A — feature unused |
| 3 | `${CLAUDE_PLUGIN_ROOT}` | N/A — not present |
| 4 | Subagent maxTurns/partial | **STALE** — cron prompt (`tests/scenarios/SCENARIOS_TESTS_RULES.md:1223-1224`) needs a partial-marker check before committing a parsed verdict |
| 5 | Worktree/session sweep | clear — no competing implementation |
| 6 | Other rule claims | clear except item 4 |
