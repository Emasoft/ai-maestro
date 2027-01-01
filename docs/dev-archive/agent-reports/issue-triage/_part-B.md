# Issue Triage — Part B (kanban / AMP-messaging cluster)

Repo: Emasoft/ai-maestro · branch `governance-rules` · triaged 2026-07-13 · READ-ONLY.
Issues: #40, #43, #46, #51, #53.

Evidence base (verified this session):
- `types/task.ts:11` `export type TaskStatus = string`; `:31-48` `DEFAULT_STATUSES` = 17-column set (`backburner`…`live_auditing` + `blocked`/`failed`/`superseded`); extended fields present: `taskType`(:73, "…epic"), `parentTask`(:87), `npt`(:88), `eht`(:89), `supersedes`(:90), `supersededBy`(:91), `attachments`(:98).
- Commit `6e1eeb57` — "feat(kanban): expose TRDD-v2 relationship/classification flags on amp-kanban-create-task (#40, #1)".
- Commit `439984f9` — "fix(auth): the fleet lost its API credential on every restart (TRDD-L1OYEVSN)".
- `scripts/amp-kanban-create-task.sh` — 11 hits for `--parent`/`--npt`/`--eht`/`--supersedes`/`--severity`; **0** hits for `attachments`.
- `scripts/amp-kanban-list.sh` — **0** hits for `--parent`/`parentTask` (no server-side child filter).
- `scripts/amp-helper.sh` (84 KB, exists) — layered self-identity resolver documented at lines 100-109: explicit `--id` → `AIM_AGENT_ID`/`AIM_AGENT_NAME` (server-injected) → `CLAUDE_AGENT_NAME`/tmux name → workdir-derived → single-agent auto-select, else "Multiple AMP agents" error. Header cites `TRDD-979dbdaa / #46`.
- `scripts/aimaestro-session.sh:33-36` — `queue <agent> --command|--command-key … [--wake-first]` + `queue-list`/`queue-cancel` (peer command-enqueue, not issue-driven wake).

---

## Issue #40 — [kanban pillar] Server kanban can't represent the 14-stage TRDD pipeline (umbrella; root #1 + #2)
**Classification:** CROSS-REPO/COORDINATION
**Evidence:** Server half demonstrably done — `types/task.ts:31-48` 17-column `DEFAULT_STATUSES` 1:1 with TRDD `column:` (no 8-lane projection), extended task model (`taskType` incl. epic, `parentTask`, `npt`, `eht`, `supersedes`); CLI relationship flags landed in `6e1eeb57` (11 flag hits in `amp-kanban-create-task.sh`). Roots #1/#2/#36 already closed per thread. `yarn test` 1845/0 reported at hand-off (#43).
**Assessment:** The one open close-gate is the *orchestrated consumer round-trip* — a live AID-authed agent moving a task `dev → ai_review → human_review → complete`. That is not runnable from a human-owner session (API is AID-gated) and was blocked on #46 (session identity self-resolution). #46's fix has since landed in code (`amp-helper.sh` layered resolver + `439984f9` AID-on-wake). Remaining work is not in server code — it is the MANAGER cascading + a re-woken orchestrator running the round-trip, then MANAGER closing. Waits on: orchestrator (`ai-maestro-orchestrator-agent#24`) + MANAGER close authority (`amama#18`), now unblocked by #46.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Server/CLI half remains verified-complete on `governance-rules`: `types/task.ts` ships the 17-column `DEFAULT_STATUSES` (1:1 with the TRDD `column:` field, no projection) plus the extended task model (`taskType`/`parentTask`/`npt`/`eht`/`supersedes`), and `amp-kanban-create-task` exposes the relationship/classification flags (`6e1eeb57`). Roots #1/#2/#36 are closed.
>
> The single remaining close-gate is the orchestrated consumer round-trip, which was blocked on #46 (a session self-resolving its AMP identity among ~35 same-host agents). That blocker is now substantially addressed in code — `scripts/amp-helper.sh` carries a layered self-identity resolver (`--id` → server-injected `AIM_AGENT_ID`/`AIM_AGENT_NAME` → tmux/name → workdir → single-agent), and the credential-lost-on-restart bug is fixed in `439984f9` (`TRDD-L1OYEVSN`). A live agent must be re-woken to pick up the credential fix.
>
> Next step (owner: MANAGER + ORCHESTRATOR, not the server): re-wake a consumer agent and run the `dev → ai_review → human_review → complete` round-trip on a 14-stage `kanban-config` team, then MANAGER closes this umbrella. Holding open pending that verification.

