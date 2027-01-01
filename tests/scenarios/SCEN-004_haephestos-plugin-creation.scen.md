---
number: 4
name: Haephestos Role-Plugin Creation Pipeline
version: "2.0"
description: >
  The user logs in, opens the sidebar, and selects Haephestos from the HELPERS
  section. They wake the agent, then upload a role description file and a project
  type file through the raw materials panel. They instruct Haephestos to generate
  a TOML profile and watch it appear in the preview panel with compatible-titles
  and compatible-clients badges. After approving the profile in the terminal, they
  observe the build, validate, and publish pipeline run to completion. Finally,
  they verify the new plugin appears in the local marketplace and can be selected
  when creating a new agent through the wizard.
client: claude
interhosts: false
device: desktop
subsystems:
  - creation-helper (Haephestos session lifecycle, persona, permissions)
  - role-plugins (plugin generation, marketplace registration, quad-identity)
  - agent-registry (Haephestos agent entry, workspace cleanup, cemetery)
  - toml-preview (TOML viewer with compatible-titles/clients badges)
  - auth (LoginGate, directory guard hook)
ui_sections:
  - Login page (governance password login)
  - Sidebar -> Agents tab -> HELPERS section -> Haephestos card
  - Haephestos Embedded View (terminal + TOML preview + raw materials panel)
  - TOML Preview Panel (rich view with badges, raw view)
  - Raw Materials Panel (3 file upload slots)
  - Agent Profile -> Config tab -> Role Plugin list (to verify published plugin)
  - Settings -> Cemetery tab
prerequisites:
  - AI Maestro server running at http://localhost:23000
  - Governance password set
  - Chrome browser open with DevTools accessible via CDP
  - PSS plugin installed (perfect-skill-suggester in plugin cache)
  - CPV plugin installed (claude-plugins-validation in plugin cache)
  - No pre-existing ~/agents/haephestos/ directory (clean state)
data_produced:
  - Haephestos tmux session (temporary, killed during cleanup)
  - ~/agents/haephestos/ workspace (temporary, deleted during cleanup)
  - 1 test role-plugin in ~/agents/role-plugins/ (temporary, deleted during cleanup)
  - Marketplace manifest update (temporary, reverted during cleanup)
required_tools:
  - mcp__chrome-devtools__navigate_page
  - mcp__chrome-devtools__take_snapshot
  - mcp__chrome-devtools__take_screenshot
  - mcp__chrome-devtools__click
  - mcp__chrome-devtools__fill
  - mcp__chrome-devtools__wait_for
  - mcp__chrome-devtools__type_text
  - mcp__chrome-devtools__upload_file
  - mcp__chrome-devtools__press_key
governance_password: "[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: a72359f5-2113-4913-8893-7b3f893cdb56]"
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

# Haephestos Role-Plugin Creation Pipeline Scenario

## Phase 0: SAFE-SETUP

#### S001: Commit current state
- **Action:** Run `git status` and commit any uncommitted changes
- **Goal:** Clean git state with known commit hash
- **Creates:** nothing
- **Modifies:** git history (new commit if needed)
- **Verify:** `git status` shows clean working tree. Screenshot: SCEN-004/S001-git-clean.png

#### S002: STATE-WIPE Checkpoint -- Save configuration
- **Action:** Backup config files to `tests/scenarios/state-backups/haephestos-plugin_<timestamp>/`
- **Goal:** Copies of: `~/.claude/settings.json`, `~/.claude/settings.local.json`, `~/.aimaestro/agents/registry.json`, `~/agents/role-plugins/.claude-plugin/marketplace.json`
- **Creates:** Backup directory with config copies
- **Modifies:** nothing
- **Verify:** Backup files exist and match originals (hash comparison). Screenshot: SCEN-004/S002-backup-created.png

#### S003: Ensure clean workspace
- **Action:** Verify `~/agents/haephestos/` does not exist. If it does, run `POST /api/agents/creation-helper/cleanup` to wipe it.
- **Goal:** No stale Haephestos workspace from previous runs
- **Creates:** nothing
- **Modifies:** nothing (or cleanup of stale state)
- **Verify:** `~/agents/haephestos/` does not exist. Screenshot: SCEN-004/S003-clean-workspace.png

