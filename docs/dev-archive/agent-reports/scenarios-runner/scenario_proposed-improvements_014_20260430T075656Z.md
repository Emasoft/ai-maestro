# 11th-HOUR Analysis — SCEN-014 Manager-Orchestrated Poem Translation (Mobile)

**Source report:** `reports/scenarios-runner/SCEN-014_20260430T075656Z.report.md`
**Run date:** 2026-04-30
**Run verdict:** PARTIAL (Phase 0-3 PASS, Phase 4-9 BLOCKED, Cleanup PASS)

This run surfaced 3 bugs and 4 issues. The first two bugs are P0 because they make AI Maestro essentially unusable in production scenarios (a recreated agent is permanently broken). The third bug compounds the first two. Issues are P1-P3 quality-of-life improvements.

---

## P0 Proposals (Highest Priority)

### P0-001 — Fix mobile Title Assignment Dialog: action footer below fold

- **Problem:** On 390×844 mobile viewport, the Title Assignment Dialog's "Cancel" and "Confirm" buttons are positioned at y=968, below the visible viewport. Users cannot reach them without an obscure touch-scroll inside the dialog body. This breaks **every** governance title change on mobile (initial assignment, removal, re-assignment).
- **Root cause:** The dialog's outer container is `div.fixed.inset-0.z-50.bg-gray-900.overflow-y-auto`, which sets the container height to the viewport height. The inner content (8 large radio cards for the 8 governance titles, each ~110px tall, totaling 880px) plus header/padding overflows the 844 viewport. The action footer (Cancel + Confirm buttons) is INSIDE this overflowing scroll container, so it falls below the fold. Without a visible scrollbar (mobile touch UX), the user cannot discover that scrolling is required.
- **Proposed fix:** Restructure the dialog to use a **sticky-bottom action footer**. The action buttons should be in a `position: sticky; bottom: 0` element OUTSIDE the title-list scroll area, so they're always visible regardless of content height. Pattern:
  ```jsx
  <div className="fixed inset-0 z-50 bg-gray-900 flex flex-col">
    <header className="flex-shrink-0">...</header>
    <div className="flex-1 overflow-y-auto">{titleCards}</div>
    <footer className="flex-shrink-0 sticky bottom-0 bg-gray-900 border-t">
      <button>Cancel</button> <button>Confirm</button>
    </footer>
  </div>
  ```
- **Files:** `components/agent-profile/TitleAssignmentDialog.tsx` (or wherever the dialog lives — find via `grep -r "Title Assignment" components/`).
- **Verification:** Re-run SCEN-014 S011 on 390×844 viewport; confirm Cancel/Confirm are visible without dialog scroll. Verify the same fix on tablet (1024×768) and desktop (1280×800) viewports — fix must not regress those.
- **Risk:** LOW. Sticky-footer is a well-known mobile-modal pattern, no Tailwind exotic features required.

### P0-002 — Purge stale Claude Code conversation history on agent deletion

- **Problem:** When an agent is deleted via UI with "Also delete agent folder" checked, AI Maestro removes `~/agents/<name>/` and the registry entry, but it does NOT clean up `~/.claude/projects/-Users-<user>-agents-<name>/*.jsonl`. When a future agent is created with the same name, Claude Code auto-loads this stale conversation history, AND AI Maestro's chat panel (which reads the same jsonl files) shows the prior run's transcript. This leads to misleading UI state ("Done. PDF saved at ~/sea_at_dawn_bilingual.pdf" when the file does not exist) and potential privacy leaks (old conversation transcripts persist after agent "deletion").
- **Root cause:** The `DeleteAgent` pipeline in `services/element-management-service.ts` (around line 4771) handles `alsoDeleteFolder=true` by removing `agent.workingDirectory`, but never touches the Claude Code project history directory.
- **Proposed fix:** Extend the `DeleteAgent` pipeline so when `alsoDeleteFolder=true`:
  ```typescript
  // After removing workingDirectory:
  const claudeProjectsDir = path.join(
    os.homedir(),
    '.claude/projects',
    '-' + agent.workingDirectory.replace(/\//g, '-').replace(/^-/, '')
  );
  if (fs.existsSync(claudeProjectsDir)) {
    fs.rmSync(claudeProjectsDir, { recursive: true, force: true });
    log.info({ claudeProjectsDir }, 'Purged Claude Code conversation history');
  }
  ```
  Equivalent step in Codex (`~/.codex/sessions/...`) and other clients via the per-client adapter system (`lib/client-plugin-adapters/`).
- **Files:** `services/element-management-service.ts` (DeleteAgent pipeline), `lib/client-plugin-adapters/claude.ts` (Claude-specific path), `lib/client-plugin-adapters/codex.ts`, etc.
- **Verification:** Add new SCEN that creates an agent, sends a message, deletes with `alsoDeleteFolder=true`, recreates with the same name, asserts `~/.claude/projects/-Users-USER-<name>/` does not exist AND chat panel is empty.
- **Risk:** MEDIUM. Need to be careful not to delete project history for a different agent that happens to share a working directory (though that should be a separate violation). Add a safety check that the `claudeProjectsDir` slug is the EXACT slug for `agent.workingDirectory` and not a parent path.

