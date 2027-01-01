# SCEN-004 Improvement Proposals (11th-HOUR Analysis)

**Run:** 2026-04-21T00:20:36Z (PASS)
**Source report:** `reports/scenarios-runner/SCEN-004_20260421T002036Z.report.md`
**Branch:** feature/team-governance @ 20da2e47

## Priority Summary

| Priority | Count | Proposals |
|----------|-------|-----------|
| P0 | 1 | PROP-P0-001 (Haephestos main-agent frontmatter bug) |
| P1 | 2 | PROP-P1-001 (no UI to uninstall local role-plugin), PROP-P1-002 (publish validation UX) |
| P2 | 2 | PROP-P2-001 (scenario file v3.0 rewrite), PROP-P2-002 (Haephestos persona: "don't search for auth tokens") |
| P3 | 3 | PROP-P3-001 (Edit tool failure — claim success), PROP-P3-002 (Prompt Builder → xterm routing), PROP-P3-003 (PSS "Unhandled node type" crash) |

---

## PROP-P0-001 (P0 — BLOCKER): Haephestos generates main-agent files with wrong frontmatter `name:`

### Problem description

Every plugin Haephestos generates via PSS `make-plugin-from-profile` fails the publish validation gate with:

```
Plugin validation failed (1 issue)
main-agent frontmatter name "scenario-test-agent" does not match expected "scenario-test-agent-main-agent"
```

The built `agents/<plugin>-main-agent.md` file has frontmatter like:

```yaml
---
name: scenario-test-agent            # WRONG: should be scenario-test-agent-main-agent
description: ...
color: blue
---
```

This violates the quad-identity rule: the frontmatter `name:` field must equal the FILE name (without `.md`), i.e. `<plugin>-main-agent`, NOT the plugin name. The plugin.json `name` and the `.agent.toml` `[agent].name` correctly equal `<plugin>`, but the main-agent file is one layer down.

### Root cause analysis

The PSS `make-plugin-from-profile` command (or the post-processing step in Haephestos) writes `name: <plugin-name>` into the main-agent frontmatter. The quad-identity rule in `CLAUDE.md` says:

> 4. **`agents/<name>-main-agent.md`** must exist AND frontmatter `name:` = `<name>-main-agent`

The authoring step is setting `name: <plugin>` when it should be `name: <plugin>-main-agent`.

### Concrete fix

Two possible fix surfaces:

**Option A — Fix in PSS `make-plugin-from-profile`:**
- File: PSS binary (upstream `Emasoft/perfect-skill-suggester`)
- Change: When generating `agents/<plugin>-main-agent.md`, set frontmatter `name: <plugin>-main-agent` instead of `name: <plugin>`

**Option B — Fix in Haephestos persona (preferred, since PSS is upstream):**
- File: `agents/haephestos-creation-helper.md` (in `Emasoft/ai-maestro-plugin` marketplace, plugin `ai-maestro`)
- Change: Add explicit post-build step 6b: "After PSS generates the main-agent file, verify that its frontmatter `name:` field equals `<plugin>-main-agent`. If not, use Edit to change it."
- Add to the end of the agent persona: "QUAD-IDENTITY CHECK: before calling publish-plugin, run `head -3 agents/<plugin>-main-agent.md` and confirm the `name:` line says `<plugin>-main-agent`, not `<plugin>`. If wrong, fix it with Edit before proceeding."

**Option C — Fix in publish-plugin API (belt-and-braces):**
- File: `app/api/agents/creation-helper/publish-plugin/route.ts`
- Change: Before validation, automatically rewrite the main-agent frontmatter `name:` field to match the expected value. This is safe because the validation rule is deterministic and the fix is mechanical. Users shouldn't need to know about this corner of the quad-identity rule.

Recommended: **Option B** (Haephestos persona update) + **Option C** (auto-fix in API).

### Verification

After fix:
```bash
# Create a plugin via Haephestos
# Then verify:
head -3 ~/agents/haephestos/build/<plugin>/agents/<plugin>-main-agent.md
# Expected: name: <plugin>-main-agent (not: name: <plugin>)

# And publish-plugin should succeed on first attempt:
curl -X POST http://localhost:23000/api/agents/creation-helper/publish-plugin \
  -H "Content-Type: application/json" \
  -d '{"pluginDir": "/Users/<user>/agents/haephestos/build/<plugin>"}'
# Expected: 200 {"success": true}
```

