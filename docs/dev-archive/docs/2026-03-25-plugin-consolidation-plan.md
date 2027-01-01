# Plugin Consolidation: Remaining Work Plan

## Single Source of Truth

**The plugin submodule (`plugin/plugins/ai-maestro/`) is the SOLE source of truth for all AI Maestro elements.**

| What | Source of Truth | Derived From |
|------|----------------|--------------|
| Skills, commands, hooks, scripts | `plugin/plugins/ai-maestro/` | Published to marketplace GitHub repo |
| Plugin metadata | `plugin/plugins/ai-maestro/.claude-plugin/plugin.json` | — |
| Marketplace listing | `plugin/.claude-plugin/marketplace.json` | — |
| Install instructions | `CLAUDE.md` "AMP" section | References marketplace install |
| Installer script | `install-messaging.sh` | References marketplace, copies scripts to PATH |
| Settings page detection | Code checks `plugin.name === 'ai-maestro'` | From plugin.json name field |
| Agent profile detection | Code checks `sourcePlugin === 'ai-maestro'` | Scanner reads plugin dirs |

## Tasks (parallelizable groups)

### Group A: Plugin metadata (no code dependencies between these)

**A1. Update plugin.json** (`plugin/plugins/ai-maestro/.claude-plugin/plugin.json`)
- Add `description`, `keywords`, `repository`
- Add `skills` array listing all 11 skills with triggers
- Add `commands` array listing all 12 AMP commands
- Bump version to `2.0.0` (major: unified 3 plugins into 1)

**A2. Update marketplace.json** (`plugin/.claude-plugin/marketplace.json`)
- Update ai-maestro plugin entry: version `2.0.0`, updated description, keywords
- Keep the 6 role-plugin entries unchanged

**A3. Update plugin README** (`plugin/plugins/ai-maestro/README.md`)
- Document the unified plugin: all skills, commands, scripts
- Note: replaces separate agent-messaging and agent-identity plugins

### Group B: Main repo docs (independent of Group A)

**B1. Update CLAUDE.md AMP section**
- Change "AMP skill → `~/.claude/skills/agent-messaging/`" to "AMP → `ai-maestro` plugin"
- Update install-messaging.sh docs to reflect marketplace install
- Remove references to standalone skill paths
- Add note: "All AI Maestro skills are bundled in the `ai-maestro` plugin (marketplace: `23blocks-OS/ai-maestro-plugins`)"

**B2. Update CLAUDE.md Plugin Abstraction section**
- Update Layer 1 (Skills) to note skills are in the plugin, not standalone
- Mention the 12 AMP slash commands now available

### Group C: Verify code compatibility (depends on nothing)

**C1. Verify Settings page detects plugin correctly**
- The code checks `plugin.name !== 'ai-maestro'` — plugin.json name is `ai-maestro` ✓
- The code checks `sourcePlugin === 'ai-maestro'` — scanner tags from plugin dir name ✓
- Need to verify: does the scanner find elements inside the marketplace-installed plugin?

**C2. Verify no AMP command conflicts**
- Plugin bundles `/amp-send`, `/amp-inbox` etc. as Claude Code slash commands
- PATH also has `amp-send.sh`, `amp-inbox.sh` etc.
- These should NOT conflict: slash commands are Claude Code internal, PATH scripts are bash CLI
- Verify: do the commands reference the right script paths?