### P0-003 — Chat input should auto-dismiss Claude Code TUI menus before delivery

- **Problem:** When Claude Code is at a special TUI menu (Rewind, Settings, etc.), AI Maestro's chat input "sends" the message (clears the textbox, shows "Working...") but the message never reaches the underlying Claude session because the keystrokes are interpreted as menu navigation. Newly-created agents with stale jsonl files (P0-002) land at the Rewind menu on every launch, making them silently unreachable from the chat input.
- **Root cause hypothesis:** The chat-to-terminal bridge in `server.mjs` (or a service called by the `/api/sessions/[id]/chat` endpoint) uses `tmux send-keys` to forward the chat message. It doesn't first check if Claude is on a menu or send an Escape to dismiss it.
- **Proposed fix:** Before sending a chat message, the bridge should:
  1. Capture the current pane content via `tmux capture-pane -t <session> -p`
  2. Detect known TUI menu signatures (e.g., regex match on `^(Rewind|Settings|Help)\b`, or "Esc to exit" footer text)
  3. If a menu is detected, send `Escape` first, wait 200ms, re-capture, and only proceed when the prompt `❯` is visible
  4. Then send the chat message
- **Files:** Find the chat-to-terminal bridge — likely `server.mjs` near the `/api/sessions/[id]/chat` POST handler, OR a service called from `services/sessions-service.ts`. Search for `tmux send-keys` to locate.
- **Verification:** Add a SCEN-014 sub-scenario where an agent is launched into the Rewind menu (artificially, by pre-seeding a jsonl), then the user sends a chat message — assert that (a) Rewind menu is dismissed within 1s, (b) the message reaches Claude.
- **Risk:** MEDIUM. Detection regex must not false-positive on regular Claude output that happens to contain "Esc to exit" in a code block. Better: detect by absence of `❯` prompt + presence of a known menu header.
- **Dependencies:** Helps mitigate P0-002 even before the jsonl-cleanup fix lands; both fixes complement each other.

---

## P1 Proposals (High Priority — Quality)

### P1-001 — Help dialog should not auto-reopen during wizard

- **Problem:** The "AI Maestro Help — Ask anything or browse tutorials" dialog auto-opened multiple times during the agent creation wizard, intercepting clicks on wizard buttons. Required pressing Escape repeatedly after each wizard step.
- **Root cause hypothesis:** A useEffect triggers the help dialog open under certain conditions (first-load, hash change?). It doesn't check if a higher-priority modal (like the wizard) is already open.
- **Proposed fix:** Check React context for "modal in flight" and suppress help auto-open while any other modal is active. OR: Lower the help dialog's z-index below all other dialogs (z-30 vs z-50 for the wizard).
- **Files:** `components/HelpDialog.tsx` (or wherever auto-open is triggered) and the modal stack manager.
- **Verification:** Open agent creation wizard, complete all 7 steps without pressing Escape — wizard must complete cleanly.
- **Risk:** LOW.

### P1-002 — Janitor: purge cemetery entries older than N days

- **Problem:** The cemetery accumulated ~30 stale zip exports from previous test runs spanning April 13-15. They are never auto-purged. Over time, the cemetery becomes a graveyard of dead test artifacts that nobody cleans up.
- **Proposed fix:** Add a janitor task (the existing `ai-maestro-janitor` plugin would be a natural home) that runs daily and purges cemetery entries older than 30 days (configurable). Skip entries created by trusted, named user agents (test-prefixed names like `scen*`, `_aim-*`, `cos-*` are safe to auto-purge after 30d).
- **Files:** `services/janitor-service.ts` or equivalent. Add a scheduled task `purgeStaleCemeteryEntries(maxAgeDays: number)`.
- **Verification:** Run janitor, verify only cemetery entries newer than 30 days remain.
- **Risk:** LOW. Make the threshold configurable; default 30 days is conservative.

### P1-003 — STATE-WIPE: skip teams.json `updatedAt` for hash comparison

- **Problem:** When the MANAGER title is assigned/removed, the manager-gated team governance (R11) sets `blocked: true/false` on every team and updates `updatedAt`. This causes the post-test `teams.json` hash to differ from the backup, even when no team content actually changed.
- **Proposed fix:** Two options:
  - (A) **Make STATE-WIPE smarter:** Strip `updatedAt` from teams before hashing. Compare canonical-form hashes only.
  - (B) **Make `blockAllTeams()` smarter:** Only update `updatedAt` for teams whose `blocked` field actually changed value.
