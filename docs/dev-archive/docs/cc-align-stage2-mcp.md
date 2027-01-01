# Stage 2 scan: bucket `mcp` (TRDD-2PFVKO7P)

## Counts
- bullets: 94 (docs_dev/cc-changelog-buckets.md lines 702-798)
- shortlisted by quicksilver: 92 (87 matched at threshold 0.4 + borderline `?` items; printed list = 92 lines)
- dropped by the filter: 2 (v2.1.275-56 VSCode MCP Retry link; v2.1.243-12 desktop-app MCP sign-in redirect URI) - both clearly irrelevant, N/A
- ADOPT: 0 · REMOVE-WORKAROUND: 0 · DEFER: 2 · N/A: 92
- quicksilver exit code: 0 (single run; the --items JSONL was /tmp/mcp.jsonl)
- receipt: `94 scanned · 87 matched · 34 borderline · 5.1s · jev 34.7k tok ($0.0015) · via openrouter (typesafe/jev-1.13-20260917)`

The filter was non-discriminating (92 of 94 pass: almost every bullet contains "MCP"). So the real triage was by code: what ai-maestro actually does with MCP.

## ai-maestro's MCP surface (✓ VERIFIED by grep + reading)
1. `claude mcp add-json <name> <json> --scope X` and `claude mcp remove <name> --scope X` via execFileAsync, services/element-management-service.ts:6522,6525,6534 (gate G04, ChangeMCP). Non-zero exit throws, so failure is already loud.
2. `claude mcp remove` via execSync, app/api/settings/marketplaces/route.ts:787-791.
3. Reads `~/.claude.json` projects[workDir].mcpServers directly: services/agent-local-config-service.ts:708-735; plugin-bundled servers from `<plugin>/.mcp.json` only: agent-local-config-service.ts:741-760 and marketplaces/route.ts:367-385.
4. Converter reads `.mcp.json` (lib/converter/parsers/claude.ts:74-97), seeds `.mcp.json` in workdir gitignore (lib/workdir-gitignore-seed.ts:54).
5. mcp_discovery.py discovery routes (app/api/settings/mcp-discover/route.ts, element-content/route.ts).
Searched with zero hits in lib, services, app, server.mjs, scripts, .claude/agents, .claude/scripts: `headersHelper`, `alwaysLoad`, `managed-mcp`, `managedMcpServers`, `allowedMcpServers`, `strictPluginOnly`, `strict-mcp-config`, `--mcp-config`, `CLAUDE_CODE_MCP`, `MCP_TIMEOUT/CONNECT/STARTUP/DISCOVERY/SDK_GENERATION/PROTOCOL_NEGOTIATION`, `OTEL_LOG_TOOL_CONTENT`, `widgets`, `anthropic-skills`, `claude-ai`, `"type": "sdk"`, MCP-related tmux screen strings ("need authentication", "failed to connect", "/mcp"). Tmux keystroke/screen parsing: no code matches any MCP notice text, so no MCP bullet changes parsed screens (✓ by grep miss; ? INFERRED for completeness).

## ADOPT
None.

## REMOVE-WORKAROUND
None.

## DEFER

### v2.1.283-22
Text: Fixed `claude plugin details` showing 0 MCP servers for plugins that declare their servers in `plugin.json`
Verdict: DEFER (? INFERRED). This is a CC fix, but it exposes an ai-maestro gap: `scanPluginMcpServers` (services/agent-local-config-service.ts:741-760) and the plugin-error check (app/api/settings/marketplaces/route.ts:367-385) read only `<plugin>/.mcp.json`, never `mcpServers` declared in `plugin.json`. Plugins declaring servers inline are invisible to the dashboard inventory. Needs a user decision (scope: ai-maestro itself) and a check that CC >= v2.1.283 accepts that form. Related latent defect in marketplaces/route.ts:369-372: it iterates `Object.entries(mcp)` of the whole file, not `mcp.mcpServers`, so it checks keys like "mcpServers" rather than servers (✓ read; separate bug, not changelog-driven).
Min CC version: v2.1.283. Repo: ai-maestro.

