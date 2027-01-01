# Real AI Maestro ROLE-Plugin Anatomy

**Captured:** 2026-06-21 23:58 +0200
**Source plugin examined:** `ai-maestro-chief-of-staff` v2.12.8 (the most complete cached role-plugin)
**Source path:** `~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-chief-of-staff/2.12.8/`
**Method:** read-only inspection of the cached, installed copy.

> The cache layout is `~/.claude/plugins/cache/<marketplace>/<plugin-name>/<version>/<plugin-contents>`.
> The `<plugin-name>` directory IS the canonical folder name (quad-identity #2); the `<version>` is an
> extra cache layer that does NOT exist in the plugin's own GitHub repo. In the repo, the contents below
> live at the repo ROOT.

---

## 1. Quad-identity — the 4 values that MUST all match (VERIFIED on this real example)

The canonical identity of a role-plugin is the `name` field in `.claude-plugin/plugin.json`. Four things must equal it (the 4th equals `<name>-main-agent`):

| # | What | Where | Actual value |
|---|------|-------|--------------|
| 1 | `plugin.json` `name` | `.claude-plugin/plugin.json` → `"name"` | `ai-maestro-chief-of-staff` |
| 2 | Folder name | the plugin directory | `ai-maestro-chief-of-staff` |
| 3 | `.agent.toml` `[agent].name` | `<name>.agent.toml` → `[agent]` `name =` | `ai-maestro-chief-of-staff` |
| 4 | main-agent `.md` frontmatter `name` | `agents/<name>-main-agent.md` → `name:` | `ai-maestro-chief-of-staff-main-agent` |

So #1 = #2 = #3 = `ai-maestro-chief-of-staff`, and #4 = `ai-maestro-chief-of-staff-main-agent` (= #1 + `-main-agent`).
The `.agent.toml` ALSO carries `main_agent = "ai-maestro-chief-of-staff-main-agent"` which links #3 → #4 explicitly.

---

## 2. Element PREFIX pattern — `amcos-`

The plugin declares its prefix once in the TOML: `[agent]` → `prefix = "amcos-"`. That prefix is then applied **consistently** to EVERY element type EXCEPT the main-agent:

| Element type | File location | Prefixed? | Example |
|---|---|---|---|
| **main-agent** | `agents/<name>-main-agent.md` | **NO** — uses canonical `<plugin-name>-main-agent` | `ai-maestro-chief-of-staff-main-agent.md` |
| **subagents** | `agents/<prefix>*.md` | **YES** — dir file name AND frontmatter `name:` | `amcos-team-coordinator.md` → `name: amcos-team-coordinator` |
| **skills** | `skills/<prefix>*/SKILL.md` | **YES** — dir name AND frontmatter `name:` | `skills/amcos-agent-spawning/` → `name: amcos-agent-spawning` |
| **commands** | `commands/<prefix>*.md` | **YES** — file name AND frontmatter `name:` | `amcos-broadcast-notification.md` → `name: amcos-broadcast-notification` |
| **scripts** | `scripts/<prefix>*.py` | **YES** (mostly) | `amcos_session_start.py`, `amcos_spawn_agent.py` (note: scripts use `amcos_` underscore form) |
| **hook IDs** | `hooks/hooks.json` → `_id` | **YES** | `amcos-session-start`, `amcos-stop-check` |

The prefix maps directly to the title: COS=`amcos-`, MANAGER(assistant-manager)=`amama-`, PROGRAMMER=`ampa-`, ARCHITECT=`amaa-`, INTEGRATOR=`amia-`, ORCHESTRATOR=`amoa-`, MAINTAINER=`amma-`, AUTONOMOUS=`amaua-`. (CLAUDE.md prefix table.)

Note the dual prefix spelling: kebab `amcos-` for skill/command/subagent/hook names (Claude Code element naming), underscore `amcos_` for Python script filenames (Python module naming).

---

## 3. Full directory tree (top level — what lives at the plugin ROOT)

```
<plugin-root>/
├── .claude-plugin/
│   └── plugin.json                 # canonical manifest (name/version/desc/author/repo/license)
├── <name>.agent.toml               # ai-maestro-chief-of-staff.agent.toml — the role profile (REQUIRED for role-plugins)
├── agents/
│   ├── <name>-main-agent.md        # the main agent (quad-identity #4) — NOT prefixed
│   └── <prefix>*.md                # 9 subagents, all amcos- prefixed
├── skills/
│   └── <prefix>*/SKILL.md          # 27 skills (+ many *-ref / *-refa/b/c reference-only companions)
│       └── references/             # each skill has a references/ subdir; some also audit_tools/
├── commands/
│   └── <prefix>*.md                # 23 slash commands, all amcos- prefixed
├── hooks/
│   └── hooks.json                  # SessionStart / SessionEnd / UserPromptSubmit / Stop hooks
├── scripts/
│   └── <prefix>*.py + validators   # ~55 python scripts (amcos_*.py work scripts + validate_*.py CPV validators + publish.py)
├── shared/                         # shared helper assets
├── docs/                           # plugin docs
├── README.md  CHANGELOG.md  LICENSE
├── pyproject.toml  uv.lock         # python tooling (uv-managed)
├── cliff.toml  .markdownlint.json  # release-notes + lint config
├── .github/workflows/              # notify-marketplace.yml, release.yml, validate.yml
├── .githooks/pre-push   git-hooks/ # pre-push gate
└── (cache-only noise, NOT in repo): .in_use/  .orphaned_at  .claude/cache/  .DS_Store
```

**Minimum required for a valid role-plugin** (per CLAUDE.md "Two conditions" + quad-identity):
`.claude-plugin/plugin.json` + `<name>.agent.toml` (with `compatible-titles` & `compatible-clients`) + `agents/<name>-main-agent.md`. Everything else (skills/commands/hooks/scripts) is optional payload.

---

## 4. `.claude-plugin/plugin.json` (FULL, verbatim)

```json
{
  "name": "ai-maestro-chief-of-staff",
  "version": "2.12.8",
  "description": "Per-team agent management - staff planning, lifecycle, governance workflows, failure recovery. Requires AI Maestro v0.26.0+.",
  "author": {
    "name": "Emasoft",
    "email": "713559+Emasoft@users.noreply.github.com"
  },
  "repository": "https://github.com/Emasoft/ai-maestro-chief-of-staff",
  "license": "MIT"
}
```

---

## 5. `<name>.agent.toml` (FULL, verbatim) — the role-plugin profile

```toml
[agent]
name = "ai-maestro-chief-of-staff"
description = "Per-team Chief of Staff agent managing agent lifecycle, governance workflows, and failure recovery"
role = "chief-of-staff"
main_agent = "ai-maestro-chief-of-staff-main-agent"
model = "opus"
prefix = "amcos-"
compatible-titles = ["CHIEF-OF-STAFF"]
compatible-clients = ["claude-code"]

[agent.persona]
title = "Chief of Staff"
governance_title = "chief-of-staff"
scope = "per-team"
responsibilities = [
    "Agent lifecycle management (spawn, terminate, hibernate, wake)",
    "GovernanceRequest approval workflows",
    "Failure detection, recovery, and agent replacement",
    "Pre/post operation notification protocols",
    "Team resource monitoring and performance tracking",
    "Cross-team agent transfers with dual-manager approval",
]

[agent.capabilities]
agent_lifecycle = true
governance_requests = true
failure_recovery = true
team_coordination = true
resource_monitoring = true
performance_tracking = true

[agent.skills]
bundled = [
    "amcos-agent-spawning",
    "amcos-agent-termination",
    "amcos-agent-hibernation",
    "amcos-agent-coordination",
    "amcos-failure-detection",
    "amcos-recovery-execution",
    "amcos-agent-replacement",
    "amcos-emergency-handoff",
    "amcos-label-taxonomy",
    "amcos-pre-op-notification",
    "amcos-post-op-notification",
    "amcos-acknowledgment-protocol",
    "amcos-failure-notification",
    "amcos-onboarding",
    "amcos-performance-tracking",
    "amcos-permission-management",
    "amcos-plugin-management",
    "amcos-resource-monitoring",
    "amcos-memory-initialization",
    "amcos-context-management",
    "amcos-progress-tracking",
    "amcos-config-snapshot",
    "amcos-skill-management",
    "amcos-staff-planning",
    "amcos-team-coordination",
    "amcos-transfer-management",
]

[agent.hooks]
session_start = "amcos-session-start"
session_end = "amcos-session-end"
resource_check = "amcos-resource-check"
heartbeat_check = "amcos-heartbeat-check"
stop_check = "amcos-stop-check"

[agent.rules]
governance = "team-governance"

[agent.dependencies]
ai_maestro_version = ">=0.26.0"
claude_code_version = ">=2.1.69"
required_skills = ["ai-maestro-agents-management", "agent-messaging"]
```

**The two AI-Maestro-mandatory TOML fields** (what makes a plugin a *role*-plugin):
`compatible-titles = ["CHIEF-OF-STAFF"]` and `compatible-clients = ["claude-code"]`.
The `[agent]` section also carries `name`, `main_agent`, `model`, `prefix`, `role`. Optional sections seen here:
`[agent.persona]`, `[agent.capabilities]`, `[agent.skills].bundled`, `[agent.hooks]`, `[agent.rules]`, `[agent.dependencies]`.

---

## 6. `agents/<name>-main-agent.md` frontmatter (FULL, verbatim)

```yaml
---
name: ai-maestro-chief-of-staff-main-agent
description: Per-team Chief of Staff agent - manages agent lifecycle within ONE team. Requires AI Maestro v0.26.0+.
model: opus
team: ""
skills:
  - amcos-agent-spawning
  - amcos-agent-termination
  - amcos-agent-hibernation
  - amcos-agent-coordination
  - amcos-permission-management
  - amcos-failure-detection
  - amcos-recovery-execution
  - amcos-agent-replacement
  - amcos-emergency-handoff
  - amcos-performance-tracking
  - amcos-staff-planning
  - amcos-skill-management
  - amcos-resource-monitoring
  - amcos-plugin-management
  - amcos-pre-op-notification
  - amcos-post-op-notification
  - amcos-acknowledgment-protocol
  - amcos-failure-notification
  - amcos-memory-initialization
  - amcos-context-management
  - amcos-progress-tracking
  - amcos-config-snapshot
  - amcos-team-coordination
  - amcos-label-taxonomy
  - amcos-onboarding
  - amcos-transfer-management
  - ai-maestro-agents-management
---
```

- Main-agent frontmatter fields used: `name`, `description`, `model: opus`, `team: ""` (an AI-Maestro custom field, empty until assigned), and a `skills:` list that wires in every `amcos-` skill **plus** the cross-plugin skill `ai-maestro-agents-management` (from the core `ai-maestro-plugin`).
- File body is ~477 lines total (the persona/system-prompt prose follows the frontmatter).
- NO `tools:` field on the main-agent (it inherits the full tool surface). It DOES set `model: opus`.

> **Discrepancy to note vs CLAUDE.md guidance:** CLAUDE.md's plugin-distillation rule says "omit the `model:` field on agents (inherit session model)". This real role-plugin DOES pin `model: opus` on the main-agent and in `.agent.toml`. Subagents (see §8) OMIT `model:`. So in practice: main-agent + TOML pin `opus`; subagents inherit. CPV's CA-04 cache invariant (cited in the agent-type list) prefers omitting `model:` — there is a live tension here. A new role-plugin can copy COS (pin opus on main + TOML, omit on subagents) and it validates/installs fine today.

---

## 7. Skills layout

- Each skill = a directory `skills/<prefix><skill-name>/` containing `SKILL.md` + a `references/` subdir. A few skills also ship `audit_tools/` and validator scripts (`validate_skill.py`, `validate_config_snapshot.py`) plus `AUDIT_REPORT.md`/`README.md` companions.
- Skill dir name == skill frontmatter `name:` (both carry the `amcos-` prefix).
- There are TWO flavours of skill dir: the real skill (e.g. `amcos-agent-spawning`) and a reference-only companion suffixed `-ref` / `-refa` / `-refb` / `-refc` (e.g. `amcos-agent-spawning-ref`) that holds extra reference docs split out to keep the main SKILL.md within the token budget.

Sample real SKILL.md frontmatter (`skills/amcos-agent-spawning/SKILL.md`):

```yaml
---
name: amcos-agent-spawning
description: Use when creating new agents. Trigger with agent spawn requests, pre-flight validation, or new agent creation. Loaded by ai-maestro-chief-of-staff-main-agent
user-invocable: false
license: Apache-2.0
compatibility: Requires AI Maestro installed.
metadata:
  author: Emasoft
  version: 1.0.0
context: fork
agent: ai-maestro-chief-of-staff-main-agent
---
```

Skill frontmatter fields: `name`, `description`, `user-invocable: false` (these are agent-loaded, not slash-invokable), `license`, `compatibility`, `metadata.{author,version}`, `context: fork`, `agent: <main-agent name>` (pins which agent loads it).

---

## 8. Subagents (`agents/<prefix>*.md`)

9 subagents, all `amcos-` prefixed in BOTH filename and frontmatter `name`. They are the COS's worker pool:
`amcos-approval-coordinator`, `amcos-lifecycle-manager`, `amcos-performance-reporter`, `amcos-plugin-configurator`, `amcos-recovery-coordinator`, `amcos-resource-monitor`, `amcos-skill-validator`, `amcos-staff-planner`, `amcos-team-coordinator`.

Sample subagent frontmatter (`agents/amcos-team-coordinator.md`):

```yaml
---
name: amcos-team-coordinator
description: Intra-team coordination - tracks team agents, assignments, and internal coordination. Requires AI Maestro v0.26.0+.
tools:
  - Task
  - Read
  - Write
  - Bash
skills:
  - amcos-team-coordination
  - amcos-agent-coordination
---
```

Subagent frontmatter: `name` (prefixed), `description`, explicit `tools:` allowlist, and a `skills:` list referencing the plugin's own `amcos-` skills. **NO `model:` field** (subagents inherit). **NO `hooks:` field** (plugin-shipped agents cannot have hooks — Claude Code security restriction).

---

## 9. Commands (`commands/<prefix>*.md`)

23 slash commands, all `amcos-` prefixed. Sample frontmatter (`commands/amcos-broadcast-notification.md`):

```yaml
---
name: amcos-broadcast-notification
description: "Send notification to multiple agents simultaneously with filtering by role or project"
argument-hint: "--agents <names> | --role <role> | --project <project> --subject <text> --message <text> [--priority normal|high|urgent]"
allowed-tools: ["Bash", "Task"]
user-invocable: true
---
```

Command frontmatter: `name` (prefixed), `description`, `argument-hint`, `allowed-tools`, `user-invocable: true`.

---

## 10. `hooks/hooks.json` (FULL, verbatim)

```json
{
  "description": "Chief of Staff hooks - agent lifecycle management, resource monitoring, and session coordination",
  "_note": "Hook data is passed via stdin as JSON. Scripts read from stdin, not env vars.",
  "hooks": {
    "SessionStart": [
      {
        "_id": "amcos-session-start",
        "_description": "Load session memory, initialize agent tracking, check system resources",
        "hooks": [
          { "type": "command", "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_session_start.py", "timeout": 5000 }
        ]
      }
    ],
    "SessionEnd": [
      {
        "_id": "amcos-session-end",
        "_description": "Save session memory and context on exit",
        "hooks": [
          { "type": "command", "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_session_end.py", "timeout": 5000 }
        ]
      }
    ],
    "UserPromptSubmit": [
      {
        "_id": "amcos-resource-check",
        "_description": "Check system resources before processing user prompt",
        "hooks": [
          { "type": "command", "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_resource_check.py", "timeout": 5000 }
        ]
      },
      {
        "_id": "amcos-heartbeat-check",
        "_description": "Check heartbeat status of all active agents before processing",
        "hooks": [
          { "type": "command", "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_heartbeat_check.py", "timeout": 5000 }
        ]
      }
    ],
    "Stop": [
      {
        "_id": "amcos-stop-check",
        "_description": "Blocks exit until all coordination work is complete and handoffs are saved",
        "hooks": [
          { "type": "command", "command": "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_stop_check.py", "timeout": 10000 }
        ]
      }
    ]
  }
}
```

Hook conventions: events keyed at top level; each entry has `_id` (amcos- prefixed), `_description`, and a `hooks` array of `{type: "command", command: "python3 ${CLAUDE_PLUGIN_ROOT}/scripts/amcos_*.py", timeout: <ms>}`. Hook scripts read JSON from **stdin** (not env vars), per the `_note`. `${CLAUDE_PLUGIN_ROOT}` resolves to the installed plugin root.

---

## 11. Scripts (`scripts/`)

~55 python files. Two groups:
- **Work scripts** (`amcos_*.py`): `amcos_session_start.py`, `amcos_session_end.py`, `amcos_resource_check.py`, `amcos_heartbeat_check.py`, `amcos_stop_check.py`, `amcos_spawn_agent.py`, `amcos_terminate_agent.py`, `amcos_hibernate_agent.py`, `amcos_wake_agent.py`, `amcos_approval_manager.py`, `amcos_notify_agent.py`, `amcos_team_registry.py`, `amcos_memory_manager.py`, `amcos_bump_version.py`, `amcos_output_utils.py`, etc.
- **CPV / publishing scripts** (NOT amcos-prefixed — shared boilerplate): `publish.py`, `validate_*.py` (~25 validators: validate_skill.py, validate_agent.py, validate_command.py, validate_hook.py, validate_mcp.py, validate_marketplace.py, validate_security.py, …), `cpv_validation_common.py`, `lint_files.py`, `smart_exec.py`, `gitignore_filter.py`.

---

## 12. Build / repo scaffolding (present in repo, stripped from cache as noise)

- `pyproject.toml` + `uv.lock` — uv-managed python deps for the scripts.
- `cliff.toml` — git-cliff changelog config; `CHANGELOG.md`.
- `.markdownlint.json`.
- `.github/workflows/`: `notify-marketplace.yml` (triggers marketplace metadata update on release), `release.yml`, `validate.yml`.
- `.githooks/pre-push` + `git-hooks/` — pre-push gate (refuses pushes not invoked via publish.py).
- `README.md`, `LICENSE` (MIT).
- `docs/`, `shared/` payload dirs.
- Cache-only artifacts that do NOT exist in the repo: the `<version>/` wrapper dir, `.in_use/`, `.orphaned_at`, `.claude/cache/`, `.DS_Store`.

---

## 13. Blueprint to build a new role-plugin matching this (checklist)

1. Pick `<name>` (e.g. `ai-maestro-<role>` for predefined, or kebab `<custom>` for custom). Pick a `<prefix>` (e.g. `amxx-`).
2. `.claude-plugin/plugin.json` with `name = <name>`, version, description, author, repository, license.
3. `<name>.agent.toml` with `[agent]` (name=<name>, role, main_agent=`<name>-main-agent`, model, prefix=`<prefix>`, **compatible-titles**, **compatible-clients**) + optional persona/capabilities/skills/hooks/rules/dependencies.
4. `agents/<name>-main-agent.md` with frontmatter `name: <name>-main-agent` (= plugin name + `-main-agent`), description, model, optional skills list, then the persona body.
5. Each skill → `skills/<prefix><skill>/SKILL.md` (frontmatter `name: <prefix><skill>`, `user-invocable: false`, `agent: <name>-main-agent`) + `references/`.
6. Each subagent → `agents/<prefix><sub>.md` (frontmatter `name: <prefix><sub>`, `tools:`, optional `skills:`; NO model, NO hooks).
7. Each command → `commands/<prefix><cmd>.md` (frontmatter `name: <prefix><cmd>`, description, argument-hint, allowed-tools, user-invocable: true).
8. `hooks/hooks.json` with `_id: <prefix>*` entries calling `${CLAUDE_PLUGIN_ROOT}/scripts/<prefix>_*.py`.
9. **VERIFY quad-identity:** plugin.json name == folder name == .agent.toml [agent].name; AND agents/<name>-main-agent.md frontmatter name == `<name>-main-agent`. Mismatch → rejected.
