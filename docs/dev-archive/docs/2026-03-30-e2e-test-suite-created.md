# E2E Test Suite Created: Teams, Groups, Agents

**Date:** 2026-03-30
**Status:** Complete

## Files Created

1. **`tests/e2e/playwright.config.ts`** — Playwright config targeting localhost:23000, single worker, 2min timeout, screenshots on failure
2. **`tests/e2e/helpers.ts`** — 25+ shared helpers for API setup/teardown, sidebar navigation, team/group forms, title dialog interaction, password entry, profile panel tabs
3. **`tests/e2e/teams-groups-agents.spec.ts`** — 12 tests across 8 describe blocks covering Phases 1-8 + Groups + Meetings

## Files Modified

- **`package.json`** — Added `"test:e2e"` script + `@playwright/test` devDependency

## Test Coverage (12 tests)

| Phase | Test | SSIDs Covered |
|-------|------|---------------|
| Phase 1 | Dashboard loads, Teams tab accessible | SSID00001-00002 |
| Phase 1 | Create team "alpha-squad" with 2 agents | SSID00003-00010 |
| Phase 2 | Agents grouped under team, title auto-assigned | SSID00011-00017 |
| Phase 3 | Assign COS to genny-bot via title dialog | SSID00018-00023 |
| Phase 4 | Change alexandre to ORCHESTRATOR | SSID00024-00034 |
| Phase 5 | Remove agent from team, title resets to AUTONOMOUS | SSID00035-00046 |
| Phase 6 | Re-add agent, re-assign ORCHESTRATOR | SSID00047-00056 |
| Phase 7-8 | Singleton titles (COS/ORCH) disabled for others | SSID00057-00066 |
| Groups | Create group with agents | - |
| Groups | Edit group to remove agent | - |
| Groups | Delete group | - |
| Meetings | Start meeting navigates to meeting page | - |

## How to Run

```bash
# Run all E2E tests (server must be running at localhost:23000)
yarn test:e2e

# Or directly:
npx playwright test tests/e2e/teams-groups-agents.spec.ts --config=tests/e2e/playwright.config.ts
```

## Key Design Decisions

- **Sequential execution** — Tests share server state (teams, agent titles), so they run in order with a single worker
- **API-based setup/teardown** — Each describe block uses `beforeAll`/`afterAll` to create and clean up teams via API, ensuring a known starting state
- **fullCleanup()** — Deletes test teams/groups and resets agent titles after each phase
- **Governance password** — Force-set to known value at the start of each phase to handle both fresh and existing password states
- **Selectors** — Based on text content, HTML attributes (`placeholder`, `title`, `type`), and CSS class patterns from the actual component source code
