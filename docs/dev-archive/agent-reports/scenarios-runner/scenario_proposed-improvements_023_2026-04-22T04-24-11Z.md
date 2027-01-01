# SCEN-023 R17 Exhaustive Surface Audit — Proposed Improvements

**Source run:** `reports/scenarios-runner/SCEN-023_2026-04-22T04-24-11Z.report.md`
**Run ID:** 20260422T040340Z
**Verdict:** PASS (20/21 steps + 1 N/A, 0 bugs, 4 issues)
**Branch:** feature/team-governance @ 4627fb74 (no commits added)

This run confirmed that R17 (core plugin immutability) has a full 7-layer defense-in-depth: UI renders no tamper controls, the direct DELETE API rejects with R17 error, the marketplace-delete POST rejects with R17 cascade message, and the wake-gate auto-repairs disabled OR entirely-removed plugin entries. No single surface can remove the core plugin. This proposal set focuses on tightening three surrounding weak spots and filling small gaps.

## Priority key

- **P0** — blocks users, causes silent data problems, or carries forward from prior scenario runs and is still open.
- **P1** — noticeable UX friction or surprise behavior.
- **P2** — polish / nice-to-have.
- **P3** — docs/test-hygiene.

---

## P0-PROP-001: `scripts/scenario-setup.sh` yq backtick bug — STILL OPEN

**Problem:** `scripts/scenario-setup.sh:28-30` uses `2>/dev/null || true` around yq calls. When a scenario frontmatter field contains backticks in unquoted places, yq errors out silently and the rewipe-list comes back empty, which produces an empty `MANIFEST.sha256` and silent `SETUP_FAIL` with no visible error to the caller.

**Root cause analysis:** `|| true` swallows the yq non-zero exit. `2>/dev/null` hides the diagnostic. The downstream `for file in $(...)` loop iterates zero items, the backup directory is created empty except for the (empty) MANIFEST, and the script exits with SETUP_OK even though rewipe-list was never parsed.

**History:** This was reported as P0-PROP-001 in the SCEN-019, SCEN-021, SCEN-022 improvement reports. Three runs in a row surfaced it. The fact that SCEN-023 did not trip it this run is incidental — SCEN-023's frontmatter happens to lack unquoted backticks. The bug remains latent and will trip SCEN-019 / SCEN-022 next time they are re-run.

**Proposed fix:**
1. Drop `|| true` and `2>/dev/null`: surface yq's exit code and stderr.
2. Add a post-parse sanity check: count non-empty rewipe entries, count manifest lines, error out if they don't match.
3. Audit and de-backtick the SCEN-019 and SCEN-022 frontmatters (if still present).

**Concrete patch skeleton:**

```diff
- REWIPE_LIST=$(yq e ".rewipe-list[]" "$SCENARIO_FILE" 2>/dev/null || true)
+ REWIPE_LIST=$(yq e ".rewipe-list[]" "$SCENARIO_FILE") || {
+     echo "SETUP_FAIL: yq failed on rewipe-list for $SCENARIO_FILE"
+     echo "Frontmatter may contain unquoted backticks. Run yq manually to see the parser error."
+     exit 1
+ }
+
+ # Sanity check
+ EXPECTED=$(echo "$REWIPE_LIST" | grep -v '^$' | wc -l)
+ ACTUAL=$(wc -l < "$BACKUP_DIR/MANIFEST.sha256")
+ if [ "$EXPECTED" -ne "$ACTUAL" ]; then
+     echo "SETUP_FAIL: rewipe-list had $EXPECTED entries, MANIFEST has $ACTUAL lines"
+     exit 1
+ fi
```

**Verification:** After patching, run SCEN-019 and SCEN-022; the backup manifest should list every file and SHA256 should verify. If frontmatter backticks still trip yq, the new error message should tell the user exactly where to look.

**Risk:** LOW. The `|| true` was added to paper over a legitimate parser error that should never have been silent.

---

## P1-PROP-002: `WakeAgentDialog` default program is "cursor" — not the agent's program

**Problem:** When the WakeAgentDialog opens for an agent whose `registry.program="claude"`, the dialog's default selection is silently "cursor" — so a user who clicks the green Wake Agent submit without changing anything ends up launching the wrong binary. In SCEN-023 S021 this was observed as `[Wake] Final program selection: "cursor" (override: cursor, agent.program: claude)`.