- **Recommendation:** (B) is more correct (don't lie about update time). (A) is a workaround.
- **Files:** `lib/team-registry.ts` `blockAllTeams()` and `unblockAllTeams()`. AND `tests/scenarios/scripts/scenario-restore.sh` for the comparison logic.
- **Verification:** Assign+remove MANAGER, observe teams.json content is byte-identical (only `updatedAt` differs and only on teams that actually had a state transition).
- **Risk:** LOW.

### P1-004 — Wizard team-pick list should not show stale-test teams

- **Problem:** The wizard's "Should this agent belong to a team?" step in S010 showed pre-existing test teams (`Test Kanban Team`, `scen003-test-wizard-team`, `scen8-noplugin-team`) as options. These polluted the dropdown and could confuse a user who expected only their own teams.
- **Proposed fix:** Either (a) clean up these stale teams via a janitor task, OR (b) filter teams by ownership/freshness in the wizard. (a) is cleaner — the teams shouldn't exist.
- **Files:** Janitor (P1-002). And potentially `lib/team-registry.ts` if a "test" tag is added to test-created teams.
- **Verification:** After janitor purge, wizard shows only legitimate teams.
- **Risk:** LOW.

---

## P2 Proposals (Medium Priority)

### P2-001 — Mobile chat panel should expose an Escape / send-key affordance

- **Problem:** When an agent's TUI is in a special menu, the user has no way to send Escape from the chat panel. The terminal section is read-only per Rule 0, so the only path is to type the right key in the chat input — but Escape is not a typeable character.
- **Proposed fix:** Add a small toolbar row above the chat input on mobile: [Escape] [Tab] [Ctrl+C] buttons that send those keys to the agent's tmux session. This mirrors the desktop terminal toolbar.
- **Files:** `components/MobileChatInput.tsx` (or equivalent).
- **Verification:** With agent at Rewind menu, click [Escape] in the mobile chat panel — Rewind dismisses, prompt appears, normal chat resumes.
- **Risk:** LOW.

### P2-002 — Detect and warn user about stale Claude Code session history

- **Problem:** Even if P0-002 fixes the auto-purge, existing AI Maestro installs have years of accumulated jsonl files for old agent names. Users may not realize their "new" agent of name `foo` is loading 200 conversations of history from 6 months ago.
- **Proposed fix:** On agent creation, scan `~/.claude/projects/-Users-USER-<name>/` for jsonl files. If any exist (date-ordered), show a "Stale conversation history detected" prompt: [Keep] [Delete] [Cancel agent creation].
- **Files:** Wizard step 7 ("Create Agent!") confirmation OR post-creation check.
- **Verification:** Create agent named `foo`, then later recreate with same name — UI prompts about pre-existing jsonl.
- **Risk:** LOW.

---

## P3 Proposals (Low Priority — Nice to have)

### P3-001 — Scenario authoring: clarify that S014/S015/S016 "wake" assumes no stale state

- **Problem:** The scenario .md S014 says "If hibernated, tap 'Start Session' / wake button. Wait for Claude Code idle prompt." This assumes a fresh session. But if the agent was previously created with the same name and has stale jsonl, Claude Code lands at Rewind, not the idle prompt — and the scenario steps don't account for this.
- **Proposed fix:** Add a pre-condition to S014/S015/S016: "Verify Claude Code lands at the empty idle prompt (`❯`). If it lands at Rewind menu, this is BUG-002 (stale jsonl) — do not proceed; halt the scenario and file a P0."
- **Files:** `tests/scenarios/SCEN-014_manager-poem-translation-mobile.scen.md`.
- **Risk:** TRIVIAL.

### P3-002 — New scenario: SCEN-XXX_recreated-agent-cleanup

- **Problem:** No scenario exercises the "create-delete-recreate same name" path. P0-002 + P0-003 are surfaced only because SCEN-014 happened to reuse names that had been used before. A dedicated scenario would catch this regression class on every batch run.
- **Proposed:** A new SCEN that creates `scen-X-test`, sends a chat message, deletes with `alsoDeleteFolder=true`, recreates with same name, asserts:
  - Chat panel is empty (no stale messages from prior life)
  - Claude Code session lands at idle prompt (no Rewind menu)
  - `~/.claude/projects/-Users-USER-scen-X-test/` does not exist on disk
  - First message sent in the new life is delivered to the agent and produces a real response
- **File:** New `tests/scenarios/SCEN-XXX_recreated-agent-cleanup.scen.md`.

---

## Summary

| Priority | Count | Category |
|---|---|---|
| P0 | 3 | Mobile dialog usability + agent recreation safety + chat reliability |
| P1 | 4 | Help dialog discipline, janitor, state-wipe accuracy, wizard team list |
| P2 | 2 | Mobile chat affordances, stale-history user prompt |
| P3 | 2 | Scenario clarification + new test scenario |

**Total: 11 proposals.** P0-001/002/003 should be implemented BEFORE re-running SCEN-014. P1-002 (janitor) would also clean up the test environment so future scenarios start cleaner.

The key insight: **agent name reuse + Claude Code's auto-resume + the chat input's keystroke forwarding combine into a silent failure mode**. Each component works as designed in isolation; the interaction is the bug. Fix any one of P0-002 or P0-003 and the test passes; fixing both gives defense in depth.
