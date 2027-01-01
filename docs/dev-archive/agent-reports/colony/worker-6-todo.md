# worker-6 — todo cards (lines 44-51 of /tmp/nobox.tsv)

8 cards processed. 44 acceptance boxes added total, all unchecked (`- [ ]`). No re-columning, no ticking.

## 1. TRDD-H18PO5YJ — finalize-three-role-plugin-governance-for-pr
- 6 boxes added.
- FLAG: STATE block says the whole restrict-to-3 plan was REVERTED (misread of the USER's mandate) on
  2026-07-22 — "awaiting USER clarification on what 'ready' concretely requires". The card is genuinely
  open but its premise (restrict titles server-side) is explicitly retracted; boxes were derived from the
  still-current parts (MANAGER existence, fleet reconciliation, tests, comm-graph) rather than the
  reverted P0-P3 plan.

## 2. TRDD-HW72YBZW — build-the-assistant-manager-channel
- 6 boxes added.
- FLAG: frontmatter `column: todo` but the STATE block and the final Approval-log line both say the card
  is in `dev` ("Column: todo -> dev"), and `implementation-commits: [bb910a7f]` confirms half 1 landed
  (verified via `git show bb910a7f`). Column/frontmatter is stale relative to the card's own prose.

## 3. TRDD-89LVZSQ0 — script-layer-cannot-read-terminal-text
- 7 boxes added.
- FLAG (major): fully implemented already. `app/api/agents/[id]/block-state/route.ts` calls
  `capturePane`, returns the structured verdict shape the card specifies, is registered as `strict` in
  `security-registry.json` (`GET_/api/agents/[id]/block-state`), and is referenced as landed
  ("TRDD-89LVZSQ0, and already landed") by a sibling card (LT5N2JA4). `implementation-commits: []` and
  `column: todo` are stale.

## 4. TRDD-8RVDY7ND — inject-only-when-blocked
- 6 boxes added.
- FLAG (major): fully implemented already. `services/agents-core-service.ts:1583` has "Gate 0b: R42.8
  blocked-only precondition", with a matching gate at line 1676. `implementation-commits: []` and
  `column: todo` are stale.

## 5. TRDD-LT5N2JA4 — one-agent-state-probe-for-manager-and-cos
- 7 boxes added.
- No flag on premise — genuinely open. `GET /api/agents/[id]/probe` does not exist yet. Card's own prose
  is careful/self-correcting (already fixed its own npt: mistake per trdd-doctor).

## 6. TRDD-80557822-comm-graph-downstream-sync (legacy UUID card)
- 6 boxes added.
- No obsolescence flag: verified `isReplyToInbound` and the "ADVISORY ONLY" comment are still present in
  `lib/communication-graph.ts:491` — the R6.10 gap this card tracks is still real. Premise is current
  despite the April creation date.

## 7. TRDD-d46b42e9-...-jsonl-session-browser (legacy UUID card)
- 6 boxes added, all with a strong caveat note in the file.
- FLAG (major): the entire 4-phase feature appears already shipped on this branch —
  `rust-tools/aim-jsonl-reader`, `scripts/aim-jsonl-reader`, `app/api/sessions-browser/**` (agents/
  sessions, range, search, context-breakdown, timelines, lifeline), `components/agent-profile/sessions/
  ChatTranscript.tsx`, with real commit history `c003168f..f4d23bd9`. `implementation-commits: []` and
  `column: todo` strongly contradict the tree. No Approval-log section existed; Acceptance block appended
  at end of file with the flag inline.

## 8. TRDD-e5aae555-...-haephestos-ephemeral (legacy UUID card)
- 4 boxes added, with a caveat note.
- FLAG (moderate): most of §3's ADD scope is already implemented — `app/api/system/client-availability/
  route.ts`, `hooks/useClientAvailability.ts`, the `AgentList.tsx` gate, and ephemeral/no-`--continue`
  persona-doc language all exist. Genuinely missing: the two named regression tests
  (`tests/haephestos-launch.test.ts`, `tests/haephestos-cleanup.test.ts`) — `tests/integration/
  haephestos-pipeline.test.ts` exists but doesn't cover either invariant. No Approval-log section existed;
  Acceptance block appended before the final `## 11.` tracking note.

## Summary
- 8 cards, 44 boxes added, 8 flags (varying severity — 2 major "already fully implemented", 1 major
  "reverted plan", 1 moderate "mostly implemented", 1 stale column/frontmatter, 3 verified-still-current).
