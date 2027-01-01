# SCEN-014 Proposed Improvements — 2026-04-21T10:27:36Z

**Based on report:** `reports/scenarios-runner/SCEN-014_2026-04-21T10-27-36Z.report.md`
**Verdict of run:** PASS (with BUG-001 fixed in commit 8198de7d)
**Subsystems touched:** MobileDashboard, TerminalView, MobileMessageCenter, AMP messaging, sub-agent hooks, directory guard

## Summary

SCEN-014 exposed 1 P0 bug (already fixed in commit 8198de7d) + 4 non-blocking issues. This file proposes the concrete changes required to fix the non-blocking issues, plus 4 additional improvements that emerged from observing agent behaviour.

**Priority breakdown:** 2 P1, 3 P2, 3 P3. No unfixed P0 proposals.

---

## P1 proposals (should be fixed before next batch)

### PROP-P1-001: MobileMessageCenter detail view must show attachments

- **Problem:** When an AMP message carries `payload.attachments[]`, the mobile detail view (`components/MobileMessageCenter.tsx`) renders the envelope/body but entirely ignores attachments. Users on mobile cannot tell a message has an attached file.
- **Root cause:** The mobile detail-rendering path only touches `.payload.message`; there's no branch for `.payload.attachments`.
- **Proposed fix (file/line):** In `components/MobileMessageCenter.tsx`, inside the detail-view JSX that renders the message body, add a conditional section:
  ```tsx
  {message.payload?.attachments?.length > 0 && (
    <section className="mt-3 border-t border-gray-800 pt-3">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-gray-500">
        <Paperclip className="w-3 h-3" /> Attachments ({message.payload.attachments.length})
      </div>
      <ul className="mt-2 space-y-1">
        {message.payload.attachments.map((att) => (
          <li key={att.id} className="flex items-center justify-between gap-2 p-2 rounded bg-gray-800">
            <span className="truncate text-sm">{att.name}</span>
            <span className="text-xs text-gray-500">{formatBytes(att.size)}</span>
            <button onClick={() => download(att)} className="text-xs text-blue-400 hover:text-blue-300">
              Download
            </button>
          </li>
        ))}
      </ul>
    </section>
  )}
  ```
  Plus import `Paperclip` from `lucide-react` and the `download(att)` utility from the existing amp-download API or shell out to `amp-download` via a new `/api/amp/download` route.
- **Verification:** Re-run SCEN-014 and confirm that S029's screenshot shows a Paperclip icon + attachment list + file name + size.
- **Estimated risk:** LOW
- **Dependencies:** none

### PROP-P1-002: AMP push-notification must wake recipient agents

- **Problem:** When MANAGER sent an AMP message to scen14-poet, the poet stayed idle at the Claude prompt. No hook fired, no notification banner appeared, no auto-`/amp-inbox` call. The scenario had to manually send a chat nudge ("You have an incoming AMP message from ...") for the poet to notice. This defeats the async-messaging design goal.
- **Root cause:** The plugin's message-delivery side (server's AMP router) accepts and stores the message, but there's no path that injects a notification into the recipient's running Claude Code session. The plugin's hook `ai-maestro-hook.cjs` runs on session start (wakes Claude briefly) but not on message arrival.
- **Proposed fix:**
  1. In `server.mjs`'s AMP router (where a message is persisted to an agent's inbox), if the recipient has a live tmux session, call `tmux send-keys -t <session> "/amp-inbox" Enter` OR inject a typed-prompt via the existing WebSocket stream-to-PTY bridge. The effect is that the recipient's Claude session wakes up and fetches the inbox.
  2. Add a guardrail in the plugin's `ai-maestro-hook.cjs` so the nudge only fires once per message (debounced by envelope.id) to avoid spam.
  3. Optionally, the existing `[MESSAGE] From: ...` push-notification line (documented in CLAUDE.md "Push Notifications") should be extended to ALSO send a `/amp-inbox` invocation so Claude actually consumes the message instead of just displaying a banner.
