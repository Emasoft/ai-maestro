---
number: 24
name: DeleteTeam Revert COS Regression
version: "1.1"
description: >
  The user logs in and creates a fresh test team with a COS and a regular
  MEMBER. After the team is running, the user deletes the team and verifies
  that (a) the COS agent reverts to AUTONOMOUS, (b) the COS role-plugin is
  uninstalled from the former COS agent, and (c) the MEMBER agent is also
  reverted to AUTONOMOUS. This is a dedicated regression scenario for
  BUG-002 from SCEN-005, which had ChangeTitle silently failing on the
  team-delete revert path because authContext was not propagated.
client: claude
interhosts: false
device: desktop
subsystems:
  - governance
  - teams
  - element-management-service
  - role-plugins
  - agent-registry
ui_sections:
  - Sidebar -> Agents tab -> Create new agent
  - Agent Creation Wizard (steps 1-7)
  - Sidebar -> Teams tab -> Create team
  - Agent Profile -> Overview tab -> Title Assignment Dialog
  - Sidebar -> Teams tab -> Delete Team dialog (inline password, Rule 12
    inline-sudo exception per SCENARIOS_TESTS_RULES.md)
  - Agent Profile -> Advanced tab -> Danger Zone -> Delete Agent
  - Sudo password modal (Rule 12)
data_produced:
  - 3 test agents "scen024-mgr-01", "scen024-cos-01", "scen024-mbr-01" (temporary)
  - 1 test team "scen024-team" (temporary)
  - Plugin settings.local.json modifications (temporary, restored)
  - Agent registry entries (temporary, deleted)
  - Cemetery archive entries (temporary, purged)
required_tools:
  - mcp__chrome-devtools__navigate_page
  - mcp__chrome-devtools__take_snapshot
  - mcp__chrome-devtools__take_screenshot
  - mcp__chrome-devtools__click
  - mcp__chrome-devtools__fill
  - mcp__chrome-devtools__wait_for
prerequisites:
  - AI Maestro server running at http://localhost:23000
  - Governance password set
  - Chrome browser open with DevTools accessible via CDP
  - "ai-maestro-plugins marketplace registered (remote GitHub marketplace, hosts ai-maestro-chief-of-staff role-plugin)"
  - "ai-maestro-local-roles-marketplace registered (local, per R20)"
  - 'No pre-existing agents matching "scen024-*"'
  - 'No pre-existing team named "scen024-team"'
  - "MAINTAINER role-plugin available as a picker option (per R19 — not exercised in this scenario but required for the Title Assignment Dialog to pass invariant checks)"
governance_password: "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]"
rewipe-list:
  - ~/.aimaestro/governance.json
  - ~/.aimaestro/agents/registry.json
  - ~/.aimaestro/teams/teams.json
  - ~/.aimaestro/teams/groups.json
git-fixtures: []
dir-fixtures: []
commit: TBD
author: AI Maestro Team
---

# DeleteTeam Revert COS Regression Scenario

> **Purpose:** BUG-002 in SCEN-005 was caused by `ChangeTitle` being called without
> `authContext` on the DeleteTeam revert path. Gate 0 soft-returned "authContext is
> mandatory" and the COS silently kept its title + role-plugin after the team was
> gone. PR #11 (\`p0-001-authcontext-v2\`) fixed the root cause by making authContext
> a required positional argument. This scenario locks the fix in place by exercising
> the exact failing flow: create a team with COS + MEMBER → delete the team → verify
> both revert to AUTONOMOUS and the COS role-plugin is uninstalled.
>
> **R18 standalone-title note:** Per WT-006/7#2, the MANAGER agent (created as the
> system owner) must NOT be stripped by DeleteTeam — it's a standalone title. This
> scenario verifies that the MANAGER survives the team deletion untouched.
>
> **Rule 12 Team Delete exception:** Per SCENARIOS_TESTS_RULES.md Rule 12 "Team delete
> uses an inline password — no modal", the Delete Team dialog collects the governance
> password inline and exchanges it for a sudo token before the DELETE call. Therefore
> S014 does NOT expect a second sudo modal to pop up on top of the dialog.

## Phase 0: SAFE-SETUP

#### S001: Commit current state
- **Action:** `git status` + commit any uncommitted changes
- **Goal:** Clean git state
- **Creates:** nothing
- **Modifies:** git (new commit if needed)
- **Verify:** `git status` clean. Screenshot: SCEN-024/S001-git-clean.jpg

