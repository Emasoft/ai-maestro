# SCEN-016 11th-HOUR Proposed Improvements

**Generated:** 2026-04-30T09:19:45Z
**Source report:** reports/scenarios-runner/SCEN-016_2026-04-30T09-19-45Z.report.md
**Scenario verdict:** PASS
**Branch:** feature/phase6-jsonl-rebase-test @ 805bacb766586c3ba620a845baf0fb1deefd33eb

This report categorizes proposals by priority (P0 = blocker, P1 = high,
P2 = medium, P3 = nice-to-have). Each proposal includes problem
description, root cause, concrete fix with file paths and line ranges,
verification command, and priority rationale. **The user reviews and
approves these proposals; the scenario runner does NOT implement them.**

---

## P0-PROP-001: Hard-delete should write a Cemetery tombstone row

**Priority rationale:** Consolidates with SCEN-013 P1-PROP-002, SCEN-015
P0-PROP-001, and the same pattern from SCEN-009/10/11/12. This has
appeared in 7+ scenario reports and shows no sign of going away. Without
a cemetery tombstone, there is no audit trail for hard-deleted agents,
which breaks the implicit "agents are immutable history" contract.

### Problem
When a user clicks "Delete Forever" with the "Also delete agent folder"
checkbox ticked, the agent is fully hard-deleted: registry entry removed,
workdir removed, tmux session killed, AMP UUID directory removed, and
`.index.json` mapping removed. **No row is added to the Cemetery.** This
means a sysadmin running `GET /api/agents/cemetery` cannot answer "what
agents have ever existed on this host?" without scraping git history of
`registry.json`.

### Root cause
The `DeleteAgent` pipeline in
`services/element-management-service.ts` has two branches:
- **Soft delete** (no folder cb): writes a cemetery row, then removes
  registry entry, keeps the folder.
- **Hard delete** (folder cb): removes everything but **skips the
  cemetery write** because the design assumed "hard delete = totally
  forgotten."

In practice, this design choice loses information. Even a hard-deleted
agent should leave a tombstone (`hardDeleted: true, deletedAt, name`)
so the audit trail survives.

### Concrete fix

File: `services/element-management-service.ts`
Function: `DeleteAgent`
Approximate location: where `alsoDeleteFolder=true` branches off

Add a single line BEFORE the registry/folder removal:

```typescript
// Always write a cemetery tombstone, even for hard-delete
await writeCemeteryEntry({
  name: agent.name,
  deletedAt: new Date().toISOString(),
  hardDeleted: alsoDeleteFolder,  // distinguish hard from soft
  workdir: agent.workingDirectory,
  governanceTitle: agent.governanceTitle,
  program: agent.program
});
```

Then update the Cemetery UI to show a "Hard-deleted" badge for rows
where `hardDeleted: true` so the user knows recovery is impossible.

### Verification

```bash
# Run SCEN-016 to delete an agent with folder
# Then check cemetery:
curl -sf http://localhost:23000/api/agents/cemetery | \
  jq '.entries[] | select(.name == "scen016-r18-test")'
# Should show: { "name": "scen016-r18-test", "hardDeleted": true, ... }
```

---

## P1-PROP-001: Replace Program EditableField with a typed dropdown

**Priority rationale:** UX risk + data integrity. A user could type
`code` instead of `codex` (typo) and the auto-save would PATCH it. The
ChangeClient pipeline likely validates server-side, but the round-trip
is wasteful. A dropdown of the 5 supported clients eliminates the
typo class entirely.

### Problem
The Program field in Profile → Overview → Work Configuration is an
`EditableField` (free-text input). Users could type any string. This
became a usability hazard during SCEN-016: I had to type `codex`
exactly, lower-case, with no trailing spaces. The pipeline succeeded,
but a typo would have produced a 400 error AFTER the sudo modal was
already confirmed (one-shot token wasted).

### Root cause
`components/AgentProfile.tsx:781-787` uses `EditableField` for the
Program field. The original design treated it as a free-form CLI
binary path, but in v0.27+ the system enforces a strict allowlist:
`claude | codex | gemini | opencode | kiro`.

### Concrete fix

File: `components/AgentProfile.tsx`
Lines: 781-787 (Program EditableField)

