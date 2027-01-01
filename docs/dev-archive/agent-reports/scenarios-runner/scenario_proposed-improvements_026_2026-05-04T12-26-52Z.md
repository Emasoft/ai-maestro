---
scenario: SCEN-026_codex-plugin-install-uninstall
based_on_report: reports/scenarios-runner/SCEN-026_2026-05-04T12-26-52Z.report.md
verdict: STUCK
generated_at: 2026-05-04T12:26:52Z
total_proposals: 7
priority_breakdown:
  P0: 2
  P1: 3
  P2: 1
  P3: 1
---

# 11th-HOUR Proposals — SCEN-026 Codex Plugin Install/Uninstall

This file accompanies the SCEN-026 STUCK report. It enumerates concrete fixes
required to make the scenario runnable, plus broader improvements exposed by
the diagnostic phase.

The scenario is split into two largely-independent flows:

- **Phases 1-3** — Codex agent creation + auto-emitted role-plugin lifecycle.
  Code path partially implemented; blocked by name-suffix and marketplace-name
  discrepancies (P0-PROP-002, P1-PROP-001).
- **Phases 4-5** — Regular Codex plugin install/uninstall via Settings →
  Plugins Explorer "+ Add Marketplace" → "Local directory". Cannot be tested
  as written; the UI option doesn't exist and the HTTP route rejects local
  paths (P0-PROP-001).

A separate (and IMO harder) decision is whether Phases 4-5 should be tested
through the dev-browser headless setup at all, given that the scenario's
"Click Browse → file picker" interaction cannot be driven by a sandboxed
QuickJS script — see the decision tradeoff in P0-PROP-001 below.

---

## P0 (highest priority, blocks scenario)

### P0-PROP-001 — Allow `+ Add Marketplace` to accept a local-directory path, not only GitHub URLs

**Scenario:** SCEN-026 Phase 4 (S019 onward) and any other scenario that wants
to register a fixture-backed marketplace.

**Problem:**

The `Settings → Plugins Explorer → Marketplaces` panel only supports
registering a marketplace from a GitHub URL. The placeholder is fixed at
`Add marketplace from GitHub URL...` (`components/settings/MarketplaceManager.tsx:354`),
and the API route `POST /api/settings/marketplaces`
action `add-marketplace` rejects any value that doesn't match
`/github\.com\/([^/]+\/[^/]+)/i` (`app/api/settings/marketplaces/route.ts:1295-1338`).
This forces SCEN-026 (and any local-fixture-driven scenario) to either go
through GitHub or fail at S019.

The underlying pipeline already supports local paths. Look at
`services/element-management-service.ts:3066-3083` and
`services/element-management-service.ts:3085-3113`:

```ts
export async function CreateMarketplace(desired: {
  name: string
  source: { repo: string } | { path: string }
}, authContext: AuthContext): Promise<ChangeResult> { ... }

// inside ChangeMarketplace G03:
if (desired.action === 'add') {
  const source = desired.source!
  const sourceArg = 'repo' in source ? source.repo : source.path
  await execFileAsync('claude', ['plugin', 'marketplace', 'add', sourceArg], { timeout: 120000 })
}
```

So the wiring is 90% in place — only the route and UI need to expose the
existing capability.

**Root cause:** The route was extended in SCEN-019 BUG-001 (2026-04-30) to
correctly compute the marketplace name as `owner-repo`, but the `path` source
case was never reached because the regex unconditionally rejects non-GitHub
inputs. The UI has never had a "Local directory" affordance.

**Proposed fix:**

