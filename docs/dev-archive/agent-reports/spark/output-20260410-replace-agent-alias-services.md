# Quick Fix Instructions: Replace deprecated agent.alias display name fallbacks in service files
Generated: 2026-04-10T00:15:00Z

## Changes Made

Change 1:
- File: `services/agents-core-service.ts`
- Line(s): 434, 563-564, 887, 933, 1052, 1126, 1235, 1309, 1425, 1703
- Change: Replaced 11 display-name fallbacks: `agent.name || agent.alias || X` -> `agent.name || X` and `agent.name || agent.alias` -> `agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A (no eslint configured for this file type)
- Type check: PASS

Change 2:
- File: `services/config-notification-service.ts`
- Line(s): 50
- Change: `requestingAgent.name || requestingAgent.alias` -> `requestingAgent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A
- Type check: PASS

Change 3:
- File: `services/agents-chat-service.ts`
- Line(s): 180, 270
- Change: `agent.name || agent.alias` -> `agent.name` (2 occurrences)
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A
- Type check: PASS

Change 4:
- File: `services/agents-transfer-service.ts`
- Line(s): 314, 568, 645, 1059, 1097
- Change: 4x `agent.name || agent.alias` -> `agent.name`; 1x `agent.alias || agent.id` -> `agent.name || agent.id` (filename in FormData)
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A
- Type check: PASS

Change 5:
- File: `services/sessions-service.ts`
- Line(s): 247, 490
- Change: `agentData.name || agentData.alias` -> `agentData.name` and `agent.name || agent.alias` -> `agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A
- Type check: PASS

Change 6:
- File: `services/element-management-service.ts`
- Line(s): 3596
- Change: `agent.name || agent.alias` -> `agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS, FIXED
- Lint check: N/A
- Type check: PASS

## Backward-Compat Patterns Preserved (NOT touched)

- `agents-core-service.ts:512` - `alias: agent.alias` (field mapping)
- `agents-core-service.ts:662` - `body.name || body.alias` (API input acceptance)
- `agents-core-service.ts:673` - `delete cleanBody.alias` (cleanup)
- `agents-transfer-service.ts:388` - `alias: agent.alias` (field mapping)
- `agents-transfer-service.ts:1118,1133` - `importResult.agent?.alias` (import data)
- `sessions-service.ts:854` - `agentConfig.alias = newName` (rename migration)

## Files Modified
1. `services/agents-core-service.ts` - 11 display-name alias fallbacks removed
2. `services/config-notification-service.ts` - 1 display-name alias fallback removed
3. `services/agents-chat-service.ts` - 2 display-name alias fallbacks removed
4. `services/agents-transfer-service.ts` - 5 display-name alias fallbacks removed (incl. FormData filename fix)
5. `services/sessions-service.ts` - 2 display-name alias fallbacks removed
6. `services/element-management-service.ts` - 1 display-name alias fallback removed

## Notes
- Total: 22 display-name fallbacks replaced across 6 files
- TypeScript type check (`npx tsc --noEmit`): PASS with zero errors
- All 6 backward-compatibility patterns intentionally preserved
