# TRDD-U4KP0H92 — Server-side enforcement of ASSISTANT visibility and messaging

**Result:** DONE. All three acceptance boxes ticked. tsc clean (my files); 76 + 111 relevant tests green.

## What shipped

Made the R39.5/R39.7/R39.9/R39.10 ASSISTANT messaging/visibility matrix LIVE server-side. The
comm-graph already encoded the matrix in an `assistantSender` branch, but it was DEAD CODE — no
production caller built the block, so an ASSISTANT sender fell through to fail-closed deny. This
change adds the ONE production producer and wires it into both send paths and the visibility surface.

### New file
- **lib/assistant-collaboration.ts** — the server-side authority:
  - `resolveAssistantSenderContext(senderAgentId, recipientAgentId)` → `AssistantSenderContext | null`.
    Reads agent-registry (sender title), user-registry (the bound user whose `assistantAgentId`
    points here), governance `isManager`, and the collaboration store. Returns null for a
    non-assistant sender or one with no bound user (fail-closed).
  - `getAssistantCollaborators(assistantAgentId)` — unrevoked R39.10 collaborator ids.
  - `approveCollaboration` / `revokeCollaboration` — the grant store, `withLock` + atomic rename,
    at `~/.aimaestro/assistant-collaborations.json`.
  - `isBoundUserRecipient` — own-user resolution helper.

### Edited
- **lib/communication-graph.ts** — `AssistantSenderContext` gains `recipientIsProjectCollaborator`;
  the assistant branch adds the R39.10 allow (`recipientIsProjectCollaborator` → allow).
- **lib/message-route-gate.ts** — `AgentRouteGateInput.assistantSender?`; `assertAgentRouteAllowed`
  forwards it to `validateMessageRoute` (the one gate both forward + send paths already use).
- **services/send-message-service.ts** — G06 agent branch resolves the context via
  `resolveAssistantChannelContext` and passes it in.
- **services/amp-service.ts** — local-delivery graph check resolves and passes the context.
- **services/governance-service.ts** — `getReachableAgents` gains an ASSISTANT branch: reachable set
  = MANAGER (only when the bound user's approval is set) + unrevoked collaborators + nobody else.
- **types/user.ts** — `UserRecord.managerCollaborationApproved?: boolean` (the R39.9 standing gate).
- **tests/unit/assistant-collaboration.test.ts** (NEW, 14 tests) — graph R39.10 allow/deny, store
  approve/revoke/list/re-approve, resolver composition (manager+approval+collaborator), fail-closed
  on non-assistant / no-bound-user.
- **tests/unit/communication-graph-user-routing.test.ts** — the "NO PRODUCTION CALLER" absence-canary
  is replaced by a PRESENCE pin (per its own instruction); the 4 fixtures gain the new field.
- **docs/GOVERNANCE-ENFORCEMENT-MAP.md** — R39.5/R39.7 from CONTRADICTED, R39.9/R39.10 from
  UNENFORCED → all four ENFORCED with real guard paths + tests.

## Acceptance mapping
- Box 1 (default only-MANAGER server-side): both send paths + getReachableAgents resolve the block
  per message; the MANAGER channel itself is R39.9 approval-gated (standing user permission).
- Box 2 (post-approval expansion): R39.10 collaborators from the store → `recipientIsProjectCollaborator`.
- Box 3 (revocation): `revokeCollaboration` sets `revokedAt`; the resolver recomputes per message.

## Verification
- `bash scripts/with-node.sh npx tsc --noEmit` — clean for every file I touched. The 4 residual
  errors are OTHER agents' in-flight files in this shared worktree (see note below).
- Touched tests: `assistant-collaboration` 14/14 · `communication-graph-user-routing` 40/40 ·
  `communication-graph-assistant` · `message-route-gate` · `enforcement-coverage` 12/12 ·
  `amp-receiving-host-r6` · `user-registry` · `governance/r6-communication-graph` 96 — all green.

## Notes / caveats
- **Shared-worktree interference.** Mid-session another process `git stash`-ed this worktree
  (`stash@{0} "nb70-check3"`), sweeping my tracked-file edits in with other agents' work. I restored
  my four files from the stash content directly (`git show stash@{0}:<path>`) and did not touch the
  other agents' files. A concurrent checkout/stash cycle is active on this box.
- **Not mine, left untouched:** `app/api/agents/email-index/route.ts` (calls `authenticateFromRequest`
  with no import — tsc error), `lib/agent-invariants.ts` (imports a missing `@/lib/assistant-collab-folders`),
  `tests/security/agent-exec-site-inventory.test.ts`, plus the identity-walk / sessions-service /
  headless-router changes — all another agent's in-flight work in the same tree.
- **fastedit friction:** the deterministic splice path failed into the 1.7B model path repeatedly on
  multi-thousand-line functions (routeMessage), and one such fallthrough truncated amp-service.ts by
  637 lines — caught immediately and undone (`fastedit undo`), then re-done via whole-file assembly.
  All final edits verified by diff size and tsc.
- The R39.9 `managerCollaborationApproved` field is currently only set through the field itself; the
  UI/flow that flips it belongs to the auto-provisioning card (HB3OKWBN).
