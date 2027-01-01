# TRDD-8E6XMDEX: CreateAgent skips G14b token revocation for the id it minted

## Verified facts (read at HEAD)
- CreateAgentRequest (types/agent.ts:517) has no `id` field; lib/agent-registry.ts:614 mints `uuidv4()` unconditionally. A caller cannot hand CreateAgent an existing id.
- `c.agent` is assigned exactly once in the CreateAgent pipeline: G04 (`c.agent = created`, element-management-service.ts ~10779); initialised null at ~10694. No other assignment.
- Token issuance exists only in lib/aid-token.ts and app/api/v1/auth/token/route.ts (HTTP route); nothing in CreateAgent gates calls it.
- CreateAgent gate order: G03 (workdir), G04 (registry create), G05 (workdir invariants), G06 (ChangeTitle), G07 (ChangeTeam), G07b (ChangeTitle re-apply), G07c (role-plugin presence verify). None starts a session or launches the program. ChangeTitle's G20 is reporting only (restart is done by the UI). ChangeTeam's `wakeAgent` calls (~7233, ~7415) are in undo paths and wake only `c.freezeHibernated` (teammates of the team being LEFT); a fresh agent has no prior team.
- Decision: flag passed at all three sites, G07b included (both proofs hold).

## Change (services/element-management-service.ts, +20 lines)
- New ChangeTitle option `agentCreatedInThisRun?: boolean` (documented).
- G14b: when true, returns before importing the token store; ctx.g14bRevocation stays unset; ops line "G14b: SKIPPED AID token revocation — agent <id> was minted in this CreateAgent run ...".
- G14b undo: `if (!ctx.g14bRevocation) return` — already safe when nothing recorded (read at ~3575).
- Passed at G06 (requested title, with why-comment), G06 default autonomous, G07b.

## ChangeTitle call sites in the file (flag?)
1493, 1500 (PG04 repair) no · 7091 (undo/compensation) no · 7147, 7307 (ChangeTeam) no · 8903 no · 9027 (rollback of previous title) no · 9507 no · 9523 (compensation) no · 10894 G06 YES · 10913 G06 default YES · 10978 G07b YES. grep: `agentCreatedInThisRun` in non-test code = 5 lines: type, G14b check, 3 call sites. No undo/compensation path passes it.

## Tests
- unit/title-change-revocation-fails-closed.test.ts: added (1) option true + throwing store: succeeds, store never called (counter), tokens untouched, loud ops line, title changed; (2) option absent + same fault: still fails closed, store called once. Existing fail-closed tests unchanged.
- integration/createagent-g06-g07-ordering.test.ts: the `vi.mock('@/lib/aid-token')` block + its comment removed; file passes. Plainly: this does NOT restore real coverage of the token store — with the skip, creation no longer reaches the token store at all, so the mock is simply unnecessary.
- Final run: title-related files (6, listed from find on tests/unit+governance name matches) incl. both files: all passed (see run). tsc --noEmit: 0 lines.

## Neuters (restored, cmp against /tmp/g14/service.final.ts identical)
- A (`if (false && options.agentCreatedInThisRun)`): 3 red — unit "agentCreatedInThisRun: a faulting token store is never touched…", integration "no title + no team → G06 defaults to AUTONOMOUS (R9.13 fallback)", integration "G07 undo: a gate that aborts AFTER a successful team join…".
- B (`if (true)` skip always): 4 red — unit positive control, "a revocation fault fails the change…", "a BUSY token store…", "option absent with the same fault still fails closed".
- Not covered by a neuter: G07b passing the flag is not pinned by a distinct test (the G07 undo integration test exercises a title+team path; not separately neutered).

Originals: /tmp/g14/service.orig.ts, tests *.orig in /tmp/g14.
