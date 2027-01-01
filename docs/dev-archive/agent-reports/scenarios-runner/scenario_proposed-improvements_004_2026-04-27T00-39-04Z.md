---
scenario: SCEN-004 Haephestos Role-Plugin Creation Pipeline
version: "2.0"
report: SCEN-004_2026-04-27T00-39-04Z.report.md
generated_at: 2026-04-27T01:25:00Z
proposal_count: 9
priority_breakdown: 2 P0 / 4 P1 / 2 P2 / 1 P3
---

# SCEN-004 Improvement Proposals

This file consolidates all bugs, issues, and improvement opportunities identified during the SCEN-004 run. Each proposal includes a problem statement, root cause analysis, concrete fix with file paths and line ranges, and verification steps.

The MAIN finding is BUG-001 (P0): the Haephestos watchdog timeout is too short for the actual full pipeline (PSS + refine + build + CPV validate + CPV fix + publish). When approvals add 5-30s each through dev-browser headless, the 30-min budget runs out before publish.

---

## P0 Proposals

### P0-PROP-001: Haephestos watchdog timeout too short — extend + reset on activity

**Priority:** P0 (blocks SCEN-004 publish verification, affects real users)

**Problem:**
The Haephestos plugin creation pipeline is documented as 8 steps (gather, generate TOML, prune, review, build, add compat fields, validate, publish). In practice:
- PSS profile generation: 30-60s (includes find PSS_BIN, mkdir, run pss-darwin-arm64)
- Profile refinement: 30-90s (LLM editing TOML)
- Build: 60-90s (PSS make-plugin emits ~12 directories with skills/commands/etc.)
- Add compat fields + verify quad-identity: 30-60s
- CPV install dependencies: 30-60s
- CPV validate: 60-300s (depends on plugin size; this run had 4 CRITICAL + 76 MAJOR + 54 MINOR over 17 skill files)
- CPV fix (if CRITICAL/MAJOR present): 5-15 min spawning the plugin-fixer agent
- Publish: 5-15s

Total: 15-30 min minimum, often more.

The watchdog is `WATCHDOG_TIMEOUT_MS = 30 * 60 * 1000` at `services/creation-helper-service.ts:129`. When a heartbeat is missed for >30 min, `deleteCreationHelper()` is called, which kills tmux and soft-deletes the agent.

**Empirical data from this run:**
- Session createdAt: 2026-04-27T00:41:14.534Z
- Session deletedAt (watchdog): 2026-04-27T01:11:15.007Z
- Elapsed: exactly 1800 seconds (30 minutes)
- Build was COMPLETE (compatible-titles=["AUTONOMOUS"], compat-clients=["claude-code"] in TOML at 02:56:44 = 15 min in)
- CPV report written at 03:07:34 (26 min in, 4 CRITICAL + 76 MAJOR + 54 MINOR + 15 WARNING — 145 issues to fix)
- Watchdog fired at 03:11:15 (30 min) — before any fix-and-republish or publish step ran

The heartbeats DID fire correctly throughout (`POST /api/agents/creation-helper/heartbeat 200 in <Xms`), but the watchdog measures elapsed time since `lastHeartbeat = Date.now()`. The visibility-suspended-on-hidden behavior in `HaephestosEmbeddedView.tsx:153-164` may cause the heartbeat to pause briefly while dev-browser is invoking another sandbox script.

**Root cause:**

1. `WATCHDOG_TIMEOUT_MS` at 30 min is shorter than the practical Haephestos protocol time when CPV validation produces non-trivial findings.
2. The watchdog uses `lastHeartbeat` (browser-driven) rather than tmux activity timestamp. If the Haephestos agent is actively working in tmux but the browser tab is in `visibilityState=hidden`, the heartbeat suspends, and the watchdog can fire even though the agent is fully alive and progressing.
3. There's no integration between "is Claude Code currently producing output in this tmux session" and the watchdog. The watchdog should NEVER kill an agent that is actively producing terminal output.

**Proposed fix (services/creation-helper-service.ts):**

Two parts:

