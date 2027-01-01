# Scenario-UI-Testing System → Standalone Claude Code Plugin — Inventory + Structure Design

**Generated:** 2026-06-21 22:36:40 +0200
**Task:** DESIGN/INVENTORY only — no plugin code written, no source edited, nothing committed.
**Scope of read:** `~/ai-maestro/tests/scenarios/**` + `~/ai-maestro/.claude/{agents,skills,scripts,rules}/**`.
**Verification markers:** ✓ VERIFIED = file read or `ls`/`grep` confirmed; ? INFERRED = pattern-based; ✗ MISSING = searched, not found.

---

## 0. Executive summary

The AI Maestro scenario-UI-testing system is **~75% a generic, project-agnostic harness already** — the authors explicitly designed it that way ("This plugin is **universal**" appears verbatim in 3 of the 4 agent definitions ✓ VERIFIED). It is parameterized through `${CLAUDE_PROJECT_DIR}/tests/scenarios/`, a per-scenario YAML frontmatter contract, and an optional `tests/scenarios/scenarios.config.json` for type-check/build/restart commands. The remaining ~25% is genuinely AI-Maestro-specific: the **27 SCEN files**, the **`aim-helpers.sh` dev-browser glue** (login/sudo/agent-create against `localhost:23000` + governance), and the **`subagent-write-guard.sh` allowlist** (hardcodes `~/agents/scen*`, `/api/agents|teams|governance`, `~/.aimaestro`, `~/ai-maestro`).

**Recommended split:** ship a **GENERIC harness plugin** (rules doc as a reference, 4 agents, 6 skills, shared scripts, write-guard template) + keep the **27 scenarios and the AI-Maestro helpers/guard-allowlist IN the ai-maestro project** (they are project content, not harness). Parameterize 4 hard dependencies (browser-instance name, dashboard URL, auth/sudo flow, write-allowlist) so other projects can drop the plugin in and supply their own `scenarios.config.json` + their own helper file.

**Asset count mapped: ~50 distinct assets** (1 rules doc, 27 scenarios, 4 agents, 6 skills, ~12 generic scripts, 2 dev-browser helpers, 1 write-guard, plus state/fixtures dirs and symlinks).

**3 documented GAPS** (referenced-but-missing files): `run-scenario-test` skill, `init-scenarios-folder.sh`, `scenarios.config.json`.

---

## 1. The `run-scenario-test` skill — CONFIRMED MISSING (gap)

CLAUDE.md (the project doc) states the skill is "installed at `~/.claude/skills/run-scenario-test/`" and is the **mandatory** entry point for single scenarios ("ALWAYS use the run-scenario-test skill"). **It does not exist anywhere live** ✗ VERIFIED:

- `~/.claude/skills/run-scenario-test/` → **NOT FOUND** (the global skills dir has ~360 other skills; this one is absent).
- Repo-wide search → only one hit: `~/ai-maestro/scripts_dev/fix-claude-pollution/backup-20260412T165608/skills/run-scenario-test` — a **stale backup** inside a gitignored `scripts_dev/` dir from a 2026-04-12 "claude pollution" cleanup. It is not loaded by anything.

**What actually plays its role today:** the `.claude/agents/scenario-runner.md` subagent (✓ VERIFIED, 23KB, full Phase A–H executor). The `run-scenarios-batch` skill and its `procedure-details.md` spawn `Agent(subagent_type: "scenario-runner", ...)` directly — they never reference a `run-scenario-test` skill. So the system works; the CLAUDE.md reference is **drift** (the skill was deleted/never-recreated after the 2026-04-12 cleanup, and CLAUDE.md was not updated).

**Implication for the plugin:** the single-scenario entry point should be a real skill in the plugin (e.g. `run-scenario` that wraps `Agent(subagent_type: scenario-runner)`), closing this gap. Mapped below as **NEW skill `run-scenario`**.

---

## 2. Inventory + role of each asset

### 2.1 The rules doc (1 file) — the harness constitution

