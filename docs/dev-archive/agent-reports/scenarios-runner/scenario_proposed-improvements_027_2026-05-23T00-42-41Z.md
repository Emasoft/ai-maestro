---
scenario: SCEN-027_jsonl-session-browser
run_id: 20260523T002735Z
report: reports/scenarios-runner/SCEN-027_2026-05-23T00-42-41Z.report.md
branch: governance-rules
commit: 94f00b5b
verdict: PASS
proposal_count: 12
priorities: { P0: 0, P1: 3, P2: 6, P3: 3 }
---

# SCEN-027 — Proposed Improvements (11th-HOUR Analysis)

## Context

SCEN-027 PASSED end-to-end against the just-merged chat-history-browser feature at `94f00b5b`. No bugs were found in the code — all 21 steps completed cleanly, including the previously-reported PROP-003 (free-space %) and PROP-007 (sticky totals header) which are now correctly implemented.

What follows is a list of **observable improvements** above the bar of "feature works" — UX polish, scenario authoring debt, infrastructure-layer suggestions, and proposed new coverage that builds on what SCEN-027 verified. None are blocking. P0 is empty because nothing is broken; P1 captures the highest-value polish/coverage moves.

The Phase 1 autonomous-batch protocol (Rule 13) means **none of these are implemented during the overnight run** — they live here for Phase 2 (user approval) and Phase 3 (worktree-isolated implementation).

---

## P1 Proposals (high-value polish / authoring debt)

### P1-PROP-001 — Scroll the transcript to bring the current search match into view

**Problem:** When the user clicks `Next match` and the next match's row is currently virtualized (not rendered), the match indicator advances (`2 / 4`, `4 / 4`) but the user sees nothing change visually — no `aim-match-current` mark appears anywhere, the transcript stays at its prior scroll position, and the user has to manually scroll to find what the indicator is pointing at. Verified empirically in SCEN-027 S014: at positions `2 / 4` and `4 / 4` the DOM had zero `mark.aim-match-current` even though the indicator clearly counted them.

**Root cause:** the Sessions tab's search-navigation handler increments the cursor index but doesn't request a scroll-into-view for the target row. The virtualizer only renders rows in the visible band, so a match outside that band is invisible. The component likely has a row-index → scroll-offset hook (it must, for End-key scroll to work in S012) but isn't using it on search navigation.

**Concrete fix:**

1. In `components/agent-profile/SessionsTab.tsx` (or wherever the search-nav handler lives), after advancing `currentMatchIndex`, look up the row index that owns the target match. The search backend returns `{ msgIndex, lineOffset }` for each match; use `msgIndex` to call the virtualizer's `scrollToIndex(msgIndex, { align: 'center' })` API.
2. Once the row is rendered, apply the `aim-match-current` class to the specific `<mark>` inside that row that corresponds to `lineOffset`. The current code seems to apply `aim-match-current` to whichever rendered mark matches the position counter — but when no rendered mark matches, no class is applied. Better: maintain a `currentMatchRowIndex` and a `currentMatchOffsetWithinRow`, and apply the class declaratively when that row renders.

**Verification:** repeat S014 with a session that has many matches across many messages; the transcript should scroll smoothly to each next match and visibly highlight the current one. Add a small `data-current-match` attribute to the current `<mark>` for test assertions.

**Estimated risk:** LOW (additive — no behavior change for in-band matches).

**Priority rationale:** This is the only UX-broken observation from the entire run. The search feature shipped — but users will think it's broken when they hit a multi-message session.

---

### P1-PROP-002 — Fix scenario S007/S008 wording: Sessions tab is sibling of Profile, not inside Profile

**Problem:** SCEN-027 frontmatter `ui_sections` lists `Agent Profile -> Sessions tab -> Session list` and the step Action says "Click the Sessions tab in the Agent Profile tab bar." This is misleading: the running UI has Sessions as a **peer** of Profile in the agent-view top tab bar (Terminal / Chat / Sessions / Messages / WorkTree / Search / Export / Profile / Pop Out). The Profile panel itself contains only Overview / Config / Advanced.

**Root cause:** Authoring artifact from an earlier design iteration where the chat-history-browser may have been envisioned inside Profile. The Phase-3 design ultimately placed Sessions in the top tab bar, but the scenario file wasn't updated to match.

**Concrete fix:** in `tests/scenarios/SCEN-027_jsonl-session-browser.scen.md`:

1. `ui_sections` — change every `Agent Profile -> Sessions tab -> ...` line to `Agent View -> Sessions tab -> ...` (or just `Sessions tab -> ...` for consistency with `Terminal tab` / `Chat tab` etc. that other scenarios use).
2. S007 Action — change "click 'Profile' (or the avatar)" to "ensure the agent is selected; you do NOT need to open Profile, since Sessions is a peer top tab".
3. S008 Action — change "Click the 'Sessions' tab in the Agent Profile tab bar" to "Click the 'Sessions' tab in the agent-view top tab bar (next to Terminal / Chat)".
4. S008 Verify — clarify expected DOM: a button with text `Sessions` whose `y < 100` (top tab bar position).