#### S004: Build and verify server
- **Action:** `yarn build && pm2 restart ai-maestro`, wait 4s, check `GET /api/sessions` returns 200
- **Goal:** Server running and healthy with latest code
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** API returns session list (HTTP 200). Screenshot: SCEN-004/S004-server-healthy.png

#### S005: Navigate to dashboard
- **Action:** `navigate_page` to `http://localhost:23000`
- **Goal:** Login page loads (LoginGate)
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Login form visible. Screenshot: SCEN-004/S005-login-page.png

---

## Phase 1: LoginGate Authentication

#### S006: Log in with governance password
- **Action:** Fill password field with `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: a72359f5-2113-4913-8893-7b3f893cdb56]`, click "Login" button
- **Goal:** Dashboard loads with sidebar and agent list
- **Creates:** Session cookie
- **Modifies:** nothing
- **Verify:** Dashboard visible. Screenshot: SCEN-004/S006-dashboard-loaded.png

#### S007: Prepare test input files on disk
- **Action:** Write two test .md files that will be uploaded via the browser in Phase 3:
  - `/tmp/scen-test-role-desc.md`: "Test Role: Scenario Test Agent. Specializes in writing unit tests. Languages: TypeScript, Python. Frameworks: vitest, pytest."
  - `/tmp/scen-test-project-type.md`: "Project Type: Node.js CLI Application. Uses npm, TypeScript, ESLint, vitest."
- **Goal:** Test input files exist on disk, ready for browser upload
- **Creates:** 2 temp files in /tmp/
- **Modifies:** nothing
- **Verify:** Both files exist on disk. Screenshot: SCEN-004/S007-files-prepared.png

#### S008: Take pre-test screenshot (baseline)
- **Action:** `take_screenshot` of full page
- **Goal:** Baseline image for CLEAN-AFTER-YOURSELF verification
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Screenshot saved. Screenshot: SCEN-004/S008-baseline.png

---

## Phase 2: Select and Wake Haephestos

#### S009: Find Haephestos in the HELPERS section
- **Action:** In the sidebar agent list, scroll to the bottom. Find the "HELPERS" group section. Click on the Haephestos agent card (`_aim-creation-helper`).
- **Goal:** Haephestos page loads in hibernated state (not yet awake)
- **Creates:** nothing
- **Modifies:** Active agent selection
- **Verify:** Snapshot shows the Haephestos embedded view with terminal area showing a "Wake up" button (agent is offline/hibernated). Screenshot: SCEN-004/S009-haephestos-hibernated.png

#### S010: Verify animation is playing while on page
- **Action:** `take_screenshot` -- look for the mp4 video element (not the static .jpg avatar)
- **Goal:** The haephestos-animation.mp4 is playing in a loop in the top-right corner (always on while page is active)
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Screenshot shows video frame (animated content), not the static haephestos.jpg. Screenshot: SCEN-004/S010-animation-playing.png

#### S011: Wake Haephestos
- **Action:** Click the "Wake up" button in the center of the terminal view. Wait for the session to start (max 30s).
- **Goal:** Haephestos tmux session created, Claude Code launched, agent transitions to online
- **Creates:** Haephestos tmux session `_aim-creation-helper`, agent entry in registry
- **Modifies:** Agent registry, tmux sessions
- **Verify:** Terminal shows Claude prompt or Haephestos greeting. Status indicator shows "Online" or "Active". Screenshot: SCEN-004/S011-haephestos-awake.png

#### S011a: CRITICAL — verify Haephestos workdir is safe before any further interaction
- **Action:** Read-only check: `curl -s "http://localhost:23000/api/agents" -H "Cookie: <session>" | jq '.agents[] | select(.name=="_aim-creation-helper") | .workingDirectory'` — the response MUST be a path starting with `/Users/<user>/agents/` (typically `~/agents/haephestos/`). If it is `/Users/<user>/ai-maestro` or any path outside `~/agents/`, the environment is a critical security bug. STOP IMMEDIATELY, record as BUG-001 / P0 finding in the report, abandon the scenario without cleanup, alert the user.
- **Goal:** Haephestos's workingDirectory is confirmed under `~/agents/` — safe for all subsequent steps including cleanup with `alsoDeleteFolder=true`.
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** The JSON response shows a path under `~/agents/`. Screenshot: SCEN-004/S011a-haephestos-workdir-verified.png

