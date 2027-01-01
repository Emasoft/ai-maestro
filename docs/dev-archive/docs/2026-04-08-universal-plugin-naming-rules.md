# Universal Plugin System — Naming & Identity Rules

**Date:** 2026-04-08
**Status:** Canonical spec — all code must follow these rules

---

## 1. Role-Plugin Naming

### Convention
- **Predefined (GitHub marketplace):** `ai-maestro-<agent-name>` (e.g., `ai-maestro-programmer-agent`)
  - These are in the remote `ai-maestro-plugins` marketplace, NOT in the local marketplace
- **Custom (local marketplace):** `<agent-name>` (e.g., `pedro-agent`, `backend-tester`)
  - User can name it whatever they want
  - Stored in `~/agents/role-plugins/<name>/`

### Fourfold Identity Check (why it's called "fourfold" — 4 things must match)

The **`plugin.json` `name` field** is the canonical identity (it's what Claude Code displays). All four checks derive from it. All names are kebab-case.

1. **`.claude-plugin/plugin.json` `name` field** = the canonical identity (what Claude displays)
2. **Folder name** = MUST equal plugin.json name
3. **`<name>.agent.toml` file** MUST exist AND `[agent].name` inside MUST equal plugin.json name
4. **`agents/<name>-main-agent.md` file** MUST exist AND frontmatter `name:` MUST equal `<name>-main-agent`

If ANY of these 4 don't match → invalid role-plugin, rejected.

The plugin.json name contains the main agent name in one of two forms:
- Predefined: `ai-maestro-<agent-name>` (e.g., `ai-maestro-programmer-agent`)
- Custom: `<agent-name>` (e.g., `pedro`, `backend-tester`)

Example for a custom plugin named `pedro`:
```
~/agents/role-plugins/pedro/                    ← (1) folder name = "pedro"
  .claude-plugin/plugin.json                    ← (2) { "name": "pedro" }
  pedro.agent.toml                              ← (3) [agent] name = "pedro"
  agents/pedro-main-agent.md                    ← (4) name: pedro-main-agent
```

Example for a predefined plugin:
```
~/agents/role-plugins/ai-maestro-programmer-agent/
  .claude-plugin/plugin.json                    ← { "name": "ai-maestro-programmer-agent" }
  ai-maestro-programmer-agent.agent.toml        ← [agent] name = "ai-maestro-programmer-agent"
  agents/ai-maestro-programmer-agent-main-agent.md ← name: ai-maestro-programmer-agent-main-agent
```

### Client Determination
- The client is NOT determined by the plugin name
- The client is determined by the `compatible-clients` field in `*.agent.toml`
- The server reads `*.agent.toml` inside the plugin root to know what client(s) a plugin works with
- A single role-plugin can be compatible with multiple clients: `compatible-clients = ["claude-code", "codex"]`

### Conversion Rules
When converting a role-plugin from one client to another:
- The converter CHANGES `compatible-clients` in `*.agent.toml` to the target client
- The converter PRESERVES the original plugin name (no suffix added)
- The folder name stays the same as the original
- The fourfold identity is maintained with the same name
- If a folder with that name already exists in `~/agents/role-plugins/`, the conversion FAILS (never overwrite)

---

## 2. Ordinary (Custom) Plugin Naming

### Convention
- When converting an ordinary plugin, the converter adds `-<client>` suffix to the name
- Example: `my-formatter` converted to Codex becomes `my-formatter-codex`
- Stored in `~/agents/custom-plugins/<client>/<name>-<client>/`

### No .agent.toml
- Ordinary plugins have NO `.agent.toml` file
- No governance restrictions (no compatible-titles, no compatible-clients)
- No fourfold identity check needed

### Marketplace
- Registered in `ai-maestro-local-custom-marketplace`
- Marketplace metadata at `~/agents/custom-plugins/.claude-plugin/marketplace.json`

---

## 3. Storage Layout

```
~/agents/
  role-plugins/                              # Local roles marketplace root
    .claude-plugin/
      marketplace.json                       # ai-maestro-local-roles-marketplace
    pedro/                                   # A role-plugin
      .claude-plugin/plugin.json             # name: "pedro"
      pedro.agent.toml                       # [agent] name = "pedro", compatible-clients = [...]
      agents/pedro-main-agent.md             # name: pedro-main-agent
      skills/...
      hooks/...
    backend-tester/                          # Another role-plugin
      ...

  custom-plugins/                            # Custom marketplace root
    .claude-plugin/
      marketplace.json                       # ai-maestro-local-custom-marketplace
    .abstract/                               # Universal IR storage
      my-formatter/
        plugin-universal-ir.yaml
        skills/...
    codex/                                   # Emitted Codex format
      my-formatter-codex/
        ...
    gemini/                                  # Emitted Gemini format
      my-formatter-gemini/
        ...
```

---

## 4. How the Server Detects Plugin Type

1. **Check for `*.agent.toml` in plugin root** → if found, it's a role-plugin
2. **Read `[agent].name`** from TOML → verify fourfold identity
3. **Read `compatible-clients`** from TOML → know which clients it works with
4. **Read `compatible-titles`** from TOML → know which governance titles it supports
5. **If no `.agent.toml`** → it's an ordinary plugin, no governance metadata

---

## 5. Conversion Flow

### Role-Plugin Conversion
```
Source: ~/agents/role-plugins/pedro/  (compatible-clients = ["claude-code"])
Target client: codex

1. Parse pedro/ → ProjectIR (includes agentProfile from pedro.agent.toml)
2. Convert ProjectIR → UniversalPluginIR
3. Store abstract in ~/agents/custom-plugins/.abstract/pedro/
4. Emit for codex → ~/agents/role-plugins/pedro/ (SAME folder)
   - Update pedro.agent.toml: compatible-clients = ["codex"]
   - If folder already exists → FAIL (never overwrite)
   - Fourfold identity: folder=pedro, plugin.json name=pedro,
     pedro.agent.toml [agent].name=pedro, agents/pedro-main-agent.md
```

### Ordinary Plugin Conversion
```
Source: some-marketplace/my-formatter/
Target client: codex

1. Parse my-formatter/ → ProjectIR (no agentProfile)
2. Convert ProjectIR → UniversalPluginIR
3. Store abstract in ~/agents/custom-plugins/.abstract/my-formatter/
4. Emit for codex → ~/agents/custom-plugins/codex/my-formatter-codex/
   - Name gets -codex suffix
   - Register in ai-maestro-local-custom-marketplace
```

---

## 6. Key Implementation Notes

- **`compatible-clients`** is the ONLY way to know what client a role-plugin belongs to. Not the name, not the folder structure.
- Role-plugin names are **user-chosen** — they don't have to follow any naming pattern (except that predefined ones use `ai-maestro-` prefix).
- The `-<client>` suffix is ONLY for ordinary plugins, NEVER for role-plugins.
- The local roles marketplace (`~/agents/role-plugins/.claude-plugin/marketplace.json`) contains ALL local role-plugins regardless of their target client.
- A converted role-plugin that targets Codex still lives in `~/agents/role-plugins/`, not in `~/agents/custom-plugins/`.
