# Role-Plugin Repos Audit Report

**Date**: 2026-04-02
**Auditor**: Claude Code (Opus 4.6)
**Repos Audited**: 6 role-plugin repos under `Emasoft/`
**Source**: Fresh `git clone --depth=1` to `/tmp/role-plugin-audit/`

---

## Executive Summary

**5 of 6 repos pass the quad-match rule.** The assistant-manager-agent fails on rule 4 (main-agent filename). Two repos (chief-of-staff, orchestrator) use a non-standard `.agent.toml` schema that diverges from the other four. All 6 repos have README version mismatches with `plugin.json`. Two repos (assistant-manager-agent, chief-of-staff) have extensive stale "governance role" references that should say "governance title" per the terminology rename.

### Severity Summary

| Severity | Count | Description |
|----------|-------|-------------|
| CRITICAL | 1 | Quad-match rule violation (assistant-manager-agent) |
| HIGH | 2 | Non-standard TOML schema (chief-of-staff, orchestrator) |
| MEDIUM | 6 | README version mismatches |
| MEDIUM | 2 | Stale "governance role" terminology (31 total occurrences) |
| MEDIUM | 1 | Stale 23blocks-OS org references (assistant-manager-agent) |
| LOW | 1 | Stale `role =` field in chief-of-staff TOML |
| LOW | 2 | Missing `commands/` directory (integrator, programmer) |
| LOW | 1 | Stale "open team" references (assistant-manager-agent) |

---

## Per-Repo Details

### 1. ai-maestro-architect-agent