#### S002: STATE-WIPE Checkpoint — Save configuration
- **Action:** Backup config files to `tests/scenarios/state-backups/scen024_<timestamp>/`: `~/.claude/settings.json`, `~/.claude/settings.local.json`, `~/.aimaestro/governance.json`, `~/.aimaestro/agents/registry.json`, `~/.aimaestro/teams/teams.json`, `~/.aimaestro/teams/groups.json`
- **Goal:** Pre-test config captured
- **Creates:** Backup dir
- **Modifies:** nothing
- **Verify:** Backup files hash-match. Screenshot: SCEN-024/S002-backup.jpg

#### S003: Build + server restart
- **Action:** `yarn build && pm2 restart ai-maestro`, wait 4s, `GET /api/sessions` (Rule 6 verification read)
- **Goal:** Server running latest build
- **Creates:** nothing
- **Modifies:** PM2 state
- **Verify:** 200 response. Screenshot: SCEN-024/S003-server.jpg

#### S004: Login
- **Action:** Navigate to `http://localhost:23000/`, enter `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]`, click Sign In
- **Goal:** Authenticated session
- **Creates:** Session cookie
- **Modifies:** nothing
- **Verify:** Dashboard loads. Screenshot: SCEN-024/S004-login.jpg

#### S005: Baseline screenshot
- **Action:** `take_screenshot` of full dashboard
- **Goal:** Baseline for post-test comparison
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Screenshot: SCEN-024/S005-baseline.jpg

---

## Phase 1: Create MANAGER + team with COS and MEMBER

#### S006: Create MANAGER agent `scen024-mgr-01`
- **Action:** Sidebar → + Create Agent → name `scen024-mgr-01`, client `claude`, leave title AUTONOMOUS, accept defaults, Create
- **Goal:** Agent created
- **Creates:** Agent `scen024-mgr-01`, folder, tmux session
- **Modifies:** Registry
- **Verify:** Agent in sidebar. Screenshot: SCEN-024/S006-mgr-created.jpg

