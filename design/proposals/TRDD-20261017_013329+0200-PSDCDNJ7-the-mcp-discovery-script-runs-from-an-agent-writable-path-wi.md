---
trdd-id: PSDCDNJ7
title: The MCP discovery script runs from an agent-writable path with no owner card
column: proposal
status: proposed
created: 2026-10-17T01:33:29+0200
updated: 2026-10-17T01:41:49+0200
current-owner: main-agent@ai-maestro
created-by: main-agent@ai-maestro
task-type: security
min-approval-requirement: manager
scope: project
project-id: ai-maestro
approved: false
priority: 1
severity: high
labels: [security, sandbox]
external-refs: [TRDD-O0RHX7K6, TRDD-NB70FKKT]
effort: S
npt: [TRDD-TXVUJGWX]
---

# The MCP discovery script runs from an agent-writable path with no owner card

## Problem

lib/agent-exec-site-inventory.ts entry `mcp-discovery-script-source` (execClass 4) says: "scripts_dev/mcp_discovery.py is executed via `uv run` by both discovery routes. It lives in a GITIGNORED tree (A5) — an exec'd script no review or CI gate ever sees." Its executingProcess is "the ai-maestro server". The inventory lists it `open` with remedy "Relocate into the reviewed tree or digest-verify; independent of the class-3 route fix above." but names no owning card, though the type doc defines `open` as "remedy stated, owner named".

Agent-writable: the inventory classes this entry as class 4 (repo-tree exec); per TRDD-NB70FKKT the repo tree, scripts_dev/ included, is owned by the agent uid and so agent-writable.

It also breaks a clean install (measured 2026-10-17): scripts_dev/ is gitignored (.gitignore:127) and scripts_dev/mcp_discovery.py is not tracked by git, yet two production routes execute it — app/api/settings/mcp-discover/route.ts:38 and app/api/settings/element-content/route.ts:66. On any checkout without that local file, mcp-discover answers 500 'MCP discovery script not found at scripts_dev/mcp_discovery.py'. So relocation into the tracked tree is needed for correctness; on its own it does nothing for security (see Proposed fix), and digest-verifying the gitignored copy would not fix the clean install.

## Why it matters

It is one of the 6 open entries that keep TRDD-O0RHX7K6 ship gate (execSiteShipGate) shut. An unconfined process executing an agent-writable script defeats the sandbox (the general form of TRDD-NB70FKKT).

## Proposed fix

Two steps, in order. (a) TRDD-TXVUJGWX moves the script into the tracked tree and repoints both routes — this fixes clean installs and does NOT remediate the inventory entry, because the tracked tree is agent-writable too (TRDD-NB70FKKT). (b) Before exec, verify the script against a digest pinned in a committed file next to it (the mechanism keychain-probe-script uses, commit 2270ef7e2), or resolve it from a root-owned location per TRDD-K4BEKT3L. Only after (b) does the inventory entry become remediated.


## Acceptance

- [ ] TRDD-TXVUJGWX landed: the script is tracked and both routes use the tracked path.
- [ ] The script is digest-verified before exec (or resolved from a root-owned location), and a test reddens when the digest does not match.
- [ ] The inventory entry is `remediated`, naming the commit.
- [ ] tests/security/agent-exec-site-inventory.test.ts is green.

## Approval log
- 2026-10-17T01:39:14+0200 — NOTE: assignee left unset; trddgrep rejects the session identity ai-maestro-hub-session (ai-maestro#168).
- 2026-10-17T01:41:38+0200 — NOTE: TRDD-TXVUJGWX can be approved on its own; it is derived from this card only for ordering (track the script before pinning it).
