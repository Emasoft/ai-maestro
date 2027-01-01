# Proposed Improvements — SCEN-027 JSONL Session Browser

**Source report:** reports/scenarios-runner/SCEN-027_2026-04-26T15-45-24Z.report.md
**Run ID:** 20260426T151330Z
**Commit at end:** 967d8d2c (BUG-001 already fixed — landed in this run)
**Branch:** feature/phase6-jsonl-rebase-test

This document lists proposed improvements that arose during SCEN-027.
BUG-001 was already fixed during the run (Rule 4 FIX-AS-YOU-GO). The
remaining items are deferred to Phase 3 user approval per Rule 13.

| Priority | Count | Items |
|----------|-------|-------|
| **P0** | 1 | PROP-001 (regression-prevention test for the cross-worker map fix) |
| **P1** | 3 | PROP-002, PROP-003, PROP-004 |
| **P2** | 2 | PROP-005, PROP-006 |
| **P3** | 1 | PROP-007 |

---

## P0 — PROP-001: Add a regression test for the cross-worker `sidToPath` map staleness

### Problem
SCEN-027 BUG-001 (commit 967d8d2c) was a real production bug that
manifested only under multi-worker Next.js process layouts. There is
currently no automated test that catches "list endpoint populated map A,
range endpoint reads from map B → 404". A single-process Vitest unit
test would NOT have caught it (the `sidToPath` cache works in a single
process). The fix added `?path=` fallback so the route handlers no
longer DEPEND on the in-memory map for correctness — but a regression
test should lock that contract in place.

### Root cause analysis
The original Phase 2 design intended `?path=<abs>` as the authoritative
resolution form (see service comment at services/sessions-browser-service.ts:240-242)
but the route handlers never implemented `?path=` parsing. The team
shipped the in-memory cache as the only resolution path and the bug
slipped through because in tests/dev the routes share a single process.

### Concrete fix
Add an integration test in `tests/scenarios-browser/route-isolation.spec.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { GET as listGET } from '@/app/api/sessions-browser/agents/[id]/sessions/route'
import { POST as rangePOST } from '@/app/api/sessions-browser/sessions/[sid]/range/route'
import { GET as ctxGET } from '@/app/api/sessions-browser/sessions/[sid]/context-breakdown/route'
import { POST as searchPOST } from '@/app/api/sessions-browser/sessions/[sid]/search/route'
import { clearSessionMappings } from '@/services/sessions-browser-service'

describe('SCEN-027 BUG-001 regression: routes resolve sid via ?path= without prior list', () => {
  beforeEach(() => clearSessionMappings())

  it('range/route returns 200 for a valid ?path= even with empty sidToPath map', async () => {
    const sid = 'test-uuid-123'
    const path = '/path/to/test/session.jsonl'
    const url = `http://localhost/api/sessions-browser/sessions/${sid}/range?path=${encodeURIComponent(path)}`
    const req = new Request(url, {
      method: 'POST',
      headers: { 'cookie': '[REDACTED]' },
      body: JSON.stringify({ fromLine: 0, toLine: 10 })
    })
    const res = await rangePOST(req, { params: Promise.resolve({ sid }) })
    // We expect 502/503 (binary missing or path invalid), NOT 404 session_not_found
    expect(res.status).not.toBe(404)
  })

  it('context-breakdown/route same contract', async () => { /* ... */ })
  it('search/route same contract', async () => { /* ... */ })

  it('all three endpoints fall back to map when ?path= absent and map is populated', async () => {
    // record mapping, then call with no ?path=
    // ...
  })
})
```

### Verification command
```bash
yarn test tests/scenarios-browser/route-isolation.spec.ts
```

### Priority rationale
P0 — the underlying bug was a 100% reproducible 404 in production for
ANY multi-worker Next.js deployment. Without this regression test, a
future refactor could re-introduce the dependency on the in-memory map
without anyone noticing until a Tier-1 user files a ticket.

---

## P1 — PROP-002: Make DeleteAgent optionally clean up the Claude project dir under `~/.claude/projects/`

### Problem
After deleting an agent with "Also delete agent folder" checked, the
agent's tmux session, agent registry entry, and `~/agents/<name>/`
folder are removed. But the agent's Claude Code conversation history
under `~/.claude/projects/-Users-*-agents-<name>/` (the JSONL files
+ `.aimidx` sidecars) remains. For test scenarios that create + delete
many agents, these orphan project dirs accumulate.

### Root cause analysis
DeleteAgent (services/element-management-service.ts:4771-4786) is
deliberately scoped to `~/agents/<name>/` per Rule 0 / R20 belt-and-braces
— refusing to delete anything outside that path. That's the right safety
default. But the user-facing delete flow has no opt-in to ALSO remove the
Claude project dir, which is a clearly-related artifact that the user
may want gone.

### Concrete fix
Add a SECOND checkbox in the DeleteAgent confirmation dialog:

> ☐ Also delete this agent's Claude conversation history at
> `~/.claude/projects/-Users-<user>-agents-<name>/`

When checked, the DeleteAgent pipeline (after the registry entry is
gone and the workdir is deleted) computes the project-dir path via the
same `slugifyWorkingDirectory` function used by sessions-browser-service,
verifies the path begins with `<user>/.claude/projects/-Users-<user>-agents-`,
and deletes it.

**File: components/agent-profile/DeleteAgentDialog.tsx (or wherever the dialog lives)**:

```diff
+ const [alsoDeleteClaudeHistory, setAlsoDeleteClaudeHistory] = useState(false)
  // ...
  <Checkbox
    label="Also delete agent folder"
    checked={alsoDeleteFolder}
    onChange={setAlsoDeleteFolder}
  />