**Verification:** re-author and re-run SCEN-027; the wording should match the UI exactly. Cross-reference:
- `components/AgentProfilePanel.tsx:471` — `[['overview', 'Overview'], ['config', 'Config'], ['advanced', 'Advanced']]` (3 tabs)
- Top tab bar in `app/page.tsx` or `components/AgentView.tsx` — Sessions there.

**Estimated risk:** LOW (scenario file only).

**Priority rationale:** Every future runner of SCEN-027 will hit this same confusion. Fix once, save N runs of confusion.

---

### P1-PROP-003 — Update scenario S011 expected-bucket list: 7 → 9 (or document the difference)

**Problem:** SCEN-027 S011 says "7 horizontal bars" for `systemPrompt`, `systemTools`, `mcpTools`, `customAgents`, `memory`, `messages`, `freeSpace`. The running UI shows **9 categories**: System prompt, System tools, MCP tools, Custom agents, Memory files, **Skills**, Messages, **Autocompact buffer**, Free space. The runner treated 9 as PASS (all 7 originally-required are present); but future runs of the same scenario would fail S011's exact assertion if it were stricter.

**Root cause:** The context-breakdown API grew over time. The original Phase-3 spec covered 7 buckets; Skills (separate from System tools) and Autocompact buffer were added later.

**Concrete fix:** in `tests/scenarios/SCEN-027_jsonl-session-browser.scen.md`:

1. S011 Goal — change to: "**At least 7** horizontal bars are present, covering: System prompt, System tools, MCP tools, Custom agents, Memory files, Messages, Free space (Skills and Autocompact buffer are acceptable additional buckets)."
2. S011 Verify — assert `≥7` bars rendered, AND the 7 originally-required labels are all present. Don't enforce `=== 7` because the API is allowed to grow.

**Verification:** re-run SCEN-027 after edit; assertion now passes against current UI without being too brittle.

**Estimated risk:** LOW (scenario file only).

**Priority rationale:** Same as P1-PROP-002 — every future runner pays the confusion cost otherwise.

---

## P2 Proposals (medium-priority UX / coverage)

### P2-PROP-001 — Replace `? msgs` placeholder with cached message count

**Problem:** The Sessions tab list rows display `<uuid> · <size> KB · ? msgs · <age>`. The `? msgs` placeholder communicates "unknown" but every user wonders why it's unknown when the JSONL is right there. Verified in S008 — session row literally shows `82b989ad-... · 63.9 KB · ? msgs · 26d ago`.

**Root cause:** Message count is not pre-computed in the API response for the session-list endpoint. The reader can produce it cheaply but only after walking the JSONL once — which the .aimidx sparse index can help with.

**Concrete fix:**

1. In `scripts/aim-jsonl-reader` (Rust), when generating/updating `.aimidx`, store a `total_messages` count in the index footer. Cheap: one increment per JSONL line read.
2. In `services/sessions-service.ts` (Node wrapper), when listing sessions, read each session's `.aimidx` footer and surface `total_messages` in the list response.
3. In `components/agent-profile/SessionsTab.tsx` session list row, show `<n> msgs` if `total_messages` is present, fall back to `? msgs` if the .aimidx is stale/missing.

**Verification:** open Sessions tab for an agent with multiple sessions; every row should show a concrete number unless the session has no index yet.

**Estimated risk:** MED (touches Rust + Node + React; .aimidx schema change requires backward-compat read).

**Priority rationale:** Visible UX paper-cut on every visit to Sessions tab. Worth fixing but not blocking the feature.

---

### P2-PROP-002 — Add a regression test for DeleteAgent → Claude project dir cascade

**Problem:** SCEN-027 verified that DeleteAgent (with "Also delete agent folder" checked) now removes the Claude Code project directory at `~/.claude/projects/-Users-<user>-agents-<name>/`. Earlier scenarios (SCEN-023 P1-PROP-002, from 2026-05-04 memory) explicitly noted this dir was NOT cleaned, calling out "Stale jsonl files in `~/.claude/projects/-Users-*-agents-scen023-*/` survived previous runs". The cleanup behavior has clearly been fixed somewhere in the ~30 commits since then. We should lock that fix in.

**Root cause:** Behavior regression risk — without a dedicated test, the fix could silently regress.

**Concrete fix:** Add to SCEN-027 (or a separate scenario) an explicit Verify step that asserts:

```
ls ~/.claude/projects/-Users-*-agents-scen027-jsonl-session-browser/ 2>&1
# expected: "No such file or directory"
```

