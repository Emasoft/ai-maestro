# Overnight Scenario Harness

Unattended overnight runner for AI Maestro UI scenarios, with:

1. **Bash-script fixture provisioning** — each scenario has `setup-SCEN-NNN.sh` and `cleanup-SCEN-NNN.sh` that run as child processes, bypassing Claude Code's permission system.
2. **Headless Claude CLI invocation** — scenarios are executed via `claude -p "<prompt>"` inside a dedicated tmux session so output can be monitored.
3. **Auto-continue on rate limits** — a watchdog bash process (`auto-continue-watchdog.sh`) tails the tmux pane, detects rate-limit signatures, waits 10 minutes, and injects `continue` + Enter via `tmux send-keys` (two separate commands — tmux requires them separated).
4. **Self-improvement loop** — after each scenario produces an `improvements.md`, an implementer agent (in a git worktree) reads all P0 proposals, implements them, rebuilds, and the harness re-runs affected scenarios to verify the improvements stuck.
5. **Atomic CI-style pipeline** — the master orchestrator (`run-all-scenarios.sh`) runs sequentially and survives session interruptions via a checkpoint file.

## Directory layout

```
overnight-harness/
├── README.md                         # This file
├── run-all-scenarios.sh              # Master orchestrator — run inside tmux
├── scripts/
│   ├── auto-continue-watchdog.sh     # Tmux rate-limit injection
│   ├── scenario-runner.sh            # Wraps one headless Claude invocation
│   ├── fixture-helpers.sh            # Shared functions for setup/cleanup
│   ├── kill-orphans.sh               # Clean stale tmux/agents before batch
│   └── apply-improvements.sh         # Worktree-based improvement implementer
├── scenarios/
│   ├── setup-SCEN-018.sh             # Example: creates fake github repos
│   ├── cleanup-SCEN-018.sh           # Example: deletes repos
│   ├── setup-SCEN-019.sh
│   ├── cleanup-SCEN-019.sh
│   └── ...
├── prompts/
│   ├── scenario-runner.prompt        # Master prompt template (claude -p)
│   └── improvement-implementer.prompt
├── state/
│   ├── checkpoint.json               # Resume state if interrupted
│   └── last-report-timestamp
└── logs/
    ├── master.log                    # Orchestrator log
    ├── watchdog.log                  # Auto-continue hook log
    └── SCEN-NNN-<timestamp>.log      # Per-scenario Claude output
```

## How to start an overnight run

```bash
# From project root, inside a tmux session named `aim-overnight`:
tmux new-session -d -s aim-overnight
tmux send-keys -t aim-overnight 'cd ~/ai-maestro && bash scripts_dev/overnight-harness/run-all-scenarios.sh 1-20 2>&1 | tee scripts_dev/overnight-harness/logs/master-$(date +%Y%m%d_%H%M%S).log' Enter

# In another terminal, start the watchdog:
bash scripts_dev/overnight-harness/scripts/auto-continue-watchdog.sh aim-overnight

# Watch progress:
tail -f scripts_dev/overnight-harness/logs/master-*.log
```

## How scenarios declare fixtures

A scenario file's YAML frontmatter can now include a `fixtures` list:

```yaml
---
number: 18
name: MAINTAINER lifecycle
...
fixtures:
  - github-repo:Emasoft/scen018-test-repo-alpha:with-buggy-python
  - github-repo:Emasoft/scen018-test-repo-beta:with-buggy-python
  - plugin:ai-maestro-maintainer-agent:v1.0.2
  - cleanup-agents-by-prefix: scen018-
---
```

`run-all-scenarios.sh` parses this and runs the matching resolver functions in `fixture-helpers.sh` during setup, and the inverse during cleanup. Scenarios without a `fixtures` block fall back to the legacy per-scenario setup-SCEN-NNN.sh / cleanup-SCEN-NNN.sh scripts.

## The auto-continue protocol

When the watchdog sees one of these signatures in the Claude tmux pane:

- `rate limit exceeded`
- `You've hit your limit`
- `credit balance is too low`
- `context too large`
- `Error: 429`
- `retry at`

it pauses for 10 minutes, then runs:

```bash
tmux send-keys -t aim-overnight "continue" C-m
```

`C-m` is the Enter key (the user correctly noted these must be two separate steps — `"continue\n"` is interpreted as literal text, not as "type then press return").

If the watchdog detects the same signature again within 60 seconds of the retry, it doubles the wait (20 min, then 40, capped at 4 hours). After 3 consecutive failures it writes `state/watchdog-failed.flag` and stops retrying — the overnight batch will resume from the next scenario on the next human-initiated run.

## The improvement loop

After scenarios 1-N complete, `run-all-scenarios.sh` does:

1. Aggregates all `tests/scenarios/reports/scenario_proposed-improvements_*.md` into one `pending-improvements.md`.
2. Spawns `apply-improvements.sh` which creates a worktree branch `overnight/improvements-<timestamp>` and invokes a Claude agent in that worktree with the `improvement-implementer.prompt`.
3. The agent implements each P0 item, runs `npx tsc --noEmit` + `yarn build` + `yarn test`, and commits.
4. The orchestrator then merges the worktree branch into `feature/team-governance` IF AND ONLY IF a "re-verification" run of the affected scenarios (the scenarios that produced the proposals) all pass.
5. If verification fails, the worktree is discarded and the proposals are logged as "unverified" in the final report.

## Idempotency and safety

- **No push to remote.** The harness never runs `git push`. All commits stay local until a human reviews.
- **Worktree isolation.** Improvement implementations happen in a disposable worktree, never on the main working branch.
- **Explicit file staging.** All `git add` calls use explicit paths (never `-A` or `.`).
- **Rule 6 still holds.** The scenario runner agent still drives the UI for scenario validation — bash scripts only touch fixtures and state, never the dashboard.
- **Cleanup is mandatory.** Every scenario MUST have a cleanup script. The orchestrator refuses to run a scenario whose cleanup script is missing.