#### S007: Assign MANAGER title to `scen024-mgr-01`
- **Action:** Open scen024-mgr-01 profile → click title badge → select MANAGER → enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` in the sudo modal (Rule 12 — PATCH /api/agents/[id]/title is strict) → Confirm
- **Goal:** Agent becomes MANAGER
- **Creates:** nothing
- **Modifies:** Registry (governanceTitle=manager), settings.local.json (MANAGER role-plugin installed)
- **Verify:** `GET /api/agents/<id>` (Rule 6 verification read) → `data.agent.governanceTitle === "manager"`. Sudo modal appeared once. Screenshot: SCEN-024/S007-mgr-titled.jpg

#### S008: Create agent `scen024-cos-01`
- **Action:** Sidebar → + Create Agent → name `scen024-cos-01`, client `claude`, title AUTONOMOUS, Create
- **Goal:** Second test agent created
- **Creates:** Agent `scen024-cos-01`
- **Modifies:** Registry
- **Verify:** Agent in sidebar. Screenshot: SCEN-024/S008-cos-created.jpg

#### S009: Create agent `scen024-mbr-01`
- **Action:** Sidebar → + Create Agent → name `scen024-mbr-01`, client `claude`, title AUTONOMOUS, Create
- **Goal:** Third test agent created
- **Creates:** Agent `scen024-mbr-01`
- **Modifies:** Registry
- **Verify:** Agent in sidebar. Screenshot: SCEN-024/S009-mbr-created.jpg

#### S010: Create team `scen024-team` with both agents
- **Action:** Sidebar → Teams tab → + Create Team → name `scen024-team`, add scen024-cos-01 and scen024-mbr-01 as members, Create. Team creation may prompt for inline governance password; enter `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` if so.
- **Goal:** Team exists with both agents
- **Creates:** Team `scen024-team`, teams.json entry, both agents auto-titled MEMBER
- **Modifies:** Registry (both agents → member)
- **Verify:** Team in sidebar. `GET /api/teams/<id>` (Rule 6 verification read) returns the new team with both agentIds. Screenshot: SCEN-024/S010-team-created.jpg

#### S011: Verify auto-COS exists for scen024-team
- **Action:** `GET /api/teams/<id>` + `GET /api/agents` (Rule 6 verification reads) — auto-COS is created by the Create Team pipeline when no chiefOfStaffId is provided (teams-service.ts:222-254). Auto-COS naming: `cos-<teamslug>`.
- **Goal:** Auto-COS `cos-scen024-team` exists, has `governanceTitle=chief-of-staff`, and is `team.chiefOfStaffId`.
- **Creates:** nothing
- **Modifies:** nothing (the auto-COS was created during S010 by the CreateTeam pipeline)
- **Verify:** `cos-scen024-team` exists in registry with `governanceTitle === "chief-of-staff"`. `team.chiefOfStaffId` = cos-scen024-team's id. Read `~/agents/cos-scen024-team/.claude/settings.local.json` — COS role-plugin key present and enabled. Screenshot: SCEN-024/S011-auto-cos-verified.jpg

> **Authoring-bug note (2026-04-22 run):** The original S011 asked to promote
> scen024-cos-01 to CHIEF-OF-STAFF, but the Create Team dialog in the current UI
> has NO COS picker and the CreateTeam API auto-creates `cos-<teamslug>` when no
> chiefOfStaffId is provided (see `services/teams-service.ts:222-254`). The auto-COS
> is a mandatory side-effect of team creation. The BUG-002 regression test is
> about "any COS reverts on team delete" — so the auto-COS is the valid COS under
> test. S011 was rewritten to verify the auto-COS instead of promoting
> scen024-cos-01. Filed as P1-PROP in 11th-HOUR proposals.

#### S012: Confirm initial state
- **Action:** `GET /api/agents` and `GET /api/teams/<id>` (Rule 6 verification reads); also read registry.json directly
- **Goal:** Baseline state before DeleteTeam
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** mgr=manager, auto-COS cos-scen024-team=chief-of-staff, cos-01=member, mbr=member, team.chiefOfStaffId=auto-COS-id, team.agentIds=[auto-COS, cos-01, mbr]. Screenshot: SCEN-024/S012-baseline-state.jpg

---

## Phase 2: Delete the team and verify revert

#### S013: Open the Delete Team dialog
- **Action:** Sidebar → Teams tab → click `scen024-team` → Delete team button
- **Goal:** Delete Team dialog opens
- **Creates:** nothing
- **Modifies:** UI state
- **Verify:** Dialog visible with inline governance password field (per Rule 12 Team Delete exception — no separate sudo modal). Screenshot: SCEN-024/S013-delete-dialog.jpg

#### S014: Submit team deletion (inline password — Rule 12 Team Delete exception)
- **Action:** Enter governance password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` in the dialog's inline password field. Leave "Delete Agents Too" UNCHECKED (we want the agents to revert to AUTONOMOUS, not be deleted). Click "Delete Team". Wait for the success response.
- **Goal:** Team deleted, DeleteTeam pipeline runs G03 revert on all former members. Per Rule 12 Team Delete exception, the inline password is exchanged for a sudo token before the DELETE call, so no separate sudo modal pops up.
- **Creates:** nothing
- **Modifies:** teams.json (team removed), registry (cos+mbr titles reverted to autonomous), settings.local.json on former COS (COS role-plugin uninstalled)
- **Verify:** Team not in sidebar. `GET /api/teams/<id>` (Rule 6 verification read) → 404. Screenshot: SCEN-024/S014-team-deleted.jpg

---

## Phase 3: Verify invariants after DeleteTeam

#### S015: Verify former COS (cos-scen024-team / Tatiana) reverted to AUTONOMOUS
- **Action:** `GET /api/agents/<auto-cos-id>` (Rule 6 verification read) — the auto-COS whose id was captured at S011
- **Goal:** Former COS is now AUTONOMOUS
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** `data.agent.governanceTitle === "autonomous"` OR `null`. Screenshot: SCEN-024/S015-cos-reverted.jpg

#### S016: Verify COS role-plugin uninstalled from former COS
- **Action:** Read `~/agents/cos-scen024-team/.claude/settings.local.json`
- **Goal:** No `ai-maestro-chief-of-staff` key in enabledPlugins (or set to false)
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** File content does NOT contain any `ai-maestro-chief-of-staff@...` key enabled. Screenshot: SCEN-024/S016-cos-plugin-gone.jpg

#### S017: Verify scen024-cos-01 AND scen024-mbr-01 reverted to AUTONOMOUS
- **Action:** `GET /api/agents/<cos-01-id>` and `GET /api/agents/<mbr-id>` (Rule 6 verification reads) — scen024-cos-01 was a MEMBER of the team (not the COS), scen024-mbr-01 was also a MEMBER
- **Goal:** Both former MEMBERs are AUTONOMOUS
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Both `data.agent.governanceTitle === "autonomous"` OR `null`. Screenshot: SCEN-024/S017-members-reverted.jpg

