# AI Maestro Core Plugin Skill Audit

**Date:** 2026-04-02  
**Plugin:** `/tmp/ai-maestro-plugin/` (v2.3.0)  
**Main Repo:** `~/ai-maestro/` (branch: feature/team-governance)  
**Skills Audited:** 11/11

---

## Summary

| Category | Issues Found |
|----------|-------------|
| API endpoint bugs | 3 (critical `.agent.name` nesting bug) |
| Script references | 1 (non-existent `graph-query.sh`) |
| Feature coverage gaps | 4 (groups, session control, cross-client converter, paths: frontmatter) |
| `user-invocable` field | 1 (planning skill has it under metadata) |
| Description length | 0 (all under 250 chars) |
| Stale content | 3 (open teams, role vs title) |

**Total issues: 12**

---

## 1. API Endpoint Issues

### 1a. CRITICAL: Agent API response nesting bug (team-governance)

The `GET /api/agents/{id}` endpoint returns `{ agent: { id, name, ... } }` (confirmed in `services/agents-core-service.ts:getAgentById()`). Multiple skill files use `jq -r '.name'` instead of `jq -r '.agent.name'`, which silently returns `null`.

**Affected files and lines:**

| File | Line | Bad Code | Fix |
|------|------|----------|-----|
| `skills/team-governance/SKILL.md` | 56 | `jq -r '.name'` | `jq -r '.agent.name'` |
| `skills/team-governance/references/REFERENCE.md` | 174 | `jq -r '.name'` | `jq -r '.agent.name'` |
| `skills/team-governance/references/REFERENCE.md` | 185 | `jq -r '.name'` | `jq -r '.agent.name'` |

Note: Line 238 of the REFERENCE.md correctly uses `.agent.name` -- so the file is internally inconsistent.

This is the same bug documented in CLAUDE.md under "Common Gotchas #0" -- it silently fails and agents cannot resolve names for broadcast messaging.

### 1b. No API endpoint issues in team-kanban

All kanban API endpoints (`/api/teams/{id}/tasks`, `/api/teams/{id}/kanban-config`, `/api/teams/stats`) verified as existing in the main repo. Correct.

### 1c. All health check endpoints verified

`/api/hosts/identity` (used in docs-search, graph-query) -- EXISTS.  
`/api/governance` (used in team-governance) -- EXISTS.  
`/api/agents/{id}/subconscious` (used in memory-search) -- EXISTS.

---

## 2. Script Reference Issues

### 2a. Non-existent `graph-query.sh` in memory-search

**File:** `skills/memory-search/SKILL.md`  
**Lines:** 20, 50

The skill references `graph-query.sh` as an optional companion script:
- Line 20: `Optional: docs-search.sh and graph-query.sh for combined search`
- Line 50: `graph-query.sh "<query>"`

**Problem:** No script named `graph-query.sh` exists in the main repo. The graph scripts are individual commands:
- `graph-describe.sh`
- `graph-find-callers.sh`
- `graph-find-callees.sh`
- `graph-find-path.sh`
- `graph-find-related.sh`
- `graph-find-associations.sh`
- `graph-find-by-type.sh`
- `graph-find-serializers.sh`
- `graph-index-delta.sh`

Also found in reference file:  
**File:** `skills/memory-search/references/REFERENCE.md`, line 113

**Fix:** Replace `graph-query.sh "<query>"` with `graph-describe.sh "<query>"` or remove the reference and point to the graph-query skill instead.

### 2b. All other script references verified

All scripts referenced in skills exist in either `~/ai-maestro/scripts/` or `~/ai-maestro/` (root installers):

- `aid-init.sh`, `aid-register.sh`, `aid-status.sh`, `aid-token.sh` -- all in `scripts/`
- `amp-*.sh` (10 scripts) -- all in `scripts/`
- `docs-*.sh` (8 scripts) -- all in `scripts/`
- `graph-*.sh` (10 scripts) -- all in `scripts/`
- `memory-search.sh` -- in `scripts/`
- `mcp-discover.sh` -- in `scripts/`
- `install-messaging.sh`, `install-doc-tools.sh`, `install-graph-tools.sh`, `install-memory-tools.sh` -- all in root
- `kanban-sync.py` -- exists at `~/.local/bin/` (not in repo, but skill correctly says "at `~/.local/bin/`")