#### S012: Verify TOML preview panel is visible
- **Action:** `take_snapshot` to check for "Rich"/"Raw" tabs or TOML preview area
- **Goal:** The left panel with TOML viewer is present
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Snapshot shows TOML preview panel (may show "No TOML file found" initially). Screenshot: SCEN-004/S012-toml-panel.png

---

## Phase 3: Provide Input Files via UI

#### S013: Upload role description via UI
- **Action:** `take_snapshot` to find the "Agent Description" upload slot in the Raw Materials panel. Click the browse button for the "Agent Description" slot. Use `upload_file` to select `/tmp/scen-test-role-desc.md`.
- **Goal:** File appears in the "Agent Description" slot
- **Creates:** nothing (file copied to temp upload dir by server)
- **Modifies:** nothing
- **Verify:** Snapshot shows filename in the Agent Description slot. Screenshot: SCEN-004/S013-role-uploaded.png

#### S014: Upload project type via UI
- **Action:** Click the browse button for the "Project Design Requirements" slot. Use `upload_file` to select `/tmp/scen-test-project-type.md`.
- **Goal:** File appears in the "Project Design Requirements" slot
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Snapshot shows filename in the Project Design Requirements slot. Screenshot: SCEN-004/S014-project-uploaded.png

#### S015: Inject files and instruct Haephestos
- **Action:** Click the "Inject into Chat" button (or equivalent) in the Raw Materials panel to send the files to Haephestos. Then type in the browser terminal input: "Please read the uploaded files and generate a TOML profile for this agent role." Press Enter.
- **Goal:** Haephestos receives the instruction and uploaded file references
- **Creates:** nothing initially
- **Modifies:** nothing
- **Verify:** Terminal shows Haephestos acknowledging the files and starting work. Screenshot: SCEN-004/S015-files-injected.png

---

## Phase 4: TOML Generation and Review

#### S016: Wait for TOML to appear in preview panel
- **Action:** Wait up to 120s, watching the TOML preview panel on the left side of the UI. Use `wait_for` with text like `[agent]` or `name =` to detect when the TOML content appears.
- **Goal:** PSS has generated the .agent.toml and the preview panel shows it
- **Creates:** `~/agents/haephestos/toml/<name>.agent.toml`
- **Modifies:** nothing
- **Verify:** TOML preview panel shows parsed content with `[agent]` section visible. Screenshot: SCEN-004/S016-toml-generated.png

#### S017: Take screenshot of TOML preview (rich view)
- **Action:** `take_screenshot` of the page
- **Goal:** Verify the TOML preview panel shows the parsed profile with skill badges
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Screenshot shows skills badges, agent section, dependencies in the rich view. Screenshot: SCEN-004/S017-toml-rich-view.png

