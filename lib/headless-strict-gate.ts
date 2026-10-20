/**
 * TRDD-HGE9T6VT increment A — the central strict-route gate of the HEADLESS router.
 *
 * WHY THIS EXISTS: full mode applies the strict-route table at each Next.js route's call site
 * (`requireSudoToken` -> `decideAidTitle` for an agent caller). `services/headless-router.ts` reimplements the routes
 * and, measured 2026-10-17, none of the 27 strict routes it serves read the table at runtime: 17 reproduce the check by
 * hand (7 call `authorize()`, 10 something else), so a new strict route served there with only `authenticateAgent()`
 * was reachable by any authenticated agent (AUTHENTICATION substituting for AUTHORIZATION). This gate runs once per
 * request, after the credential check and before the handler, and answers from the SAME `decideAidTitle` full mode uses.
 *
 * Pure: no I/O of its own beyond what the injected tables do. Every table is injectable so the no-rule and registry-drift
 * paths are tested with real code and injected data, not module mocks.
 *
 * WHAT IT DELIBERATELY DOES NOT DO (each pinned by tests/unit/headless-strict-gate*.test.ts):
 *  - the system owner is not judged here: owner sudo in headless stays its own box (headless mints no sudo token);
 *  - a FULLY delegated route is not judged here: the full-mode twin it forwards to runs requireSudoToken itself, so
 *    judging it here too would run decideAidTitle (and the portfolio-token check) twice;
 *  - the HEADLESS_DEFER_TO_HANDLER routes: see that constant.
 */
import {
  decideAidTitle,
  ensureStrictRoutesChecked,
  STRICT_AGENT_RULES,
  type AidTitleDenial,
} from '@/lib/sudo-guard'
import { requiresSudo } from '@/lib/security-registry'
import { buildAuthContext, type AgentAuthResult } from '@/lib/agent-auth'

/**
 * Strict routes whose handler, not the table, decides for an agent caller. Keys are `METHOD template` (the
 * `STRICT_AGENT_RULES` key format).
 *
 * WHY each is deferred (the gate would otherwise be STRICTER than full mode and break a documented feature):
 *  - PUT/DELETE /api/teams/[id]/orchestrator: full mode never consults the table for an agent here. The route calls
 *    requireSudoToken only on the USER path (`!auth.agentId`, app/api/teams/[id]/orchestrator/route.ts:56-58) and decides
 *    an agent by hand, "MANAGER or this team's own CHIEF-OF-STAFF" (same file :66-75, R28/R32). The table says
 *    `manage-team` = MANAGER only, so gating here would 403 an own-team COS that full mode (and the headless handler's
 *    own isManager||isChiefOfStaff check) admits.
 *  - PATCH /api/agents/[id]: KNOWN GAP, deliberately not closed in increment A. Plain-field bodies are looser than full
 *    mode (which guards only bodies carrying a changeable field, app/api/agents/[id]/route.ts:120-123), and headless
 *    delegates only program/programArgs/workingDirectory bodies, so governanceTitle/name/avatar/githubRepo skip the table
 *    (a MANAGER self-rename is refused in full mode and allowed headless). Widening the delegation changes owner sudo,
 *    the governanceTitle pipeline and the response shape: increment B.
 *  - DELETE /api/agents/[id]/session: full mode's SESSION-ONLY branch (no `?deleteAgent=true`) decides in the handler and
 *    never consults the table. The route calls requireSudoToken only on the deleteAgent branch (route.ts:207); the
 *    session-only branch goes straight to the service (route.ts:238-241), which calls `authorize()` itself
 *    (services/agents-core-service.ts:1899) and returns the reason as the error string. So gating here would give the
 *    agent a DIFFERENT envelope than full mode produces: the gate answers `{error: 'aid_title_forbidden', message, route}`
 *    while full mode answers `{error: <the same authorize() reason>}` — same verdict, different body shape, so a client
 *    branching on the error code behaves differently by mode. The route IS strict (security-registry.json:
 *    "DELETE_/api/agents/[id]/session": "strict") and DOES have a STRICT_AGENT_RULES entry (lib/sudo-guard.ts:417,
 *    `delete-session`), so the table would decide it — with an envelope full mode never produces. Deferring aligns the two
 *    modes on full mode's shape. TRDD-FUAK2C18.
 * A key is honoured only if it also has a STRICT_AGENT_RULES entry (see headlessStrictDecision), and a test pins that
 * each deferred handler still contains its own agent check.
 */
export const HEADLESS_DEFER_TO_HANDLER: ReadonlySet<string> = new Set([
  'PUT /api/teams/[id]/orchestrator',
  'DELETE /api/teams/[id]/orchestrator',
  'PATCH /api/agents/[id]',
  'DELETE /api/agents/[id]/session',
])

