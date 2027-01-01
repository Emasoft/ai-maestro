# SCEN-004 Run 3 — Proposed Improvements

**Source report:** `reports/scenarios-runner/SCEN-004_2026-04-27T03-06-03Z.report.md`  
**Run ID:** 20260427T031300Z  
**Branch:** feature/phase6-jsonl-rebase-test @ 2e06a59b  
**Verdict:** PASS (33 PASS / 0 FAIL / 1 PARTIAL / 1 DEFERRED)

This run was the FIRST PASS of SCEN-004 in three attempts. The watchdog v2 fix (commits a27416d1 + 2e06a59b) is verified working. However, the run also exposed:

1. A real cleanup gap (P0): no UI/API for removing a published role-plugin from the local marketplace source
2. A permission-prompt fatigue issue (P0): 43 manual approvals during Haephestos's pipeline
3. A TOML preview locking issue (P1, carried from Run 2)
4. An auth session cookie expiry on STATE-WIPE (P1)
5. Robustness improvements for long-running pipelines (P2)

---

## P0-PROP-001: Add UI + API path for removing locally-published role-plugin

### Problem description

When Haephestos publishes a custom role-plugin via `POST /api/agents/creation-helper/publish-plugin`, the plugin is copied to `~/agents/role-plugins/<name>/` AND registered in `~/agents/role-plugins/.claude-plugin/marketplace.json`. There is currently NO UI path or API endpoint for the inverse operation.

The Settings → Extensions → MARKETPLACES tab shows 280 marketplaces from `/api/settings/marketplaces`, but does NOT include `ai-maestro-local-roles-marketplace` (which is queried via a different API: `/api/agents/role-plugins`).

The DELETE `/api/agents/role-plugins/install` endpoint requires `agentDir` and is for removing a plugin from a specific AGENT's working dir — not for unpublishing from the marketplace source.

### Root cause analysis

The publish/unpublish pair was never completed. R20.31 in CLAUDE.md states:
> AI Maestro NEVER deletes from the 3 source containers; removing a source folder is a manual user action, outside AI Maestro's scope

This was a deliberate design choice for the predefined plugins, but creates a cleanup gap for HAEPHESTOS-PUBLISHED plugins. SCEN-004 specifically tests Haephestos publishing a TEST plugin. There's no way to remove that test plugin from source short of manual `rm -rf` (which the runner's write-guard prevents — and rightly so).

### Concrete fix

**Two-part fix needed:**

#### Part 1: New API endpoint

Add to `app/api/agents/role-plugins/marketplace/route.ts`:

```typescript
/**
 * DELETE /api/agents/role-plugins/marketplace
 * Removes a Haephestos-published role-plugin from the local marketplace source.
 * 
 * - Removes folder ~/agents/role-plugins/<name>/
 * - Removes entry from ~/agents/role-plugins/.claude-plugin/marketplace.json
 * - Calls `claude plugin marketplace update ai-maestro-local-roles-marketplace`
 * 
 * Strict route — requires fresh sudo token.
 * Refuses to delete predefined plugins (those are GitHub-sourced).
 */
export async function DELETE(req: NextRequest) {
  // Require sudo token (strict route)
  const sudoErr = requireSudoToken(req, 'DELETE', '/api/agents/role-plugins/marketplace');
  if (sudoErr) return sudoErr;

  const auth = requireAuth(req);
  if (!auth.ok) return auth.error;

  const body = await req.json();
  if (!body.pluginName) return NextResponse.json({error: 'pluginName required'}, {status: 400});

  // Refuse if it's a predefined plugin
  if (PREDEFINED_ROLE_PLUGINS[body.pluginName]) {
    return NextResponse.json({error: 'Cannot remove predefined plugin'}, {status: 400});
  }

  // Verify it exists in local marketplace
  const pluginDir = join(homedir(), 'agents', 'role-plugins', body.pluginName);
  if (!existsSync(pluginDir)) {
    return NextResponse.json({error: 'Plugin not found in local marketplace'}, {status: 404});
  }

  // Remove folder
  await rm(pluginDir, {recursive: true});

  // Update manifest
  const manifestPath = join(homedir(), 'agents', 'role-plugins', '.claude-plugin', 'marketplace.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf-8'));
  manifest.plugins = manifest.plugins.filter((p: any) => p.name !== body.pluginName);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  // Refresh CLI's cache
  await execFileAsync('claude', ['plugin', 'marketplace', 'update', 'ai-maestro-local-roles-marketplace']);

  return NextResponse.json({success: true});
}
```

