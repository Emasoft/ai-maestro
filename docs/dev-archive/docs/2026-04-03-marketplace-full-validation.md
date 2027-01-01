# AI Maestro Marketplace Full Validation Report

**Date:** 2026-04-03
**Scope:** All plugins in `Emasoft/ai-maestro-plugins` marketplace
**Method:** Pulled latest from each repo, manual structural + semantic validation

---

## Executive Summary

**8 plugins validated. 0 critical failures. 27 issues found across all plugins.**

| Category | Count |
|----------|-------|
| Version mismatches | 7 |
| Stale terminology ("governance role") | 25+ occurrences across 3 repos |
| Stale concept ("open team") | 4 occurrences in 1 repo |
| Stale org reference ("23blocks-OS") | 9 occurrences across 3 repos |
| Missing communication graph entries | 2 role-plugins |
| Missing error code in agent-messaging | 1 |

---

## Step 1: Marketplace Index

**File:** `/tmp/ai-maestro-plugins/.claude-plugin/marketplace.json`

### Plugins Listed

| # | Plugin Name | Version | Category | Scope |
|---|------------|---------|----------|-------|
| 1 | `ai-maestro-plugin` | 2.4.0 | productivity | (default) |
| 2 | `ai-maestro-assistant-manager-agent` | 2.6.7 | role-plugin | local |
| 3 | `ai-maestro-chief-of-staff` | 2.12.3 | role-plugin | local |
| 4 | `ai-maestro-architect-agent` | 2.4.2 | role-plugin | local |
| 5 | `ai-maestro-orchestrator-agent` | 1.6.5 | role-plugin | local |
| 6 | `ai-maestro-integrator-agent` | 1.2.7 | role-plugin | local |
| 7 | `ai-maestro-programmer-agent` | 1.0.22 | role-plugin | local |

### Marketplace Metadata Issues

| Issue | File | Detail |
|-------|------|--------|
| STALE ORG | marketplace.json:10 | `homepage` points to `https://github.com/23blocks-OS/ai-maestro` (should be Emasoft) |
| STALE ORG | marketplace.json:11 | `repository` points to `https://github.com/23blocks-OS/ai-maestro-plugins` (should be Emasoft) |
| STALE ORG | marketplace.json:22 | Core plugin `homepage` points to `https://github.com/23blocks-OS/ai-maestro` |

---

## Step 2: Core Plugin Validation (`ai-maestro-plugin`)

**Repo:** `Emasoft/ai-maestro-plugin`

### 2.1 Version Mismatch

| Source | Version |
|--------|---------|
| marketplace.json | **2.4.0** |
| plugin.json | **2.4.1** |

**ISSUE:** plugin.json is ahead of marketplace.json by one patch version.

### 2.2 Skills (12/12 present)

| Skill | user-invocable | Description Length |
|-------|:--------------:|:-----------------:|
| agent-identity | false | 161 chars |
| agent-messaging | false | 160 chars |
| ai-maestro-agents-management | false | 139 chars |
| debug-hooks | false | 137 chars |
| docs-search | false | 157 chars |
| graph-query | false | 157 chars |
| mcp-discovery | false | 163 chars |
| memory-search | false | 159 chars |
| network-security | false | 153 chars |
| planning | false | 135 chars |
| team-governance | false | 141 chars |
| team-kanban | false | 110 chars |

**PASS:** All 12 skills present, all `user-invocable: false`, all descriptions under 250 chars.

### 2.3 Commands (12/12 present)

amp-delete, amp-download, amp-fetch, amp-identity, amp-inbox, amp-init, amp-read, amp-register, amp-reply, amp-send, amp-status, amp-statusline

**PASS:** All 12 commands present.

### 2.4 Hooks

- `hooks/hooks.json` exists: **PASS**
- `scripts/ai-maestro-hook.cjs` exists: **PASS**

### 2.5 Communication Graph (agent-messaging skill)

**File:** `skills/agent-messaging/SKILL.md:23-31`