export interface HeadlessStrictTables {
  /** Is `METHOD template` a strict route? Takes the TEMPLATE, never the concrete path (see defaultIsStrict). */
  isStrict(method: string, template: string): boolean
  /** Registry-vs-tables drift check; THROWS on drift (ensureStrictRoutesChecked). */
  ensureChecked(): void
  /** The agent decision (decideAidTitle); reads STRICT_AGENT_RULES / SYSTEM_OWNER_ONLY_STRICT / AGENT_POLICY_PENDING. */
  decide(auth: AgentAuthResult, method: string, template: string, rawPathname: string): AidTitleDenial | null
  /** Keys that have an agent rule: a defer entry without one is not honoured. */
  ruleKeys: ReadonlySet<string>
  deferToHandler: ReadonlySet<string>
}

/**
 * LITERAL routes that the registry's wildcard strict keys happen to match (`[id]` compiles to `[^/]+`) but that must NOT
 * be judged by the gate. An EXACT list, not a structural rule: the previous rule ("a literal template is strict only if
 * it is itself a registry key") left EVERY future literal sibling of a wildcard strict key ungated (default-open); now a
 * literal route that matches a wildcard strict key and is not listed here is judged by decideAidTitle (no rule -> 403,
 * fail closed). Keys are `METHOD template`. Each entry is safe only while its handler restricts itself by hand:
 *  - DELETE /api/sessions/restore (matches DELETE_/api/sessions/[id]): owner-only, services/headless-router.ts:880-885
 *    (`!buildAuthContext(auth).isSystemOwner` -> 403).
 *  - POST /api/sessions/me/restart (matches POST_/api/sessions/[id]/restart): self-only, the target is derived from
 *    `auth.agentId` (handler at services/headless-router.ts:1033-1040, no named target to authorize); judging it would
 *    find no rule for the literal key and 403 every agent's self-restart.
 *  - DELETE /api/agents/creation-helper/session (matches DELETE_/api/agents/[id]/session): owner-only wizard,
 *    services/headless-router.ts:1389-1395 (`!isSystemOwner` -> 403).
 */
export const LITERAL_STRICT_EXEMPTIONS: readonly string[] = Object.freeze([
  'DELETE /api/sessions/restore',
  'POST /api/sessions/me/restart',
  'DELETE /api/agents/creation-helper/session',
] as const)

export function isLiteralStrictExemption(key: string): boolean {
  return LITERAL_STRICT_EXEMPTIONS.includes(key)
}

/**
 * Passing the template, not the concrete path, keeps the registry key and the decideAidTitle key identical. A template
 * WITH a param segment that merely matches (param-name drift) stays strict, so decideAidTitle fails it closed.
 */
function defaultIsStrict(method: string, template: string): boolean {
  return requiresSudo(method, template) && !isLiteralStrictExemption(`${method} ${template}`)
}

export const REAL_HEADLESS_STRICT_TABLES: HeadlessStrictTables = {
  isStrict: defaultIsStrict,
  ensureChecked: ensureStrictRoutesChecked,
  decide: decideAidTitle,
  ruleKeys: new Set(Object.keys(STRICT_AGENT_RULES)),
  deferToHandler: HEADLESS_DEFER_TO_HANDLER,
}

export interface HeadlessStrictInput {
  /** The validated credential. null/undefined for the exempt paths (whitelist, forwarded peer): fails closed on a strict route. */
  auth: AgentAuthResult | null | undefined
  method: string
  /** The matched route's TEMPLATE, e.g. `/api/sessions/[id]/stop`. */
  template: string
  /** The raw request pathname (not decoded), exactly what full mode hands decideAidTitle. */
  rawPathname: string
  /** True only for a route that ALWAYS forwards to its full-mode twin. */
  delegated: boolean
}

export interface HeadlessStrictDenial {
  status: number
  body: Record<string, unknown>
}

/** null = let the handler run; otherwise the refusal to send. Never throws. */
export function headlessStrictDecision(
  input: HeadlessStrictInput,
  tables: HeadlessStrictTables = REAL_HEADLESS_STRICT_TABLES,
): HeadlessStrictDenial | null {
  const { auth, method, template, rawPathname, delegated } = input
  if (!tables.isStrict(method, template)) return null

  // WHY a 500 naming the drift: the registry and the guard tables disagree about which routes are strict, so no strict
  // decision can be trusted. ensureStrictRoutesChecked throws on every call until fixed (fail closed), as in full mode.
  try {
    tables.ensureChecked()
  } catch (err) {
    return {
      status: 500,
      body: { error: 'strict_routes_drift', message: err instanceof Error ? err.message : String(err) },
    }
  }

  // No identity to judge (whitelist / forwarded-peer paths never carry one): a strict route must not run on that.
  if (!auth) {
    return { status: 403, body: { error: 'aid_title_forbidden', message: 'No verified identity for a strict operation.' } }
  }

  // buildAuthContext, not `!auth.agentId`: it is model-aware (a signed-in non-owner user has no agentId either).
  if (buildAuthContext(auth).isSystemOwner) return null

  if (delegated) return null

  const key = `${method} ${template}`
  // A deferred key without an agent rule is not honoured: it falls through to decide(), which fails it closed.
  if (tables.deferToHandler.has(key) && tables.ruleKeys.has(key)) return null

  const denial = tables.decide(auth, method, template, rawPathname)
  if (!denial) return null
  const { status, ...body } = denial
  return { status, body }
}
