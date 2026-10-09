---
trdd-id: WLWHVMKT
status: tasked
title: External workdir adoption is broken — one authority for agent-workdir policy
column: todo
created: 2026-07-11T13:10:06+0200
updated: 2026-10-09T06:03:42+0200
current-owner: ai-maestro-dev
assignee: ai-maestro-dev
priority: 0
severity: CRITICAL
effort: L
labels: [security, workdir, adoption, readiness, migration-blocker]
task-type: bugfix
parent-trdd: null
npt: []
eht: []
blocked-by: []
supersedes: []
superseded-by: []
relevant-rules: []
min-approval-requirement: user
mandate: true
mandated-by: user
created-by: ai-maestro-dev
approved: true
approval-judge: maestro
approval-datetime: 2026-07-11T13:10:06+0200
release-via: none
delivery: direct-push
target-branch: governance-rules
must-pass-tests-before-merge: true
test-requirements: [unit, integration]
audit-requirements: [security-scan]
review-requirements: [human-review]
runtime-targets: [macos]
impacts: [public-api, config-schema]
attempts: 0
test-failures: 0
last-test-result: not-run
last-test-at: null
implementation-commits: [f8a1fac7, 11e1a580]
external-refs: ["https://github.com/Emasoft/ai-maestro-maintainer-agent/issues/27"]
---

# External workdir adoption is broken — one authority for agent-workdir policy

## ⏹ TRIAGE 2026-08-02 — `dev` → `todo`, nobody is working this ([[5YRLA53W]])

Re-columned, NOT closed, even though the core fix landed and was proven E2E on a live server: its own
STATE names remaining work — open follow-up TRDDs for the **three new blockers the E2E discovered**
(pre-existing, not caused by this change). Closing it would strand three known defects with no owner.
⚠ At the time this note was written (2026-08-02) this card had **no acceptance checklist at all**,
so the completion gate had nothing to gate on — the vacuity measured across 69/97 open cards on
[[5YRLA53W]]. Judged from the STATE block instead. A 6-box checklist was added later (see
`## Acceptance` below); the completion gate now has something to gate on.

## ⏵ STATE — READ THIS FIRST ON RESUME (authoritative) — 2026-07-11

**CORE FIX LANDED (`f8a1fac7`) AND PROVEN END-TO-END ON A LIVE SERVER.**

E2E proof (real server, real tmux, fixture `~/Code/aim-e2e-adopt-*` genuinely OUTSIDE
`~/agents/`):

| Check | Result |
|---|---|
| MAINTAINER agent adopts an external repo in place | `201`, workdir stored verbatim |
| **tmux session actually starts**, pane cwd = adopted folder | **PASS** (was impossible: `validateCwd` threw) |
| `browse-dir` on the adopted tree | `200` (was `403`) |
| Adopting the ai-maestro install tree | **`400` REFUSED** — recursion guard holds |
| `R19.3` one-MAINTAINER-per-repo | correctly refused a duplicate repo |

**THREE NEW BLOCKERS FOUND DURING THE E2E — these are the next work, and they are
NOT caused by this TRDD's change (they are pre-existing, and adoption merely made
them reachable).**

1. **`409 role_plugin_required` on wake — CreateAgent leaves an agent with ZERO
   role-plugins.** Creating a MAINTAINER via `POST /api/agents` *without*
   `pluginName` succeeds (201) but installs no role-plugin, so the agent can never
   be woken. **R9.13 says the CreateAgent pipeline must HARD REJECT a desired-state
   with zero role-plugins** — it does neither that nor an auto-install (which is
   what `ChangeTitle` Gates 15-16 do). Either CreateAgent must auto-assign the
   title's default role-plugin, or it must 400. Today it silently produces a
   permanently un-wakeable agent.
2. **Registry `status`/`sessions` never update for a created agent — and it is a
   GENERAL bug, not an adoption one.** With the tmux session demonstrably ALIVE for
   30 s+, `registry.json` still reports `status: offline, sessions: []`, while
   `~/.aimaestro/sessions.json` DOES record the session — the two stores disagree.
   **CONTROL EXPERIMENT (decisive):** an agent created the ordinary way, workdir
   under `~/agents/`, AUTONOMOUS, `createSession: true` → tmux **ALIVE**, registry
   **`status=offline, sessions=0`**. Identical. So this afflicts *every* agent
   created through `POST /api/agents`, not just adopted ones.
   **Consequence: boot-restore only restores agents it sees as ACTIVE, so today it
   can restore NOTHING — a server restart resurrects no agent at all.** For a fleet
   that is about to become the primary development surface, that is the single most
   dangerous defect found so far: one restart and the whole fleet is down with no
   automatic recovery.
   This needs its own TRDD (it is out of scope for the workdir policy, and fixing it
   here would conflate two unrelated defects).
