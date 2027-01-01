# Delegation plan — Claude Code 2.1.232–2.1.240 alignment (ninth pass)
Units: 5

**Method is NOT invented.** `docs/CLAUDE-CODE-COMPATIBILITY-AUDIT.md` (532 lines, 8 prior
passes) is this repo's established process. Last anchor **2.1.224**. Workers extend it with
per-entry verdicts using its own legend: APPLIED / OUT-OF-REPO / AWARENESS / N/A.

**Gap recorded, not silently covered: 2.1.225–2.1.231 were never audited.** The user supplied
232–240; that is what is audited here. The gap is listed under Remaining.

**File ownership: workers write ONE report each and edit NO source.** They research and report;
the coordinator applies. This is what keeps ownership non-overlapping — every worker would
otherwise contend for the single audit doc.

| # | Unit | Files (mine) | Worker | Acceptance | Status |
|---|------|--------------|--------|------------|--------|
| 1 | 2.1.232 — subagent fork default, @-mention, SendMessage bare name, unique session names, marketplace/GitLab | reports/cc-align/u1-232.md | worker-1 | every entry gets a verdict; each APPLIED names file:line, verified by the coordinator's own grep | **verified** — 29 entries, 0 APPLIED |
| 2 | 2.1.233–2.1.234 — **todo tools removed on our models**, NT paths, session-list truncation, email identity | reports/cc-align/u2-233-234.md | worker-2 | same | **verified** — 44 entries, **2 APPLIED, both fixed** |
| 3 | 2.1.235–2.1.236 — ANTHROPIC_DEFAULT_MODEL, notify_when_idle, sandbox deny rules, Agent-tool subagent_type error | reports/cc-align/u3-235-236.md | worker-3 | same | **verified** — 49 entries, 0 APPLIED |
| 4 | 2.1.237–2.1.238 — gateway prompt caching, Concise style, headersHelper, MCP trust gate, memory growth | reports/cc-align/u4-237-238.md | worker-4 | same | **verified w/ correction** — 40 entries, 0 APPLIED; its call-site census undercounted 5 vs 9 |
| 5 | 2.1.239–2.1.240 — cost premium, plugin @synced, BOM, claudeMdExcludes symlink, pluginRoot, ListAgents self-name/teammates | reports/cc-align/u5-239-240.md | worker-5 | same | **verified** — 44 entries, 0 APPLIED |

## Measurement that shaped the split (taken before any worker was spawned)

A naive `grep` over the repo for the changelog's identifiers returned **52 files** and it is
mostly noise, in two distinct ways — both recorded so no worker repeats them:

1. **Undecoded population.** `TaskCreate` matched **124** files under `.claude/`; **122** are
   `.claude/chat_history/` transcript archives and only **2** are git-tracked. Every raw count in
   this repo must be taken with `git grep -- ':!design' ':!.claude/chat_history'`.
2. **Same name, different thing.** Most `SendMessage` hits are **ai-maestro's own AMP messaging
   service** (`services/send-message-service.ts`, `lib/communication-graph.ts`), not Claude Code's
   `SendMessage` tool. `components/team-meeting/TaskCreateForm.tsx` is ai-maestro's kanban UI, not
   Claude Code's `TaskCreate` tool. A hit is only in scope if the file makes a claim about
   **Claude Code's own behaviour**.

Tracked-only counts, control `ai-maestro` = 519 files:
`TaskCreate` 7 · `TodoWrite` 4 · `subagent_type` 8 · `SendMessage` 24 · `ListAgents` 2 ·
`pluginRoot` 3 · worktree-isolation 9 · "Task tool" 5.

## Evidence

Every line below is a command the coordinator ran itself, after the worker reported.

**Instrument note first.** My initial verdict-tally needle `grep -oE '\| *(APPLIED|OUT-OF-REPO|
AWARENESS|N/A) *\|'` returned EMPTY on unit 1 — the reports bold their verdicts and suffix them
(`**AWARENESS — real, unconfirmed risk**`), so the needle could never match. The instrument was
broken, not the report. Verdicts were counted by reading the reports.

