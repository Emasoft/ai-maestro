# CLI script layer + dev-browser + core-plugin deps — mapping (READ-ONLY)

## 1. Script families in scripts/ → ~/.local/bin (install-messaging.sh)

| Family | Wraps | Evidence |
|---|---|---|
| `aimaestro-agent.sh` | Agent lifecycle (create/delete/list/show/resolve/wake/hibernate/plugins) — delegates to `agent-core.sh`, `agent-helper.sh`, `agent-plugin.sh`, `agent-session.sh`, `agent-skill.sh`, `agent-commands.sh` | scripts/aimaestro-agent.sh:1-13 |
| `aimaestro-governance.sh` | Governance API (whoami/requests/request/approve/reject) | scripts/aimaestro-governance.sh:1-23 — explicit "stable CLI wrapper, plugins call THIS never HTTP API directly" |
| `aimaestro-teams.sh` | Teams API (not read in full; same wrapper pattern) | scripts/aimaestro-teams.sh (present) |
| `aimaestro-hook.sh` | Hook intermediary shim (per CLAUDE.md "Plugin Abstraction Principle" — hooks call this, not the API) | scripts/aimaestro-hook.sh (present); `ai-maestro-hook.cjs` in scripts/ |
| `amp-*.sh` (29 scripts) | Messaging (init/send/inbox/read/reply/register/fetch/delete/status/statusline/identity/name-resolve), git-repo ops (clone-repo/create-branch/create-repo/list-local-repos/project-info/project-repos/submit-pr), kanban (kanban-archive/kanban-create-task/kanban-list/kanban-move), task lifecycle (task-blocked/task-done), team-members. `amp-helper.sh` + `amp-security.sh` are shared internals. | scripts/amp-*.sh (29 files); scripts/amp-helper.sh:1955-2040 |
| `aid-*.sh` (7 scripts) | Agent Identity (init/register/token/status/auth/maestro-token) — Ed25519 identity + proof-of-possession | scripts/aid-*.sh |

**New wrappers (terminal-inject, agent-state, answer-askquestion, enqueue-command, agent-config, side-panel-control, task-lifecycle) would be added as:**
- New `aimaestro-agent.sh` subcommands (if agent-lifecycle/config-scoped) — naming convention: verb subcommand under an existing family script, delegating to a new `agent-<topic>.sh` internal module (mirrors `agent-core.sh`/`agent-plugin.sh`/`agent-session.sh`/`agent-skill.sh`/`agent-commands.sh` split).
- New `amp-<verb>-<noun>.sh` top-level scripts (if messaging/kanban/task-lifecycle-scoped) — e.g. `amp-task-blocked.sh`/`amp-task-done.sh` are the existing precedent for "task-lifecycle" naming.
- Terminal-inject / side-panel-control have no existing family precedent — MISSING (would need a new `aimaestro-session.sh` or extend `aimaestro-agent.sh`).

**Auth pattern (one script grepped in full):** `scripts/agent-helper.sh:18` exports `AIMAESTRO_API_BASE="${AIMAESTRO_API_BASE:-}"`; auth is injected via an `auth_args` array built from `AID_AUTH` env var as `-H "Authorization: Bearer $AID_AUTH"` (scripts/agent-helper.sh:184), passed to every `curl` call (scripts/agent-helper.sh:152,653,788,878; scripts/agent-core.sh:413,427,443,450). Fallback base URL is `http://localhost:23000` hardcoded when no host resolution applies (scripts/agent-helper.sh:788, :11 comment). `amp-helper.sh:367` defines `AMP_MAESTRO_URL="${AMP_MAESTRO_URL:-http://localhost:23000}"` and uses `-H "Authorization: Bearer ${api_key}"` (scripts/amp-helper.sh:1955,2006,2040) — messaging scripts authenticate with a per-agent API key (from registration), not AID_AUTH directly. `aimaestro-governance.sh:11-13` documents a THIRD auth mode: `AID_AUTH` bearer for agent callers, none needed for local owner (localhost trusted), plus `AIMAESTRO_SUDO_TOKEN` → `X-Sudo-Token` header for sudo-mode routes.

## 2. Generic "call the API" helper — EXISTS (split across 3 helper files)

No single unified helper; three parallel implementations:
- `scripts/agent-helper.sh` — `AIMAESTRO_API_BASE` env var + `auth_args` array builder (Authorization: Bearer $AID_AUTH) + curl wrapper with timeout/error handling (scripts/agent-helper.sh:18,131-184).
- `scripts/amp-helper.sh` — `AMP_MAESTRO_URL` (default localhost:23000) + API-key-based Authorization header (scripts/amp-helper.sh:367,1955-2040), sourced from `scripts/amp-security.sh` (scripts/amp-helper.sh:21).
- `scripts/aid-helper.sh` — present (not fully read); companion to the aid-*.sh family for identity/token flows.

