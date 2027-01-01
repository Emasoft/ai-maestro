# Plugin Consolidation: 3 Plugins → 1 (ai-maestro)

**Date:** 2026-03-25
**Branch:** feature/team-governance
**Commits:** `47ca74d` (submodule), `c2e98de5` (installer)

## Summary

Consolidated 3 separate plugins into the single `ai-maestro` plugin:

1. **ai-maestro** (23blocks-OS/ai-maestro-plugins) — core plugin with skills, hooks, scripts
2. **agent-messaging** (agentmessaging/claude-plugin) — AMP messaging commands + skill
3. **agent-identity** (agentmessaging/agent-identity) — AID authentication skill + scripts

## What Changed

### Submodule (plugin/plugins/ai-maestro)

**Added to plugin:**
- `skills/team-governance/SKILL.md` — was standalone only, now in plugin
- `skills/agent-identity/SKILL.md` — was in marketplace but not submodule
- `commands/amp-*.md` (12 files) — AMP slash commands from agent-messaging plugin
- `scripts/aid-*.sh` (5 files) — AID scripts from agent-identity plugin
- `scripts/amp-statusline.sh` — was in marketplace but not submodule

**Final plugin inventory:**
- 11 skills: agent-identity, agent-messaging, ai-maestro-agents-management, debug-hooks, docs-search, graph-query, mcp-discovery, memory-search, planning, team-governance, team-kanban
- 12 commands: amp-delete, amp-download, amp-fetch, amp-identity, amp-inbox, amp-init, amp-read, amp-register, amp-reply, amp-send, amp-status, amp-statusline
- 51 scripts: amp-*, aid-*, agent-*, docs-*, graph-*, memory-*, aimaestro-agent, export/import/list-agents, mcp-discover, ai-maestro-hook.cjs
- 1 hooks config (hooks.json)

### Installer (install-messaging.sh)

**Before:**
- Copied 7 skills as standalone files to `~/.claude/skills/`
- Created duplicate elements (same skills in both standalone and plugin)

**After:**
- Registers marketplace: `claude plugin marketplace add 23blocks-OS/ai-maestro-plugins`
- Installs plugin: `claude plugin install ai-maestro ai-maestro-plugins --scope user`
- Migrates existing standalone skills to `.legacy-*` backups
- AMP scripts still installed to `~/.local/bin/` (external CLI tools on PATH)

### Standalone Skills Removed

7 standalone skills moved to `~/.claude/skills/*.legacy-20260325221352`:
- agent-messaging, graph-query, memory-search, docs-search, planning, ai-maestro-agents-management, team-governance

These are now provided by the `ai-maestro` plugin.

## Terminology (Canonical)

Each agent has 5 attributes:
1. **Agent ID** (mandatory) — internal kebab identifier
2. **Persona Name** (mandatory) — display name, capitalized
3. **Title** (mandatory) — governance level: MANAGER, CHIEF-OF-STAFF, MEMBER
4. **Role** (optional) — role-plugin specialization (e.g., architect-agent)
5. **Team** (optional) — closed team membership

### Title-Role Constraints
- **MANAGER**: Unique (1 per deployment). Must use `ai-maestro-assistant-manager-agent` role-plugin (amama-). User's spokesperson.
- **CHIEF-OF-STAFF**: Multiple allowed. Must use `ai-maestro-chief-of-staff` role-plugin (amcos-).
- **MEMBER**: Default. Any role-plugin except the two above.
- User governance operations require password authentication.

## Rollback

To restore standalone skills:
```bash
for d in ~/.claude/skills/*.legacy-20260325221352; do
  name=$(basename "$d" .legacy-20260325221352)
  mv "$d" ~/.claude/skills/"$name"
done
```
