# Audit: .claude/ Writes + Rule 6 Violations — 2026-04-12

**Scope:** Read-only audit of every plugin/skill/agent that writes into `.claude/` (project or user scope) and every Rule 6 violator that bypasses the dashboard UI during scenario tests.

**Status:** AUDIT ONLY — no files modified.

---

## Summary

- **15 distinct write-offenders** writing into `.claude/` instead of `reports_dev/<name>/`. The worst offender is **emasoft-chat-history** (`pre_compact_export.py`) which has produced **365 files / 419 MB** in `~/ai-maestro/.claude/chat_history/` since 2026-02-15 and has polluted **12 other project folders** under `~/Code/` with the same pattern.
- The five **AI Maestro role-plugins (AMAMA, AMCOS, AMOA, AMAA, AMIA)** all write state files to `<cwd>/.claude/<plugin-namespace>/` via SessionStart/SessionEnd/Stop hooks that fire on every Claude Code session — by design but violating the user's `reports_dev/` policy.
- **6 user-scope agents** (`profiler.md`, `phoenix.md`, `surveyor.md`, `scout.md`, `scribe.md`, `pathfinder.md`) hardcode their output path to `$CLAUDE_PROJECT_DIR/.claude/cache/agents/<name>/`. The project directory `~/ai-maestro/.claude/cache/agents/kraken/` already contains 7 files from past runs.
- **Rule 6 ROOT VIOLATOR is the scenario file itself** — `tests/scenarios/SCEN-016_r18-change-client-plugin-continuity.scen.md` line 227 (S023) explicitly tells the test executor: *"temporarily rename/hide the source ai-maestro-plugin directory (e.g. move it aside with `mv`)"*. The forked `run-scenario-test` agent followed this instruction and produced the 12 `mv` `allow:` entries in `.claude/settings.local.json` (lines 16-27). The `run-scenario-test` SKILL.md correctly forbids this in §155-159, but the scenario .md file overrode that with explicit `mv` instructions. The skill's Rule 6 enforcement is non-binding when the scenario contradicts it.
- **Hygiene findings:** 2 stale `temp_git*`/`temp_github*` cache directories under `~/.claude/plugins/cache/`; 12 cross-project `.claude/chat_history/` pollution sites; 4 stale ai-maestro-assistant-manager-agent versions cached (2.6.7, 2.6.8, 2.6.9, 2.7.0) and 4 ai-maestro-plugin versions (2.3.0, 2.4.2, 2.5.0, 2.5.2).

---

## Part 1 — Plugins/skills writing to .claude/