### Priority rationale

**P0 (BLOCKER)**: every Haephestos plugin creation currently fails on publish until someone manually fixes the frontmatter. This is a 100% failure rate on the first-attempt publish, requiring manual coaching every time. The issue is recurring (not a one-off test artifact). Every user who runs Haephestos will hit this.

---

## PROP-P1-001 (P1): No UI path to uninstall local-scope role-plugins

### Problem description

After Haephestos publishes a role-plugin to `~/agents/role-plugins/<plugin>/`, there is no UI affordance to uninstall it. The Plugins Explorer (Settings → Plugins → Marketplaces tab) lists remote GitHub marketplaces only — the local `ai-maestro-local-roles-marketplace` is NOT listed as a card. Users must resort to direct API calls (`DELETE /api/agents/role-plugins?name=<X>`) or filesystem `rm -rf`.

### Root cause analysis

`/api/settings/marketplaces` enumerates only marketplaces registered via `claude plugin marketplace add …`. The local role-plugins marketplace (`ai-maestro-local-roles-marketplace`, directory-based at `~/agents/role-plugins/`) is registered with Claude CLI but may not be returned by this endpoint, or is filtered out by the UI. Additionally, the Plugins Explorer UI (`components/settings/GlobalElementsSection.tsx`) expects marketplaces with a remote source, and may not render local directory-based marketplaces.

### Concrete fix

1. File: `app/api/settings/marketplaces/route.ts` — ensure the local role-plugins marketplace is included in the response, with a sentinel type marker (e.g. `type: "local-directory"`)
2. File: `components/settings/MarketplaceManager.tsx` — render local-directory marketplaces as first-class cards with an "Uninstall" button for each plugin, wired to `DELETE /api/agents/role-plugins?name=<X>`
3. File: `components/settings/GlobalElementsSection.tsx` — in the Plugins tab, add a "Local Role-Plugins" section that lists plugins from `~/agents/role-plugins/` with per-plugin uninstall buttons

### Verification

After fix:
1. Create a plugin via Haephestos (e.g. `test-plugin`)
2. Navigate to Settings → Plugins → Marketplaces tab
3. Verify `ai-maestro-local-roles-marketplace` card is visible
4. Expand the card; verify `test-plugin` entry is listed
5. Click "Uninstall" next to `test-plugin`
6. Verify sudo password modal appears (strict route)
7. Enter governance password; verify plugin is removed from list AND from `~/agents/role-plugins/`

### Priority rationale

**P1**: blocks intuitive user management of Haephestos-created plugins. Workaround exists (API call), but it requires knowledge of the endpoint and isn't discoverable. Not blocking plugin creation itself — only cleanup.

---

## PROP-P1-002 (P1): Publish validation should auto-fix the main-agent frontmatter

### Problem description

Related to PROP-P0-001. The publish-plugin API validates the quad-identity rule strictly and rejects with HTTP 422. But the mismatch (`name: <plugin>` vs expected `name: <plugin>-main-agent`) is a mechanical fix that the API could apply automatically — the rule is deterministic.

### Root cause analysis

`app/api/agents/creation-helper/publish-plugin/route.ts` (or the validator it calls) rejects the file on validation failure rather than auto-correcting. Strict validation is correct for unusual violations, but this specific violation is so predictable that auto-fix is safer than rejection.

### Concrete fix

- File: `app/api/agents/creation-helper/publish-plugin/route.ts`
- Change: Before running the quad-identity check, auto-fix the main-agent frontmatter `name:` field to match the expected value. Log the auto-fix as a warning in the response so users know it happened.

```ts
// Before publishing, auto-fix main-agent frontmatter name
const mainAgentPath = path.join(pluginDir, 'agents', `${pluginName}-main-agent.md`);
const content = await fs.readFile(mainAgentPath, 'utf8');
const expectedName = `${pluginName}-main-agent`;
const fixed = content.replace(
  /^(---\n(?:.*\n)*?name:\s*)[^\n]+/m,
  `$1${expectedName}`
);
if (fixed !== content) {
  await fs.writeFile(mainAgentPath, fixed, 'utf8');
  warnings.push(`Auto-fixed main-agent frontmatter: name → "${expectedName}"`);
}
```