1. **Backend** (`app/api/settings/marketplaces/route.ts:1295-1338`):
   Accept a `path` field in the body alongside `url`. When `path` is provided,
   skip the GitHub-URL regex and route through `CreateMarketplace({ name,
   source: { path } })`. Compute marketplace name from the directory's
   `marketplace.json` if present, otherwise from `path.basename`.

   ```ts
   async function handleAddMarketplace(body: { url?: string; path?: string }) {
     if (!body.url && !body.path) {
       return NextResponse.json({ error: 'url or path is required' }, { status: 400 })
     }

     // GitHub URL branch (existing)
     if (body.url) {
       const match = body.url.match(/github\.com\/([^/]+\/[^/]+)/i)
       if (!match) {
         return NextResponse.json({ error: 'Invalid GitHub URL' }, { status: 400 })
       }
       const repo = match[1].replace(/\.git$/, '')
       const marketplaceName = repo.replace('/', '-')
       const result = await CreateMarketplace(
         { name: marketplaceName, source: { repo } },
         { isSystemOwner: true as const }
       )
       // ... existing handling
       return NextResponse.json({ success: true, action: 'add-marketplace', marketplaceName, repo })
     }

     // Local-path branch (new)
     const localPath = body.path!
     // Derive marketplace name: prefer .claude-plugin/marketplace.json:name, then basename
     let marketplaceName = path.basename(localPath)
     try {
       const mpJsonPath = path.join(localPath, '.claude-plugin', 'marketplace.json')
       if (existsSync(mpJsonPath)) {
         const mpJson = JSON.parse(await readFile(mpJsonPath, 'utf8'))
         if (mpJson.name) marketplaceName = mpJson.name
       }
     } catch { /* fall through to basename */ }

     // Sanitize: must match /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/ per pipeline G01
     if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(marketplaceName)) {
       return NextResponse.json({
         error: `Derived marketplace name "${marketplaceName}" is invalid. Provide a folder whose .claude-plugin/marketplace.json has a valid name, or rename the folder.`,
       }, { status: 400 })
     }

     const result = await CreateMarketplace(
       { name: marketplaceName, source: { path: localPath } },
       { isSystemOwner: true as const }
     )
     if (!result.success) {
       const errStr = String(result.error || '')
       if (errStr.includes('already') || errStr.includes('exists')) {
         return NextResponse.json({ error: `Marketplace "${marketplaceName}" already exists` }, { status: 409 })
       }
       return NextResponse.json({ error: `Failed to add marketplace: ${errStr.substring(0, 500)}` }, { status: 500 })
     }

     // Stamp extraKnownMarketplaces with source: { source: 'local', path }
     const settings = await readJsonSafe(SETTINGS_PATH) || {}
     const ekm = (settings.extraKnownMarketplaces || {}) as Record<string, unknown>
     ekm[marketplaceName] = { source: { source: 'local', path: localPath } }
     settings.extraKnownMarketplaces = ekm
     await writeFile(SETTINGS_PATH, JSON.stringify(settings, null, 2) + '\n')

     return NextResponse.json({ success: true, action: 'add-marketplace', marketplaceName, path: localPath })
   }
   ```

2. **UI** (`components/settings/MarketplaceManager.tsx:340-380` area):
   Replace the single text input with a small radio toggle (or two inputs)
   for `GitHub URL` vs `Local directory`. The local-directory branch should
   accept text entry of a path **plus** an optional Browse button (with
   graceful degradation when File System Access API is unavailable).

   For test automation — keep the input free-form so headless dev-browser
   can `page.fill(input, '/abs/path/to/fixture')` without depending on the
   OS file picker.

   Snippet shape:

   ```tsx
   const [addMode, setAddMode] = useState<'url' | 'path'>('url')
   const [addInput, setAddInput] = useState('')

   <div className="flex gap-2 mb-2">
     <label><input type="radio" checked={addMode === 'url'} onChange={() => setAddMode('url')} /> GitHub URL</label>
     <label><input type="radio" checked={addMode === 'path'} onChange={() => setAddMode('path')} /> Local directory</label>
   </div>
   <input
     placeholder={addMode === 'url' ? 'github.com/owner/repo' : '/abs/path/to/marketplace'}
     value={addInput}
     onChange={e => setAddInput(e.target.value)}
   />
   <button onClick={() => addMarketplace(addMode, addInput)}>+ Add Marketplace</button>
   ```

3. **Security review**: local-path marketplaces should be confined to
   directories the system owner has read access to. Block paths under
   `/etc`, `/usr`, `/private/etc`, `/private/var/...`, and any path outside
   `$HOME` unless explicitly opted-in. Add to `lib/route-auth.ts`.

**Verification:** SCEN-026 Phase 4 S019 succeeds. Direct API test:
`POST /api/settings/marketplaces` with body
`{ "action": "add-marketplace", "path": "/abs/fixture/path" }` returns
`{ success: true, action: "add-marketplace", marketplaceName: "<derived>", path }`.
The new entry is in `~/.claude/settings.json:extraKnownMarketplaces`.

**Estimated risk:** MED. Adds a new attack surface (local-path read access),
but already partially gated by sudo + system-owner enforcement. The pipeline
already supports paths, so the integration is shallow.

**Dependencies:** None.

---

### P0-PROP-002 — Codex-emitted role-plugins should NOT carry a `-codex` name suffix

**Scenario:** SCEN-026 Phases 1-3 (S007, S008, S011, S012, S016 all grep
for the bare plugin name).

**Problem:**

