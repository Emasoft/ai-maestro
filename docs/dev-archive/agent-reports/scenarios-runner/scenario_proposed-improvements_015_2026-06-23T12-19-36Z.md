# SCEN-015 AMP End-to-End Messaging — 11th-HOUR Proposed Improvements

**Run:** 20260623T121936Z (branch `governance-rules`, HEAD f7e9de26, app v0.35.54)
**Based on report:** reports/scenarios-runner/SCEN-015_2026-06-23T12-19-36Z.report.md
**Verdict:** PASS (26 PASS, 2 N/A, 0 FAIL, 0 app bugs, 0 source edits)

The scenario passed clean — there are no bug fixes to propose. These proposals target
**robustness, operator clarity, governance gaps, and test-infrastructure precision** surfaced
by the run. All are deferred (Phase 1 writes proposals only; the user approves in Phase 2).

---

## P1 — Soft-delete option in DeleteAgentDialog (cemetery recovery window)

**Problem.** The UI delete flow (DeleteAgentDialog → Delete Forever) **always** sends
`hard=true` (logs: `[DeleteAgent] "scen015-alice" deleted (hard=true, 16 gates)`). Server gate
G03 archives to the cemetery only when `!hard`, so a UI-deleted agent leaves **no cemetery
entry** and has **no recovery window**. SCEN-015 S023 (purge cemetery) is therefore vacuous —
the same is true of SCEN-009/10/11/12/13. A user who fat-fingers a delete cannot revive.

**Root cause.** `components/agent-profile/DeleteAgentDialog.*` (and the PATCH/DELETE caller)
hardcode `hard: true`; there is no UI affordance to choose archival.

**Concrete fix.** Add a third checkbox to DeleteAgentDialog: **"Archive to cemetery (recoverable)"**
defaulting to checked (= soft delete, `hard=false`), with "Permanently delete (no recovery)"
as the explicit hard path. Wire the dialog's `hard` flag from the checkbox instead of the
constant. Server G03 already branches on `hard`, so no server change is needed beyond ensuring
the registry tombstone path is exercised.
- File: `components/agent-profile/DeleteAgentDialog.impl.tsx` (the dialog), and the delete
  caller that builds the request body.
- Verification: delete a test agent with the new default → assert a cemetery entry appears
  (`GET /api/agents/cemetery` shows the archive) and the agent is revivable; delete with the
  "permanent" toggle → assert NO cemetery entry (current behavior preserved).

**Priority rationale.** P1 — data-loss-risk in the most destructive UI action; cross-scenario
recurring finding. Consolidates prior-run P0-PROP-001 (SCEN-015) and P1-PROP-002 (SCEN-013).

---

## P1 — `amp-send.sh --name` flag (UUID is non-memorizable in steady state)

**Problem.** In steady state (multiple agents registered), the AMP CLI requires `--id <UUID>`
because per-agent homes are UUID-keyed (`~/.agent-messaging/agents/<UUID>/`). The UUID is
non-memorizable, and the `.index.json` name→UUID map already exists — yet the *sender* identity
must still be given as a raw UUID. A human operator (or a scenario author) cannot reasonably
type `--id 2f3637da-bdd8-4288-bfd7-dddff4ad63cb`.

**Root cause.** `amp-send.sh` (and inbox/read/reply/download) resolve the operating identity
from `--id`/`CLAUDE_AGENT_ID`/`AMP_DIR` but do not offer a `--name` that resolves through
`.index.json`.

**Concrete fix.** Add `--name <agentName>` to all `amp-*.sh` scripts: look the name up in
`~/.agent-messaging/agents/.index.json`, resolve to the UUID, then proceed as if `--id` were
given. If the name is ambiguous/missing, error with the candidate list.
- Files: `scripts/amp-send.sh`, `amp-inbox.sh`, `amp-read.sh`, `amp-reply.sh`,
  `amp-download.sh` (the `--id` pre-source block, ~lines 20-30 in amp-send.sh) + the install
  copies at `~/.local/bin/`.
- Verification: `amp-send.sh --name scen015-alice scen015-bob "hi" "body"` delivers identically
  to the `--id` form; `amp-inbox.sh --name scen015-bob` lists it.

**Priority rationale.** P1 — usability blocker for the CLI's primary audience; the resolution
data already exists. Re-raises prior-run P1-PROP-001.

---

## P2 — Relax / honor the Node engine pin so `yarn build` works on Node ≥26

**Problem.** `yarn build` aborts on Node 26.3.0 (`engines: "node": ">=22.0.0 <26.0.0"`). The
scenario runner had to use `yarn --ignore-engines build`. A `.node-version` pins `22` but no
version manager is installed, so the active shell is on 26. Any contributor/CI on Node ≥26 is
blocked from building without the flag.

**Root cause.** Conservative upper bound `<26.0.0` in `package.json` `engines`, combined with
an environment that upgraded Node past the pin without a version manager to honor
`.node-version`.

**Concrete fix (two options, pick one):**
1. After a CI smoke test on Node 26, bump `package.json` `engines.node` to `>=22.0.0 <27.0.0`
   (Next.js 14 built cleanly on 26 in this run — 52s, all routes present).
2. Install `fnm` (or `nvm`) and document `fnm use` in the build instructions so `.node-version`
   is honored and the shell drops to Node 22 for builds.
- File: `package.json` (`engines`), and/or `docs/REQUIREMENTS.md` / build docs.
- Verification: `yarn build` (no `--ignore-engines`) succeeds on the host's Node, and
  `yarn test` passes on the chosen Node line.

**Priority rationale.** P2 — not a product bug, but it impedes every build/scenario on this
machine and any modern CI image.

---

## P2 — Governance rule: messaging a hibernated recipient (explicit semantics)