| File | Size | Role | Generic vs project |
|---|---|---|---|
| `tests/scenarios/SCENARIOS_TESTS_RULES.md` | 88 KB ✓ | The 14-rule spec + scenario file-format + autonomous-batch cron protocol. Single source of truth; symlinked into `.claude/rules/` (harness auto-load) and `.claude/skills/scenarios-rules/references/rules.md`. | **Mostly GENERIC** (rules 1–11 are project-agnostic). **Project-coupled spots:** Rule 0 blacklist (`alexandre`, `luckas-bot`, `~/agents/`, `_aim-*`), Rule 8 (`--browser ai-maestro-scenarios`, `localhost:23000`), Rule 12 (governance-password sudo + the strict-route table naming `/api/agents`,`/api/teams`), Rule 7 auto-COS note, Rule 13 cron-prompt naming `pm2 restart ai-maestro`. |

**Section map (for summary):** Rule 0 (Who-you-are: human-user-not-agent + `~/agents/` invariant + blacklist), Rule 1 CLEAN-AFTER-YOURSELF, Rule 2 0-IMPACT, Rule 3 STATE-WIPE (+ git/dir-fixtures), Rule 4 FIX-AS-YOU-GO, Rule 5 TRACK-AND-REPORT, Rule 6 STICK-TO-UI (+ bypass-invalidates-run), Rule 7 SAFE-SETUP (+ auto-COS note), Rule 8 DEV-BROWSER, Rule 9 REPORT-FORMAT, Rule 10 PHOTOSTORY (+ auto-purge), Rule 11 11th-HOUR, Rule 12 SUDO-MODE, Rule 13 AUTONOMOUS-PROTOCOL (3-phase workflow, batch-state-file schema, verbatim cron-fire prompt, `state-machine-tick.sh` contract, heartbeat protocol, failure-mode table). Plus: Scenario File Format (frontmatter table + phase/step format), non-negotiable cleanup-order, directory structure, Rule 14 REPORTS-TO-PROJECT-ROOT. **Note:** the doc header says "14 rules" but the `scenarios-rules` SKILL.md summary still says "12 rules" — internal drift to reconcile when packaging.

### 2.2 The 27 scenarios (27 files) — PROJECT CONTENT, ship as examples

`SCEN-001` … `SCEN-027` ✓ (count VERIFIED = 27, despite the prompt saying "27" — confirmed). Each is a self-contained AI-Maestro UI walkthrough (title-change lifecycle, manager-gate teams, Haephestos plugin creation, AMP messaging, codex client conversion, kanban+GitHub, jsonl session browser, etc.). All test AI-Maestro-specific governance/UI surfaces.

- **23 of 27 still carry the deprecated `required_tools: mcp__chrome-devtools__*` frontmatter** ✓; only **4 carry the canonical `browser_stack: dev-browser`** ✓. The runner agent treats the legacy list as an authoring bug to rewrite (documented override).
- **Recommendation: do NOT ship the 27 SCEN files inside the generic plugin.** They are AI-Maestro product tests — they belong in the ai-maestro repo's `tests/scenarios/`. Instead ship **2–3 tiny, app-agnostic example scenarios** (e.g. a generic "log-in, create a thing, verify it, delete it, clean up" against a placeholder app) under the plugin's `examples/` so adopters see the format. The 27 real ones stay where they are and keep being run by the (now plugin-provided) agents/skills.

### 2.3 The 4 agents (`.claude/agents/`) — GENERIC core, ship in plugin