| Sender | Can Message (count) | Expected | Match |
|--------|-------------------|----------|:-----:|
| MANAGER | ALL (7) | 7 | PASS |
| CHIEF-OF-STAFF | ALL (7) | 7 | PASS |
| ORCHESTRATOR | COS, ARCHITECT, INTEGRATOR, MEMBER (4) | 4 | PASS |
| ARCHITECT | COS, ORCHESTRATOR (2) | 2 | PASS |
| INTEGRATOR | COS, ORCHESTRATOR (2) | 2 | PASS |
| MEMBER | COS, ORCHESTRATOR (2) | 2 | PASS |
| AUTONOMOUS | MANAGER, COS, AUTONOMOUS (3) | 3 | PASS |

**PASS:** Graph matches master specification exactly.

### 2.6 Communication Graph (team-governance REFERENCE.md)

**File:** `skills/team-governance/references/REFERENCE.md:216-224`

Same adjacency matrix as agent-messaging. **PASS.**

### 2.7 Error Code `title_communication_forbidden`

- **team-governance REFERENCE.md:260** — Present in error codes table. **PASS**
- **agent-messaging SKILL.md** — NOT present in error handling table (only lists generic errors). **ISSUE**
- **agent-messaging reference/detailed-guide.md** — NOT present (only shows `message_blocked` example). **ISSUE**

### 2.8 Stale Terminology in Core Plugin

| File | Line | Issue |
|------|------|-------|
| `skills/team-governance/references/REFERENCE.md` | 24 | "Check own governance role" (should be "governance title") |
| `skills/team-governance/references/REFERENCE.md` | 36 | "Check Your Governance Role" heading |
| `skills/team-governance/SKILL.md` | 97 | "Verified governance role via `/api/governance`" |

### 2.9 Stale Org References in Core Plugin

| File | Line | Content |
|------|------|---------|
| `.claude-plugin/plugin.json` | 10 | `homepage: https://github.com/23blocks-OS/ai-maestro` |
| `.claude-plugin/plugin.json` | 11 | `repository: https://github.com/23blocks-OS/ai-maestro-plugin` |
| `README.md` | 12 | Links to `23blocks-OS/ai-maestro-plugins` |
| `skills/team-kanban/references/github-sync.md` | 43 | Example uses `23blocks-OS/ai-maestro` |
| `skills/team-kanban/SKILL.md` | 77 | Example uses `23blocks-OS/ai-maestro` |
| `skills/ai-maestro-agents-management/references/REFERENCE.md` | 684-686 | 3 links to `23blocks-OS/ai-maestro` |

---

## Step 3: Role-Plugin Validation

### 3.1 ai-maestro-assistant-manager-agent (MANAGER)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-assistant-manager-agent` — matches
- `.agent.toml` agent.name: `ai-maestro-assistant-manager-agent` — matches
- Main agent: `agents/ai-maestro-assistant-manager-agent-main-agent.md` — exists
- Frontmatter name: `ai-maestro-assistant-manager-agent-main-agent` — matches

**Communication Permissions:** PASS — Can message ALL 7 titles. Correct for MANAGER.

**Sub-agent AMP restrictions:**
- `amama-report-generator.md` — HAS restriction. **PASS**

**Terminology Issues:**

| File | Line | Issue |
|------|------|-------|
| `.serena/memories/project_overview.md` | 4 | "Governance role: `manager`" |
| `agents/...-main-agent.md` | 47 | "GOVERNANCE ROLE: MANAGER" |
| `agents/...-main-agent.md` | 54 | "Governance Role Model (C8)" heading |
| `README.md` | 120 | "Governance Role" column header |
| `skills/amama-role-routing/references/governance-and-specializations.md` | 1,4,9,13,39,55 | 6 occurrences of "Governance Role(s)" |
| `skills/amama-role-routing/SKILL.md` | 105 | "Governance roles" |

**Open Team references (STALE — all teams are closed since 2026-03-27):**

