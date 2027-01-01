# Profile Panel Equipotent — Progress Status (2026-03-25)

## COMPLETED

### Session 1 (earlier today)
1. **Element click navigation fix** — Plugins tab → Elements tab key format mismatch (3 bugs fixed)
2. **Refactored AgentProfilePanel** — Split 1223-line monolith into 8 files under `components/agent-profile/`
3. **MCP scanner fix** — Reads `~/.claude.json` → `projects[workDir].mcpServers` (was reading nonexistent `mcp.local.json`)
4. **Settings page MCP fix** — Reads `~/.claude.json` top-level `mcpServers` (was reading `~/.claude/.mcp.json`)
5. **LSP fix** — Only inside plugins, no standalone. Removed dead `scanLspServers()`, removed standalone LSP scanning
6. **Skill as single source of truth** — Full MCP/LSP/elements/scopes/hooks/plugin structure documented
7. **ExpandableElementCard** — Type icons, colors, chevron, standalone pink bg, content preview, copy, remove+confirm, MCP discovery
8. **Remove element API** — `POST /api/agents/[id]/remove-element` (skills/agents/rules/commands/MCP/outputStyles)
9. **Output Styles tab** added (was missing)
10. **MCP tools discovery** — Works for standalone servers via inline `serverConfig`
11. **Cross-navigation** — Settings page accepts `?tab=global-elements&subtab=marketplaces&marketplace=xxx`
12. **Plugin badge clickable** → switches to Plugins section
13. **Deleted orphaned ~/.claude/.mcp.json**
14. **Standalone output styles scanning** — Added to Settings page global-elements route + removal

### Session 2 (current)
15. **3-tab structure** — Overview | Config | Advanced
16. **Collapsible accordion** — Replaces tab grid in Config tab
17. **Correct accordion order** — Plugins is LAST (after Output Styles)
18. **Advanced tab rendering** — Shows only Metrics/Documentation/Danger Zone (hides Identity/Work/etc.)
19. **renderMode prop** on AgentProfile.tsx — 'overview' | 'advanced' | 'full'
20. **Data model enhancements**:
    - `LocalPlugin`: version, author, authorEmail, license, homepage, repository, keywords, marketplace, sourceUrl, elements (per-plugin)
    - `LocalSkill/LocalAgent/LocalCommand`: frontmatter field (full YAML)
    - `extractAllFrontmatter()`: full YAML parser in agent-local-config-service
    - Per-plugin element lists populated by scanner
21. **Output styles documented** in skill (frontmatter: name, description, keep-coding-instructions)
22. **Serena project activated** and files tracked in git

## REMAINING (for true equipotence)

### Element Cards — Missing vs Settings Page
The `ExpandableElementCard` in `shared.tsx` is functional but still simpler than Settings page cards. Missing:

1. **Type label** after name in header (e.g. "Skill", "MCP Server") — Settings has it, profile doesn't
2. **Plugin version** in header row — Settings shows `vX.Y.Z`, profile doesn't
3. **Marketplace icon + name** in header — Settings has Store icon + clickable marketplace, profile doesn't
4. **External link** to source URL — Settings has ExternalLink icon, profile doesn't
5. **Remove button in header** — Settings has it inline in header, profile has it only in expanded area
6. **Tent icon ⛺︎** for standalone — Settings uses tent, profile uses "standalone" text badge
7. **Description label** in expanded ("Description: xxx") — Settings has labeled fields, profile shows plain text
8. **Type label** in expanded ("Type: Skill") — Missing
9. **All frontmatter fields** rendered generically — Data is now available (frontmatter field added) but ExpandableElementCard doesn't render them yet
10. **Plugin + version** labeled in expanded — Missing
11. **Marketplace** labeled in expanded with clickable link — Missing
12. **View Script Source** button for hooks — Missing
13. **Copy button** footer-positioned in content boxes — Current implementation is absolute-positioned, Settings uses a proper footer div

### Plugins Section — Missing vs Settings Plugins Tab
The `PluginsTab.tsx` currently shows basic plugin cards. Missing:

14. **Version number** in header
15. **Enable/disable toggle** — Must use `claude plugin enable/disable --scope local`
16. **Description, Author, Email, License** metadata rows when expanded
17. **Plugin key** (name@marketplace) shown
18. **Homepage + Repo** clickable links
19. **Keywords** tags
20. **Element sections** (8 types with counts, clickable items → navigate to element section above)
21. **Marketplace name clickable** → navigate to Settings page

### Navigation
22. **Click element in Plugins section → expand target section above, scroll to element** — The `onSwitchTab` callback exists but doesn't scroll to a specific element
23. **Click plugin badge on element → expand Plugins section, scroll to plugin** — Partially done (switches tab) but doesn't scroll

## FILE LOCATIONS

### Modified files (this session)
- `components/AgentProfilePanel.tsx` — 3-tab, accordion, renderMode
- `components/AgentProfile.tsx` — renderMode prop, section gating
- `components/agent-profile/shared.tsx` — ExpandableElementCard, type icons
- `components/agent-profile/TabContent.tsx` — onSwitchTab, outputStyles case
- `components/agent-profile/McpTab.tsx` — discovery, inline serverConfig
- `components/agent-profile/PluginsTab.tsx` — marketplace link
- `types/agent-local-config.ts` — Full plugin metadata, frontmatter, elements
- `services/agent-local-config-service.ts` — Full scanner enhancements
- `app/api/agents/[id]/remove-element/route.ts` — NEW
- `app/api/settings/global-elements/route.ts` — Output styles standalone scanning
- `app/api/settings/marketplaces/route.ts` — Output style removal
- `app/api/settings/mcp-discover/route.ts` — Inline serverConfig support
- `app/settings/page.tsx` — URL params, Suspense
- `components/settings/GlobalElementsSection.tsx` — initialSubtab/initialMarketplace props
- `services/headless-router.ts` — remove-element route registered
- `plugin/` submodule — Skill docs updates

### Key architecture
- Config tab accordion: TABS array in AgentProfilePanel.tsx drives section order
- TabContent.tsx dispatches to sub-components per tab ID
- ExpandableElementCard in shared.tsx is the core element card component
- AgentProfile.tsx `renderMode` prop gates sections: overview hides elements+metrics, advanced hides identity+elements
- Data flows: useAgentLocalConfig hook → polls /api/agents/[id]/local-config → scanAgentLocalConfig service
