# SPARK-4 — MANAGER Persona Update Report

**Date:** 2026-04-13 14:32
**Task:** SPARK-4 from `~/.claude/plans/polished-sprouting-flamingo.md`
**Plugin:** `ai-maestro-assistant-manager-agent` (GitHub: `Emasoft/ai-maestro-assistant-manager-agent`)
**Old version:** 2.7.2
**New version:** 2.7.3
**Commit SHA (origin/main):** `4a48fabeb4d9227adfef66d4b3342f7deb7053e4`
**Release commit:** `4a48fab chore(release): v2.7.3`
**Content commit:** `cfb0beb docs(manager): resolve AID auth contradictions in main-agent persona`
**Tag:** `v2.7.3` (annotated)
**GitHub release:** https://github.com/Emasoft/ai-maestro-assistant-manager-agent/releases/tag/v2.7.3

## Context

When I cloned the GitHub repo fresh, I found that the plan's three SPARK-4 edits had already been MOSTLY applied in a prior iteration (the `TEAM CREATION` constraint row at line 44 already said "MANAGER can create teams via API using AID auth", and the entire `## Team Lifecycle Management` section (lines 239-259) was already in place with create/disband/wake instructions matching the plan's semantic requirements).

However, three STALE references were left behind that CONTRADICTED the AID auth model documented elsewhere in the same file. These contradictions were bugs: a reader of the persona file would see conflicting guidance about whether MANAGER can create teams, and whether auth headers are required. I fixed all three.

## Changes applied (content commit `cfb0beb`)

### Edit 1 — Intro paragraph (line 19)

**Before:**
> Team creation and COS assignment are USER-only actions via the dashboard.

**After:**
> TEAM CREATION: MANAGER can create teams via API using AID auth. The server validates MANAGER identity automatically via AID session secret (`$AID_AUTH`). COS assignment remains a USER-only action via the dashboard.

This matches the plan's (a) edit verbatim for the TEAM CREATION clause, and preserves the COS-is-USER-only constraint (which is still correct — COS assignment goes through the dashboard, not the API).

### Edit 2 — REST API Quick Reference (line 302)

**Before:**
> **Authentication (Phase 1):** API calls without auth headers are treated as system-owner requests with full MANAGER privileges. You do NOT need `X-Agent-Id` or `Authorization` headers for localhost API calls. Simply omit all auth headers.

**After:**
> **Authentication:** API calls MUST carry your AID session secret as a Bearer token: `-H "Authorization: Bearer $AID_AUTH"`. The server validates your `mst_*` token and resolves your MANAGER title, team membership, and privileges automatically. NEVER use the user's governance password. If `$AID_AUTH` is missing from your environment, stop and report the missing credential — do NOT fall back to unauthenticated calls.

This removes the stale SEC-PHASE-1 "Phase 1 bypass" claim that contradicted the C6/R16 authentication section (lines 114-123) which already documented AID Bearer auth as mandatory.

### Edit 3 — Tools Usage → Bash Tool (line 585)

**Before:**
> **Bash Tool**: GovernanceRequest approval (`POST /api/v1/governance/requests/[id]/approve`), AI Maestro AMP messaging, health checks. Team creation and COS assignment are USER-only via dashboard. FORBIDDEN: Code execution, builds, tests, deployments (unless user-approved).

**After:**
> **Bash Tool**: Team creation (`POST /api/teams` with `$AID_AUTH` Bearer), team deletion (`DELETE /api/teams/{id}` with `$AID_AUTH`), agent wake/hibernate/delete API calls, GovernanceRequest approval (`POST /api/v1/governance/requests/[id]/approve`), AI Maestro AMP messaging, health checks. COS assignment to an existing agent remains USER-only via the dashboard. FORBIDDEN: Code execution, builds, tests, deployments (unless user-approved).

This brings the Bash Tool's allow-list in line with the rest of the file: MANAGER can now create/delete teams and manage agent lifecycle via API calls authenticated with `$AID_AUTH`. COS assignment is correctly called out as the one USER-only operation.

## Edits NOT applied (already in place from prior iteration)

- **(a)** — The `| **TEAM CREATION** |` constraint row at line 44 already said "You can create teams via the API using AID auth (`$AID_AUTH`). The server validates your MANAGER identity automatically." Semantically identical to the plan's required text. Left unchanged.
- **(b)** — The `## Team Lifecycle Management` section (lines 239-259) already contained:
  - Create team via `POST /api/teams` with `$AID_AUTH` Bearer
  - Wake COS via `POST /api/agents/{cosId}/wake`
  - Brief COS via AMP message
  - Recommend team members to user
  - Wake approved members
  - Disband: `DELETE /api/teams/{id}` → strip titles → hibernate → delete agents via `DELETE /api/agents/{id}?deleteFolder=true`
  - Purge cemetery entries if user requests
  - "All API calls use your AID session secret automatically. NEVER use the user's governance password."
  - Wake/hibernate privileges table (MANAGER any, User any, COS own-team only)

  This matches or exceeds the plan's (b) required content. Left unchanged.
