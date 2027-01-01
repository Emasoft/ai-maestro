# teams-service.ts WHY-comment fix — Edit 1 & Edit 2

## Edit 1 — before
```
    // inside the outer try: a throw here propagates to the outer catch, which
    // runs the freeze-undo compensation below plus every other rollback, and
    // the caller sees team creation fail rather than a silently-unfrozen team.
```
## Edit 1 — after
```
    // inside the outer try: a throw here propagates to the outer catch, which
    // runs ONLY the freeze-undo compensation below — createNewTeam has no
    // team-level rollback (TRDD-C3CHP8L2), so a throw after the team record
    // and its COS are persisted leaves both behind under a 500 — and
    // the caller sees team creation fail rather than a silently-unfrozen team.
```

## Edit 2 — before
```
      for (const agentId of freezeUndo.hibernated) {
        try {
          const { wakeAgent } = await import('@/services/agents-core-service')
          await wakeAgent(agentId, { authContext: { isSystemOwner: true }, continueConversation: false })
```
## Edit 2 — after
```
      for (const agentId of freezeUndo.hibernated) {
        try {
          const { wakeAgent } = await import('@/services/agents-core-service')
          // The freeze killed these sessions through tmux with no RBAC gate,
          // so the undo reverses the pipeline's OWN kill with system-owner
          // authority for symmetry (R51: a compensation carries the authority
          // of the step it reverses) — a wake under the caller's authContext
          // could be refused (403) and strand the members under a failed create.
          await wakeAgent(agentId, { authContext: { isSystemOwner: true }, continueConversation: false })
```

## Grep verification
- plus-every-other-rollback count: 0
- TRDD-C3CHP8L2 count: 1
- 'no RBAC gate' count: 1

## git diff --stat
```
 services/teams-service.ts | 9 ++++++++-
 1 file changed, 8 insertions(+), 1 deletion(-)
```

## Full diff
```diff
diff --git a/services/teams-service.ts b/services/teams-service.ts
index 5e301d1f..8b23b617 100644
--- a/services/teams-service.ts
+++ b/services/teams-service.ts
@@ -513,7 +513,9 @@ export async function createNewTeam(
     // R51/fail-fast forbids (swallowing this into a console.warn would let the
     // caller believe an unenforced team is compliant). So this call is bare
     // inside the outer try: a throw here propagates to the outer catch, which
-    // runs the freeze-undo compensation below plus every other rollback, and
+    // runs ONLY the freeze-undo compensation below — createNewTeam has no
+    // team-level rollback (TRDD-C3CHP8L2), so a throw after the team record
+    // and its COS are persisted leaves both behind under a 500 — and
     // the caller sees team creation fail rather than a silently-unfrozen team.
     stage('Enforcing R31 incomplete-team freeze')
     const { freezeIncompleteTeam } = await import('@/lib/team-registry')
@@ -608,6 +610,11 @@ export async function createNewTeam(
       for (const agentId of freezeUndo.hibernated) {
         try {
           const { wakeAgent } = await import('@/services/agents-core-service')
+          // The freeze killed these sessions through tmux with no RBAC gate,
+          // so the undo reverses the pipeline's OWN kill with system-owner
+          // authority for symmetry (R51: a compensation carries the authority
+          // of the step it reverses) — a wake under the caller's authContext
+          // could be refused (403) and strand the members under a failed create.
           await wakeAgent(agentId, { authContext: { isSystemOwner: true }, continueConversation: false })
         } catch (wakeErr) {
           console.warn(`[teams] Failed to wake agent ${agentId} during freeze-undo:`, wakeErr instanceof Error ? wakeErr.message : wakeErr)
```

## vitest tail
```
stderr | tests/unit/create-team-freezes-incomplete.test.ts > createNewTeam wires the R31 freeze (TRDD-0KMDJVON) > a team whose roster already covers all 5 R12.1 titles is not frozen and nothing is hibernated
[teams] Failed ChangeTitle to MEMBER for agent agent-int: simulated role-plugin refusal: cannot retitle agent-int (integrator) to member

stderr | tests/unit/create-team-freezes-incomplete.test.ts > createNewTeam wires the R31 freeze (TRDD-0KMDJVON) > a throwing freeze fails team creation instead of being swallowed (fail-fast, row40)
Failed to create team: Error: simulated freeze failure
    at ~/ai-maestro/tests/unit/create-team-freezes-incomplete.test.ts:242:13
    at Mock (file://~/ai-maestro/node_modules/@vitest/spy/dist/index.js:285:34)
    at createNewTeam (~/ai-maestro/services/teams-service.ts:522:32)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at ~/ai-maestro/tests/unit/create-team-freezes-incomplete.test.ts:245:20
    at file://~/ai-maestro/node_modules/@vitest/runner/dist/index.js:915:20

 ✓ tests/unit/create-team-freezes-incomplete.test.ts (4 tests) 318ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
   Start at  03:44:22
   Duration  454ms (transform 294ms, setup 28ms, import 16ms, tests 318ms, environment 0ms)

rc=0
```