**Part A** — bump default watchdog to 60 min, configurable via env:
```typescript
// Line 129:
const WATCHDOG_TIMEOUT_MS = parseInt(
  process.env.CREATION_HELPER_WATCHDOG_MIN || '60'
) * 60 * 1000  // default 60 min, overridable via env
```

**Part B** — reset watchdog on tmux activity, not just on heartbeat:

Add a periodic check (every 60s) that compares the tmux session's last-activity timestamp (via `tmux list-panes -F '#{window_activity}' -t <session>`) against the watchdog `lastHeartbeat`. If tmux has had activity in the last 60s, treat it as a heartbeat:

```typescript
// New function near startWatchdog (line ~138):
async function checkTmuxActivity(): Promise<void> {
  try {
    const runtime = getRuntime()
    if (!await runtime.sessionExists(SESSION_NAME)) return
    // Read last activity timestamp from tmux
    const result = await execAsync(
      `tmux list-panes -F '#{window_activity}' -t ${SESSION_NAME}`
    )
    const lastTmuxActivity = parseInt(result.stdout.trim()) * 1000  // tmux uses unix seconds
    if (lastTmuxActivity > lastHeartbeat) {
      lastHeartbeat = lastTmuxActivity  // count tmux activity as heartbeat
    }
  } catch { /* ignore */ }
}

// Modify startWatchdog interval to call this:
watchdogTimer = setInterval(async () => {
  await checkTmuxActivity()  // bump heartbeat on tmux activity
  if (lastHeartbeat === 0) return
  const elapsed = Date.now() - lastHeartbeat
  if (elapsed > WATCHDOG_TIMEOUT_MS) {
    console.warn(`${LOG_PREFIX} Watchdog: no heartbeat for ${Math.round(elapsed / 1000)}s — killing zombie session`)
    stopWatchdog()
    await deleteCreationHelper()
  }
}, 30_000)
```

**Verification:**
1. Apply patches.
2. `yarn build && pm2 restart ai-maestro`.
3. Re-run SCEN-004 from S009. Expect publish step to succeed within 60 min even with CPV-heavy plugins.
4. Verify watchdog resets when only tmux activity occurs (no browser heartbeat for >30s window during dev-browser sandbox spawn).

**Why this is P0:** This bug invalidates the publish + discoverability verification (S023-S026). It also affects real users — anyone running Haephestos for a non-trivial plugin (with skill bundling, MCP definitions, etc.) is likely to hit this 30-min limit. The fix is small (~30 LOC) and well-scoped.

---

### P0-PROP-002: Watchdog should NOT auto-soft-delete the agent registry entry on kill

**Priority:** P0 (data loss / scenario verification gap)

**Problem:**
When the watchdog fires `deleteCreationHelper()`, the function:
1. Stops the watchdog
2. Calls `runtime.killSession(SESSION_NAME)` (kills tmux)
3. Calls `deleteAgent(agent.id)` (soft-deletes registry entry, status='deleted')

This means the AGENT REGISTRY entry disappears (well, soft-deleted, hidden from `includeDeleted=false` queries), so any UI showing "is _aim-creation-helper alive?" returns null. The user clicking the HELPERS card will get a fresh new session, but ALL prior conversation context is GONE (the workspace ~/agents/haephestos/ is preserved by the cleanup endpoint behavior, but NOT by deleteCreationHelper).

**Why this is bad for scenario testing AND real users:**
- A user could be on a 30-min plugin creation and just stepped away for a phone call. Watchdog fires, agent dies, NEXT click on HELPERS spawns a fresh session — but the build folder and TOML are preserved on disk! The new Haephestos session has no idea what was being worked on.
- For scenario testing: the registry no longer shows the helper, so cleanup verification (S027) can't distinguish "agent was killed by watchdog" from "agent was never created".

**Root cause:**
`services/creation-helper-service.ts:643-664` `deleteCreationHelper()` always hard-removes the registry entry, no matter the reason for shutdown. It conflates two cases:
1. User-triggered cleanup (after publish completes) — safe to remove registry entry
2. Watchdog-triggered cleanup (zombie detection) — should preserve so user can resume

