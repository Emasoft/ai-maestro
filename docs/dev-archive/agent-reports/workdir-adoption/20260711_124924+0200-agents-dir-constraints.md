# `~/agents/`-only invariant — full constraint inventory for adopting `~/Code/<project>` in place

Investigation for: importing existing plugin projects under `~/Code/<project>` into
ai-maestro as MAINTAINER agents, using the folder **in place** (no move/copy).
Read-only, branch `governance-rules`. All paths absolute; line numbers verified by
direct `Read`.

## TL;DR verdict

**NO — `~/Code/<project>` does NOT work end-to-end today**, despite `allowExternalFolder`
having shipped (TRDD-57EBNB72, 2026-07-08) and being documented in `CLAUDE.md`. The
feature was built and tested **only against folders that themselves live inside
`~/agents/`** (its own live-verification protocol cloned the dummy repo to
`~/agents/dummy-fleet-pilot/`, and its regression test SCEN-028's fixture is
`~/agents/scen028-import-fixture`). A genuinely external path such as `~/Code/foo`:

- **CAN** be written into the agent registry (`CreateAgent`'s G03 gates accept it).
- **CANNOT** ever have a tmux session started for it — `lib/agent-runtime.ts`'s
  `validateCwd()` hard-throws for any cwd not resolving under `~/agents/`, with **no
  title exemption and no `allowExternalFolder` escape hatch**. This fires on the very
  first `createSession` call (whether inline at creation or on a later "Wake"),
  independent of and downstream from the G03 gates.
- **WILL NOT auto-restore on server reboot** — `boot-restore-service.ts` explicitly
  skips any active agent whose workdir isn't under `~/agents/`.
- **CANNOT be browsed** via the FolderBrowser panel API (`/api/agents/browse-dir`) —
  its allowlist is `~/agents/` + `~/.claude/` only.
- **CANNOT be relocated to** via the "Change Folder" UI action — `ChangeFolder`'s G01b
  gate confines to `~/agents/` unconditionally, with no `allowExternalFolder` parameter
  at all (it's a *stricter* sibling of `CreateAgent`'s gate, not a mirror of it).

So today's real behavior is: **the registry write succeeds, but the agent can never
actually run.** The three enforcement layers (CreateAgent G03, agent-runtime
validateCwd, boot-restore) are **not in agreement** — the outer layer was widened for
`~/Code`-style adoption (TRDD-57EBNB72) but the inner runtime layer and the
boot-restore layer were never updated, and nothing caught the gap because every test
of the feature used a folder that was *itself* under `~/agents/`.

---

## 1. `services/element-management-service.ts` — CreateAgent G03 gates

### G03 initial workDir resolution (title-based), lines 6919-6943

```
6920: // RULE: Non-AUTONOMOUS agents ALWAYS get ~/agents/<name>/ (no override allowed).
6925: const NON_TEAM_TITLES = new Set(['autonomous', 'manager', 'maintainer', ''])
6926: const isTeamTitle = desired.governanceTitle && !NON_TEAM_TITLES.has(desired.governanceTitle)
```

**MAINTAINER is explicitly in `NON_TEAM_TITLES`** — so `isTeamTitle = false` for
MAINTAINER, exactly like AUTONOMOUS and MANAGER. At this stage MAINTAINER is **not**
force-pathed; `desired.workingDirectory` (e.g. `~/Code/foo`) is honored verbatim
(6935-6939). Titles that ARE force-pathed regardless of any flag: everything **not**
in `NON_TEAM_TITLES` — MEMBER, ARCHITECT, ORCHESTRATOR, INTEGRATOR, CHIEF-OF-STAFF
(and, incidentally, `assistant`, which isn't a team title conceptually but matches the
same `!NON_TEAM_TITLES.has(...)` predicate).

### G03-CLAMP, lines 6971-6985

```
6971: // G03-CLAMP (TRDD-57EBNB72): the external-folder escape hatch is bounded to
6972: // the user's HOME tree. A request pointing outside $HOME (network mounts,
6976: let allowExternal = desired.allowExternalFolder === true
6980:   if (clampTarget !== HOME && !clampTarget.startsWith(HOME + '/')) {
6981:     console.warn(`[CreateAgent] G03-CLAMP: external folder "${workDir}" is outside $HOME — allowExternalFolder ignored`)
6983:     allowExternal = false
```

`allowExternal` is ONLY true when `desired.allowExternalFolder === true` **and** the
resolved path is under `$HOME`. `~/Code/foo` is under `$HOME` → the flag survives the
clamp unmodified.

### G03-ENFORCE, lines 6987-6999

```
6988: // the working directory MUST be under ~/agents/. No exceptions. No fallbacks...
6992: if (!allowExternal) {
6996:     console.warn(`[CreateAgent] G03-ENFORCE: Rejected workDir "${workDir}" ...`)
6997:     workDir = join(agentsRoot, name)
```

If `allowExternal` is true (as it will be for `~/Code/foo` + `allowExternalFolder:true`),
this block is skipped entirely — `workDir` stays `~/Code/foo`.

### G03-SAFETY, lines 7001-7046

`BLOCKED_TREE` = `[process.cwd(), '/tmp']`; `BLOCKED_EXACT` = `['/', HOME, ~/Desktop,
~/Documents, ~/Downloads]`. `~/Code/foo` matches **neither** list → passes.

### G03-OVERLAP, lines 7048-7077

Only rejects if another *live* (non-tombstoned) agent already owns/overlaps that exact
directory. Not a `~/Code`-specific restriction.

**Conclusion for §1**: for MAINTAINER (and AUTONOMOUS/MANAGER), `~/Code/foo` +
`allowExternalFolder:true` **is accepted today** by every gate in `CreateAgent`'s
workdir-resolution pipeline. The registry entry is written with
`workingDirectory: ~/Code/foo` verbatim. This is as far as `CreateAgent` goes, and it's
*not* the whole story (see §8).

---

## 2. `lib/create-agent-schema.ts` — the `allowExternalFolder` zod field

```
10-32: export const CreateAgentSchema = z.object({ ... allowExternalFolder: z.boolean().optional() ... }).strict()
```

Simple optional boolean, no path validation of its own (all path logic lives in the
service, §1). Comment (line 7-9) confirms this field's whole purpose was to stop the
schema's `.strict()` from 400-ing requests that included the flag — a real bug
(TRDD-57EBNB72) that existed before this fix. No blocker here.

---

## 3. `DeleteAgent` — folder-delete guard confined to `~/agents/`

`services/element-management-service.ts:6539-6612` (G09, hard-delete + `deleteFolder`):

```
6547: const agentsRoot = resolve(HOME, 'agents')
6548: if (resolvedDir.startsWith(agentsRoot + '/') && resolvedDir !== agentsRoot) {
...    (folder rm + Claude-history purge happen only inside this branch)
6602: } else {
6603:   ops.push(`EXE: REFUSED — folder outside ~/agents/: ${resolvedDir}`)
6604: }
```

For an agent whose `workingDirectory` is `~/Code/foo`, this `if` is **false**, so the
`else` fires: the folder is **never deleted**, and neither is the
`~/.claude/projects/<slug>/` conversation-history dir — even when the caller explicitly
requested `deleteFolder: true`. The registry entry itself is still removed (that logic
lives elsewhere in `DeleteAgent`, unconditionally). No error surfaces to the caller —
it's a silent `ops.push`-only refusal (visible only in the pipeline's internal
`operations` log). This matches `CLAUDE.md`'s documented "belt-and-braces" behavior
exactly — it correctly protects a real `~/Code/<project>` repo from accidental deletion,
but it also means the UI's "Delete Agent + delete folder" checkbox silently does
nothing to the folder for an adopted repo, which is arguably the *desired* behavior for
this use case (never destroy the user's actual project) but is currently **undocumented
outside this one code comment**.

---

## 4. `lib/agent-shell-guard.ts` + `~/.aimaestro/agent-shell-guard.sh` — runtime cd/write allowlist

**Already fully dynamic — no `~/agents/`-only assumption anywhere.** The generated
script (`lib/agent-shell-guard.ts:55-138`) reads `$AGENT_WORK_DIR` at shell-function
call time and allows `cd`/`pushd` into:
- `$AGENT_WORK_DIR/**` (whatever that resolves to — line 97-98: `"$__aim_workdir_resolved"|"$__aim_workdir_resolved"/*"`),
- `/tmp/**`, `/private/tmp/**`, `/var/folders/**`.

If `$AGENT_WORK_DIR` is unset, the guard is a no-op (fails open, lines 69-71). There is
no hardcoded `~/agents` string anywhere in this file. **This component is already
100% compatible** with an arbitrary workdir like `~/Code/foo`, *provided* `AGENT_WORK_DIR`
is actually set to that path when the session launches (see §8 — it is, but the session
never launches because of `validateCwd`).

---

## 5. `app/api/agents/folders/route.ts` — folder browsing for the wizard picker

No `~/agents/`-only restriction. Security boundary is `$HOME` only (lines 24-40:
`dirPath.startsWith(HOME + sep)`, with a symlink-realpath re-check). `BLOCKED_TREE` =
`[process.cwd()]`; `BLOCKED_EXACT` = `[HOME, ~/Desktop, ~/Documents, ~/Downloads,
~/Library]` (lines 62-72) — `~/Code` is not blocked. Already returns `githubRepo`
enrichment via a pure `.git/config` read (lines 130-148), used by the MAINTAINER
wizard's github-repo prefill step. **This endpoint already fully supports `~/Code/foo`
browsing today** — no change needed.

---

## 6. `lib/agent-rules-seed.ts` + `lib/workdir-gitignore-seed.ts` — generic, already workdir-agnostic

Both take a bare `workdir: string` parameter and do path-relative work only
(`join(workdir, '.claude', 'rules')`, `.git`/`.git`-file/`commondir` resolution for
worktrees/submodules). **Neither has any `~/agents/`-specific logic.** They already
work correctly for an arbitrary existing git repo under `~/Code` — and this was
proven live: TRDD-57EBNB72's WS1b protocol (see §9) exercised exactly this seeding
logic against a real cloned repo and confirmed a clean `git status --porcelain`
after the managed `.git/info/exclude` block fix (commit `a1724058`).

---

## 7. `importAgent` (ZIP-based transfer/cemetery-restore) — `services/agents-transfer-service.ts:592`

This is the **cross-host / cemetery-restore** import (not the wizard's "Browse
existing folder" flow — that's `CreateAgent` with `allowExternalFolder`, §1). It
**preserves `importedAgent.workingDirectory` verbatim** from the export manifest
(line 771: `workingDirectory: importedAgent.workingDirectory,`) with **no re-validation
against `~/agents/`, `$HOME`, or any of CreateAgent's G03 gates at all**. If an agent
was ever exported with a `~/Code/foo`-style workdir on host A, importing it on host B
would silently accept that path with zero gate-checking — **inconsistent** with every
other creation path, though not itself a blocker for the "browse existing folder"
wizard flow the user is asking about. Flagging for completeness since the question
asked about "any OTHER hardcoded ~/agents assumption" — this is the opposite problem
(an UN-gated path) rather than a hardcoded one.

---

## 8. THE decisive blocker — `lib/agent-runtime.ts::validateCwd` (not listed in the user's numbered questions, but the actual root cause)

```
42-43: const HOME_DIR = os.homedir()
       const AGENTS_ROOT = path.join(HOME_DIR, 'agents')
...
55: function validateCwd(cwd: string): void {
61: // The cwd must resolve under ~/agents/. We don't allow resolution outside
63: // inside ~/agents/<name>/ (R0 / Rule 0 invariant).
65:   if (!resolved.startsWith(AGENTS_ROOT + path.sep) && resolved !== AGENTS_ROOT) {
66:     throw new Error(`[agent-runtime] Invalid cwd: ${JSON.stringify(cwd)} — must resolve under ${AGENTS_ROOT}`)
```

Called from exactly one place: `TmuxRuntime.createSession()`, line 241
(`validateCwd(cwd)`), which is invoked by:
- `services/sessions-service.ts:1037` — `await runtime.createSession(actualSessionName, cwd, initialEnv)` (the general session-create path used by `POST /api/sessions` and by `CreateAgent`'s own `desired.createSession` branch, `services/element-management-service.ts:7346` → `createSession()` in `sessions-service.ts`).
- `services/agents-core-service.ts:2240` — `await runtime.createSession(sessionName, workingDirectory, initialEnv)` — **the wake-agent path** (`POST /api/agents/[id]/wake`).
- `services/sessions-service.ts:1378` and `services/creation-helper-service.ts:586` (Haephestos' own fixed workdir — irrelevant here).

**This check has no `allowExternalFolder` parameter, no governance-title exemption, and
no `$HOME`-wide clamp — it is strictly `~/agents/` or nothing.** It is unconditionally
stricter than every G03 gate in `CreateAgent`. Consequences for an agent whose registry
`workingDirectory` is `~/Code/foo`:

- **`CreateAgent` with `createSession:true`**: the call is wrapped in try/catch at
  `element-management-service.ts:7343-7362` — the throw is swallowed, logged as
  `EXE: WARN — Session creation failed: ...`, and `CreateAgent` still returns
  **success** (`agent created, hibernated`). The user sees a created agent with no
  running session and no visible error unless they inspect the ops log.
- **Any later "Wake"** (`POST /api/agents/[id]/wake` → `agents-core-service.ts:2240`):
  the throw is caught at line 2241-2244 and surfaces as
  `{ error: 'Failed to create tmux session', status: 500 }` — an opaque 500 with no
  indication that the real cause is "workdir not under ~/agents/".

The comment at lines 45-54 explicitly frames this as the **current, deliberate
security posture** for the shared-UID era (cross-referencing `TRDD-…-a1019073`
controlled-execution-environment), NOT a bug to casually loosen: *"When the
dedicated `aimaestro` UID + host sandbox land, this check must be tightened IN
LOCKSTEP with the OS-level enforcement... never relaxed to re-admit external
workdirs without that enforcement."* So widening this check is explicitly framed by
the codebase's own authors as a security-relevant decision requiring the
controlled-execution-environment work first — not a simple oversight to patch.

Also worth noting: `tests/lib/agent-runtime.test.ts:45` documents the same
constraint for its own test fixtures: `"cwd MUST resolve under ~/agents/ to pass
validateCwd (R0 boundary)."`

---

## 9. Why TRDD-57EBNB72 never caught this: the feature was tested inside `~/agents/`, not truly externally

- **`design/archived/TRDD-…-57EBNB72-import-folder-adoption-fix.md`** — the change
  set (schema fix + G03-CLAMP + gitignore seeding). Says nothing about
  `agent-runtime.ts`.
- **`design/archived/TRDD-…-VT6SSI0T-ws1b-dummy-live-import.md`** — the "live
  dummy/cloned-repo rehearsal" EHT. Step 2: `git clone <local core-plugin dev repo>
  ~/agents/dummy-fleet-pilot/` — **the test's own "external" folder is itself placed
  inside `~/agents/`.** "In-place adoption" here means "adopt the repo's existing
  content without CreateAgent re-scaffolding it," not "adopt a folder that lives
  outside `~/agents/`." The wake-and-idle-2h44m step (step 5) succeeded precisely
  *because* the workdir was `~/agents/dummy-fleet-pilot`, which passes
  `validateCwd()` — it is not evidence the true-external case works.
- **`design/archived/TRDD-…-E6MD2FNX-scenario-folder-adoption.md`**, line 33: *"a
  prepared git-repo fixture under `~/agents/` (scenario-start tag) — **Rule 0
  requires import sources inside `~/agents/`**."* This is the most explicit
  confirmation in the repo: the regression scenario's own author states the fixture
  had to live inside `~/agents/` because of Rule 0 (the `SCENARIOS_TESTS_RULES.md`
  invariant, §10 below) — i.e., the test suite's own ground rules make it structurally
  impossible to regression-test the very `~/Code`-style adoption this investigation
  is about.
- **`tests/scenarios/SCEN-028_folder-adoption-wizard.scen.md:50-51`** —
  `dir-fixtures: [~/agents/scen028-import-fixture]`. Confirmed: the one and only UI
  scenario for this feature also fixtures inside `~/agents/`.

So: zero test coverage, zero live-verification evidence, and one explicit
runtime throw (§8) all point the same direction — `~/Code/<project>` adoption is
**untested and currently non-functional past the registry-write step.**

---

## 10. Docs/rules asserting the `~/agents/`-only invariant (would need updating)

| Doc | What it asserts | Needs update for `~/Code` adoption? |
|---|---|---|
| `CLAUDE.md` §"Agent Terminology" | *"The workdir is at `~/agents/<name>/` and is the only place outside `/tmp` where the PERSONA may write."* | Yes — stated as an absolute, no exception carved out for MAINTAINER/AUTONOMOUS adoption |
| `CLAUDE.md` §"Runtime Install Tree" (`~/agents/` tree) | Documents `~/agents/<agent-name>/` as the workdir root; doesn't mention non-`~/agents/` adoption at all | Yes — the whole tree diagram assumes agents live there |
| `CLAUDE.md` §"Folder adoption — allowExternalFolder (TRDD-57EBNB72)" | Documents G03-CLAMP/G05c/folders-route/wizard order/delete semantics — **but never mentions `agent-runtime.ts::validateCwd`, the boot-restore skip, or the browse-dir 403** | Yes — currently gives a false impression that `allowExternalFolder` alone makes external adoption fully functional |
| `docs/GOVERNANCE-RULES.md` | No numbered rule found asserting the `~/agents/`-only invariant (searched for `"every agent lives"`, `"outside ~/agents"`, bare `R0` — zero hits) | N/A today, but if `~/Code` adoption becomes first-class, this is the natural place to codify the (revised) invariant as a numbered R-rule |
| `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 0 | *"Every agent that a scenario creates, modifies, or touches lives under `~/agents/<name>/`. No title is exempt."* — explicit hard blacklist, explicitly says import-fixture sources must be prepared "in advance as a fixture under `~/agents/`" | Yes, if scenario testing of true external adoption is ever wanted — currently this rule makes it structurally impossible to scenario-test |
| `rules/aimaestro/*.md` (4 DEP overlay files: `aimaestro-trdd-approval.md`, `aimaestro-kanban-multiagent.md`, `aimaestro-manager-approval-defaults.md`, `aimaestro-prrd-governance.md`) | None mention the agent-workdir/filesystem invariant at all — scoped entirely to TRDD/PRRD/kanban governance | No — out of scope, unrelated concern |

---

## Direct answers to the explicit questions

**Q: Is `~/Code/foo` already accepted TODAY via `allowExternalFolder: true` (it IS
under $HOME)? Trace G03-CLAMP's actual predicate and say YES/NO with the line.**

**YES, but only for the registry-write step.** G03-CLAMP
(`element-management-service.ts:6980`: `if (clampTarget !== HOME &&
!clampTarget.startsWith(HOME + '/')) { ...allowExternal = false }`) only strips the
flag when the path is OUTSIDE `$HOME`; `~/Code/foo` is inside `$HOME`, so the flag
survives, G03-ENFORCE (line 6992) is skipped, and the registry entry gets
`workingDirectory: ~/Code/foo`. **However this is a dead end** — the agent can never
actually be started (§8), never auto-restores on reboot (below), and can't be
browsed via the FolderBrowser panel (below). So "accepted" is misleading without
that context.

**Q: What breaks if a MAINTAINER agent's workdir is an existing git repo with its own
`.claude/`, `CLAUDE.md`, and settings.local.json?**

1. **Session creation always fails** — `lib/agent-runtime.ts::validateCwd` throws
   for any cwd outside `~/agents/`, regardless of title (§8). This is the root
   blocker; everything else is secondary to it.
2. **Boot restore skips it** — `services/boot-restore-service.ts:102-113` explicitly
   skips restoring any *active* agent whose workdir isn't under `~/agents/`, logging
   `"workdir outside ~/agents/ (manually-managed; migrate to ~/agents/ to enable
   auto-restore)"`. Even if a session somehow existed (it can't, per #1), a server
   restart would never bring it back automatically.
3. **FolderBrowser panel 403s** — `app/api/agents/browse-dir/route.ts:28-31`
   (`ALLOWED_PREFIXES = [~/agents, ~/.claude]`) rejects any path outside those two
   prefixes (except a project-local `.claude/` sub-path specifically), so neither the
   system owner nor the agent itself can browse the adopted repo's tree through this
   API.
4. **"Change Folder" is a dead end for un-doing/re-doing adoption** — `ChangeFolder`'s
   G01b gate (`element-management-service.ts:5013-5033`) confines to `~/agents/`
   **unconditionally** (no `allowExternalFolder` parameter exists on this pipeline at
   all), so an agent can never be *moved* to or from an external folder after
   creation via the UI's folder-change action.
5. **`.claude/`, `CLAUDE.md`, `settings.local.json` themselves are not blockers** —
   `lib/agent-rules-seed.ts` and `lib/workdir-gitignore-seed.ts` (§6) already handle
   an existing `.claude/` dir and existing git-tracked files correctly (marker-based
   idempotent seeding, `.git/info/exclude` rather than `.gitignore` to avoid dirtying
   a tracked file) — this part of the design is sound and was live-verified
   (TRDD-VT6SSI0T, §9), just never against a workdir genuinely outside `~/agents/`.
6. **Everything downstream of the registry write is otherwise fine** — the shell
   guard (§4) and folders-browsing API used at wizard time (§5) are already
   workdir-path-agnostic and would work correctly for `~/Code/foo` the moment the
   `validateCwd` blocker (#1) is lifted.

**Summary of what would need to change for `~/Code` adoption to actually work:**
`lib/agent-runtime.ts::validateCwd` (widen consistently with G03-CLAMP's `$HOME`
scope, or add an explicit allowlist parameter threaded from the agent registry),
`services/boot-restore-service.ts` (drop or relax its `~/agents/`-only restore
gate), `app/api/agents/browse-dir/route.ts` (extend `ALLOWED_PREFIXES` or scope it
per-agent to `agent.workingDirectory` the way the object-level auth check already
does for agent callers), and `services/element-management-service.ts`'s
`ChangeFolder` G01b (needs its own `allowExternalFolder`-equivalent if relocation
to/from external folders should ever be supported). All four are currently
independent, un-synchronized enforcement points for the same underlying invariant.
