# Metadata clear vs system keys - DEFERRED, no change made

Tree untouched (git status clean; one fastedit attempt on ChangeMetadata was rejected, file unchanged).

## The two modes do NOT share a clear function
- Full mode: app/api/agents/[id]/metadata/route.ts:82 DELETE -> ChangeMetadata(..., {mode:'clear'}) in services/element-management-service.ts:7854. Clear builds an undefined-valued map over every existing key (EXE gate, ~7925-7935), so updateAgent's spread-merge wipes all keys, system-owned included.
- Headless mode: services/headless-router.ts:1950-1975 DELETE handler -> updateAgentById(id, {metadata: {}}) (line 1968) -> lib/agent-registry.ts:778-781 (MF-001: empty metadata object replaces entirely, wipes everything).
- Per amendment 1, a fix would have to be written twice (or the headless path rerouted through ChangeMetadata), and the headless-router edit is not feasible with this tool. Not landed, to keep the modes identical.

## Claim status
Confirmed by reading (not by a test; no test written since no fix is landing): both paths remove sessionSecretHash and amp.fingerprint.

## System writers found (for a later fix)
- sessionSecretHash: [REDACTED] (ChangeMetadata merge, session bootstrap); nulled deliberately at services/agents-core-service.ts:2755.
- amp block: lib/agent-registry.ts:2818-2825 (registers address/tenant/fingerprint/apiKeyHash); services/amp-service.ts:655-663 (amp-v1-api registration).
- Unsure/left clearable: everything else (no other server writer found).

## Explicit paths that would remain to null sessionSecretHash
- Merge/PATCH: ChangeMetadata merge mode (element-management-service.ts:7854, payload passed through) via PATCH metadata route; headless PATCH at headless-router.ts:1929-1948 also uses ChangeMetadata.
- services/agents-core-service.ts:2755 runs in hibernateAgent (starts line 2630), i.e. on every hibernate/stop of an agent, after the gates; failure is swallowed.
So an explicit path would remain; protecting it from clear is viable once both modes are fixed together.

## Suggested fix (needs headless-router edit)
Add a SYSTEM_OWNED_METADATA_KEYS set (sessionSecretHash, amp) next to ChangeMetadata, skip them in clear mode, and route headless DELETE through ChangeMetadata(mode:'clear') like its PATCH sibling. Tests: after clear, note gone and the two keys remain; PATCH {sessionSecretHash:null} still nulls it.