Also register it in `security-registry.json` under `strict`.

#### Part 2: New UI section

Add a new collapsible card to **Settings → Extensions → MARKETPLACES** tab listing the local AI Maestro marketplace alongside the others, but specially marked as "local" (no GitHub URL, locked from delete). Each plugin under it has an "Uninstall" button that calls the DELETE endpoint above. The button should:
1. Open the sudo password modal
2. Confirm by typing the plugin name (`scenario-test-agent`-style)
3. Call DELETE
4. Refresh the marketplace card

Alternatively add a NEW tab "Local Marketplace" alongside Components/Plugins/Marketplaces if cluttering the Marketplaces tab is undesirable.

### Verification command

After implementation:
```bash
# As scenario:
1. Haephestos publishes a test plugin
2. Click Settings → Extensions → MARKETPLACES → Local Marketplace card
3. Find scenario-test-agent → click Uninstall
4. Sudo modal → password → Confirm
5. Verify plugin gone from `GET /api/agents/role-plugins`
6. Verify ~/agents/role-plugins/scenario-test-agent/ folder removed
7. Verify marketplace.json no longer contains entry
```

### Priority rationale

P0 because: (a) it directly blocks SCEN-004 cleanup completion, (b) any test that exercises the publish flow leaves a permanent residue without admin intervention, (c) regular users have NO way to retract a published plugin if they made a mistake, (d) without it the local-marketplace grows unboundedly over time.

---

## P0-PROP-002: Reduce permission-prompt fatigue during Haephestos pipeline

### Problem description

Haephestos's build + CPV pipeline triggers ~43 permission prompts during a typical run. Each prompt is a "Do you want to proceed? 1. Yes / 2. No / Esc to cancel" gate that requires the user to type "1" + Enter. Without an automated approve-loop, a real user would face a 50-minute pipeline punctuated by 43 manual interventions every 30-60 seconds.

In Run 3 the runner's auto-approve-loop (`/tmp/scen004-approve-loop.sh`) handled this transparently, but a real user wouldn't have such tooling.

### Root cause analysis

The Haephestos persona has `programArgs: "--dangerously-skip-permissions"` in its registry entry, but that flag is for the wrapper, not for tool-call auto-approval. Claude Code's permission system still prompts for tools (Bash, Write, Edit) even with that flag — the flag only suppresses some kinds of confirmations.

Looking at the persona's `allowed-tools` whitelist (in the role-plugin's main-agent .md):
- It doesn't have a comprehensive list covering all the bash subcommands Haephestos invokes
- Each new bash command requires a fresh permission check

### Concrete fix

**Two-part fix:**

#### Part 1: Comprehensive allowed-tools whitelist for Haephestos

Edit `~/.claude/plugins/cache/<marketplace>/ai-maestro-helpers/agents/haephestos-creation-helper.md` (or its source repo) to expand `allowed-tools`:

```yaml
allowed-tools:
  - Read
  - Write
  - Edit
  - Bash(mkdir:*)
  - Bash(find:*)
  - Bash(ls:*)
  - Bash(cat:*)
  - Bash(grep:*)
  - Bash(cd:*)
  - Bash(echo:*)
  - Bash(jq:*)
  - Bash(curl:*)
  - Bash(uv:*)
  - Bash(rm:*)
  - Bash(cp:*)
  - Bash(mv:*)
  - Bash(chmod:*)
  - Glob
  - Grep
  - Agent
  - WebFetch
  - claude-plugins-validation:plugin-validator
  - claude-plugins-validation:plugin-fixer
  - perfect-skill-suggester:pss-make-plugin-from-profile
```