**Unit 1 (0 APPLIED) — 4/4 spot-checks confirmed.**
- `grep -n CLAUDE_CODE_FORK_SUBAGENT lib/claude-settings-enforcer.ts` → `44:  CLAUDE_CODE_FORK_SUBAGENT: '1',` (its "enforcement now redundant, not wrong" claim holds).
- `grep -n handleTrustAutoAccept services/agents-core-service.ts` → defined `:1961`, fired once at `:2530` — confirms it is a one-shot, not a watcher (its #15 mid-session-worktree-trust risk is real and stays AWARENESS).
- `git grep -cI 'additionalMarketplaces\|allowedMarketplaces'` → **0**, control `extraKnownMarketplaces` → **16 files**. Confirms #8: no alias fallback exists at any read site.
- `grep -c sandbox .claude/settings.json` → **0**. Confirms the #20/#27/#28 N/A verdicts.
- Independently: `git grep -nI '\[ref\]'` (tracked, excl. design/chat_history) → **0**. Nothing here ever documented the superseded confirm-first `SendMessage` UX, so #3 has nothing to unwind.

**Unit 2 (2 APPLIED) — verified, corrected, and FIXED.**
- Worker's return line said "1 APPLIED"; its report body names **2**. The report is right. Self-report discrepancies are why the coordinator reads the artifact.
- Re-ran the census myself: `git grep -nI 'TaskCreate\|TodoWrite\|TaskUpdate\|TaskGet\|TaskList' -- ':!design' ':!.claude/chat_history' ':!reports'` → **19 hits / 12 files**, matching the worker.
- Read all 19 at their source lines. **Exactly 2 are mandates.** The other 10 files are same-name-different-thing or descriptive: `components/team-meeting/TaskCreateForm|TaskKanbanBoard|TaskPanel.tsx` (ai-maestro's own kanban React components), `lib/github-project.ts:312,359` (`CachedTaskList` interface), `lib/converter/types.ts:419` (`TaskCreated`/`TaskCompleted` event names), `lib/converter/rewrite/tools.ts:25` (`'TodoWrite': 'todo_write'` — a cross-client tool-name MAPPING that must stay, or converting historical transcripts breaks), `docs/JSONL-CONVERSATION-STRUCTURE.md` + `docs/DATA-PIPELINE-ARCHITECTURE.md:450` (analysis of already-ingested transcripts — still true of those transcripts).
- `git grep -cI CLAUDE_CODE_ENABLE_TODO_TOOLS` → **0**. The fleet sets the restore flag nowhere, so the mandates are genuinely dead as written.
- **Fixed both, tool-free rather than by reviving the tool.** `.claude/project/memory/trdd-conventions.md:41` now states the outcome ("tracked in the session… names the id") with the correction demoted to lesson `[^8]`; `.claude/agents/scenario-improvement-implementer.md:65` now says "Work them in `priority:` ascending order". Exporting `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` fleet-wide to keep two sentences literally true was rejected — that is reviving a withdrawn surface to protect prose.

**Unit 3 (0 APPLIED) — 2/2 confirmations checked.**
- `grep -n killSession services/element-management-service.ts` → `:9232`, inside DeleteAgent, before folder removal. Its "the directory-removed-under-a-live-session bug class was never reachable here" claim stands.
- `lib/memory-guard.ts:8` carries the documented hard SAFELIST protecting claude processes — confirms the SIGTERM/print-SDK entry cannot interact with our OOM guard.

**Unit 4 (0 APPLIED) — verdict upheld, census CORRECTED.**
- `git grep -cI headersHelper` over code → **0** (only 2 hits, both in the audit doc itself from a prior pass). The AWARENESS-not-APPLIED verdict is right: the gate is unreachable today.
- **But its call-site enumeration is short.** It named 5 (`element-management-service.ts:978,1908,4769`, `claude-adapter.ts:84,101`) while describing a changelog entry that gates `install` **and** `update`. My own `git grep -nI "'plugin', 'install'\|'plugin',\s*'update'" -- services lib` returns **9**: the 5 above plus `element-management-service.ts:1170,2210,4834` and `lib/fleet-plugins-update.ts:196`. Its follow-up ("consider `-y` if a marketplace adopts headersHelper") would have covered 5 of 9. The corrected list of 9 is what the audit doc carries.

**Unit 5 (0 APPLIED) — verified on a broader population than the worker used.**
- It scanned 835 `.md` agent/skill/command files for a UTF-8 BOM and found 0, positive-controlled against a synthetic BOM file. I re-ran the byte check over **all 2904 tracked files** — also 0. Broader population, same answer.
- `git grep -cI 'pluginRoot\|claudeMdExcludes'` → 3 files (`app/api/settings/element-content/route.ts`, `app/api/settings/mcp-discover/route.ts`, `lib/converter/emitters/shared.ts`), all emission-side, consistent with its AWARENESS verdict.
- Liveness note, since it ran ~10 min after the others finished: it wrote its report stub at 19:42 per the write-early contract, and at the point I checked it its transcript was 513 KB with an mtime 87 s old — alive, not frozen. It was left to finish rather than killed. A stub that never grew would have been decisive; a growing transcript is the opposite signal.

## Gate

**5 of 5 units verified. 206 entries, 2 APPLIED, both fixed and committed** (`f2825385`).
- Fixed: `.claude/project/memory/trdd-conventions.md` (+ lesson `[^8]`), `.claude/agents/scenario-improvement-implementer.md`.
- Integrated: `docs/CLAUDE-CODE-COMPATIBILITY-AUDIT.md` ninth-pass section; title and header anchor moved 2.1.224 → 2.1.240 with the unaudited gap stated in the header, not buried.
- Gates: `memgrep validate` + `lint` clean on the edited memory page (0 ERRORs); `trddgrep validate` unchanged at its known 2-ERROR baseline (`G6A54OYK`, `7123D51A`). No TypeScript touched — all three files are prose.

## Remaining

- **2.1.225–2.1.231 unaudited** — predates the user-supplied range. Now stated in the audit doc's own header rather than only here, so the "up to 2.1.240" title cannot be read as full coverage.
- **2.1.232 #8** — no read site falls back to `additionalMarketplaces`/`allowedMarketplaces`. Safe while AI Maestro is the only writer; open if anything outside it ever writes the alias form. Confirm by checking whether `/config` or `claude plugin marketplace add` ever emits the new key name.
- **2.1.232 #15** — `handleTrustAutoAccept` is a one-shot, and `isolation: worktree` creates a nested git tree mid-session. Confirm by driving one real worktree subagent spawn and `tmux capture-pane`-ing the parent for a second trust prompt.
- **2.1.238 headersHelper** — inactive today (0 declarers). If a marketplace adopts it, all **9** call sites need `-y`, not the 5 the worker report named.