- **Verification:** Re-run SCEN-014 WITHOUT the manual nudges in S019 and S023. Observe that the poet and translator auto-start processing within 30 s of message arrival.
- **Estimated risk:** MEDIUM (writing to a tmux pane from the server side requires tmux send-keys in the server; verify it doesn't race with user-typed input).
- **Dependencies:** none

---

## P2 proposals

### PROP-P2-001: Whitelist `/dev/null` in Claude Code directory guard

- **Problem:** The AI Maestro agent directory guard blocks `curl ... > /dev/null` because `/dev/null` is not in the allowlist. Message: "Agent can only write to ~/agents/scen14-manager or /tmp/." `/dev/null` is a harmless discard sink on every POSIX system and should never be blocked.
- **Root cause:** `/dev/null` isn't listed in the whitelist.
- **Proposed fix:** In the `scripts/*-safety-guard` or equivalent Claude Code hook (search for `directory guard: bash command writes to forbidden path`), add `/dev/null` as an allowed write target. Same for `/dev/stdout` and `/dev/stderr` if they aren't already.
- **Verification:** An agent invokes `curl https://example.com > /dev/null 2>&1` and the guard does not block it.
- **Estimated risk:** LOW
- **Dependencies:** none

### PROP-P2-002: MobileDashboard wizard: Fix the blue "Next" button discoverability

- **Problem:** In the mobile Creation Wizard, the "advance" button is an unlabeled blue button with only a chevron SVG. On a smartphone viewport, users can confuse it with the avatar-picker's "Next →" (text) button. Both increment "something next". Users learn by trial-error.
- **Root cause:** The blue chevron button has no aria-label, no visible text, and no tooltip.
- **Proposed fix:** In `components/AgentCreationWizard.tsx`, add `aria-label="Next step"` and either visible text "Next step →" or a distinctive tooltip to the primary blue-600 chevron-right button. Or visually separate it from the avatar-picker controls.
- **Verification:** dev-browser snapshot shows an aria-label for the wizard's advance button.
- **Estimated risk:** LOW
- **Dependencies:** none

### PROP-P2-003: MobileDashboard sidebar: expose Agent ID without tapping into profile

- **Problem:** In the mobile "All Agents (N)" drawer, each agent shows persona name + title + online status. But the registry ID (Agent ID) is not visible. The `onAgentSelect` path has no quick way to distinguish two agents with the same persona name on different hosts (e.g., `scen14-manager@host1` vs `scen14-manager@host2` once multi-host is common).
- **Root cause:** The drawer only renders persona name.
- **Proposed fix:** In `components/MobileDashboard.tsx` (and `components/AgentDrawer.tsx` if it exists), show `{persona}@{host}` on the first line and `{agent.id.slice(0,8)}...` in a smaller secondary line, OR on long-press reveal a tooltip. This matches the desktop sidebar's behaviour.
- **Verification:** Mobile drawer shows host + truncated ID for each agent.
- **Estimated risk:** LOW
- **Dependencies:** none

---

## P3 proposals

### PROP-P3-001: Periodic reaper for orphan registry entries

- **Problem:** `scen013-codex-r17-test` remained in registry.json pointing to a non-existent `~/agents/scen013-codex-r17-test/` folder. Across multiple scenario runs, these orphans accumulate and clutter the sidebar + cemetery.
- **Root cause:** No startup task checks `fs.existsSync(agent.workingDirectory)` and flags or removes stale entries.
- **Proposed fix:** Add a startup task in `server.mjs` that scans `registry.json` for entries whose `workingDirectory` doesn't exist. Flag them with `orphan: true` in-memory and surface them in the Settings → Cemetery tab with a "Bulk-remove orphans" button. Do NOT auto-delete silently (user may be temporarily moving a folder).
- **Verification:** Settings → Cemetery shows orphans in a new section; "Bulk-remove orphans" removes them all.
- **Estimated risk:** MEDIUM (false positives if a folder is being moved; user-initiated cleanup only)
- **Dependencies:** none

### PROP-P3-002: Dev-browser smartphone viewport auto-set by scenario runner

- **Problem:** The scenario's Phase 0 manually calls `page.setViewportSize({width:390,height:844})`. This is brittle — every smartphone scenario duplicates this dance.
- **Root cause:** There's no shared helper in `aim-helpers.sh` that sets the viewport based on the scenario's `device:` frontmatter.
- **Proposed fix:** Add `aim_set_viewport <device>` to `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` that accepts `desktop | tablet | smartphone` and calls `page.setViewportSize({width,height})` with the canonical dimensions from the scenario-tests-rules (1280×800, 1024×768, 390×844). The scenario runner's master setup reads `device:` from frontmatter and calls this helper.
- **Verification:** SCEN-014 and SCEN-015 (both smartphone) no longer duplicate the viewport line.
- **Estimated risk:** LOW
- **Dependencies:** none

### PROP-P3-003: Cleanup stale `.next.stale-*` directories automatically

- **Problem:** The project root has 4 `.next.stale-*` directories (workaround for Next.js cache corruption per SCEN-011 memory). They're untracked and clutter `git status`.
- **Root cause:** Scenarios occasionally rename `.next` to `.next.stale-<RUN_ID>` as a recovery mechanism; nothing reaps them.
- **Proposed fix:** Add a janitor cron task (or extend `ai-maestro-janitor` plugin) that removes `.next.stale-*` directories older than 24 h.
- **Verification:** After 24 h + janitor tick, no `.next.stale-*` directories remain.
- **Estimated risk:** LOW
- **Dependencies:** ai-maestro-janitor plugin

---

## Summary table

| ID | Priority | Title | Risk | Touched file(s) |
|---|---|---|---|---|
| (already fixed) | P0 | Mobile terminal stuck in "Initializing..." | — | components/MobileDashboard.tsx (commit 8198de7d) |
| PROP-P1-001 | P1 | MobileMessageCenter attachments display | LOW | components/MobileMessageCenter.tsx |
| PROP-P1-002 | P1 | AMP push-notification wakes recipient | MED | server.mjs AMP router + plugin hook |
| PROP-P2-001 | P2 | Whitelist `/dev/null` in directory guard | LOW | scripts/*-safety-guard |
| PROP-P2-002 | P2 | Mobile wizard Next button a11y | LOW | components/AgentCreationWizard.tsx |
| PROP-P2-003 | P2 | Mobile agent drawer shows host+ID | LOW | components/MobileDashboard.tsx (or drawer) |
| PROP-P3-001 | P3 | Orphan registry entry reaper | MED | server.mjs startup + Settings UI |
| PROP-P3-002 | P3 | aim_set_viewport helper | LOW | tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh |
| PROP-P3-003 | P3 | .next.stale-* janitor | LOW | ai-maestro-janitor plugin |

## Next steps

1. **User review:** User marks which P1/P2/P3 proposals to approve.
2. **Phase 3 implementation:** Run `/run-scenarios-batch --improve <batch_id>` OR invoke `scenario-improvement-implementer` agent per approved proposal.
3. **Verification:** Re-run SCEN-014 (and SCEN-015 Tablet Twin if it exists) to confirm the fixes don't regress.