**Proposed fix:**
Add a `reason` parameter to `deleteCreationHelper()`:

```typescript
// Line 643:
export async function deleteCreationHelper(
  reason: 'user' | 'watchdog' | 'publish-complete' = 'user'
): Promise<ServiceResult<{ success: boolean }>> {
  stopWatchdog()
  staleResponseHash = null
  try {
    const runtime = getRuntime()
    const exists = await sessionExists()
    if (exists) {
      try { await runtime.killSession(SESSION_NAME) } catch { /* ignore */ }
    }
    // Only remove from registry if this was a user-triggered cleanup
    // or post-publish cleanup. For watchdog kills, leave the registry
    // entry so the user can resume after re-launching.
    if (reason !== 'watchdog') {
      const agent = getAgentByName(SESSION_NAME)
      if (agent) {
        try { await deleteAgent(agent.id) } catch { /* ignore */ }
      }
    } else {
      console.warn(`${LOG_PREFIX} Watchdog kill — preserving registry entry for resume`)
    }
    // ...
  }
}

// Line 147 (in startWatchdog):
await deleteCreationHelper('watchdog')
```

Also: `createCreationHelper()` already has logic at line 542 to clean up stale registry entries when the session no longer exists, so this is safe — the stale entry will be reused or replaced on the next launch.

**Verification:**
1. Apply patch, restart server.
2. Manually start Haephestos, let watchdog fire.
3. Verify registry shows `_aim-creation-helper` with `status: 'online'` but `sessions[0].status: 'offline'` (zombie state).
4. Click HELPERS card again → existing entry reused, new tmux session created.

**Why this is P0:** Affects user experience — currently a watchdog kill loses the entire context. Pairs naturally with P0-PROP-001.

---

## P1 Proposals

### P1-PROP-001: Add `aim_terminal_keypress(char)` helper to aim-helpers.sh

**Priority:** P1 (test infrastructure improvement)

**Problem:**
During SCEN-004, the run discovered that interacting with Claude Code permission prompts (`1. Yes / 2. Yes don't ask / 3. No`) requires keyboard input directly to the xterm element, NOT via Prompt Builder Send. This is non-obvious — Prompt Builder sends "1\n" as a chat message, while xterm-direct sends "1" as a permission menu selection.

This run wasted ~10 minutes diagnosing the difference. Future scenarios will hit the same trap.

**Proposed fix (tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh):**

Add a new helper:

```bash
# ----------------------------------------------------------------------------
# aim_terminal_keypress <chars...>
#
# Clicks into the xterm element to focus it, then types the given characters
# followed by Enter. Use this for Claude Code permission menu navigation
# (1=Yes, 2=Yes-don't-ask, 3=No, etc.), NOT chat messages — for chat use
# the Prompt Builder Send button.
# ----------------------------------------------------------------------------
aim_terminal_keypress() {
  local chars="${1:?aim_terminal_keypress: missing characters argument}"
  dev-browser --browser "${AIM_BROWSER}" --headless --timeout 30 <<EOF
const page = await browser.getPage("dashboard");
const xterm = await page.evaluate(() => {
  const x = document.querySelector('.xterm');
  if (!x) return null;
  const r = x.getBoundingClientRect();
  return { x: r.x + r.width/2, y: r.y + r.height/2 };
});
if (xterm) {
  await page.mouse.click(xterm.x, xterm.y);
  await new Promise(r => setTimeout(r, 500));
  await page.keyboard.type('${chars}');
  await new Promise(r => setTimeout(r, 300));
  await page.keyboard.press('Enter');
  await new Promise(r => setTimeout(r, 1000));
  console.log(JSON.stringify({ ok: true }));
} else {
  console.log(JSON.stringify({ ok: false, reason: "no xterm element" }));
}
EOF
}
```

**Verification:**
- `source aim-helpers.sh && aim_terminal_keypress 1` — should accept Yes on a permission prompt.
- Document in the helpers file header.

---

### P1-PROP-002: Add `aim_upload_file_to_slot <slot> <content>` helper for DataTransfer-based uploads