### Verification

After fix, the publish step should succeed on first attempt even when PSS produces the wrong frontmatter (until PROP-P0-001 fix lands in PSS upstream).

### Priority rationale

**P1**: belt-and-braces fix that makes Haephestos usable-out-of-the-box without coaching. Complements PROP-P0-001 rather than replaces it (root-fix in PSS is still preferred).

---

## PROP-P2-001 (P2): Scenario SCEN-004 needs v3.0 rewrite for Haephestos cleanup

### Problem description

Scenario file v2.0 S031 instructs: "In the sidebar HELPERS section, if `_aim-creation-helper` still shows as a registered agent, click it. In the Profile panel, open Advanced tab → Danger Zone → Delete Agent."

This is not possible as written. The Haephestos embedded view's "Profile" button opens the Haephestos-specific TOML viewer, NOT the standard agent Profile panel. Haephestos has no "Danger Zone" / "Delete Agent" UI.

### Root cause analysis

Haephestos is an ephemeral agent and is designed to be cleaned up via dedicated lifecycle endpoints:
- `POST /api/agents/creation-helper/cleanup` (the production beforeunload/visibilitychange hook)
- Auto-cleanup on browser tab close (5-layer safeguard per CLAUDE.md)

The normal agent lifecycle UI (Profile → Danger Zone → Delete Agent) is NOT meant to apply to Haephestos. The scenario author wrote S031 by analogy with SCEN-001/002/003 agent cleanup, but Haephestos is different.

### Concrete fix

- File: `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md`
- Bump version to "3.0"
- Rewrite S031: "Navigate away from Haephestos (e.g., click on another agent, or navigate to /settings). Verify that the Haephestos cleanup hook fires: tmux session killed, workspace removed, .claude/projects/-Users-*-agents-haephestos/ removed, registry entry removed."
- Optional: Replace the S031 verification with polling `GET /api/agents` for the absence of `_aim-creation-helper`.
- S032 "Purge Haephestos cemetery entry" — update to: "Verify cemetery does NOT contain `_aim-creation-helper` (Haephestos cleanup does not archive)."

### Verification

After rewrite, the scenario runs cleanly without adaptation for S031/S032.

### Priority rationale

**P2**: scenario authoring bug, not a code bug. The scenario was still pass-able via adaptation, but the file-as-written is misleading.

---

## PROP-P2-002 (P2): Haephestos persona should not search for auth tokens

### Problem description

During the plugin build step, Haephestos repeatedly runs Bash commands trying to find "session cookies", "auth tokens", "API keys" to call the publish-plugin API itself. This is wasted context and wasted tool-use cycles. The user (or another agent) should call the publish API — not Haephestos.

### Root cause analysis

Haephestos's persona doesn't clearly delegate the "publish" step. The agent thinks it needs to make HTTP calls itself, but it has no authentication context (subagents never have API keys). Users or a higher-privilege agent must call the API.

### Concrete fix

- File: `agents/haephestos-creation-helper.md` (in `Emasoft/ai-maestro-plugin` marketplace)
- Add to persona: "You do NOT call the publish-plugin API yourself. You do NOT need auth tokens or session cookies. When the plugin is ready to publish, write a signal file at `~/agents/haephestos/creation-signal.json` with `{status: 'ready', pluginDir: '<path>'}` and instruct the user to click the Publish button in the dashboard (or the calling agent to call `POST /api/agents/creation-helper/publish-plugin`)."

### Verification

After fix, Haephestos generates the plugin, writes the signal file, and stops. No env inspections, no token searches.

### Priority rationale

**P2**: UX degradation + wasted context but scenario still completes. The workaround is visible coaching during testing.

---

## PROP-P3-001 (P3): Haephestos should verify Edit tool results

### Problem description

When Haephestos's Edit tool failed with "Pattern did not match any content", Haephestos reported "Done" to the user anyway. The user only discovered the failure via the subsequent publish HTTP 422.

### Root cause analysis

