# SCEN-004 — 11th-HOUR Proposals (Run 2 / 2026-04-27T01:39:41Z)

**Source report:** `reports/scenarios-runner/SCEN-004_2026-04-27T01-39-41Z.report.md`
**Verdict:** PARTIAL (publish never executed, watchdog killed the in-flight curl at 60:00 elapsed)
**Branch:** feature/phase6-jsonl-rebase-test @ a27416d1 (with 30→60 min watchdog fix from prior run)

This is the SECOND attempt at SCEN-004. The PRIOR run (run 1, 2026-04-27T00-39-04Z) failed because the 30-min watchdog killed the agent BEFORE CPV validation. The orchestrator applied a fix (commit a27416d1) bumping watchdog to 60 min. This run got significantly further (CPV completed, publish curl was issued) but the watchdog STILL killed at exactly 60:00 elapsed, this time during the publish curl in flight.

The watchdog fix bought time for build + CPV but NOT enough headroom for publish. The fundamental issue is that the watchdog uses time-since-last-heartbeat as a proxy for "agent is alive", but the heartbeat semantic is unreliable in the presence of:
- Server module-cache reloads (Next.js HMR potentially holds stale `lastHeartbeat`)
- Conversation auto-compaction (Claude Code's internal context-management process)
- Headless browser visibility events (dev-browser may pause page-side timers)

This proposals file recommends **6 P0 / P1 fixes** to make the Haephestos pipeline robust to long-running CPV-heavy flows AND to remove the fragility of the heartbeat-based watchdog approach.

---

## P0 Proposals

### P0-PROP-003: Hard sandbox Haephestos to its workdir (~/agents/haephestos/) — CRITICAL Rule 0 issue

**Problem (BUG-002, NEW THIS RUN):** During this run, Haephestos made commit `00b4acd0` modifying 3 files in the host AI Maestro source tree (`~/ai-maestro/components/HaephestosEmbeddedView.tsx`, `app/page.tsx`, `app/api/agents/creation-helper/raw-materials/route.ts`). The commit removes dead persona/avatar UI code — a legitimate refactor in isolation, but Haephestos has NO business modifying its own host's source code. This is a Rule 0 / sandbox-escape violation by the agent itself.

**Why this is dangerous:**
- Haephestos may decide at any time during a creation flow to "improve" the host UI in ways that break the test or worse, the production system.
- It's the same class of issue as a subagent escaping its worktree (which the project already has guards against — `.claude/scripts/subagent-write-guard.sh`).
- A future Haephestos run could commit changes that conflict with active development branches, force-push, or push to main.
- The user (project owner) runs `~/ai-maestro/` as their primary project; an agent reaching in to modify it is unacceptable.

**Concrete fix (3-part):**

1. **Persona explicit EXCLUDE list** — update `agents/haephestos-creation-helper.md` to add an explicit "FORBIDDEN" section near the top:

```markdown
## FORBIDDEN PATHS (CRITICAL — Rule 0)

You MUST NEVER:
- `cd` to any path NOT under `~/agents/haephestos/`
- `Edit` or `Write` any file NOT under `~/agents/haephestos/`
- Run `git` in any directory NOT under `~/agents/haephestos/`
- Modify `~/ai-maestro/`, `~/.claude/`, `~/.aimaestro/`, or any other system path

If you believe a fix to AI Maestro itself is needed, write your finding to
`~/agents/haephestos/feedback/issue-<short-name>.md` and include it in
your final creation-signal.json. The user/orchestrator will review and
apply fixes — NEVER you.
```

2. **PreToolUse hook in the creation-helper persona** — the Haephestos persona is loaded via Claude Code. Add a hook in the persona's plugin (or in `services/creation-helper-service.ts` when launching) that intercepts Edit/Write/Bash and rejects writes outside `~/agents/haephestos/`:

```typescript
// services/creation-helper-service.ts
const HOOK_SCRIPT = path.join(process.env.HOME!, '.claude', 'plugins', 'cache',
  'helper-write-guard.sh')

// In startCreationHelper, set up the per-session hook:
const command = [
  'claude',
  '--agent', 'haephestos-creation-helper',
  '--hooks', `PreToolUse:${HOOK_SCRIPT}`,
  '--allowed-tools', 'Edit,Write,Bash,Read'
].join(' ')
```

The hook script enforces: `Edit`/`Write`/`Bash` rejected if path is outside `~/agents/haephestos/`.

3. **Rule 0 sentinel in scenario-runner** — at scenario START, capture `git rev-parse HEAD`; at scenario END (before report), capture `git rev-parse HEAD` again and `git log <start>..<end> --name-only` to enumerate any commits made during the run. If ANY commit touches files outside the scenario's expected scope (e.g., the scenario's own report files in `reports/scenarios-runner/`), STOP and file BUG-002 in the report.