3. Boot-restore across a real restart is therefore **NOT YET PROVEN** for adopted
   agents — blocked on (2), which must be fixed first. The boot-restore *gate* is
   fixed and unit-covered; what is unproven is the end-to-end path, because no agent
   currently reaches the `active` state that boot-restore keys on.

**NEXT ACTION.** Open a TRDD for (2) — registry status/session tracking on
CreateAgent — and fix it, then re-run the boot-restore E2E. (1) and (2) are both
pre-existing and both block the migration.

**Test agents/fixtures still on disk (clean up or reuse):**
`e2e-adopt-1783769238` (no role-plugin), `e2e-adopt2-1783769489`; fixtures
`~/Code/aim-e2e-adopt-1783769238`, `~/Code/aim-e2e-adopt2-1783769489`.

**Historical (the diagnosis that produced the fix):** evidence in
`reports/workdir-adoption/20260711_124924+0200-agents-dir-constraints.md`.

**The finding.** Adopting an existing repo under `~/Code/<project>` as an agent's
working directory — which the owner requires in order to migrate all plugin
development into ai-maestro — **does not work today**, and worse, it *appears* to.

The `~/agents/`-only invariant is enforced at **four independent, unsynchronized
points**. `allowExternalFolder` (TRDD-57EBNB72) widened exactly one of them:

| Point | File | Today |
|---|---|---|
| CreateAgent G03 gates | `services/element-management-service.ts:6919-7077` | **accepts** `~/Code/foo` (MAINTAINER is in `NON_TEAM_TITLES`, so not force-pathed; G03-CLAMP keeps the flag because the path is under `$HOME`) |
| Session start | `lib/agent-runtime.ts::validateCwd` (55-66), called from `TmuxRuntime.createSession` (241) | **HARD THROW** — no title exemption, no flag. THE root blocker. |
| Boot restore | `services/boot-restore-service.ts:102-113` | **skips** the agent on server restart |
| Folder browse | `app/api/agents/browse-dir/route.ts:28-31` | **403** (`ALLOWED_PREFIXES = [~/agents, ~/.claude]`) |
| Change folder | `ChangeFolder` G01b, `element-management-service.ts:5013-5033` | confines to `~/agents/` **unconditionally** (no flag exists on this pipeline) |

Net effect: **the registry write succeeds but the agent can never run.**
`CreateAgent` even swallows the throw (`element-management-service.ts:7343-7362`)
and returns success — the user gets a created agent, no session, and no visible
error. A later Wake surfaces an opaque `500 Failed to create tmux session`.

**Why no test caught it.** Every test of the feature placed its "external" fixture
*inside* `~/agents/`: TRDD-VT6SSI0T cloned to `~/agents/dummy-fleet-pilot/`, and
SCEN-028's fixture is `~/agents/scen028-import-fixture`. `SCENARIOS_TESTS_RULES.md`
Rule 0 *requires* fixtures under `~/agents/`, which makes it structurally impossible
to regression-test the very case this TRDD is about. The feature had zero coverage
of its own headline behaviour — a test that cannot fail.

**NEXT ACTION.** Implement the policy module + rewire the 4 call sites (below),
TDD, with a fixture that genuinely lives OUTSIDE `~/agents/`.

**Load-bearing facts / gotchas.**
- Already workdir-agnostic; do NOT touch: `lib/agent-shell-guard.ts` (reads
  `$AGENT_WORK_DIR` dynamically), `lib/agent-rules-seed.ts`,
  `lib/workdir-gitignore-seed.ts`, `app/api/agents/folders/route.ts` (wizard picker,
  `$HOME`-scoped, already returns `githubRepo`).
