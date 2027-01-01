# authorization.test.ts after soft-delete check
Before: 147 tests, 3 failing. After: 148 passed.
1. ChangeTitle Gate 0 case: mockGetAgent.mockClear() after caller authentication, before the pipeline call; assertion not.toHaveBeenCalled kept (now covers target and pipeline reads), updateAgent assertion kept.
2. COS delete read-throws and 3. change-title read-throws: getter throws only for the target id (member-a2 / tgt), returns a member row otherwise. Expected reasons and console.error spy assertions unchanged.
New case: getter throws for the caller id, so authenticateFromRequest returns 'Invalid or expired governance token' and no agentId.
Neuter: reason string in case 2 changed by one char, 1 failed with the reason diff, restored (diff vs saved copy identical; git diff --stat 17+/2-).
Other files all green: agent-auth 12, document-api 21, aid-token-nonce-pop 5, token-route-ledger-gate 7, agent-auth-spend-gate 11, transfer-resolve-route 12, team-api 24, api/trdd-archive-route 5.
Logs in /tmp/authz-fix/.