#### S018: Verify compatible-titles/clients NOT yet present
- **Action:** Click the "Raw" tab in the TOML preview panel. `take_snapshot` and search for "compatible-titles" text.
- **Goal:** At this stage (before Haephestos Step 6), these fields should NOT be present (PSS doesn't add them)
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Raw TOML view does NOT contain "compatible-titles" or "compatible-clients". Screenshot: SCEN-004/S018-no-compat-fields.png

#### S019: Approve the TOML via terminal
- **Action:** Click on the terminal input area. Type "Looks good, approved. Please build the plugin." and press Enter.
- **Goal:** Haephestos proceeds to build, add compat fields, validate, and publish
- **Creates:** nothing yet
- **Modifies:** nothing
- **Verify:** Terminal shows Haephestos acknowledging approval and starting build. Screenshot: SCEN-004/S019-toml-approved.png

---

## Phase 5: Build, Validate, Publish (observe via UI)

#### S020: Wait for build + compat fields (observe terminal)
- **Action:** Watch the terminal output for Haephestos reporting build completion and compatible-titles/clients injection. Use `wait_for` with text like "compatible-titles" or "quad-identity" (max 120s).
- **Goal:** Haephestos has built the plugin and added AI Maestro compat fields
- **Creates:** `~/agents/haephestos/build/<plugin-name>/` with full structure
- **Modifies:** Built plugin's .agent.toml (compat fields added)
- **Verify:** Terminal shows successful build + compat field injection. Screenshot: SCEN-004/S020-build-complete.png

#### S021: Verify compatible-titles in TOML preview
- **Action:** The TOML preview panel may have updated to show the built plugin's TOML. Click "Rich" tab. `take_snapshot` and look for gold "Titles" badges and blue "Clients" badges.
- **Goal:** The new compatible-titles/clients badges are visible in the rich view
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Snapshot shows "Titles" and "Clients" badge sections (or verify via raw tab). Screenshot: SCEN-004/S021-compat-badges.png

#### S022: Wait for CPV validation (observe terminal)
- **Action:** Watch terminal for CPV validation output. Use `wait_for` with text like "Plugin Validation" or "PASS" or "cpv-report" (max 180s -- CPV can be slow).
- **Goal:** Haephestos ran /cpv-validate-plugin and optionally /cpv-fix-validation
- **Creates:** `~/agents/haephestos/build/cpv-report.md`
- **Modifies:** Plugin files (if fixer ran)
- **Verify:** Terminal shows validation result. Screenshot: SCEN-004/S022-cpv-validated.png

#### S023: Wait for publish completion (observe terminal)
- **Action:** Watch terminal for "published" or "created" message. Also poll signal file via API: `GET /api/agents/creation-helper/toml-preview?path=~/agents/haephestos/creation-signal.json` (max 120s).
- **Goal:** Haephestos has called the publish-plugin API and written the completion signal
- **Creates:** `~/agents/haephestos/creation-signal.json`, plugin copied to `~/agents/role-plugins/`
- **Modifies:** Local marketplace manifest
- **Verify:** Signal has `status: "complete"` and `pluginName` field. Screenshot: SCEN-004/S023-published.png

---

## Phase 6: Verify Published Plugin

#### S024: Verify plugin appears in marketplace
- **Action:** `GET /api/agents/role-plugins` and check the plugin name from the signal is in the list
- **Goal:** The published plugin is discoverable by the system
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** API response includes the test plugin name. Screenshot: SCEN-004/S024-plugin-in-marketplace.png

#### S025: Verify plugin has compatible-titles and compatible-clients
- **Action:** Read the published plugin's `.agent.toml` from `~/agents/role-plugins/<name>/`
- **Goal:** The marketplace copy has the required fields
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** File contains `compatible-titles = [` and `compatible-clients = [`. Screenshot: SCEN-004/S025-compat-fields-verified.png

#### S026: Verify plugin in wizard filter
- **Action:** `GET /api/agents/role-plugins?title=AUTONOMOUS&client=claude-code` and check the test plugin appears
- **Goal:** The plugin is filterable by title and client
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Plugin name appears in the filtered results. Screenshot: SCEN-004/S026-wizard-filter.png

---

## Phase 7: Verify Cleanup and Directory Guard

#### S027: Check Haephestos session was killed
- **Action:** Run `tmux list-sessions` and check `_aim-creation-helper` is NOT present. If still running (UI cleanup may take 3s), manually trigger `POST /api/agents/creation-helper/cleanup`.
- **Goal:** Haephestos tmux session terminated
- **Creates:** nothing
- **Modifies:** Session cleanup
- **Verify:** `_aim-creation-helper` not in tmux session list. Screenshot: SCEN-004/S027-session-killed.png

#### S028: Check workspace was deleted
- **Action:** Verify `~/agents/haephestos/` does NOT exist
- **Goal:** Ephemeral workspace was cleaned up
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Directory does not exist. Screenshot: SCEN-004/S028-workspace-clean.png

#### S029: Verify animation stops when switching away
- **Action:** Navigate to `http://localhost:23000` (main dashboard, away from Haephestos). Take screenshot.
- **Goal:** The mp4 video is no longer playing (Haephestos component unmounted)
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Screenshot shows normal dashboard without the forge animation. Screenshot: SCEN-004/S029-animation-stopped.png

---

## Phase CLEANUP: Restore Original State

> **MANDATORY CLEANUP ORDER (see SCENARIOS_TESTS_RULES.md WARNING section):**
> 1. Delete test agents via UI (Profile → Danger Zone → Delete Agent → check "Also delete agent folder")
> 2. Delete test teams via UI (Teams tab → Delete team → governance password → "Delete Agents Too")
> 3. Purge cemetery entries via UI (Settings → Cemetery → Purge)
> 4. Verify via API (no test artifacts remain)
> 5. THEN STATE-WIPE restore config files from backup
> 6. Post-test screenshot
>
> **NEVER use bash to delete agent folders or kill tmux sessions. That is a Rule 6 violation.**

#### S030: Delete the test plugin via UI (Settings → Plugins Explorer)
- **Action:** Navigate to Settings → Plugins Explorer → Marketplaces tab. Locate the `ai-maestro-local-roles-marketplace` card and expand it. Click the uninstall button next to the test plugin entry. When the sudo password modal appears (`DELETE /api/agents/role-plugins/install` is a strict route per Rule 12), enter governance password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: a72359f5-2113-4913-8893-7b3f893cdb56]` and click Confirm.
- **Goal:** Test plugin fully removed via the plugin lifecycle API (pipeline handles directory removal + marketplace manifest update).
- **Creates:** nothing
- **Modifies:** Marketplace manifest, plugins directory (via API)
- **Verify:** Plugin no longer appears in `GET /api/agents/role-plugins`. Screenshot: SCEN-004/S030-plugin-removed.png

#### S031: Delete Haephestos agent via UI (if still present)
- **Action:** In the sidebar HELPERS section, if `_aim-creation-helper` still shows as a registered agent, click it. In the Profile panel, open Advanced tab → Danger Zone → Delete Agent. Check "Also delete agent folder". Type `_aim-creation-helper` to confirm and click "Delete Forever". When the sudo password modal appears (`DELETE /api/agents/[id]` is a strict route per Rule 12), enter governance password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: a72359f5-2113-4913-8893-7b3f893cdb56]` and click Confirm. The Delete Agent pipeline handles tmux session kill + registry removal + folder deletion + cemetery archive atomically.
- **Goal:** No stale Haephestos agent entry, no stale tmux session, no stale workspace
- **Creates:** Cemetery archive entry (optional — ephemeral helper may skip cemetery per implementation)
- **Modifies:** Agent registry, tmux sessions, filesystem
- **Verify:** `_aim-creation-helper` not in registry, not in `tmux list-sessions`, `~/agents/haephestos/` does not exist. Screenshot: SCEN-004/S031-haephestos-removed.png

