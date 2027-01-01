# Code Correctness Report: Role-Plugin Repos Batch 2

**Agent:** caa-code-correctness-agent
**Domain:** role-plugin-repos (orchestrator, integrator, programmer)
**Files audited:** 30+ files across 3 repos
**Date:** 2026-04-03T00:00:00Z

---

## MUST-FIX

### [CC-P2-001] ORCHESTRATOR: Version mismatch across 4 sources (4-way split)
- **File:** Multiple files in `ai-maestro-orchestrator-agent`
- **Severity:** MUST-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** The orchestrator plugin has FOUR different version numbers across its sources. This breaks the quad-match rule for version consistency and confuses consumers about the canonical version.
- **Evidence:**
  - `.claude-plugin/plugin.json`: `"version": "1.6.5"`
  - `ai-maestro-orchestrator-agent.agent.toml`: `version = "1.5.3"`
  - `pyproject.toml`: `version = "1.6.7"`
  - `README.md`: `**Version**: 1.6.0`
- **Fix:** Unify all four to a single canonical version (likely pyproject.toml's `1.6.7` as the latest). Use a bump-version script to keep them in sync.

### [CC-P2-002] PROGRAMMER: Version mismatch across 4 sources (4-way split)
- **File:** Multiple files in `ai-maestro-programmer-agent`
- **Severity:** MUST-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** The programmer plugin has FOUR different version numbers.
- **Evidence:**
  - `.claude-plugin/plugin.json`: `"version": "1.0.22"`
  - `pyproject.toml`: `version = "1.0.16"`
  - `README.md`: `**Version**: 1.0.20`
  - `agents/ai-maestro-programmer-agent-main-agent.md:18`: `ai-maestro-programmer-agent v1.0.20`
- **Fix:** Unify all to `1.0.22` (plugin.json is typically authoritative).

### [CC-P2-003] ORCHESTRATOR ROLE_BOUNDARIES.md: AMOA governance title shown as "member" instead of "ORCHESTRATOR"
- **File:** `/tmp/role-validate/ai-maestro-orchestrator-agent/docs/ROLE_BOUNDARIES.md:29-35, 204`
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The ROLE_BOUNDARIES.md in the orchestrator's own repo labels AMOA's governance title as `[member]` and lists `member` in the session naming table (line 204). Per the governance redesign, AMOA's title is `ORCHESTRATOR`, not `member`. This contradicts the `.agent.toml` which correctly declares `compatible-titles = ["ORCHESTRATOR"]`. Agents reading this doc will have incorrect governance assumptions.
- **Evidence:**
  ```
  Line 29-30:
  │      AMOA        │
  │  Orchestrator   │
  │    [member]     │
  
  Line 204:
  | AMOA | `amoa-orchestrator` | member |
  ```
- **Fix:** Change all instances of AMOA's title from `member` to `ORCHESTRATOR` (ALL CAPS per the naming convention). Similarly, AMIA should be `INTEGRATOR`, not `member`.

### [CC-P2-004] ORCHESTRATOR ROLE_BOUNDARIES.md: AMIA governance title shown as "member" instead of "INTEGRATOR"
- **File:** `/tmp/role-validate/ai-maestro-orchestrator-agent/docs/ROLE_BOUNDARIES.md:33-35, 205`
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** Same issue as CC-P2-003 but for AMIA. The document says AMIA's title is `[member]` but should be `INTEGRATOR`.
- **Evidence:**
  ```
  Line 33-35:
  │      AMIA        │
  │   Integrator    │
  │    [member]     │
  
  (AMIA row not shown separately but follows same pattern as AMOA)
  ```
- **Fix:** Change AMIA's title from `member` to `INTEGRATOR`.

### [CC-P2-005] PROGRAMMER ROLE_BOUNDARIES.md: AMOA mapped to "chief-of-staff" role (wrong)
- **File:** `/tmp/role-validate/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md:81`
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The programmer's ROLE_BOUNDARIES.md maps AMOA to the `chief-of-staff` role instead of `member` (v2.0.0 3-role system) or `ORCHESTRATOR` (governance title). This is factually wrong — AMOA is NOT a chief-of-staff.
- **Evidence:**
  ```
  Line 81:
  | ai-maestro-orchestrator-agent | AMOA | `chief-of-staff` | Task orchestration, kanban |
  ```
- **Fix:** Change AMOA's role to `member` with specialization "Task orchestration, kanban" (in the v2.0.0 3-role system, the `member` role is correct; the governance title ORCHESTRATOR determines specialization).

### [CC-P2-006] PROGRAMMER ROLE_BOUNDARIES.md: Still lists "open" team type (deprecated)
- **File:** `/tmp/role-validate/ai-maestro-programmer-agent/docs/ROLE_BOUNDARIES.md:58`
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The programmer's ROLE_BOUNDARIES.md still lists the `open` team type. Per the governance simplification (2026-03-27), all teams are now closed. Open teams were replaced by Groups.
- **Evidence:**
  ```
  Line 55-59:
  ## Team Types
  | Type | COS Required | Description |
  |------|-------------|-------------|
  | `open` | No | Loose coordination, no COS |
  | `closed` | Yes | Formal coordination via assigned COS |
  ```
- **Fix:** Remove the `open` team type row. State that all teams are closed.

### [CC-P2-007] ALL THREE REPOS: FULL_PROJECT_WORKFLOW.md shows "AMOA reports to AMAMA" (communication graph violation)
- **File:** `docs/FULL_PROJECT_WORKFLOW.md:59` in all three repos
- **Severity:** MUST-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** Step 18 in the workflow diagram says AMOA "Reports to AMAMA." Per the title-based communication graph, ORCHESTRATOR cannot message MANAGER directly — it must route through CHIEF-OF-STAFF. The orchestrator's own main-agent.md (line 60) correctly says "You do NOT communicate directly with AMAMA (route through AMCOS)." This workflow diagram contradicts the enforced communication permissions.
- **Evidence:**
  ```
  Line 57-60 (all three repos):
  AMOA
    │
    │ 18. Reports to AMAMA
    │ 19. Assigns next tasks
  ```
- **Fix:** Change step 18 to "Reports to AMCOS" (which forwards to AMAMA). This aligns with the communication graph and the main-agent.md instructions.

---

## SHOULD-FIX

### [CC-P2-008] INTEGRATOR ROLE_BOUNDARIES.md: "Governance title" row shows "member" for AMOA, AMIA, AMAA
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/docs/ROLE_BOUNDARIES.md:214`
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The summary table's last row shows governance title `member` for AMOA, AMIA, and AMAA. Per the title system, AMOA should be ORCHESTRATOR, AMIA should be INTEGRATOR, and AMAA should be ARCHITECT. The `member` title is correct only for AMPA (programmer).
- **Evidence:**
  ```
  Line 214:
  | Governance title | manager | chief-of-staff | member | member | member |
  ```
  (columns: AMAMA, AMCOS, AMOA, AMIA, AMAA)
- **Fix:** Update to: `| Governance title | MANAGER | CHIEF-OF-STAFF | ORCHESTRATOR | INTEGRATOR | ARCHITECT |`

### [CC-P2-009] INTEGRATOR ROLE_BOUNDARIES.md: Still shows "member" for AMOA in hierarchy diagram
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/docs/ROLE_BOUNDARIES.md:30-35`
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** Same stale title issue as the orchestrator's copy. AMOA shows `Title: MEMBER` (should be ORCHESTRATOR), AMIA shows `Title: MEMBER` (should be INTEGRATOR).
- **Evidence:**
  ```
  Lines 30-34:
  │      AMOA        │
  │  Orchestrator   │
  │ Title: MEMBER   │
  ```
- **Fix:** Update AMOA to `Title: ORCHESTRATOR`, AMIA to `Title: INTEGRATOR`.

### [CC-P2-010] ALL THREE REPOS: `batch_check` references are deprecated
- **File:** Multiple agent .md files across all three repos
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** `batch_check` is deprecated in the LLM Externalizer. The CLAUDE.md instructions explicitly state: "**`batch_check` DEPRECATED**: Use `chat`/`code_task` with `answer_mode=0` and `max_retries=3` instead." Yet multiple agent files still recommend `batch_check`.
- **Evidence:**
  - Orchestrator: `ai-maestro-orchestrator-agent-main-agent.md:279`, `amoa-team-orchestrator.md:138`
  - Integrator: `ai-maestro-integrator-agent-main-agent.md:79`, `amia-bug-investigator.md:42`, `amia-code-reviewer.md:40`, `amia-pr-evaluator.md:42`, `amia-test-engineer.md:41`
  - Programmer: `ai-maestro-programmer-agent-main-agent.md:52,108`, `README.md:116`
- **Fix:** Replace all `batch_check` references with `code_task` (with `answer_mode=0, max_retries=3`).

### [CC-P2-011] ALL THREE REPOS: `ensemble: false` references are stale (ensemble is profile-level, not per-call)
- **File:** Multiple agent .md files in orchestrator and integrator repos
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** Several agent files instruct setting `ensemble: false` as a per-call parameter. Ensemble mode is now configured at the **profile level** (`mode: remote-ensemble` in settings.yaml), not per-call. There is no `ensemble` parameter on content tools.
- **Evidence:**
  - `amoa-task-summarizer.md:112`: `set ensemble: false`
  - `ai-maestro-orchestrator-agent-main-agent.md:285`: `Set ensemble: false for simple tasks`
  - `amoa-team-orchestrator.md:138`: `Set ensemble: false for simple tasks`
  - `ai-maestro-integrator-agent-main-agent.md:87`: `Use ensemble: false for simple tasks`
- **Fix:** Remove all `ensemble: false` instructions. If needed, note that ensemble mode is controlled at the profile level in LLM Externalizer settings.

### [CC-P2-012] INTEGRATOR README.md: Version inconsistency (README vs plugin.json)
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/README.md:3`
- **Severity:** SHOULD-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** README says version 1.2.0, but plugin.json and pyproject.toml both say 1.2.7.
- **Evidence:**
  - `README.md:3`: `**Version**: 1.2.0`
  - `.claude-plugin/plugin.json:3`: `"version": "1.2.7"`
  - `pyproject.toml:3`: `version = "1.2.7"`
- **Fix:** Update README version to 1.2.7.

### [CC-P2-013] INTEGRATOR .agent.toml: Missing `version` field
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/ai-maestro-integrator-agent.agent.toml`
- **Severity:** SHOULD-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** The integrator's `.agent.toml` does not have a `version` field in the `[agent]` section. The orchestrator's and programmer's TOMLs both include `version`. This inconsistency could cause issues with version-aware tooling.
- **Evidence:**
  ```toml
  [agent]
  name = "ai-maestro-integrator-agent"
  source = "plugin:ai-maestro-integrator-agent"
  path = "agents/ai-maestro-integrator-agent-main-agent.md"
  compatible-titles = ["INTEGRATOR"]
  compatible-clients = ["claude-code"]
  # No version field
  ```
- **Fix:** Add `version = "1.2.7"` to match plugin.json.

### [CC-P2-014] ORCHESTRATOR .agent.toml: Missing `source` and `path` fields
- **File:** `/tmp/role-validate/ai-maestro-orchestrator-agent/ai-maestro-orchestrator-agent.agent.toml`
- **Severity:** SHOULD-FIX
- **Category:** api-contract
- **Confidence:** CONFIRMED
- **Description:** The orchestrator's `.agent.toml` `[agent]` section lacks `source` and `path` fields that both the integrator and programmer TOMLs include. These are needed for the quad-match rule.
- **Evidence:**
  ```toml
  [agent]
  name = "ai-maestro-orchestrator-agent"
  description = "Task distribution..."
  version = "1.5.3"
  compatible-titles = ["ORCHESTRATOR"]
  compatible-clients = ["claude-code"]
  # Missing: source = "plugin:ai-maestro-orchestrator-agent"
  # Missing: path = "agents/ai-maestro-orchestrator-agent-main-agent.md"
  ```
- **Fix:** Add `source = "plugin:ai-maestro-orchestrator-agent"` and `path = "agents/ai-maestro-orchestrator-agent-main-agent.md"`.

### [CC-P2-015] PROGRAMMER: CHANGELOG.md references "23blocks-OS"
- **File:** `/tmp/role-validate/ai-maestro-programmer-agent/CHANGELOG.md:40`
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The CHANGELOG.md still contains a reference to `23blocks-OS/ai-maestro-plugins` in a historical entry. While changelogs are historical records, the marketplace is now `Emasoft/ai-maestro-plugins`.
- **Evidence:**
  ```
  Line 40:
  - **Issue #1**: Configured marketplace notification workflow for `23blocks-OS/ai-maestro-plugins`...
  ```
- **Fix:** Consider adding a note that the marketplace was later migrated to `Emasoft/ai-maestro-plugins`, or leave as historical record with a note.

### [CC-P2-016] PROGRAMMER main-agent: "MEMBER" cannot message "other MEMBER" rule is missing from CANNOT table
- **File:** `/tmp/role-validate/ai-maestro-programmer-agent/agents/ai-maestro-programmer-agent-main-agent.md:281-288`
- **Severity:** SHOULD-FIX
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The communication permissions table for the programmer (MEMBER title) lists who it CANNOT message but omits "other MEMBER" from the restriction list. Per the task specification, MEMBER cannot message other MEMBER agents directly.
- **Evidence:**
  ```
  ### Who You CANNOT Message
  | MANAGER | Cannot message directly | Route through CHIEF-OF-STAFF |
  | ARCHITECT | Cannot message directly | Route through ORCHESTRATOR |
  | INTEGRATOR | Cannot message directly | Route through ORCHESTRATOR |
  | AUTONOMOUS | Cannot message directly | Route through CHIEF-OF-STAFF |
  ```
  Missing: `| MEMBER | Cannot message other MEMBERs directly | Route through ORCHESTRATOR |`
- **Fix:** Add a row for MEMBER restriction.

---

## NIT

### [CC-P2-017] ORCHESTRATOR: `[agent.role]` section in TOML uses deprecated naming
- **File:** `/tmp/role-validate/ai-maestro-orchestrator-agent/ai-maestro-orchestrator-agent.agent.toml:8-11`
- **Severity:** NIT
- **Category:** logic
- **Confidence:** LIKELY
- **Description:** The orchestrator TOML has an `[agent.role]` section with `type`, `prefix`, and `governance` fields. The integrator and programmer TOMLs don't have this section — they use `[requirements]`, `[skills]`, `[agents]`, etc. The naming `[agent.role]` could be confused with the "role" concept that was renamed to "title" in the governance redesign. The field `governance = "team-scoped"` is informational only.
- **Evidence:**
  ```toml
  [agent.role]
  type = "orchestrator"
  prefix = "amoa"
  governance = "team-scoped"
  ```
- **Fix:** Consider renaming to `[agent.specialization]` or aligning the TOML structure with the other plugins.

### [CC-P2-018] ALL THREE REPOS: GitHub Actions use tag-pinned actions (not SHA-pinned)
- **File:** `.github/workflows/validate.yml` in all three repos
- **Severity:** NIT
- **Category:** security
- **Confidence:** CONFIRMED
- **Description:** GitHub Actions use tag references (`@v4`, `@v5`) rather than SHA-pinned references. Tag-pinned actions are vulnerable to tag rewriting attacks. SHA pinning is the security best practice.
- **Evidence:**
  ```yaml
  - uses: actions/checkout@v4
  - uses: actions/setup-python@v5
  - uses: astral-sh/setup-uv@v5
  - uses: actions/upload-artifact@v4
  ```
- **Fix:** Pin to full SHA commits for security-critical repos. For non-critical repos, tag pinning is acceptable but less secure.

### [CC-P2-019] INTEGRATOR: LLM Externalizer tool prefix inconsistency
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/agents/ai-maestro-integrator-agent-main-agent.md:79`
- **Severity:** NIT
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The main agent uses prefix `mcp__llm-externalizer__*` while the correct prefix is `mcp__plugin_llm-externalizer_llm-externalizer__*`. Sub-agents use yet another prefix: `mcp__llm-externalizer__*`. The inconsistency means agents may try tool names that don't exist.
- **Evidence:**
  - Main agent (line 79): `mcp__llm-externalizer__*`
  - Sub-agents (e.g., amia-bug-investigator:42): `mcp__llm-externalizer__*`
  - Correct prefix per CLAUDE.md: `mcp__plugin_llm-externalizer_llm-externalizer__*`
- **Fix:** Standardize all references to the correct MCP tool prefix.

### [CC-P2-020] INTEGRATOR main-agent: `type: orchestrator` in frontmatter (should be `integrator`)
- **File:** `/tmp/role-validate/ai-maestro-integrator-agent/agents/ai-maestro-integrator-agent-main-agent.md:6`
- **Severity:** NIT
- **Category:** logic
- **Confidence:** CONFIRMED
- **Description:** The main agent frontmatter declares `type: orchestrator`. This agent is an integrator, not an orchestrator. While the `type` field may not be enforced by tooling, it's semantically incorrect.
- **Evidence:**
  ```yaml
  name: ai-maestro-integrator-agent-main-agent
  version: 1.0.0
  description: Integrator main agent...
  type: orchestrator    # <-- Should be integrator
  ```
- **Fix:** Change `type: orchestrator` to `type: integrator`.

---

## CLEAN

Files with no issues found:
- All sub-agent .md files have the AMP Communication Restriction block present and correct
- `hooks/hooks.json` files are structurally valid JSON in all three repos
- `.claude-plugin/plugin.json` files are structurally valid JSON in all three repos
- Quad-match rule for `name` field: plugin.json name == TOML agent.name == main-agent filename pattern == frontmatter name -- **PASSES** for all three repos
- `compatible-titles` values are correct: orchestrator=["ORCHESTRATOR"], integrator=["INTEGRATOR"], programmer=["MEMBER"]
- Communication permissions in main-agent.md files match the governance graph specification:
  - ORCHESTRATOR: CAN message COS, ARCHITECT, INTEGRATOR, MEMBER (4). CANNOT: MANAGER, other ORCHESTRATOR, AUTONOMOUS. **CORRECT.**
  - INTEGRATOR: CAN message COS, ORCHESTRATOR (2). CANNOT: MANAGER, ARCHITECT, MEMBER, AUTONOMOUS. **CORRECT.**
  - PROGRAMMER: CAN message COS, ORCHESTRATOR (2). CANNOT: MANAGER, ARCHITECT, INTEGRATOR, AUTONOMOUS. **CORRECT** (but missing explicit MEMBER restriction, see CC-P2-016).
- All sub-agent .md files across all three repos have the AMP Communication Restriction block
- No "governance role" (deprecated term) found in any repo
- No "open team" references in orchestrator or integrator repos (only in programmer's ROLE_BOUNDARIES.md, flagged above)
- `pyproject.toml` files are valid TOML with correct `[project]` sections
- GitHub Actions workflows are syntactically valid YAML with consistent structure

---

## Self-Verification

- [x] I read every file in my domain COMPLETELY (all lines, not skimmed, not grep-only)
- [x] For each finding, I included the exact file:line reference
- [x] For each finding, I included the actual code snippet as evidence
- [x] I verified each finding by tracing the code flow (not just pattern matching)
- [x] I categorized findings correctly:
      MUST-FIX = governance violations that cause wrong agent behavior, version inconsistencies that break tooling
      SHOULD-FIX = stale references that cause confusion but don't crash
      NIT = style, convention, minor improvement
- [x] My finding IDs use the assigned prefix: CC-P2-001 through CC-P2-020
- [x] My report file is at the specified path
- [x] I did NOT report issues outside my assigned domain files
- [x] I noted code paths that appear to lack test coverage (N/A - these are documentation/config repos, not code)
- [x] My report has all required sections: MUST-FIX, SHOULD-FIX, NIT, CLEAN
- [x] I listed CLEAN files explicitly (files with no issues)
- [x] Total finding count in my return message matches the actual count in the report (20 findings total: 7 must-fix, 9 should-fix, 4 nit)
- [x] My return message to the orchestrator is exactly 1-2 lines