**Impact:** Users who tap the wake button in a hurry can accidentally launch Cursor instead of Claude Code — and for agents where Cursor is not installed, this produces a launch failure that looks like a wake bug. The R17 wake-gate itself is unaffected (it runs before program selection), but the user-visible session is launched under the wrong program.

**Root cause candidates (code pointers):**
- `components/WakeAgentDialog.tsx` — the program-option list likely defaults to the first UI-listed option (Claude Code is first in the dialog layout per the text dump, but the default-selected index appears to be 3 = Cursor, which is odd). Verify via `useState` init value.
- Possible: the dialog reads from a separate "last-used program" localStorage / sessionStorage key rather than agent.program.

**Proposed fix:**
1. In `WakeAgentDialog.tsx`, initialize the selected-program state to `agent.program` (read from the agent prop) or the first entry in the options list — NOT Cursor.
2. If no explicit selection has been made, the submit button should either:
   - (a) default to `agent.program`, OR
   - (b) be disabled until the user picks a program (less ergonomic but clearer).
3. Add a visible indicator `Agent's configured program: claude` next to the program picker so the user sees the registry value while choosing.

**Verification:** After patch, open the dialog for any agent with `program=claude` — the default selected option should be Claude Code and submitting without changing produces `[Wake] Final program selection: "claude"`.

**Risk:** LOW. Changes UX default only; no behavior-shift on explicit user selection.

---

## P1-PROP-003: Scenario S023 (cemetery purge) is dead weight on hard-delete-with-folder path

**Problem:** SCEN-023 S023 instructs the runner to purge the cemetery entry for the deleted agent. But when the Delete Agent dialog runs with the "Also delete agent folder" checkbox checked, the `DeleteAgent` pipeline does NOT produce a cemetery entry. This has been observed across SCEN-017, SCEN-022, and now SCEN-023. S023 is always N/A for this path.

**Impact:** Each scenario-runner that reaches S023 has to spend tokens verifying the cemetery is empty and reporting it as N/A. A reader of the scenario doc may erroneously believe a cemetery entry is being created when it isn't.

**Proposed fix options:**
1. **Preferred:** Change SCEN-023's S022 to split into two passes — (a) Delete WITHOUT folder first, verify cemetery entry appears, S023 purges it; then (b) separately delete the folder. This actually exercises the cemetery code path.
2. **Alternative:** Remove S023 from SCEN-023 entirely. Rename the phase "CLEANUP: Restore Original State" to drop the purge step. Update other scenarios (SCEN-017, SCEN-022) that also have dead-weight S023 steps.

**Verification:** After picking option 1, the cemetery GET should return 1 entry at the mid-point, 0 after the purge. After picking option 2, the runner no longer burns tokens on N/A.

**Risk:** LOW (documentation/scenario-file-only change).

---

## P1-PROP-004: Marketplace DELETE via `?marketplaceName=` query string returns 405 — scenario documentation mismatch

**Problem:** SCEN-023 S015 and the prior scenario authors wrote `curl -X DELETE 'http://localhost:23000/api/settings/marketplaces?marketplaceName=...'`. The route does not export DELETE — it only exports GET and POST. A DELETE returns 405 Method Not Allowed. The actual DELETE path is `POST /api/settings/marketplaces` with `{action: "delete-marketplace", marketplaceName: ...}` body.

**Impact:** Future scenario authors copying the SCEN-023 S015 syntax will hit 405 and may think R17 has regressed. The 405 is actually a Next.js HTTP-layer defense-in-depth win, but it is not the R17 guard rejection we are trying to test.

**Proposed fix:**
1. Update SCEN-023's S015 action to: `POST /api/settings/marketplaces` with `{action: "delete-marketplace", marketplaceName: "ai-maestro-plugins"}` and `X-Sudo-Token: <token>` header.
2. Add a note explaining that `DELETE /api/settings/marketplaces?...` returns 405 by design (HTTP method not defined) — this is Next.js-level defense-in-depth, not the R17 guard.
3. **Optional-stretch:** Add an explicit Next.js route handler `export async function DELETE` that either (a) delegates to the same `handleDeleteMarketplace`, OR (b) returns 400 with a message explaining the right API path. Option (a) improves REST discoverability; option (b) is a documentation nudge.

**Verification:** After S015 update, the test exercises the actual R17 guard (403 with cascade message) rather than the incidental 405.

**Risk:** LOW (scenario-file-only; optional REST change is additive).

---

## P2-PROP-005: Profile panel "Plugins" section requires click-to-expand — not obvious

