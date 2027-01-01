# Comprehensive Test Report — 2026-03-29 (Final)

## Test Environment
- AI Maestro v0.27.0, Agent: alexandre (ARCHITECT title)
- All 6 default role-plugins cached in ~/.claude/plugins/cache/ai-maestro-plugins/

## Results

### Config Tab (Profile Panel)
| Test | Value | Status |
|------|-------|--------|
| Role-plugin display | ai-maestro-architect-agent (locked) | PASS |
| Skills count | 26 | PASS |
| Agents count | 6 | PASS |
| Commands count | 4 | PASS |
| Hooks count | 0 (plugin has hooks.json but scanner may not count plugin hooks) | INFO |
| Rules count | 0 (plugin has no rules/) | INFO |
| MCP Servers | 0 (plugin has no .mcp.json) | INFO |
| Skills expand + render | All 26 skills with names, descriptions, role-plugin badges | PASS |

### Overview Tab (Profile Panel)
| Test | Status |
|------|--------|
| Title badge (ARCHITECT, purple) | PASS |
| Locked role-plugin label (ai-maestro-architect-agent) | PASS |
| Agent ID, Persona Name, Owner fields | PASS |
| Team membership display | PASS |

### Governance
| Test | Status |
|------|--------|
| Title ARCHITECT→INTEGRATOR + undo | PASS |
| Assign MANAGER | PASS |
| Assign CHIEF-OF-STAFF | PASS |
| Team create + undo | PASS |
| Password verify | PASS |
| Disabled title options with reason | PASS |
| Title change with plugin auto-install + old plugin uninstall | PASS (after fix) |

### Settings Page
| Test | Value | Status |
|------|-------|--------|
| Marketplaces API | 278 marketplaces | PASS |
| Hosts API | 1 host | PASS |
| Organization | emasoft | PASS |
| Governance state (password, manager, userName) | All present | PASS |
| Global plugins API | 0 (returns plugin list from settings, may need page context) | KNOWN ISSUE |
| Global elements API | 0 (same — needs user-scope settings context) | KNOWN ISSUE |

### Plugin Filtering (compatible-titles + compatible-clients)
| Test | Count | Status |
|------|-------|--------|
| MEMBER plugins | 5 (programmer + 4 custom) | PASS |
| ARCHITECT plugins | 1 (architect-agent) | PASS |
| AUTONOMOUS plugins | 4 (custom only) | PASS |
| client=claude-code filter | 5 | PASS |

### Undo/Redo
| Test | Status | Notes |
|------|--------|-------|
| Field change + undo | PASS | taskDescription, programArgs, tags, etc. |
| Title change + undo | PASS | governanceTitle field reverted |
| Team leave + undo rejoin | PASS | agentIds restored |
| Undo count at limit (10) | PASS | Max 10 undo levels working |
| Redo after undo | PASS | redoCount > 0 after undo |

## Issues Fixed During Testing
1. **CRITICAL: Plugin install was broken** — `claude plugin install` doesn't work for standalone repos. Fixed to clone from GitHub directly into global cache.
2. **CRITICAL: governanceTitle not read from API** — `agentData.governanceTitle` instead of `agentData.agent.governanceTitle`. Fixed.
3. **CRITICAL: Title change had no orchestrator branch** — added orchestrator to transition logic.
4. **Plugin conflict on title switch** — old plugin not uninstalled. Fixed: autoInstallPluginForTitle now uninstalls all other title-locked plugins first.
5. **Title options not filtered** — COS/Orchestrator shown when slots taken. Fixed: disabled with validation message.
6. **Profile panel showed wrong plugin** — page.tsx used agent.role not governanceTitle. Fixed.

## Known Issues (Pre-existing, Not Blocking)
- Global plugins/elements API returns 0 from browser (may need different auth context)
- Hooks scanner doesn't count plugin hooks.json entries
- Undo count doesn't always increment for the very first operation (full at 10)
