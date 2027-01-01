# UI Test Scenario: Session Control (Stop/Restart/Approve)

**Date:** 2026-03-31
**Method:** Chrome browser UI
**Server:** http://localhost:23000
**Prerequisites:** At least 1 active agent with online tmux session

---

## Phase 1: Agent Status Indicators (5-state model)

| ID | Step | Expected Result |
|----|------|-----------------|
| SC001 | Navigate to http://localhost:23000 | Dashboard loads |
| SC002 | Find an active agent (green dot) in sidebar | Agent shows green status |
| SC003 | Click on the active agent | Profile panel opens |
| SC004 | Verify status indicator in profile Overview tab | Shows "Online" with green badge |
| SC005 | Check AgentBadge in sidebar shows correct state | Green dot = Active or Idle |

## Phase 2: Stop Button

| ID | Step | Expected Result |
|----|------|-----------------|
| SC006 | In agent profile Overview tab, find the Stop button (red) | Button visible with square icon |
| SC007 | Wait for agent to reach idle_prompt (waiting state) | Status changes to amber "Waiting" |
| SC008 | Click Stop button | Button should be enabled at idle_prompt |
| SC009 | Verify /exit sent to terminal | Terminal shows exit sequence |
| SC010 | Verify agent status changes to "Exited" (gray) | Badge turns gray |

## Phase 3: Restart Button

| ID | Step | Expected Result |
|----|------|-----------------|
| SC011 | After stopping, verify Restart button (orange) is visible | Button with refresh icon |
| SC012 | Wait for agent to show idle_prompt or exited state | Safe to restart |
| SC013 | Click Restart button | Restart sequence begins |
| SC014 | Verify restart cycle: /exit → poll → relaunch | Terminal shows Claude restarting |
| SC015 | Verify agent comes back online (green) | Status returns to Active/Idle |

## Phase 4: Approve Button (Permission Prompt)

| ID | Step | Expected Result |
|----|------|-----------------|
| SC016 | Send a command in agent terminal that triggers permission | Agent enters permission_prompt state |
| SC017 | Verify Approve button (green checkmark) appears | Button visible with check icon |
| SC018 | Verify AgentBadge shows orange pulse (Permission state) | Orange pulsing dot in sidebar |
| SC019 | Click Approve button | Sends 'y' to terminal |
| SC020 | Verify agent continues processing | Status returns to Active |

## Phase 5: Restart Queue After Element Change

| ID | Step | Expected Result |
|----|------|-----------------|
| SC021 | Go to Config tab in agent profile | Config tab shows elements |
| SC022 | Install or uninstall a standalone skill | Element change triggers |
| SC023 | Verify amber "waiting to restart" indicator appears | Spinner + count text |
| SC024 | Wait for agent to reach idle_prompt | Queue watches for safe state |
| SC025 | Verify agent auto-restarts | Terminal shows exit + relaunch |
| SC026 | Verify indicator disappears after restart | Queue empty |

## Phase 6: AutoContinue Toggle

| ID | Step | Expected Result |
|----|------|-----------------|
| SC027 | In Overview tab, find Auto-Continue toggle | Toggle with RefreshCw icon |
| SC028 | Toggle it ON | Switch turns emerald, saves to agent preferences |
| SC029 | Verify tooltip explains behavior | "Keep-alive: Esc + continue every 4 min idle" |
| SC030 | Toggle it OFF | Switch turns gray |
