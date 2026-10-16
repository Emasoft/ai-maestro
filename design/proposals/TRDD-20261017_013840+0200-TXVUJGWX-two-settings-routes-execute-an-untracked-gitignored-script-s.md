---
trdd-id: TXVUJGWX
title: Two settings routes execute an untracked gitignored script, so MCP discovery fails on every clean install
column: proposal
status: proposed
created: 2026-10-17T01:38:40+0200
updated: 2026-10-17T01:43:19+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: bugfix
min-approval-requirement: manager
scope: project
project-id: ai-maestro
approved: false
parent-trdd: TRDD-PSDCDNJ7
priority: 1
severity: high
effort: S
labels: [bugfix, mcp, clean-install]
external-refs: [TRDD-PSDCDNJ7]
derived: true
derived-kind: npt
---

# Two settings routes execute an untracked gitignored script, so MCP discovery fails on every clean install



## Problem

scripts_dev/ is gitignored (.gitignore:127) and scripts_dev/mcp_discovery.py is not tracked by git, yet app/api/settings/mcp-discover/route.ts:38 and app/api/settings/element-content/route.ts:66 execute it. On any checkout without that local file, mcp-discover answers 500 "MCP discovery script not found at scripts_dev/mcp_discovery.py". Measured 2026-10-17 with git check-ignore and git ls-files.

## Proposed fix

Move mcp_discovery.py into the tracked tree (e.g. scripts/), point both routes at the tracked path through one shared constant, keep behaviour otherwise identical. This fixes clean installs only; it does NOT make the script safe to exec under the sandbox (that is TRDD-PSDCDNJ7).

## Acceptance

- [ ] The script is tracked by git.
- [ ] Both routes resolve it from the tracked path.
- [ ] A test resolves the script path both routes use (one shared constant) and asserts it exists and is tracked by git (git ls-files --error-unmatch). A source scan is not enough: both routes build the path with join(PROJECT_ROOT, 'scripts_dev', 'mcp_discovery.py'), which never contains the string scripts_dev/.
- [ ] The existing route tests stay green.

## Approval log