The Codex-emitted variant of `ai-maestro-programmer-agent` lives at
`~/agents/role-plugins/codex-roles-marketplace/ai-maestro-programmer-agent-codex/`
with all four quad-match identity fields (folder name, plugin.json:name,
agent.toml:[agent].name, main-agent.md:frontmatter.name) carrying the
`-codex` suffix.

CLAUDE.md's "Plugin Architecture" section explicitly states:

> **Role-plugin conversion rules:**
> - When converting a role-plugin from one client to another, the converter:
>   - PRESERVES the original plugin name (no suffix)
>   - CHANGES `compatible-clients` in `.agent.toml` to the target client
>   - Enforces fourfold identity with the same name
>   - Stores in `~/agents/role-plugins/` (same location)
>   - NEVER overwrites an existing folder — conversion fails if folder exists
> - When converting an ordinary (non-role) plugin, the converter:
>   - ADDS `-<client>` suffix to the name for non-Claude targets

The actual implementation suffixes the name. Either:

(a) `services/plugin-storage-service.ts` `convertAndStorePlugin()` /
    `emitForClient()` is incorrectly suffixing role-plugin names; this is a
    code bug.

(b) CLAUDE.md is out-of-date and the suffix is intentional (e.g. to
    disambiguate when both `-claude` and `-codex` variants live side-by-side
    in the same `role-plugins/` tree); this is a doc bug.

The scenario file follows option (a) — every grep expects the bare name.

**Root cause:** Need to read `services/plugin-storage-service.ts:280`
(`emitForClient`) and the storage-dir resolution to determine whether the
suffix is applied unconditionally or only when a role-plugin's source
folder happens to live under per-client subdirs. Likely a grep on the role
vs ordinary detection code will reveal the divergence.

**Proposed fix:**

Inspect `services/plugin-storage-service.ts:emitForClient` and figure out
which side of the policy is correct:

- If the suffix is unintended for role-plugins, remove it from the storage
  dir resolution. The folder structure becomes
  `~/agents/role-plugins/codex-roles-marketplace/ai-maestro-programmer-agent/`,
  and the `.agent.toml`'s `compatible-clients = ["codex"]` is the
  disambiguator (which is the design intent per CLAUDE.md).

- If the suffix IS intended for storage-layout disambiguation, then update
  CLAUDE.md to acknowledge it AND update SCEN-026 Phases 1-3 verify steps
  to match. Also update `lib/ecosystem-constants.ts`'s `LOCAL_MARKETPLACE_NAME`
  story so the `<name>@<marketplace>` key is consistent across all scenarios.

The decision affects N other places in the codebase — anywhere a role-plugin
name appears in user-facing UI or grep targets. Must be made deliberately,
not in-place.

**Verification:** Grep `~/agents/role-plugins/codex-roles-marketplace/`
returns folder names without `-codex` suffix (option a) OR scenario file
SCEN-026 is rewritten to use `-codex` suffix everywhere (option b).

**Estimated risk:** HIGH. Touches plugin storage layout, which other
scenarios (SCEN-016, SCEN-021) implicitly rely on. Cannot be a Rule 4
in-flight fix.

**Dependencies:** P1-PROP-001 (decide marketplace-name policy first).

---

## P1 (high priority — blocks Phase verification but not Phase execution)

### P1-PROP-001 — Decide and unify the local Codex marketplace name

**Scenario:** SCEN-026 S007, S008, S012, S023.

**Problem:**

The scenario references `ai-maestro-local-roles-marketplace` (no client
infix). The on-disk Codex marketplace.json declares
`name = "ai-maestro-local-codex-roles-marketplace"` (with `-codex-` infix).
`lib/ecosystem-constants.ts:106` defines
`LOCAL_MARKETPLACE_NAME = 'ai-maestro-local-roles-marketplace'` (no infix).

So the constant disagrees with the on-disk file. Three places, two values.

**Proposed fix (option A — unify under bare name):**

Regenerate every per-client marketplace.json under `~/agents/role-plugins/<client>-roles-marketplace/`
to use `name = LOCAL_MARKETPLACE_NAME` (the bare name). The
`<client>-roles-marketplace` directory itself is the per-client surface; the
`name` field inside is the shared logical identifier. Plugin keys would
then be `ai-maestro-programmer-agent@ai-maestro-local-roles-marketplace`
regardless of client (subject to P0-PROP-002 deciding the bare plugin name).

**Proposed fix (option B — keep per-client infix):**

