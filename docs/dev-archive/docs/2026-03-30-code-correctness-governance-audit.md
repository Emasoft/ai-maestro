# Code Correctness Report: team-governance

**Agent:** caa-code-correctness-agent
**Domain:** team-governance
**Files audited:** 6
**Date:** 2026-03-30T21:00:00Z

## MUST-FIX

### [CC-GOV-001] useGovernance `refresh` uses stale `agentId` (closure bug)
- **File:** ~/ai-maestro/hooks/useGovernance.ts:103-193
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The `refresh` callback is created with `useCallback(fn, [])` (empty dependency array, line 192-193). However, inside `refresh`, line 140 uses `agentId` to conditionally fetch the agent's governance title:
  ```typescript
  agentId
    ? fetch(`/api/agents/${agentId}`, { signal })
    : Promise.resolve(null),
  ```
  Because `agentId` is NOT in the dependency array, `refresh` captures the initial `agentId` value (from the first render). When the user switches agents (changing `agentId`), the `refresh` function continues to fetch data for the OLD agent. The effect at line 196-211 re-runs on `[agentId, refresh]`, but `refresh` never changes identity (empty deps), so it calls refresh with the stale `agentId` closure.
- **Evidence:** Lines 140-149 use `agentId` inside the callback; line 192-193 has `[]` as deps with eslint-disable comment.
- **Fix:** Add `agentId` to the dependency array of `useCallback` at line 192, or pass `agentId` as a parameter to `refresh()` and update all call sites. The eslint-disable comment at line 192 masks this bug.

### [CC-GOV-002] Team PUT route does not clear `chiefOfStaffId` when COS agent is removed
- **File:** ~/ai-maestro/app/api/teams/[id]/route.ts:89-105
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** When an agent is removed from a team (lines 90-105), the code clears `orchestratorId` if the removed agent held that slot (lines 100-102). However, it does NOT clear `chiefOfStaffId`. If the removed agent was the team's COS, the team retains a dangling `chiefOfStaffId` pointing to an agent that is no longer a member. This creates a ghost COS that blocks other agents from being assigned COS for that team.
- **Evidence:**
  ```typescript
  // Line 97-103: Only clears orchestratorId, not chiefOfStaffId
  const team = result.data?.team
  if (team) {
    if (team.orchestratorId === agentId) {
      await updateTeamById(id, { orchestratorId: null, requestingAgentId })
    }
    // MISSING: if (team.chiefOfStaffId === agentId) { ... }
  }
  ```
- **Fix:** Add a parallel check:
  ```typescript
  if (team.chiefOfStaffId === agentId) {
    await updateTeamById(id, { chiefOfStaffId: null, requestingAgentId })
  }
  ```
  Note: `chiefOfStaffId` is stripped from the body by the CC-005 defense-in-depth guard at line 58-61, so this `updateTeamById` call must go through a different code path or the strip logic needs to be bypassed for internal auto-clearing. Verify that `updateTeamById` accepts `chiefOfStaffId` when called internally (it likely does — the strip is only on the incoming HTTP body, not on the service function).

## SHOULD-FIX