Replace:

```tsx
<EditableField
  label="Program"
  value={agent.program}
  onChange={(value) => updateField('program', value)}
  icon={<Briefcase className="w-4 h-4" />}
  flashActive={flashFields.has('program')}
/>
```

With a new `EditableSelect` component:

```tsx
<EditableSelect
  label="Program"
  value={agent.program}
  options={[
    { value: 'claude', label: 'Claude Code' },
    { value: 'codex', label: 'Codex' },
    { value: 'gemini', label: 'Gemini CLI' },
    { value: 'opencode', label: 'OpenCode' },
    { value: 'kiro', label: 'Kiro' }
  ]}
  onChange={(value) => updateField('program', value)}
  icon={<Briefcase className="w-4 h-4" />}
  flashActive={flashFields.has('program')}
  warning="Changing client triggers ChangeClient R18 pipeline (uninstall + emit + install)"
/>
```

Add `EditableSelect` component near `EditableField` definition. Wire
sudoFetch the same way EditableField does.

### Verification
- Open agent profile → Overview → Work Configuration
- Click Program field
- Verify a dropdown appears with 5 options
- Type-ahead should work (`co` → Codex)
- Selecting a different option triggers sudo modal → ChangeClient pipeline

---

## P1-PROP-002: Show "client mismatch" banner when running tmux differs from registry program

**Priority rationale:** Confusing UX, will generate user-reported "bugs".
After ChangeClient succeeds, the existing tmux session keeps running
the OLD client binary. The agent's `program` field says `codex` but
the terminal output is still showing Claude. There's no visual cue
that the user needs to click Restart.

### Problem
Observed during SCEN-016 step S022: After `ChangeClient` set
`program=codex`, the agent's tmux session was still running `claude`.
The Restart button is visible, but a casual user could miss it.

### Root cause
The agent profile has no banner or warning when:
1. `agent.program` says `codex`
2. The actual tmux pane content shows Claude is running

This information is available — the WebSocket activity stream + the
registry — but not synthesized into a single user-facing alert.

### Concrete fix

File: `components/AgentProfile.tsx`
Approximate location: top of profile panel, above the tabs

Add a state variable:

```tsx
const [clientMismatch, setClientMismatch] = useState(false)

useEffect(() => {
  if (!agent || !sessionActivity) return
  // Cross-reference: agent.program vs what the terminal banner says
  // Look for "claude" or "codex" string in the recent terminal output
  const recentTerminalText = sessionActivity.recentText || ''
  const tmuxRunning = (
    recentTerminalText.toLowerCase().includes('claude') ? 'claude' :
    recentTerminalText.toLowerCase().includes('codex') ? 'codex' : null
  )
  if (tmuxRunning && tmuxRunning !== agent.program) {
    setClientMismatch(true)
  } else {
    setClientMismatch(false)
  }
}, [agent?.program, sessionActivity?.recentText])

// Render banner:
{clientMismatch && (
  <div className="bg-amber-500/10 border border-amber-500 text-amber-300 px-4 py-2 rounded-lg mb-4">
    <strong>Client mismatch:</strong> agent.program is "{agent.program}"
    but the terminal is still running the previous client. Click Restart
    in Work Configuration to launch {agent.program}.
  </div>
)}
```

### Verification
- Run SCEN-016 to do a Claude→Codex change
- After ChangeClient, observe agent profile shows yellow banner
- Click Restart → banner disappears

---

## P1-PROP-003: Move Program field from Overview to Config tab

**Priority rationale:** Information architecture. The "Config" tab in
the v0.29+ UI is named "Config" but actually shows only Role Plugin
settings. Meanwhile Program/Client lives in Overview's "WORK
CONFIGURATION" expandable. Logically, "what client am I running" is a
config-tab concern, not an overview-tab concern.

### Problem
The S014 step said "Click Config tab" assuming Program lives there.
In reality:
- Config tab → Role Plugin selector + skills/agents/hooks counts
- Overview tab → WORK CONFIGURATION (collapsed) → Program / Model / etc.

This split surprised the scenario authoring AND would surprise an
end user who expects "client = config".

### Root cause
Refactor history: when Profile was redesigned, Role Plugin moved out
of Overview into its own Config tab. Program, Model, Task Description
stayed in Overview. The naming "Config" became misleading.

