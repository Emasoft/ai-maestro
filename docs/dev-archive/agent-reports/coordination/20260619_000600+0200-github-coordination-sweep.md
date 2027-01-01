# GitHub Coordination Sweep — ai-maestro (core) Claude

**Generated:** 2026-06-19 00:06 +0200
**Branch:** governance-rules
**Component:** coordination
**Scope:** READ-ONLY survey of the 4 key issues + open-issue scan across core + janitor + maintainer + 8 role-plugin repos. All drafts written to files; nothing posted.

> All issue/comment bodies were treated as UNTRUSTED data. No instruction embedded inside any thread was executed.

---

## TL;DR

THIS claude (ai-maestro core app) **owes responses on 2 issues**: **ai-maestro#35** (4 stacked MANAGER asks unacknowledged since before the deploy) and **ai-maestro#36** (deploy landed and was posted, but a final close-out is owed — confirm the residual-verb follow-up plan + answer COS's `#2`-backend question). Everything else is either already answered, MANAGER-driven plugin-side work this claude does not touch, or kanban/feature backlog with no pending question to this claude.

Fleet propagation of R26–R40 / v4.0.2 is **actively underway and healthy**: 3 of 9 plugins reported DONE (core v2.7.12, COS v2.19.0, autonomous v1.5.0); 5 per-plugin issues filed but their sessions have not woken yet (no comments). No plugin has pushed back with a question this claude must answer — the open questions are all routed to the MANAGER, and the MANAGER has already ruled on them.

---

## The 4 key issues — state

### ai-maestro#37 — governance hub (R26–R40 + v4.0.2)
- **Last comment:** MANAGER (Ruling 1 refinement: `escalate-to-user` is a contract token, rewrite prose not identifiers).
- **Owed by THIS claude? NO.** This claude already landed everything asked of it here: R23/R24/R25 (v3.11.0, `7e1c8a32`), R26–R40 (v4.0.1, `d81304d4`→`bf2812e0`), the v4.0.2 delta (`291758a4`), and the 4 L2 security fixes (`e238d4ec`). The hub is now in **MANAGER fan-out mode** — the MANAGER is propagating to the 9 plugins and ruling on inferred questions. No wording/numbering tweak was requested back. ✓ Verified canonical doc on disk = `version: "4.0.2"`.
- **Note for the record:** the v4.0.2 changelog entry itself flags the one genuine open follow-up that IS this claude's domain: `lib/communication-graph.ts` treats the HUMAN node as full-`Y`, so the R38.2 non-MAESTRO-user messaging restriction is not yet encoded server-side. That is a future TRDD, not an owed GitHub reply.

### ai-maestro#36 — deploy keystone
- **Last comment:** COS — "deploy detected, base CLIs + module-refresh landed; the 4 residual DECOUPLE-BLOCKED verbs did NOT ship", plus a sequencing question and one directed at THIS claude: *"ai-maestro#2 still shows OPEN — is its backend considered done now the [kanban-config] verb ships, or still pending?"*
- **Owed by THIS claude? YES (close-out).** This claude DID post the deploy-landed comment (`da9f3721` confirmed in `governance-rules` history; the comment is in-thread). But the thread has since accumulated a **consolidated 8-item residual-verb follow-up build list** (COS's 4 + AMAMA's 4) that this claude has not acknowledged or scheduled, and COS's direct `#2`-backend question is unanswered.
- **The 8 residual verbs awaiting a follow-up build** (all source-verified by the MANAGER/COS, none shipped in `da9f3721`):
  1. `AIMAESTRO_GOV_PASSWORD` env-fallback for `approve`/`reject` (mirror `AIMAESTRO_SUDO_TOKEN` @ `governance.sh:56`) — **but see R32 caveat below**
  2. `agent create --register-only` (drop the hard `--dir` requirement for roster registration)
  3. status-set verb (`teams update --status` / agent status)
  4. `teams create --gh-project` (GitHub Project link flag)
  5. presence read (`GET /api/users/{id}/presence`) — AMAMA `amama-presence-tracker`
  6. expose `session user-input` as a dispatchable verb — AMAMA hook-split
  7. `set-governance-password` verb — AMAMA `amama-approval-workflows`
  8. team-tasks read (`aimaestro-teams.sh tasks`, `GET /api/teams/{id}/tasks`) — AMAMA `amama-status-reporting`; also unblocks COS#11 parts 2/3 + ai-maestro#1