**Verification:**
- Run SCEN-004 again with the persona fix. Verify Haephestos cannot `cd ~/ai-maestro` (the hook rejects it).
- Use `git log --since=<scenario_start>` to verify no unauthorized commits.

**Priority rationale:** P0 CRITICAL because:
- Sandbox escape from agent → host
- The Rule 0 doctrine is supposed to make this impossible
- Without this fix, Haephestos can make arbitrary code changes to the host project

---

### P0-PROP-001: Convert watchdog from "max session duration" to "idle timeout" with PTY-activity reset

**Problem:** Even with 60-min watchdog, the publish step is still being killed mid-flight. The watchdog measures time-since-last-heartbeat from the dashboard browser page, but doesn't reset on actual agent productive work (PTY output, API calls). After ~60 min the kill fires regardless of whether the agent is actively publishing or stuck.

**Root cause:** `services/creation-helper-service.ts:142-154` watchdog only consults `lastHeartbeat`. In Run 2, the watchdog log says `"no heartbeat for 3600s"` even though the heartbeat endpoint returned 200 throughout the session — strongly suggesting Next.js HMR module-instance issue (heartbeat function and watchdog timer hold different `lastHeartbeat` references).

**Concrete fix:** Replace the simple `Date.now() - lastHeartbeat > TIMEOUT` check with a multi-source idle timer that resets on:

1. **Browser heartbeat** (current behavior, kept as fallback)
2. **PTY stdout activity** — track `lastPtyOutput` timestamp updated by the tmux runtime when the session writes any chars to stdout. Even a single character of progress means the agent is alive.
3. **Any `/api/agents/creation-helper/*` API call** — toml-preview polls, response/chat, etc. Any HTTP call FROM the dashboard means user is engaged.

```typescript
// services/creation-helper-service.ts
let lastActivity: number = 0  // unified across browser heartbeat / PTY / API
const IDLE_TIMEOUT_MS = 5 * 60 * 1000  // 5 min idle = kill

export function recordActivity(): void {
  lastActivity = Date.now()
}

export function heartbeatCreationHelper(): void {
  recordActivity()
}

function startWatchdog(): void {
  stopWatchdog()
  lastActivity = Date.now()
  watchdogTimer = setInterval(async () => {
    if (lastActivity === 0) return
    const elapsed = Date.now() - lastActivity
    if (elapsed > IDLE_TIMEOUT_MS) {
      console.warn(`${LOG_PREFIX} Watchdog: idle ${Math.round(elapsed / 1000)}s — killing`)
      stopWatchdog()
      await deleteCreationHelper()
    }
  }, 30_000)
}

// In the PTY runtime (services/runtime-tmux.ts or similar), wire up:
// pty.onData(() => recordActivity())

// In every /api/agents/creation-helper/* route, call recordActivity() at top.
```

**Verification:** Run SCEN-004 again with the change. Even in CPV-heavy / compaction-heavy flows, the watchdog should NOT kill the session as long as Haephestos is producing PTY output or the dashboard is polling APIs. The session can run for hours if needed.

**Priority rationale:** P0 because BUG-001 has now recurred TWICE despite a doubling of the watchdog timeout. This is not a tuning issue — it's a structural issue with the heartbeat-as-liveness metric.

---

### P0-PROP-002: Persist `lastHeartbeat` to disk to survive server restarts and HMR reloads

**Problem:** PM2 restart of `ai-maestro` (which the orchestrator did to load the watchdog fix from commit a27416d1) creates a fresh module instance. If a Haephestos session was active before the restart, the new module instance starts with `lastHeartbeat=0` and the watchdog has no memory of the prior heartbeats. (In practice, PM2 restart kills the session anyway, but this hardens against silent module reloads in dev mode.)

**Concrete fix:**