### [CC-GOV-003] TitleAssignmentDialog: orchestratorId clearing uses fire-and-forget fetch without error handling
- **File:** ~/ai-maestro/components/governance/TitleAssignmentDialog.tsx:312-317, 350-355, 380-385
- **Severity:** SHOULD-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** When transitioning away from the orchestrator title, the code fires `fetch(PUT /api/teams/{id})` to clear `orchestratorId`, but does not check the response. If this call fails, the team retains a stale `orchestratorId` pointing to an agent that no longer holds that title. This is repeated in three locations (autonomous transition line 312, member demotion line 350, and title change line 380).
- **Evidence:**
  ```typescript
  // Line 312-317 (also 350-355, 380-385):
  if (currentTitle === 'orchestrator' && governance.memberTeam) {
    await fetch(`/api/teams/${governance.memberTeam.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orchestratorId: null }),
    })
    // NO response check — silent failure leaves stale orchestratorId
  }
  ```
- **Fix:** Check `res.ok` and throw on failure, matching the pattern used for other operations in this function (e.g., `clearGovernanceTitle` throws on `!res.ok`).

### [CC-GOV-004] AgentCreationWizard: Step 2 team add uses read-modify-write pattern (TOCTOU race)
- **File:** ~/ai-maestro/components/AgentCreationWizard.tsx:320-337
- **Severity:** SHOULD-FIX
- **Category:** race-condition
- **Confidence:** CONFIRMED
- **Description:** The wizard fetches the current team's `agentIds`, appends the new agent ID, and PUTs the entire array back. If another client modifies the team's agent list between the GET and PUT, those changes are lost. This is the same TOCTOU pattern documented in `useGovernance.ts` (line 279-285) but without the `isMutatingRef` guard.
- **Evidence:**
  ```typescript
  // Lines 322-332:
  const teamRes = await fetch(`/api/teams/${selectedTeamId}`)
  const teamData = await teamRes.json()
  const existingIds: string[] = teamData?.team?.agentIds ?? []
  if (!existingIds.includes(agentId)) {
    await fetch(`/api/teams/${selectedTeamId}`, {
      method: 'PUT',
      body: JSON.stringify({ agentIds: [...existingIds, agentId] }),
    })
  }
  ```
- **Fix:** Use `governance.addAgentToTeam()` which has the `isMutatingRef` guard, or call a dedicated server-side atomic endpoint (Phase 2 TODO). For now, this is documented as a known limitation but should at minimum check the PUT response for errors.

### [CC-GOV-005] AgentCreationWizard: Step 4 title override race with Step 2 auto-title
- **File:** ~/ai-maestro/components/AgentCreationWizard.tsx:354-366
- **Severity:** SHOULD-FIX
- **Category:** race-condition
- **Confidence:** LIKELY
- **Description:** Step 2 adds the agent to a team, which triggers auto-title assignment to 'member' server-side (route.ts line 80-88). Step 4 then PATCHes the agent with the wizard-selected title. However, the auto-title in the server-side PUT handler (route.ts line 83) is `await updateAgentById(...)` — it runs asynchronously in the same request. Step 4 runs after Step 2's `await fetch(PUT)` returns, so the auto-title should have completed. But if the auto-title fails silently (caught at line 84-86), Step 4 may still overwrite nothing or conflict.
  More importantly, the comment at line 355 says "The team-add in Step 2 auto-sets 'member', so we override with the wizard-selected title" — but Step 4 does NOT run if `selectedTitle` is 'member' or 'autonomous'. So for non-team agents selecting 'autonomous', no explicit PATCH runs, relying entirely on the default. This is correct but fragile.
- **Evidence:** Lines 356-366 — the condition `selectedTitle !== 'member' && selectedTitle !== 'autonomous'` means these titles are never explicitly set by the wizard.
- **Fix:** Consider always PATCHing the selected title regardless, to ensure the agent's governance state matches the wizard selection even if the auto-title in the server route fails.

### [CC-GOV-006] GroupSubscriptionSection: fetchGroups lacks abort signal — state update on unmounted component
- **File:** ~/ai-maestro/components/governance/GroupSubscriptionSection.tsx:27-32, 46-55
- **Severity:** SHOULD-FIX
- **Category:** race-condition
- **Confidence:** CONFIRMED
- **Description:** The `fetchGroups` function performs `fetch('/api/groups')` without an AbortController. When the component unmounts (agent switch, tab change), in-flight fetches complete and call `setGroups()` on the unmounted component. While React 18 suppresses the warning, this is still a resource leak and can cause subtle bugs if the component is remounted with different state. The polling interval at line 30 also captures the `fetchGroups` closure from when the effect ran, though since `fetchGroups` doesn't depend on any state, this is functionally correct.
- **Evidence:**
  ```typescript
  // Lines 27-32: No abort signal
  useEffect(() => {
    fetchGroups()
    const interval = setInterval(fetchGroups, 10_000)
    return () => clearInterval(interval)
  }, [agentId])
  ```
  Compare with `useGovernance.ts` lines 196-210 which properly uses `AbortController`.
- **Fix:** Add an AbortController to the useEffect, pass `signal` to `fetchGroups`, and abort on cleanup. Follow the pattern in `useGovernance.ts`.

## NIT

### [CC-GOV-007] Haephestos persona: unquoted shell variables in Step 5 bash blocks
- **File:** ~/ai-maestro/agents/haephestos-creation-helper.md:74-76, 85-91, 104-106
- **Severity:** NIT
- **Category:** shell
- **Confidence:** CONFIRMED
- **Description:** Several shell code blocks in the Haephestos persona use unquoted variable expansions, which would break if paths contain spaces (e.g., `$TOML_FILE`, `$OUTPUT_DIR`, `$PLUGIN_NAME`). While these are in a markdown persona file (instructional, not directly executed by a shell), agents following these instructions would produce buggy scripts.
- **Evidence:**
  ```bash
  # Line 74: unquoted glob + head
  TOML_FILE=$(ls ~/agents/haephestos/toml/*.agent.toml | head -1)
  # Line 76: unquoted variable
  OUTPUT_DIR="$HOME/agents/role-plugins/$PLUGIN_NAME"
  # Line 106: unquoted $TOML_FILE in jq
  -d "$(jq -n --arg tc "$(cat $TOML_FILE)" '{tomlContent: $tc}')"
  ```
- **Fix:** Quote all variable expansions: `"$TOML_FILE"`, `"$OUTPUT_DIR"`, `"$PLUGIN_NAME"`. Use `"$TOML_FILE"` in the `cat` command. The `ls` piped to `head` is also fragile — consider using `find ... -print -quit` or glob directly.

### [CC-GOV-008] TitleAssignmentDialog: duplicated COS removal logic (DRY violation)
- **File:** ~/ai-maestro/components/governance/TitleAssignmentDialog.tsx:295-306, 333-344, 365-376, 401-412
- **Severity:** NIT
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The `Promise.allSettled` COS removal pattern is copy-pasted 4 times across different transition branches (autonomous, member, architect/integrator/orchestrator, manager). Each copy is ~12 lines of identical logic. While functionally correct, this makes maintenance error-prone — a fix in one copy might not be applied to all.
- **Fix:** Extract into a helper function like `removeAllCOSAssignments(password: string): Promise<void>` at the top of `handleRoleChange`, following the same pattern as `clearGovernanceTitle` and `setGovernanceTitle` helpers already defined there.

## CLEAN

Files with no issues found:
- (None — all files had at least one finding)

## Self-Verification

- [x] I read every file in my domain COMPLETELY (all lines, not skimmed, not grep-only)
- [x] For each finding, I included the exact file:line reference
- [x] For each finding, I included the actual code snippet as evidence
- [x] I verified each finding by tracing the code flow (not just pattern matching)
- [x] I categorized findings correctly:
      MUST-FIX = crashes, security holes, data loss, wrong results
      SHOULD-FIX = bugs that don't crash but produce incorrect behavior
      NIT = style, convention, minor improvement
- [x] My finding IDs use the assigned prefix: CC-GOV-001, -002, ...
- [x] I did NOT report issues outside my assigned domain files
- [x] I noted code paths that appear to lack test coverage (no test files found for these components)
- [x] My report has all required sections: MUST-FIX, SHOULD-FIX, NIT, CLEAN
- [x] I listed CLEAN files explicitly
- [x] Total finding count in my return message matches the actual count in the report (8 findings: 2 must-fix, 4 should-fix, 2 nit)
- [x] My return message to the orchestrator is exactly 1-2 lines