| Agent | Size | Role | `isolation` | Generic? |
|---|---|---|---|---|
| `scenario-runner.md` | 23.7 KB ✓ | Executes ONE scenario end-to-end (Phase A–H): read rules+scenario, SAFE-SETUP, drive UI via dev-browser, FIX-AS-YOU-GO, sudo modals, CLEANUP, write report+proposals, heartbeat, 2-line return. `memory: project`. | none | **GENERIC** (states "universal"). Coupled bits: Rule-0 blacklist of real agent names, `localhost:23000`, `--browser ai-maestro-scenarios`, references `aim-helpers.sh`. → parameterize. |
| `scenario-improvement-implementer.md` | 8.9 KB ✓ | Reads `scenario_proposed-improvements_*.md`, implements **P0 only** in a git worktree, auto-detects type-check/build/test (or reads `scenarios.config.json`), commits each P0, returns branch name. `memory: project`. | **worktree** | **GENERIC** (explicitly "works in any project; nothing hardcodes a build command"). |
| `parallel-worker-agent.md` | 9.0 KB ✓ | Implements a bounded code-change spec in a worktree (sibling-feature workflow), tsc+build per unit, pushes feature branch to fork. `memory: project`. | **worktree** | **MOSTLY GENERIC** but has AI-Maestro defaults: `npx tsc --noEmit`+`yarn build`, parent branch `feature/team-governance`, "this project is Next.js/Node". Belongs to a broader "parallel agent execution" pattern, not strictly scenario-testing. → ship but parameterize, OR leave in project. |
| `parallel-tester-agent.md` | 8.5 KB ✓ | Surgical ≤10-step smoke test of ONE just-merged feature via dev-browser; pass/fail gate (no FIX-AS-YOU-GO, no reports). `memory: project`. | none | **MOSTLY GENERIC**; coupled: `localhost:23000`, `--browser ai-maestro-scenarios`, `/api/...` example asserts. |

All 4 share the **`PreToolUse` write-guard hook** pointing at `${CLAUDE_PROJECT_DIR}/.claude/scripts/subagent-write-guard.sh` ✓. Note: per the project rule `prevent-subagents-to-write-outside.md`, plugin-shipped agents **cannot carry a `hooks:` field** (Claude Code security restriction — silently ignored). This is the single biggest packaging constraint (see §5).

### 2.4 The skills (6 dirs) — split: 1 preload + 1 batch + 4 authoring

| Skill | Files | Role | Generic? |
|---|---|---|---|
| `scenarios-rules/` | SKILL.md (5 KB) + `references/rules.md` → **symlink** to canonical rules doc ✓ | `disable-model-invocation: true` — preloaded into runner/implementer via their `skills:` frontmatter so rules are always in context. | **GENERIC** wrapper; body still says "12 rules" + "ai-maestro" (minor reword needed). |
| `run-scenarios-batch/` | SKILL.md (3.9 KB) + `references/procedure-details.md` (6.8 KB) ✓ | The batch **conductor**: parse range/`--improve`, preflight (`scenarios.config.json`), per-scenario setup→spawn runner→cleanup, aggregate report, optional implementer spawn. | **GENERIC** (uses `${CLAUDE_PROJECT_DIR}` throughout, config-driven preflight). |
| `create-scenario/` | SKILL.md ✓ | Interactive scenario authoring (assign next number, draft frontmatter/phases/steps). References `init-scenarios-folder.sh` (MISSING — gap). | **GENERIC**. |
| `edit-scenario/` | SKILL.md ✓ | Targeted edits to an existing scenario (add/reorder steps, fix Rule 6, bump version). | **GENERIC**. |
| `improve-scenario/` | SKILL.md ✓ | Post-run analysis of a scenario's reports → proposed changes. | **GENERIC**. |
| `implement-scenarios-proposals/` | SKILL.md ✓ | User-facing bridge: find proposal files, confirm, hand off to the implementer subagent (worktree). | **GENERIC**. |

### 2.5 The scripts (`tests/scenarios/scripts/`, ~12 distinct + 54 per-scenario wrappers)

Grouped by purpose:

