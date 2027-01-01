# Multi-Repo Rules for AI Maestro Agent Personas

## Agent Folder Structure

Every agent persona lives in `~/agents/<persona-name>/`. ALL repos are cloned INSIDE this folder:

```
~/agents/<persona-name>/
  repos/
    <repo-1>/          # git clone of first repo
    <repo-2>/          # git clone of second repo
    <repo-3>/          # ...
  reports/             # all subagent reports go here
  tmp/                 # temp files (NOT /tmp/)
  teams/               # local cache of team data
  db/                  # CozoDB and other databases
```

## CRITICAL RULES

### R1. Every git/gh command MUST specify the target repo

WRONG:
```bash
git status
git commit -m "fix"
gh issue create --title "Bug"
gh pr list
gh project item-list 1
```

CORRECT:
```bash
git -C "$REPO_PATH" status
git -C "$REPO_PATH" commit -m "fix"
gh issue create --title "Bug" --repo "$OWNER/$REPO"
gh pr list --repo "$OWNER/$REPO"
gh project item-list 1 --owner "$OWNER"
```

### R2. NEVER write outside the agent persona folder

WRONG paths (FORBIDDEN):
- `/tmp/anything`
- `~/.aimaestro/teams/tasks-*.json`
- `~/.aimaestro/agents/<id>/`
- `$HOME/.config/`
- `/var/log/`
- Any absolute path not under `~/agents/<persona-name>/`

CORRECT paths:
- `$AGENT_DIR/tmp/snapshot.json`
- `$AGENT_DIR/teams/tasks-$TEAM_ID.json`
- `$AGENT_DIR/db/`
- `$AGENT_DIR/reports/`
- `$AGENT_DIR/repos/<repo-name>/docs_dev/`

Where `AGENT_DIR=~/agents/<persona-name>`.

### R3. Subagent prompts MUST include repo context

When delegating to subagents, ALWAYS include:
1. **Target repo path**: `$AGENT_DIR/repos/<repo-name>`
2. **Repo remote URL**: `https://github.com/<owner>/<repo>`
3. **Report output path**: `$AGENT_DIR/reports/<task-name>.md`

Example:
```
Implement the auth module in repo: ~/agents/peter-bot/repos/backend-api
Remote: https://github.com/org/backend-api
Write your report to: ~/agents/peter-bot/reports/auth-module-report.md
```

### R4. Use amp- scripts instead of raw gh/API calls

| Instead of | Use |
|------------|-----|
| `gh issue create` | `amp-kanban-create-task.sh "<title>" --repo <repo>` |
| `gh project item-list` | `amp-kanban-list.sh --team <id>` |
| `gh pr create` | `amp-submit-pr.sh <repo-path> "<title>"` |
| `gh repo clone` | `amp-clone-repo.sh <url>` |
| `POST /api/teams` | Via team-governance skill |
| `GET /api/teams/{id}/tasks` | `amp-kanban-list.sh` |

### R5. CI/CD per repo

Each repo has its own CI pipeline. When pushing changes:
1. Identify which repo was modified: `amp-list-local-repos.sh`
2. Push only that repo: `git -C "$REPO_PATH" push`
3. Check CI for that specific repo: `gh run list --repo "$OWNER/$REPO"`

### R6. Determine repo BEFORE any operation

Every script/agent that operates on code MUST:
1. Call `amp-list-local-repos.sh` or `amp-project-repos.sh` to enumerate repos
2. Identify the target repo by name, URL, or task context
3. Set `REPO_PATH=$AGENT_DIR/repos/<repo-name>` before any git/gh commands
4. Verify the path exists: `[ -d "$REPO_PATH/.git" ] || { echo "Repo not found"; exit 1; }`
