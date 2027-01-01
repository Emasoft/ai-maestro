# ARCHITECT Role-Plugin Multi-Repo + Governance Fixes

**Date**: 2026-03-28
**Plugin**: `ai-maestro-architect-agent`
**Location**: `~/agents/role-plugins/plugins/ai-maestro-architect-agent/`

## Summary

Applied multi-repo compliance and governance v3 fixes across 28 files in the ARCHITECT role-plugin.

## Files Modified

### Priority 1: Main Agent (1 file)
1. `agents/ai-maestro-architect-agent-main-agent.md`
   - Governance: Updated from 3-title to 4-title model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER)
   - Governance: Replaced old communication hierarchy (AMCOS-only comms) with v3 hierarchy
   - Governance: Updated governance integration section (AMAA holds MEMBER title, not "architect" title)
   - Multi-repo: Added "Multi-Repo Rules" section with $AGENT_DIR folder structure
   - Multi-repo: Updated output artifacts to per-repo paths ($AGENT_DIR/repos/<repo>/docs_dev/design/)
   - Subagent: Added repo context requirements (target repo path, remote URL, report output path)
   - Subagent: Added handoff validation checklist

### Priority 2: SKILL.md Files (5 files)
2. `skills/amaa-github-integration/SKILL.md` -- added multi-repo prerequisite note
3. `skills/amaa-label-taxonomy/SKILL.md` -- added --repo to examples, updated error handling
4. `skills/amaa-label-taxonomy-ops/SKILL.md` -- added --repo to example, added multi-repo note
5. `skills/amaa-github-integration-ops/SKILL.md` -- (unchanged, no bare gh commands)
6. `skills/amaa-design-lifecycle/SKILL.md` -- (unchanged, already uses amp- scripts correctly)

### Priority 3: GitHub Integration References (8 files)
7. `skills/amaa-github-integration/references/op-create-issue-from-design.md` -- added multi-repo prereqs
8. `skills/amaa-github-integration/references/op-attach-design-to-issue.md` -- added --repo to all gh commands
9. `skills/amaa-github-integration/references/op-sync-status-to-github.md` -- added --repo to all gh commands
10. `skills/amaa-github-integration/references/op-monitor-github-project.md` -- replaced hardcoded "Emasoft" with "$OWNER", fixed /tmp path to $AGENT_DIR/tmp
11. `skills/amaa-github-integration/references/op-verify-gh-cli-auth.md` -- added --repo to gh repo view
12. `skills/amaa-github-integration/references/status-mapping.md` -- added --repo to all 15+ label commands
13. `skills/amaa-github-integration/references/design-lifecycle-workflow.md` -- added --repo to gh issue close

### Priority 4: Label Taxonomy References (5 files)
14. `skills/amaa-label-taxonomy/references/op-create-sub-issues.md` -- added --repo to all gh commands (10+), added multi-repo prereqs
15. `skills/amaa-label-taxonomy/references/op-create-adr-issue.md` -- added --repo to all gh commands (8+), added multi-repo prereqs
16. `skills/amaa-label-taxonomy/references/op-add-component-labels.md` -- added --repo to all gh commands, added multi-repo prereqs
17. `skills/amaa-label-taxonomy/references/op-validate-effort-estimate.md` -- added --repo to all gh commands, fixed AMOA -> ORCHESTRATOR
18. `skills/amaa-label-taxonomy/references/examples-extended.md` -- added --repo to all gh commands
19. `skills/amaa-label-taxonomy/references/label-taxonomy-details.md` -- added --repo to all gh commands, updated governance references

### Priority 5: -ops Duplicate References (5 files)
20. `skills/amaa-github-integration-ops/references/op-verify-gh-cli-auth.md` -- added --repo to gh repo view
21. `skills/amaa-github-integration-ops/references/status-mapping.md` -- added --repo to all label commands
22. `skills/amaa-github-integration-ops/references/design-lifecycle-workflow.md` -- added --repo to gh issue close
23. `skills/amaa-cicd-design/references/devops-debugging.md` -- added --repo to all 8 gh run commands
24. `skills/amaa-cicd-design-ops/references/devops-debugging.md` -- added --repo to all 8 gh run commands

### Priority 6: Edge Case Protocols (2 files)
25. `skills/amaa-design-communication-patterns/references/edge-case-protocols.md` -- added --repo to gh issue list
26. `skills/amaa-design-communication-patterns-ops/references/edge-case-protocols.md` -- added --repo to gh issue list

### Priority 7: Requirements Analysis + Planning (3 files)
27. `skills/amaa-requirements-analysis/references/plan-approval-transition.md` -- added --repo to gh issue create (2 occurrences)
28. `skills/amaa-requirements-analysis/references/op-approve-plan.md` -- added --repo to gh issue create
29. `skills/amaa-requirements-analysis/references/troubleshooting.md` -- added --repo to gh issue close and gh repo view

### Priority 8: Planning Patterns (1 file)
30. `skills/amaa-planning-patterns-ops/references/plan-file-linking.md` -- added --repo to 5 gh commands

### Priority 9: Docs (1 file)
31. `docs/ROLE_BOUNDARIES.md` -- updated governance titles table from 3-title to 4-title model, added ORCHESTRATOR as primary kanban manager

## Fix Categories Applied

| Category | Count | Description |
|----------|-------|-------------|
| FIX 1: --repo flag | ~100+ gh commands | Added `--repo "$OWNER_REPO"` to all bare `gh` commands |
| FIX 2: /tmp paths | 2 occurrences | Changed `/tmp/` to `$AGENT_DIR/tmp/` |
| FIX 2: Hardcoded owner | 6 occurrences | Changed `Emasoft` to `$OWNER` variable |
| FIX 3: Subagent context | 1 file | Added repo path/URL/report path requirements |
| FIX 4: Governance v3 | 4 files | Updated to 4-title model, added ORCHESTRATOR |
| FIX 5: AMP scripts | 0 | amaa-design-lifecycle already uses amp- scripts correctly |

## Files NOT Modified (and why)

- **bun-*.md references** (30+ files): Generic build/publish docs, git commands are template examples for CI/CD, not agent-specific operations
- **.github/workflows/*.yml**: GitHub Actions workflows run in CI context, not agent context
- **scripts/*.py**: Python scripts are build tooling, not agent runtime
- **agents/amaa-*.md subagents**: No gh/git commands, no governance references needing update
- **skills/amaa-modularization/**: git commands in references are analysis examples (git log, etc.), not agent operations