This should cover most of the bash commands Haephestos issues.

#### Part 2: Session-mode auto-approve flag for ephemeral helpers

Add a new configuration to `services/creation-helper-service.ts` that, for ephemeral helper sessions only (NOT regular agents), passes a `--auto-approve-tools` flag to Claude Code if the session lifetime is bounded (e.g., < 2 hours).

This is similar to `--dangerously-skip-permissions` but more specific. It applies only to:
- `_aim-creation-helper` (Haephestos)
- Other future ephemeral helpers

### Verification command

```bash
# After fix, run SCEN-004:
# - Count permission prompts during run (target: < 5 instead of 43)
# - Verify scenario completes without auto-approve-loop
```

### Priority rationale

P0 because: (a) the user experience is degraded — 43 manual clicks over 50 minutes is unusable, (b) the run-3 auto-approve-loop is a workaround that wouldn't work for a non-test user, (c) it's a barrier to actual user adoption of Haephestos.

---

## P1-PROP-001: TOML preview panel — show ALL .agent.toml files with tab strip

### Problem description (carried from Run 2)

The dashboard TOML preview panel locks onto the FIRST scanned `.agent.toml` it finds at `~/agents/haephestos/toml/`. After Haephestos refines the TOML and builds the plugin (creating a new file at `~/agents/haephestos/build/scenario-test-agent/scenario-test-agent.agent.toml`), the preview panel does NOT update to show the built TOML.

This means S021 (verify compat badges) cannot be visually verified in the preview — only by reading the disk file.

### Root cause analysis

The dashboard polls `GET /api/agents/creation-helper/toml-preview?path=~/agents/haephestos/toml/` every 5 seconds. The endpoint returns the first .agent.toml file it finds. After build, the canonical TOML is at a DIFFERENT path (`~/agents/haephestos/build/<plugin-name>/<plugin-name>.agent.toml`), but the dashboard keeps polling the original path.

### Concrete fix

Modify `components/HaephestosEmbeddedView.tsx`:

1. Scan BOTH `~/agents/haephestos/toml/` AND `~/agents/haephestos/build/*/` for .agent.toml files
2. Display a tab strip at the top of the TOML preview panel listing all found files (e.g., "agent-description (PSS)" / "scenario-test-agent (built)")
3. Auto-select the most recent file (newest mtime)
4. Allow the user to click a tab to switch

Alternatively, use a single tab but show a "View built plugin" button next to the preview that pivots to the built TOML when available.

### Verification command

```bash
# After fix, run SCEN-004 and verify:
# - PSS-generated TOML shown initially
# - After Haephestos completes refinement+build, preview switches to built TOML
# - Compat badges (Titles, Clients) visible in rich view of the built TOML
```

### Priority rationale

P1 because the data IS verifiable on disk; this is a UX completeness issue, not a correctness issue. But it directly affects scenarios that need to verify compat fields visually.

---

## P1-PROP-002: STATE-WIPE should preserve auth session cookies (or scenario should re-login automatically)

### Problem description

When STATE-WIPE restored the registry/governance/teams state during cleanup, the dashboard's session cookie became invalid, forcing the runner to re-authenticate via the LoginGate before continuing. This breaks the "the dashboard is logged in throughout the run" assumption that scenarios make.

### Root cause analysis

The session cookie's signing key (or session-store entry) likely depends on data in `~/.aimaestro/governance.json` or `~/.aimaestro/auth/`. When governance.json is restored, the running cookie no longer validates.

### Concrete fix

**Option A**: STATE-WIPE backups should include `~/.aimaestro/auth/sessions.json` (or the equivalent file storing valid session cookies). On restore, that file is also replayed.