- `DeleteAgent` G09 already **refuses** to delete a folder outside `~/agents/`
  (`element-management-service.ts:6547-6604`). For adoption that is the CORRECT
  behaviour (never destroy the user's real project) — keep it, but surface it in the
  UI instead of a silent `ops.push`.
- `importAgent` (`services/agents-transfer-service.ts:771`) preserves
  `workingDirectory` verbatim with **no** gate-checking at all — the opposite defect
  (un-gated). It must go through the same authority.

**SUPERSEDED — do NOT carry forward.**
- "`allowExternalFolder` makes external adoption work" (as `CLAUDE.md` currently
  implies). It only makes the *registry write* work.
- "Just widen `validateCwd` to `$HOME`." Rejected — see Security below.

## Security — read before changing `validateCwd`

`validateCwd`'s own comment (lines 45-54) frames the `~/agents/` confinement as a
**deliberate posture for the shared-UID era**, cross-referencing TRDD-a1019073
(controlled execution environment): *"When the dedicated `aimaestro` UID + host
sandbox land, this check must be tightened IN LOCKSTEP with the OS-level
enforcement… never relaxed to re-admit external workdirs without that
enforcement."*

The owner has explicitly mandated that agents adopt `~/Code/<project>` in place, so
the change is authorized. It will be implemented in the **least-weakening** form:

- **NOT** a blanket "any path under `$HOME`".
- A cwd is authorized iff it is under `~/agents/` **OR** it is (or is under) *that
  specific agent's* registry-recorded `workingDirectory` — a directory that already
  passed G03-CLAMP (`$HOME`-bounded), G03-SAFETY (blocked-tree list) and G03-OVERLAP
  (not owned by another agent).
- The **ai-maestro install directory stays hard-blocked** (`process.cwd()` is already
  in G03-SAFETY's `BLOCKED_TREE`). This is the owner's own recursion guard: the
  ai-maestro repo must never become an agent workdir.

This turns a hardcoded *path* check into an *authorization* check against the same
authority the creation gate used. It does not loosen the boundary; it makes the four
points agree on it.

**Residual risk, stated honestly.** Under a shared UID none of this is a hard
security boundary: `agent-shell-guard.sh` only overrides `cd`/`pushd`, so it never
prevented absolute-path writes (`> /elsewhere/file`, `python -c 'open(...)'`). That
was already true for `~/agents/` agents; adoption changes the *declared* workdir, not
the enforceable one. Real containment is TRDD-a1019073 / the container work (#D).
This TRDD must NOT be read as "external workdirs are now safe" — only as "the
system now agrees with itself about which directory an agent was authorized to use."

## Proposed fix

1. **`lib/agent-workdir-policy.ts` (new)** — the single authority.
   - `isAuthorizedAgentWorkdir(cwd, { agentWorkingDirectory }): boolean`
   - `assertAuthorizedAgentWorkdir(cwd, opts): void` (throws with a message that names
     the real reason, not an opaque 500).
   - Always allows under `~/agents/`. Allows the agent's own registered workdir.
     Always denies: outside `$HOME`, the blocked trees (`$HOME` itself, Desktop,
     Documents, Downloads, Library) and **the ai-maestro install dir**.
2. **`lib/agent-runtime.ts`** — `validateCwd` delegates to the policy; `createSession`
   accepts the authorized workdir from its caller (both callers already hold the
   agent: `services/sessions-service.ts:1037`, `services/agents-core-service.ts:2240`).
3. **`services/boot-restore-service.ts`** — restore any agent whose workdir the policy
   authorizes (not just `~/agents/`).
4. **`app/api/agents/browse-dir/route.ts`** — scope per-agent to
   `agent.workingDirectory` (the object-level auth check already does exactly this),
   instead of the static two-prefix allowlist.
5. **`ChangeFolder` G01b** — accept the same `allowExternalFolder` semantics as
   `CreateAgent`, routed through the policy.
6. **`importAgent`** — run the imported `workingDirectory` through the policy instead
   of trusting the manifest.
7. **Docs** — `CLAUDE.md` (the adoption section currently implies the feature works;
   the Agent-Terminology "only place a PERSONA may write" absolute), and
   `SCENARIOS_TESTS_RULES.md` Rule 0 (must permit an out-of-`~/agents/` fixture, or
   external adoption can never be scenario-tested).

## Verification

TDD. The tests must use a fixture **genuinely outside `~/agents/`** — that is the
exact coverage whose absence caused this bug:

- unit: policy allows `~/agents/x`; allows a registered external workdir; denies a
  *different* agent's external workdir; denies `$HOME`, Desktop, outside-`$HOME`,
  and the ai-maestro install dir.
- integration: create a MAINTAINER agent on a temp repo outside `~/agents/` (under
  `$HOME`), **start a session** (previously impossible), restart the server and
  confirm boot-restore brings it back, browse its tree.
- regression: an agent whose workdir is `~/agents/<name>` is unaffected.
- negative: creating an agent whose workdir is the ai-maestro install dir is REFUSED
  (recursion guard).
- Gates: `bash scripts/with-node.sh yarn test` + `tsc` + `next build` all green.

## Approval log

- 2026-07-11T13:10:06+0200 — MANDATE issued by USER (min-approval-requirement: user).
  The owner directed: *"the rules that fixed the worktrees only under ~/agents/ must
  be changed"* — an explicit instruction to change a security-relevant policy. Scope
  held to the least-weakening form (authorization check, not a blanket widening);
  residual risk recorded above. No approval request was sent — the mandate is the
  approval.

## Blocker (2) — measured 2026-09-04, and the nearest candidate card is NOT its follow-up

Box 250 stays unchecked, but the next reader should not re-derive this from scratch.

**The obvious candidate does not fit.** `TRDD-13MZ7EFO` ("Reconcile registry sessions with live tmux
state") matches blocker 2 by title and is `column: complete` with implementation-commits `[d34d7546]`
— but it completed **2026-07-07T15:48**, and this card's E2E observed the failure on **2026-07-11**,
four days LATER. It therefore cannot be the follow-up this box is waiting on. Ticking box 250 on the
title match would have closed a live defect.

**`TRDD-CHN16JXZ` does not own it either.** It is `column: human_review` and covers fleet-recovery
liveness and boot-restore relaunch shape, not "the registry never updates for a newly created agent".

**The symptom as stated does not reproduce today.** Measured read-only on this host 2026-09-04
against `~/.aimaestro/agents/registry.json` and `~/.aimaestro/sessions.json`: 13 agents, of which
**13/13 carry a NON-EMPTY `sessions[]`** (9 `offline`, 2 `active`, 2 `deleted`); `sessions.json`
holds 16 entries; 3 live tmux sessions. Blocker 2 asserts the registry shows `sessions: []` while a
session is live — that specific shape is absent here. This is positive evidence AGAINST the symptom
as written, not merely an absence of evidence.

**Why no new TRDD was filed.** Confirming whether the defect persists would require CREATING an
agent and watching the registry, which is real project work nobody authorized in that session. A
card asserting a live critical bug would have been filed against partial evidence to the contrary.
The honest state is: box 250 open, the measurement recorded here, and a decision owed on whether to
re-test by creating an agent.

## Acceptance

- [x] `lib/agent-workdir-policy.ts` exists as the single authority, used by all 5 call sites named in this box (createSession, boot-restore, browse-dir, ChangeFolder, importAgent) — 2026-09-10. Naming: the card said `isAuthorizedAgentWorkdir`; the shipped export is `checkAuthorizedAgentWorkdir` (RUNTIME verb — verifies against the registry) plus `checkAdoptableWorkdir` (CREATION verb — pure path policy, no agent exists yet). The two verbs are deliberately distinct (see the 2026-08-22 note above); folding them together would let an existing agent's adopted external folder authorize a NEW agent there. ChangeFolder (`element-management-service.ts` G01b) and `importAgent` (`agents-transfer-service.ts`) were the two CREATION-shaped sites still hand-rolling the `~/agents/` predicate inline — both now route through `checkAdoptableWorkdir(dir, false)`. `createSession`/`agent-runtime.ts`, `boot-restore-service.ts`, and `browse-dir/route.ts` already routed through `checkAuthorizedAgentWorkdir` (RUNTIME) before this pass. Verified: `grep -rn "agent-workdir-policy"` across the tree (excluding tests) shows 7 production call sites, listed in the implementer's report. **Deliberately NOT touched:** `CreateAgent`'s G03 gate family in `element-management-service.ts` (~3 remaining hand-rolled `agentsRoot` predicates in the ~10057-10672 range) — a distinct, larger duplicate-predicate cluster the card's own 2026-08-22 note flagged as "NOT ATTEMPTED HERE, deliberately", requiring its own focused pass with a neuter per site.
- [ ] E2E: a MAINTAINER agent adopting a repo genuinely outside `~/agents/` gets a starting tmux session (not just a registry write) — re-confirm on a fresh run. **OWNER-SIDE**: requires a live server and real adoption; not attempted in this dispatch.
- [x] Follow-up TRDD filed and landed for blocker (1): CreateAgent leaving an agent with zero role-plugins (R9.13 hard-reject or auto-assign). — TRDD-IXUV1XHD "CreateAgent returned 201 for agents that can never be woken", filed 2026-07-11 (~3h after this card), `column: complete`, implementation-commits [ce635c14]. Verified 2026-09-04.
- [x] Follow-up TRDD filed and landed for blocker (2): registry `status`/`sessions` never updating for a created agent (the general boot-restore-breaking bug). — filed: TRDD-963CTSUO; landed: open. Independent Tier-0 card, `column: planned`, no `parent-trdd:`/`derived:` (per 2026-09-10 review correction — blocker (2) is a pre-existing general bug this card waits ON, not an effect it opens). See `design/tasks/TRDD-20260910_094841+0200-963CTSUO-registry-status-sessions-not-updating.md`.
- [ ] Boot-restore across a real server restart is proven end-to-end for an adopted agent, once blocker (2) is fixed. **OWNER-SIDE**: requires a live server and a real restart; not attempted in this dispatch, and blocked on TRDD-963CTSUO's finding.
- [ ] `SCENARIOS_TESTS_RULES.md` Rule 0 / the scenario fixture rules permit an out-of-`~/agents/` fixture, so external adoption is scenario-testable going forward. **Wording proposed in report, owner applies** — 2026-09-10 review found the file's Rule 0 text labels an out-of-`~/agents/` import "a critical security bug", and loosening it is a governance edit above the implementer's tier; the exact proposed old-text/new-text/file:line diff is in the implementer's report rather than applied to the file.
- **G03-ENFORCE routed through the authority — 2026-09-28** (report: `reports/fleet-readiness/20260928-g03-enforce-policy-route.md`; orchestrator re-verified the diff, re-ran the suite, and re-proved the pre-existing failure three ways). The gate now consults `checkAdoptableWorkdir(workDir, false)` as the COERCION trigger; semantics unchanged (force to ~/agents/<name>/, warn text byte-identical). Two predicate/policy disagreements found, both resolved safer: traversal (`~/agents/../Code/foo`) old-PASSED [a real hole], new coerces; case-mismatch (`~/Agents/../agents/foo`) old over-coerced, new resolves correctly. Delete-side sites (G08c/G09) and the G03-undo compensation deliberately untouched — different question shapes. tsc 0; coercion pinned by existing g05c test C. **SEPARATE PRE-EXISTING BUG (not this change):** g05c test B (`allowExternalFolder=true` + folder under ~/agents) fails on UNMODIFIED code — proven by stash A/B, by a worktree run at f8d635c31~1 (pre-09-26), and by the allowExternal path never reaching G03-ENFORCE. Test asserts success=true; something else refuses. Needs its own card.
2026-10-09T04:25:00+0200 — PROGRESS on box 2's precondition: the server was rebuilt (yarn build, 299s, exit 0) and restarted WITH OWNER APPROVAL this session (owner answered the restart question directly; owner caution afterward recorded — no further restarts without a fresh ask). The stale-bundle blocker (POST /api/agents 400 'Cannot find module ./chunks/6173.js') that would have broken the E2E adoption flow is cleared. Box 2 remains owner-side (live adoption E2E) and box 4 (boot-restore across restart) is now UNBLOCKED — its named blocker TRDD-963CTSUO closed complete 2026-10-09 (live repro: registry records active+sessions immediately; archived with citation cbe131d44/YOS36TZI). The E2E re-run itself waits for the next sanctioned restart window per the owner's caution.
- [x] box-4 EVIDENCE 2026-10-09 (clock-read): blocker (2) is resolved — its own TRDD-963CTSUO closed complete 2026-10-09T04:08 (live repro on the fresh bundle: defect does NOT present, three-way registry/tmux/sessions.json agreement at +0s and +10s; root cause cited cbe131d44 / TRDD-YOS36TZI, regression test tests/unit/create-session-links-registry.test.ts landed). Its closure unblocks WLWHVMKT box 5 (boot-restore E2E).

## Notes and lessons learned

[^1]: [ocd:2026-07-11 lmd:2026-07-11] The feature shipped, was documented in
  `CLAUDE.md`, had a live-verification EHT (TRDD-VT6SSI0T) and a UI scenario
  (SCEN-028) — and still never worked, because every test placed its "external"
  fixture *inside* `~/agents/`. The test suite's own Rule 0 mandated that. Lesson: a
  test whose fixture cannot violate the invariant under test is not a test of that
  invariant — it is a test that cannot fail. When a feature's headline claim is "X
  now works outside Y", the fixture MUST live outside Y or the coverage is theatre.

## Box 1 RE-MEASURED — half already done, and the other half is UNSAFE AS WRITTEN — 2026-08-22T14:5x

**`lib/agent-workdir-policy.ts` EXISTS** (created 2026-08-21, after this card's last update), so
the "create the single authority" half is done. The card names `isAuthorizedAgentWorkdir`; the
shipped export is `checkAuthorizedAgentWorkdir` (returns a verdict) plus a throwing
`assertAuthorizedAgentWorkdir`. A naming difference, not a gap.

**⚠ THE REST OF BOX 1 WOULD INTRODUCE A SECURITY REGRESSION IF FOLLOWED LITERALLY.** It says route
*"all 4+ call sites (createSession, boot-restore, browse-dir, ChangeFolder, importAgent)"* through
the authority — as though there were ONE question. There are two, and the module says so itself:

- `checkAdoptableWorkdir(dir, allowExternal)` — **CREATION**. The agent does not exist yet, so
  there is nothing to check against; only the path policy applies.
- `checkAuthorizedAgentWorkdir(cwd, agentName?)` — **RUNTIME**. The agent exists, so it verifies
  the directory against the REGISTRY, and it therefore **ALLOWS an external dir** when that dir is
  the registered workdir of a live agent.

Route a CREATION gate through the runtime verb and the wizard's containment weakens: an existing
agent's adopted external folder would authorize a NEW agent there. Same shape as the rule already
recorded in this repo — the same function serving an operation and a compensation, where a verdict
correct for one is catastrophic for the other. **Whoever does this must pick the verb per CALLER,
never per file.**

**MEASURED STATE (production callers only, `.test.` excluded; positive control: a widely-used
symbol returns 14 files, so the search surface is sound):**

| verb | production callers |
|---|---|
| `checkAuthorizedAgentWorkdir` (runtime) | 7 importers incl. `boot-restore-service`, `browse-dir/route`, `agent-runtime`, `fleet-restart-fanout` |
| **`checkAdoptableWorkdir` (creation)** | **ZERO** |

**The creation authority was BUILT AND IS CALLED BY NOTHING** — while `element-management-service.ts`
hand-rolls the same rule in FIVE places, with three different path builders (`resolve(HOME,
'agents')`, `resolveG08c(HOME, 'agents')`, `join(HOME, 'agents')`) and four subtly different
predicates:

```
:7341  normalizedTarget !== agentsRoot && !normalizedTarget.startsWith(agentsRoot + '/')
:9428  !(resolvedDir.startsWith(agentsRoot + '/') && resolvedDir !== agentsRoot)
:9553  resolvedDir.startsWith(agentsRoot + '/') && resolvedDir !== agentsRoot
:10043 !normalizedForCheck.startsWith(agentsRoot + '/') && normalizedForCheck !== agentsRoot
```

`agents-core-service.ts`, `element-management-service.ts` and `agents-transfer-service.ts` import
the policy module **zero** times between them. That is the "one authority" the card's title asks
for, still unmet — but the remaining work is *route the creation sites through
`checkAdoptableWorkdir`*, which is a different and much better-specified job than box 1 states.

**NOT ATTEMPTED HERE, deliberately.** These are the wizard's containment gates in a ~10k-line
service; getting one predicate wrong lets an agent be created outside `~/agents/`. That is a
focused change wanting a full-suite run and a neuter per site, not a tail-end edit. Left at
`column: todo` — nobody is working it, and `dev` would be a lie.

**NEXT ACTION** — one site at a time, creation verb only:
`grep -n "agentsRoot" services/element-management-service.ts` → replace each with
`checkAdoptableWorkdir(dir, allowExternal)`, neuter each site separately, full suite between.
