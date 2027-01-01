# Scenario skill reference sweep — `amwst-` plugin rename

**Date:** 2026-10-20
**Scope:** 5 files, live (non-historical) references to the scenario skills/agents that were
removed from this repo's `.claude/skills/` and `.claude/agents/` and moved into the
`web-scenario-tester` plugin (marketplace `ai-maestro-plugins`) with an `amwst-` prefix.
**Out of scope (left untouched):** `design/**`, `.claude/settings.json`,
`.claude/rules/lessons-verification.md`, `.claude/rules-reference/lessons-verification-full.md`,
`lib/**`, `services/**`, `tests/unit/**`, `tests/security/**`, `tests/governance/**`.

**Tooling note.** The installed `fastedit` is 0.5.0 and has no `--expect` / `--replace` flags;
it exposes `--replace-literal`, `--insert-before`, `--insert-after` and `--lines FROM:TO`.
All edits below were made with those, and confirmed with `fastedit diff <file>`.

**Fastedit refusals:** 3 (all recovered by an alternative fastedit flag, so no file was left
half-edited):

1. `fastedit edit tests/scenarios/agents/README.md --expect "…" --replace "…"` →
   `fastedit: error: unrecognized arguments: --expect …` — the flag does not exist in 0.5.0.
   Recovered with `--replace-literal`.
2. `fastedit edit tests/scenarios/SCENARIOS_TESTS_RULES.md --replace-literal '<Phase 3 row>' …` →
   `Error: literal not found: … -- the --replace-literal anchor matches a line's full stripped
   content` — the row contains an escaped `\|` inside a Markdown table cell, so the literal
   did not match byte-for-byte. Recovered with `--lines 1154:1154 --snippet @file`.
3. `fastedit edit … --insert-after '…' --snippet ''` (blank-line insertion) →
   `Error: the snippet is empty; there is nothing to insert.` Recovered with
   `--replace-literal` + a snippet file whose first line is blank.

---

## 1. `tests/scenarios/agents/README.md`

| Line | Before | After |
|---|---|---|
| 3 | `This folder contains architecture notes for the agents the AI Maestro scenario harness uses. **The executable definitions live directly in the project under `.claude/`** and are git-tracked, so they ship with every clone of the repo — no plugin install required.` | `This folder contains architecture notes for the agents the AI Maestro scenario harness uses.` |
| 5 (new) | — | `**As of 2026-10-20 the executable definitions no longer live in this repo.** They were moved into the `web-scenario-tester` plugin (marketplace `ai-maestro-plugins`), where every skill and agent carries an `amwst-` prefix. The plugin is registered in the marketplace but is **not yet installed** — the `/amwst-*` slash commands below only work once it is installed, and the old `/run-scenarios-batch` style commands no longer exist.` |
| 7 | `## Canonical source: project-scoped `.claude/` definitions` | `## Canonical source: the `web-scenario-tester` plugin` |
| 9 | `The scenario runner, improvement implementer, and their supporting skills/scripts/rules are all project-scope artifacts under `.claude/`, shared across all developers via git:` | `… now ship in the `web-scenario-tester` plugin (marketplace `ai-maestro-plugins`), under `amwst-`-prefixed names:` |
| 13 | `\| **Agents** (2) \| `.claude/agents/scenario-runner.md`, `.claude/agents/scenario-improvement-implementer.md` \|` | `\| **Agents** (2) \| plugin agent `amwst-scenario-runner`, plugin agent `amwst-scenario-improvement-implementer` (also `amwst-parallel-worker-agent`, `amwst-parallel-tester-agent`) \|` |
| 14 | `\| **Skills** (6) \| `.claude/skills/run-scenarios-batch/`, `create-scenario/`, `edit-scenario/`, `improve-scenario/`, `implement-scenarios-proposals/`, `scenarios-rules/` \|` | `\| **Skills** (8) \| plugin skills `amwst-run-scenarios-batch`, `amwst-create-scenario`, `amwst-edit-scenario`, `amwst-improve-scenario`, `amwst-implement-scenarios-proposals`, `amwst-scenarios-rules`, `amwst-step-batch`, `amwst-region-capture` \|` |
| 19 | `Project-scope placement means: any developer who clones ai-maestro gets the full scenario harness automatically, and Claude Code auto-loads these definitions when invoked inside the repo.` | `Plugin placement means: the harness now requires the `web-scenario-tester` plugin to be installed (it is registered in the `ai-maestro-plugins` marketplace, but not yet installed here). Until it is installed, the `amwst-` skills and agents are not available in this repo.` |
| 24 | `/run-scenarios-batch 16-20                    # via the skill (preferred)` | `/amwst-run-scenarios-batch 16-20            # via the plugin skill (preferred; needs the plugin installed)` |
| 25 | `/run-scenarios-batch 16-20 --improve          # run + promote this batch's P0 proposal TRDDs (design/proposals/ -> planned) + implement in worktree` | `/amwst-run-scenarios-batch 16-20 --improve    # run + promote …` (same comment) |
| 26 | `"Create a new scenario for <feature>"         # triggers create-scenario skill` | `… # triggers the amwst-create-scenario skill` |
| 27 | `"Edit SCEN-018 to add a cleanup step"         # triggers edit-scenario skill` | `… # triggers the amwst-edit-scenario skill` |
| 28 | `"Improve SCEN-016"                            # triggers improve-scenario skill` | `… # triggers the amwst-improve-scenario skill` |
| 29 | `"Implement proposals from scenario 18"        # triggers implement-scenarios-proposals skill` | `… # triggers the amwst-implement-scenarios-proposals skill` |

