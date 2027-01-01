# Multi-Repo Audit Criteria for Role-Plugin Scripts and Skills

This is an AI Maestro role-plugin. Each agent persona has its own folder (~/agents/<persona-name>/) and may work with MULTIPLE git repositories cloned inside that folder.

## AUDIT CHECKLIST — Flag each violation found:

### 1. REPO TARGETING (CRITICAL)
- Does the script/skill assume a SINGLE git repo? (e.g., `cd $WORK_DIR && git ...` without specifying which repo)
- Does it use `git` commands without first determining which repo directory to target?
- Does it use `git -C <path>` or `cd <specific-repo>` to target the correct repo?
- VIOLATION: Any `git` command that doesn't explicitly specify or verify the target repo directory

### 2. NO WRITES OUTSIDE AGENT FOLDER (CRITICAL)
- Does the script write to /tmp, /var, $HOME, or any path outside the agent's persona folder?
- Does it create files in the current working directory without checking it's inside the agent folder?
- VIOLATION: Any write operation (>, >>, tee, mkdir, cp, mv) to a path outside ~/agents/<persona>/

### 3. SUBAGENT REPO CONTEXT (HIGH)
- When spawning subagents or delegating tasks, does it specify which git repo the subagent should target?
- Does it tell subagents where to output reports (inside the agent folder, not /tmp)?
- VIOLATION: Subagent prompts that don't include the target repo path

### 4. CI/CD MULTI-REPO AWARENESS (MEDIUM)
- Do CI-related scripts handle multiple repos independently?
- Do they push/pull from the correct remote for each repo?
- VIOLATION: CI scripts that assume a single repo or single remote

### 5. GOVERNANCE RULES (MEDIUM)
- Does the skill reference the correct 4-title governance model (MANAGER, CHIEF-OF-STAFF, ORCHESTRATOR, MEMBER)?
- Does it reference old governance concepts (open teams, 3-title model)?
- Does it correctly describe who can manage kanban (ORCHESTRATOR primary, COS/MANAGER secondary)?
- VIOLATION: References to old governance or missing ORCHESTRATOR title

### 6. AMP SCRIPT REFERENCES (LOW)
- Does the skill reference the new project scripts (amp-project-info.sh, amp-kanban-create-task.sh, etc.)?
- Are there hardcoded API calls that should use scripts instead?
- VIOLATION: Direct API calls that should use the abstraction layer scripts

## OUTPUT FORMAT
For each file, report:
- File path
- PASS or list of violations with category, line reference, and brief description
- Suggested fix (one line)