**A. Shared generic engine (8 files — VERIFIED present, all worktree-safe via `git rev-parse --git-common-dir`):**
| Script | Role | Generic? |
|---|---|---|
| `scenario-setup.sh` | Reads a scenario's `rewipe-list`/`git-fixtures`/`dir-fixtures` frontmatter (via `yq`), backs up files to `state-backups/SCEN-NNN_<ts>/` with `MANIFEST.sha256`, resets git fixtures to `scenario-start` tag. Fail-fast (no `\|\| true` swallowing). | **GENERIC** ✓ — zero AI-Maestro coupling; pure frontmatter contract. |
| `scenario-restore.sh` | Finds newest backup dir, SHA256-verifies + restores each file, verifies post-copy hash. | **GENERIC** ✓. |
| `state-machine-tick.sh` | The autonomous-batch **brain**: reads `autonomous-batch-state.json`, detects stale `in_progress` via heartbeat (>90 min), resets to pending, emits `RUN/WAIT/CLEANUP/DONE/ERROR`. Python-based (no jq dep). | **GENERIC** ✓. |
| `master-cleanup.sh` | End-of-batch: stop dev-browser daemon, sweep `scen-*` tmux, verify no test agents linger, generate consolidated proposals, set phase=consolidated. | **MOSTLY GENERIC** — names `scen-*`/`cos-scen-*`/`r17-test-*` tmux prefixes + `ai-maestro-scenarios` browser. → parameterize prefixes. |
| `generate-consolidated-proposals.sh` | Reads batch state + all `scenario_proposed-improvements_*.md` → writes `CONSOLIDATED_PROPOSALS_<batch_id>.md` (Rule-13 format). Text-only, idempotent. | **GENERIC** ✓. |
| `compress-screenshots.sh` | PNG→JPEG 97% via macOS `sips`, deletes PNG only after success. | **GENERIC** (macOS-only via `sips` — note for cross-platform). |
| `fixture-helpers.sh` | Sourced lib for setup/cleanup wrappers: idempotent `fixture_kill_tmux_by_prefix`, `fixture_delete_agents_by_prefix`, fake-repo creation. | **PROJECT-COUPLED** — `fixture_delete_agents_by_prefix` calls AI-Maestro `/api/agents`; tmux/fake-repo helpers are generic. → split. |
| `kill-orphans.sh` | One-shot stale-state purge (kills `scen*`/`SCEN-`/`test-` tmux, deletes orphan agents via API, keeps `_aim-placeholder`). | **PROJECT-COUPLED** (sources fixture-helpers, AI-Maestro `_aim-placeholder`). |

**B. AI-Maestro dev-browser glue (2 files — PROJECT-SPECIFIC):**
| Script | Role | Generic? |
|---|---|---|
| `dev-browser-helpers/aim-helpers.sh` | 27.9 KB ✓. The login/sudo/agent-CRUD glue: `aim_login` (→ `http://localhost:23000/`), `aim_sudo_modal` (governance-password structural modal fill), `aim_create_agent`, `aim_delete_agent`, `aim_wait_for_idle` (→ `/api/sessions/activity`), `aim_navigate_settings/agent`, `aim_dashboard_snapshot`. Hard-codes `AIM_BROWSER=ai-maestro-scenarios`, `AIM_DASHBOARD_URL`. | **FULLY PROJECT-SPECIFIC** ✗ — this is the canonical example of what each adopting project must write for itself. Stays in ai-maestro. |
| `dev-browser-helpers/aim-helpers-test.sh` | 5.8 KB ✓. Self-test for aim-helpers. | **PROJECT-SPECIFIC**. |

**C. Per-scenario wrappers (54 trivial files — PROJECT CONTENT):**
- `setup-SCEN-001.sh` … `setup-SCEN-027.sh` (27) ✓ — each a 5-line `exec scenario-setup.sh NNN "$@"`. (SCEN-018 is fatter, 1.3 KB, provisions GitHub fixtures.)
- `cleanup-SCEN-001.sh` … `cleanup-SCEN-027.sh` (27) ✓ — each a 226-byte delegate to `scenario-restore.sh`. (SCEN-018 cleanup is 1 KB.)
- These are **generated from a template** and are 1:1 with the scenarios → ship with the scenarios (in the project), not in the generic plugin. The generic plugin should ship the **template/generator** + the shared `scenario-setup.sh`/`scenario-restore.sh` they delegate to.

**D. Legacy master-batch scripts (3 files — superseded, PROJECT/dev):**
- `setup-overnight-batch.sh`, `cleanup-overnight-batch.sh` (the pre-Rule-13 "one setup, 22 scenarios, one cleanup" master) — superseded by `master-cleanup.sh` + Rule-13 cron + `state-machine-tick.sh`. Keep in project for reference; do NOT ship in plugin.
- `fixture-helpers.sh`'s `fixture-helpers.sh README.md` (`scripts/README.md`, 4.5 KB) — documents the fixture scripts.