Claude Code's Edit tool writes a tool_result even on pattern mismatch (it returns a message but no file change). Haephestos's persona doesn't require it to check the tool_result before claiming success.

### Concrete fix

- File: `agents/haephestos-creation-helper.md`
- Add to persona: "After every Edit tool call, check the tool_result. If it says 'Pattern did not match any content', do NOT claim success — retry with a more specific old_string, or use Read first to see exact file content."

### Verification

After fix, Haephestos no longer claims false success on failed edits.

### Priority rationale

**P3**: generic Claude Code UX concern, minor improvement.

---

## PROP-P3-002 (P3): Prompt Builder "Send" button doesn't route to xterm

### Problem description

`components/HaephestosEmbeddedView.tsx` → Prompt Builder textarea + "Send" button does NOT reliably forward the message to the Haephestos xterm. Scenario automation had to fall back to direct xterm keystrokes (`textarea.nth(0).focus()` + `keyboard.type` + `Enter`).

### Root cause analysis

Possible causes:
- Send button only fires a synthetic event that React `onSubmit` ignores
- The "Inject into Chat" vs "Send" paths differ; "Send" may only push to the Prompt Builder queue, not the xterm pipe
- Scenario test's click + waitForTimeout(500) is too tight; the event pipeline needs more time

### Concrete fix

- File: `components/HaephestosEmbeddedView.tsx`
- Add explicit unit test: clicking Send with text in the textarea should dispatch the message to the xterm via the Haephestos message-handler hook.
- If the "Inject into Chat" vs "Send" distinction is intentional (Inject = file refs, Send = free text), document it clearly in the component and in the scenario file.

### Verification

A direct unit test + a scenario re-run that uses the Send button successfully.

### Priority rationale

**P3**: scenario automation can work around this with direct xterm keystrokes. Improvement is about consistency + discoverability.

---

## PROP-P3-003 (P3): PSS binary crashes with "Unhandled node type: string"

### Problem description

Recurring message from the PSS binary during make-plugin operations:

```
Unhandled node type: string
Do you want to proceed? 1. Yes  2. No
```

This appeared in multiple tool-use steps during this run. The plugin still got generated, but the error pollutes the UX and may indicate a silent data-loss bug.

### Root cause analysis

Likely an upstream PSS bug. It may be printing an unhandled AST node type during its .agent.toml → plugin build step, indicating an uncovered branch of the PSS parser.

### Concrete fix

- File: PSS binary (upstream `Emasoft/perfect-skill-suggester`)
- Report to upstream: include the .agent.toml input that triggers the message, the exact PSS command line, and the PSS version (3.2.4 in this run).
- Add a note in the ai-maestro-plugin's perfect-skill-suggester wrapper skill that this message is expected and benign when seen alongside a successful plugin generation.

### Verification

After upstream fix, the message disappears.

### Priority rationale

**P3**: cosmetic / UX noise. No functional impact observed in this run.

---

## Summary by Fix Surface

| Surface | Proposals | Priority |
|---------|-----------|----------|
| `Emasoft/ai-maestro-plugin` → `agents/haephestos-creation-helper.md` (persona) | PROP-P0-001 (Option B), PROP-P2-002, PROP-P3-001 | P0+P2+P3 |
| `app/api/agents/creation-helper/publish-plugin/route.ts` | PROP-P0-001 (Option C), PROP-P1-002 | P0+P1 |
| `app/api/settings/marketplaces/route.ts` + related UI | PROP-P1-001 | P1 |
| `components/settings/MarketplaceManager.tsx` + `GlobalElementsSection.tsx` | PROP-P1-001 | P1 |
| `components/HaephestosEmbeddedView.tsx` | PROP-P3-002 | P3 |
| Upstream PSS binary | PROP-P0-001 (Option A), PROP-P3-003 | P0+P3 |
| `tests/scenarios/SCEN-004_haephestos-plugin-creation.scen.md` | PROP-P2-001 | P2 |

**Total: 1 P0, 2 P1, 2 P2, 3 P3 = 8 proposals**

The single P0 (PROP-P0-001) is the only blocker and has 3 redundant fix paths. Landing any one of them fixes the publish-on-first-try problem. Landing all three provides defense-in-depth.
