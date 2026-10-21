/**
 * The columns an `archive` may target. Kept in its own module with NO imports so the
 * standalone trddgrep CLI can read it without loading the harness authorization closure
 * (lib/trdd-authz.ts pulls next, the agent registry, governance and argon2). trdd-authz.ts
 * re-exports this set, so the route-side and CLI-side checks stay one definition.
 */
export const ARCHIVABLE_STATES: ReadonlySet<string> = new Set(['completed', 'cancelled', 'superseded'])
