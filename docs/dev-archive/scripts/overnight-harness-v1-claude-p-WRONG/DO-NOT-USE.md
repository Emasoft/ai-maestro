# DO NOT USE — wrong architecture

This folder contains the v1 overnight harness which used `claude --print -p` to invoke Claude headlessly per scenario. **That approach is wrong** because:

1. `claude -p` and `claude --worktree -p` invoke the standalone Claude API and burn API credits — they do **not** use the Pro Max 20x subscription that this user has.
2. Each scenario got its own claude process → no continuous context, full restart overhead.
3. The harness duplicated infrastructure (`scenario-runner.sh`, `apply-improvements.sh`, `auto-continue-watchdog.sh`) for things the parent Claude Code session can do natively via the Agent tool with `mode: bypassPermissions` and `isolation: worktree`.

## The correct approach

Use the **scenario-batch-runner agent** at `tests/scenarios/agents/scenario-batch-runner.md`. The parent Claude Code session reads that file and spawns a single `general-purpose` agent via the Agent tool with the file content as the prompt. The forked agent inherits the user's subscription and runs all scenarios in one continuous context, calling pre-approved bash scripts at `tests/scenarios/scripts/setup-SCEN-NNN.sh` and `cleanup-SCEN-NNN.sh` for fixture provisioning while driving Chrome via CDP for the scenario steps.

The bash scripts ARE pre-approved in `~/.claude/settings.json` `permissions.allow` — they bypass Claude Code's permission system without needing user confirmation, exactly as the user requested.

## What stays useful from this folder

The bash scripts (`fixture-helpers.sh`, `kill-orphans.sh`, `setup-SCEN-018.sh`, `cleanup-SCEN-018.sh`) were COPIED to `tests/scenarios/scripts/` (with paths fixed). The originals here are kept only for historical reference per RULE 0.2 (no deletion from `_dev` folders).

## Migration date

Renamed from `overnight-harness/` to `overnight-harness-v1-claude-p-WRONG/` on 2026-04-13 after user feedback rejected the `claude -p` approach.