**Priority:** P1 (test infrastructure)

**Problem:**
dev-browser sandbox does NOT support `page.locator(...).setInputFiles('/path')`. SCEN-004 worked around this by using `new File()` + `DataTransfer` + `dispatchEvent('change')`, but the workaround is verbose and easy to get wrong.

**Proposed fix (aim-helpers.sh):**

```bash
# ----------------------------------------------------------------------------
# aim_upload_file_to_slot <accept_pattern> <slot_idx> <filename> <content>
#
# Uploads a synthetic File to a hidden file-input element in the upload panel.
# Pattern: scan all <input type="file"> elements with the given accept,
# pick the slot_idx (0-indexed), inject a File via DataTransfer.
#
# Used because dev-browser does NOT support setInputFiles for paths on disk.
# ----------------------------------------------------------------------------
aim_upload_file_to_slot() {
  local accept="${1:?missing accept pattern (e.g. .md,.txt)}"
  local slot_idx="${2:?missing slot index (0-based)}"
  local filename="${3:?missing filename}"
  local content="${4:?missing file content}"
  dev-browser --browser "${AIM_BROWSER}" --headless --timeout 30 <<EOF
const page = await browser.getPage("dashboard");
const result = await page.evaluate((args) => {
  const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  const matching = fileInputs.filter(inp => inp.accept === args.accept);
  if (matching.length <= args.slot_idx) {
    return { ok: false, reason: 'slot index out of range', matchingCount: matching.length };
  }
  const target = matching[args.slot_idx];
  const file = new File([args.content], args.filename, { type: 'text/markdown' });
  const dt = new DataTransfer();
  dt.items.add(file);
  target.files = dt.files;
  target.dispatchEvent(new Event('change', { bubbles: true }));
  return { ok: true, matchingCount: matching.length };
}, { accept: '${accept}', slot_idx: ${slot_idx}, filename: '${filename}', content: \`${content}\` });
console.log(JSON.stringify(result));
EOF
}
```

**Verification:**
- Use it in SCEN-004 step S013: `aim_upload_file_to_slot ".md,.txt" 0 "scen-test-role-desc.md" "Test Role: ..."`.

---

### P1-PROP-003: HELPERS card should use a "wake" gesture, not auto-spawn

**Priority:** P1 (UX issue)

**Problem:**
Currently, clicking on the Haephestos card in the HELPERS section AUTOMATICALLY spawns the tmux session and creates the agent registry entry. There's no "wake up" button — the click IS the wake. This is documented in the scenario file (S009 expected hibernated state with Wake button) but not what actually happens.

This costs:
- Wall time (waking takes 5-15s)
- LLM tokens (Haephestos preamble loads on every page click)
- Watchdog clock starts immediately on click

If a user just wants to look at the Haephestos page (e.g., review an old TOML in the preview panel), they shouldn't have to spawn a session.

**Root cause:**
The `HaephestosEmbeddedView` component's `useEffect` for session lifecycle auto-creates the session on mount. The "Wake up" button mentioned in the scenario file does NOT exist in current code.

**Proposed fix:**
Either (a) update SCEN-004 to remove the S011 "Wake up" step (just verify the auto-spawn happens), OR (b) add an opt-in wake button:
- Default state: `isOnline = false`, terminal shows "Wake Haephestos to start" button
- Click button: triggers `POST /api/agents/creation-helper/session` to create
- Until then, only TOML preview / raw materials read-only mode is available

Option (a) is the smaller change. Update scenario file SCEN-004:

```diff
@@ Phase 2: Select and Wake Haephestos @@
-#### S011: Wake Haephestos
-- **Action:** Click the "Wake up" button in the center of the terminal view. Wait for the session to start (max 30s).
-- **Goal:** Haephestos tmux session created, Claude Code launched, agent transitions to online
+#### S011: Verify Haephestos auto-spawned on page click
+- **Action:** No explicit Wake action — the page click in S009 auto-spawns the session. Wait up to 30s for the terminal to show Claude greeting.
+- **Goal:** Haephestos tmux session running, Claude Code launched
```

