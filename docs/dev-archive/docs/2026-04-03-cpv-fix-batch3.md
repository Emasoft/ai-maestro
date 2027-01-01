# CPV Fix Batch 3 — 2026-04-03

## Summary

Fixed all validation issues across two plugin repos. Both repos now pass with 0 CRITICAL, 0 MAJOR, 0 MINOR, 0 NIT.

---

## Repo 1: ai-maestro-programmer-agent

**Report**: `~/ai-maestro/docs_dev/cpv-reports/validate-programmer-agent.md`
**Plugin dir**: `/tmp/role-validate/ai-maestro-programmer-agent`
**Issues fixed**: 1 MAJOR + 5 MINOR = 6 total

### MAJOR Fix

**Issue**: `Plugin agent uses forbidden field 'mcpServers'. Plugin-shipped agents do not support hooks, mcpServers, or permissionMode for security reasons.`
**File**: `agents/ai-maestro-programmer-agent-main-agent.md`
**Fix**: Removed the `mcpServers:` block from the agent frontmatter.

```yaml
# Removed from frontmatter:
mcpServers:
  - serena-mcp
  - llm-externalizer
```

### MINOR Fixes (5)

All 5 skills lacked "Loaded by `<agent-name>`" in their description. Added to each:

| File | Text added |
|------|-----------|
| `skills/ampa-github-operations/SKILL.md` | `Loaded by ai-maestro-programmer-agent-main-agent.` |
| `skills/ampa-handoff-management/SKILL.md` | `Loaded by ai-maestro-programmer-agent-main-agent.` |
| `skills/ampa-orchestrator-communication/SKILL.md` | `Loaded by ai-maestro-programmer-agent-main-agent.` |
| `skills/ampa-project-setup/SKILL.md` | `Loaded by ai-maestro-programmer-agent-main-agent.` |
| `skills/ampa-task-execution/SKILL.md` | `Loaded by ai-maestro-programmer-agent-main-agent.` |

**Note**: `ampa-handoff-management` and `ampa-task-execution` exceeded the 4000-char limit after addition. Trimmed descriptions slightly (removed redundant words like "for context transfer" and "or on task assignment") to stay under limit.

### Validation Result

```
SUMMARY: CRITICAL=0 MAJOR=0 MINOR=0 NIT=0 WARNING=50
```

### Git

- Commit: `a82bdbb` — "fix: resolve all CPV validation issues"
- Pushed to: `https://github.com/Emasoft/ai-maestro-programmer-agent.git` (main)

---

## Repo 2: ai-maestro-integrator-agent

**Report**: `~/ai-maestro/docs_dev/cpv-reports/validate-integrator-agent.md`
**Plugin dir**: `/tmp/role-validate/ai-maestro-integrator-agent`
**Issues fixed**: 20 MINOR = 20 total

### MINOR Fixes (20)

All 20 skills lacked "Loaded by `<agent-name>`" in their description. Added to each:

| File | Loaded by text added |
|------|---------------------|
| `skills/amia-ai-pr-review-methodology/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-ci-failure-patterns/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-code-review-patterns/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-git-worktree-operations/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-integration/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-issue-operations/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-pr-checks/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-pr-context/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-pr-merge/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-pr-workflow/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-projects-sync/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-github-thread-management/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-integration-protocols/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-kanban-orchestration/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-label-taxonomy/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-multilanguage-pr-review/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-quality-gates/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-release-management/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-session-memory/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |
| `skills/amia-tdd-enforcement/SKILL.md` | `Loaded by ai-maestro-integrator-agent-main-agent.` |

**Note**: `amia-integration-protocols` exceeded the 4000-char limit after addition. Shortened description from "Use when accessing shared utilities and protocols. Trigger with cross-skill reference requests." to "Use when accessing shared utilities and protocols." to stay under limit.

### Validation Result

```
SUMMARY: CRITICAL=0 MAJOR=0 MINOR=0 NIT=0 WARNING=86
```

### Git

- Commit: `d457782` — "fix: resolve all CPV validation issues"
- Pushed to: `https://github.com/Emasoft/ai-maestro-integrator-agent.git` (main)