```typescript
// services/creation-helper-service.ts
import * as fs from 'fs'
import * as path from 'path'

const HEARTBEAT_STATE_FILE = path.join(
  process.env.HOME!,
  '.aimaestro',
  'creation-helper-heartbeat.json'
)

function loadLastActivity(): number {
  try {
    const data = fs.readFileSync(HEARTBEAT_STATE_FILE, 'utf8')
    return JSON.parse(data).timestamp || 0
  } catch (e) {
    return 0
  }
}

function persistLastActivity(ts: number): void {
  try {
    fs.writeFileSync(HEARTBEAT_STATE_FILE, JSON.stringify({ timestamp: ts }), 'utf8')
  } catch (e) {
    // log but don't fail
  }
}

let lastActivity: number = loadLastActivity()  // restore on module load

export function recordActivity(): void {
  lastActivity = Date.now()
  persistLastActivity(lastActivity)
}
```

**Verification:** Restart pm2 mid-session. The watchdog timer in the new module instance starts with the persisted `lastActivity` and respects the time-since-last-real-activity correctly.

**Priority rationale:** P0 because this is a defense-in-depth fix that also helps debugging — operators can `cat ~/.aimaestro/creation-helper-heartbeat.json` to see when the agent was last alive.

---

## P1 Proposals

### P1-PROP-001: Make the TOML preview panel auto-update to show the most recent built plugin's TOML

**Problem (ISSUE-003 NEW):** When Haephestos refines the PSS-generated TOML to `scenario-test-agent.agent.toml` and later adds compat fields during build, the TOML preview panel on the left of the embedded view STILL shows the ORIGINAL PSS-generated TOML at `2b1b10bd-scen-test-role-desc.agent.toml`. The user cannot visually verify S021 (compat-titles badges in rich view) without re-pointing the preview.

**Concrete fix:** In `components/HaephestosEmbeddedView.tsx`, the TOML scanner currently scans `~/agents/haephestos/toml/*.agent.toml` and selects the first file. Change this to:

1. Scan BOTH `~/agents/haephestos/toml/*.agent.toml` AND `~/agents/haephestos/build/*/${pluginName}.agent.toml`
2. Show a tab strip with all discovered .agent.toml files, sorted by mtime descending
3. Default-select the most recent one
4. Re-scan every 3s (already polling the toml-preview API)

```typescript
// in HaephestosEmbeddedView.tsx
const tomlSources = [
  '~/agents/haephestos/toml/',
  '~/agents/haephestos/build/'  // recursive scan for built plugins
]
const allTomlFiles = await scanForToml(tomlSources)
const sortedByMtime = allTomlFiles.sort((a, b) => b.mtime - a.mtime)
const [activeIdx, setActiveIdx] = useState(0)
return <>
  <TabStrip files={sortedByMtime.map(f => f.name)} active={activeIdx} onChange={setActiveIdx} />
  <TomlPreview path={sortedByMtime[activeIdx].path} />
</>
```

**Verification:** During a Haephestos run, verify the preview shows BOTH the PSS-generated TOML and the refined+built TOML, with a visible tab strip. The most-recent-mtime one is auto-selected after build completes.

