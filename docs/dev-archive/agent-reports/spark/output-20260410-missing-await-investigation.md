# Investigation: Missing `await` in API Route Service Calls
Generated: 2026-04-10T00:15:00Z

## Summary

Investigated 7 API route files reported as having missing `await` on service function calls.
**All 7 service functions are SYNCHRONOUS** -- they are plain `function` (not `async function`)
returning `ServiceResult<T>` directly, not `Promise<ServiceResult<T>>`. No bug exists.

## Evidence

| # | Route File | Service Function | Signature | Async? |
|---|-----------|-----------------|-----------|--------|
| 1 | `app/api/agents/[id]/local-config/route.ts` | `scanAgentLocalConfig(id)` | `function scanAgentLocalConfig(agentId: string): ServiceResult<AgentLocalConfig>` | NO |
| 2 | `app/api/agents/[id]/playback/route.ts` | `getPlaybackState(id, sessionId)` | `function getPlaybackState(agentIdOrName: string, sessionId?: string \| null): ServiceResult<Record<string, unknown>>` | NO |
| 3 | `app/api/agents/[id]/playback/route.ts` | `controlPlayback(id, body)` | `function controlPlayback(agentIdOrName: string, body: {...}): ServiceResult<Record<string, unknown>>` | NO |
| 4 | `app/api/agents/[id]/metrics/route.ts` | `getMetrics(agentId)` | `function getMetrics(agentId: string): ServiceResult<any>` | NO |
| 5 | `app/api/agents/[id]/skills/route.ts` | `getSkillsConfig(id)` | `function getSkillsConfig(agentId: string): ServiceResult<Record<string, unknown>>` | NO |
| 6 | `app/api/agents/[id]/amp/addresses/route.ts` | `listAMPAddresses(id)` | `function listAMPAddresses(agentId: string): ServiceResult<any>` | NO |
| 7 | `app/api/agents/[id]/email/addresses/[address]/route.ts` | `getEmailAddressDetail(id, address)` | `function getEmailAddressDetail(agentId: string, address: string): ServiceResult<any>` | NO |
| 8 | `app/api/agents/[id]/email/addresses/route.ts` | `listEmailAddresses(id)` | `function listEmailAddresses(agentId: string): ServiceResult<any>` | NO |

## Files Modified
None.

## Changes Made
None -- no changes needed.

## Notes
- Adding `await` to synchronous calls is technically harmless (JS awaits non-Promises as identity) but would be misleading, suggesting these functions are async when they are not.
- The report that flagged these as bugs likely used a heuristic (route handler is `async` + service call lacks `await`) without checking the actual service function signatures.
- Note that in the same `metrics/route.ts`, `updateMetrics` IS correctly awaited (line 51) -- that function likely IS async. The pattern is inconsistent but correct in each case.
