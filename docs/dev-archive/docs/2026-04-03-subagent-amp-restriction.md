# Sub-Agent AMP Communication Restriction

**Date:** 2026-04-03
**Task:** Add AMP communication restriction block to all sub-agent .md files across the 6 Emasoft role-plugin repos.

## Restriction Block Added

```markdown
> **AMP Communication Restriction:** This is a sub-agent. You MUST NOT send AMP messages (`amp-send`, `amp-reply`, `amp-inbox`). Only the main agent can communicate with other agents. If you need to communicate, return your message content to the main agent and let it send on your behalf.
```

Inserted after YAML frontmatter closing `---`, before the first heading.

## Repos and Files Modified

### 1. Emasoft/ai-maestro-assistant-manager-agent (1 sub-agent)

| File | Status |
|------|--------|
| `agents/amama-report-generator.md` | Modified |

Main agent (skipped): `agents/ai-maestro-assistant-manager-agent-main-agent.md`

### 2. Emasoft/ai-maestro-chief-of-staff (9 sub-agents)

| File | Status |
|------|--------|
| `agents/amcos-approval-coordinator.md` | Modified |
| `agents/amcos-lifecycle-manager.md` | Modified |
| `agents/amcos-performance-reporter.md` | Modified |
| `agents/amcos-plugin-configurator.md` | Modified |
| `agents/amcos-recovery-coordinator.md` | Modified |
| `agents/amcos-resource-monitor.md` | Modified |
| `agents/amcos-skill-validator.md` | Modified |
| `agents/amcos-staff-planner.md` | Modified |
| `agents/amcos-team-coordinator.md` | Modified |

Main agent (skipped): `agents/ai-maestro-chief-of-staff-main-agent.md`

### 3. Emasoft/ai-maestro-architect-agent (5 sub-agents)

| File | Status |
|------|--------|
| `agents/amaa-api-researcher.md` | Modified |
| `agents/amaa-cicd-designer.md` | Modified |
| `agents/amaa-documentation-writer.md` | Modified |
| `agents/amaa-modularizer-expert.md` | Modified |
| `agents/amaa-planner.md` | Modified |

Main agent (skipped): `agents/ai-maestro-architect-agent-main-agent.md`

### 4. Emasoft/ai-maestro-orchestrator-agent (5 sub-agents)

| File | Status |
|------|--------|
| `agents/amoa-checklist-compiler.md` | Modified |
| `agents/amoa-docker-container-expert.md` | Modified |
| `agents/amoa-experimenter.md` | Modified |
| `agents/amoa-task-summarizer.md` | Modified |
| `agents/amoa-team-orchestrator.md` | Modified |

Main agent (skipped): `agents/ai-maestro-orchestrator-agent-main-agent.md`

### 5. Emasoft/ai-maestro-integrator-agent (10 sub-agents)

| File | Status |
|------|--------|
| `agents/amia-api-coordinator.md` | Modified |
| `agents/amia-bug-investigator.md` | Modified |
| `agents/amia-code-reviewer.md` | Modified |
| `agents/amia-committer.md` | Modified |
| `agents/amia-debug-specialist.md` | Modified |
| `agents/amia-github-sync.md` | Modified |
| `agents/amia-integration-verifier.md` | Modified |
| `agents/amia-pr-evaluator.md` | Modified |
| `agents/amia-screenshot-analyzer.md` | Modified |
| `agents/amia-test-engineer.md` | Modified |

Main agent (skipped): `agents/ai-maestro-integrator-agent-main-agent.md`

### 6. Emasoft/ai-maestro-programmer-agent (0 sub-agents)

No sub-agent files found. Only has the main agent: `agents/ai-maestro-programmer-agent-main-agent.md`

### 7. ai-maestro-plugin (core plugin)

No `agents/` directory exists. No changes needed.

## Summary

| Repo | Sub-agents modified | Commit | Pushed |
|------|:-------------------:|--------|:------:|
| ai-maestro-assistant-manager-agent | 1 | `5456da3` | Yes |
| ai-maestro-chief-of-staff | 9 | `7b209c5` | Yes |
| ai-maestro-architect-agent | 5 | `977f885` | Yes |
| ai-maestro-orchestrator-agent | 5 | `e25858e` | Yes |
| ai-maestro-integrator-agent | 10 | `65b16c0` | Yes |
| ai-maestro-programmer-agent | 0 | N/A | N/A |
| ai-maestro-plugin | 0 | N/A | N/A |

**Total files modified: 30**
**All commits pushed to main with message:** `fix: add AMP communication restriction to all sub-agents`