### 2.6 The write-guard (`.claude/scripts/subagent-write-guard.sh`) — PROJECT-COUPLED, ship a generic template

18.6 KB ✓. The `PreToolUse` enforcement that keeps subagents from writing outside scope. Hard-codes AI-Maestro allowlist: `~/agents/scen[0-9]*` write roots, blocks `curl -X DELETE/POST/PATCH /api/(agents|teams|groups|governance|auth/sudo)`, blocks `tmux kill-session` on non-`scen*`/`cos-scen*` targets, blocks writes to `~/ai-maestro`/`~/.claude`/`~/.aimaestro`/`~/Code`, blocks redirects to `registry.json`/`teams.json`/`governance.json`. **The MECHANISM is generic; the ALLOWLIST is project-specific.** → ship a **parameterized template** (allowlist roots + forbidden-API patterns read from config/env), keep the AI-Maestro-filled instance in the project.

### 2.7 State + fixtures dirs (runtime, gitignored — NOT shipped)

- `tests/scenarios/state/` ✓ — `autonomous-batch-state.json` (21 KB), `batch-progress.log`, `overnight-progress.log`, `runner-heartbeat-SCEN-NNN.txt`, `rate-limit-breadcrumb.json`. Runtime batch state; regenerated. **Ship: nothing** (plugin should `mkdir -p` it on demand; document the schema, which Rule 13 already does).
- `tests/scenarios/fixtures/` ✓ — `setup-scen018-repos.sh` (9.2 KB, GitHub-fixture provisioner) + (would hold) `fixtures/git/<repo>/` clones. **Project content.**
- `tests/scenarios/state-backups/` (165 entries ✓), `tests/scenarios/reports/` (83 entries), `tests/scenarios/screenshots/` — runtime artifacts, gitignored, **never shipped**.
- `tests/scenarios/.DS_Store` (14 KB) ✓ — macOS noise, **exclude**.
- `tests/scenarios/NEXT_SCEN_NUMBER` (`4` — stale? 27 scenarios exist) ✓ — authoring counter; ship a fresh one (value `1`) in the example set.
- `tests/scenarios/PRE-FLIGHT-AUDIT_2026-04-19.md` (10.6 KB) — one-off audit doc, **project/dev**.

---

## 3. Documented GAPS (referenced-but-missing files)

| Referenced by | Missing file | Status |
|---|---|---|
| CLAUDE.md ("ALWAYS use the run-scenario-test skill at `~/.claude/skills/run-scenario-test`") | `run-scenario-test` skill | ✗ MISSING live; only a stale backup in `scripts_dev/fix-claude-pollution/backup-20260412T165608/`. Role is filled by the `scenario-runner` agent. **Plugin should create a real `run-scenario` skill.** |
| `create-scenario` SKILL.md ("created on first use via `init-scenarios-folder.sh`") | `init-scenarios-folder.sh` | ✗ MISSING (not in `scripts/`, not in repo). **Plugin must ship this bootstrap script** so `tests/scenarios/` is scaffolded in a new project. |
| `scenario-runner` / `scenario-improvement-implementer` / `parallel-*` agents + `run-scenarios-batch` skill (preflight) | `tests/scenarios/scenarios.config.json` | ✗ NOT PRESENT in ai-maestro (agents fall back to auto-detect / Rule-7 per-scenario setup). It is **optional**; but the plugin should ship a documented sample `scenarios.config.json` (fields: `preflight_command`, `base_url`, `health_endpoint`, `typeCheckCommand`, `buildCommand`, `testCommand`, `restartCommand`) — this is the **primary parameterization surface** for adopting projects. |

---

## 4. Proposed plugin structure

Plugin name suggestion: **`scenario-ui-testing`** (or `claude-scenario-runner`). Layout maps each asset to a Claude Code component dir.

