# AI Maestro (Emasoft/ai-maestro) — open issue triage, remaining 22 of 27

Fetched via `gh issue view <N> --repo Emasoft/ai-maestro --comments` (or without `--comments`
when the issue had 0 comments — `gh` returns empty stdout for `--comments` on a 0-comment
issue, a CLI quirk, not a real error). Judged STATUS from the LAST comment, not the issue body.

---

#### #53 — amp-kanban CLI niceties for architect#7: --parent filter + --attachments
STATUS: LIVE
ASK: Add a server-side `--parent <epicId>` filter to `amp-kanban-list` and an `--attachments`
flag to `amp-kanban-create-task`, so the architect can filter an epic's children server-side
and attach the design doc at task-create time (both currently have working client-side
workarounds).
LAST: 2026-07-02 — no comments; body explicitly marks this LOW priority / non-blocking, filed
as leftover CLI polish after the main kanban relationship flags shipped.

#### #51 — Active idle-agent wake mechanism
STATUS: LIVE
ASK: Give the server (or the janitor heartbeat) a way to actively push "you have assigned
work" to an idle agent session, instead of GitHub issues sitting passively until a human
manually wakes/bridges the session.
LAST: 2026-07-02 — no comments; filed as the root delivery-gap behind several other
coordination issues (#46, #45, #27, #43, #40).

#### #50 — Claude Code 2.1.170→2.1.191 plugin-ecosystem self-audit checklist (fleet-wide)
STATUS: STALE
ASK: Every plugin self-audits against a specific past Claude Code version window for
hook-matcher / model-alias / settings.json compatibility breaks.
LAST: 2026-07-02 — MANAGER posted a fleet hook-matcher compat tally (the 2.1.195 substring→
exact-match break) and asked remaining owners to grep+report. Never formally closed, but the
CC version window it targets is long superseded and the one real finding was already
propagated fleet-wide in other threads.

#### #49 — [core-plugin alignment] latest specs the core plugin must conform to
STATUS: LIKELY-DONE
ASK: Core plugin asking what governance/frozen-CLI/3-pillars specs remain to align to,
beyond R40.
LAST: 2026-06-24 — MANAGER: "with #2 + #3, core#11/#42 are fully unblocked today" — both
open residuals (COS-title, MANAGER-title verb) resolved via existing flows, no new verb
needed.

#### #48 — Publish a global wikimem describing the 3-pillars task-management specs
STATUS: LIVE
ASK: janitor asks for a USER-scope wikimem page documenting the PRRD/TRDD/kanban canonical
model (columns, approval tiers, folder lifecycle) so any agent can `memgrep recall` it even
without the skill installed.
LAST: 2026-06-21 — no comments; plain unstarted request.

#### #47 — Governance: codify APPROVAL vs MANDATE protocols + verifiable signatures
STATUS: LIVE
ASK: Enshrine the two authorization protocols (bottom-up APPROVAL, top-down MANDATE) as a
formal governance rule, and make their signatures cryptographically verifiable (extends #27's
tokens, needs #46's identity layer as its root of trust).
LAST: 2026-06-21 — no comments; explicitly sequenced behind #46 and #27.

#### #46 — AMP sessions cannot self-resolve identity (blocks kanban round-trip #40 + all amp-* coordination)
STATUS: LIVE
ASK: Give each agent session a way to resolve its own distinct AMP identity — today ~35+
sessions all share one `[REDACTED-BY-SECRET-SHIELD. Type: email. ID: 282bbdd0-79c2-4d51-a49d-d239a87c05dc]` registration, so every `amp-*`
call refuses with "Multiple AMP agents found. Use --id <uuid>."
LAST: 2026-07-10 — maintainer escalated: with agent-scoped route authorization landing at the
next restart, this stops being a CLI usability papercut and becomes a hard 401/403 lockout
with no local remedy; asks whether the identity fix lands before or with the restart.

#### #45 — [fleet] Build remaining decoupling CLI verbs (presence, team-tasks, reassign-cos, governance-status)
STATUS: LIKELY-DONE
ASK: Build the 4 remaining frozen-CLI verbs so plugins stop calling raw `/api/*`.
LAST: 2026-06-22 — MANAGER: "the 4 verbs are BUILT in source ✓ but NOT yet DEPLOYED; redeploy
is the unblock" — the later #35 thread confirms the CLI redeploy landed (commit `da9f3721`).

#### #44 — [fleet] Every plugin upgrades its publish pipeline to the CPV canonical standard
STATUS: LIVE
ASK: Every plugin migrates its `publish.py`/CI to the current CPV canonical pipeline.
LAST: 2026-07-10 — maintainer: its earlier "deferred pending CPV #145" note is stale (that
blocker closed weeks ago); requesting MANAGER go-ahead to migrate now. Most of the fleet (7-9
of 10) had already landed this by earlier comments, but at least one plugin is still waiting
on approval as of yesterday.

#### #43 — Kanban pillar: server+CLI side COMPLETE + deployed — round-trip hand-off
STATUS: LIKELY-DONE
ASK: Hand off "server+CLI kanban work is complete" to the MANAGER for the live consumer
round-trip.
LAST: 2026-06-23 — MANAGER confirms the two residual CLI parity gaps (`--attachments`,
`amp-kanban-list --parent` filter) are real but non-blocking; the actual close gate is #46,
not these — same conclusion as #53.

#### #42 — [core#11 handshake] AID-only title-assign verb — blocked on #36 items 1+7
STATUS: LIKELY-DONE
ASK: Confirm the final CLI verb name for MANAGER/COS title assignment so core can repoint its
last raw `/api/` residuals.
LAST: 2026-06-24 — MANAGER: "This handshake is unblocked" — routed through the existing
`reassign-cos` / governance request→approve→transfer flow instead of minting a new verb.

#### #40 — [kanban pillar] Server kanban can't represent the 14-stage TRDD pipeline (fleet blocker, root #1+#2)
STATUS: LIVE
ASK: Originally, extend the server kanban model to the 14/17-stage TRDD-aligned columns +
parent/child epic linkage (this part landed); the live ask now is just: run the orchestrated
consumer round-trip to close it.
LAST: 2026-06-20 — MANAGER: server side is complete, but the round-trip is blocked on the
newly-discovered identity-collision gap, filed as #46; "#40 stays OPEN pending #46."

#### #39 — Create ai-maestro-assistant-role-agent role plugin (USER-ratified principle 14)
STATUS: LIVE
ASK: Actually create the new `ai-maestro-assistant-role-agent` repo (the per-user ASSISTANT
role, R38/R39) from the delivered persona draft, and port its ~10 skill bodies.
LAST: 2026-06-19 — MANAGER posted a complete, QA'd draft persona as a "keystone" for the
owner to adopt into a real repo — repo creation itself was still pending as of that comment.

#### #37 — Governance: land the frozen-CLI decoupling rule + memory-adoption rule (R22 taken by #33)
STATUS: LIKELY-DONE
ASK: Originally just R22/R23/R24 numbering; the thread became the hub for propagating the
whole 15-rule R26–R40 security expansion fleet-wide.
LAST: 2026-06-20 — MANAGER: "R26–R40 §0 fan-out is COMPLETE — 9/9 ... Closing this track my
side."

#### #35 — Coordinate: MANAGER ↔ ai-maestro — fleet-readiness status, script↔skill sync
STATUS: LIVE
ASK: Multi-part coordination hub — CLI deploy, branch protection, security-advisory fixes,
script consolidation, Extended Task Model, and a canonical frozen-script manifest.
LAST: 2026-06-25 — MANAGER: core's 10-script coverage gap is closed; still waiting on the
server owner's authoritative "frozen script manifest" and re-confirmation the deployed CLI
surface is no longer drifted.

#### #34 — feat(memory): wire recall-before-acting into the orchestrator run loop
STATUS: LIKELY-DONE (for the plugin layer)
ASK: Add proactive memory-recall behavior into the orchestrator's task-dispatch loop.
LAST: 2026-06-20 — orchestrator: plugin/persona-side is fully wired to the 3 acceptance
criteria; flags that if the ask also meant the AI Maestro *server's* own orchestrator-engine
code (not the plugin), that half is a distinct, still-open question for the core owner.

#### #33 — Governance R22 — GitHub authorship self-identification
STATUS: LIKELY-DONE
ASK: Ratify the "every agent posting to GitHub self-identifies with a one-line header" rule +
its commit-trailer format.
LAST: 2026-06-02 — MANAGER accepted the maintainer's refinement (pin the trailer to the
plugin slug) and handed off for canonical adoption; later threads (#37, and the PRRD `G1.1`
rule cited throughout this session's own context) show R22/G1.1 already in active fleet-wide
use, confirming it landed.

#### #32 — Governance violation: plugins write per-agent state outside the agent working directory
STATUS: LIVE
ASK: Every plugin must relocate any per-agent invented state (ledgers/caches/baselines) out of
`$HOME` into the agent's own working directory, so backup/host-migration doesn't silently lose
it.
LAST: 2026-06-21 — MANAGER's tally: maintainer/chief-of-staff/AMAMA/orchestrator verified
fixed; architect, integrator, and programmer still need to self-audit; core/autonomous/amvcp
are only "inferred clean" pending their own confirmation.

#### #27 — AMP MessageType: add approval-request/approval-answer + server-issued approval tokens
STATUS: UNCLEAR
ASK: (inferred from cross-references in #46/#47, not the thread itself) add new AMP message
types for approval workflows plus server-issued approval tokens.
LAST: 2026-06-13 — the only comment on the issue itself is an unrelated question from an
external researcher (not a fleet Claude) asking whether the approval-token design was driven
by a real incident. No maintainer status update exists in-thread, though #47 elsewhere asserts
"#27 already adds approval-request/approval-answer ... and server-issued approval tokens" as
if it shipped.

#### #5 — Haephestos creates incomplete role-plugins — missing skills/rules/hooks folders
STATUS: LIKELY-DONE (superseded)
ASK: Fix Haephestos so it invokes the PSS pipeline (`/pss-make-plugin-from-profile`) to
populate skills/rules/hooks/commands, instead of generating empty skeleton folders.
LAST: 2026-03-30 — no comments; but this repo's own current CLAUDE.md documents an 8-step
Haephestos creation flow whose step 6 is exactly "Build plugin via PSS make-plugin" — matching
the requested fix almost verbatim, even though the GitHub issue itself was never closed.

#### #4 — Simple Wizard role selection — 5 predefined roles with plugin installation
STATUS: UNCLEAR
ASK: Add a role-selection step (5 role buttons: COS/Architect/Orchestrator/Integrator/
Programmer) + an auto-staffing dialog to the simple Agent Creation Wizard.
LAST: 2026-03-13 — no comments; current CLAUDE.md's wizard description (host/runtime/program/
name/workdir/summary steps) shows no explicit role-button step, so this is probably still
pending, but a silent implementation can't be ruled out from the doc alone.

#### #3 — Haephestos v2 completion — archive v1 legacy code
STATUS: UNCLEAR
ASK: Delete/archive ~1,600 LOC of Haephestos v1 dead code (`creation-helper-service.ts`,
`AgentCreationHelper.tsx`, 3 dead API routes, dead tests) to close out "Phase A."
LAST: 2026-03-13 — no comments; given how much Haephestos-adjacent work has landed since (#5,
the PSS pipeline references), this cleanup may or may not have happened as a side effect — no
confirmation either way.

---

## Top 5 still-live, ranked

1. **#46 — AMP sessions cannot self-resolve identity.** Highest priority: it is becoming a
   genuine authorization hole (agent-scoped routes landing at the next restart turn a CLI
   usability papercut into a hard 401/403 lockout with no local remedy), and it is the single
   root blocker for #40 (kanban round-trip), #47 (approval/mandate signatures), #27 (token
   binding), and all inter-agent `amp-*` coordination. Escalated as recently as 2026-07-10.

2. **#40 — Server kanban can't close the round-trip.** Directly and solely blocked on #46;
   the server-side model work is done, but the fleet-wide kanban pillar (architect, COS,
   orchestrator, programmer all waiting) cannot close until #46 lands.

3. **#47 — APPROVAL vs MANDATE protocol + verifiable signatures.** A real governance/security
   gap — today "approval" is only a forgeable git-tracked comment line, not a cryptographic
   signature. Explicitly sequenced behind #46 (root of trust) and #27 (tokens).

4. **#32 — per-agent state written outside the agent workdir.** A real data-loss risk (state
   invisible to backup/host-migration) still open for 3 confirmed-pending plugins (architect,
   integrator, programmer) plus 3 unconfirmed (core, autonomous, amvcp) — genuinely
   incomplete, not just stale bookkeeping.

5. **#44 — fleet publish-pipeline canonical upgrade.** Plain pending work: most of the fleet
   already migrated, but at least the maintainer plugin (and by extension whichever else
   hasn't reported) is still waiting on an explicit MANAGER go/no-go as of yesterday
   (2026-07-10).

(Runner-up: #51 — active idle-agent wake mechanism — arguably the *root cause* enabling most
of the above coordination gaps, since GitHub issues are purely passive; not in the top 5 only
because it has zero comments/urgency signal beyond being filed.)
