# Missing Await Audit Report — 2026-04-07

## Summary

Audited 12 API route files for missing `await` on async service calls. **10 of 12 were false positives** — the service functions are synchronous (`export function`, not `export async function`), so no `await` is needed. 2 files had a genuine issue (missing try-catch, not missing await).

## Findings Per File

| # | File | Flagged Call | Async? | Action |
|---|------|-------------|--------|--------|
| 1 | `app/api/agents/directory/route.ts` | `getDirectory()` | No (`export function`) | False positive — already has try-catch |
| 2 | `app/api/v1/governance/requests/route.ts` | `listCrossHostRequests()` | No (`export function`) | False positive — already has try-catch |
| 3 | `app/api/teams/route.ts` | `listAllTeams()` | No (`export function`) | False positive — sync call is correct |
| 4 | `app/api/teams/[id]/documents/route.ts` | `listTeamDocuments()` | No (`export function`) | False positive — sync call is correct |
| 5 | `app/api/teams/[id]/kanban/items/[itemId]/route.ts` | `configureProjectTemplate`, `moveProjectItem`, `archiveProjectItem` | No (all `export function`) | False positive — all sync, already in try-catch |
| 6 | `app/api/agents/[id]/playback/route.ts` | `getPlaybackState`, `controlPlayback` | No (both `export function`) | False positive — both sync, already in try-catch |
| 7 | `app/api/groups/[id]/route.ts` | `getGroupById()` | No (`export function`) | False positive — sync call is correct |
| 8 | `app/api/teams/[id]/chief-of-staff/route.ts` | `checkRateLimit()` | No (`export function`) | False positive — sync call is correct |
| 9 | `app/api/hosts/identity/route.ts` | `getHostIdentity()` | No (`export function`) | **FIXED** — added try-catch (was missing) |
| 10 | `app/api/subconscious/route.ts` | `getSubconsciousStatus()` | No (`export function`) | **FIXED** — added try-catch (was missing) |
| 11 | `app/api/messages/forward/route.ts` | `forwardMessage()` | Yes (async) | Already has `await` and try-catch |
| 12 | `app/api/v1/auth/rotate-keys/route.ts` | `rotateKeypair()` | Yes (`export async function`) | Already has `await` |

## Changes Made

### File 9: `app/api/hosts/identity/route.ts`
- Added try-catch around `getHostIdentity()` call with `console.error` + 500 response

### File 10: `app/api/subconscious/route.ts`
- Added try-catch around `getSubconsciousStatus()` call with `console.error` + 500 response

## Verification

- `npx tsc --noEmit` — passed with zero errors after changes
