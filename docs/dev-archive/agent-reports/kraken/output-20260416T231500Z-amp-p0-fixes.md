# Implementation Report: SCEN-015 AMP P0 Fixes (BUG-015-01 & BUG-015-02)
Generated: 2026-04-16T23:15:00Z

## Task

Fix two P0 bugs in the AMP messaging pipeline identified by SCEN-015:

- **BUG-015-01**: UUID-vs-name directory drift in per-agent AMP home. The server wrote messages to `~/.agent-messaging/agents/<UUID>/` while CLI scripts read from `~/.agent-messaging/agents/<name>/`. Messages silently disappeared.
- **BUG-015-02**: Attachment field stripped from delivered messages + blob files never copied from sender to recipient inbox.

## Worktree context

- Worktree path: `~/ai-maestro/.claude/worktrees/agent-a3b619f2`
- Worktree branch: `worktree-agent-a3b619f2`
- Worktree base: `78c61b1c` (main line, different from `feature/team-governance`)
- `feature/team-governance` tip: `5cd45c5a`
- Merge base between the two: `2cbc859e` (significantly diverged)
- **Did NOT rebase** against `feature/team-governance`: the orchestrator's base-check assumption turned out to be inaccurate for this worktree — the two branches have completely different surface areas (this worktree has no `services/element-management-service.ts`). A rebase would have been destructive and would not match the "max 3-4 files" constraint. Fixes were applied to files that exist in THIS worktree.

## Commit

- SHA: `550a62fa9c70dc4ad3abb0f08ef49ed9b2706ed6`
- Message: `fix(amp): preserve attachments + UUID home safety net (BUG-015-01/02)`
- Stats: 1 file changed, 101 insertions(+), 2 deletions(-)
- Not pushed.

## Files Changed (1)

### `lib/amp-inbox-writer.ts`

Two functions modified, one bug each plus a shared safety-net pattern:

**`writeToAMPInbox`**:
- **BUG-015-01 safety net**: when `recipientAgentId` is provided, call `initAgentAMPHome(agentName, recipientAgentId)` before `resolveAgentAMPHome()`. This runs `autoMigrateToUUID()` to rename any legacy name-keyed directory to UUID-keyed, writes `agent.id` into `config.json`, and refreshes the `.index.json` entry. Without this, `resolveAgentAMPHome()` could return a UUID path that doesn't exist on disk; delivery would succeed against a non-existent tree while the CLI (`amp-inbox.sh`) read from the old name dir.
- **BUG-015-02 metadata preservation**: the serialized `payload` object now includes `attachments` via a conditional spread when the incoming payload has a non-empty attachments array. Previously the literal rebuilt payload from `type/message/context` only, silently dropping the array.
- **BUG-015-02 blob copy**: after writing the envelope to disk, iterate `payload.attachments`, skip URL attachments, and for each path-based attachment copy every blob file from `${senderHome}/attachments/<att_id>/` to `${recipientHome}/attachments/<att_id>/` with mode `0600`. Individual copy failures are logged but do NOT abort delivery (preserves happy-path semantics when only the metadata matters, e.g. mesh-routed messages).

**`writeToAMPSent`**:
- **BUG-015-01 safety net**: same `initAgentAMPHome` call for the sender's home.
- **BUG-015-02 metadata preservation**: same conditional `attachments` spread. No blob copy needed — the sender already has the files in its own `attachments/` tree.

## Files NOT Changed (and why)

- `services/element-management-service.ts` — does NOT exist in this worktree's branch. The proposal's G12 `AMP_DIR=<UUID>` change cannot be applied here. Out of scope for this worktree.
- `scripts/amp-send.sh` — does NOT exist in this worktree's tree; the AMP CLI scripts live in the `plugin/` git submodule, which is not checked out. Out of scope for this worktree.
- `lib/types/amp.ts` — the `AMPAttachment` TS type was left unchanged. Our code uses a safe narrowing cast (`as unknown as { id?: string; name: string; path?: string }`) because the amp-helper.sh writes an `id` field that isn't yet modeled in the TS type. Fixing the type would widen the change beyond the 3-4 file limit; the cast is tightly scoped and commented.

## Test Results

### Type check — `npx tsc --noEmit`
- 1 error total, pre-existing and unrelated: `hooks/useTerminal.ts(127,47): Cannot find module '@xterm/addon-unicode11'`
- Confirmed pre-existing by stashing the change and re-running: same error, no new errors introduced by our edit.
- Zero AMP-related errors.

### Lint — `npx eslint lib/amp-inbox-writer.ts --quiet`
- Clean. No errors, no warnings.

## Behavioural notes

- The safety-net `initAgentAMPHome` call is wrapped in try/catch with a warning log — init failures do NOT block delivery. `resolveAgentAMPHome` throws if it cannot find a UUID for the agent name, which is the correct behaviour (we'd rather fail loudly than create orphan directories).
- Attachment copy is best-effort per blob: one failed `copyFile` only affects that one file, not the whole message. This matches the proposal's "defensive" framing.
- URL-based attachments are deliberately skipped in the blob copy path — `amp-download.sh` resolves those directly via HTTP and doesn't need local blobs.
- The `attId` fallback (`id || name`) handles the mismatch between the TS type (which currently has only `name`) and the amp-helper.sh format (which writes an `id`). Attachments with neither are skipped (`if (!attId) continue`).

## Notes / Follow-up (NOT implemented here — for future Phase 3 work)

1. The proposal's P0 follow-ups for `initAgentAMPHome` (strict `needsUpdate` guard based on name drift rather than field-missing) were NOT applied here. The current `initAgentAMPHome` preserves a stale config if all fields happen to be present. The *safety-net* call added in this fix is defensive — it ensures the directory exists — but does not re-validate that the config matches the requested agent's identity. Left as-is because changing `initAgentAMPHome`'s override logic risks breaking other callers without a test suite to guard.
2. The proposal's P0-B (implement server-side `/api/v1/attachments/*`) is out of scope for this worktree — the API route directory shape in this branch would need verification first.
3. `lib/types/amp.ts` should ideally add `id?: string` to `AMPAttachment` to match the runtime shape produced by `amp-helper.sh`. Deferred to avoid widening the blast radius.
4. The CLI-side fix in `amp-send.sh` is tracked in the proposal but cannot be made here (submodule not checked out).

## Summary

Applied both P0 fixes to the one file that exists in this worktree and is directly on the delivery path. Type check and lint pass. One commit, no push.