Add `LOCAL_MARKETPLACE_NAME_<CLIENT>` constants per client in
`lib/ecosystem-constants.ts` and update SCEN-026 to use the per-client name
(`ai-maestro-local-codex-roles-marketplace`). Less invasive but adds
ecosystem fragmentation.

Both options preserve the existing per-client storage layout under
`~/agents/role-plugins/<client>-roles-marketplace/`.

**Verification:** Either
`grep "ai-maestro-local-roles-marketplace" ~/agents/role-plugins/*/marketplace.json`
returns 5 matches (option A), or the scenario file uses the per-client
name in 5 specific verify steps (option B).

**Estimated risk:** MED. Touches plugin keys, which appear in
`settings.local.json`, ledger entries, and potentially in agent registry
metadata. Pick option deliberately.

**Dependencies:** None standalone, but coupled with P0-PROP-002.

---

### P1-PROP-002 — `scenario-setup.sh` should support publisher-prefixed fixture paths

**Scenario:** SCEN-026 (publishers `remotion-dev` and `supabase-community`
both ship a `codex-plugin` repo).

**Problem:**

`tests/scenarios/scripts/scenario-setup.sh:90` derives local fixture clone
paths via `repo_name=$(basename "$url" .git)` and clones to
`tests/scenarios/fixtures/git/$repo_name/`. For SCEN-026's git-fixtures,
two of the four URLs (`https://github.com/remotion-dev/codex-plugin` and
`https://github.com/supabase-community/codex-plugin`) collide on the same
`codex-plugin` basename. Only one fixture can exist locally.

The scenario's prose at lines 359-362 anticipates this and prescribes
publisher-prefixed paths
(`tests/scenarios/fixtures/git/openai__plugins/`,
`…/remotion-dev__codex-plugin/`, etc.) using `__` as the publisher/repo
delimiter. The setup script was never updated to match.

**Proposed fix:**

Update `scenario-setup.sh:88-104`:

```bash
while IFS= read -r url; do
  [ -z "$url" ] && continue
  # Extract owner/repo from GitHub URL
  if [[ "$url" =~ github\.com/([^/]+)/([^/]+)$ ]]; then
    owner="${BASH_REMATCH[1]}"
    repo="${BASH_REMATCH[2]%.git}"
    repo_name="${owner}__${repo}"
  else
    repo_name=$(basename "$url" .git)
  fi
  local_path="$FIXTURE_GIT_ROOT/$repo_name"
  if [ ! -d "$local_path/.git" ]; then
    echo "SETUP_FAIL git-fixture[$idx] $url — expected local clone at $local_path; scenario author must prepare the fork in advance" >&2
    exit 1
  fi
  # ... rest unchanged
done <<< "$GITFIX"
```

Backwards compatibility: existing scenarios use plain `basename` paths.
Two options:
- **A**: For non-GitHub URLs (or URLs without `owner/repo`), fall back to
  basename. This is the snippet above.
- **B**: Migrate all existing fixtures to publisher-prefixed paths and
  add a one-shot migration script.

Option A is safer and matches the SCEN-026 prose intent.

**Verification:** Run `setup-SCEN-026.sh` after cloning fixtures into
`openai__plugins/`, `hashgraph-online__awesome-codex-plugins/`,
`remotion-dev__codex-plugin/`, `supabase-community__codex-plugin/`.
Expect `SETUP_OK SCEN-026`.

**Estimated risk:** LOW. Confined to fixture path derivation; doesn't
touch state-wipe or backups.

**Dependencies:** None.

---

### P1-PROP-003 — Document handleAddMarketplace's local-path branch in the scenario authoring docs

**Scenario:** SCEN-026 author intended to test a feature that doesn't exist
yet. Same trap awaits any future scenario author who reads CLAUDE.md and
assumes Plugins Explorer supports local paths.

**Problem:**

CLAUDE.md's "Plugin Architecture" section under
`Settings → Plugins Explorer → Marketplaces tab` says:

> **Add marketplace:** Settings → Plugins Explorer → Marketplaces tab →
> add marketplace URL