### Concrete fix

File: `components/AgentProfile.tsx`

Move the WORK CONFIGURATION block (Program, Model, Task Description,
Program Args, Sidebar Tags) from the Overview tab JSX into the Config
tab JSX. Rename the existing Config tab content to "Role Plugin" or
merge them under "Config" with two sub-sections.

Alternatively, rename the Config tab to "Role Plugin" and keep
Program/Model in Overview (less invasive).

### Verification
- Open Profile → Config
- See Program EditableField + Role Plugin selector + skills/agents counts in one tab
- Overview tab should still show identity, sessions, deployment, etc., but NOT Program

---

## P2-PROP-001: API local-config should return real install location, not canonical marketplace

**Priority rationale:** Tooling clarity. Downstream tools (CLIs, MCP
servers, scripts) that read `/local-config` to find a plugin's files
might look in the wrong directory because the API reports the
canonical marketplace name (`ai-maestro-plugins`) regardless of
whether the actual install is the Claude or Codex emission.

### Problem
Observed at S020: After Codex conversion, `GET
/api/agents/{id}/local-config` returned plugins with
`marketplace: "ai-maestro-plugins"` even though the real install is at
`~/agents/core-plugins/codex-core-marketplace/ai-maestro-plugin-codex/`.

### Root cause
The `scanAgentLocalConfig()` function in
`services/agent-local-config-service.ts` reads the canonical plugin
name from the install marker but reports the SOURCE marketplace, not
the LOCAL emission marketplace.

### Concrete fix

File: `services/agent-local-config-service.ts`
Function: `scanAgentLocalConfig()`

Add an `installSource` field next to `marketplace`:

```typescript
{
  name: "ai-maestro-plugin",
  marketplace: "ai-maestro-plugins",  // canonical source
  installSource: "local-codex-core-marketplace",  // actual install location
  installPath: "~/core-plugins/codex-core-marketplace/ai-maestro-plugin-codex",
  // ...
}
```

Update consumers to prefer `installSource`/`installPath` when the
client is non-Claude.

### Verification
```bash
curl -sf http://localhost:23000/api/agents/{codex-agent-id}/local-config | \
  jq '.plugins[].installSource'
# Should print "local-codex-core-marketplace" for Codex agents
```

---

## P2-PROP-002: Add a "Convert preview" before sudo prompt for Program change

**Priority rationale:** Risk transparency. Right now, clicking a
Program change → sudo modal → confirm immediately runs the entire
ChangeClient pipeline (uninstall + IR conversion + emit + install).
For a heavy plugin set, this can take 10+ seconds during which the
user has no visibility. A preview dialog showing "I will: (1) uninstall
N Claude plugins, (2) emit M Codex plugins, (3) install M plugins"
would give the user a chance to abort before sudo is consumed.

### Problem
A casual user might not realize that switching Program triggers a
full plugin reconciliation. They expect "change a string, save",
not "uninstall + reinstall everything".

### Root cause
The ChangeClient pipeline is invoked silently from the EditableField
auto-save → sudoFetch retry loop. There's no opportunity for the user
to see the impact before committing.

### Concrete fix

File: `components/AgentProfile.tsx`

Wrap the Program field's onChange in a confirmation dialog:

```tsx
const onProgramChange = async (newProgram: string) => {
  if (newProgram === agent.program) return
  // Pre-flight: ask the server what would happen
  const preview = await fetch(`/api/agents/${agentId}/preview-client-change`, {
    method: 'POST',
    body: JSON.stringify({ newProgram })
  }).then(r => r.json())
  // Show dialog
  const confirmed = await showConfirmDialog({
    title: `Change client to ${newProgram}?`,
    body: (
      <ul>
        <li>Uninstall {preview.uninstallCount} {agent.program} plugins</li>
        <li>Emit and install {preview.installCount} {newProgram} plugins</li>
        <li>Restart will be required</li>
      </ul>
    )
  })
  if (!confirmed) return
  // Now actually save
  updateField('program', newProgram)
}
```

Add `app/api/agents/[id]/preview-client-change/route.ts` that runs
the snapshot + resolveConversionPlan logic but returns counts WITHOUT
actually uninstalling/installing.