**Option B**: After every STATE-WIPE restore, the scenario runner re-authenticates explicitly (the runner already does this in Run 3 — but it should be documented in the scenario file).

**Option C**: Add a "session-aware restore" mode to `scenario-restore.sh` that detects state changes and triggers an immediate re-auth via dev-browser before proceeding.

### Verification command

After implementation:
```bash
# Run SCEN-004
# Observe: no LoginGate forced re-auth between Phase 0 and Phase 7
# OR observe: scenario runner explicitly re-authenticates with logged event
```

### Priority rationale

P1 because: (a) it's a smooth UX issue affecting test reliability, (b) the runner's adaptive re-login workaround means it's not blocking, (c) but this gap could mask real auth bugs in future runs.

---

## P1-PROP-003: Add publish-checkpoint protocol to survive auto-compaction

### Problem description (carried from Run 2)

Although Run 3 finished at 117k/200k tokens (under threshold), Run 2 hit auto-compaction at ~120k. After compaction, Haephestos re-read files and entered extended "Slithering... (20m+)" thinking. For longer/heavier scenarios, this could resurface and cause the watchdog (now 120-min ceiling) to actually trigger.

### Root cause analysis

Claude Code's auto-compaction kicks in around 120k tokens. The compacted context loses the in-flight build state. Haephestos has no way to checkpoint its work and resume.

### Concrete fix

Add to Haephestos persona:

```markdown
## Auto-compaction recovery protocol

If the build pipeline reaches step 6 (publish), the agent MUST first write a 
checkpoint file at `~/agents/haephestos/.checkpoint.json`:

\`\`\`json
{
  "step": "publish",
  "buildPath": "~/agents/haephestos/build/<plugin>",
  "tomlPath": "~/agents/haephestos/build/<plugin>/<plugin>.agent.toml",
  "cpvStatus": "0 critical 0 major 0 minor",
  "timestamp": "2026-04-27T03:52:00Z"
}
\`\`\`

If the agent receives a "What should Claude do instead?" prompt indicating
post-compaction recovery, the FIRST thing it does is:
1. Read `~/agents/haephestos/.checkpoint.json`
2. If found AND step="publish", skip directly to publish-via-curl
3. NEVER restart from PSS step
```

### Verification command

```bash
# Run a deliberately-large scenario test and verify checkpoint recovery
```

### Priority rationale

P1 because: (a) Run 3 didn't hit it, (b) but a single 200k-token run will hit it, (c) the watchdog v2 ceiling is now 120 min so we have headroom, but compaction stalls eat that headroom.

---

## P2-PROP-001: Document the dev-browser DataTransfer trick in scenario-runner agent docs

### Problem description

The dev-browser sandbox does NOT support `page.locator(...).setInputFiles('/path')`. The runner had to use the `new File([content]) + DataTransfer + dispatchEvent('change')` workaround to upload files.

This is non-obvious and the next runner agent may waste time discovering it.

### Concrete fix

Add to `.claude/agents/scenario-runner.md` Phase C "Execute the scenario":

```markdown
### File upload workaround (dev-browser sandbox limitation)

If a scenario step requires uploading a file via `<input type=file>`, do NOT
use `page.locator(...).setInputFiles('/tmp/foo.md')` — the dev-browser sandbox
does not support that method. Instead use this pattern from inside `page.evaluate`:

\`\`\`javascript
const file = new File([content], filename, { type: 'text/markdown' });
const dt = new DataTransfer();
dt.items.add(file);
target.files = dt.files;
target.dispatchEvent(new Event('change', { bubbles: true }));
\`\`\`

The file is materialized in-browser, the input's `files` property is set,
and the change event triggers React's onChange handler.
```

### Priority rationale

P2 because: (a) the runner's MEMORY.md captures this, (b) it's a documentation improvement, not a correctness issue.

---

## P2-PROP-002: Add a `cleanupTestArtifacts` extended cleanup helper

### Problem description

