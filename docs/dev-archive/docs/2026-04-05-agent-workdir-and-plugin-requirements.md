# Agent Working Directory & Role-Plugin Selection Requirements

**Date:** 2026-04-05
**Status:** Implemented (this session)
**Author:** Emasoft (user requirements), Claude (implementation)

---

## 1. Agent Working Directory Rules

### 1.1 Every agent MUST have a dedicated folder under `~/agents/<agent-name>/`

- The folder is auto-created by the `CreateAgent` AIO function.
- The folder name is the agent's internal name (kebab-case slug derived from persona name).
- **Name collisions**: If a folder `~/agents/<name>/` already exists and belongs to another agent, creation is rejected. The user must choose a different name.

### 1.2 Non-AUTONOMOUS agents have NO folder choice

- Agents with team titles (MEMBER, CHIEF-OF-STAFF, ARCHITECT, ORCHESTRATOR, INTEGRATOR) always get `~/agents/<name>/`.
- The wizard does NOT show a folder selection step for these agents.
- Even if the `CreateAgent` API receives a `workingDirectory` override for a team agent, it is silently overridden to `~/agents/<name>/`.

### 1.3 AUTONOMOUS and MANAGER agents get a folder choice

- The wizard shows a **folder step** with two options:
  1. **Auto-create** `~/agents/<name>/` (default, recommended)
  2. **Browse existing project folder** — a directory browser restricted to `$HOME`, showing which folders are already taken by other agents.
- Taken folders (and their parents/children) are shown grayed out with reason labels.
- Users can navigate INTO unselectable folders but cannot SELECT them.

### 1.4 Forbidden directories

- **BLOCKED_TREE** (reject exact + any child): `process.cwd()` (AI Maestro source folder), `/tmp`
- **BLOCKED_EXACT** (reject exact match only, children OK): `/`, `$HOME`, `~/Desktop`, `~/Documents`, `~/Downloads`
- Path traversal (`../../`) is neutralized via `path.resolve()` before checks.

### 1.5 No two agents may share a working directory

- **G03-OVERLAP gate**: Rejects if the candidate directory is the same as, a parent of, or a child of any existing agent's directory.
- This is enforced server-side in `CreateAgent` — even API callers cannot bypass it.

### 1.6 Agent sessions run INSIDE their dedicated folder

- The tmux session `cd`s to the agent's `workingDirectory` before launching the client CLI.
- The security prompt (if any) is answered within that folder context.
- Agents must NEVER run in the AI Maestro source code folder.

---

## 2. Role-Plugin Selection Rules

### 2.1 Two compatibility fields in `.agent.toml`

Every role-plugin has a `.agent.toml` file that declares:
- `compatible-titles`: Array of governance titles this plugin works with (e.g., `["MEMBER"]`, `["MANAGER"]`, `["MEMBER", "ARCHITECT"]`)
- `compatible-clients`: Array of AI clients this plugin works with (e.g., `["claude-code"]`, `["claude-code", "codex"]`)

These two fields are the **sole source of truth** for plugin compatibility.

### 2.2 Default plugin per title (`TITLE_PLUGIN_MAP`)

`lib/ecosystem-constants.ts` defines a default role-plugin for each governance title:

| Title | Default Plugin |
|-------|---------------|
| MANAGER | `ai-maestro-assistant-manager-agent` |
| CHIEF-OF-STAFF | `ai-maestro-chief-of-staff` |
| MEMBER | `ai-maestro-programmer-agent` |
| ORCHESTRATOR | `ai-maestro-orchestrator-agent` |
| INTEGRATOR | `ai-maestro-integrator-agent` |
| ARCHITECT | `ai-maestro-architect-agent` |

This default is used when:
- The `CreateAgent` AIO function receives no explicit `pluginName`.
- `ChangeTitle` auto-assigns a plugin (Gates 15-16).
- Any automatic plugin assignment (team join, title change, etc.).

The user can always change the plugin later via the Config tab.

### 2.3 Wizard plugin step: dynamic, skip-when-trivial

The wizard fetches compatible plugins at runtime via `GET /api/agents/role-plugins?title=X&client=Y`:

| Scenario | Compatible Count | Wizard Behavior |
|----------|-----------------|-----------------|
| 0 compatible plugins | 0 | **Skip step**, no plugin assigned |
| 1 compatible plugin (non-AUTONOMOUS) | 1 | **Skip step**, auto-assign the single match |
| 1 compatible plugin (AUTONOMOUS) | 1 + "None" = 2 choices | **Show picker** (user can choose plugin or none) |
| 2+ compatible plugins | 2+ | **Show picker** |

The "None" option is only available for AUTONOMOUS agents. All other titles require a plugin.

### 2.4 API callers can specify any compatible plugin

Scripts, skills, and agents (especially the Chief-of-Staff) can call the `CreateAgent` AIO function with an explicit `pluginName`. The function accepts it **as long as the `.agent.toml` `compatible-titles` and `compatible-clients` fields allow it**.

The API flow:
1. List compatible plugins: `GET /api/agents/role-plugins?title=MEMBER&client=codex`
2. Choose the best one for the use case
3. Call `POST /api/agents` with `pluginName: "chosen-plugin-name"`

If the chosen plugin is not compatible (wrong title or client), the AIO function rejects the request.

### 2.5 Plugin sources

Compatible plugins are discovered from **two sources**:
1. **GitHub marketplace** (`Emasoft/ai-maestro-plugins`) — the 6 predefined role-plugins
2. **Local marketplace** (`~/agents/role-plugins/` aka `ai-maestro-local-roles-marketplace`) — custom plugins created by Haephestos

Both are scanned by `getCompatiblePluginsForTitle()` in `element-management-service.ts`, which reads the `.agent.toml` from each plugin and checks `compatible-titles` and `compatible-clients`.

---

## 3. Implementation Files

| File | What it does |
|------|-------------|
| `services/element-management-service.ts` (CreateAgent G03) | Working directory enforcement: resolve, BLOCKED_TREE/EXACT, OVERLAP |
| `services/element-management-service.ts` (ChangeTitle G15-16) | Default plugin assignment from TITLE_PLUGIN_MAP |
| `services/sessions-service.ts` | Safety fallback for old code path |
| `services/teams-service.ts` | Auto-COS creation with ~/agents/cos-<team>/ |
| `components/AgentCreationWizard.tsx` | Folder step + dynamic plugin count check |
| `app/api/agents/folders/route.ts` | Directory browser API with overlap detection |
| `app/api/agents/role-plugins/route.ts` | Compatible plugin listing API |
| `lib/ecosystem-constants.ts` | TITLE_PLUGIN_MAP defaults |
