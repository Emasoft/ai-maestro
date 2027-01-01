# TRDD-QSB64KKQ neuter runs and new tests (2026-10-05)

Method: scratch worktree /tmp/aim-wt-b; each target source file cmp-identical to main tree before neutering (lib/agent-auth.ts and headless-delegated-strict-routes.test.ts differ there, not touched). One neuter at a time, then `cp` from main + `cmp` restore. Baselines green: ownership 7/7, mcp-discover 5/5, group-creation 6/6. Raw output: /tmp/qsb/n-*.txt.

| Box | Neuter | Test file | RED (by name) | Green |
|---|---|---|---|---|
| 1a | services/config-service.ts `if (!ownSlug || requestedSlug !== ownSlug)` -> `if (false && (...))` | conversation-parse-ownership | "REFUSES agent A reading agent B's transcript, and names the OWNERSHIP reason"; "FAILS CLOSED when the requester cannot be resolved at all" | 5/7 |
| 1b | route `parseConversationFile(resolved, auth.agentId)` -> `(resolved, undefined)` | same | "hands the resolved agentId from the credential to the service"; "a caller naming a DIFFERENT agentId in the body cannot change who is forwarded" | 5/7 |
| 2a | mcp-discover route `if (ownerErr) return ownerErr` -> `if (false) ...` | mcp-discover-serverconfig-gate | "REFUSES an AGENT posting an inline serverConfig, and NO subprocess is spawned" | 4/5 |
| 2b | remove `.strict()` from HOST_ECHO_SERVER_CONFIG | same | "REFUSES even the owner when the config carries a key the branch does not expect" | 4/5 |
| 3A1 | groups-service createNewGroup `checkSubscriberListAuth` call -> `{allowed:true}` | group-creation-injection | "REFUSES create that names another agent, and says which id was foreign"; "NO delivery on the refusal path" | 4/6 |
| 3A2 | updateGroup-site call -> `{allowed:true}` | same | "REFUSES an update that widens the list ... (the second door)"; "NO delivery on the refusal path" | 4/6 |
| 3A (both) | both call sites | same | create-refusal, update-refusal, "NO delivery on the refusal path" | 3/6 (card expected 3 red: matches) |
| 3B | `fromName` ternary -> `'AI Maestro'` | same | "attributes an agent broadcast to the REAL sender, never to \"AI Maestro\"" | 5/6 |

All expected red counts matched the recorded ones; no neuter reddened nothing. Every target file restored and cmp-confirmed identical to the main tree.

## Box 4: tests/unit/conversation-parse-route-403.test.ts (3 tests, main tree green)
Real route + real parseConversationFile; mocked only authenticateFromRequest and registry getAgent; HOME redirected to a temp dir (asserted in beforeAll).
- "agent A naming agent B's transcript gets HTTP 403 with the ownership error and no transcript content" (exact body asserted)
- POSITIVE CONTROL own transcript -> 200 with 1 message; POSITIVE CONTROL system owner -> 200 on B's transcript.
Neuter (route error branch `{ status: result.status }` -> `{ status: 200 }`): RED = the 403 test only (2 green). Restored, cmp same.

## Box 5: tests/unit/headless-conversation-parse-agent-credential.test.ts (4 tests, main tree green)
Real createHeadlessRouter().handle(), real route and service, identity seam mocked (authenticateFromRequest + Async share one mock), temp HOME.
- agent A naming B's slug -> 403 same body as full mode, no content
- POSITIVE CONTROL own slug -> 200 (body + identity survive delegation)
- no credential -> 401 auth_required; credential-shaped invalid token -> 401 invalid_credential
Neuter (config-service own-slug guard, as 1a): RED = the cross-agent 403 test only (3 green). Restored, cmp same.

## Final checks (main tree)
vitest on both new files: 2 files, 7/7 pass. `tsc --noEmit`: exit 0, 0 lines (no errors anywhere, none in other workers' files). Security finding: none; the real code refuses cross-agent reads in both modes.
Worktree /tmp/aim-wt-b: the 4 touched source files cmp-identical to main; the two new tests were copied there (scratch only).
