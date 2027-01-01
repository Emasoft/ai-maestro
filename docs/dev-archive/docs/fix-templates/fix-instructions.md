# Fix Instructions for Role-Plugin Multi-Repo + Governance Audit

Apply ALL of the following fixes to every .md and .sh file in the plugin.

## FIX 1: Repo Targeting (CRITICAL)

Find ALL `gh` commands and add `--repo` flag:
- `gh issue create` → `gh issue create --repo "$OWNER/$REPO"`
- `gh issue edit` → `gh issue edit --repo "$OWNER/$REPO"`
- `gh issue list` → `gh issue list --repo "$OWNER/$REPO"`
- `gh pr create` → `gh pr create --repo "$OWNER/$REPO"`
- `gh pr list` → `gh pr list --repo "$OWNER/$REPO"`
- `gh pr view` → `gh pr view --repo "$OWNER/$REPO"`
- `gh pr review` → `gh pr review --repo "$OWNER/$REPO"`
- `gh pr merge` → `gh pr merge --repo "$OWNER/$REPO"`
- `gh run list` → `gh run list --repo "$OWNER/$REPO"`
- `gh project item-list` → `gh project item-list <N> --owner "$OWNER"`

Find ALL bare `git` commands and add `-C`:
- `git status` → `git -C "$REPO_PATH" status`
- `git commit` → `git -C "$REPO_PATH" commit`
- `git push` → `git -C "$REPO_PATH" push`
- `git pull` → `git -C "$REPO_PATH" pull`
- `git clone <url>` → `amp-clone-repo.sh <url>` (use the amp script)
- `git checkout` → `git -C "$REPO_PATH" checkout`

Where `$REPO_PATH` = `~/agents/<persona-name>/repos/<repo-name>` and `$OWNER/$REPO` = the GitHub owner/repo for that repo.

For .md documentation files, add a note like: "All git/gh commands must specify the target repo. Use `--repo <owner/repo>` for gh, `git -C <path>` for git."

## FIX 2: No Writes Outside Agent Folder (CRITICAL)

Replace ALL external paths:
- `~/.aimaestro/teams/tasks-{teamId}.json` → `$AGENT_DIR/teams/tasks-{teamId}.json`
- `~/.aimaestro/teams/registry.json` → `$AGENT_DIR/teams/registry.json`
- `~/.aimaestro/agents/<id>/` → `$AGENT_DIR/db/`
- `/tmp/anything` → `$AGENT_DIR/tmp/anything`
- `~/Code/project` → `$AGENT_DIR/repos/project`
- Any hardcoded absolute path outside agent dir → relative path inside `$AGENT_DIR`

Where `$AGENT_DIR` = `~/agents/<persona-name>`.

In .sh scripts, add a guard:
```bash
AGENT_DIR="${AGENT_DIR:-$HOME/agents/$(whoami)}"
```

## FIX 3: Subagent Repo Context (HIGH)

In ALL agent .md files and handoff templates:
- Add to the subagent reporting rules: "Write reports to `$AGENT_DIR/reports/`"
- Add to ALL task delegation messages: "Target repo: `$AGENT_DIR/repos/<repo-name>`"
- Add to handoff validation checklists: "[ ] Target repo path specified"

## FIX 4: Governance Model Update (MEDIUM)

Replace ALL references to old governance:
- "3 governance roles" → "4 governance titles"
- "manager, chief-of-staff, member" → "MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER"
- "open teams" → DELETE (all teams are closed)
- "open/closed teams" → "all teams are closed"
- Any statement that ORCHESTRATOR is NOT a governance title → REMOVE
- Add to governance sections: "ORCHESTRATOR is the primary kanban manager"
- Add: "Each agent belongs to at most one team"

## FIX 5: AMP Script References (LOW)

Replace direct API/CLI calls with amp- scripts where available:
- `POST /api/teams` → "use team-governance skill"
- `PATCH /api/teams/{id}/chief-of-staff` → "use team-governance skill"
- `gh project item-list` → `amp-kanban-list.sh`
- `gh issue create` → `amp-kanban-create-task.sh`
- `gh pr create` → `amp-submit-pr.sh`
- `gh repo clone` → `amp-clone-repo.sh`

Do NOT replace ALL gh commands — only the ones that have amp- equivalents. Direct gh commands for label management, branch protection, etc. are fine (just need --repo flag).