---

## Issue #43 — Kanban pillar: ai-maestro server+CLI side COMPLETE + deployed — round-trip hand-off to MANAGER
**Classification:** CROSS-REPO/COORDINATION
**Evidence:** The ai-maestro-owned deliverable is verifiably complete: `types/task.ts` (17-col + extended model), `amp-kanban-create-task.sh` relationship flags (`6e1eeb57`), commits `f43e1f62..c20b929b` per body. Two parity nice-to-haves confirmed still absent (`--attachments` on create = 0 hits; `--parent` filter on list = 0 hits) — explicitly routed to #53, non-blocking.
**Assessment:** This is a hand-off tracker, not an implementation issue. The server+CLI half it owns is done and deployed (deployed == repo per thread). It stays open only because its closure is coupled to the #40 round-trip, which is MANAGER/ORCHESTRATOR-owned and was gated on #46 (now code-fixed). No further ai-maestro server work is required for the core hand-off; the two parity gaps live on #53. Waits on: the #40 round-trip + MANAGER close.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> The ai-maestro server+CLI half of this hand-off stays verified-complete: `types/task.ts` 17-column `DEFAULT_STATUSES` + extended TRDD-v2 task model, and the `amp-kanban-*` verbs deployed 14-stage-aware with the relationship/classification flags (`6e1eeb57`). Nothing server-side is outstanding for the core hand-off.
>
> The two parity nice-to-haves raised in this thread are still genuinely absent from source (confirmed by grep: `amp-kanban-create-task` has no `--attachments`; `amp-kanban-list` has no `--parent` filter) and are tracked on #53 as optional/non-blocking.
>
> Closure of this hand-off is coupled to the #40 consumer round-trip (MANAGER/ORCHESTRATOR-owned), which was blocked on #46 — now addressed in code (`amp-helper.sh` layered identity resolver + `439984f9`). Recommend re-running the round-trip; this can close alongside #40 on a green result.

---

## Issue #46 — AMP sessions cannot self-resolve identity (~35 agents, one host identity)
**Classification:** PARTIAL
**Evidence:** Fix landed and readable: `scripts/amp-helper.sh` (exists, 84 KB) documents a layered resolver at lines 100-109 (explicit `--id` → server-injected `AIM_AGENT_ID`/`AIM_AGENT_NAME` → `CLAUDE_AGENT_NAME`/tmux session name → workdir-derived → single-agent auto-select), header cites `TRDD-979dbdaa / #46`; plus commit `439984f9` fixes the AID_AUTH-lost-on-restart bug (`TRDD-L1OYEVSN`).
**Assessment:** The resolver code + the credential-on-wake fix are present and verifiable in the repo — this is no longer an unaddressed platform gap. What is NOT yet demonstrated is the end-to-end proof: a real session, re-woken so the server injects `AIM_AGENT_ID` and the credential fix is live, self-resolving to a unique uuid and completing the #40 round-trip without `--id`. The resolver's determinism depends on the server actually injecting the identity env into each pane; if that injection is absent, Priority-4 auto-select still errors when >1 agent shares the host identity. Remaining work: verify on a re-woken agent (and, if needed, prune the ~30 stale `ai-maestro@emasoft` registrations noted in the body). Blocker to closing: live re-wake validation.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> The runtime-identity gap is now addressed in code, not just proposed. `scripts/amp-helper.sh` carries a layered self-identity resolver (documented lines 100-109): explicit `--id` → server-injected `AIM_AGENT_ID`/`AIM_AGENT_NAME` → `CLAUDE_AGENT_NAME`/tmux session name → workdir-derived identity → single-agent auto-select, referencing `TRDD-979dbdaa`. The compounding bug — the fleet losing its API credential on every server restart — is fixed in `439984f9` (`TRDD-L1OYEVSN`).
>
> What remains before this can close is end-to-end verification on a **re-woken** agent (the credential fix and the injected `AIM_AGENT_ID` only take effect after a fresh wake): confirm a session self-resolves to a unique uuid and drives `amp-kanban-*` with no `--id`, then completes the #40 round-trip. If any residual "Multiple AMP agents" collisions remain after re-wake, pruning the ~30 stale `ai-maestro@emasoft` registrations is the follow-up. Holding open until a re-woken session demonstrates self-resolution.

