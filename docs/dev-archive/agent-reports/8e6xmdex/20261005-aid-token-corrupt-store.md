# TRDD-8E6XMDEX: corrupt active-tokens store is a fault (lib/aid-token.ts)

Change: loadTokens (lib/aid-token.ts ~123-160): missing file -> []; exists but unreadable/unparseable/not an array of
records (token_hash and expires_at strings) -> THROWS "[aid-token] active-tokens.json exists but ..." with basename and
error code/class only (JSON SyntaxError text quotes file contents, so err.message is not used). Cache not updated on throw.
validateGovernanceToken wraps loadTokens in try/catch -> console.error + return null (so a stale _tokenIndex never answers).
Also shortened one LIB2-MAJ-13 comment in validateGovernanceToken (prose only).

Callers after change (file:line approx):
- issueGovernanceToken ~392, issueUserGovernanceToken ~444: inside withLock; throw propagates, nothing saved (file untouched).
- revokeTokensForAgentCompensable ~545 (and revokeTokensForAgent): propagates, no save. restoreTokens ~566: propagates.
- countTokensForAgent ~600: propagates (teardown post-condition fails loud).
- cleanupExpiredTokens ~609: propagates; no callers in repo.
- validateGovernanceToken ~480: caught -> null -> agent-auth.ts:132 returns 401. Never accepted, no crash.
No unguarded module-load or timer callers.

Tests: tests/unit/aid-token-corrupt-store-is-a-fault.test.ts, 6 pass. Neuter (lenient return [] in both branches):
corrupt-revoke, corrupt-validate, wrong-shape-revoke, wrong-shape-validate red (4); missing-file and valid-store green (2).
Restored; shasum verified OK. The neuter was applied by a python one-off to the project file (restored byte-exact from a copy),
not by fastedit.
Validate tests also assert the console.error fault message, since "null" alone is also what an empty store returns.

Checks: tsc --noEmit 0 lines. vitest over 22 files mentioning aid-token: 365 pass, 7 fail, all not mine:
- deleteagent-g08c-plugin-uninstall (1), deleteagent-rollback-parity (1): lib/agent-registry.ts:821 syntax error (another worker's in-flight edit).
- store-revocation-compensation (5): all in revokeTokensFromIssuerCompensable (portfolio-store, uncommitted other work); the aid-token revokeTokensForAgent tests there pass.
title-change-revocation-fails-closed passes. No existing test relied on corrupt-reads-empty.

## Amendment round (readers, owner paths, boot readers, empty file)

1. Every reader of the store (loadTokens call sites in lib/aid-token.ts: 389, 441, 480, 541, 562, 596, 605) and external callers
   (found by grep of every export across lib app services components hooks scripts server.mjs; tldr not used):
   - validateGovernanceToken (aid-token.ts:472, loadTokens at :480): try/catch INSIDE the function, logs one line (basename + code/class, no contents), returns null.
     Sole external caller lib/agent-auth.ts:132 -> null -> 401 'Invalid or expired governance token'. lib/ws-auth-gate.ts calls authenticateFromRequestAsync (fail-closed, comment :16). Never 500, never accepted.
   - issueGovernanceToken (:389) / issueUserGovernanceToken (:441), inside withLock: throw, nothing saved. External caller app/api/v1/auth/token/route.ts:240 is inside a try whose catch (~:253) returns 500 server_error. Acceptable: a mutating path, and the token exchange cannot proceed without the store.
   - revokeTokensForAgentCompensable (:541) / revokeTokensForAgent: throw. Callers services/element-management-service.ts:3555 (ChangeTitle G14b, catch rethrows -> runner rolls the title change back, fail-closed) and :9739 (DeleteAgent G06, no local catch -> pipeline runner failure/rollback).
   - restoreTokens (:562): throw, only called from the undo closure.
   - countTokensForAgent (:596): throws; external caller lib/agent-teardown.ts:140 (post-condition claims, async). Not wrapped there: a corrupt store makes that post-condition throw rather than report "clean". I did not check how the teardown caller handles the throw; OPEN if that matters (file outside write set).
   - cleanupExpiredTokens (:605): throws; no callers anywhere (lib/portfolio-store.ts:419 is a comment only).
2. Validation catches inside aid-token.ts (done in the first round). Test (f) added: corrupt store, validate returns null and does not throw.
3. OWNER paths do not read this store: lib/agent-auth.ts:70-98 (no Authorization/X-Agent-Id: cookie via validateSessionWithUser, else 401); the only import of aid-token in agent-auth.ts is :18, used only at :132 inside the `aim_tk_` Bearer branch. The session-secret path (isSessionSecret/validateSessionSecret, imported :20) is a separate module. lib/session-validate-server.mjs and server.mjs have no read of active-tokens.json (the .mjs mentions it only in a comment, :22). Confirmed by grep for aid-token|governance-tokens|active-tokens|validateGovernance over lib/*.mjs, server.mjs. The owner can operate the dashboard with a corrupt store.
4. Boot/timer readers: none. No module-load code in aid-token.ts calls loadTokens (module-level is only `let` caches); no setInterval/cron in aid-token.ts; cleanupExpiredTokens has no caller; grep of server.mjs and lib/*.mjs found nothing. Nothing OPEN. Note ensureTokensDir (mkdirSync) can also throw on a filesystem fault; unchanged behaviour, not part of this defect.
5. 0-byte file: treated as a FAULT. Evidence: saveTokens (:164-172) writes the full JSON (at minimum "[]", 2 bytes) to `<file>.tmp` then renameSync over the store, so the writer can never leave 0 bytes; JSON.parse('') throws and takes the fault path. Test added (empty file: revoke throws, bytes unchanged).
6. Test (g) added: no token directory at all -> revoke reports 0, no throw (also asserts the directory did not exist beforehand).
7. Re-run: aid-token-corrupt-store-is-a-fault + title-change-revocation-fails-closed: 13/13 pass. tsc: 1 error, tests/unit/agent-name-route-collisions.test.ts:36 (RESERVED_ROUTE_SEGMENTS missing on lib/agent-registry, other worker). lib/aid-token.ts shasum unchanged (good copy).
   The earlier neuter proof covered the original 6 tests only; the new tests were not neutered (the round-1 python neuter is the disclosed rule deviation, not repeated).