MISSING: a single shared `aimaestro-api-helper.sh` all three families source — each family (agent/amp/aid) has its own base-URL var and its own auth-header convention (AID_AUTH bearer vs per-agent API key vs sudo token), which is a real divergence a new "generic API caller" wrapper should reconcile if added.

## 3. dev-browser — EXISTS as an installed plugin dependency, referenced in this repo only via agents/skills that consume it

- Not a script in scripts/; it is a separate marketplace plugin (`dev-browser-marketplace`) providing browser automation with **named/persistent pages** across invocations and a **sandboxed JS** script interface piped to a `dev-browser` CLI (per `.claude/agents/scenario-runner.md` description, and CLAUDE.md's "UI Scenario Tests" section: "the dev-browser CLI (sandboxed JS driving a shared headless Chromium)").
- Referenced in this repo at: `.claude/agents/screenshot-interpreter.md`, `.claude/agents/scenario-runner.md`, `.claude/agents/parallel-tester-agent.md`, `.claude/skills/scenario-step-batch/{SKILL.md,references/step-driver.js}`, `.claude/skills/scenario-region-capture/{SKILL.md,references/region-capture.js}`, `.claude/skills/run-scenarios-batch/references/procedure-details.md`.
- `tests/scenarios/SCENARIOS_TESTS_RULES.md` Rule 8 (DEV-BROWSER) is the canonical spec: mandates loading via `Skill(skill: "dev-browser:dev-browser")` first, then invoking `dev-browser --browser <name> --headless --timeout N <<'EOF' ... EOF`; documents `--browser ai-maestro-scenarios` shared named-instance convention, no `daemon start/stop` subcommand (auto-spawns on first call, `dev-browser stop` to shut down).
- MISSING in this repo: no `.mcp.json` or install script in ai-maestro itself references dev-browser — it is purely a Claude-Code-plugin-level dependency consumed by scenario-testing agents/skills, not by the ai-maestro server or CLI script layer.

## 4. Core plugin (`ai-maestro-plugin`) manifest — dependencies field MISSING

Read `~/Code/AI-MAESTRO-PLUGIN/ai-maestro-plugin/.claude-plugin/plugin.json` (v2.8.0):
```json
{
  "name": "ai-maestro-plugin",
  "description": "...", "version": "2.8.0",
  "author": {...}, "homepage": "...", "repository": "...", "license": "MIT",
  "keywords": [...]
}
```
No `dependencies` key present. Confirmed MISSING — the core plugin does not declare dev-browser or any cross-marketplace dependency.

## 5. Cross-marketplace dependency pattern — EXISTS, confirmed shape from 2 local examples

Both `~/Code/AI-MAESTRO-WEBDESIGN-AGENT/.claude-plugin/plugin.json:27-33` and `~/Code/ai-maestro-web-scenario-tester/.claude-plugin/plugin.json:19-24` declare:
```json
"dependencies": [
  { "name": "dev-browser", "marketplace": "dev-browser-marketplace" }
]
```
This is the `plugin.json` `dependencies: [{name, marketplace}]` array shape referenced in the task. The webdesign plugin.json also carries a `"cpv": {...}` block (exclude_paths, pipeline.intentional_divergence) — unrelated to dependency declaration.

**MISSING (not confirmed):** the hosting marketplace's top-level `allowCrossMarketplaceDependenciesOn` array — grepped recursively across `~/Code/` for `allowCrossMarketplaceDependenciesOn` and no hit returned before report cutoff (background grep launched, not confirmed complete/exhaustive within this pass). Not verified in ai-maestro-plugins marketplace.json or dev-browser-marketplace's own manifest. Flag as UNCONFIRMED, not asserted MISSING with full confidence.

## Notes / caveats
- `docs-*.sh`, `graph-*.sh`, `memory-*.sh` mentioned in ai-maestro's own CLAUDE.md ("scripts/ ... docs search, graph query, memory tools") are **MISSING from scripts/** in this checkout — `ls scripts/ | grep -E '^(docs|graph|memory)-'` returned zero matches. CLAUDE.md may be stale or those tools live elsewhere (not verified further — out of scope per checklist).
- Auth convergence gap: three different auth conventions across the three script families (AID_AUTH bearer / per-agent API key / sudo token) is a real architectural note but not itself EXISTS/MISSING — flagged for awareness only.