### v2.1.285-4
Text: Added `<server>.<key>=<value>` to `claude plugin install --config`, so a bundled `.mcpb` MCP server's own settings can be set at install time
Verdict: DEFER (? INFERRED). ai-maestro's `claude plugin install` paths (services/role-plugin-service.ts:30, element-management-service.ts) pass no `--config`; no role-plugin ships a .mcpb server to our knowledge. Adopt only if a role-plugin bundles a .mcpb needing configuration.
Min CC version: v2.1.285. Repo: ai-maestro (install pipeline) or the plugin repo that bundles the .mcpb.

## NOT-APPLICABLE (all other shortlisted bullets, one verdict each; evidence is the grep set above)
- ✓ add-json/remove path unaffected, failures already throw: v2.1.284-17 (`mcp add` refusing under managed settings; we use `add-json`, a non-zero exit is surfaced by execFileAsync at element-management-service.ts:6522, 6511 `!txn.ok`), v2.1.280-48, v2.1.257-32, v2.1.285-16, v2.1.238-37.
- ✓ CLI display commands we never call (`claude mcp list/get`, we only use add-json/remove): v2.1.285-60, v2.1.285-61, v2.1.285-101, v2.1.268-16, v2.1.274-44, v2.1.257-80.
- ✓ managed/enterprise settings keys absent from our code: v2.1.259-1, v2.1.259-35, v2.1.271-11, v2.1.229-22, v2.1.243-7, v2.1.260-56, v2.1.281-139, v2.1.257-31, v2.1.268-30.
- ✓ headersHelper / agent-file inline servers / sdk entries / alwaysLoad: v2.1.238-38, v2.1.238-39, v2.1.274-63, v2.1.285-84, v2.1.287-83, v2.1.271-57, v2.1.269-55 (no use in our code).
- ✓ reserved names `widgets`, `anthropic-skills`, `claude-ai` unused: v2.1.285-93, v2.1.282-64.
- ✓ server-side protocol/elicitation/OAuth/transport behavior inside CC, no ai-maestro dependency (we do not launch agents with MCP flags or env, no MCP notice parsing in tmux): v2.1.287-5 (bareElicitationCapability needs a user to edit a server entry only if a server stops connecting; ? INFERRED for the MCP servers in lib/dependency-plugins.ts:33-36 (llm-externalizer, serena, grepika) - a manual smoke check after upgrade is cheap), v2.1.287-50, v2.1.287-57, v2.1.287-73, v2.1.287-76, v2.1.286-22, v2.1.286-24, v2.1.286-51, v2.1.286-52, v2.1.285-100, v2.1.285-131, v2.1.284-6, v2.1.284-15, v2.1.284-67, v2.1.283-4, v2.1.283-12, v2.1.283-13, v2.1.283-14, v2.1.283-49, v2.1.281-6, v2.1.281-17, v2.1.281-29, v2.1.281-52, v2.1.281-53, v2.1.281-54, v2.1.281-132, v2.1.281-148, v2.1.277-55, v2.1.274-10, v2.1.274-12, v2.1.274-13, v2.1.274-26, v2.1.274-35, v2.1.274-52, v2.1.274-61, v2.1.273-2, v2.1.273-35, v2.1.271-25, v2.1.271-28, v2.1.271-56, v2.1.269-16, v2.1.269-34, v2.1.268-22, v2.1.268-63, v2.1.267-22, v2.1.267-26, v2.1.265-17, v2.1.265-31, v2.1.265-39, v2.1.260-20, v2.1.259-20, v2.1.259-28, v2.1.259-32, v2.1.247-26, v2.1.243-11, v2.1.243-42, v2.1.239-15, v2.1.238-16, v2.1.231-1, v2.1.225-4, plus the 2 filter-dropped ids v2.1.275-56 and v2.1.243-12 (VSCode / desktop UI).
  Note v2.1.267-22/-26 concern prompt-cache/tool-list rewriting on resume; ai-maestro's transcript reader (lib/jsonl-reader-protocol.ts:192,280,371 `mcpTools` buckets) only counts tool descriptors and is not affected by ordering (? INFERRED, not read in full).
