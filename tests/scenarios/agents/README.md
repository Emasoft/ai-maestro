# tests/scenarios/agents/ — spec docs for scenario-driving agents

This folder contains architecture notes for the agents the AI Maestro scenario harness uses.

**As of 2026-10-20 the executable definitions no longer live in this repo.** They were moved into the `web-scenario-tester` plugin (marketplace `ai-maestro-plugins`), where every skill and agent carries an `amwst-` prefix. The plugin is a **prerequisite** of the harness: a clone that has not installed it has no scenario skills or agents at all.

## Prerequisite: install the plugin

```bash
claude plugin marketplace add Emasoft/ai-maestro-plugins
claude plugin install web-scenario-tester ai-maestro-plugins
```

The marketplace entry for `web-scenario-tester` currently resolves to **v0.1.11** (the `version` field in `ai-maestro-plugins/.claude-plugin/marketplace.json` is kept in sync by that marketplace's `update-plugin-version` workflow). The plugin's own releases are tagged `v0.1.x` in `Emasoft/ai-maestro-web-scenario-tester`.

## Canonical source: the `web-scenario-tester` plugin

The scenario runner, improvement implementer, and their supporting skills/scripts/rules ship in the `web-scenario-tester` plugin, under `amwst-`-prefixed names:

| Component | Where it lives now |
|-----------|--------------------|
| **Agents** | plugin agents `amwst-scenario-runner`, `amwst-scenario-improvement-implementer`, `amwst-scenario-proposer`, `amwst-parallel-worker-agent`, `amwst-parallel-tester-agent` |
| **Skills** | plugin skills `amwst-run-scenarios-batch`, `amwst-run-scenario`, `amwst-create-scenario`, `amwst-edit-scenario`, `amwst-validate-scenario`, `amwst-improve-scenario`, `amwst-implement-scenarios-proposals`, `amwst-scenarios-rules`, `amwst-step-batch`, `amwst-region-capture` (plus the run-time phase skills `amwst-phase-execute`, `amwst-phase-fixasyougo`, `amwst-phase-proposals`) |
| **Write-guard** | plugin `hooks/hooks.json` → `${CLAUDE_PLUGIN_ROOT}/scripts/amwst_subagent-write-guard.sh` (plugin-scoped `PreToolUse` hook) |
| **Rules** | plugin `references/write-guard-rule.md`, plugin `references/SCENARIOS_TESTS_RULES.md` (the bundled text — currently BEHIND this repo's copy, see below) |
| **Engine scripts** | plugin `scripts/` — seeded/copied into `tests/scenarios/scripts/` by the plugin's `init-scenarios-folder.sh` |

The plugin ships the rules doc as `${CLAUDE_PLUGIN_ROOT}/references/SCENARIOS_TESTS_RULES.md`, and `amwst-scenarios-rules` reads that bundled copy; a consuming project may override it with its own `tests/scenarios/SCENARIOS_TESTS_RULES.md`. This repo keeps one, and it is currently AHEAD of the bundled copy — the bundled v0.1.11 copy lacks Rule 0.b ("OBSERVE, DON'T DRIVE"), which the repo's copy carries. So the two texts are NOT interchangeable: refreshing this repo's copy from the plugin would DROP Rule 0.b. Reconcile by pushing the repo's text INTO the plugin, never by pulling the plugin's text down.

## Invocation from the main Claude Code session

```text
/amwst-run-scenarios-batch 16-20              # via the plugin skill
/amwst-run-scenarios-batch 16-20 --improve    # run + implement this batch's approved P0 proposals in worktrees
"Create a new scenario for <feature>"         # triggers the amwst-create-scenario skill
"Edit SCEN-018 to add a cleanup step"         # triggers the amwst-edit-scenario skill
"Improve SCEN-016"                            # triggers the amwst-improve-scenario skill
"Implement proposals from scenario 18"        # triggers the amwst-implement-scenarios-proposals skill
```

Sub-agents are spawned via the Agent tool (not `claude -p`), inheriting the parent Claude Code session.

## The write-guard DOES travel with the plugin

The plugin ships a **plugin-scoped `PreToolUse` hook** (`hooks/hooks.json` → `scripts/amwst_subagent-write-guard.sh`) that confines scenario subagents to the project root, the system scratch dirs, and any root listed in `scenarios.config.json` → `writeGuardAllowlist`. It covers `Bash|Write|Edit|MultiEdit|NotebookEdit`.

**It is SENTINEL-GATED, and that gate is what makes a plugin-scoped hook safe.** The guard is inert unless `${CLAUDE_PROJECT_DIR}/.claude/scenario_is_running.json` exists: the run owner (`amwst-run-scenario` / `amwst-run-scenarios-batch`) writes that sentinel when a run STARTS and deletes it when the run COMPLETES. With no sentinel the hook exits 0 immediately, so ordinary non-scenario work in any project with the plugin enabled is untouched. The sentinel must be gitignored — the plugin's `init-scenarios-folder.sh` adds it.

Why the gate is needed: plugin-shipped agents cannot carry a `hooks:` field in their frontmatter (Claude Code ignores it — see `.claude/rules/prevent-subagents-to-write-outside.md`). A plugin-level `hooks/hooks.json` is a different mechanism and IS honoured, so the plugin enforces the guard without needing a project-scoped agent shadow.

## Per-project fixture scripts

The project provides per-scenario fixture scripts at `tests/scenarios/scripts/`:

| Script | Purpose |
|--------|---------|
| `fixture-helpers.sh` | Shared functions (`fixture_github_repo`, `fixture_delete_agents_by_prefix`, `fixture_kill_tmux_by_prefix`, `fixture_snapshot_aim_state`) |
| `kill-orphans.sh` | One-shot cleanup of stale `scen*` tmux sessions and registry entries |
| `setup-SCEN-NNN.sh` | Per-scenario fixture provisioning (one per scenario that needs fixtures) |
| `cleanup-SCEN-NNN.sh` | Per-scenario cleanup safety net |
| `setup-overnight-batch.sh` / `cleanup-overnight-batch.sh` | Master batch bookends |

These are pre-approved in `.claude/settings.json` `permissions.allow` so the scenario runner can invoke them without interactive approval. The skills call them via relative paths (`./tests/scenarios/scripts/setup-SCEN-<padded-id>.sh`) when the file exists.

## Related documents

- `tests/scenarios/SCENARIOS_TESTS_RULES.md` — the 15 scenario execution rules (Rule 6 STICK-TO-UI, Rule 13 AUTONOMOUS-PROTOCOL, etc.)
- `tests/scenarios/scripts/README.md` — fixture script architecture and per-scenario pattern
- `.claude/rules/prevent-subagents-to-write-outside.md` — why hooks live in agent frontmatter, and the plugin-hook alternative the scenario harness now uses

## Migrating from the retired in-repo harness (2026-10-20)

On 2026-10-20 the scenario harness's EXECUTABLE definitions (skills, agents, hook wiring) moved OUT of this repo and INTO the `web-scenario-tester` plugin (marketplace `ai-maestro-plugins`, v0.1.11), under `amwst-`-prefixed names. This repo now holds only the scenario DEFINITIONS (`tests/scenarios/SCEN-*.scen.md`), the reports they produce, and the per-project fixture scripts.

| Retired entry point | Current equivalent | Where it lives now |
|-----------------|---------------------|---------------------------|
| `run-scenarios-batch` (skill) | `amwst-run-scenarios-batch` (invoked as `/amwst-run-scenarios-batch 16-20`) | plugin skill `amwst-run-scenarios-batch` |
| `run-scenario-test` (skill, user scope — never in this repo) | removed; the single-scenario path is the plugin skill `amwst-run-scenario`, which forks one runner per scenario | plugin skill `amwst-run-scenario` → plugin agent `amwst-scenario-runner` |
| `scenario-runner` (agent) | `amwst-scenario-runner` | plugin `agents/amwst-scenario-runner.md` |
| `scenario-improvement-implementer` (agent) | `amwst-scenario-improvement-implementer` | plugin `agents/amwst-scenario-improvement-implementer.md` |
| project-scoped write-guard hook | the plugin ships its OWN write-guard | plugin `hooks/hooks.json` → `${CLAUDE_PLUGIN_ROOT}/scripts/amwst_subagent-write-guard.sh` (sentinel-gated, see below) |
| the in-repo rules copy as the harness's rules source | the plugin's bundled rules doc — the push direction is already stated under "Canonical source" above, so it is not repeated here | plugin `references/SCENARIOS_TESTS_RULES.md` (full text), pointed at by plugin skill `amwst-scenarios-rules` |

**The write-guard moved, but this repo's copy is NOT dead code.** The plugin's `hooks/hooks.json` guard is the one that now protects scenario subagents (it is inert unless `${CLAUDE_PROJECT_DIR}/.claude/scenario_is_running.json` exists). This repo's `.claude/scripts/subagent-write-guard.sh` is still exercised: `tests/unit/subagent-write-guard.test.ts` runs `.claude/scripts/test-subagent-write-guard.sh`, which drives that script. Do not delete it.