The `cleanup-SCEN-004.sh` script only restores files in rewipe-list. It does NOT remove test artifacts that landed outside rewipe-list, like:
- `~/agents/role-plugins/<test-plugin>/` 
- `marketplace.json` entry
- Any other test artifacts the scenario-runner write-guard prevents from being cleaned in-band

### Concrete fix

Add a per-scenario `cleanup-extra-SCEN-NNN.sh` (optional, only invoked if present) that runs as a post-restore hook with elevated privileges. It would:
1. Read a manifest of "test artifacts to remove" from the scenario's frontmatter (new field `cleanup-extra:`)
2. Verify each artifact's path is "test-prefixed" (e.g., starts with `scen` or `_aim-`)
3. Remove the artifact

For SCEN-004 specifically:
```yaml
cleanup-extra:
  - { type: "rolemarketplace-plugin", name: "scenario-test-agent" }
```

The wrapper then runs:
```bash
rm -rf ~/agents/role-plugins/scenario-test-agent/
# Update marketplace.json to remove the entry
# Run claude plugin marketplace update
```

### Priority rationale

P2 because the same effect can be achieved by P0-PROP-001's UI path. This is a fallback in case P0-PROP-001 takes longer to ship.

---

## P3-PROP-001: Improve the runner's write-guard to allow writes under `~/agents/<test-prefix>/`

### Problem description

The current scenarios write-guard at `.claude/scripts/subagent-write-guard.sh` blocks writes to `~/agents/role-plugins/...` because it's not in `PROJECT_ROOT_ABS` or `/tmp`. This prevents the runner from cleaning up test artifacts that land there.

### Root cause analysis

Lines 256-266 of the guard list explicit forbidden prefixes (`~/ai-maestro/`, `~/.claude/`, `~/.aimaestro/`, `~/Code/`). But the path-rejection in lines 367-383 (rm/mkdir/touch/...) uses `is_allowed_path` which only allows project root or /tmp.

`~/agents/role-plugins/scenario-test-agent/` is neither forbidden NOR explicitly allowed. The default fall-through is "block". This is correct security posture but creates a cleanup gap.

### Concrete fix

Add to `is_allowed_path` a third allow-rule for test-prefixed paths under `~/agents/`:

```bash
# 3. Test artifacts under ~/agents/ — only paths matching the test-prefix
#    pattern are allowed. This lets the scenario runner clean up test
#    artifacts that landed in ~/agents/role-plugins/<test-prefix>/ without
#    opening up access to user-owned agents.
case "$abs" in
    "$HOME"/agents/role-plugins/scen*) return 0 ;;
    "$HOME"/agents/role-plugins/scenario-*) return 0 ;;
    "$HOME"/agents/scen*-*/* ) return 0 ;;
    "$HOME"/agents/_aim-*/* ) return 0 ;;
esac
```

This narrowly opens up writes to test-prefixed artifact paths while preserving the rule's intent.

### Priority rationale

P3 because: (a) once P0-PROP-001 (UI uninstall) ships, the runner won't NEED to clean up this directly, (b) this is a security-posture change that needs careful review.

---

## Summary

| Priority | Title | Status |
|----------|-------|--------|
| P0 | UI + API for removing locally-published role-plugin | Filed |
| P0 | Reduce permission-prompt fatigue (43 prompts → < 5) | Filed |
| P1 | TOML preview panel — show all `.agent.toml` files (carried) | Filed |
| P1 | STATE-WIPE preserve session cookies (carried) | Filed |
| P1 | Publish checkpoint to survive compaction (carried) | Filed |
| P2 | Document DataTransfer trick in agent docs | Filed |
| P2 | `cleanup-extra-SCEN-NNN.sh` helper | Filed |
| P3 | Allow writes to test-prefixed paths under `~/agents/` | Filed |

**Total: 2 P0, 3 P1, 2 P2, 1 P3 = 8 proposals.**

The two P0s (UI uninstall + permission fatigue) should be the priority queue. P1 carries from Run 2 reflect that the architectural improvements proposed there are still relevant.
