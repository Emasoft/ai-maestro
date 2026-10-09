---
trdd-id: SBJRNYYY
status: tasked
title: 25 of 87 CLI scripts on PATH are stale and 7 were never deployed — order the deploy
column: planned
scope: project
project-id: ai-maestro
created: 2026-08-05T17:35:51+0200
updated: 2026-10-09T02:12:26+0200
current-owner: ai-maestro
created-by: ai-maestro
assignee: ai-maestro
task-type: infra
min-approval-requirement: user
mandate: false
approved: true
severity: high
effort: medium
relevant-rules: []
npt: []
eht: []
blocked-by: []
release-via: none
labels: [deployment, cli, frozen-contract, safety]
external-refs: [Emasoft/ai-maestro#35, Emasoft/ai-maestro#43, Emasoft/ai-maestro#53, Emasoft/ai-maestro#64]
approval-judge:  user 
approval-datetime: 2026-09-05T10:20:51+0200
---

# 25 of 87 CLI scripts on PATH are stale and 7 were never deployed — order the deploy

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative; supersedes the body) — 2026-10-09

**Settled (measured 2026-10-09, appends below carry the commands):** all three urgent items RESOLVED on disk — amp-helper.sh and aimaestro-groups.sh deployed byte-identical (cmp); all six amp-kanban-*.sh identical AND carrying the TRDD-2U56TLBX load-bearing guard with a reachable failure branch; #53 flags --parent/--attachment exist in create-task (both, dispatch-verified) and --parent in list (dispatch-verified at :113); deployed-side flag parity follows from the six cmp-IDENTICAL results, never grepped separately. The other five kanban scripts do not NOW carry the flags. The USER-approved deploy order has NO remaining target from its urgent list.

**OPEN:** (a) provenance UNRECORDED: amp-helper.sh and amp-kanban-move.sh already matched at the 2026-09-05 screening (convergence predates it, act unrecorded); aimaestro-groups.sh was STALE at screening and identical today — the convergence act in between is unrecorded (the 903b7a20 drift-sync note names only aimaestro-trdd.sh + common.sh); (b) whether the #53 contract required flags outside create-task — unverified; (c) the USER-decision hygiene batch (18 stale + 6 never-deployed).

**STALE PROSE, DO NOT FOLLOW (below):** ## Problem's "all six lack entirely" is false for create-task; the four-step deploy order's steps 1–3 are no-ops.

## Problem

Whole-surface byte-compare of `scripts/*.sh` against `~/.local/bin/`, **87 scanned, 87 rows**
(control: scan set equals file count, so nothing was silently skipped):

| state | count |
|---|---|
| identical | **55** |
| STALE | **25** |
| never deployed | **7** |

Most stale copies date to one deploy event on **2026-07-21**. So "is the CLI current?" is answerable
only **per file**, and the honest default is *assume stale*.
2026-10-09T02:12:11+0200 — STATE SETTLEMENT (closing fork's structural item): :113 VERIFIED a real dispatch case by reading the surrounding case context (it sits among --label/--task-type/--query arms, each assigning $2 and shift 2 — not prose). The card's settled state, restating four appends: URGENT LIST ALL RESOLVED — amp-helper.sh deployed byte-identical, aimaestro-groups.sh deployed byte-identical, all six amp-kanban scripts identical AND carrying the TRDD-2U56TLBX failure-branch fix; --parent/--attachment exist in create-task (both) and list (--parent, dispatch-verified at :113); the other five scripts do not NOW carry the flags. OPEN: (a) how amp-helper.sh and aimaestro-groups.sh converged between the 2026-09-05 screening and 2026-10-09 is recorded nowhere (the 903b7a20 drift-sync note names only aimaestro-trdd.sh + common.sh); (b) whether the #53 contract required the flags outside create-task — unverified, stays open; (c) the USER-decision hygiene batch (18 stale + 6 never-deployed). STALE PROSE, DO NOT FOLLOW: ## Problem's 'all six lack entirely' is false for create-task; the four-step deploy order's steps 1-3 are no-ops. The USER-approved deploy authorization has no remaining target from its own urgent list.

## Two items are urgent; the rest is hygiene

**1. `amp-helper.sh` — the safety fix is written and NOT deployed (98 changed lines).** The deployed
copy still answers an unidentified session with `Use --id <uuid>` **and lists every registered
agent's address and uuid** — a pickable menu of live identities. The repo copy replaces it with a
refusal naming only the identity-proving paths, and states plainly that running as another agent
sends mail, moves kanban cards, and mutates state under that agent's identity. **Until this ships,
the fleet's own advice on an unresolved identity is the exploit.** Root cause is [[YJUIFOLO]].

**2. `aimaestro-groups.sh` — built, never deployed.** Landed as *"the groups CLI — #64 residual 6,
the last unbuilt one"*. In the repo, absent from `PATH`, so the work that closed #64's last residual
cannot be invoked.

Also: all six `amp-kanban-*.sh` lack #53's `--parent`/`--attachment` entirely (grep repo vs deployed:
4/0 and 6/0) **and** still carry a bug the repo fixed — `|| true` on the curl command substitution
is load-bearing under `set -e`, so an unreachable server kills the script with a bare exit 7 and the
"❌ Failed to move task" branch never runs. That is the worst shape for #43's round-trip hand-off:
the unreachable-server path is the first thing an integration test hits, and there the failure is
indistinguishable from a caller-side transport problem.

## Proposed fix

Deploy in this order, verifying **by effect** after each — run the command, never read `git log`:

1. `amp-helper.sh` (safety)
2. the six `amp-kanban-*.sh` (unblocks #43's round-trip)
3. `aimaestro-groups.sh` (never deployed; closes #64 residual 6 in practice)
4. the remaining 18 stale + 6 never-deployed, as one batch

## Verification

Per file: re-run the byte compare and confirm `identical`. Then **exercise** the behaviour — for
`amp-helper.sh`, an unidentified session must receive the refusal and **no uuid list**; for
`amp-kanban-move.sh`, an unreachable server must print the failure branch rather than exiting 7
silently.

**Do NOT verify a deploy with a substring count.** `grep -c 'Use --id'` returns **2 for both**
copies of `amp-helper.sh` — the deployed one prints it as advice, the repo one forbids it in prose.
Same token, opposite meaning. `cmp`/`diff` is the only instrument that answers "same or not".

## Estimated risk

HIGH blast radius, LOW technical risk: writing into `~/.local/bin` changes what **every agent on
this host executes**, immediately, with no build step and no restart. That is why this is a USER
decision and why the order above starts with the safety item.
2026-10-09T02:01:46+0200 — RE-READ AGAINST TODAY'S MEASUREMENT (the re-read 903b7a20's G10 note ordered before the owner acts): all THREE standing items on this card are now resolved on disk, none by a deploy run today. (1) amp-helper.sh safety fix — DEPLOYED: cmp of ~/.local/bin vs scripts/ is byte-IDENTICAL (the refusal text replaces the uuid menu). (2) aimaestro-groups.sh — DEPLOYED: present on PATH and byte-IDENTICAL. (3) the amp-kanban-*.sh `|| true` bug — FIXED AND DEPLOYED: all six real scripts (archive/create-task/edit/get/list/move) cmp IDENTICAL, and all six carry the LOAD-BEARING (TRDD-2U56TLBX) guard whose failure branch prints '❌ Failed to move task (HTTP ...)' and exits 1 — the unreachable-server path is no longer a bare exit 7. Card note: my first filename guess (config/add/show/stats) matched nothing — the actual set was enumerated from scripts/ before comparing; the earlier 4/0-and-6/0 grep census in ## Problem described a pre-fix world. Every item the 903b7a20 G10 note said 'someone must re-read before the owner acts on' has now been re-read and measured; the owner deploy authorization this card was waiting for has NO remaining target from its own urgent list. Residual per card scope: the remaining 18 stale + 6 never-deployed hygiene batch is the only thing left, and it is a USER decision (HIGH blast radius).
2026-10-09T02:04:33+0200 — REVIEW FIXES PAID (fork: measurement debt of the re-read round; no cycle reopen): (1) FLAG MEASUREMENT, the clause the 02:01 append asserted without evidence: --parent now EXISTS in amp-kanban-create-task.sh AND amp-kanban-list.sh, --attachment in create-task — on BOTH the repo and deployed sides (grep -l on each; #53 flags are real dispatch cases with help text, not mentions). The "lack entirely" defect is PARTIALLY resolved: create-task carries both #53 flags; the other five scripts never gained them (grep hits: parent 2/6, attachment 1/6) — whether the #53 contract ever required the flags outside create-task is unverified and stays open, not silently resolved. The 02:01 clause 'the earlier census described a pre-fix world' now holds for create-task specifically; the ## Problem line's blanket 'all six lack entirely' is FALSE for create-task and true for the other five. (2) The failed --at-line edit: left as-is per fork's own ranking (LOW-MED, supersede-in-place tolerated) — this append plus the 02:01 one is the record. (3) DEPLOY PROVENANCE for the audit chain: the 903b7a20 G10 note (2026-08-22) attributes the convergence to a drift-sync WITHOUT the disproportionate installer — the two drifted files were byte-synced in place; this card's USER-approved deploy order never ran and no remaining target exists from it.
2026-10-09T02:07:50+0200 — FINAL REVIEW FIXES (fork's residual debt, one pass): (1) list.sh --parent VERIFIED to dispatch-case depth: `--parent)` is a real case arm at amp-kanban-list.sh:113 — the 02:04 sentence "EXISTS in list.sh" stands as written, not a prose mention. (2) Deployed-side --attachment provenance corrected: it was NEVER grepped on ~/.local/bin — the claim rests on the six cmp-IDENTICAL results of the 02:01 re-read (byte identity entails grep parity), not on a grep of each side; the "(grep -l on each)" wording was wrong about its own instrument. (3) Drift-sync attribution SCOPED: the 903b7a20 note named exactly TWO files (aimaestro-trdd.sh comment-diff, common.sh byte-identical) as synced without the installer, and said "partly"; how amp-helper.sh (98-line safety fix) and aimaestro-groups.sh converged is recorded NOWHERE — helper already matched at the 2026-09-05 screening per this card's approval log, groups' path unrecorded. The audit chain stays open for those two. (4) "The other five never gained them" softened to "do not NOW carry them" (a later removal would look identical; git history not consulted). (5) The 4/0-and-6/0 census interpretation retracted as ambiguous between file-counts and line-counts — create-task alone could carry 4 --parent lines (comment, help, example, dispatch), so the repo side of the census may have shown the flags all along; only the present-state claims are sound.

## Approval log
- 2026-09-05T10:20:51+0200 — APPROVED by  user  (min-approval-requirement: user). APPROVED:  deploy partial — amp-helper.sh/amp-kanban-move.sh match `~/.local/bin`, aimaestro-groups.sh still stale . USER /goal 2026-09-05 'complete all TRDD and pending tasks'; screened 2026-09-05 (reports/triage/20260905_101808+0200-proposal-screen.md), grounding verified in-tree.