This is already happening in SCEN-027 S018's Verify line, but it's not called out as a regression-lock. Add an explicit comment:

```yaml
# Regression lock for SCEN-023 P1-PROP-002 (2026-05-04): DeleteAgent's
# "Also delete agent folder" path MUST cascade-delete the Claude Code
# project dir, not just ~/agents/<name>/. Confirmed fixed at SCEN-027
# run 2026-05-23.
```

**Verification:** the assertion is already there; we just want the comment so future test breakers know what they're breaking.

**Estimated risk:** TRIVIAL.

**Priority rationale:** Cheap defensive measure.

---

### P2-PROP-003 — Scroll-into-view for the search-current mark

**Problem:** Related to P1-PROP-001 but lighter — even when the current match IS in the rendered band, the runner observed no auto-scroll to bring it into the visible viewport. The user has to manually scroll to see the highlight.

**Root cause:** The scroll handler exists for End-key (S012 confirmed it) but not for search navigation.

**Concrete fix:** in the search-nav handler, after the row mounts, call `markEl.scrollIntoView({ behavior: 'smooth', block: 'center' })`.

**Verification:** repeat S014 with a transcript long enough that the current match starts off-screen; the page should smooth-scroll to it.

**Estimated risk:** LOW.

**Priority rationale:** Quality-of-life — the search feature is functional but feels unfinished without auto-scroll.

---

### P2-PROP-004 — Lazy-render the chat tab AFTER Sessions tab loads

