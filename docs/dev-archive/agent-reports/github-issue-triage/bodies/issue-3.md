# #3 — Haephestos v2 completion — archive v1 legacy code

author: Emasoft · created: 2026-03-13T04:59:04Z · updated: 2026-07-12T07:34:56Z

---

## Problem
Haephestos v2 Phase A is approximately 75% complete. The new terminal-based architecture is functional (agent creation page, TomlPreviewPanel, HaephestosLeftPanel, Upload button all work). However, v1 legacy code has NOT been removed/archived, blocking Phase A completion.

## V1 Files to Archive (move to docs_dev/archive/)

### Dead Service Code
- `services/creation-helper-service.ts` (698 LOC) — All terminal parsing code (14 dead functions: simpleHash, sessionExists, sourceAgentFile, deployedAgentFile, deployAgentFile, removeAgentFile, sanitizeInput, stripAnsi, parseConfigBlocks, detectResponseState, createCreationHelper, deleteCreationHelper, getCreationHelperStatus, sendMessage, captureResponse)

### Dead UI Component
- `components/AgentCreationHelper.tsx` (931 LOC) — V1 custom chat UI with message polling, response capture, terminal output parsing, markdown rendering, file attachment UI, PSS profile generation buttons

### Dead API Routes
- `app/api/agents/creation-helper/session/route.ts` — V1 session management
- `app/api/agents/creation-helper/chat/route.ts` — V1 message relay
- `app/api/agents/creation-helper/response/route.ts` — V1 response capture

### Dead Tests
- `tests/services/creation-helper-service.test.ts` — Tests for the dead service

## References to Clean Up
- `components/AgentList.tsx` — Remove `showAdvancedCreateModal` state (line 171), the `AgentCreationHelper` import, and the conditional render block (lines 1517-1519)
- `services/headless-router.ts` — Remove route registrations for `/api/agents/creation-helper/session`, `/chat`, `/response`

## V2 Components (Already Done)
- `app/agent-creation/page.tsx` — New page with desktop + mobile layouts
- `components/TomlPreviewPanel.tsx` — Polls .agent.toml every 5s
- `components/HaephestosLeftPanel.tsx` — Avatar + file list
- Upload button in `TerminalView.tsx` — Benefits all agents
- `agents/haephestos-creation-helper.md` — Updated persona

## Phase B (Separate Scope)
Role selection in simple wizard, auto-staffing dialog — tracked in issue #XX.