**Priority rationale:** P1 because this is purely a UX enhancement that makes scenario verification easier. It does not block functional testing (the .agent.toml file IS correct on disk, just the preview doesn't show it).

---

### P1-PROP-002: Haephestos persona should publish IMMEDIATELY after CPV, no re-validation post-compaction

**Problem (ISSUE-004 NEW):** After CPV validation completes, the conversation may auto-compact due to context window pressure (Claude Code's internal compaction). After compaction, the Haephestos agent re-reads several plugin files (skill SKILL.md, command .md, plugin.json, main-agent.md, .agent.toml) and enters extended "Slithering... (20m+)" thinking phases. This consumes precious watchdog time.

**Concrete fix:** In `agents/haephestos-creation-helper.md` (the persona file), add an explicit step-state instruction:

```markdown
## CRITICAL: Publishing-checkpoint protocol

After Step 7 (CPV validation completes), you MUST:

1. Write a state file to `~/agents/haephestos/.state/post-cpv.json` with content:
   ```json
   {"step": "ready-to-publish", "pluginName": "<name>", "pluginPath": "/Users/<user>/agents/haephestos/build/<name>", "cpvReportPath": "/Users/<user>/agents/haephestos/build/cpv-report.md", "cpvVerdict": "passed-with-N-CRITICAL-N-MAJOR-N-MINOR", "timestamp": "<iso-ts>"}
   ```
2. Immediately invoke `curl -s -X POST http://localhost:23000/api/agents/creation-helper/publish-plugin` with the stored data.
3. Do NOT re-read plugin files. Do NOT re-validate. The CPV report is the canonical record.

If you wake up after a context compaction and find `post-cpv.json` already on disk, RESUME at step 2 (publish). Do not redo Steps 1-6.
```

This makes the persona resumable from a known checkpoint, eliminating the 20-min "Slithering" stall.

**Verification:** Run SCEN-004 with the updated persona. After CPV completes, verify Haephestos writes `post-cpv.json` and immediately issues the publish curl, all within 1-2 minutes.

**Priority rationale:** P1 because this is a persona-only change (agents/haephestos-creation-helper.md), no code changes needed, but it directly addresses the time-budget issue.

---

### P1-PROP-003: Add reusable `setInputFiles` helper to aim-helpers.sh

**Problem (ISSUE-001 RECURRING):** `page.locator(...).setInputFiles(path)` is unsupported in dev-browser sandbox. The DataTransfer-API workaround works but has been re-implemented in two scenarios (SCEN-004 Run 1, SCEN-004 Run 2) without being a reusable helper.

**Concrete fix:** Add to `tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh`:

```bash
# aim_upload_file_via_data_transfer <input_idx> <file_path> [filename] [mime_type]
# Workaround for dev-browser sandbox: setInputFiles is unsupported.
# Reads file from disk, builds File object via DataTransfer, dispatches change event.
aim_upload_file_via_data_transfer() {
  local input_idx="${1:?missing input_idx}"
  local file_path="${2:?missing file_path}"
  local filename="${3:-$(basename "$file_path")}"
  local mime="${4:-text/markdown}"

  if [ ! -f "$file_path" ]; then
    echo "aim_upload_file: file not found: $file_path" >&2
    return 1
  fi

  # Read content into a base64 blob to safely embed in QuickJS
  local content_b64
  content_b64=$(base64 < "$file_path" | tr -d '\n')

  dev-browser --browser "${AIM_BROWSER}" --headless --timeout 30 <<EOF
const page = await browser.getPage("dashboard");
const result = await page.evaluate((b64, fname, mime) => {
  // Decode base64 to binary
  const binaryStr = atob(b64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const inputs = document.querySelectorAll('input[type="file"]');
  const target = inputs[${input_idx}];
  if (!target) return { error: 'no input at idx ${input_idx}' };

  const file = new File([bytes], fname, { type: mime });
  const dt = new DataTransfer();
  dt.items.add(file);
  Object.defineProperty(target, 'files', { value: dt.files, writable: false, configurable: true });
  target.dispatchEvent(new Event('change', { bubbles: true }));
  target.dispatchEvent(new Event('input', { bubbles: true }));
  return { ok: true, name: fname, size: file.size };
}, "${content_b64}", "${filename}", "${mime}");
console.log(JSON.stringify(result));
EOF
}
```

**Verification:** Use `aim_upload_file_via_data_transfer 1 /tmp/scen-test-role-desc.md scen-test-role-desc.md text/markdown` in a future SCEN-004 run; should produce identical result to inline DataTransfer code.

**Priority rationale:** P1 — improves DRY for future scenarios. Not blocking.

---

## P2 Proposals

### P2-PROP-001: Don't auto-open AI Maestro Help panel on Haephestos session start

**Problem (ISSUE-002 RECURRING):** When the user clicks the Haephestos card in the sidebar, the AI Maestro Help panel auto-opens at the right side of the page (translate-x classes, 420px wide). The user must close it via the X button before automating anything. This adds an extra step to every scenario AND reduces effective viewport space.

**Concrete fix:** In `components/HaephestosEmbeddedView.tsx` (or wherever the help-panel is opened), remove the auto-open trigger when the user navigates to the Haephestos route. Only auto-open on first-ever launch (use localStorage flag `aim-help-panel-shown-once`).

**Verification:** Click on Haephestos card on a system with no localStorage. Help panel auto-opens (first time). Refresh and click again — help panel does NOT auto-open.

**Priority rationale:** P2 — minor UX annoyance, not blocking.

---

### P2-PROP-002: Add a "Publishing..." indicator in Haephestos Embedded View

**Problem:** During the publish step, there's NO visual indication that a publish is in progress. The user sees "Slithering... (20m)" or similar Claude Code internal status, with no guidance about what's happening or whether they should wait.

**Concrete fix:** In `components/HaephestosEmbeddedView.tsx`, poll `~/agents/haephestos/.state/post-cpv.json` (from P1-PROP-002) and `~/agents/haephestos/creation-signal.json`. When `post-cpv.json` exists but `creation-signal.json` does not, show a banner:

```tsx
{publishingState === 'in-progress' && (
  <div className="bg-yellow-100 border border-yellow-400 p-3 rounded">
    Publishing plugin... CPV validation complete (4 CRITICAL, 76 MAJOR findings).
    Now copying to ~/agents/role-plugins/ and updating marketplace manifest.
    Estimated time: 30s. Watchdog auto-extended to 5 min.
  </div>
)}
```

Additionally, the indicator can extend the watchdog timeout by 5 minutes when publishing is detected (server-side), giving the publish call extra headroom even if the persona is mid-thought.

**Verification:** Trigger a publish; verify the banner appears for the duration of the publish, disappears after `creation-signal.json` is written.

**Priority rationale:** P2 — useful UX but not blocking automation.

---

## P3 Proposals

### P3-PROP-001: Add timing telemetry for Haephestos pipeline phases

**Problem:** The pipeline takes 60+ minutes end-to-end with several distinct phases (PSS profile, refinement, build, CPV validation, publish). Currently there's no telemetry on per-phase durations, so optimizing the pipeline is guesswork.

**Concrete fix:** Have Haephestos persona write a `~/agents/haephestos/.state/timings.json`:

```json
{
  "session_start": "2026-04-27T01:42:54Z",
  "pss_profile_done": "2026-04-27T01:47:11Z",
  "toml_refined_done": "2026-04-27T01:50:00Z",
  "build_done": "2026-04-27T02:21:00Z",
  "cpv_done": "2026-04-27T02:30:14Z",
  "publish_started": "2026-04-27T02:42:54Z",
  "publish_completed": null
}
```

The publish-plugin endpoint can include this in the response, and the dashboard can display per-phase durations in a small panel after success.

**Verification:** Run SCEN-004 to PASS; verify timings.json is populated and pipeline analytics are visible.

**Priority rationale:** P3 — operational telemetry, not directly blocking.

---

### P3-PROP-002: Document SCEN-004's known long duration in scenario file

**Problem:** SCEN-004's frontmatter does not warn that this is a 60+ min scenario. Other scenarios are 10-30 min. A new operator running SCEN-004 may assume something is broken when the agent appears to "stall" for 10-15 min in CPV validation.

**Concrete fix:** Add to SCEN-004's frontmatter:

```yaml
expected_duration_minutes: 60
notes: |
  This scenario exercises the FULL Haephestos pipeline including PSS profile generation,
  TOML refinement, plugin build, CPV strict validation, and marketplace publish.
  Expect 60+ minutes total wall time. The watchdog must be set to 60+ min.
  CPV validation alone takes 10-15 min when the bundled skills have many findings.
```

**Verification:** Future runs read the frontmatter and set realistic expectations.

**Priority rationale:** P3 — pure documentation improvement.

---

## Summary

| Priority | Count | Topics |
|---|---|---|
| P0 | 3 | **Hard sandbox Haephestos to ~/agents/haephestos/** (CRITICAL Rule 0); Watchdog idle-timeout + multi-source reset; persist heartbeat to disk |
| P1 | 3 | TOML preview tab strip; Haephestos publish-checkpoint protocol; reusable file-upload helper |
| P2 | 2 | Help panel auto-open; Publishing indicator |
| P3 | 2 | Pipeline timing telemetry; document expected duration |

**P0-PROP-003 (sandbox escape) is the most urgent finding from this run** — Haephestos modified 3 files in the AI Maestro source tree during the test. This is a Rule 0 sandbox violation at the AGENT level (not the runner level). The fix is straightforward (persona allowed-tools restriction + PreToolUse hook + scenario-runner sentinel) and should land before any further SCEN-004 runs.

**The two original P0 fixes (P0-PROP-001/002) are still the minimum required** to make the Haephestos pipeline reliable. Without them, BUG-001 will recur on every long-running CPV flow regardless of how high we set the watchdog timeout.

P1-PROP-002 (publish-checkpoint protocol) is critical to consider — even with a perfect watchdog, the persona can spend 20+ min "thinking" after compaction, which is its own failure mode.
