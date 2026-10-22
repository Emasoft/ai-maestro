---
name: agent-workdir-invariants-and-policy
description: "why did my agent's shipped rule file come back / why is aimaestro-rules.md read-only / where are agent workdir guarantees declared / why can't this agent use this directory / can an agent adopt an existing project folder / what does checkAuthorizedAgentWorkdir do / is the workdir policy a security sandbox / why is core-plugin invariant wake-only / which workdir check do I use when creating an agent / checkAdoptableWorkdir vs checkAuthorizedAgentWorkdir / creation-time vs runtime workdir gate / an agent got created outside the agents folder / why does element-management hand-roll its own agentsRoot check"
ocd: 2026-08-02
lmd: 2026-10-22
metadata:
  node_type: memory
  type: reference
  tier: component
  topic: agents
publish-globally: false
---

# agent-workdir-invariants-and-policy

## Agent-workdir invariants — ONE list, ONE runner, ONE watchdog (TRDD-VYQ8N4KR)

**Everything ai-maestro guarantees about an agent's working directory is declared in
`lib/agent-invariants.ts`. To add a guarantee, add a row — never a call site.**

| id | guarantee | triggers |
|---|---|---|
| `claude-dir` | `.claude/` exists | create · wake · periodic |
| `dep-rules` | the shipped `aimaestro-*.md` rules: present, unmodified, read-only | create · wake · periodic |
| `git-exclude` | a git-repo workdir carries the managed git-exclude block | create · wake · periodic |
| `core-plugin` | `ai-maestro-plugin` (R17) installed + enabled at local scope | **wake only** |
| `role-plugin` | the agent's title-compatible role-plugin (R9.13) installed + enabled at any scope | **wake only** |

- `enforceAgentInvariants(ctx)` runs the rows matching `ctx.trigger`. A throwing
  invariant becomes a `failed` outcome and the rest still run.
- `startAgentInvariantsWatchdog()` — the **single** periodic loop (5 min;
  `AIM_INVARIANTS_WATCHDOG_INTERVAL_MS`, 0 disables), started from `server.mjs`
  after a boot sweep over the whole fleet.
- Callers: CreateAgent (`trigger: 'create'`, emitting the stable `G05`/`G05b`/`G05c`
  op labels), `ensureCorePluginInstalled` (`'wake'`), server boot + watchdog
  (`'periodic'`).

**Why `triggers` exists, and why `core-plugin` is wake-only.** Its repair is
`claude plugin install` — network I/O, a package manager, a registry write. A
background loop that silently reinstalls plugins fleet-wide is a categorically bigger
promise than "rewrite a file", and R17 deliberately has no periodic loop. A test pins
`core-plugin.triggers === ['wake']` so a future edit can't quietly turn the watchdog
into a background plugin installer.

**Two holes this closes.** *Coverage:* a per-agent hook only fires when that agent is
TOUCHED, so an agent that is never woken never receives a guarantee shipped after it
was created. *Tampering:* a guarantee enforced only on wake is enforced by the very
agent that may have broken it — the suspect choosing when the repair lands. The boot
sweep closes the first; the watchdog closes the second.

The sweep gates each workdir on `checkAuthorizedAgentWorkdir` (`lib/agent-workdir-policy.ts`
— the ONE workdir authority, TRDD-WLWHVMKT), which admits an adopted `~/Code/<project>`
and rejects a bogus entry. This is not cosmetic: a legacy `default` agent in the registry
carries `workingDirectory: "/"`.

## Agent workdir policy — ONE authority (TRDD-WLWHVMKT)