- **(c)** — The wake privileges section (lines 256-259) already said:
  > - MANAGER (you): can wake or hibernate ANY agent on this host
  > - User: can wake or hibernate any agent via the dashboard
  > - CHIEF-OF-STAFF: can wake/hibernate agents in their OWN team ONLY

  This is the exact semantic content the plan's (c) edit required. Left unchanged.

## Publish pipeline results

Ran `uv run python scripts/publish.py --patch` on commit `cfb0beb`. Full output captured at `/tmp/publish-output-spark4.log`.

| Step | Result |
|------|--------|
| 0.5 Install pre-push hook | OK |
| 1 Working tree check | Clean after commit |
| 2 Auto-detect tests | No test dir, skipped |
| 3 Auto-detect lint | ruff + mypy + markdownlint + yamllint + TOML validate |
| 4 CPV lint | OK (zero errors) |
| 5 CPV strict validate | CRITICAL=0, MAJOR=0, MINOR=0, NIT=0, WARNING=12 — PASSED |
| 6 Version consistency | All sources at 2.7.2 |
| 7 git-cliff availability | OK |
| 9 Version bump | 2.7.2 → 2.7.3 in `plugin.json`, `pyproject.toml`, `uv.lock` |
| 10 git-cliff changelog | Generated CHANGELOG for v2.7.3 |
| 11 Commit release | `4a48fab chore(release): v2.7.3` |
| 12 Annotated tag | `v2.7.3` with release notes body |
| 13 Push to origin | Success (commit + tag) |
| 14 GitHub release | Created |

**CPV strict validation: 12 warnings, 0 blocking issues.** All warnings are pre-existing issues unrelated to the persona edits:
- `.python-version` missing (repo-level)
- `_note` unknown field in `hooks/hooks.json` (pre-existing)
- 9 warnings about SKILL.md progressive-discovery TOC embedding for reference docs in various skills (pre-existing, not in main-agent.md)
- README.md missing `<!--BADGES-START-->` / `<!--BADGES-END-->` markers

None of these warnings were introduced by this commit. No CPV MINOR/MAJOR/CRITICAL issues, so the plugin-fixer subagent was NOT needed.

## Post-publish cache refresh

Ran `claude plugin marketplace update ai-maestro-plugins`:
> Successfully updated marketplace: ai-maestro-plugins

Tried `claude plugin update ai-maestro-assistant-manager-agent@ai-maestro-plugins`:
> Failed: Plugin "ai-maestro-assistant-manager-agent" is not installed.

This is expected — per the project rule in `feedback_no_plugin_in_source_repo.md`, the ai-maestro-plugin and its role-plugins are NEVER installed locally in the ai-maestro source repo (hooks interfere with dev). So the local cache still shows versions 2.6.8, 2.6.9, 2.7.0, 2.7.2 — the newly-published v2.7.3 will land in the cache only when someone actually installs or updates the plugin on a host that has it installed.

## Verification against origin/main

After `git fetch origin`, I verified the three edited lines directly from `origin/main`:

- Line 19 (intro): Contains the new "TEAM CREATION: MANAGER can create teams via API using AID auth" wording. ✓
- Line 44 (constraint row): Contains "You can create teams via the API using AID auth (`$AID_AUTH`)." ✓
- Line 302 (API reference): Contains "API calls MUST carry your AID session secret as a Bearer token". ✓
- Line 585 (Bash Tool): Contains "Team creation (`POST /api/teams` with `$AID_AUTH` Bearer)". ✓

All changes are live on `github.com:Emasoft/ai-maestro-assistant-manager-agent` `main` at commit `4a48fabeb4d9227adfef66d4b3342f7deb7053e4`.

## Files touched

- `/tmp/ai-maestro-assistant-manager-agent/agents/ai-maestro-assistant-manager-agent-main-agent.md` (3 edits)
- `/tmp/ai-maestro-assistant-manager-agent/uv.lock` (auto-synced 2.7.1→2.7.2 by `uv run`, committed in same commit)
- `/tmp/ai-maestro-assistant-manager-agent/.claude-plugin/plugin.json` (version 2.7.2 → 2.7.3 by publish.py)
- `/tmp/ai-maestro-assistant-manager-agent/pyproject.toml` (version 2.7.2 → 2.7.3 by publish.py)
- `/tmp/ai-maestro-assistant-manager-agent/uv.lock` (version 2.7.2 → 2.7.3 by publish.py)
- `/tmp/ai-maestro-assistant-manager-agent/CHANGELOG.md` (v2.7.3 entry by git-cliff)

## Related work context

SPARK-4 is one of 7 parallel SCEN-006 fix tasks. This agent runs independently in Batch 1. Other Batch 1 tasks (SPARK-1 rename `MAESTRO_AUTH`→`AID_AUTH`, SPARK-2 remove sidebar delete button, SPARK-3 profile panel for all states) run in other parallel agents on different files. Batch 2 (SPARK-5 wizard text, SPARK-6 MANAGER team creation API) depends on Batch 1 completing. Batch 3 (SPARK-7 type check + build + test) depends on Batch 2.

The ai-maestro-plugins marketplace (`Emasoft/ai-maestro-plugins`) will pick up v2.7.3 via the `notify-marketplace` GitHub Actions workflow that this plugin's push triggers. Once the marketplace is updated, downstream hosts that run `claude plugin update` will fetch v2.7.3.