| File | Line | Content |
|------|------|---------|
| `agents/...-main-agent.md` | 86 | "There are no open teams" — OK (states they don't exist) |
| `skills/amama-amcos-coordination/references/creating-amcos-instance.md` | 78 | "Open teams do not have a COS" — STALE |
| `skills/amama-amcos-coordination/references/creating-amcos-procedure.md` | 99 | "Open teams use ad-hoc coordination" — STALE |
| `skills/amama-amcos-coordination/references/creating-amcos-procedure.md` | 260 | "Verify team type is `closed` (open teams cannot have COS)" — STALE |

### 3.2 ai-maestro-chief-of-staff (CHIEF-OF-STAFF)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-chief-of-staff` — matches
- `.agent.toml` agent.name: `ai-maestro-chief-of-staff` — matches
- Main agent: `agents/ai-maestro-chief-of-staff-main-agent.md` — exists
- Frontmatter name: `ai-maestro-chief-of-staff-main-agent` — matches

**Communication Permissions:** PASS — Can message ALL 7 titles. Correct for COS.

**Sub-agent AMP restrictions:**
- All 9 sub-agents have AMP restriction. **PASS**

**Terminology Issues:**

| File | Line | Issue |
|------|------|-------|
| `agents/...-main-agent.md` | 97 | "governance role: manager" |
| `agents/...-main-agent.md` | 99 | "governance role: chief-of-staff" |
| `agents/...-main-agent.md` | 101 | "governance role: member" |
| `agents/...-main-agent.md` | 106 | "governance role: member" |
| `agents/...-main-agent.md` | 109-110 | "Governance Roles" heading + "Governance Role" column |
| `agents/amcos-team-coordinator.md` | 51 | "Governance Role" column |
| `docs/ROLE_BOUNDARIES.md` | 9,13,19,21,28,42,115,141 | 8 occurrences of "Governance Role(s)" |
| `docs/TEAM_REGISTRY_SPECIFICATION.md` | 169,171,173,175 | 4 occurrences of "Governance Role(s)" |

**Open Team references:** None found. **PASS**

### 3.3 ai-maestro-architect-agent (ARCHITECT)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-architect-agent` — matches
- `.agent.toml` agent.name: `ai-maestro-architect-agent` — matches
- Main agent: `agents/ai-maestro-architect-agent-main-agent.md` — exists
- Frontmatter name: `ai-maestro-architect-agent-main-agent` — matches

**Communication Permissions:** PASS
- Can message: COS, ORCHESTRATOR (2). Correct for ARCHITECT.
- Cannot message: MANAGER, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS (5). All listed. **PASS**
- Routing suggestions present for all blocked titles. **PASS**
- Subagent restriction mentioned. **PASS**

**Sub-agent AMP restrictions:**
- All 5 sub-agents have AMP restriction. **PASS**

**Terminology Issues:** None found. **PASS**

### 3.4 ai-maestro-orchestrator-agent (ORCHESTRATOR)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-orchestrator-agent` — matches
- `.agent.toml` agent.name: `ai-maestro-orchestrator-agent` — matches
- Main agent: `agents/ai-maestro-orchestrator-agent-main-agent.md` — exists
- Frontmatter name: `ai-maestro-orchestrator-agent-main-agent` — matches

**Communication Permissions:** PASS
- Can message: COS, ARCHITECT, INTEGRATOR, MEMBER (4). Correct for ORCHESTRATOR.
- Cannot message: MANAGER, ORCHESTRATOR, AUTONOMOUS (3). All listed. **PASS**
- Routing suggestions present. **PASS**
- Subagent restriction mentioned. **PASS**

**Sub-agent AMP restrictions:**
- All 5 sub-agents have AMP restriction. **PASS**

**Terminology Issues:** None found. **PASS**

### 3.5 ai-maestro-integrator-agent (INTEGRATOR)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-integrator-agent` — matches
- `.agent.toml` agent.name: `ai-maestro-integrator-agent` — matches
- Main agent: `agents/ai-maestro-integrator-agent-main-agent.md` — exists
- Frontmatter name: `ai-maestro-integrator-agent-main-agent` — matches

**Communication Permissions:** PARTIAL FAIL
- Can message: COS, ORCHESTRATOR (2). Correct for INTEGRATOR.
- Cannot message list: MANAGER, ARCHITECT, MEMBER, AUTONOMOUS (4 listed). **MISSING: INTEGRATOR→INTEGRATOR**
  - **File:** `agents/ai-maestro-integrator-agent-main-agent.md:349-352`
  - **Expected:** 5 blocked titles (MANAGER, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS)
  - **Actual:** 4 blocked titles (missing self-to-self block)

**Sub-agent AMP restrictions:**
- All 10 sub-agents have AMP restriction. **PASS**

**Terminology Issues:** None found. **PASS**

### 3.6 ai-maestro-programmer-agent (MEMBER)

**Structure:** PASS
- `.claude-plugin/plugin.json` name: `ai-maestro-programmer-agent` — matches
- `.agent.toml` agent.name: `ai-maestro-programmer-agent` — matches
- Main agent: `agents/ai-maestro-programmer-agent-main-agent.md` — exists
- Frontmatter name: `ai-maestro-programmer-agent-main-agent` — matches

**Communication Permissions:** PARTIAL FAIL
- Can message: COS, ORCHESTRATOR (2). Correct for MEMBER.
- Cannot message list: MANAGER, ARCHITECT, INTEGRATOR, AUTONOMOUS (4 listed). **MISSING: MEMBER→MEMBER**
  - **File:** `agents/ai-maestro-programmer-agent-main-agent.md:285-288`
  - **Expected:** 5 blocked titles (MANAGER, ARCHITECT, INTEGRATOR, MEMBER, AUTONOMOUS)
  - **Actual:** 4 blocked titles (missing self-to-self block)

**Sub-agent AMP restrictions:**
- No sub-agents (only main-agent). **N/A**

**Terminology Issues:**

| File | Line | Issue |
|------|------|-------|
| `CHANGELOG.md` | 40 | References `23blocks-OS/ai-maestro-plugins` |

---

## Step 4: Version Consistency Table

| Plugin | marketplace.json | plugin.json | README | Consistent? |
|--------|:----------------:|:-----------:|:------:|:-----------:|
| ai-maestro-plugin | 2.4.0 | **2.4.1** | N/A | **MISMATCH** (plugin.json ahead) |
| ai-maestro-assistant-manager-agent | 2.6.7 | 2.6.7 | 2.6.7 | PASS |
| ai-maestro-chief-of-staff | 2.12.3 | 2.12.3 | **2.12.0** | **MISMATCH** (README behind) |
| ai-maestro-architect-agent | 2.4.2 | 2.4.2 | **2.1.0** | **MISMATCH** (README behind) |
| ai-maestro-integrator-agent | 1.2.7 | 1.2.7 | **1.2.0** | **MISMATCH** (README behind) |
| ai-maestro-orchestrator-agent | 1.6.5 | 1.6.5 | **1.6.0** | **MISMATCH** (README behind) |
| ai-maestro-programmer-agent | 1.0.22 | 1.0.22 | **1.0.20** | **MISMATCH** (README behind) |

**Summary:** marketplace.json vs plugin.json are consistent for all 6 role-plugins. Core plugin has a version mismatch (marketplace says 2.4.0, plugin.json says 2.4.1). 5 of 6 role-plugins have stale README versions.

---

## Step 5: Consolidated Issue List

### Critical Issues (0)

None.

### High Priority Issues (4)

| # | Plugin | Issue | File:Line |
|---|--------|-------|-----------|
| H1 | ai-maestro-integrator-agent | Missing INTEGRATOR→INTEGRATOR in "Cannot message" table | `agents/...-main-agent.md:349-352` |
| H2 | ai-maestro-programmer-agent | Missing MEMBER→MEMBER in "Cannot message" table | `agents/...-main-agent.md:285-288` |
| H3 | ai-maestro-plugin | `title_communication_forbidden` error code missing from agent-messaging skill | `skills/agent-messaging/SKILL.md` and `skills/agent-messaging/reference/detailed-guide.md` |
| H4 | ai-maestro-plugin | Core plugin version mismatch: marketplace.json=2.4.0, plugin.json=2.4.1 | `marketplace.json:18` vs `.claude-plugin/plugin.json:5` |

### Medium Priority Issues (6)

| # | Plugin | Issue | File:Line |
|---|--------|-------|-----------|
| M1 | ai-maestro-assistant-manager-agent | 3 references to "open teams" in AMCOS coordination skills (concept removed 2026-03-27) | See Section 3.1 |
| M2 | ai-maestro-assistant-manager-agent | 12+ occurrences of "governance role" (should be "governance title") | See Section 3.1 |
| M3 | ai-maestro-chief-of-staff | 20+ occurrences of "governance role" (should be "governance title") | See Section 3.2 |
| M4 | ai-maestro-plugin | 3 occurrences of "governance role" in team-governance skill | See Section 2.8 |
| M5 | marketplace (ai-maestro-plugins) | 3 references to `23blocks-OS` in marketplace.json | `marketplace.json:10,11,22` |
| M6 | ai-maestro-plugin | 6 references to `23blocks-OS` in plugin.json, README, skill references | See Section 2.9 |

### Low Priority Issues (5)

| # | Plugin | Issue | File |
|---|--------|-------|------|
| L1 | ai-maestro-chief-of-staff | README version 2.12.0 behind plugin.json 2.12.3 | README.md |
| L2 | ai-maestro-architect-agent | README version 2.1.0 behind plugin.json 2.4.2 | README.md |
| L3 | ai-maestro-integrator-agent | README version 1.2.0 behind plugin.json 1.2.7 | README.md |
| L4 | ai-maestro-orchestrator-agent | README version 1.6.0 behind plugin.json 1.6.5 | README.md |
| L5 | ai-maestro-programmer-agent | CHANGELOG references `23blocks-OS/ai-maestro-plugins` | CHANGELOG.md:40 |

---

## Communication Graph Compliance Summary

| Plugin | Title | "Can Message" Correct | "Cannot Message" Complete | Subagent Restriction | Overall |
|--------|-------|:---------------------:|:-------------------------:|:--------------------:|:-------:|
| assistant-manager-agent | MANAGER | PASS (7/7) | N/A (unrestricted) | PASS | PASS |
| chief-of-staff | CHIEF-OF-STAFF | PASS (7/7) | N/A (unrestricted) | PASS | PASS |
| architect-agent | ARCHITECT | PASS (2/2) | PASS (5/5) | PASS | PASS |
| orchestrator-agent | ORCHESTRATOR | PASS (4/4) | PASS (3/3) | PASS | PASS |
| integrator-agent | INTEGRATOR | PASS (2/2) | **FAIL (4/5)** | PASS | **PARTIAL** |
| programmer-agent | MEMBER | PASS (2/2) | **FAIL (4/5)** | PASS | **PARTIAL** |

---

## Sub-Agent AMP Restriction Compliance

| Plugin | Sub-agents | All Restricted | Status |
|--------|:----------:|:--------------:|:------:|
| assistant-manager-agent | 1 | Yes | PASS |
| chief-of-staff | 9 | Yes | PASS |
| architect-agent | 5 | Yes | PASS |
| orchestrator-agent | 5 | Yes | PASS |
| integrator-agent | 10 | Yes | PASS |
| programmer-agent | 0 | N/A | PASS |

---

## Per-Plugin Pass/Fail Summary

| Plugin | Structure | Versions | Comm Graph | Sub-agent AMP | Terminology | Overall |
|--------|:---------:|:--------:|:----------:|:-------------:|:-----------:|:-------:|
| ai-maestro-plugin (core) | PASS | **FAIL** | PASS | N/A | **WARN** | **WARN** |
| ai-maestro-plugins (marketplace) | PASS | PASS | N/A | N/A | **WARN** | **WARN** |
| assistant-manager-agent | PASS | PASS | PASS | PASS | **FAIL** | **WARN** |
| chief-of-staff | PASS | **WARN** | PASS | PASS | **FAIL** | **WARN** |
| architect-agent | PASS | **WARN** | PASS | PASS | PASS | **WARN** |
| orchestrator-agent | PASS | **WARN** | PASS | PASS | PASS | **WARN** |
| integrator-agent | PASS | **WARN** | **FAIL** | PASS | PASS | **FAIL** |
| programmer-agent | PASS | **WARN** | **FAIL** | PASS | **WARN** | **FAIL** |

**Legend:** PASS = no issues, WARN = low/medium issues only, FAIL = high priority issues present

---

*Report generated 2026-04-03 by marketplace validation agent.*