```
scenario-ui-testing/
├── .claude-plugin/
│   ├── plugin.json                      # name, version, description, author, components autodiscovered
│   └── marketplace.json                 # marketplace entry (if self-hosting a marketplace)
│
├── agents/                              # GENERIC (the 4 agents — but see §5 re: hooks field)
│   ├── scenario-runner.md               # ← .claude/agents/scenario-runner.md (parameterized)
│   ├── scenario-improvement-implementer.md  # ← isolation: worktree (already fully generic)
│   ├── parallel-worker-agent.md         # ← parameterize tsc/build defaults + parent branch
│   └── parallel-tester-agent.md         # ← parameterize browser/url/api asserts
│
├── skills/
│   ├── scenarios-rules/                 # preload skill (disable-model-invocation: true)
│   │   ├── SKILL.md                     # reword "12 rules"→"14 rules", drop "ai-maestro"
│   │   └── references/rules.md          # ← COPY of canonical rules (NOT a project symlink; see §6)
│   ├── run-scenario/                    # NEW — fills the run-scenario-test gap; wraps Agent(scenario-runner)
│   │   └── SKILL.md
│   ├── run-scenarios-batch/             # batch conductor
│   │   ├── SKILL.md
│   │   └── references/procedure-details.md
│   ├── create-scenario/                 # authoring
│   │   └── SKILL.md
│   ├── edit-scenario/
│   │   └── SKILL.md
│   ├── improve-scenario/
│   │   └── SKILL.md
│   └── implement-scenarios-proposals/
│       └── SKILL.md
│
├── scripts/                             # bundled generic engine (the §2.5-A set + bootstrap + guard template)
│   ├── scenario-setup.sh                # generic frontmatter-driven backup + fixture reset
│   ├── scenario-restore.sh              # generic SHA256 restore
│   ├── state-machine-tick.sh            # autonomous-batch brain
│   ├── master-cleanup.sh                # parameterize tmux prefixes + browser name from config
│   ├── generate-consolidated-proposals.sh
│   ├── compress-screenshots.sh
│   ├── fixture-helpers-generic.sh       # tmux/fake-repo helpers ONLY (strip the /api/agents calls)
│   ├── init-scenarios-folder.sh         # NEW — scaffold tests/scenarios/{scripts,state,fixtures,reports}
│   ├── setup-scenario.template.sh       # template for per-scenario setup wrappers
│   ├── cleanup-scenario.template.sh     # template for per-scenario cleanup wrappers
│   └── subagent-write-guard.sh          # GENERIC template (allowlist/forbidden-API read from config/env)
│
├── hooks/
│   └── hooks.json                       # plugin-scoped PreToolUse → subagent-write-guard.sh (see §5)
│
├── references/                          # the rules doc as a plugin reference (canonical home in-plugin)
│   └── SCENARIOS_TESTS_RULES.md         # the 88KB spec (the skills' references/rules.md copies from here)
│
├── examples/                            # 2-3 tiny app-agnostic scenarios (NOT the 27 AI-Maestro ones)
│   ├── SCEN-001_login-create-verify-delete.scen.md
│   ├── scenarios.config.sample.json     # documented config surface for adopters
│   └── dev-browser-helpers/
│       └── app-helpers.sample.sh        # template of an aim-helpers-style glue file (login/sudo/CRUD)
│
└── README.md                            # install + "what each adopter must supply" (config + helpers + guard allowlist)
```