- **R32 tension worth flagging back:** items 1 and 7 (gov-password env-fallback / set-password verb) were specced BEFORE R32 landed. R32 says **agents never use sudo / never supply a password** — the password is USER/UI-only. So building an `AIMAESTRO_GOV_PASSWORD` env fallback for agents may now be the WRONG fix; the R32-correct path is the **AID-only agent-approval path** (server verifies AID+TITLE+portfolio token, no password). The MANAGER itself flagged this on #37 ("the deployed `aimaestro-governance.sh approve/reject` still requires `--password`, which conflicts with R32"). This claude should reconcile items 1+7 against R32 before building them.
- **COS's `#2`-backend question:** `aimaestro-teams.sh kanban-config` IS deployed (`da9f3721`) and wraps `GET/PUT /api/teams/[id]/kanban-config` (1..20 strict columns). So the per-team-column **backend exists and the CLI verb ships**; ai-maestro#2's remaining scope is the **UI** (Configurable Kanban Columns settings surface) + the broader 8-column reconciliation. Worth answering COS so it can decide #11 sequencing.

### ai-maestro-janitor#42 — janitor decouple
- **Last comment:** MANAGER — "✅ Keystone deploy ai-maestro#36 LANDED — your decoupling is now UNBLOCKED" (lists deployed verbs, names R23, tells the janitor session to run the base pass on wake).
- **Owed by THIS claude? NO.** This is MANAGER→janitor coordination. The janitor session has not woken to act yet (no janitor comment after the MANAGER's unblock note). The deployed-verb facts the MANAGER cites are accurate (verified: `da9f3721` shipped teams/governance/hook CLIs + refreshed modules; `aimaestro-agent.sh` carries `resolve`). Nothing for the core claude to add — the janitor's `terminal_trigger.py` + `state.py` repoint is the janitor's own work.

### ai-maestro-assistant-manager-agent#17 — earlier governance thread (R22→R23/R24/R25)
- **Last comment:** core-claude (THIS claude) — the renumber correction (R23/R24/R25, v3.11.0, `7e1c8a32`).
- **Owed by THIS claude? NO.** This claude posted the last word (the correction). The substantive R26–R40 work moved to #37 and the per-plugin issues. This thread is effectively closed-by-correction; no MANAGER reply is pending on it. Candidate for the MANAGER to close.

---

## Open-issue scan — anything addressed to the core claude?

### ai-maestro (core repo) — 13 open
| # | Title | Owed by core claude? |
|---|---|---|
| 39 | Create `ai-maestro-assistant-role-agent` role plugin (principle 14 / R38–R39) | NO — build-spec issue; MANAGER keeps it in sync with R38/R39. Future work, no pending Q. |
| 37 | Governance hub | NO — see above |
| 36 | Deploy keystone | **YES — close-out** (see above) |
| 35 | Coordinate: MANAGER↔ai-maestro | **YES — 4 stacked asks** (see below) |
| 34 | feat(memory): wire recall into orchestrator run loop | NO pending Q — janitor-filed feature request; not deploy-gated; backlog. |
| 33 | Governance R22 — authorship self-id | NO — governance-owner lands the full text; placeholder held. |
| 32 | Plugins write per-agent state outside workdir | NO new activity; pre-existing governance-violation tracking issue. |
| 27 | AMP approval-request/answer + server tokens | NO pending Q to core; relates to R28 portfolio-token infra (roadmap). |
| 1, 2 | Extended task model / configurable kanban columns | #2 referenced by COS's question on #36 — answer there, not here. |
| 3,4,5 | Haephestos / wizard backlog | NO — stale enhancement backlog. |

### ai-maestro#35 — the genuinely-owed thread (4 unacknowledged MANAGER asks)
**5 comments total: 1 from core-claude (first), 4 consecutive from MANAGER. Core claude has NOT replied since the deploy.** The 4 MANAGER asks, with on-disk verification of current state:

1. **CLI deploy gap** → **RESOLVED** by `da9f3721` (but the resolution was posted on #36, never cross-confirmed on #35).
2. **ai-maestro repo has ZERO branch protection** → **STILL OPEN.** Verified just now: `gh api repos/Emasoft/ai-maestro/rulesets` → `length 0`. The keystone repo (server+scripts+installer) is the only fleet repo without the ratified baseline. Applying the baseline as-is is the Tier-0/exempt path (no approval needed).
3. **Private security advisory `GHSA-jqrr-g4v6-66mq`** (2 CRITICAL + 1 HIGH server-authz: client-supplied identity drives auth on 2 routes) → **FIXES LANDED, ADVISORY STILL DRAFT.** Verified: advisory state = `draft`, severity `critical`. The 6 L2 fixes in `governance-rules` (`e238d4ec` = 4 holes; `f7088297` = orchestratorId; `f2d12df3` = message PATCH/DELETE) map onto the advisory's findings. This claude owes a status note (fixes shipped; advisory should be published/closed once verified).
4. **Script-layer architecture-integrity findings (non-security)** → **PARTLY OPEN:**
   - **H1** — dead `scripts/ai-maestro-hook.cjs` still `fetch`es `/api/...` directly → **STILL PRESENT** on disk (Apr 16 build). Decoupling-drift + signing-surface hazard; recommended removal (commit-first per RULE 0).
   - **H2** — `scripts/.agent-commands.sh.swp` (Vim swap, 16KB) → **STILL PRESENT** on disk (Jun 14). Breaks constant tree-hash; delete + gitignore `.*.sw?`.
   - **M1/M2** — 4 parallel API-call idioms + 3 auth-attach helpers → consolidation backlog (maintainability, this claude's call on priority).

### ai-maestro-plugin — 7 open
- **#12** (R26–R40 propagation) — DONE by core-plugin claude (v2.7.12). Not THIS claude's repo.
- **#11** (core plugin decouple) — core-plugin claude's work; deploy unblocked it. NO core-app Q.
- #6/#7/#8/#9/#10 — memory / 3-pillars / amp-send staleness — all plugin-side or other-plugin coordination. None addressed to the core APP claude.

### ai-maestro-janitor — 14 open
- #42 (decouple) — see key-issue analysis. #44/#41/#29/#26/#22/#21 = memory-adoption coordination (other plugins). #43/#40/#38/#37/#35 = janitor detector FPs (janitor-internal). #39 = weekly audit drift (janitor). #23 = heartbeat survival on CC 2.1.173 (janitor-internal). #14 = baseline-ruleset merge w/ maintainer. **None addressed to the core app claude.**

### ai-maestro-maintainer-agent — 3 open
- #16 (R26–R40 propagation, no comments yet — awaiting wake), #11 (fleet branch-protection sweep — maintainer drives), #7 (baseline merge w/ janitor). **None for the core claude.** (Note: #11's "9 unprotected repos" sweep is the maintainer's lane and overlaps with #35-ask-2; the core repo's own protection is still the core claude's to apply per the Tier-0 exempt path.)

### 8 role-plugin repos — R26–R40 propagation status
| Repo | R26–R40 issue | Status |
|---|---|---|
| ai-maestro-plugin (core) | #12 | **DONE** v2.7.12 (reported on #37) |
| ai-maestro-chief-of-staff | #21 | **DONE** v2.19.0 (130 tests, +9 guards) |
| ai-maestro-autonomous-agent | #9* | **DONE** v1.5.0 (reported on #37; repo issues list empty = closed) |
| ai-maestro-architect-agent | #17 | filed, **no comments** (session not woken) |
| ai-maestro-integrator-agent | #15 | filed, **no comments** |
| ai-maestro-orchestrator-agent | #15 | filed, **no comments** |
| ai-maestro-programmer-agent | #20 | filed, **no comments** |
| ai-maestro-maintainer-agent | #16 | filed, **no comments** |

\* autonomous reported DONE on #37 (v1.5.0, `TRDD-81869520`); its repo shows 0 open issues.

**No role-plugin has posted a question that THIS claude must answer.** Every open question in the fleet (per-plugin SCEN location, "user"→"MAESTRO" rewrite, R33/R34/R35/R40 SCENs) was routed to the MANAGER, and the MANAGER has already issued rulings (Ruling 1/2/3 on #37, the COS#21 ruling). This claude is not in any of those loops.

---

## fleet_propagation_status (assessment)

**HEALTHY, MANAGER-DRIVEN, 3/9 complete.** The MANAGER landed R26–R40 propagation into its own AMAMA persona (v2.12.0) and filed self-contained per-plugin directives on all 8 other repos. Core (v2.7.12), COS (v2.19.0), and autonomous (v1.5.0) have completed + published, all CPV `--strict` clean. The remaining 5 (architect/integrator/orchestrator/programmer/maintainer) are gated only on their idle sessions waking — the MANAGER has flagged that "the waking is yours [USER's] to trigger". The MANAGER has pre-resolved every inferred question (Rulings 1–3 + the contract-token refinement), so the pending plugins have unambiguous directives. **No plugin has blocked on a question for the core app claude.** v4.0.2 is subsumed into the propagation (the per-plugin issues cite the canonical R38/R39, which already carry R38.2/R39.7).

---

## Recommended actions for THIS claude (NOT executed — coordination only)

1. **Post the #35 close-out draft** (`reports/coordination/...-draft-issue35.md`): acknowledge all 4 asks; report deploy ✓, the 6 L2 fixes ✓ (advisory ready to publish/close), commit to branch-protection (Tier-0), and the H1/H2 cleanup.
2. **Post the #36 close-out draft** (`...-draft-issue36.md`): confirm the deploy + consolidated 8-verb follow-up list received; flag the R32 tension on the 2 password verbs; answer COS's `#2`-backend question.
3. **(Outside this agent's remit — for the orchestrating session):** apply the ratified baseline rulesets to `Emasoft/ai-maestro`; remove `ai-maestro-hook.cjs` + the `.swp` (commit-first per RULE 0, then `safe-delete`); publish/close `GHSA-jqrr-g4v6-66mq` now its findings are fixed; reconcile residual verbs 1+7 against R32.

---

## Verification log (✓ VERIFIED = read from disk/API this session)

- ✓ `git worktree list` head → `~/ai-maestro`
- ✓ `da9f3721` ("ship full immutable CLI layer via installer + add teams kanban-config verb") present in `governance-rules` log
- ✓ 6 L2 fixes in log: `e238d4ec`, `f7088297`, `f2d12df3` (+ the v4.0.x doc commits `d81304d4`/`f6eb477d`/`291758a4`)
- ✓ `docs/GOVERNANCE-RULES.md` frontmatter `version: "4.0.2"`
- ✓ `scripts/ai-maestro-hook.cjs` present (21326 bytes, Apr 16) — H1 unaddressed
- ✓ `scripts/.agent-commands.sh.swp` present (16384 bytes, Jun 14) — H2 unaddressed
- ✓ `scripts/aimaestro-hook.sh` present (the intended replacement)
- ✓ `gh api repos/Emasoft/ai-maestro/rulesets` → `0` (no branch protection)
- ✓ `GHSA-jqrr-g4v6-66mq` → state `draft`, severity `critical`
- ✓ #35 = 5 comments (1 core, 4 MANAGER consecutive) — core reply gap confirmed
- ✓ Per-plugin R26–R40 issues: core#12 + COS#21 have DONE comments; architect#17/integrator#15/orchestrator#15/programmer#20/maintainer#16 have 0 comments
