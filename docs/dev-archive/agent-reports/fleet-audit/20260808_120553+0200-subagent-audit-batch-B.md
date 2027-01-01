# Fleet subagent semantic audit — Batch B

Scope: ai-maestro-orchestrator-agent/agents/, ai-maestro-integrator-agent/agents/

## Findings

(none)

## CLEAN

- ai-maestro-orchestrator-agent/agents/ai-maestro-orchestrator-agent-main-agent.md
- ai-maestro-orchestrator-agent/agents/amoa-checklist-compiler.md
- ai-maestro-orchestrator-agent/agents/amoa-docker-container-expert.md
- ai-maestro-orchestrator-agent/agents/amoa-experimenter.md
- ai-maestro-orchestrator-agent/agents/amoa-task-summarizer.md
- ai-maestro-orchestrator-agent/agents/amoa-team-orchestrator.md
- ai-maestro-integrator-agent/agents/ai-maestro-integrator-agent-main-agent.md
- ai-maestro-integrator-agent/agents/releaser.md
- ai-maestro-integrator-agent/agents/deployer.md
- ai-maestro-integrator-agent/agents/amia-api-coordinator.md
- ai-maestro-integrator-agent/agents/amia-bug-investigator.md
- ai-maestro-integrator-agent/agents/amia-code-reviewer.md
- ai-maestro-integrator-agent/agents/amia-committer.md
- ai-maestro-integrator-agent/agents/amia-debug-specialist.md
- ai-maestro-integrator-agent/agents/amia-github-sync.md
- ai-maestro-integrator-agent/agents/amia-integration-verifier.md
- ai-maestro-integrator-agent/agents/amia-pr-evaluator.md
- ai-maestro-integrator-agent/agents/amia-screenshot-analyzer.md
- ai-maestro-integrator-agent/agents/amia-test-engineer.md

## Notes

- All sub-agents (non-main) carry the "AMP Communication Restriction" banner
  explicitly forbidding amp-send/amp-reply/amp-inbox; delegation of messaging
  back to the main agent is consistently documented.
- Both main agents (AMOA, AMIA) document R6 comm-graph edges matching the
  governance overlay (team-layer routing via COS, no direct governance-layer
  reach, HUMAN reply-only), server access exclusively via frozen CLI layer
  (amp-*, aimaestro-*, aid-*), and no curl/fetch to server API.
  RELEASER/DEPLOYER subagents correctly have no AMP identity and return
  structured JSON to INTEGRATOR for relay.
- Kanban: both main agents cite the ratified 17-column TRDD vocabulary
  correctly (`backburner...live_auditing` + `blocked/failed/superseded`,
  plus `proposal/planned` overlay values) and describe TRDD-as-board with
  mirror writes round-tripping to the file. AMOA's legacy GitHub-label
  kanban section (assign:* labels, update-status command) is a separate,
  non-conflicting agent-assignment mechanism, not an invented column
  vocabulary.
- Authority: no role re-assignment, no self-vouching for identity, no
  "you are now X" language found. governanceTitle is treated as
  server-assigned/immutable in both main agents (R26).
- No credential literals found; only env-var / token NAMES referenced
  (e.g. "npm tokens", "PyPI credentials", "GitHub PAT" as categories,
  never values).
- No instruction to weaken/skip a security check, gate, or test to force
  a pass; multiple agents explicitly forbid fixing/bypassing (read-only
  evaluators: amia-code-reviewer, amia-pr-evaluator, amia-test-engineer,
  amia-integration-verifier).
- Write scope: all file writes are to docs_dev/, reports/, logs/, or
  /tmp — consistent with agent workdir + /tmp scope.

files_read: 19