Unchanged on purpose: the **Scripts**, **Rules** and **Settings** rows — those still live under
`.claude/` in this repo.

## 2. `tests/scenarios/agents/scenario-batch-runner.md`

| Line | Before | After |
|---|---|---|
| 13–14 | `> surface is `.claude/skills/run-scenarios-batch/` dispatching` | `> surface is the plugin skill `amwst-run-scenarios-batch` (from the` / `> `web-scenario-tester` plugin) dispatching` |
| 15 | `> `.claude/agents/scenario-runner.md` (one scenario per agent). Kept only as a` | `> the plugin agent `amwst-scenario-runner` (one scenario per agent). Kept only as a` |

The surrounding DEPRECATED banner is untouched.

## 3. `tests/scenarios/SCENARIOS_TESTS_RULES.md`

| Line | Before | After |
|---|---|---|
| 1154 (Phase 3 table row) | `The user invokes `/run-scenarios-batch --improve <batch_id\|range>` OR `/implement-scenarios-proposals`. The `scenario-improvement-implementer` agent runs in `isolation: worktree` for each approved proposal TRDD.` | `The user invokes `/amwst-run-scenarios-batch --improve <batch_id\|range>` OR `/amwst-implement-scenarios-proposals`. The `amwst-scenario-improvement-implementer` agent runs in `isolation: worktree` for each approved proposal TRDD. (Both slash commands come from the `web-scenario-tester` plugin — registered in the `ai-maestro-plugins` marketplace but NOT yet installed, so they work only once the plugin is installed.)` |
| 1396–1397 (Phase 3 prose) | `After approving, run /run-scenarios-batch --improve <batch_id> (or` / `/implement-scenarios-proposals). One worktree per approved proposal TRDD; each` | `After approving, run /amwst-run-scenarios-batch --improve <batch_id> (or` / `/amwst-implement-scenarios-proposals). One worktree per approved proposal TRDD; each` |

Note: the first `--lines 1396:1397` splice left a duplicated trailing line 1398/1399
(`commit cites TRDD-<id8>; …`); the extra copy was deleted with
`fastedit edit … --lines 1399:1399 --delete`. Verified in the final read-back.

Other `run-scenarios-batch` / `scenario-improvement-implementer` mentions in this file (lines
993, 1281, 1288, 1334, 1428, 1725, 1811–1812) are **not** live invocation instructions —
they are agent-name mentions, historical/deprecation prose, or a rollout-history section
describing the 2026-04-19 rollout that put the definitions under `.claude/`. They were left
alone per the task's "fix ONLY these live references" scope.

## 4. `tests/scenarios/scripts/generate-consolidated-proposals.sh`

| Line | Before | After |
|---|---|---|
| 172 | `echo "/run-scenarios-batch --improve ${BATCH_ID}"` | `echo "/amwst-run-scenarios-batch --improve ${BATCH_ID}"` |

`bash -n` on the script: syntax OK.

## 5. `tests/scenarios/PRE-FLIGHT-AUDIT_2026-04-19.md`

Dated historical audit — its findings were **not** rewritten. A superseded note was added
directly after the title:

```
> **⚠ SUPERSEDED (2026-10-20).** The scenario skills and agents this audit
> examines were removed from `.claude/skills/` and `.claude/agents/` in this repo on
> 2026-10-20. They now live in the `web-scenario-tester` plugin (marketplace
> `ai-maestro-plugins`) under `amwst-`-prefixed names, so every skill path and
> command name below is HISTORICAL. The live batch skill is
> `amwst-run-scenarios-batch` — and the plugin is registered in the marketplace but
> NOT yet installed, so the `/amwst-*` slash commands work only after installation.
> The audit's findings themselves are left as written.
```

A blank line follows the blockquote so the intro paragraph is not absorbed into it.

---

## Verification performed

- `fastedit diff <file>` run on all five files — only the intended lines changed.
- `git diff --stat tests/scenarios/` → 5 files changed, 29 insertions(+), 18 deletions(-).
- Mandated grep over `agents/README.md`, `agents/scenario-batch-runner.md` and
  `scripts/generate-consolidated-proposals.sh`: every remaining hit is an `amwst-` name or
  the one sentence stating the old `/run-scenarios-batch` style commands no longer exist.
- Both changed spots in `SCENARIOS_TESTS_RULES.md` re-read: they now name the `amwst-` skills
  and the `amwst-scenario-improvement-implementer` agent.
- `bash -n` on the edited shell script: OK.
