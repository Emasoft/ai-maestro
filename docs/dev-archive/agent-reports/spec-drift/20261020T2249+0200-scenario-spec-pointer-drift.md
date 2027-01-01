# scenario-tests-spec.md — pointer drift repair (plugin migration)

STATE= DONE
FILE= ~/ai-maestro/design/specs/scenario-tests-spec.md
TOOL= specgrep (PRRD G12.1) — every write went through `specgrep edit`, no hand edits
DATE= 2026-10-20T22:49+0200

## Why

On 2026-10-20 the project-scoped scenario agents and skills were DELETED from
`ai-maestro` and moved to the `web-scenario-tester` plugin
(`Emasoft/ai-maestro-web-scenario-tester`, marketplace `ai-maestro-plugins`,
v0.1.11) under `amwst-` prefixed names. The SPEC still pointed at the deleted
in-repo files and at the un-prefixed skill names.

The RULE FILE `tests/scenarios/SCENARIOS_TESTS_RULES.md` STAYS in this repo
(plus its symlink `.claude/rules/SCENARIOS_TESTS_RULES.md`) — that fact is
preserved in every rewritten line, not deleted.

## Changes (8 lines, all via `specgrep edit`)

| line | before | after |
|---|---|---|
| 10 | `... loaded into the runner via the scenarios-rules skill; STAYS there ...` | `... loaded into the runner via the amwst-scenarios-rules plugin skill; STAYS there ...` |
| 11 | `.claude/agents/scenario-runner.md — the single-scenario runner-agent definition` | `Emasoft/ai-maestro-web-scenario-tester plugin — the amwst-scenario-runner agent (the single-scenario runner-agent definition)` |
| 12 | `.claude/agents/scenario-improvement-implementer.md — the Phase-3 proposal implementer` | `Emasoft/ai-maestro-web-scenario-tester plugin — the amwst-scenario-improvement-implementer agent (the Phase-3 proposal implementer)` |
| 13 | `.claude/agents/parallel-tester-agent.md, .claude/agents/parallel-worker-agent.md — the sibling-feature workflow agents` | `Emasoft/ai-maestro-web-scenario-tester plugin — the amwst-parallel-tester-agent and amwst-parallel-worker-agent (the sibling-feature workflow agents)` |
| 16 | `ai-maestro in-repo — tests/scenarios/, .claude/agents/scenario-runner.md, the run-scenarios-batch skill, tests/scenarios/scripts/` | `ai-maestro in-repo — tests/scenarios/, the RULE FILE tests/scenarios/SCENARIOS_TESTS_RULES.md, tests/scenarios/scripts/ (the runner agents and the amwst- skills live in the web-scenario-tester plugin)` |
| 27 | `via the `scenarios-rules` skill) and the runner-agent definitions ...` | `via the `amwst-scenarios-rules` plugin skill) and the runner-agent definitions ...` |
| 56 | `loaded into the runner via the `scenarios-rules` skill; it STAYS at` | `loaded into the runner via the `amwst-scenarios-rules` plugin skill; it STAYS at` |
| 270 | `skills it loads: the rules skill (`scenarios-rules`), ...` | `skills it loads: the rules skill (`amwst-scenarios-rules`), ...` |

No new normative clause was added; only the pointers changed. Line 16 was
reworded so it names the in-repo rule file (which stays) and says plainly that
the agents and the `amwst-` skills live in the plugin.

## Verification

- `specgrep --design-dir .../design lint` → `10 document(s), 382 record(s) — clean`, exit 0.
- `grep -n -E '\.claude/(agents|skills)/|run-scenarios-batch|scenarios-rules' design/specs/scenario-tests-spec.md`
  → 4 hits, all `amwst-scenarios-rules` (lines 10, 27, 56, 270). No pointer to a
  deleted file remains.

## Notes

- The YAML frontmatter lines (10-16) WERE addressable through `specgrep edit`
  via `--at-line` against a record id in the same document (`STS-META-01`);
  no line was left unfixed.
- `specgrep edit` is gated to the ai-maestro checkout — it must be run with
  the repo as cwd (running it from `/tmp` is refused with "disabled outside
  the ai-maestro checkout").
- No git command was run; the orchestrator commits.