Option (b) is a behavior change to the embedded view; bigger but more user-friendly.

---

### P1-PROP-004: Don't auto-open Help panel on Haephestos session start

**Priority:** P1 (UX, automation friction)

**Problem:**
ISSUE-002 from this run: opening the Haephestos page also opens the AI Maestro Help panel at the right side (420px wide). This:
- Covers the right portion of the page (including the prompt builder)
- Adds a manual close step to scenarios

**Root cause:**
Likely auto-open on first-ever launch but not de-flagged after first close. Or unconditional auto-open on Haephestos page mount.

**Proposed fix:**
Find the auto-open logic (likely in `app/page.tsx` or a HelpContext provider) and condition it on:
1. First-ever app visit (cookie/localStorage flag)
2. Specifically for Haephestos: never auto-open (the embedded view has its own help)

**Verification:**
- Re-run SCEN-004 — verify no Help panel opens at S009.

---

## P2 Proposals

### P2-PROP-001: CPV pre-validation: skip Haephestos publish if CRITICAL findings exist

**Priority:** P2 (defensive correctness)

**Problem:**
This run produced a plugin with 4 CRITICAL findings:
- `[CRITICAL] No frontmatter in command file (commands/tdd-coverage.md)`
- `[CRITICAL] No frontmatter in command file (commands/tdd-refactor.md)`
- `[CRITICAL] No frontmatter in command file (commands/to-review.md)`
- `[CRITICAL] Missing 'name' in frontmatter (commands/e2e-test.md)`

Plus 76 MAJOR. These come from the BUNDLED skills (e.g. `skills/exhaustive-testing/SKILL.md` is 8887 chars, max 5000) which Haephestos copies wholesale from the index. The plugin would fail strict CPV validation.

If this had reached the publish step, Haephestos would have published a known-broken plugin to the local marketplace. There's no `publish-plugin` API gate that re-validates with CPV before copying to the marketplace.

**Proposed fix:**
`app/api/agents/creation-helper/publish-plugin/route.ts` should run CPV strict validation as a gate. If CRITICAL findings exist, return 400 with the report path. Force the user (Haephestos workflow) to fix-and-revalidate before publish succeeds.

**Verification:**
- Manually trigger publish on a plugin with known CRITICAL findings.
- Expect 400 response with details.

---

### P2-PROP-002: Haephestos persona prompt should explain when to use Prompt Builder vs terminal-direct keypress

**Priority:** P2 (user-facing documentation)

**Problem:**
ISSUE-003 from this run. New users running Haephestos via the dashboard will hit the same Prompt Builder vs terminal-keystroke ambiguity for Claude Code permission menus.

**Proposed fix:**
Update `agents/haephestos-creation-helper.md` (or its README) to explicitly state:
- Use the Prompt Builder for chat messages to Haephestos (instructions, approvals like "Looks good, proceed")
- Use Claude Code's permission menu directly when it appears — clicking the option (or pressing 1/2/3) selects it. The Prompt Builder will treat "1" as a chat message.

Or, even better: the dashboard could detect a Claude Code permission menu in the terminal and surface it as a UI button row above the prompt builder.

---

## P3 Proposals

### P3-PROP-001: Document the dev-browser file-upload limitation in the scenario rules

**Priority:** P3 (developer documentation)

**Problem:**
SCEN-004 hit the `setInputFiles` unsupported limitation (P1-PROP-002) and had to discover the workaround mid-run. This is a recurring pain point — any scenario testing file upload will hit it.

**Proposed fix:**
Add a brief section to `tests/scenarios/SCENARIOS_TESTS_RULES.md` (under Rule 8 DEV-BROWSER) documenting:
- `setInputFiles(path)` is unsupported in the dev-browser QuickJS sandbox.
- For text files: use `new File([content], filename)` + `DataTransfer` + `dispatchEvent('change')`.
- For binary/large files: this approach won't work; defer the test or hold the file in memory as a base64 string.

Also link to the new `aim_upload_file_to_slot` helper (when P1-PROP-002 lands).
