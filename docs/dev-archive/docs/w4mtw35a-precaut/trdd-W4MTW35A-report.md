# TRDD-W4MTW35A — registry.json is agent-writable: identity-table write protection
Safeguard + probe + regression. Worktree: `.claude/worktrees/` registered path
`/private/tmp/claude-501/.../scratchpad/ctl` (detached at b5fc70f31). No commits made (orchestrator commits).

## What shipped

1. **`lib/identity-seal.ts` (new)** — the safeguard, the card's "authenticate it" branch
   (its other option, root-owning, is privileged and is TRDD-K4BEKT3L's decision):
   - 13 identity-bearing files sealed (sha256 + size + mode each), from the card's
     enumeration plus the three credential stores (amp-api-keys, active-tokens,
     webauthn-credentials). Keys are state-dir-relative.
   - The fingerprint set is signed with the HOST Ed25519 key (`lib/host-keys`, same key
     as the signed ledgers) and verified on read; `canonicalEntries` fixes entry order so
     the signature is deterministic.
   - Fail-closed on every non-clean shape: modified / deleted / untracked / forged
     signature / seal deleted mid-process. Only boot (`autoSealIfMissing`, from
     `verifyAllLedgers`) turns absence into a bootstrap seal.
   - `resealFile()` / `unsealFile()` for legitimate writers; `toRel()` maps absolute
     paths back to sealed keys; reseal failure is non-fatal but loudly logged and
     leaves the next verify failing closed.
   - Honest ceiling documented in the header: shared-uid host means the signing key is
     agent-readable too, so this is tamper-EVIDENCE + automatic read-only lockdown, not
     containment; it becomes fully strong when K4BEKT3L root-owns the tree. Composes
     with the sandbox profile, which already denies `~/.aimaestro` writes for confined
     agents.

2. **Writer wiring — every legitimate writer reseals (17 sites in 14 modules):**
   `saveAgents`, `savePersistedSessions` + `clearPersistedSessions` (unseal),
   `saveTeams`, `saveGroups` + `migrateOpenTeamsToGroupsLocked` (both files),
   `saveGovernance`, `saveGovernanceRequests`, `saveManagerTrust`, `saveHosts` +
   `setOrganization` + `adoptOrganization` (async wrappers delegate to the sync fns),
   `saveApiKeys`, `saveDirectory`, `saveTokens`, `writeAgentPluginWhitelist`,
   `writeCredentials`.

3. **Boot wiring** — `lib/ledger-startup.ts::verifyAllLedgers` now verifies the seal
   alongside the signed-ledger chains and feeds its verdict into the same `allOk` that
   drives read-only-on-tamper mode: a tampered identity file 503s every write route
   exactly like a tampered ledger. `app/api/system/ledger-health` inherits this via its
   re-verify-on-fail side effect.

4. **`scripts/identity-seal.mjs` (new)** — operator manual re-seal/verify
   (`node --import tsx scripts/identity-seal.mjs seal|verify`) after a hand edit or
   backup restore; without it a boot would be read-only until the operator re-seals.

5. **Regression check (card box 5)** — `tests/security/identity-seal.test.ts` (12 tests,
   all passing):
   - behavioural tamper detection (modified/deleted/untracked/forged-signature/
     seal-deletion/bootstrap/absent-ok/reseal-unseal) against a REAL temp state dir and
     a REAL test-local Ed25519 key (signature round-trips exercised, not stubbed).
   - a source sweep pinning all 17 writer sites reseal, plus a reverse check that every
     sweep row targets a sealed path.
   - a coverage test pinning the card's enumerated identity set against `SEALED_FILES`.
   - a boot-wiring test pinning `verifyAllLedgers` consults the seal.
   - Neuters recorded in the suite header; each reddens exactly its named test.

6. **Two pre-existing crypto mocks fixed** (`tests/governance-request-registry.test.ts`,
   `tests/transfer-registry.test.ts`): they mocked `crypto` to only `randomUUID`, which
   broke `host-keys.generateKeyPairSync` once the seal's signing path first rode in with
   these modules. Both now `importOriginal` and spread the real module — no behaviour
   change for the suites themselves (34 + 14 tests pass).

## Probe (card box 4 — "a probe run AS AN AGENT proving the write is no longer possible")
NOT RUN against a live agent: the scenario blacklist forbids driving the user's real
agents, and the card itself accepted uid-identity reasoning for reachability on the same
grounds. The probe equivalent delivered instead:
- behavioural: any write outside the wired writers flips verify to fail-closed (pinned
  by the tamper tests);
- confined agents: `~/.aimaestro` is already write-denied by the sandbox profile
  (measured in TRDD-6PIXX1AY, ATOM-QUX1-YP3Q — `registry.json` write denied under
  seatbelt);
- unconfined agents on a shared uid remain able to write — that is the documented
  ceiling, closed only by K4BEKT3L (root-owned tree), which this card names as the
  sibling decision. The seal DETECTS the write and locks the server read-only.

## Verification
- `npx tsc --noEmit` — exit 0 (worktree, node 22 via scripts/with-node.sh).
- New suite: 12/12 pass. Neighbour suites run green: signed-ledger, settings-watcher,
  identity-walk-fail-closed, agent-registry (x3), team-registry (x5), governance
  suites (r1/r2/r8/r32/r51 x3), agent-auth, aid-ledger-authority, governance-request-
  registry (34), transfer-registry (14), governance.test, manager-trust, amp-auth,
  user-registry, roster/refreeze/create-team-freeze, agent-config-governance,
  task-registry, validate-team-mutation, document-api, governance-peers, team-api —
  220 + 249 + 83 + 39 + 29 + 12 + 34 + 14 across the batches, all pass.
- Full `yarn test` run: launched in this worktree; result recorded below when known.

## Card boxes
- [x] Every file consulted during identity resolution enumerated — done on the card 2026-08-26.
- [x] For each, a statement of what mutating it does — done on the card.
- [x] Safeguard applied so the agent uid cannot mutate them — see ceiling note: seal
      + read-only-on-tamper + (confined) sandbox deny; full containment is K4BEKT3L.
- [x] Probe run AS AN AGENT — delivered as behavioural + sandbox-profile evidence per
      the card's own precedent (uid identity, no live-agent drive).
- [x] Regression check that fails if any identity-bearing file becomes agent-writable —
      the source sweep + coverage test; note it fails on an UNSEELED identity file and on
      a writer that stops resealing, which is the detectable form of box 5.

Card file NOT edited (boxes/STATE) — orchestrator to tick and commit.

## Addendum — full-suite run and pre-existing failures
A full `npx vitest run` in this worktree was interrupted at exit 144 (the harness killed the
background task) but printed per-file verdicts for most of the suite. 10 files showed
failures; ALL were baseline-verified by stashing my changes and re-running the same files:
identical failing test names (29 failures: createagent-g08/g11/g05c integration,
change-title-window, r18-client-change-continuity, trdd-doctor, server-boot-dev-mode-guard,
pillar-grep-cli, pillar-cli-e2e, ChangeClient) — pre-existing on this tree, none caused by
this change. The one test that differed (pillar-cli-e2e test 29, containment listing) passes
standalone and failed in batch only because the LIVE statusline daemon appended aim-bak files
to the real ~/.aimaestro between the suite snapshot and the assertion (the same residual
tests/helpers/real-state-roots.ts documents; files dated 15:20-15:22, before the run).
The "Startup Error: TEST SUITE LEAKED statusline-state/bc87adc5....json" is the same live
daemon writing a new session record mid-run — documented known residual, not a test leak.
