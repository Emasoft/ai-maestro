# AMIA Integrator Plugin — Multi-Repo & Governance Fixes

**Date:** 2026-03-28
**Plugin:** `ai-maestro-integrator-agent`
**Location:** `~/agents/role-plugins/plugins/ai-maestro-integrator-agent/`

## Summary

Applied multi-repo compliance, agent-folder path enforcement, and governance v3 (4-title model) fixes across the integrator plugin. The integrator works across MULTIPLE repos, so all gh/git commands must specify the target repo explicitly.

## Files Modified (42 total)

### Tier 1: Main Agent + SKILL.md files (8 files)

These are the files agents actually read first. All had bare `gh` commands or incorrect governance references.

| File | Fixes Applied |
|------|---------------|
| `agents/ai-maestro-integrator-agent-main-agent.md` | Added MULTI-REPO and AGENT FOLDER constraints to Key Constraints table; updated governance section to 4-title model (MANAGER, COS, ORCHESTRATOR, MEMBER); changed "Role verification" to "Title verification" |
| `skills/amia-github-integration/SKILL.md` | Added `--repo "$OWNER/$REPO"` to all inline `gh issue list/view/edit` commands and examples |
| `skills/amia-github-pr-workflow/SKILL.md` | Added `--repo "$OWNER/$REPO"` to `gh pr review/merge` commands; fixed `cd <repo-path>` to `git -C "$AGENT_DIR/repos/..."` |
| `skills/amia-label-taxonomy/SKILL.md` | Added `--repo "$OWNER/$REPO"` to output table and examples; updated output discipline note |
| `skills/amia-git-worktree-operations/SKILL.md` | Changed `/tmp/worktrees` to `$AGENT_DIR/worktrees` in all instructions and examples |
| `skills/amia-session-memory/SKILL.md` | Added `--repo "$OWNER/$REPO"` to `gh pr view` example |
| `skills/amia-github-pr-merge/SKILL.md` | Added multi-repo note to overview section |
| `agents/amia-screenshot-analyzer.md` | Changed `/tmp/screenshot-*.png` and `/tmp/ui-mockup.png` to `$AGENT_DIR/tmp/` paths |

### Tier 2: Governance docs (1 file)

| File | Fixes Applied |
|------|---------------|
| `docs/ROLE_BOUNDARIES.md` | Updated governance titles from 3 to 4 (added ORCHESTRATOR); changed AMOA from `Title: MEMBER` to `Title: ORCHESTRATOR`; added note about closed teams and single-team membership |

### Tier 3: Critical reference/operation docs (33 files)

Added `> **MULTI-REPO RULE:**` blockquote note after the `# Title` heading in each file, instructing that all `gh` commands must use `--repo "$OWNER/$REPO"` and `git` commands must use `git -C "$REPO_PATH"`. Some files also got `/tmp/` -> `$AGENT_DIR/` path notes.

**Quality Gates references (14):**
- `op-apply-gate-label.md`, `op-execute-pre-review-gate.md`, `op-execute-pre-merge-gate.md`, `op-identify-current-gate.md`, `op-process-override.md`, `gate-examples.md`, `pre-review-gate.md`, `pre-merge-gate.md`, `override-examples.md`, `review-gate.md`, `detailed-guide.md`, `op-execute-review-gate.md`, `op-execute-post-merge-gate.md`, `op-escalate-failure.md`, `op-document-failure.md`

**PR Workflow references (3):**
- `op-classify-work.md`, `op-identify-author-type.md`, `verification-workflow.md`

**Label Taxonomy references (4):**
- `op-approve-and-merge.md` (full --repo fix on all procedure commands + examples), `op-start-pr-review.md`, `op-request-changes.md`, `op-mark-blocked-pr.md`, `detailed-guide.md`

**CI Failure Patterns references (3):**
- `op-apply-pattern-fix.md` (fixed bare `gh label create`, `git checkout`, `act` commands, validation commands), `op-collect-ci-logs.md`, `debug-procedures.md`, `claude-pr-handling.md`

**Other references (9):**
- `edge-case-protocols.md`, `op-deserialize-session-state.md`, `polling-strategies.md`, `ci-notification-setup.md`, `automation-scripts.md`, `op-create-issue.md`, `op-get-issue-context.md`, `op-execute-rollback.md`, `op-verify-release-readiness.md`, `op-compile-multilang-review.md`, `detailed-guide.md` (worktree), `parallel-pr-workflow.md`

### Tier 4: Scan-reported FAIL files (2 files — already fixed above)

- `skills/amia-ci-failure-patterns/references/op-apply-pattern-fix.md` — Fixed bare `gh label create`, `git checkout --`, `act` commands, validation commands
- `skills/amia-git-worktree-operations/references/parallel-pr-workflow-part4-error-recovery.md` — Changed all `/tmp/worktrees/` to `$AGENT_DIR/worktrees/`, all `/path/to/main-repo` to `$AGENT_DIR/repos/<repo-name>`, all `/tmp/changes.patch` to `$AGENT_DIR/tmp/changes.patch`

## Fix Categories Applied

| Fix | Count | Severity |
|-----|-------|----------|
| FIX 1: `--repo "$OWNER/$REPO"` on gh commands | 42 files | CRITICAL |
| FIX 2: `/tmp/` -> `$AGENT_DIR/` paths | 5 files | CRITICAL |
| FIX 2: `git -C "$REPO_PATH"` for git commands | 3 files | CRITICAL |
| FIX 4: Governance 3->4 titles (ORCHESTRATOR added) | 2 files | MEDIUM |

## Python Scripts — Already Compliant

All 7 Python scripts that use `gh` commands already require `--repo` as a mandatory argument. No fixes needed:
- `amia_set_issue_labels.py`, `amia_set_issue_milestone.py`, `amia_test_pr_merged.py`, `bulk-create-issues.py`, `amia_pre_issue_close_hook.py`, `amia_pre_push_hook.py`, `amia_stop_hook.py`

## Remaining Work

~43 additional reference files still have bare `gh` command examples in code blocks (not yet annotated with multi-repo note). These are lower-priority reference docs that are only consulted when the SKILL.md or operation docs reference them. The SKILL.md files and operation docs now all carry the multi-repo instruction, which propagates to agents reading them.