| Plugin / Skill | File:Line | Pattern (verbatim) | Frequency | Correct Location |
|---|---|---|---|---|
| **emasoft-chat-history** (HOOK, PreCompact) | `~/.claude/plugins/cache/emasoft-plugins/emasoft-chat-history/1.1.7/scripts/pre_compact_export.py:823` | `export_dir = os.path.join(os.getcwd(), ".claude", "chat_history")` | **365 files / 419 MB** in ai-maestro/.claude/chat_history since 2026-02-15. Fires on EVERY auto/manual context compaction, in EVERY project. | `os.path.join(os.getcwd(), "reports_dev", "emasoft-chat-history")` |
| **ai-maestro-assistant-manager-agent (AMAMA)** (HOOK, SessionEnd) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-assistant-manager-agent/2.7.0/scripts/amama_session_end.py:42` | `return Path(cwd) / ".claude" / "amama"` | Writes `activeContext.md`, `progress.md`, `patterns.md` on every SessionEnd | `Path(cwd) / "reports_dev" / "amama"` |
| **AMAMA** (HOOK, Stop) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-assistant-manager-agent/2.7.0/scripts/amama_stop_check.py:36 + 372` | `return Path(cwd) / ".claude" / "amama"` then `report_path.write_text(json.dumps(response, indent=2)...)` | Writes report.json on every Stop | `Path(cwd) / "reports_dev" / "amama"` |
| **AMAMA** (HOOK, SessionStart) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-assistant-manager-agent/2.7.0/scripts/amama_session_start.py:42` | `return Path(cwd) / ".claude" / "amama"` | READS context. Indirect writer (creates dir if missing on first session). | `Path(cwd) / "reports_dev" / "amama"` |
| **ai-maestro-chief-of-staff (AMCOS)** (HOOK, SessionStart/End/Heartbeat/Stop) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/2.12.4/scripts/amcos_session_start.py:42`, `amcos_session_end.py:41`, `amcos_heartbeat_check.py:41`, `amcos_stop_check.py:35` | `return Path(cwd) / ".claude" / "chief-of-staff-state.local.md"` | Writes/updates state file on every session lifecycle event + UserPromptSubmit (heartbeat) + Stop (handoffs) | `Path(cwd) / "reports_dev" / "chief-of-staff" / "state.md"` |
| **AMCOS** (HOOK, Stop — handoffs) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/2.12.4/scripts/amcos_stop_check.py:143` | `handoffs_dir = Path(cwd) / ".claude" / "amcos" / "handoffs"` | Writes handoff files on Stop | `Path(cwd) / "reports_dev" / "amcos" / "handoffs"` |
| **ai-maestro-orchestrator-agent (AMOA)** (HOOK, PostToolUse Edit\|MultiEdit\|Write) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-orchestrator-agent/1.6.8/scripts/amoa_file_tracker.py:38 + 60` | `tracking_dir = project_root / ".claude" / "orchestrator"` then `with open(temp_file, "w"...)` | Writes tracking file on EVERY Edit/MultiEdit/Write tool use | `project_root / "reports_dev" / "orchestrator"` |
| **ai-maestro-architect-agent (AMAA)** | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-architect-agent/2.4.2/skills/amaa-planning-patterns/scripts/install_lsp.py:629` | `return Path.cwd() / ".claude" / "lsp-state.json"` | On-demand (skill invocation only, not hook) | `Path.cwd() / "reports_dev" / "architect" / "lsp-state.json"` |
| **AMOA** (skill `amoa-remote-agent-coordinator`) | `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-orchestrator-agent/1.6.8/skills/amoa-remote-agent-coordinator/scripts/install_lsp.py:635` | `return Path.cwd() / ".claude" / "lsp-state.json"` | On-demand | `Path.cwd() / "reports_dev" / "orchestrator" / "lsp-state.json"` |
| **claude-plugins-validation (CPV) `manage_plugin`** | `~/.claude/plugins/cache/emasoft-plugins/claude-plugins-validation/2.12.10/scripts/manage_plugin.py:775, 843, 860, 956, 1001` | `project_local = Path.cwd() / ".claude" / "settings.local.json"` (read+write) | On-demand via `cpv-manage` slash command. WRITES `settings.local.json` to enable/disable plugins (legitimate target — this is what CC requires). NOT a Rule 6 violation per se but is part of the "anyone touching settings.local.json from a script" category. | This file is the Claude Code spec — cannot be relocated. Acceptable. |
| **claude-plugins-validation `manage_registry`** | `~/.claude/plugins/cache/emasoft-plugins/claude-plugins-validation/2.12.10/scripts/manage_registry.py:328` | `project_settings = Path.cwd() / ".claude" / "settings.local.json"` | On-demand | Same — CC spec, acceptable. |
| **code-auditor-agent (CAA) `manage_plugin`** | `~/.claude/plugins/cache/emasoft-plugins/code-auditor-agent/3.2.21/scripts/manage_plugin.py:774, 842, 859` | Same pattern as CPV `manage_plugin` (forked code) | On-demand | Same — CC spec, acceptable. |
| **CAA `manage_registry`** | `~/.claude/plugins/cache/emasoft-plugins/code-auditor-agent/3.2.21/scripts/manage_registry.py:328` | Same as CPV `manage_registry` | On-demand | Same — CC spec, acceptable. |
| **profiler agent** (USER-SCOPE) | `~/.claude/agents/profiler.md:111` | `$CLAUDE_PROJECT_DIR/.claude/cache/agents/profiler/output-{timestamp}.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/profiler/` |
| **phoenix agent** (USER-SCOPE) | `~/.claude/agents/phoenix.md:91` | `$CLAUDE_PROJECT_DIR/.claude/cache/agents/phoenix/output-{timestamp}.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/phoenix/` |
| **surveyor agent** (USER-SCOPE) | `~/.claude/agents/surveyor.md:82` | `$CLAUDE_PROJECT_DIR/.claude/cache/agents/surveyor/output-{timestamp}.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/surveyor/` |
| **scout agent** (USER-SCOPE) | `~/.claude/agents/scout.md:96` | `$CLAUDE_PROJECT_DIR/.claude/cache/agents/scout/output-{timestamp}.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/scout/` |
| **scribe agent** (USER-SCOPE) | `~/.claude/agents/scribe.md:73` | `$CLAUDE_PROJECT_DIR/.claude/cache/scribe/latest-summary.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/scribe/` |
| **pathfinder agent** (USER-SCOPE) | `~/.claude/agents/pathfinder.md:50` | `$CLAUDE_PROJECT_DIR/.claude/cache/agents/pathfinder/output-{timestamp}.md` | Per-invocation | `$CLAUDE_PROJECT_DIR/reports_dev/pathfinder/` |
| **compound-learnings skill** (USER-SCOPE) | `~/.claude/skills/compound-learnings/SKILL.md:150 + 184 + 190` | `cat > $CLAUDE_PROJECT_DIR/.claude/rules/<name>.md` and `cat > $CLAUDE_PROJECT_DIR/.claude/hooks/<name>.sh` | On-demand | NA — these are LEGITIMATE writes to CC's standard `.claude/rules/` and `.claude/hooks/` directories. Acceptable for skill that legitimately installs new rules/hooks. NOT a violation of the user's policy (reports go to reports_dev/, but installed artifacts go where CC expects them). |
| **commit skill** (USER-SCOPE) | `~/.claude/skills/commit/SKILL.md:42` | `bash "$CLAUDE_PROJECT_DIR/.claude/scripts/generate-reasoning.sh"` (writes reasoning files to `.claude/reasoning/`) | On every commit | `$CLAUDE_PROJECT_DIR/reports_dev/commit-reasoning/` (the reasoning data is operational, not a CC spec file) |
| **finalize-session.py** (rechecker) | `~/.claude/plugins/cache/emasoft-plugins/rechecker-plugin/3.2.17/scripts/finalize-session.py:41 + 81 + 86` | `rechecker_dir = Path(".rechecker")` (NOT `.claude/`!) — writes `history.jsonl` and moves reports to `.rechecker/reports/<uuid>/` | Per recheck session | NOT a violation — writes to `.rechecker/`, not `.claude/`. Should still be moved to `reports_dev/rechecker/` per user policy. |
| **log-stop-failure.py** (rechecker, HOOK StopFailure) | `~/.claude/plugins/cache/emasoft-plugins/rechecker-plugin/3.2.17/scripts/log-stop-failure.py:29` | `log_dir = Path(cwd) / "reports_dev"` then `rechecker_api_errors.log` | On API failure | ALREADY CORRECT — writes to `reports_dev/rechecker_api_errors.log`. No change needed. |
| **log-subagent-tokens.py** (rechecker, HOOK SubagentStop) | `~/.claude/plugins/cache/emasoft-plugins/rechecker-plugin/3.2.17/scripts/log-subagent-tokens.py:82` | `log_dir = Path(project_dir) / ".rechecker"` | On every SubagentStop | NOT in `.claude/` — writes to `.rechecker/subagent-tokens.jsonl`. Should still move to `reports_dev/rechecker/` per user policy. |

**Notes on the table:**

- The `ai-maestro-hook.cjs` (the core hook in `ai-maestro-plugin`, NOT the role-plugins) writes ONLY to `~/.aimaestro/chat-state/<cwdHash>.json` and `~/.aimaestro/chat-state/hook-debug.log` — confirmed at line 100, 116, 130. **NOT a violator.**
- The `directory-guard.cjs` script in `ai-maestro-plugin` only READS `.claude/` paths to verify write boundaries — confirmed at lines 19, 24, 195, 196. **NOT a violator.**
- `pss_discover.py` (perfect-skill-suggester) only READS `.claude/` to discover skills — confirmed at lines 295, 339. **NOT a violator.**
- `count-tokens.py` (rechecker) only READS `~/.claude/projects/` jsonl conversation logs — confirmed at line 65. **NOT a violator.**

---

## Part 2 — Rule 6 violators

| Source | File:Line | Violating instruction (verbatim) | Suggested UI alternative |
|---|---|---|---|
| **SCEN-016 scenario file (ROOT CAUSE)** | `~/ai-maestro/tests/scenarios/SCEN-016_r18-change-client-plugin-continuity.scen.md:227` | `Reset the agent's client back to Claude via a second PATCH, verify it succeeds. Then temporarily rename/hide the source ai-maestro-plugin directory (e.g. move it aside with mv). Attempt to change client to Gemini.` | The R18.4 abort-before-uninstall negative test cannot be done via the current UI. Add a backend test endpoint `POST /api/test/simulate-missing-plugin` that hides the plugin in-memory only (no filesystem mutation), runs the ChangeClient call, then unhides. Or rewrite SCEN-016 S023 to invoke a *unit test* of the conversion service (not a UI scenario at all — this branch of the pipeline is not user-reachable). |
| **SCEN-016 settings.local.json residue** | `~/ai-maestro/.claude/settings.local.json:16-27` | 12 `Bash(mv ...scen016-hidden...)` `allow:` entries earned by the forked `run-scenario-test` agent during the SCEN-016 run on 2026-04-12 | These should be removed by the user once SCEN-016 is fixed; they are evidence of the violation, not new violations themselves. |
| **run-scenario-test SKILL** | `~/.claude/skills/run-scenario-test/SKILL.md:155-164` (Hard rules section) | The skill DOES forbid filesystem mutations: `STICK-TO-UI (Rule 6): every mutation goes through Chrome DevTools MCP. Read-only verification via curl/file-read is fine. Bash rm, tmux kill-session, direct settings file edits — forbidden.` and `Never bash rm -rf an agent folder.` (line 93) | NOT a violator — the skill is correct. The bug is that scenario files can override the skill's policy. The skill should be tightened to **refuse to execute any step whose Action contains ` mv `, ` rm `, `kill-session`, etc.** and instead loop back to FIX-AS-YOU-GO with a structural-fix path. |
| **SCENARIOS_TESTS_RULES.md (the canonical rules file) — incidental** | `~/ai-maestro/tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 6 section | Rule 6 itself is correctly written (`NEVER bypass the UI`). The exception ("Reading existing state is allowed") is fine. **NOT a violator.** | NA |

### Other plugin/agent/skill bash mutations (all incidental/legitimate)

- The user-scope `compound-learnings` skill writes to `$CLAUDE_PROJECT_DIR/.claude/rules/<name>.md` and `$CLAUDE_PROJECT_DIR/.claude/hooks/<name>.sh` (lines 150, 184). These are *legitimate installations* of new rules/hooks — they need to live where Claude Code expects them. **Not a Rule 6 violation** because they only run when the user explicitly invokes the compound-learnings flow, not during scenario tests.
- No Rule 6 violations found in the user-scope agents (`kraken.md`, `aegis.md`, `phoenix.md`, `arbiter.md`, etc.) — they all write outputs to `reports_dev/<name>/` or `.claude/cache/agents/<name>/` (the latter is a Part 1 issue, not a Rule 6 issue).
- No Rule 6 violations in the AMAMA/AMCOS/AMOA/AMAA/AMIA hook scripts — they only write state files (Part 1 issue), they don't `mv`/`rm`/curl-mutate.
- No Rule 6 violations in the rechecker scripts.

**Verdict:** The ONLY Rule 6 violators in the system are (1) the SCEN-016 scenario file's S023 step which authorized the `mv` commands, and (2) the residue in `.claude/settings.local.json`. Everything else is correctly read-only or legitimately writing to its own directories.

---

## Part 3 — Hygiene findings

### 3a. Duplicate / stale plugin caches under `~/.claude/plugins/cache/`

| Directory | Reason |
|---|---|
| `temp_git_1775738032298_eh9cnm/` | Stale temp clone from a `claude plugin marketplace add` operation. Contains a partial `claude-skills` repo. Should be removed. |
| `temp_github_1775928887949_plwbr5/` | Stale temp github clone. Only has README.md and LICENSE. Should be removed. |
| `ai-maestro-plugins/ai-maestro-plugin/` | 4 versions cached: 2.3.0, 2.4.2, 2.5.0, 2.5.2 — only the highest is active, the rest are dead weight. |
| `ai-maestro-plugins/ai-maestro-assistant-manager-agent/` | 4 versions cached: 2.6.7, 2.6.8, 2.6.9, 2.7.0. |
| `ai-maestro-plugins/ai-maestro-chief-of-staff/` | 2 versions: 2.12.3, 2.12.4. |
| `ai-maestro-plugins/ai-maestro-integrator-agent/` | 2 versions: 1.2.7, 1.2.8. |
| `emasoft-plugins/llm-externalizer/` | At least 2 versions: 3.9.33, 3.9.51, 3.9.85 (verified in grep output). |

Recommendation: `claude plugin update --all` followed by a cache prune of any subdirectory whose version isn't the current one in `marketplace.json`.

### 3b. Cross-project `.claude/chat_history/` pollution (the emasoft-chat-history hook)

The PreCompact hook fires in EVERY project where Claude Code is run with this plugin enabled. It has polluted **13 known project folders**:

| Project | Path |
|---|---|
| ai-maestro | `~/ai-maestro/.claude/chat_history/` (419 MB, 365 files) |
| llm-externalizer | `~/Code/llm-externalizer/.claude/chat_history/` (11 MB) |
| SKILL_FACTORY | `~/Code/SKILL_FACTORY/.claude/chat_history/` |
| EMASOFT-INTEGRATOR-AGENT | `~/Code/EMASOFT-INTEGRATOR-AGENT/.claude/chat_history/` |
| EMASOFT-CODE-AUDITOR-AGENT | `~/Code/EMASOFT-CODE-AUDITOR-AGENT/.claude/chat_history/` |
| EMASOFT-ARCHITECT-AGENT | `~/Code/EMASOFT-ARCHITECT-AGENT/.claude/chat_history/` |
| CLAUDE-PLUGIN-VALIDATION | `~/Code/CLAUDE-PLUGIN-VALIDATION/.claude/chat_history/` |
| token-reporter-plugin | `~/Code/token-reporter-plugin/.claude/chat_history/` |
| EMASOFT-ASSISTANT-MANAGER | `~/Code/EMASOFT-ASSISTANT-MANAGER/.claude/chat_history/` |
| rechecker-plugin | `~/Code/rechecker-plugin/.claude/chat_history/` |
| EMASOFT-CHIEF-OF-STAFF | `~/Code/EMASOFT-CHIEF-OF-STAFF/.claude/chat_history/` |
| EMASOFT-PROGRAMMER-AGENT | `~/Code/EMASOFT-PROGRAMMER-AGENT/.claude/chat_history/` |
| EMASOFT-ORCHESTRATOR-AGENT | `~/Code/EMASOFT-ORCHESTRATOR-AGENT/.claude/chat_history/` |

Recommendation: Disable or uninstall `emasoft-chat-history@emasoft-plugins` plugin until line 823 is patched to use `reports_dev/emasoft-chat-history/`.

### 3c. Other `os.getcwd() + '/.claude'` writers (the `pre_compact_export.py` pattern)

Searching for any code that uses `os.getcwd()` (or `Path.cwd()`/`process.cwd()`) joined with `.claude` for WRITES:

| File | Line | Write target |
|---|---|---|
| **emasoft-chat-history `pre_compact_export.py`** | 823 | `os.path.join(os.getcwd(), ".claude", "chat_history")` |
| **AMAMA hook scripts** (3 files × multiple versions) | various | `Path(cwd) / ".claude" / "amama"` (cwd from stdin JSON, equivalent to `getcwd`) |
| **AMCOS hook scripts** (5 files × 2 versions) | various | `Path(cwd) / ".claude" / "chief-of-staff-state.local.md"` and `Path(cwd) / ".claude" / "amcos" / "handoffs"` |
| **AMOA `amoa_file_tracker.py`** | 38 | `project_root / ".claude" / "orchestrator"` (project_root resolved from cwd) |
| **AMAA / AMOA `install_lsp.py`** | 629 / 635 | `Path.cwd() / ".claude" / "lsp-state.json"` |
| **Project `.claude/cache/agents/{kraken,spark}/`** | (output, not script) | populated by user-scope `kraken.md`, `spark.md` etc. when their `$CLAUDE_PROJECT_DIR/.claude/cache/agents/<name>/` output paths are used |

### 3d. Project `~/ai-maestro/.claude/` current contents

```
agents/         (empty)
cache/agents/   (kraken/ with 7 output files, spark/ empty)
chat_history/   (419 MB, 365 files — emasoft-chat-history pollution)
rules/          (1 file: SCENARIOS_TESTS_RULES.md symlink to tests/scenarios/)
worktrees/      (16 entries — possibly stale)
settings.local.json   (27 allow entries, 12 of them mv-violations)
```

The `.claude/` directory is gitignored, so this is local-only pollution but it's still consuming disk and confusing the dashboard.

---

## Recommended actions

### Critical (P0)

1. **Patch `emasoft-chat-history` `pre_compact_export.py:823`** to write to `os.path.join(os.getcwd(), "reports_dev", "emasoft-chat-history")` instead of `.claude/chat_history`. Then bump version, push to its repo, run `claude plugin update emasoft-chat-history@emasoft-plugins`.
2. **Delete or fix SCEN-016 line 227** (the `mv`/hide instructions). Replace with a unit-test invocation, or convert S023 into a backend test that calls the ChangeClient pipeline directly with a mocked filesystem snapshot — never via the UI executor.
3. **Remove the 12 `mv ...scen016-hidden` allow entries** from `~/ai-maestro/.claude/settings.local.json` (lines 16-27).
4. **Tighten the `run-scenario-test` skill** so it refuses to execute ANY step whose `Action` field contains `mv `, `rm `, `kill-session`, `curl -X DELETE`, `curl -X PATCH`, etc. — and instead applies Rule 4 (FIX-AS-YOU-GO) to mark the scenario file itself as needing a refactor.

### High (P1)

5. **Patch all 5 AI Maestro role-plugins** (AMAMA, AMCOS, AMOA, AMAA, AMIA) to write their state files under `<cwd>/reports_dev/<plugin-namespace>/` instead of `<cwd>/.claude/<plugin-namespace>/`. This is the largest write-volume offender after emasoft-chat-history. Each plugin needs an independent PR/version-bump because they live in separate Emasoft repos.
6. **Patch the 6 user-scope agents** (`profiler.md`, `phoenix.md`, `surveyor.md`, `scout.md`, `scribe.md`, `pathfinder.md`) to use `$CLAUDE_PROJECT_DIR/reports_dev/<agent-name>/` instead of `$CLAUDE_PROJECT_DIR/.claude/cache/agents/<agent-name>/`. These are static .md files in `~/.claude/agents/` — direct edits with version control via the user.
7. **Move existing `~/ai-maestro/.claude/chat_history/` (419 MB) to `~/ai-maestro/reports_dev/chat_history-archive/`** to free disk space and remove it from `.claude/` pollution.
8. **Move `~/ai-maestro/.claude/cache/agents/kraken/` (7 files) to `~/ai-maestro/reports_dev/kraken/`** (or simply delete after archiving — they're old run outputs).

### Medium (P2)

9. **Patch `commit` user-scope skill** to write its reasoning files to `$CLAUDE_PROJECT_DIR/reports_dev/commit-reasoning/` instead of `$CLAUDE_PROJECT_DIR/.claude/reasoning/` (via the `generate-reasoning.sh` script it calls).
10. **Patch the rechecker plugin** to write `history.jsonl`, `subagent-tokens.jsonl`, and reports under `reports_dev/rechecker/` instead of `.rechecker/` — the user's policy is `reports_dev/<plugin-name>/`, not `.<plugin-name>/`.
11. **Add a project-level rule** at `~/.claude/rules/no-claude-folder-writes.md` documenting that NO plugin/skill/agent may write to `.claude/` (project or user) except for: legitimate CC spec files (`settings.local.json`, `rules/*.md`, `hooks/*.sh`, `agents/*.md`, `commands/*.md`, `skills/`). All operational data goes to `reports_dev/<name>/`.

### Low (P3)

12. **Prune duplicate plugin cache versions** — keep only the active version for each of the 6 ai-maestro role plugins + ai-maestro-plugin + llm-externalizer. Remove `temp_git_1775738032298_eh9cnm/` and `temp_github_1775928887949_plwbr5/` from `~/.claude/plugins/cache/`.
13. **Clean up cross-project `.claude/chat_history/` pollution** in the 12 other `~/Code/` projects — once the plugin is patched.
14. **Audit the user-scope `.claude/agents/` directory** for unused/legacy agents. Several files are >300 KB (`data-cleaning-specialist.md`, `data-scientist.md`, etc.) and last touched 2026-02-05 — likely unused leftovers.

---

## Verification checklist (for the user / maintainer)

- [ ] After patching `pre_compact_export.py`, run a manual `/compact` in the ai-maestro project and verify the new export lands in `reports_dev/emasoft-chat-history/` not `.claude/chat_history/`.
- [ ] After patching the 5 role-plugin hooks, start an AMAMA-equipped agent in a fresh project and verify `<cwd>/reports_dev/amama/activeContext.md` is created instead of `<cwd>/.claude/amama/activeContext.md`.
- [ ] After patching the 6 user-scope agents, invoke each agent in a test project and verify the output lands under `reports_dev/<agent-name>/`.
- [ ] After fixing SCEN-016, re-run the scenario via `run-scenario-test` and verify NO `mv` `allow:` entries are added to `.claude/settings.local.json`.
- [ ] After tightening `run-scenario-test` SKILL, attempt to run a hand-crafted scenario step containing `mv ` and verify the skill refuses to execute it.