#### S018: Verify scen024-mgr-01 is STILL MANAGER (standalone title preserved)
- **Action:** `GET /api/agents/<mgr-id>` (Rule 6 verification read)
- **Goal:** MANAGER is standalone — not touched by team deletion
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** `data.agent.governanceTitle === "manager"`. Screenshot: SCEN-024/S018-mgr-preserved.jpg

#### S019: Verify team field cleared on former members (WT-009#2)
- **Action:** Check `data.agent.team` field in the responses from S015 and S017
- **Goal:** No zombie team field
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** All 3 responses (cos-scen024-team, scen024-cos-01, scen024-mbr-01) have `team === null` or the field absent. Screenshot: SCEN-024/S019-team-cleared.jpg

---

## Phase CLEANUP: Restore Original State

#### S020: Delete scen024-cos-01 via UI (Rule 12 sudo)
- **Action:** Profile → Advanced → Danger Zone → Delete Agent. Check "Also delete agent folder". Type `scen024-cos-01`. Click Delete Forever. When the sudo password modal appears (Rule 12 — DELETE /api/agents/[id] strict), enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` and Confirm.
- **Goal:** Agent removed
- **Removes:** Registry entry, ~/agents/scen024-cos-01/, tmux session
- **Verify:** Agent not in sidebar. Sudo modal appeared once. Screenshot: SCEN-024/S020-cos-deleted.jpg

#### S021: Delete scen024-mbr-01 via UI (Rule 12 sudo)
- **Action:** Same as S020 but for scen024-mbr-01. Enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` when prompted.
- **Goal:** Agent removed
- **Removes:** Registry, folder, tmux session
- **Verify:** Not in sidebar. Sudo modal appeared once. Screenshot: SCEN-024/S021-mbr-deleted.jpg

#### S021b: Delete cos-scen024-team (Tatiana, the auto-COS) via UI (Rule 12 sudo)
- **Action:** Profile → Advanced → Danger Zone → Delete Agent. Check "Also delete agent folder". Type `cos-scen024-team`. Click Delete Forever. Sudo password modal appears — enter `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]`.
- **Goal:** Auto-COS removed
- **Removes:** Registry entry, ~/agents/cos-scen024-team/, tmux session (if any)
- **Verify:** Agent not in sidebar. Sudo modal appeared once. Screenshot: SCEN-024/S021b-auto-cos-deleted.jpg

#### S022: Demote + delete scen024-mgr-01 (Rule 12 sudo x 2)
- **Action:** Open profile → title badge → AUTONOMOUS → enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` in the first sudo modal (title change strict). Then Advanced → Danger Zone → Delete Agent, enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` in the second sudo modal (delete strict), "Also delete folder", type `scen024-mgr-01`, Delete Forever.
- **Goal:** MANAGER removed (two-step because MANAGER is a standalone title, and each strict op needs a fresh sudo token per Rule 12 single-shot)
- **Removes:** Registry, folder, tmux session
- **Verify:** Not in sidebar. Two sudo modals appeared (one per strict op). Screenshot: SCEN-024/S022-mgr-deleted.jpg

#### S023: Purge cemetery entries (Rule 12 sudo x 4)
- **Action:** Settings → Cemetery → Purge each of scen024-mgr-01, scen024-cos-01, scen024-mbr-01, cos-scen024-team — enter sudo password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: b3255971-46cb-4573-8c14-faaa4b170014]` in each sudo modal (cemetery purge is strict, single-shot token per op). (Note: if hard-delete with folder skipped cemetery per R20.x, no entries will be listed — the step becomes N/A.)
- **Goal:** Cemetery clean
- **Removes:** Cemetery entries
- **Verify:** None listed. Up to four sudo modals appeared (one per entry, or 0 if hard-delete skipped cemetery). Screenshot: SCEN-024/S023-cemetery-purged.jpg

#### S024: STATE-WIPE — Restore configuration files
- **Action:** Compare current config with backups from S002. Restore settings.json / settings.local.json / governance.json if they differ. Do NOT restore registry.json / teams.json — UI delete already cleaned those.
- **Goal:** Config files match pre-test state
- **Removes:** nothing
- **Verify:** Hash comparison — all match. Screenshot: SCEN-024/S024-state-restored.jpg

#### S025: Post-test screenshot
- **Action:** `take_screenshot` of full dashboard
- **Goal:** UI identical to Phase 0 baseline
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Visual comparison with S005. Screenshot: SCEN-024/S025-post-test.jpg
