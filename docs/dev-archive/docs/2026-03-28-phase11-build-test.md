# Phase 11 Build & Test Report — 2026-03-28

## Build: PASSED

Production build completed successfully in ~31s. No errors.

## Tests: 5 FAILED / 26 PASSED (37 test failures out of 897 total)

### Summary Table

| Test File | Tests | Failed | Status |
|-----------|-------|--------|--------|
| governance.test.ts | 13 | 1 | FAIL |
| validate-team-mutation.test.ts | 18 | 7 | FAIL |
| services/teams-service.test.ts | 73 | 23 | FAIL |
| team-api.test.ts | 24 | 2 | FAIL |
| services/agents-core-service.test.ts | 68 | 4 | FAIL |
| All other 26 files | 701 | 0 | PASS |

### Failed Test Files Detail

⎯⎯⎯⎯⎯⎯ Failed Tests 37 ⎯⎯⎯⎯⎯⎯⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[11/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[12/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[13/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[14/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[17/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[18/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[19/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[20/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[21/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[22/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[23/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[24/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[25/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[26/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[27/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[28/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[29/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[30/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[31/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[32/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[33/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[34/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[35/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[36/37]⎯
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[37/37]⎯
---

### Raw Test Summary
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[37/37]⎯


 Test Files  5 failed | 26 passed (31)
      Tests  37 failed | 860 passed (897)
   Start at  04:52:42
   Duration  4.92s (transform 2.17s, setup 0ms, import 3.38s, tests 8.91s, environment 2ms)

error Command failed with exit code 1.
info Visit https://yarnpkg.com/en/docs/cli/run for documentation about this command.

 FAIL  tests/governance.test.ts > isChiefOfStaffAnywhere > returns false when agent is COS only on open teams
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ tests/governance.test.ts:334:54
--

 FAIL  tests/team-api.test.ts > PUT /api/teams/[id] > ignores chiefOfStaffId and type in body
AssertionError: expected 'closed' to be 'open' // Object.is equality

Expected: "open"
Received: "closed"

 ❯ tests/team-api.test.ts:359:28
    357|     expect(data.team.name).toBe('Updated Name')
    358|     // type and chiefOfStaffId must NOT have been changed
    359|     expect(data.team.type).toBe('open')
--

 FAIL  tests/team-api.test.ts > DELETE /api/teams/[id] > deletes team and returns success
AssertionError: expected 400 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 400

 ❯ tests/team-api.test.ts:409:24
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > type validation > rejects invalid team type values (R1.7)
AssertionError: expected { valid: true, …(1) } to deeply equal { valid: false, …(2) }

- Expected
+ Received

  {
-   "code": 400,
-   "error": "Invalid team type: \"hybrid\" (must be \"closed\")",
-   "valid": false,
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > COS rules > accepts assigning a COS on a closed team
AssertionError: expected { valid: true, sanitized: { …(3) } } to deeply equal { valid: true, sanitized: { …(2) } }

- Expected
+ Received

  {
    "sanitized": {
      "agentIds": [
        "agent-cos",
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > COS rules > auto-adds COS to agentIds in the sanitized output when COS is not a member (R4.6)
AssertionError: expected { valid: true, sanitized: { …(3) } } to deeply equal { valid: true, sanitized: { …(2) } }

- Expected
+ Received

@@ -3,9 +3,10 @@
      "agentIds": [
        "agent-1",
        "agent-2",
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > multi-closed-team constraint > rejects a normal agent that is already in another closed team (R4.1)
AssertionError: expected { valid: false, …(2) } to deeply equal { valid: false, …(2) }

- Expected
+ Received

  {
    "code": 409,
-   "error": StringContaining "agent-normal is already in closed team",
+   "error": "Agent agent-normal is already in team \"Existing Closed\". Remove from that team first.",
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > multi-closed-team constraint > allows the MANAGER agent to be in multiple closed teams (R4.3)
AssertionError: expected { valid: true, sanitized: { …(2) } } to deeply equal { valid: true, …(1) }

- Expected
+ Received

  {
    "sanitized": {
+     "chiefOfStaffId": "agent-cos-new",
      "name": "New Closed Team",
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > multi-closed-team constraint > rejects COS agent already in another closed team (G2: COS limited to 1 closed team, v2 Rule 21)
AssertionError: expected { valid: false, …(2) } to deeply equal { valid: false, …(2) }

- Expected
+ Received

  {
    "code": 409,
-   "error": StringContaining "agent-promoted-cos is already in closed team",
+   "error": "Agent agent-promoted-cos is already in team \"Existing Closed\". Remove from that team first.",
--

 FAIL  tests/validate-team-mutation.test.ts > validateTeamMutation > multi-closed-team constraint > rejects agent who is COS elsewhere from joining a new closed team (G2: max 1 closed team)
AssertionError: expected { valid: false, …(2) } to deeply equal { valid: false, …(2) }

- Expected
+ Received

  {
    "code": 409,
-   "error": StringContaining "agent-cos-elsewhere is already in closed team",
+   "error": "Agent agent-cos-elsewhere is already in team \"Other Closed\". Remove from that team first.",
--

 FAIL  tests/services/sessions-service.test.ts > deleteSession > handles cloud agent deletion without tmux kill
AssertionError: expected "vi.fn()" to be called with arguments: [ 'cloud-agent', false ]

Received: 

  1st vi.fn() call:

  [
-   "cloud-agent",
+   "cloud-1",
--

 FAIL  tests/services/sessions-service.test.ts > sendCommand > sends command to idle session
AssertionError: expected 409 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 409

 ❯ tests/services/sessions-service.test.ts:473:27
--

 FAIL  tests/services/sessions-service.test.ts > sendCommand > cancels copy mode before sending command
AssertionError: expected "vi.fn()" to be called with arguments: [ 'my-agent' ]

Number of calls: 0

 ❯ tests/services/sessions-service.test.ts:484:40
    482|     await sendCommand('my-agent', 'test')
    483| 
    484|     expect(mockRuntime.cancelCopyMode).toHaveBeenCalledWith('my-agent')
       |                                        ^
--

 FAIL  tests/services/sessions-service.test.ts > sendCommand > respects addNewline option
AssertionError: expected "vi.fn()" to be called with arguments: [ 'my-agent', 'test', { …(2) } ]

Number of calls: 0

 ❯ tests/services/sessions-service.test.ts:527:34
    525|     await sendCommand('my-agent', 'test', { addNewline: false })
    526| 
    527|     expect(mockRuntime.sendKeys).toHaveBeenCalledWith('my-agent', 'tes…
       |                                  ^
--

 FAIL  tests/services/teams-service.test.ts > createNewTeam > creates a team successfully
AssertionError: expected "vi.fn()" to be called with arguments: [ Array(3) ]

Received: 

  1st vi.fn() call:

@@ -2,10 +2,10 @@
    {
      "agentIds": [],
--

 FAIL  tests/services/teams-service.test.ts > createNewTeam > creates a team with description and agentIds
AssertionError: expected "vi.fn()" to be called with arguments: [ { name: 'Full Team', …(4) }, …(2) ]

Received: 

  1st vi.fn() call:

@@ -5,10 +5,10 @@
        "a2",
      ],
--

 FAIL  tests/services/teams-service.test.ts > createNewTeam > defaults agentIds to empty array when not provided
AssertionError: expected "vi.fn()" to be called with arguments: [ { name: 'No Agents', …(4) }, …(2) ]

Received: 

  1st vi.fn() call:

@@ -2,10 +2,10 @@
    {
      "agentIds": [],
--

 FAIL  tests/services/teams-service.test.ts > listTeamTasks > returns resolved tasks for existing team
AssertionError: expected [] to have a length of 1 but got +0

- Expected
+ Received

- 1
+ 0

 ❯ tests/services/teams-service.test.ts:373:32
--

 FAIL  tests/services/teams-service.test.ts > createTeamTask > creates task successfully
AssertionError: expected 400 to be 201 // Object.is equality

- Expected
+ Received

- 201
+ 400

 ❯ tests/services/teams-service.test.ts:411:27
--

 FAIL  tests/services/teams-service.test.ts > createTeamTask > passes all task fields to createTask
AssertionError: expected "vi.fn()" to be called with arguments: [ { teamId: 'team-1', …(5) } ]

Number of calls: 0

 ❯ tests/services/teams-service.test.ts:427:34
    425|     })
    426| 
    427|     expect(mockTasks.createTask).toHaveBeenCalledWith({
       |                                  ^
--

 FAIL  tests/services/teams-service.test.ts > createTeamTask > trims subject whitespace
AssertionError: expected "vi.fn()" to be called with arguments: [ ObjectContaining{…} ]

Number of calls: 0

 ❯ tests/services/teams-service.test.ts:443:34
    441|     await createTeamTask('team-1', { subject: '  Build API  ' })
    442| 
    443|     expect(mockTasks.createTask).toHaveBeenCalledWith(
       |                                  ^
--

 FAIL  tests/services/teams-service.test.ts > createTeamTask > returns 500 when createTask throws
AssertionError: expected 400 to be 500 // Object.is equality

- Expected
+ Received

- 500
+ 400

 ❯ tests/services/teams-service.test.ts:488:27
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > updates task successfully
AssertionError: expected 400 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 400

 ❯ tests/services/teams-service.test.ts:504:27
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns unblocked tasks
AssertionError: Target cannot be null or undefined.
 ❯ tests/services/teams-service.test.ts:517:36
    515|     const result = await updateTeamTask('team-1', 't1', { status: 'com…
    516| 
    517|     expect(result.data?.unblocked).toHaveLength(1)
       |                                    ^
    518|   })
    519| 

--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 404 when task not found
AssertionError: expected 400 to be 404 // Object.is equality

- Expected
+ Received

- 404
+ 400

 ❯ tests/services/teams-service.test.ts:535:27
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 400 for self-dependency
AssertionError: expected 'Cannot update task: team has no GitHu…' to match /itself/i

- Expected: 
/itself/i

+ Received: 
"Cannot update task: team has no GitHub Project linked"

 ❯ tests/services/teams-service.test.ts:546:26
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 400 for circular dependency
AssertionError: expected 'Cannot update task: team has no GitHu…' to match /circular/i

- Expected: 
/circular/i

+ Received: 
"Cannot update task: team has no GitHub Project linked"

 ❯ tests/services/teams-service.test.ts:557:26
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 400 for invalid status
AssertionError: expected 'Cannot update task: team has no GitHu…' to match /status/i

- Expected: 
/status/i

+ Received: 
"Cannot update task: team has no GitHub Project linked"

 ❯ tests/services/teams-service.test.ts:567:26
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > accepts valid status values
AssertionError: expected 400 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 400

 ❯ tests/services/teams-service.test.ts:578:29
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 500 when updateTask throws
AssertionError: expected 400 to be 500 // Object.is equality

- Expected
+ Received

- 500
+ 400

 ❯ tests/services/teams-service.test.ts:598:27
--

 FAIL  tests/services/teams-service.test.ts > updateTeamTask > returns 404 when updateTask returns null task
AssertionError: expected 400 to be 404 // Object.is equality

- Expected
+ Received

- 404
+ 400

 ❯ tests/services/teams-service.test.ts:608:27
--

 FAIL  tests/services/teams-service.test.ts > deleteTeamTask > deletes task successfully
AssertionError: expected 400 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 400

 ❯ tests/services/teams-service.test.ts:623:27
--

 FAIL  tests/services/teams-service.test.ts > deleteTeamTask > returns 404 when task not found
AssertionError: expected 400 to be 404 // Object.is equality

- Expected
+ Received

- 404
+ 400

 ❯ tests/services/teams-service.test.ts:641:27