---

## 3. Feature Coverage Gaps

### 3a. Groups feature not mentioned anywhere

The main repo added a full Groups API (`/api/groups/*`) replacing the removed "open teams" concept. Groups are lightweight agent collections for broadcast messaging -- no governance, no COS, no kanban.

**No skill currently covers Groups.** The `team-governance` skill would be the natural place, but it still references "open teams" instead. Options:

1. Add a Groups section to `team-governance` skill and reference
2. Create a new `groups` skill (low priority -- groups are simple CRUD)

**Affected endpoints missing from skills:**
- `GET /api/groups`
- `POST /api/groups`
- `GET /api/groups/{id}`
- `PUT /api/groups/{id}`
- `DELETE /api/groups/{id}`
- `POST /api/groups/{id}/subscribe`
- `POST /api/groups/{id}/unsubscribe`
- `POST /api/groups/{id}/notify`

### 3b. Session control APIs not documented in any skill

The main repo added session control endpoints:
- `POST /api/sessions/{name}/stop` -- Graceful stop (Ctrl+C + /exit + Enter)
- `POST /api/sessions/{name}/restart` -- Full restart (exit -> poll -> wait -> relaunch)

The `ai-maestro-agents-management` skill mentions `aimaestro-agent.sh restart` (CLI-level, does hibernate+wake), but does NOT mention the new REST API session control endpoints. These are different mechanisms:

| Mechanism | How it works | When to use |
|-----------|-------------|-------------|
| `aimaestro-agent.sh restart` (CLI) | Hibernate then wake | General restart via CLI |
| `POST /api/sessions/{name}/restart` (API) | Send /exit, poll shell, relaunch | Dashboard/programmatic restart |
| `POST /api/sessions/{name}/stop` (API) | Send /exit only | Stop without restart |

The `ai-maestro-agents-management` skill/reference should document these API endpoints.

### 3c. Cross-client element conversion not mentioned

The main repo added:
- `lib/converter/` -- Full conversion library (Claude <-> Codex, OpenCode, Cursor, Gemini, Kiro)
- `POST /api/settings/global-elements/convert-skill` -- Conversion API
- `GET /api/settings/global-elements/convert-skill?sourceClient=X&targetClient=Y` -- Capabilities query

No skill currently documents this. The `mcp-discovery` or `ai-maestro-agents-management` skills could reference it, or a new skill could be created.

### 3d. No skills use `paths:` frontmatter field

Claude Code v2.1.86 added `paths:` frontmatter for skills (file-path triggers). None of the 11 skills use this feature. This is an enhancement opportunity, not a bug -- skills like `debug-hooks` or `planning` could benefit from path-based triggering.

---

## 4. `user-invocable` Field Audit

### 4a. planning skill has `user-invocable` under `metadata:` instead of top-level

**File:** `skills/planning/SKILL.md`, lines 1-9

```yaml
---
name: planning
description: "..."
allowed-tools: "..."
metadata:
  author: "Emasoft"
  version: "2.0.0"
  user-invocable: "false"     # <-- WRONG: nested under metadata
---
```

Claude Code reads `user-invocable` as a **top-level frontmatter field**, not under `metadata`. This means the planning skill is effectively missing the field.

**Fix:** Move `user-invocable: false` to top level (same position as in the other 10 skills):

```yaml
---
name: planning
user-invocable: false
description: "..."
...
```

### 4b. All other 10 skills -- CORRECT

All other skills have `user-invocable: false` at the top level of frontmatter. Verified:
- agent-identity (line 3)
- agent-messaging (line 3)
- ai-maestro-agents-management (line 3)
- debug-hooks (line 3)
- docs-search (line 3)
- graph-query (line 3)
- mcp-discovery (line 3)
- memory-search (line 3)
- team-governance (line 3)
- team-kanban (line 3)

---

## 5. Description Length Audit

All 11 skills are under the 250-character cap:

| Skill | Length |
|-------|--------|
| agent-identity | 161 |
| agent-messaging | 160 |
| ai-maestro-agents-management | 139 |
| debug-hooks | 137 |
| docs-search | 157 |
| graph-query | 157 |
| mcp-discovery | 163 |
| memory-search | 159 |
| planning | 135 |
| team-governance | 139 |
| team-kanban | 110 |