**`lib/agent-workdir-policy.ts` is the single authority** for "may an agent use this
directory?". Every enforcement point consults it. Do NOT re-derive the rule anywhere
else — that is exactly what broke before: the `~/agents/`-only invariant was copied
into five places, TRDD-57EBNB72 widened only one of them (`CreateAgent`'s G03 gates),
and the result was an adopted agent whose registry entry was written and whose session
could then **never start** (`validateCwd` threw, boot-restore skipped it, `browse-dir`
403'd it). The registry write succeeding made it *look* like the feature worked.

Two distinct questions, two functions:

| Function | When | Rule |
|---|---|---|
| `checkAdoptableWorkdir(dir, allowExternal)` | **creation** (agent doesn't exist yet) | path policy only + the `allowExternalFolder` flag |
| `checkAuthorizedAgentWorkdir(cwd, agentName?)` | **runtime** (start session, boot-restore, browse) | under `~/agents/` **or** a workdir the **registry** records for that agent |

Always denied, no flag overrides them: outside `$HOME`; `$HOME` itself and the
user-data roots (Desktop/Documents/Downloads/Library); and **the ai-maestro install
tree** — an agent whose workdir is the server's own source would rebuild and restart
the very server managing it. Developing ai-maestro from an agent needs an isolated
container, never an in-place workdir.

**This is authorization, not containment.** On a shared UID no cwd policy is a
security boundary (a same-UID process can chdir/write anywhere; `agent-shell-guard.sh`
only overrides `cd`/`pushd`, so it never stopped an absolute-path write). Real
containment is TRDD-a1019073 / container agents. Do not read this as "external
workdirs are now sandboxed".

## Folder adoption — `allowExternalFolder` (TRDD-57EBNB72, fixed by TRDD-WLWHVMKT)

`POST /api/agents` accepts `allowExternalFolder: true` (zod schema in `lib/create-agent-schema.ts`) to ADOPT an existing folder in place instead of creating `~/agents/<name>/`. This is how a MAINTAINER agent takes over an existing project (e.g. `~/Code/<plugin>`) without it being moved or copied. Pipeline semantics:

- **G03-CLAMP**: the flag is honored only for folders under `$HOME`; anything outside (e.g. `/Volumes/...`) has the flag ignored (ops line `G03-CLAMP`) and the workdir is forced back to `~/agents/<name>/`. G03-ENFORCE/G03-SAFETY are unchanged; team titles remain force-pathed.
- **G05c**: for git-repo workdirs, a managed ignore block (marker `ai-maestro:managed-gitignore`) is seeded into `.git/info/exclude` — never `.gitignore`, which repos track — via `lib/workdir-gitignore-seed.ts`; the wake path (`ensureCorePluginInstalled`) self-heals it. Resolver covers `.git` dir, submodule gitdir-file, and linked-worktree `commondir` shapes.
- **Folders route** (`GET /api/agents/folders`): soft-deleted agents' folders are no longer marked taken (tombstone filter), and the browsed path is enriched with `githubRepo` (pure-fs read of `.git/config`).
- **Maintainer wizard order** is `title → folder → github-repo → summary`, with `githubRepo` prefilled from the browsed folder's origin (Gate 9a requires it for MAINTAINER, R19.3).
- Deletion semantics: SOFT delete keeps the folder and the registry tombstone (re-adoption over a tombstone works); HARD delete (`?hard=true&deleteFolder=true`) honors `deleteFolder` and removes both — folder removal only ever applies under `~/agents/` (G03-SAFETY guard).


^ATOM-P185-1V0S [desc: "TWO workdir questions, not one: checkAdoptableWorkdir is CREATION (path policy only), checkAuthorizedAgentWorkdir is RUNTIME and ALLOWS an external dir a live agent already owns", keywords: which_workdir_check_do_I_use checkAdoptableWorkdir_vs_checkAuthorizedAgentWorkdir creation_time_vs_runtime_workdir_gate agent_created_outside_the_agents_folder routing_a_creation_gate_through_the_runtime_verb wizard_containment_gate two_workdir_questions_in_one_module checkAdoptableWorkdir_CREATION_vs_RUNTIME checkAuthorizedAgentWorkdir_allows_registered_external_dir agent_workdir_policy_two_verbs, ocd: 2026-08-22, lmd: 2026-10-19]

`lib/agent-workdir-policy.ts` answers TWO DIFFERENT QUESTIONS and picking the wrong one is a
security regression, not a style choice:

- **`checkAdoptableWorkdir(dir, allowExternal)` — CREATION.** The agent does not exist yet, so
  there is nothing to check it against; only the path policy applies.
- **`checkAuthorizedAgentWorkdir(cwd, agentName?)` — RUNTIME.** The agent exists, so it verifies
  the directory against the REGISTRY — and therefore **ALLOWS an external directory when that
  directory is the registered workdir of a live agent.**

**Route a CREATION gate through the RUNTIME verb and the wizard's containment weakens: an existing
agent's adopted external folder would authorize a NEW agent there.** Pick the verb per CALLER,
never per file — the same shape as a function that is both an operation and a compensation, where
a verdict correct for one caller is catastrophic for the other.


^ATOM-FFTO-U8G4 [desc: "the RUNTIME verb checkAuthorizedAgentWorkdir has 7 production importers but checkAdoptableWorkdir has ZERO — element-management-service still hand-rolls the check in 5 places", keywords: checkAdoptableWorkdir_zero_importers element_management_service_hand_rolled_workdir_check createSession_ChangeFolder_importAgent_hand_rolled_check TRDD-WLWHVMKT_box1_wrong route_creation_sites_one_at_a_time importer_census_measured_2026-08-22 who_calls_checkAdoptableWorkdir workdir_policy_module_never_imported five_hand_rolled_predicates_in_element-management-service resolve_vs_join_HOME_agents_path_builders, ocd: 2026-10-19, lmd: 2026-10-22]

**Measured 2026-08-22** (production callers only, `.test.` and the defining file excluded;
positive control: a widely-used symbol returns 14 files, so a zero here is real absence):
the RUNTIME verb has **7** importers (`boot-restore-service`, `browse-dir/route`, `agent-runtime`,
`fleet-restart-fanout`, `agent-registry`, `tmux-server-keychain-watchdog`, `workdir-path-policy`).
The CREATION verb has **ZERO**. It was built and nothing calls it.

Meanwhile `services/element-management-service.ts` hand-rolls the same rule in FIVE places, with
three different path builders (`resolve(HOME,'agents')`, `resolveG08c(HOME,'agents')`,
`join(HOME,'agents')`) and four subtly different predicates at `:7341`, `:9428`, `:9553`,
`:10043`. `agents-core-service.ts`, `element-management-service.ts` and `agents-transfer-service.ts`
import the policy module **zero** times between them — so `createSession`, `ChangeFolder` and
`importAgent` are all still on hand-rolled checks.

⚠ **`TRDD-WLWHVMKT`'s box 1 is WRONG as written** — it says route every call site through "the
authority" as if there were one question. Following it literally causes the regression above. The
correct remaining work is: route the CREATION sites through `checkAdoptableWorkdir`, one site at a
time, with a neuter per site and a full suite between.


^ATOM-DO3U-M44H [desc: "The workdir policy module is an AUTHORIZATION check, not a containment boundary: a same-UID process can still write anywhere the kernel allows", keywords: workdir_policy_not_a_containment_boundary same_UID_process_can_write_anywhere checkAuthorizedAgentWorkdir_is_authorization_not_sandbox system_agreeing_with_itself_about_agent_directory is_the_workdir_check_a_security_boundary can_an_agent_write_outside_its_workdir agents_dir_policy_authorization_vs_containment workdir-path-policy_module_scope_disclaimer shared_UID_no_filesystem_isolation why_workdir_check_does_not_stop_a_malicious_agent, ocd: 2026-10-22, lmd: 2026-10-22]

**Not a containment boundary, and the module says so:** on a shared UID a same-UID process can
write anywhere the kernel allows. What this provides is an AUTHORIZATION check — the system
agreeing with itself about which directory it handed an agent.

## See also

## Notes and lessons learned