It does NOT specify "GitHub URL only" — which is the actual current behavior.
A scenario author reading CLAUDE.md would reasonably assume any URL form
(file:// URLs, local paths, etc.) is acceptable.

**Proposed fix:**

Update CLAUDE.md to clarify the current restriction AND mark the local-path
branch as a tracked enhancement (link to P0-PROP-001's eventual TRDD ID).
Two-paragraph addition under "Marketplace management":

> Currently, `+ Add Marketplace` accepts only `https://github.com/<owner>/<repo>`
> URLs. Local-directory marketplaces are supported by the underlying
> `CreateMarketplace` pipeline but not yet exposed in the UI/HTTP route. See
> TRDD-<uuid>-add-local-marketplace-ui for the planned enhancement.

**Verification:** Read CLAUDE.md after edit, confirm the restriction is
documented.

**Estimated risk:** NONE. Doc-only change.

**Dependencies:** Should land alongside P0-PROP-001's TRDD.

---

## P2 (medium priority — quality-of-life and future-proofing)

### P2-PROP-001 — Decide whether AI Maestro should bootstrap `~/.agents/plugins/marketplace.json`

**Scenario:** SCEN-026 S019, S022, S030, S033 (and any future Codex regular-plugin scenario).

**Problem:**

SCEN-026 assumes Codex's user-global marketplace manifest at
`~/.agents/plugins/marketplace.json` exists and is mutated by AI Maestro
during install/uninstall flows. On this system, the file does NOT exist
(`BACKUP_SKIP ~/.agents/plugins/marketplace.json (not present)`
in setup output).

This means either:
- Codex hasn't been initialized on this system to create it
- The marketplace.json convention isn't yet active for `codex-cli 0.125.0`
- AI Maestro should bootstrap an empty manifest the first time it needs to
  mutate the file

**Proposed fix:**

In `lib/client-plugin-adapters/codex-adapter.ts`, when the install/uninstall
flow needs to mutate Codex's marketplace.json, bootstrap an empty
`{ "marketplaces": {} }` if the file doesn't exist. Mkdir `~/.agents/plugins/`
if needed. Stamp the file with proper permissions (0644).

This is a defensive measure so the user doesn't need to run Codex once
manually before AI Maestro can register marketplaces.

**Verification:** Delete `~/.agents/plugins/marketplace.json` and `~/.agents/plugins/`,
trigger an install via AI Maestro, confirm both are recreated with the new
marketplace entry.

**Estimated risk:** LOW. Adds a 5-line bootstrap helper.

**Dependencies:** P0-PROP-001 (the marketplace add flow).

---

## P3 (lowest priority — opportunistic improvements)

### P3-PROP-001 — Add a validation-only mode to scenario-setup.sh

**Scenario:** Cross-cutting — applies to every scenario.

**Problem:**

Currently `scenario-setup.sh` mutates state (creates backup directories,
writes MANIFEST.sha256) BEFORE checking that all fixtures exist. When a
fixture is missing, the script aborts with a half-written backup directory
that cleanup must later treat as either trustworthy (it is, the writes
completed before the abort) or partial (it could be — depends on which line
the abort happened on). This is what happened in SCEN-018, SCEN-025, and
now SCEN-026.

**Proposed fix:**

Add a `--dry-run` / `--validate` flag that does no writes — only checks
that:
- Frontmatter parses cleanly
- All `rewipe-list` files exist (or are knowable to be absent and OK)
- All `git-fixtures` are cloned with `scenario-start` tags
- All `dir-fixtures` exist and (if git) have the tag
- yq is on PATH

The cron prompt in Rule 13 could call `setup-SCEN-NNN.sh --validate` first
and only proceed to the real setup if validation passes. This way the
backup directory is only created when we know the scenario can actually
start.

**Verification:** Run `setup-SCEN-026.sh --validate` against current
repo state. Expect `SETUP_FAIL git-fixture[0]` exit message but
`state-backups/SCEN-026_*/` directory NOT created.

**Estimated risk:** LOW.

**Dependencies:** None.

---

## Pattern observations (3rd consecutive overnight batch)

Three of the 26 scenarios in this overnight batch hit `SETUP_FAIL` due to
fixture-author preparation gaps: SCEN-018 (missing `Emasoft/scen018-test-repo-alpha`),
SCEN-025 (missing `Emasoft/scen025-kanban-fixture`), SCEN-026 (missing all
4 Codex plugin fixtures). The pattern is reliable enough to mention as a
process gap:

> Scenario validation today is human-only — the scenario author writes the
> fixture spec in the .scen.md frontmatter and is responsible for cloning
> the fixtures locally + tagging them. There is no automated check that
> a scenario's fixtures were actually prepared before it gets added to
> the cron batch list. As the suite grows, more authoring gaps will land.

A possible mitigation is a `tests/scenarios/scripts/check-all-fixtures.sh`
that runs `setup-SCEN-NNN.sh --validate` (P3-PROP-001) for every scenario
in the batch list and fails CI if any fixture is missing. This would catch
authoring gaps in PR review, not in production overnight runs.

This is bigger-than-Rule-4 work and would fit a TRDD document under
`design/tasks/`.