**Problem.** The current rule set (R1-R40, AMP graph) does not explicitly state what happens
when an agent sends an AMP message to a recipient that is **hibernated** (no tmux session).
SCEN-015 did not trigger this (both agents online), but the observed behavior is "stored in the
recipient's inbox until wake" — which is correct and desirable, but undocumented.

**Root cause.** AMP local delivery writes to the recipient's inbox dir regardless of online
state; there is no governance rule codifying the "deliver-to-inbox-even-if-hibernated +
notify-on-wake" contract, nor a rule on whether the sender is told the recipient is offline.

**Concrete fix.** Add a governance rule (silver) in `docs/GOVERNANCE-RULES.md`: "AMP messages
to a hibernated agent are persisted to the recipient's inbox and surfaced on next wake; the
sender receives a normal delivery acknowledgment (delivery ≠ read). Senders MUST NOT assume
synchronous receipt." Optionally, have `amp-send.sh` print "recipient currently offline —
queued to inbox" when the recipient's registry status is offline.
- Files: `docs/GOVERNANCE-RULES.md` (new rule), optionally `scripts/amp-send.sh` (offline hint).
- Verification: a new scenario (proposed below) sends to a hibernated agent, wakes it, asserts
  delivery.

**Priority rationale.** P2 — closes a documented-behavior gap; low risk, improves operator
mental model. Answers 11th-HOUR Q7.

---

## P3 — Soften `amp-send.sh` "No AMP registration found. Auto-registering…" noise

**Problem.** Every first send/reply prints `No AMP registration found. Auto-registering…` even
though G12 already provisioned the home (keys + config + index). It reads as a warning and
could make an operator think G12 failed. The "registration" is a local provider-profile step
that mints no server key (amp-api-keys.json was unchanged this run).

**Root cause.** `amp-send.sh` checks for a *provider registration* file separately from the
G12-provisioned identity and prints the auto-register notice unconditionally on first send.

**Concrete fix.** Detect an existing UUID-keyed `config.json` and either skip the notice or
reword to `Registering local provider profile (one-time)…` so it doesn't look like a missing
identity.
- File: `scripts/amp-send.sh` (the auto-register branch) + install copy.
- Verification: first send from a G12-provisioned agent prints the softened line; functionality
  unchanged.

**Priority rationale.** P3 — cosmetic operator-clarity polish.

---

## P3 — Reconcile SCEN-015 authoring discrepancies (self-consistency)

**Problem.** Four non-blocking authoring drifts in `tests/scenarios/SCEN-015_*.scen.md`:
(1) `required_tools` still lists deprecated `mcp__chrome-devtools__*` (should be
`browser_stack: dev-browser`); (2) S008/S010 say "role-plugin none" but R9.13 forces
`ai-maestro-autonomous-agent` (no opt-out in wizard Step 6); (3) S009/S013/S017 verify text uses
flat JSON paths but the real schema is nested (`config.agent.name`, `envelope.from`,
`payload.message`); (4) S002 prose lists 7 backup files but the frontmatter rewipe-list
(intentionally) has only 2.

**Root cause.** Scenario authored before R9.13 mandated AUTONOMOUS role-plugins, before the
dev-browser migration, and the verify text was written against an assumed flat schema.

**Concrete fix.** Edit the scenario file: set `browser_stack: dev-browser`, drop `required_tools`;
reword S008/S010 to "role-plugin: ai-maestro-autonomous-agent (R9.13-mandated, only option)";
update S009/S013/S017 verify text to the nested jq paths; align S002 prose to the 2-file
rewipe-list. (Deferred to an authoring pass — the runner did NOT edit the scenario this run
since all 4 are non-blocking and the run adapted.)
- File: `tests/scenarios/SCEN-015_amp-end-to-end-messaging.scen.md`.
- Verification: re-run SCEN-015 with the corrected file; all verify steps pass against the
  documented paths.

**Priority rationale.** P3 — keeps the scenario self-consistent and prevents future false-alarm
"null" reads during verification.

---

## P3 — New scenario: AMP delivery to a hibernated/woken recipient

**Problem.** No scenario exercises AMP delivery across a hibernate/wake boundary (the gap behind
P2 above). The "deliver-to-inbox-while-offline + surface-on-wake" path is untested.

**Concrete fix.** Author SCEN-NNN: create Alice + Bob (AUTONOMOUS), hibernate Bob via UI, have
Alice send a message, assert it lands in Bob's inbox dir while Bob is offline, wake Bob, assert
the inbox notification surfaces and amp-read works. Cleanup as in SCEN-015.
- File: new `tests/scenarios/SCEN-NNN_amp-hibernated-delivery.scen.md` + setup/cleanup wrappers.
- Verification: the new scenario runs PASS.

**Priority rationale.** P3 — coverage expansion; depends on P2's governance rule for the
assertion to be meaningful.

---

## Summary table

| ID | Title | Priority | Files | Risk |
|----|-------|----------|-------|------|
| P1-a | Soft-delete option in DeleteAgentDialog | P1 | DeleteAgentDialog.impl.tsx + delete caller | LOW |
| P1-b | `amp-*.sh --name` flag | P1 | scripts/amp-*.sh + ~/.local/bin copies | LOW |
| P2-a | Relax Node engine pin / honor .node-version | P2 | package.json engines, build docs | LOW |
| P2-b | Governance rule: messaging hibernated recipient | P2 | docs/GOVERNANCE-RULES.md, amp-send.sh | LOW |
| P3-a | Soften amp-send auto-register notice | P3 | scripts/amp-send.sh | LOW |
| P3-b | Reconcile SCEN-015 authoring discrepancies | P3 | SCEN-015 scenario file | LOW |
| P3-c | New scenario: AMP hibernated-recipient delivery | P3 | new scenario file | LOW |
