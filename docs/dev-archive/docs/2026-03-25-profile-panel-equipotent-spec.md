# Profile Panel Equipotent Spec

## 3-Tab Structure

**Tab 1: Overview** (from AgentProfile.tsx sections)
- Identity (avatar, agent ID, persona name, owner, governance title, teams)
- Work Configuration (program, model, task, program args, tags)
- Deployment (hostname, platform)
- Email Addresses
- Git Repositories
- Long-Term Memory
- Role Plugin selector (quick switcher in header)

**Tab 2: Config** (collapsible accordion — replaces old tab grid)
- Settings (identity summary, runtime, LSP servers, advanced settings)
- Role (role plugin selector, details, global dependencies)
- Skills (count badge)
- Agents (count badge)
- Hooks (count badge)
- Rules (count badge)
- Commands (count badge)
- MCP Servers (count badge)
- Output Styles (count badge)
- **Plugins (LAST, count badge)** — full metadata, enable/disable, element sections

**Tab 3: Advanced**
- Metrics Overview (messages, tasks, uptime, sessions, avg response, API cost, tokens, API calls)
- Documentation
- Danger Zone (delete agent, etc.)

Each section in Config tab is collapsible. Only one expanded at a time (accordion).
Clicking element in Plugins section → collapses Plugins, expands target section, scrolls to element.

## Element Card — Must Match Settings Page Elements Tab

Each element card in the sections must show:

### Header row (always visible):
- Chevron (expand/collapse)
- Type icon + color (from ELEMENT_TYPE_META)
- Name (truncated with tooltip)
- Type label ("Skill", "MCP Server", etc.)
- Source: puzzle icon + plugin name (clickable → scroll to plugin in Plugins section) OR tent ⛺︎ + "(standalone)"
- Version (if from plugin)
- Remove button (standalone only, not hooks/LSP)

### Expanded area:
- Description (labeled)
- Type (labeled, colored)
- All frontmatter fields (generic key-value, sanitized)
- Plugin name + version (clickable → Plugins section)
- Marketplace name (clickable → Settings page)
- Path (mono, break-all)
- Content preview (lazy-loaded .md for skills/agents/rules/commands)
- JSON preview (for hooks/MCP/LSP)
- Copy button on all content/JSON boxes (footer position)
- Hook: "View Script Source" button
- MCP: "Discover Tools" button + tools list with copy
- Remove button with confirm dialog (standalone only)

## Plugin Card in Plugins Section — Must Match Settings Page Plugins Tab

Each plugin shows:

### Header row:
- Chevron
- Puzzle icon (green if enabled, gray if disabled)
- Plugin name
- Version
- Enable/disable toggle (uses `claude plugin enable/disable --scope local`)

### Expanded area:
- Description
- Author, Email, License
- Key (plugin@marketplace format)
- Version
- Marketplace (clickable → Settings page)
- Homepage link
- Repo link
- Keywords
- Uninstall button (with confirm)
- 8 element sections (Skills, Agents, Commands, Hooks, Rules, MCP, LSP, Output Styles)
  - Each with icon, label, count
  - Each element name clickable → navigate to element in its section above

## Data Model Enhancement

The local-config API already returns most data. Missing fields to add:

### LocalPlugin needs:
- `version` — read from plugin.json
- `author` — read from plugin.json
- `authorEmail` — read from plugin.json
- `license` — read from plugin.json
- `homepage` — read from plugin.json
- `repository` — read from plugin.json
- `keywords` — read from plugin.json
- `sourceUrl` — marketplace URL or local path
- `marketplace` — extracted from key

### Element types need:
- `frontmatter` — full YAML frontmatter for skills/agents/commands/rules
  (already available in Settings page scanner, need to add to local-config scanner)

## Navigation

### Element in Plugins section → element in its section:
1. Collapse Plugins section
2. Expand target section (e.g. Skills)
3. Set expanded element to the target
4. Scroll to element card
5. Lazy-load content

### Plugin badge on element → Plugins section:
1. Collapse current section
2. Expand Plugins section
3. Expand target plugin
4. Scroll to plugin card

### Marketplace name → Settings page:
1. Navigate to /settings?tab=global-elements&subtab=marketplaces&marketplace=xxx