**No issues.**

---

## 6. Stale Content

### 6a. STALE: "open teams" in team-governance

Open teams were **removed** in the governance simplification (2026-03-27, per CLAUDE.md). All teams are now closed. Groups replaced the "open, unstructured collection of agents" use case.

**Affected files:**

**`skills/team-governance/SKILL.md`:**
- Line 4 (description): `"...set COS roles..."` -- should say "set COS titles"
- Line 13: `"Manage teams, assign agents, set team types (open/closed)..."` -- remove "open/" or replace with Groups reference

**`skills/team-governance/references/REFERENCE.md`:**
- Line 50-57: "Create an Open Team" section -- **REMOVE entirely** or replace with Groups reference
- Line 95: `Replace "closed" with "open" to open a team.` -- **REMOVE**
- Line 196: `Create open team | Yes | Yes | Yes | Yes` -- **REMOVE row**
- Line 198: `Delete open team | No | No | No | Yes` -- **REMOVE row**
- Line 212: `"Joining a closed team revokes open team memberships."` -- **UPDATE**
- Line 213: `"MANAGER can belong to unlimited open and closed teams."` -- **UPDATE**
- Line 223: `"Open-world agent"` -- **UPDATE terminology**
- Line 252: `invalid_team_type | Team type must be "open" or "closed"` -- **UPDATE**

Total: 8 stale "open team" references in the REFERENCE.md.

### 6b. STALE: "roles" terminology in team-governance

The project renamed "Role" to "Title" for governance levels (per MEMORY.md, 2026-03-20). The team-governance skill still uses "roles" in several places:

**`skills/team-governance/SKILL.md`:**
- Line 4 (frontmatter description): `"set COS roles"` -> should be `"set COS titles"`
- Line 4: `"managing teams or roles"` -> should be `"managing teams or titles"`
- Line 24: `"Verify role"` -> `"Verify title"`
- Line 95: `"Verified governance role"` -> `"Verified governance title"`

**Note:** Lines 20 and 96 correctly use "title" (`MANAGER or COS title`), making the file internally inconsistent.

### 6c. NOT STALE: "Skills Explorer" / "Plugins Explorer"

No skill files use these old UI label names. Clean.

---

## 7. Additional Observations

### 7a. Restart mechanism mismatch in agents-management

**File:** `skills/ai-maestro-agents-management/references/REFERENCE.md`, line 204

States: `"Hibernate then wake. Default wait: 3s."` for the `restart` command.

The new dashboard restart mechanism (`POST /api/sessions/{id}/restart`) is fundamentally different -- it sends `/exit`, polls for shell, waits, then relaunches. The CLI and API use different approaches, and the skill only documents the CLI method.

### 7b. Reference directory naming inconsistency

Two skills use `reference/` (singular): `agent-identity`, `agent-messaging`  
Nine skills use `references/` (plural): all others

This doesn't affect functionality (Claude Code loads both) but is a style inconsistency.

### 7c. team-kanban auth headers differ from team-governance

`team-kanban/SKILL.md` line 43: `Authorization: Bearer <key>` + `X-Agent-Id: <uuid>`  
`team-governance/SKILL.md` line 39: `X-Agent-Id: <your-agent-id>` only

Both are correct for their respective endpoints, but worth noting for consistency in documentation.

---

## Priority Fix List

| Priority | Issue | Files to Fix |
|----------|-------|-------------|
| P0 | `.name` -> `.agent.name` nesting bug | team-governance SKILL.md:56, REFERENCE.md:174,185 |
| P0 | planning `user-invocable` under metadata | planning SKILL.md:8 |
| P1 | Remove "open teams" references | team-governance SKILL.md:4,13; REFERENCE.md: 8 locations |
| P1 | Fix "roles" -> "titles" terminology | team-governance SKILL.md:4,24,95 |
| P1 | Fix `graph-query.sh` reference | memory-search SKILL.md:20,50; REFERENCE.md:113 |
| P2 | Add Groups feature coverage | team-governance SKILL.md and REFERENCE.md |
| P2 | Add session control API docs | agents-management SKILL.md and REFERENCE.md |
| P3 | Document cross-client conversion | New skill or agents-management addition |
| P3 | Consider `paths:` frontmatter adoption | All 11 skills |
