# Orchestrator Pipeline Skill Update - 2026-03-28

## Summary

Updated 3 orchestrator role-plugin skills and created 1 new reference doc to describe the full automated Issue-to-Release pipeline workflow.

## Files Modified

All files in `/tmp/ai-maestro-orchestrator-agent/skills/`:

### 1. `amoa-kanban-management/SKILL.md`
- Added "Full Pipeline Workflow" section with 7-phase pipeline table (Task Creation -> Agent Request -> Assignment -> Development -> AI Review -> PR Merge -> Release)
- Added key rules: orchestrator is PRIMARY kanban manager, NEVER creates agents (via COS), isolation principle (1 issue = 1 branch = 1 PR)
- Added parallel review optimization notes
- Added pipeline checklist item
- Added pipeline-workflow.md to Resources section

### 2. `amoa-kanban-management/references/pipeline-workflow.md` (NEW)
- Complete 8-step pipeline workflow with bash command examples for every step
- Step 1: Task Creation (gh issue create + amp-kanban-create-task.sh)
- Step 2: Agent Request via COS (amp-send.sh to COS, wait for response)
- Step 3: Task Assignment (kanban move + gh issue edit + amp-send.sh to agent)
- Step 4: Move to Review (kanban move to ai-review)
- Step 5: AI Review with PASS/FAIL branches (sub-issues on failure)
- Step 6: Parallel Review Optimization (multiple integrators)
- Step 7: PR Merge by Integrator (gh pr merge --squash)
- Step 8: Release Preparation (integrator vets dev branch, MANAGER approves)
- Key Rules table and Error Recovery table

### 3. `amoa-task-distribution/SKILL.md`
- Added step 3: "If no suitable agent exists, request one from COS"
- Added full "COS Agent Creation Protocol" section with:
  - When to request a new agent (3 triggers)
  - Request format (amp-send.sh command template)
  - Available role-plugins table (programmer, integrator, architect)
  - COS response format
  - After-COS-responds instructions
  - Parallel agent requests note
- Updated checklist to include COS request step

### 4. `amoa-orchestration-patterns/SKILL.md`
- Expanded 3-step instructions to 7-step pipeline-aware flow
- Added cross-references to amoa-kanban-management pipeline workflow and amoa-task-distribution COS protocol
- Added "Full automated pipeline" link to pipeline-workflow.md
- Expanded checklist from 3 items to 7 items covering full pipeline lifecycle

## Key Design Decisions

- Pipeline workflow reference doc lives in amoa-kanban-management (since kanban is the tracking mechanism)
- COS protocol lives in amoa-task-distribution (since that's where agent selection happens)
- amoa-orchestration-patterns cross-references both via relative paths
- All command examples use actual AMP scripts (amp-send.sh, amp-kanban-*.sh) and gh CLI