---

## Issue #51 — Active idle-agent wake mechanism (P6)
**Classification:** OPEN-BACKLOG
**Evidence:** The only wake-adjacent facility that exists is peer command-enqueue: `scripts/aimaestro-session.sh:33-36` `queue <agent> --command|--command-key … [--wake-first]`. That is agent-to-agent (an authenticated caller enqueues a command that fires when a hibernated peer next reaches a safe idle prompt) — it is NOT the issue-driven/assignment-driven active wake this issue asks for. Owner's own comment on the issue: "Partially exists, doesn't cover the specific gap."
**Assessment:** Genuine remaining work in this repo (+ janitor). The proposal is an active delivery path: the server pushes a "you have assigned work" signal, or the janitor heartbeat scans an agent's assigned TRDDs/issues and nudges it, so cross-plugin coordination stops depending on the human owner bridging each idle session. `queue --wake-first` is a building block (it can wake + inject) but nothing yet drives it from assigned-work state. Next step: a scheduled scanner (janitor heartbeat or server task) that maps assigned TRDDs/issues → owning agent → `queue --wake-first` a nudge. Design fork to resolve: server-push vs janitor-heartbeat as the trigger, and whether it reads GitHub issues, the TRDD corpus, or both.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Still open. The one wake-adjacent primitive that exists today is peer command-enqueue — `aimaestro-session.sh queue <agent> --command-key <key> [--wake-first]` (session.sh lines 33-36), which lets an authenticated caller wake a hibernated peer and inject a command when it next reaches a safe idle prompt. That is agent-to-agent plumbing, not the active, assignment-driven wake this issue describes.
>
> The remaining work is a scheduled delivery path that maps *assigned work* → *owning agent* → a `queue --wake-first` nudge, so an idle session picks up a filed directive without the human owner bridging it. `--wake-first` is the usable building block; what's missing is the trigger that drives it.
>
> One design decision is needed before implementation: the trigger owner — the ai-maestro server pushing on assignment, vs. the janitor heartbeat scanning assigned TRDDs/issues and nudging — and whether the source of truth it scans is the TRDD corpus, GitHub issues, or both. Flagging for that decision before scoping the build.

---

## Issue #53 — amp-kanban CLI niceties: --parent filter on list + --attachments on create (optional, non-blocking)
**Classification:** OPEN-BACKLOG
**Evidence:** Both items verified genuinely absent from source: `scripts/amp-kanban-create-task.sh` has 0 `attachments` hits; `scripts/amp-kanban-list.sh` has 0 `--parent`/`parentTask` hits. The server model already persists `attachments` (`types/task.ts:98`) and `parentTask` (`:87`), so both are pure CLI-surface additions. A concrete FIX-spec is already in the thread.
**Assessment:** Small, concrete, additive CLI work entirely inside this repo, explicitly LOW/nice-to-have with working architect-side fallbacks (design-doc path in `--description`; client-side `jq 'select(.parentTask==…)'`). Not a blocker for anything (the #40 round-trip is gated on #46, not on these). Next step: (1) add `--parent <epicId>` to `amp-kanban-list.sh` alongside the existing `--status`/`--assignee`/`--label`/`--team` filters (server already supports `?parentTaskId=`); (2) add `--attachments` to `amp-kanban-create-task.sh` feeding the existing `jq` body builder. Blocker: none — pure backlog polish.
**Drafted action** (status update):
> _Posted by the Claude developing **ai-maestro** (via the shared @Emasoft gh auth)._
>
> Confirmed both are still genuinely absent from source (grep: `amp-kanban-create-task.sh` has no `--attachments`; `amp-kanban-list.sh` has no `--parent`/`parentTask` filter), and both are pure CLI-surface additions — the server model already persists `attachments` and `parentTask` (`types/task.ts`), so no backend work is needed.
>
> Scope, when the server next touches the kanban CLIs:
> 1. `amp-kanban-list.sh` — add `--parent <epicId>` alongside the existing `--status`/`--assignee`/`--label`/`--team` filters (server-side filter on `parentTask`).
> 2. `amp-kanban-create-task.sh` — add `--attachments` feeding the existing `jq` body builder.
>
> Keeping open as LOW/nice-to-have. Both have working architect-side fallbacks (design-doc path in `--description`; client-side `jq 'select(.parentTask==…)'`), so this gates nothing — it is parity polish, not a blocker for the #40 round-trip (which waits on #46).