**Problem:** In Agent Profile → Config tab, the Plugins section shows a count badge (`Plugins 1`) but the plugin rows are collapsed by default. The user must click the section heading to reveal the list — at which point they see the `ai-maestro-plugin 2.5.2 35 core` row. SCEN-023 S008 nearly failed discovery because the row wasn't visible until after the explicit click.

**Impact:** A user auditing what's installed on an agent may miss plugins entirely if they don't realize the section is collapsible. The SCEN-023 runner spent 2 extra dev-browser roundtrips finding the expand-click.

**Proposed fix:**
1. Default the Plugins section to expanded when the agent has at least one plugin. Alternative: save expand state in localStorage per-agent.
2. Add an indicator chevron (e.g. ▶ collapsed / ▼ expanded) next to the `Plugins` heading so the collapsibility is visually obvious.
3. Same fix for Skills / Agents / Hooks / Rules / Commands / MCP Servers / Output Styles / Marketplaces sections.

**Verification:** After patch, open Profile → Config for any agent — all non-empty sub-sections should be expanded by default.

**Risk:** LOW (UI-only; saves user/runner a click).

---

## P2-PROP-006: Dashboard filter tabs default to ACTIVE — hides hibernated agents

**Problem:** When an agent is hibernated (as in SCEN-023 S018), the sidebar's ACTIVE filter shows count 0 and the agent disappears from the sidebar entirely. The runner had to switch to ALL or HIBER tab to find the agent card again. Nothing signals to the user that switching tabs is required.

**Impact:** A user who hibernates an agent may think they accidentally deleted it. For SCEN-023, the runner's S019 "Start Session" / "Wake Agent" flow required manually clicking ALL or HIBER first — an extra step that's fragile and easy to miss.

**Proposed fix:**
1. When the selected agent hibernates (while the user has it selected), auto-switch the sidebar tab to ALL so the card remains visible.
2. Alternatively, when the active filter would hide the currently-selected agent, show a small banner at the top of the main panel: "This agent is hibernated. [Switch to ALL view]".

**Verification:** After patch, hibernate any agent and observe the agent card remains visible in the sidebar without manual tab switching.

**Risk:** LOW (UI-only, no backend change).

---

## P3-PROP-007: Wake endpoint log prefix could include the agent persona name

**Problem:** PM2 logs for wake events use inconsistent prefixes. Example:
```
[Wake] R17: ai-maestro-plugin missing or disabled for "scen023-r17-audit-01" — installing before wake...
[Wake] R17: ai-maestro-plugin installed for "scen023-r17-audit-01" (23 gates)
[Wake] Final program selection: "cursor" (override: cursor, agent.program: claude)
[Wake] Agent scen023-r17-audit-01 (44437241-2a57-4eea-853a-d97303c165f7) session 0 woken up successfully
```

The `[Wake] Final program selection` line does NOT mention which agent it applies to. With many agents being woken concurrently in a test batch, it becomes hard to correlate this line with its agent.

**Proposed fix:** In `services/agents-core-service.ts` (wake pipeline), include the agent name in every `[Wake]` log line:
```
[Wake] scen023-r17-audit-01 (44437241-...) Final program selection: "cursor" (override: cursor, agent.program: claude)
```

**Verification:** After patch, grep `[Wake]` in PM2 logs during a multi-wake scenario — each line should identify its agent.

**Risk:** ZERO (log-format-only change).

---

## Summary of proposal counts

| Priority | Count | Titles |
|----------|-------|--------|
| P0 | 1 | P0-PROP-001 (yq setup bug, STILL OPEN) |
| P1 | 3 | P1-PROP-002 (Wake dialog default program), P1-PROP-003 (dead S023), P1-PROP-004 (DELETE verb mismatch) |
| P2 | 2 | P2-PROP-005 (Plugins section collapse), P2-PROP-006 (Active tab hides hibernated) |
| P3 | 1 | P3-PROP-007 (Wake log agent name) |
| **Total** | **7** | |

## R17 is holding — positive evidence

This run was a clean pass. The R17 implementation is genuinely solid across all tested surfaces:
- **5 block surfaces** (UI Uninstall, UI Disable, direct DELETE API, marketplace POST delete, 405 via DELETE verb) ALL reject cleanly with R17-branded error messages (except the 405, which is a Next.js-layer win).
- **2 repair surfaces** (manual disable, manual key removal) both trigger `[Wake] R17: ... (23 gates)` auto-repair on wake.

No regression-watch items. The proposals above are polish, not holes in R17.