**Overall: PASS (minor issues)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-architect-agent`, version `2.4.2` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS |
| Quad-match rule 4 (main-agent.md) | PASS - `agents/ai-maestro-architect-agent-main-agent.md` exists, frontmatter `name: ai-maestro-architect-agent-main-agent` |
| compatible-titles | `["ARCHITECT"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | STANDARD (flat sections) |
| TOML `source` field | `"path"` |
| TOML `path` field | `"agents/ai-maestro-architect-agent-main-agent.md"` (target exists) |
| Skills | 26 skills, all have SKILL.md |
| Commands | 4 commands |
| Hooks | 1 hook script (`amaa_stop_check.py`), script exists |
| Hook scripts exist | YES |
| README version | `2.1.0` vs plugin.json `2.4.2` - **MISMATCH** |
| Stale "role" refs | 0 |
| Stale org refs | None (uses `Emasoft/`) |
| LICENSE | YES (MIT) |

**Issues:**
- README version `2.1.0` does not match plugin.json `2.4.2` (needs update)

---

### 2. ai-maestro-assistant-manager-agent

**Overall: FAIL (critical quad-match violation)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-assistant-manager-agent`, version `2.6.6` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS - `"ai-maestro-assistant-manager-agent"` |
| Quad-match rule 4 (main-agent.md) | **FAIL** |
| compatible-titles | `["MANAGER"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | STANDARD (flat sections) |
| TOML `source` field | `"path"` |
| TOML `path` field | `"agents/amama-assistant-manager-main-agent.md"` (target exists BUT wrong name) |
| Skills | 8 skills, all have SKILL.md |
| Commands | 4 commands |
| Hooks | 3 hooks (session start/end, stop check), all scripts exist |
| README version | `2.6.0` vs plugin.json `2.6.6` - **MISMATCH** |
| Stale "role" refs | **18 occurrences** across 7 files |
| Stale org refs | **References `23blocks-OS/ai-maestro` and `23blocks-OS/ai-maestro-plugins`** |
| Stale "open team" refs | **5 occurrences** across 3 files |
| LICENSE | YES (MIT) |

**Critical Issues:**

1. **QUAD-MATCH RULE 4 VIOLATION**: The main agent file is named `agents/amama-assistant-manager-main-agent.md` with frontmatter `name: amama-assistant-manager-main-agent`. The quad-match rule requires:
   - File: `agents/ai-maestro-assistant-manager-agent-main-agent.md`
   - Frontmatter: `name: ai-maestro-assistant-manager-agent-main-agent`
   
   The TOML `path` field points to the wrong-named file (`amama-assistant-manager-main-agent.md`), so the plugin technically "works" but violates the quad-match convention used by all other repos.

2. **Stale "governance role" references** (18 occurrences in 7 files):
   - `agents/amama-assistant-manager-main-agent.md` (12 occurrences) - says "governance role" and `AgentRole`
   - `README.md` (3 occurrences) - "3 governance roles" table
   - `shared/thresholds.py` (3 occurrences)
   - `shared/handoff_template.md` (1)
   - `skills/amama-role-routing/SKILL.md` (1)
   - `skills/amama-role-routing/references/governance-and-specializations.md` (12)
   - `skills/amama-role-routing/references/routing-rules.md` (2)

3. **Stale org references**: README line 5 references `23blocks-OS/ai-maestro` and `23blocks-OS/ai-maestro-plugins` instead of `Emasoft/` repos.

4. **Stale "open team" references** (5 occurrences in 3 files):
   - `agents/amama-assistant-manager-main-agent.md` (1)
   - `skills/amama-amcos-coordination/references/creating-amcos-instance.md` (2)
   - `skills/amama-amcos-coordination/references/creating-amcos-procedure.md` (2)

---

### 3. ai-maestro-chief-of-staff

**Overall: PARTIAL PASS (non-standard TOML, stale terminology)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-chief-of-staff`, version `2.12.3` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS - `"ai-maestro-chief-of-staff"` |
| Quad-match rule 4 (main-agent.md) | PASS - `agents/ai-maestro-chief-of-staff-main-agent.md` exists, frontmatter correct |
| compatible-titles | `["CHIEF-OF-STAFF"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | **NON-STANDARD** (nested sections) |
| TOML `source` field | **MISSING** |
| TOML `path` field | **MISSING** |
| Skills | 53 skills, all have SKILL.md |
| Commands | 23 commands |
| Hooks | 5 hooks (session start/end, resource check, heartbeat, stop), all scripts exist |
| README version | `2.12.0` vs plugin.json `2.12.3` - **MISMATCH** |
| Stale "role" refs | **13 occurrences** across 5 files |
| Stale org refs | None |
| LICENSE | YES (MIT) |

**Issues:**

1. **Non-standard TOML schema**: Uses nested sections (`[agent.persona]`, `[agent.capabilities]`, `[agent.skills]`, `[agent.hooks]`, `[agent.rules]`, `[agent.dependencies]`) instead of the flat convention (`[skills]`, `[agents]`, `[commands]`, etc.) used by architect, assistant-manager, integrator, and programmer repos. Missing `source`, `path`, `[requirements]`, flat `[agents]`, and flat `[commands]` sections.

2. **Stale `role = "chief-of-staff"` field** at TOML line 4 under `[agent]`. Per the terminology rename, this should be `title` or removed (since `compatible-titles` already captures this).

3. **Stale "governance role" references** (13 occurrences in 5 files):
   - `agents/ai-maestro-chief-of-staff-main-agent.md` (6)
   - `agents/amcos-team-coordinator.md` (1)
   - `docs/ROLE_BOUNDARIES.md` (8)
   - `docs/TEAM_REGISTRY_SPECIFICATION.md` (4)
   - `scripts/amcos_team_registry.py` (7)

---

### 4. ai-maestro-integrator-agent

**Overall: PASS (minor issues)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-integrator-agent`, version `1.2.7` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS |
| Quad-match rule 4 (main-agent.md) | PASS - file exists, frontmatter `name: ai-maestro-integrator-agent-main-agent` |
| compatible-titles | `["INTEGRATOR"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | STANDARD (flat sections) |
| TOML `source` field | `"plugin:ai-maestro-integrator-agent"` |
| TOML `path` field | `"agents/ai-maestro-integrator-agent-main-agent.md"` (target exists) |
| Skills | 20 skills, all have SKILL.md |
| Commands | **MISSING `commands/` directory** |
| Hooks | 3 hooks (branch protection, issue closure gate, stop), all scripts exist |
| README version | `1.2.0` vs plugin.json `1.2.7` - **MISMATCH** |
| Stale "role" refs | 0 |
| Stale org refs | None (uses `Emasoft/`) |
| LICENSE | YES (MIT) |

**Issues:**
- README version `1.2.0` does not match plugin.json `1.2.7`
- No `commands/` directory exists, but TOML lists `[commands] recommended = []` (empty, so not a functional issue)

---

### 5. ai-maestro-orchestrator-agent

**Overall: PARTIAL PASS (non-standard TOML)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-orchestrator-agent`, version `1.6.5` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS |
| Quad-match rule 4 (main-agent.md) | PASS - file exists, frontmatter `name: ai-maestro-orchestrator-agent-main-agent` |
| compatible-titles | `["ORCHESTRATOR"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | **NON-STANDARD** (severely truncated) |
| TOML `source` field | **MISSING** |
| TOML `path` field | **MISSING** |
| Skills | 21 skills, all have SKILL.md |
| Commands | 15 commands |
| Hooks | 4 hooks (stop, instruction verification, polling reminder, file tracker), all scripts exist |
| README version | `1.6.0` vs plugin.json `1.6.5` - **MISMATCH** |
| Stale "role" refs | 0 |
| Stale org refs | None |
| LICENSE | YES (MIT) |

**Issues:**

1. **Severely truncated TOML schema**: The entire `.agent.toml` is only 12 lines:
   ```toml
   [agent]
   name = "ai-maestro-orchestrator-agent"
   description = "..."
   version = "1.5.3"
   compatible-titles = ["ORCHESTRATOR"]
   compatible-clients = ["claude-code"]
   
   [agent.role]
   type = "orchestrator"
   prefix = "amoa"
   governance = "team-scoped"
   ```
   Missing: `source`, `path`, `[skills]`, `[agents]`, `[commands]`, `[rules]`, `[mcp]`, `[hooks]`, `[lsp]`, `[requirements]`. This is by far the most incomplete TOML of the 6 repos.

2. **TOML version mismatch**: TOML says `version = "1.5.3"` but plugin.json says `1.6.5` and README says `1.6.0`.

3. **`[agent.role]` section**: Uses `type = "orchestrator"` which is a non-standard section not found in any other repo.

---

### 6. ai-maestro-programmer-agent

**Overall: PASS (minor issues)**

| Check | Result |
|-------|--------|
| plugin.json exists | YES - `name: ai-maestro-programmer-agent`, version `1.0.22` |
| Quad-match rule 1 (plugin.json name) | PASS |
| Quad-match rule 2 (TOML exists) | PASS |
| Quad-match rule 3 (TOML agent.name) | PASS |
| Quad-match rule 4 (main-agent.md) | PASS - file exists, frontmatter `name: ai-maestro-programmer-agent-main-agent` |
| compatible-titles | `["MEMBER"]` - CORRECT |
| compatible-clients | `["claude-code"]` - CORRECT |
| TOML schema | STANDARD (flat sections) |
| TOML `source` field | `"plugin:ai-maestro-programmer-agent"` |
| TOML `path` field | `"agents/ai-maestro-programmer-agent-main-agent.md"` (target exists) |
| Skills | 5 skills, all have SKILL.md |
| Commands | **MISSING `commands/` directory** |
| Hooks | No hooks (empty `hooks: {}`) |
| README version | `1.0.20` vs plugin.json `1.0.22` - **MISMATCH** |
| Stale "role" refs | 0 |
| Stale org refs | None (uses `Emasoft/`) |
| LICENSE | YES (MIT) |

**Issues:**
- README version `1.0.20` does not match plugin.json `1.0.22`
- No `commands/` directory (TOML lists `[commands] recommended = []`, so not a functional issue)

---

## Cross-Repo Issues

### 1. TOML Schema Inconsistency

Three distinct TOML schemas exist across the 6 repos:

| Schema | Repos | Sections |
|--------|-------|----------|
| **Standard (flat)** | architect, assistant-manager, integrator, programmer | `[agent]`, `[requirements]`, `[skills]`, `[agents]`, `[commands]`, `[rules]`, `[mcp]`, `[hooks]`, `[lsp]` |
| **Nested (COS)** | chief-of-staff | `[agent]`, `[agent.persona]`, `[agent.capabilities]`, `[agent.skills]`, `[agent.hooks]`, `[agent.rules]`, `[agent.dependencies]` |
| **Minimal (orchestrator)** | orchestrator | `[agent]`, `[agent.role]` only |

**Recommendation**: Standardize all 6 repos to the flat schema. The chief-of-staff and orchestrator TOMLs need to be rewritten.

### 2. README Version Staleness (ALL 6 repos)

| Repo | README Version | plugin.json Version | Delta |
|------|---------------|-------------------|-------|
| architect-agent | 2.1.0 | 2.4.2 | 3 patch |
| assistant-manager-agent | 2.6.0 | 2.6.6 | 6 patch |
| chief-of-staff | 2.12.0 | 2.12.3 | 3 patch |
| integrator-agent | 1.2.0 | 1.2.7 | 7 patch |
| orchestrator-agent | 1.6.0 | 1.6.5 | 5 patch |
| programmer-agent | 1.0.20 | 1.0.22 | 2 patch |

**Root cause**: Version bumps are updating `plugin.json` but not `README.md`. Need a bump script (like `bump-version.sh` in the main repo) or a CI check.

### 3. `source` Field Inconsistency

| Repo | `source` value |
|------|---------------|
| architect-agent | `"path"` |
| assistant-manager-agent | `"path"` |
| chief-of-staff | MISSING |
| integrator-agent | `"plugin:ai-maestro-integrator-agent"` |
| orchestrator-agent | MISSING |
| programmer-agent | `"plugin:ai-maestro-programmer-agent"` |

Two different conventions (`"path"` vs `"plugin:<name>"`) and two repos missing the field entirely.

### 4. Hook Script Completeness

All referenced hook scripts exist on disk. No missing script files detected.

### 5. Skill Description Lengths

All skill descriptions (in `SKILL.md` frontmatter) are under 250 characters. No violations.

---

## Recommended Fixes (Priority Order)

### P0 - Critical
1. **assistant-manager-agent**: Rename `agents/amama-assistant-manager-main-agent.md` to `agents/ai-maestro-assistant-manager-agent-main-agent.md` and update frontmatter `name:` to `ai-maestro-assistant-manager-agent-main-agent`. Update TOML `path` field accordingly.

### P1 - High
2. **orchestrator-agent**: Rewrite `.agent.toml` to use standard flat schema with all sections (`[skills]`, `[agents]`, `[commands]`, `[rules]`, `[mcp]`, `[hooks]`, `[lsp]`, `[requirements]`). Add `source` and `path` fields. Remove `[agent.role]` section. Fix version to match plugin.json.
3. **chief-of-staff**: Rewrite `.agent.toml` to use standard flat schema. Add `source` and `path` fields. Move nested sections to flat equivalents. Remove stale `role = "chief-of-staff"` field (use `compatible-titles` instead).

### P2 - Medium
4. **assistant-manager-agent + chief-of-staff**: Replace all "governance role" with "governance title" (31 total occurrences across both repos). Replace `AgentRole` with `GovernanceTitle`.
5. **assistant-manager-agent**: Replace `23blocks-OS/ai-maestro` and `23blocks-OS/ai-maestro-plugins` with `Emasoft/ai-maestro` and `Emasoft/ai-maestro-plugins` in README.
6. **All 6 repos**: Update README version to match plugin.json version. Consider adding a `bump-version.sh` script or CI check.
7. **assistant-manager-agent**: Remove "open team" references (5 occurrences) - this concept was removed and replaced with Groups.

### P3 - Low
8. **integrator-agent + programmer-agent**: Create empty `commands/` directories if the TOML `[commands]` section is present (cosmetic consistency).
9. **All repos**: Standardize `source` field to either `"path"` or `"plugin:<name>"` (pick one convention).

---

## Appendix: File Counts Per Repo

| Repo | Skills | Commands | Agents | Hooks | Docs |
|------|--------|----------|--------|-------|------|
| architect-agent | 26 | 4 | 6 | 1 | 4 |
| assistant-manager-agent | 8 | 4 | 2 | 3 | 4 |
| chief-of-staff | 53 | 23 | 10 | 5 | 4 |
| integrator-agent | 20 | 0 | 11 | 3 | 4 |
| orchestrator-agent | 21 | 15 | 6 | 4 | 5 |
| programmer-agent | 5 | 0 | 1 | 0 | 4 |
