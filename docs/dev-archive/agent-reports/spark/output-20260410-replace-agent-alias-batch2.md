# Quick Fix Instructions: Replace deprecated agent.alias with agent.name
Generated: 2026-04-10T00:30:00Z

## Changes Made

Change 1:
- File: `services/groups-service.ts`
- Line(s): 240
- Change: `agent.name || agent.alias || 'unknown'` -> `agent.name || 'unknown'`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 2:
- File: `app/companion/page.tsx`
- Line(s): 137, 375
- Change: Removed `|| activeAgent.alias` and `|| agent.alias` from display name chains
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 3:
- File: `app/zoom/page.tsx`
- Line(s): 94, 100, 151
- Change: Removed alias variable from search filter; removed `|| selectedAgent.alias` from display name
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 4:
- File: `app/immersive/page.tsx`
- Line(s): 248
- Change: `agent.label || agent.name || agent.alias || agent.id` -> `agent.label || agent.name || agent.id`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 5:
- File: `app/zoom/agent/page.tsx`
- Line(s): 44
- Change: `agent.label || agent.name || agent.alias || 'Agent'` -> `agent.label || agent.name || 'Agent'`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 6:
- File: `services/agents-messaging-service.ts`
- Line(s): 130, 380, 417, 455, 481, 502, 529, 560, 568, 611, 637, 661, 669, 727, 753
- Change: All 15 occurrences of `agent.name || agent.alias` replaced with `agent.name` (with or without `|| 'unknown'` fallback)
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 7:
- File: `services/headless-router.ts`
- Line(s): 2334
- Change: `agent.name || agent.alias` -> `agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 8:
- File: `services/governance-service.ts`
- Line(s): 115
- Change: `agent.name || agent.alias` -> `agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 9:
- File: `services/messages-service.ts`
- Line(s): 97, 100
- Change: `agent.alias || agent.name` -> `agent.name`; `agent.label || agent.alias || agent.name` -> `agent.label || agent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

Change 10:
- File: `lib/index-delta.ts`
- Line(s): 489
- Change: `registryAgent.name || registryAgent.alias` -> `registryAgent.name`
- Fix Applied: FIXED
- Review of the Changes: PASS
- Lint check: PASS
- Type check: PASS

## Files Modified
1. `services/groups-service.ts` - Removed deprecated alias fallback in notifyGroupSubscribers
2. `app/companion/page.tsx` - Removed alias from 2 display name chains
3. `app/zoom/page.tsx` - Removed alias from search filter and display name
4. `app/immersive/page.tsx` - Removed alias from display name chain
5. `app/zoom/agent/page.tsx` - Removed alias from display name chain
6. `services/agents-messaging-service.ts` - Removed all 15 alias references
7. `services/headless-router.ts` - Removed alias from COS name response
8. `services/governance-service.ts` - Removed alias from manager name response
9. `services/messages-service.ts` - Removed alias from email index response mapping
10. `lib/index-delta.ts` - Removed alias from session name lookup

## Notes
- `npx tsc --noEmit` passes with zero errors
- Intentionally NOT changed: `toResolved.alias`/`fromResolved.alias` in message-send.ts (AMP identity), `host.aliases` in hosts-service.ts (host alias array)
- Total occurrences replaced: 25 across 10 files
