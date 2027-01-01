# BLOCKER: Role-Plugin Installation Fails — Not in Marketplace

## Problem
`claude plugin install ai-maestro-architect-agent --scope local` fails because the 6 default role-plugins are **separate GitHub repos** (e.g., `Emasoft/ai-maestro-architect-agent`), NOT published to the `ai-maestro-plugins` marketplace.

The marketplace only contains the main `ai-maestro` plugin (skills, scripts, hooks). The 6 role-plugins are individual repos.

## Root Cause
`installPluginLocally()` in `services/role-plugin-service.ts` runs:
```
claude plugin install <pluginName> --scope local
```
But `pluginName` = `ai-maestro-architect-agent` is not found in any marketplace.

## Attempted Formats
- `claude plugin install ai-maestro-architect-agent --scope local` → NOT FOUND
- `claude plugin install ai-maestro-architect-agent@ai-maestro-plugins --scope local` → NOT IN MARKETPLACE
- `claude plugin install Emasoft/ai-maestro-architect-agent --scope local` → NOT FOUND

## Impact
- Config tab shows 0 skills, 0 agents, 0 commands, 0 hooks — everything empty
- Role-plugin is "enabled" in settings.local.json but never actually downloaded/installed
- All title changes appear to succeed but the plugin content is missing

## Solutions

### Option A: Publish role-plugins TO the marketplace
Add 6 plugin entries to `ai-maestro-plugins` marketplace's plugin.manifest.json, each pointing to their GitHub repo. Then `claude plugin install <name>@ai-maestro-plugins` would work.

### Option B: Use `claude plugin marketplace add` per role-plugin repo
Each role-plugin repo IS itself a valid marketplace (has .claude-plugin/). Register each as a standalone marketplace:
```
claude plugin marketplace add Emasoft/ai-maestro-architect-agent
claude plugin install ai-maestro-architect-agent@ai-maestro-architect-agent --scope local
```

### Option C: Direct git clone + symlink
Skip the Claude CLI entirely. Clone the repo directly into the agent's .claude/plugins/cache/ directory and update settings.local.json manually.

### Recommended: Option A
The marketplace manifest needs to list the 6 role-plugins as external sources. This is how Claude's marketplace system is designed to work — the marketplace is the registry, individual repos are the source.