+ <Checkbox
+   label="Also delete Claude conversation history (~/.claude/projects/...)"
+   checked={alsoDeleteClaudeHistory}
+   onChange={setAlsoDeleteClaudeHistory}
+   disabled={!alsoDeleteFolder}  // can't have history without the agent dir gone
+ />
```

**File: services/element-management-service.ts (DeleteAgent pipeline)**:

```diff
-  if (alsoDeleteFolder && agent.workingDirectory.startsWith(homeAgentsDir)) {
+  if (alsoDeleteFolder && agent.workingDirectory.startsWith(homeAgentsDir)) {
     await fs.rm(agent.workingDirectory, { recursive: true, force: true })
+    if (alsoDeleteClaudeHistory) {
+      const projectDirSlug = slugifyWorkingDirectory(agent.workingDirectory)
+      const claudeProjectDir = path.join(homedir(), '.claude/projects', projectDirSlug)
+      // R20-style guard: only delete if path is under ~/.claude/projects/-Users-<user>-agents-
+      if (claudeProjectDir.startsWith(path.join(homedir(), '.claude/projects/'))) {
+        await fs.rm(claudeProjectDir, { recursive: true, force: true })
+      }
+    }
   }
```

### Verification command
1. Create test agent, send a message (so JSONL file exists).
2. Delete with both checkboxes checked.
3. `ls ~/.claude/projects/-Users-*-agents-<name>/` should print "No such file or directory".

### Priority rationale
P1 — quality-of-life improvement for power users who churn through test
agents. NOT a bug. Belongs in a non-rushed PR with the safety guard
explicitly tested.

---

## P1 — PROP-003: Fix the broken `freeSpace` percentage display in the Context Breakdown panel

### Problem
The Context Breakdown panel renders `Free space 1.00M(100000000.0%)`.
The 100000000.0% is a clear computation bug — it's `freeSpace * 100`
when freeSpace is `1000000` (token count for 1M context), without the
divide by `modelContextLimit`. The line below correctly says
"100.00% of model context limit", so the value IS available; it's just
the parenthesized inline format that's broken.

### Root cause analysis
Likely in `components/agent-profile/sessions/ContextBreakdownPanel.tsx`
or similar, the inline percentage formatter was written as:

```typescript
const inlinePercent = `${(value * 100).toFixed(1)}%`
```

instead of:

```typescript
const inlinePercent = modelContextLimit > 0
  ? `${((value / modelContextLimit) * 100).toFixed(1)}%`
  : '0.0%'
```

### Concrete fix
1. `grep -rn "100000000\|toFixed(1)%" components/agent-profile/sessions/ -l` to locate the bug.
2. Apply the divide-by-modelContextLimit fix.
3. Add a unit test:
```typescript
it('renders freeSpace percentage as a fraction of modelContextLimit', () => {
  const data = { freeSpace: 500000, modelContextLimit: 1000000, /* ... */ }
  render(<ContextBreakdownPanel data={data} />)
  expect(screen.getByText(/Free space/i)).toBeInTheDocument()
  expect(screen.getByText(/500K\(50.0%\)/i)).toBeInTheDocument() // NOT 50000000.0%
})
```

### Verification command
1. Open Sessions tab on any agent with a JSONL file.
2. Inspect Context Breakdown panel.
3. Free space should display `<value>(X.X%)` where X.X is in [0, 100].

### Priority rationale
P1 — visible cosmetic bug that erodes trust in the panel's other percentages. Trivial fix, high signal value.

---

## P1 — PROP-004: Defer the transcript fetch when `selectedSessionId` is set but the session is not yet in `sessions[]`

### Problem
When a user reloads the dashboard with `?tab=sessions&sid=<uuid>` in the
URL, the `useJsonlSession` hook initializes `selectedSessionId =
readUrlSid()` SYNCHRONOUSLY at first render. The list useEffect dispatches
its fetch on the same first render, but it's async. The transcript
useEffect (depends on `selectedSessionId` + `sessions`) ALSO fires on
the first render with `sessions=[]` — which means `sessions.find(s => s.id === selectedSessionId)?.path` is undefined, so the new `?path=` fix
falls back to the in-memory map, which may not have the entry. The
transcript useEffect re-fires when `sessions` arrives (because we added
`sessions` to the dep array in commit 967d8d2c), so the second
invocation succeeds. But the user sees a brief "range_failed" flash
before the second invocation lands.

### Concrete fix
In `useJsonlSession.ts`, the transcript useEffect at line 461 should
check whether the summary is available before firing:

```diff
   useEffect(() => {
     if (inFlightRef.current) {
       inFlightRef.current.abort()
       inFlightRef.current = null
     }
     setLines([])
     setTotalLines(null)
     setTranscriptError(null)
     nextFromRef.current = 0

     if (!selectedSessionId) return

     // Resolve the session's line count if known from the list
     const summary = sessions.find(s => s.id === selectedSessionId)
+    // Defer the fetch until the list arrives. Without this guard, the
+    // first render after URL-restore can fire a fetch with no `?path=`,
+    // which would hit the in-memory cache (process-local; possibly stale)
+    // and flash a "range_failed:404" before the list-driven re-invocation
+    // succeeds. See SCEN-027 BUG-001 for the underlying cross-worker map
+    // staleness this race interacts with.
+    if (sessions.length === 0) return
+    // (Optionally) if the URL sid is unknown to the list, surface a
+    // "session not in list" error instead of an obscure range_failed.
+    if (!summary) {
+      setTranscriptError('session_not_in_list')
+      return
+    }
     const hintedCount = summary?.messageCount ?? null
     setTotalLines(hintedCount)
     const sessionPath = summary?.path
     // ... rest unchanged ...
   }, [selectedSessionId, sessions, pageSize])
```

### Verification command
1. Load Sessions tab, click row → URL has `?sid=<uuid>`.
2. Hard-reload (Ctrl-R / `page.reload()`).
3. Observe network tab: the FIRST `/range` call should NOT fire until
   the `/agents/<id>/sessions` GET completes.
4. No transient `range_failed:404` in the UI.

### Priority rationale
P1 — race condition on a real user-facing page. Deferring is the
correct architectural approach (don't fetch with insufficient data).

---

## P2 — PROP-005: The aim-helpers `AIM_SCREENSHOTS_ROOT` default points to the deprecated `tests/scenarios/screenshots/`

### Problem
`tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh:27` sets
`AIM_SCREENSHOTS_ROOT="${AIM_SCREENSHOTS_ROOT:-${CLAUDE_PROJECT_DIR:-$(pwd)}/tests/scenarios/screenshots}"`,
which puts screenshots under `tests/scenarios/screenshots/`. As of
2026-04-19 (Rule 10 update), screenshots MUST go under
`reports/scenarios-runner/screenshots/`. Current scenarios manually
override `AIM_SCREENSHOTS_ROOT` in their wrapper — but a scenario
author who forgets to set it will write to the deprecated path.

### Concrete fix
Update `aim-helpers.sh:27` to:
```bash
AIM_SCREENSHOTS_ROOT="${AIM_SCREENSHOTS_ROOT:-${CLAUDE_PROJECT_DIR:-$(pwd)}/reports/scenarios-runner/screenshots}"
```

### Verification command
`grep AIM_SCREENSHOTS_ROOT tests/scenarios/scripts/dev-browser-helpers/aim-helpers.sh` should show `reports/scenarios-runner/screenshots`.

### Priority rationale
P2 — process hygiene. New scenarios authoring without `AIM_SCREENSHOTS_ROOT`
override would write to the wrong path; this is easy to fix.

---

## P2 — PROP-006: Update SCEN-027 scenario file to reflect actual UI behavior

### Problem
Three pieces of authoring drift in `tests/scenarios/SCEN-027_jsonl-session-browser.scen.md`:
1. **S005 says "default title (MEMBER)"** — for No-Team agents, the wizard step 4 shows AUTONOMOUS / MANAGER / MAINTAINER (no MEMBER option).
2. **S018 verification says all `~/.claude/projects/-Users-*-agents-scen027/*.jsonl` files are gone after delete-with-folder** — DeleteAgent only removes `~/agents/<name>/`, not the Claude project dir.
3. **S008 description says "three-pane layout (session list left, transcript center, context panel right)"** — actual UI is one panel layout (all three sections in the right Profile panel column, vertically arranged).

### Concrete fix
Apply these edits to the scenario file:

```diff
-#### S005: Fill the wizard and create the agent
-- **Action:** Step 1 — Persona Name `scen027-jsonl-session-browser`, client `claude`. Step 2 — accept default avatar. Step 3 — default title (MEMBER). Step 4 — default role-plugin ...
+#### S005: Fill the wizard and create the agent
+- **Action:** Step 1 — Pick Claude Code client. Step 2 — Persona Name `scen027-jsonl-session-browser` + Next. Step 3 — No team (Autonomous). Step 4 — AUTONOMOUS title. Step 5 — Auto-create agent folder + Continue. Step 6 — accept auto-assigned `ai-maestro-autonomous-agent` role-plugin + Continue. Step 7 — Create Agent → Let's Go.
```

```diff
 #### S008: Click the Sessions tab
-- **Goal:** Sessions tab becomes active; the three-pane layout (session list on the left, transcript in the center, context panel on the right) renders within 2 s.
+- **Goal:** Sessions tab becomes active. The Profile panel (right column) shows: SESSIONS list with the session-count badge, search input "Search this session…", a transcript area, and a CONTEXT BREAKDOWN section with 7 buckets. If the agent has zero `.jsonl` files, the empty-state message is visible instead.
```

```diff
 #### S018: Delete the test agent via the Danger Zone
-- **Goal:** Agent is removed from the registry, its workdir is deleted, its tmux session is killed, all `.jsonl` files under `~/.claude/projects/-Users-*-agents-scen027-jsonl-session-browser/` are gone (along with any `.aimidx` sidecars)
+- **Goal:** Agent is removed from the registry, its workdir is deleted, its tmux session is killed. The `.jsonl` files under `~/.claude/projects/-Users-*-agents-scen027-jsonl-session-browser/` are PRESERVED by design — DeleteAgent does not touch the Claude project dir (see PROP-002 for an opt-in to also clear those).
```

### Verification command
`yq -r '.steps[] | select(.id == "S008")' tests/scenarios/SCEN-027_jsonl-session-browser.scen.md` (or just re-read the file).

### Priority rationale
P2 — keeps scenario authoring honest. If left, future runs will report "drift" the same way.

---

## P3 — PROP-007: Surface the model name + token totals more prominently in the Sessions transcript header

### Problem
The transcript currently buries `SESSION TOTALS in: 6 · out: 17 · cache: 0 · total: 23` and `17 messages` inline at the top of the message list, in the same font and style as the timestamps. A user scrolling the transcript loses sight of the totals as soon as the first bubble enters view. The model name (`claude-opus-4-7`) is in the Context Breakdown panel only.

### Concrete fix
Make the SESSION TOTALS row sticky at the top of the transcript (like a CSS `position: sticky`) and add the model name to it. Replace:

```tsx
<div className="text-xs text-gray-400 px-3 py-1">
  SESSION TOTALS<br />
  in: {totalIn} · out: {totalOut} · cache: {totalCache} · total: {totalAll}
  <br />{messageCount} messages
</div>
```

with:

```tsx
<div className="sticky top-0 z-10 bg-gray-900/95 backdrop-blur-sm text-xs text-gray-300 px-3 py-2 border-b border-gray-700/50">
  <div className="flex items-center gap-3 flex-wrap">
    <span className="font-semibold">{model || 'unknown model'}</span>
    <span className="text-gray-500">•</span>
    <span>in <strong>{totalIn}</strong></span>
    <span>out <strong>{totalOut}</strong></span>
    <span>cache <strong>{totalCache}</strong></span>
    <span>total <strong>{totalAll}</strong></span>
    <span className="text-gray-500">•</span>
    <span>{messageCount} msgs</span>
  </div>
</div>
```

### Verification command
1. Open Sessions tab on a long session (>50 messages).
2. Scroll down — totals row stays at top.
3. Model name visible inline.

### Priority rationale
P3 — UX polish. Not blocking, but high signal-to-effort.

---

## Summary of recommended sequencing

1. **First (commit-batch 1):** P0-PROP-001 regression test (locks in BUG-001 fix permanently).
2. **Second (commit-batch 2):** P1-PROP-003 (freeSpace percentage), P1-PROP-004 (defer transcript fetch race fix). Both are bug-level fixes the user will see immediately.
3. **Third (commit-batch 3):** P1-PROP-002 (Claude project dir cleanup option) — needs careful safety guard; do separately to avoid bundling a feature with bug fixes.
4. **Fourth (commit-batch 4):** P2-PROP-005, P2-PROP-006 (process hygiene + scenario authoring drift).
5. **Fifth (commit-batch 5):** P3-PROP-007 (UX polish).

All proposals are deferred per Rule 13 — do not implement during the
overnight cron. They wait for explicit user approval and then run in
isolated worktree branches via `scenario-improvement-implementer`.