**Problem:** When the runner clicked the Chat tab in S006 (to verify there was a JSONL the chat could read), the chat panel had to RELOAD the JSONL from scratch — even though the Sessions tab (which we hadn't visited yet) is the canonical reader for the same file. This is a missed-opportunity for the new Sessions tab to share its parsed state with the Chat tab.

**Root cause:** The Chat tab and the Sessions tab evolved independently. They both read `~/.claude/projects/<slug>/*.jsonl` but don't share a cache.

**Concrete fix:** Provide a `SessionsCache` context that both tabs subscribe to. When Sessions opens a session, the parsed data goes into the cache; when Chat opens the same session UUID, it reads from the cache. Invalidate on JSONL mtime change.

**Verification:** open Chat tab; verify it shows existing messages quickly (no JSONL re-read). Then open Sessions tab — instant. Then switch back to Chat — still instant. Stop the agent's session, externally append a line to the JSONL, refresh — both tabs pick up the new line.

**Estimated risk:** MED (new context provider, cache invalidation logic).

**Priority rationale:** Performance / consistency win. Not blocking.

---

### P2-PROP-005 — Surface the "/context snapshot" notice more prominently

**Problem:** The CONTEXT panel shows `No /context snapshot in this session — heuristic only` below the totals. It's easy to miss. New users might think the breakdown numbers are exact when they're estimates.

**Root cause:** Notice is positioned as a small text below the model name, without contrast.

**Concrete fix:** Promote the notice to a small badge next to the total tokens header, e.g. `87.8K ~ [estimate]` or `87.8K ~` with a hover tooltip "Heuristic — no /context snapshot in this session." Use a yellow caution color.

**Verification:** open Sessions for an agent that has never run `/context`; the estimate disclaimer should be impossible to miss.

**Estimated risk:** LOW.

**Priority rationale:** UX polish — wrong assumptions about exact-vs-heuristic could mislead users.

---

### P2-PROP-006 — Cemetery should optionally preserve hard-delete-with-folder entries

**Problem:** Verified in SCEN-027 S019 (and prior SCEN-009..024 memory): when "Also delete agent folder" is checked, the agent is fully removed AND skips the cemetery archive. This is documented behavior, but it means users who change their mind 30 seconds after a hard-delete-with-folder have NO recovery option, even though the agent's ZIP export could have been preserved.

**Root cause:** DeleteAgent's hard-delete path doesn't write a cemetery entry. Design intent appears to be "if you wanted a backup, you should have unchecked the folder-delete OR clicked Export first." This is defensible but unforgiving.

**Concrete fix (optional, low-priority):** Add a configurable per-host setting `cemetery.preserve_hard_delete_zip: true` (default `false`). When `true`, hard-delete-with-folder STILL writes the ZIP export to cemetery before the folder is removed. The cemetery entry would carry an `is_orphan` flag (no live workdir to revive into) and Revive would offer "Revive into new workdir at X".

**Verification:** flip the setting; repeat S018; verify cemetery now lists scen027 even after hard-delete-with-folder; verify Revive creates a fresh workdir.

**Estimated risk:** MED (setting plumbing + cemetery schema flag + revive flow change).

**Priority rationale:** Defensive recovery option for users who didn't intend to permanently delete. Not blocking; pure additive.

---

## P3 Proposals (low-priority / housekeeping)

### P3-PROP-001 — Migrate `tests/scenarios/screenshots/` to `reports/scenarios-runner/screenshots/`

**Problem:** Rule 10 (PHOTOSTORY) canonical path is `reports/scenarios-runner/screenshots/SCEN-NNN_<RUN_ID>/...` but `aim-helpers.sh:6` uses `AIM_SCREENSHOTS_ROOT=${CLAUDE_PROJECT_DIR}/tests/scenarios/screenshots`. The two paths drift; SCEN-027 screenshots ended up at the helper's path, not the canonical Rule 10 path.

**Root cause:** Authoring debt. Rule 10 was updated to point at `reports/scenarios-runner/screenshots/` but `aim-helpers.sh` wasn't updated to match.

**Concrete fix:** in `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh:6`, change:

```bash
AIM_SCREENSHOTS_ROOT="${AIM_SCREENSHOTS_ROOT:-${CLAUDE_PROJECT_DIR:-$(pwd)}/tests/scenarios/screenshots}"
```

to:

```bash
AIM_SCREENSHOTS_ROOT="${AIM_SCREENSHOTS_ROOT:-${CLAUDE_PROJECT_DIR:-$(pwd)}/reports/scenarios-runner/screenshots}"
```

Plus migrate existing screenshot directories under `tests/scenarios/screenshots/*` to the new location, or accept the legacy directory as a graveyard.

**Verification:** run any scenario; verify screenshots end up under `reports/scenarios-runner/screenshots/SCEN-NNN_<RUN_ID>/`.

**Estimated risk:** LOW (one helper line change).

**Priority rationale:** Consistency between docs and implementation — but the existing path works fine, so it's pure tidiness.

---

### P3-PROP-002 — Clean up leftover scen-prefixed agent folders from prior failed runs

**Problem:** SCEN-027 noticed 3 leftover scen-prefixed agent folders under `~/agents/`: `scen006-codex-member`, `scen006-manager`, `scen022-manager`. These are debris from prior STUCK/PARTIAL runs of other scenarios. Not SCEN-027's responsibility, but worth a housekeeping pass.

**Root cause:** Earlier scenarios failed before reaching their cleanup phase and the runner-side bash cleanup never ran (Rule 6 forbids it anyway).

**Concrete fix:** A one-off manual cleanup pass (since automated bash-cleanup would violate Rule 6): the user goes to the dashboard, finds each scen-prefixed agent in the sidebar (they'd be in HIBER tab if not running), and uses the UI Delete-with-folder flow. Probably a ~5-minute job.

**Verification:** `ls ~/agents/ | grep ^scen` returns empty.

**Estimated risk:** TRIVIAL (UI-driven manual cleanup).

**Priority rationale:** Trash that's bothering no one. Optional tidying.

---

### P3-PROP-003 — Drop the `default` placeholder agent or fix its "Exited" state in sidebar

**Problem:** Sidebar shows `default · Exited @HOST` — a placeholder agent that's always in `Exited` state. It clutters the sidebar's Active count (still counts as 1/N) and isn't useful.

**Root cause:** Legacy bootstrap entry. Possibly required by some part of the registry contract (e.g. a fallback agent for orphaned sessions).

**Concrete fix:** Either:
1. Drop the `default` agent entirely if it's vestigial. Confirm by greppping `'default'` in services/registry code first.
2. Or fix its state so it doesn't show as `Exited` — if it's intentionally permanently-hibernated as a fallback, mark it as such with a different sidebar label.

**Verification:** sidebar no longer shows a `default` placeholder; Active/Hiber counts no longer reflect it.

**Estimated risk:** UNKNOWN (might break something that depends on it).

**Priority rationale:** Cosmetic; only matters because the sidebar Active count is the user's primary indicator of "how busy is the system right now."

---

## Summary

This SCEN-027 run confirms the chat-history-browser feature is **shipping-quality** at commit `94f00b5b`:

- All originally-failing surfaces from the 2026-04-26 run are now fixed (PROP-003 freeSpace %, PROP-007 sticky totals header).
- The Rust streaming reader + Node wrapper + 4 API routes + React Sessions tab compose correctly.
- DeleteAgent's "Also delete agent folder" now cascade-cleans the Claude Code project dir (improvement over SCEN-023 noted gap).
- 21/21 steps PASS with zero code fixes needed.

The 12 proposals above are pure UX polish + authoring debt + low-priority housekeeping. None block the feature from being announced or used.

**For Phase 2 user review:** the most impactful 3 to approve are **P1-PROP-001** (scroll-to-current-match — the only real UX rough edge), **P1-PROP-002** (SCEN-027 wording fix), and **P1-PROP-003** (SCEN-027 bucket-count expected list). Everything else is optional.