### Verification
- Change Program field
- Dialog appears showing counts
- Cancel = no changes
- Confirm = sudo modal → real ChangeClient runs

---

## P2-PROP-003: Add an installed-plugins API endpoint per client type

**Priority rationale:** Convenience for downstream tooling. Right now,
to find which plugins are installed for which client, you have to
read multiple paths: `~/.claude/plugins/cache/...`,
`~/agents/<name>/.codex/installed-plugins/...`, etc. A unified API
would simplify this.

### Concrete fix

Add `GET /api/agents/{id}/installed-plugins?client=codex` that returns
the list of plugins actually installed for that client at the agent's
workdir.

```typescript
// app/api/agents/[id]/installed-plugins/route.ts
export async function GET(req, { params }) {
  const agentId = params.id
  const url = new URL(req.url)
  const client = url.searchParams.get('client') || agent.program
  const adapter = getClientAdapter(client)
  const installed = await adapter.listInstalledPlugins(agent.workingDirectory)
  return Response.json({ installed })
}
```

### Verification
```bash
curl -sf http://localhost:23000/api/agents/{id}/installed-plugins?client=codex | jq
# Should show: { "installed": [{ "name": "ai-maestro-plugin", "clientType": "codex", "installedAt": "..." }, ...] }
```

---

## P3-PROP-001: Universal IR YAML file should be `.yml` extension

**Priority rationale:** Cosmetic. The file `plugin-universal-ir.yaml`
contains JSON content (not YAML). Either rename to `.json` (correct)
or convert to YAML (the file's extension promises YAML, the parser
expects JSON). Right now, IDEs treat `.yaml` files as YAML, but
parsing the JSON content as YAML works coincidentally because JSON
is a subset of YAML 1.2. This will surprise someone someday.

### Concrete fix

File: `services/plugin-storage-service.ts`

Either:
- (a) Rename to `plugin-universal-ir.json` and update all references
- (b) Convert to actual YAML format using `yaml.dump()` instead of `JSON.stringify()`

(a) is the easier fix. (b) provides better human readability of the IR
files for inspection and debug.

### Verification
- File ext matches content
- Parser still works
- IDEs syntax-highlight correctly

---

## P3-PROP-002: Add a "rollback" button next to Restart after ChangeClient

**Priority rationale:** Safety net for UX errors. If the user
accidentally changed Claude → Codex and realizes it before clicking
Restart (the old tmux is still running with claude), they could click
"Rollback" to reverse the program change. Otherwise, they have to
manually edit Program back to "claude" and re-run the full ChangeClient
pipeline.

### Concrete fix

After a successful ChangeClient pipeline, store the previous
`program` value in a field like `agent.previousProgram`. Show a
"Rollback to {previousProgram}" button next to Restart for 5 minutes
(or until the user clicks Restart).

This is low priority because (a) the user just confirmed sudo, so they
intended the change, and (b) running the inverse pipeline is the same
work either way.

---

## Summary

| ID | Priority | Description | Touch points |
|----|----------|-------------|--------------|
| P0-PROP-001 | P0 | Hard-delete cemetery tombstone | element-management-service.ts |
| P1-PROP-001 | P1 | Replace Program EditableField with typed dropdown | AgentProfile.tsx |
| P1-PROP-002 | P1 | Client-mismatch banner | AgentProfile.tsx |
| P1-PROP-003 | P1 | Move Program to Config tab (or rename Config to Role Plugin) | AgentProfile.tsx |
| P2-PROP-001 | P2 | local-config installSource field | agent-local-config-service.ts |
| P2-PROP-002 | P2 | Pre-flight preview dialog | AgentProfile.tsx + new API |
| P2-PROP-003 | P2 | /api/agents/{id}/installed-plugins endpoint | new route |
| P3-PROP-001 | P3 | IR file .yml vs .json extension fix | plugin-storage-service.ts |
| P3-PROP-002 | P3 | Rollback button after ChangeClient | AgentProfile.tsx + element-management-service.ts |

Total: 1 P0, 3 P1, 3 P2, 2 P3 = 9 proposals.

The P0 (cemetery tombstone) consolidates with proposals from
SCEN-009/10/11/12/13/15. It is overdue for implementation.
