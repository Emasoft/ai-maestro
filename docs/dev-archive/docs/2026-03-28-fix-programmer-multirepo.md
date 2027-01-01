# AMPA Programmer Plugin: Multi-Repo + Governance Fixes

**Date**: 2026-03-28
**Plugin**: `ai-maestro-programmer-agent` at `~/agents/role-plugins/plugins/ai-maestro-programmer-agent`

## Summary

Applied all 5 fix categories from `fix-instructions.md` across 15 files in the programmer agent role-plugin.

## Files Modified (15)

### FIX 1: Repo Targeting (CRITICAL) — 11 files

All bare `git` commands replaced with `git -C "$REPO_PATH"`, all bare `gh` commands updated with `--repo "$OWNER_REPO"`. Added `amp-clone-repo.sh`, `amp-submit-pr.sh`, `amp-create-branch.sh` references where appropriate.

| File | Changes |
|------|---------|
| `skills/ampa-github-operations/SKILL.md` | Added "Multi-Repo Rule" section, all 9 instruction steps updated with `-C`/`--repo`, examples fixed |
| `skills/ampa-github-operations/references/op-clone-repository.md` | Added multi-repo callout, clones to `$AGENT_DIR/repos/`, all examples use `$REPO_PATH`, added `amp-clone-repo.sh` as preferred method |
| `skills/ampa-github-operations/references/op-create-feature-branch.md` | Added multi-repo callout, all git commands use `-C "$REPO_PATH"`, checklist, examples, and recovery steps fixed |
| `skills/ampa-github-operations/references/op-commit-changes.md` | Added multi-repo callout, all staging/commit/verify/amend/recovery commands use `-C "$REPO_PATH"` |
| `skills/ampa-github-operations/references/op-create-pull-request.md` | Added multi-repo callout + `amp-submit-pr.sh` preferred, all `gh pr` commands have `--repo`, all `git` commands have `-C`, examples and recovery fixed |
| `skills/ampa-github-operations/references/op-respond-to-review.md` | Added multi-repo callout, all `gh pr view/comment/edit/checks` have `--repo`, all `gh api` paths use `$OWNER_REPO`, recovery steps fixed |
| `skills/ampa-github-operations/references/op-update-pr-with-fixes.md` | Added multi-repo callout, all `gh pr` have `--repo`, all `git` commands have `-C`, examples 1-3 fully updated, recovery steps fixed |
| `skills/ampa-handoff-management/references/op-document-work-state.md` | `git diff --name-only` → `git -C "$REPO_PATH" diff --name-only` |
| `agents/ai-maestro-programmer-agent-main-agent.md` | GitHub operations section references amp scripts |

### FIX 2: No Writes Outside Agent Folder (CRITICAL) — 2 files

| File | Changes |
|------|---------|
| `agents/ai-maestro-programmer-agent-main-agent.md` | Added "Multi-Repo and Agent Folder Rules" section defining `$AGENT_DIR`, `repos/`, `reports/`, `tmp/` paths, forbids writes outside agent dir |
| `docs/AGENT_OPERATIONS.md` | Directory structure updated with `repos/`, `reports/`, `tmp/`, `teams/`, `db/` (replacing `work/`), added CRITICAL warning about writes outside agent dir, pre-spawn uses `repos/` instead of `work/` |

### FIX 3: Subagent Repo Context (HIGH) — 1 file

| File | Changes |
|------|---------|
| `agents/ai-maestro-programmer-agent-main-agent.md` | "When delegating to subagents" rule added with 3 requirements: target repo path, remote URL, report output path |

### FIX 4: Governance Model Update (MEDIUM) — 3 files

| File | Changes |
|------|---------|
| `docs/ROLE_BOUNDARIES.md` | "3-Role System" → "4-Title Governance System", added ORCHESTRATOR row, permission matrix expanded to 4 columns, removed "open" teams section, replaced with "all teams are closed" + "at most one team" rules, agent-to-role mapping updated to 4 titles, version bumped to 3.0.0 |
| `docs/FULL_PROJECT_WORKFLOW.md` | Added "Governance Model (4 Titles)" section with table, added "all teams are closed" / "at most one team" notes, AMOA marked as kanban primary in boundaries table, version bumped to 1.3.0 |
| `docs/AGENT_OPERATIONS.md` | Version bumped to 1.5.0 |

### FIX 5: AMP Script References (LOW) — 2 files

| File | Changes |
|------|---------|
| `skills/ampa-github-operations/SKILL.md` | `gh repo clone` → `amp-clone-repo.sh`, `gh pr create` → `amp-submit-pr.sh`, `amp-create-branch.sh` added |
| `skills/ampa-github-operations/references/op-clone-repository.md` | `amp-clone-repo.sh` added as preferred clone method |
| `skills/ampa-github-operations/references/op-create-pull-request.md` | `amp-submit-pr.sh` added as preferred PR creation method |

## Files NOT Changed (Reason)

| File | Reason |
|------|--------|
| `CHANGELOG.md` | No code/instructions — changelog only |
| `README.md` | No git/gh commands, no governance violations |
| `skills/ampa-task-execution/SKILL.md` | Already uses amp- scripts correctly |
| `skills/ampa-orchestrator-communication/SKILL.md` | No git/gh commands |
| `skills/ampa-handoff-management/SKILL.md` | No git/gh commands |
| `skills/ampa-project-setup/SKILL.md` | No git/gh commands |
| `docs/TEAM_REGISTRY_SPECIFICATION.md` | Governance already correct (4-title compatible), repo paths correct |
| `scripts_dev/sync_cpv_scripts.sh` | No local git operations per scan report |
| Task execution references (6 files) | No git/gh commands, no governance violations |
| Orchestrator comm references (6 files) | No git/gh commands |
| Project setup references (7 files) | No git/gh commands |
| Handoff references (3 of 4 files) | No git/gh commands (only op-document-work-state needed fix) |