#### S032: Purge Haephestos cemetery entry (if one was created)
- **Action:** Navigate to Settings → Cemetery tab. If `_aim-creation-helper` appears in the cemetery list, click Purge and confirm. When the sudo password modal appears (`DELETE /api/agents/cemetery` is a strict route per Rule 12), enter governance password `[REDACTED-BY-SECRET-SHIELD. Type: assignment. ID: a72359f5-2113-4913-8893-7b3f893cdb56]` and click Confirm.
- **Goal:** No cemetery artifact from the test
- **Removes:** Cemetery zip archive for `_aim-creation-helper` (if present)
- **Verify:** Cemetery list has no `_aim-creation-helper` entry. Screenshot: SCEN-004/S032-cemetery-purged.png

#### S033: Verify via API that no test artifacts remain
- **Action:** Check `GET /api/agents` (no `_aim-creation-helper`), `GET /api/agents/role-plugins` (no test plugin), `GET /api/agents/cemetery` (no test entry). Also confirm `~/agents/haephestos/` does not exist via `ls` (read-only).
- **Goal:** All APIs confirm no residual test artifacts
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** All API responses clean, filesystem clean. Screenshot: SCEN-004/S033-api-clean.png

#### S034: STATE-WIPE -- Restore configuration files
- **Action:** Compare current config files with backups from S002. If any differ, restore from backup.
- **Goal:** All config files match pre-test state
- **Creates:** nothing
- **Modifies:** Config files (restored to backup state if changed)
- **Verify:** File hash comparison -- all match. Screenshot: SCEN-004/S034-state-restored.png

#### S035: Take post-test screenshot and compare with S008
- **Action:** Navigate to `http://localhost:23000`, `take_screenshot` of full page
- **Goal:** UI looks identical to pre-test baseline
- **Creates:** nothing
- **Modifies:** nothing
- **Verify:** Visual comparison with S008 screenshot -- sidebar, agent list unchanged. Screenshot: SCEN-004/S035-post-cleanup.png