**What STAYS in the ai-maestro project (NOT in the plugin):**
- All 27 `SCEN-*.scen.md` + their 54 `setup-/cleanup-SCEN-NNN.sh` wrappers.
- `dev-browser-helpers/aim-helpers.sh` + `aim-helpers-test.sh` (the AI-Maestro glue).
- The AI-Maestro-filled `subagent-write-guard.sh` (the project's concrete allowlist) — OR consume the plugin's template + a project config.
- `fixtures/setup-scen018-repos.sh`, `kill-orphans.sh` (AI-Maestro API), legacy `setup-/cleanup-overnight-batch.sh`, `PRE-FLIGHT-AUDIT_*.md`.
- All runtime dirs: `state/`, `state-backups/`, `reports/`, `screenshots/`.

---

## 5. Hard packaging constraint — the `hooks:` field on plugin agents

**This is the #1 thing that complicates lifting the agents into a plugin** (✓ VERIFIED against the project rule `prevent-subagents-to-write-outside.md`):

> Plugin-shipped agents **cannot have a `hooks` field** in frontmatter — Claude Code silently ignores it (security restriction; empirically verified 2026-04-14).

All 4 agents currently rely on a `PreToolUse` `hooks:` field pointing at the write-guard. Two viable approaches for the plugin:

1. **Plugin-scoped `hooks/hooks.json`** (preferred): a plugin-level `PreToolUse` hook with a matcher scoped to the relevant tool set, calling the plugin-bundled `subagent-write-guard.sh`. Plugin-scoped hooks ARE honored and ARE picked up by `/reload-plugins`. The agents drop their `hooks:` field; the guard fires plugin-wide. **Trade-off:** a plugin-scoped hook fires for ALL agents/tools in projects that enable the plugin, not just scenario subagents — the guard script must therefore self-gate (only enforce when the running agent is a scenario subagent, e.g. detect via an env var the runner sets, or no-op when the cwd isn't a worktree/scenario context).
2. **Document a project-scoped shadow**: instruct adopters to place the agent definitions (or just the guard wiring) in their own `.claude/agents/` with the `hooks:` field, referencing the plugin-bundled guard via `${CLAUDE_PLUGIN_ROOT}/scripts/subagent-write-guard.sh`. Weaker (manual), but matches exactly how ai-maestro does it today.

The plugin README must call this out explicitly; otherwise adopters get **silent loss of the write-guard** (the exact failure that `prevent-subagents-to-write-outside.md` exists to prevent — a worktree subagent escaping into the parent tree).

---

## 6. Symlink → copy conversion (packaging detail)

Today `scenarios-rules/references/rules.md` and `.claude/rules/SCENARIOS_TESTS_RULES.md` are **symlinks** (`../../../../tests/scenarios/SCENARIOS_TESTS_RULES.md`) ✓ so they can't drift from the project canonical. In a plugin, the **canonical home becomes `references/SCENARIOS_TESTS_RULES.md` inside the plugin**, and `skills/scenarios-rules/references/rules.md` becomes a **copy** (plugins are distributed; relative symlinks into a host project's `tests/` won't resolve on another machine). The plugin's own build/publish step keeps the copy in sync with the in-plugin canonical (CPV validation also dislikes dangling symlinks). For projects that ALSO want the harness auto-load, they create their own `.claude/rules/` symlink/copy locally — the plugin can't write into a host's `.claude/rules/` on install.

---

## 7. The 4 hard AI-Maestro dependencies to parameterize (the GENERIC/PROJECT seam)

To make the plugin reusable, exactly these must move from hardcoded to config-driven (all surfaced through `scenarios.config.json` + a per-project helper file):

| # | Hardcoded today | Where | Parameterize as |
|---|---|---|---|
| 1 | `--browser ai-maestro-scenarios` (dev-browser instance name) | Rule 8, all agents, aim-helpers, master-cleanup | `scenarios.config.json` → `browserInstance` (default `<project>-scenarios`) |
| 2 | `http://localhost:23000/` (dashboard URL) + `/api/sessions` health | Rule 8, agents, aim-helpers | `base_url` + `health_endpoint` (already read by `run-scenarios-batch` preflight) |
| 3 | **Login + sudo + agent-CRUD UI flow** (`aim_login`, `aim_sudo_modal`, `aim_create_agent`…) | `aim-helpers.sh` | Each project ships its OWN `dev-browser-helpers/<app>-helpers.sh`; plugin ships a documented **sample template**. The runner agent's Rule-0/Rule-12 prose must be reworded to "the app's login/auth flow" instead of "governance password". |
| 4 | **Write-guard allowlist** (`~/agents/scen*`, `/api/agents\|teams\|governance`, `~/.aimaestro`, blacklisted real-agent names) | `subagent-write-guard.sh`, Rule 0 blacklist | Config: `writeAllowlistRoots`, `forbiddenApiMutationPatterns`, `protectedPaths`, `realResourceBlacklist`. Guard reads these instead of inlining AI-Maestro paths. |

Secondary (lower priority): `pm2 restart ai-maestro` (Rule 13 / restart) → `restartCommand`; `npx tsc --noEmit`+`yarn build` defaults in `parallel-worker-agent` → already auto-detected/config-read by the implementer, mirror that in the worker; macOS-only `sips` in compress-screenshots → document or add an ImageMagick fallback.

---

## 8. Recommended GENERIC ↔ PROJECT-SPECIFIC split (the clean line)

**GENERIC (ship in the plugin) — the harness:**
- The rules doc (`references/SCENARIOS_TESTS_RULES.md`) — with the 4 coupling spots reworded to config-driven language.
- 4 agents (parameterized; hooks via plugin `hooks.json`).
- 6 existing skills + 1 NEW `run-scenario` skill (closes the gap).
- Shared engine scripts: `scenario-setup.sh`, `scenario-restore.sh`, `state-machine-tick.sh`, `master-cleanup.sh` (prefix-parameterized), `generate-consolidated-proposals.sh`, `compress-screenshots.sh`, generic half of `fixture-helpers.sh`.
- NEW bootstrap + templates: `init-scenarios-folder.sh`, `setup-scenario.template.sh`, `cleanup-scenario.template.sh`, `subagent-write-guard.sh` (config-driven template).
- 2–3 app-agnostic example scenarios + `scenarios.config.sample.json` + `app-helpers.sample.sh`.

**PROJECT-SPECIFIC (stays in ai-maestro):**
- The 27 `SCEN-*.scen.md` + 54 per-scenario setup/cleanup wrappers.
- `aim-helpers.sh` + `aim-helpers-test.sh` (the concrete dev-browser glue).
- The concrete write-guard allowlist (project's `scenarios.config.json` + the guard instance, OR project-shadow agents that wire the plugin guard).
- AI-Maestro fixtures (`setup-scen018-repos.sh`), `kill-orphans.sh`, legacy overnight master scripts, the pre-flight audit doc.
- All runtime state/backups/reports/screenshots.

**Why this line:** everything that knows the SHAPE of a scenario, how to run/retry/report/clean/batch one, and how to enforce write-scope is GENERIC and reusable. Everything that knows WHAT AI Maestro's UI looks like, WHERE its API lives, WHICH agents are real, and the 27 concrete walkthroughs is PROJECT-SPECIFIC. The seam is the 4 config-parameters in §7 + the per-project helper file — a project adopts the plugin by writing one `scenarios.config.json`, one `<app>-helpers.sh`, and its own scenarios.

---

## 9. Asset count summary

| Category | Count | Disposition |
|---|---|---|
| Rules doc | 1 | GENERIC → plugin `references/` (+ project symlinks stay) |
| Scenarios (SCEN-*.scen.md) | 27 | PROJECT → stay; ship 2–3 examples instead |
| Per-scenario setup/cleanup wrappers | 54 | PROJECT → stay (template ships in plugin) |
| Agents | 4 | GENERIC → plugin `agents/` (parameterize; hooks via plugin hooks.json) |
| Skills (existing) | 6 | GENERIC → plugin `skills/` |
| Skills (NEW to close gaps) | 1 (`run-scenario`) | plugin |
| Shared generic scripts | 6 | GENERIC → plugin `scripts/` (master-cleanup + fixture-helpers need parameterizing) |
| Bootstrap/template/guard scripts (incl. NEW) | 4 | GENERIC → plugin `scripts/` (`init-scenarios-folder.sh` + `subagent-write-guard.sh` template NEW/generalized) |
| AI-Maestro dev-browser glue | 2 | PROJECT → stay (sample template ships) |
| AI-Maestro fixtures / orphan / legacy-master / audit scripts | ~6 | PROJECT → stay |
| Runtime dirs (state/backups/reports/screenshots/fixtures) | n/a | NOT shipped (regenerated; schema documented) |
| **Distinct first-class assets mapped** | **~50** | |
| **Documented gaps (referenced-but-missing)** | **3** | `run-scenario-test` skill, `init-scenarios-folder.sh`, `scenarios.config.json` |
