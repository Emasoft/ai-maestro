/**
 * The pure `manage-trdd` verb decision — split out of lib/trdd-authz.ts.
 *
 * WHY A SEPARATE FILE: lib/trdd-authz.ts imports `NextResponse` from 'next/server', and in
 * an esbuild ESM bundle that drags in next/dist/compiled/ua-parser-js, which dies with
 * `ReferenceError: __dirname is not defined`. The `trddgrep archive` CLI path must load
 * `decideTrddVerb` WITHOUT next, so everything that needs no `NextResponse` lives here.
 * Never import 'next/server' (directly or transitively) into this module — pinned by
 * tests/unit/trdd-verb-decision-no-next.test.ts. lib/trdd-authz.ts re-exports these
 * symbols, so route-side importers are unchanged.
 */
import type { AgentAuthResult } from './agent-auth'
import { authorize, type TrddVerb, type TrddApprovalTitle } from './authorization'
import { readTrdd } from './trdd-store'
import { getAgent, getAgentByNameAnyHost } from './agent-registry'
import { parseTrddIdentity, formatTrddIdentity } from './trdd-vocabulary'

/** The authority ladder of aimaestro-trdd-approval.md, verbatim. */
const LADDER = new Set<string>(['none', 'orchestrator', 'chief-of-staff', 'manager', 'user'])

/**
 * The DEPRECATED `approval-tier: N` field, decoded. Never written — only read,
 * so a TRDD authored before the rename still authorizes correctly instead of
 * silently falling back to the default.
 */
const LEGACY_TIER: Record<string, TrddApprovalTitle> = {
  '0': 'none',
  '1': 'chief-of-staff',
  '2': 'manager',
  '3': 'user',
}

/** Internal to the trdd-authz / trdd-verb-decision pair; not a general-purpose helper. */
export function str(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() || null
  if (typeof v === 'number') return String(v)
  return null
}

/**
 * Resolve a TRDD's `min-approval-requirement:` to the ladder.
 *
 * An absent, unknown, or unparseable value resolves to `manager` — NEVER to
 * `none`. Defaulting an unreadable field to "no approval needed" would mean a
 * typo in frontmatter silently opens a card to the entire fleet. The safe
 * direction for an unknown tier is the restrictive one.
 */
export function readMinApproval(fm: Record<string, unknown>): TrddApprovalTitle {
  const raw = str(fm['min-approval-requirement'])?.toLowerCase()
  if (raw && LADDER.has(raw)) return raw as TrddApprovalTitle

  const legacy = str(fm['approval-tier'])
  // Inherited properties are not legacy tiers (TRDD-6KD79BQD).
  if (legacy && Object.hasOwn(LEGACY_TIER, legacy)) return LEGACY_TIER[legacy]

  return 'manager'
}

/**
 * Resolve a TRDD actor field to a registry agent id.
 *
 * These fields hold a LOGICAL name, not a UUID — real corpora carry values like
 * `ai-maestro-session`, `main`, `claude-opus-session`, `maestro`. Most will not
 * resolve to a registered agent at all, and that is fine: an unresolvable
 * assignee simply means no agent can claim to BE the assignee, so only MANAGER
 * (or a team ORCHESTRATOR, which itself needs a resolvable assignee) can act.
 * Conservative by construction.
 *
 * Comparing the raw string against `auth.agentId` (a UUID) would never match and
 * would silently deny the genuine assignee — which is why this resolution exists
 * rather than a naive equality check at the call site.
 */
function resolveActor(v: unknown): string | null {
  const s = str(v)
  if (!s || s === 'null' || s === 'none' || s === 'unassigned') return null
  // The identity grammar first (ai-maestro#168). `name#uuid` resolves by the UUID — names
  // can be reused after a hard delete, the id cannot — and a name that no longer matches
  // the registry is reported, never silently accepted. `user` and `main-agent@…` are not
  // agents: the human owner is granted before the matrix, and a project's main agent has
  // no registry entry, so both resolve to "no agent" (fail closed, as legacy values do).
  const id = parseTrddIdentity(s)
  if (id) {
    if (id.kind !== 'agent') return null
    const agent = getAgent(id.uuid)
    if (!agent) return null
    if (agent.name !== id.name) {
      console.warn(`[trdd-verb-decision] identity ${s} names "${id.name}" but agent ${id.uuid} is registered as "${agent.name}" — resolving by id`)
    }
    return id.uuid
  }
  // LEGACY values, readable forever (archived cards are immutable): a bare UUID (what the
  // API's approve/refuse/archive/promote wrote before #168) or a bare registered name (what
  // its create wrote). Anything else — session labels, OS logins — resolves to no agent.
  if (getAgent(s)) return s
  return getAgentByNameAnyHost(s)?.id ?? null
}

/**
 * The identity an API write records for the AUTHENTICATED caller — the ONE helper every
 * TRDD route uses, so create (which wrote a NAME) and approve/refuse/archive/promote (which
 * wrote a bare UUID) can no longer disagree (ai-maestro#168). The human owner is `user`.
 * An authenticated agent id that the registry cannot name is a server fault, not a value to
 * write: it throws rather than record a half-identity on a card that may become immutable.
 */
export function trddActorIdentity(agentId: string | null | undefined): string {
  if (!agentId) return 'user'
  const agent = getAgent(agentId)
  const identity = agent ? parseTrddIdentity(`${agent.name}#${agentId}`) : null
  if (!identity) throw new Error(`authenticated agent ${agentId} has no registry name in the identity grammar`)
  return formatTrddIdentity(identity)
}

/**
 * A pure `manage-trdd` decision — no `NextResponse`, no HTTP status, so a caller that
 * is not a route (the `trddgrep archive` CLI verb, TRDD-4NISAY49) can use the exact
 * same decision `withAuthorizedTrdd` uses, without dragging `next/server` into a
 * standalone script.
 *
 * Not found is `{allowed:false, status:404, reason:…}` rather than a thrown error —
 * the two route-facing statuses (404 / 403) are both ordinary refusals here, and the
 * wrapper in lib/trdd-authz.ts is the only place that turns either into a `NextResponse`.
 */
export function decideTrddVerb(
  auth: AgentAuthResult,
  designDir: string,
  id: string,
  verb: TrddVerb
): { allowed: true } | { allowed: false; status: number; reason: string } {
  const trdd = readTrdd(designDir, id)
  if (!trdd) {
    return { allowed: false, status: 404, reason: `TRDD ${id} not found` }
  }

  const fm = trdd.frontmatter ?? {}
  const decision = authorize(auth, 'manage-trdd', undefined, {
    verb,
    minApproval: readMinApproval(fm),
    assigneeAgentId: resolveActor(fm['assignee']),
    createdByAgentId: resolveActor(fm['created-by']),
    // The life stage and the column AS ON DISK: `archive` authority turns on both
    // (proposal → author only; failed → MANAGER / team COS), and reading them here,
    // inside the document lock, is what stops a requested target state from
    // standing in for the card's real one.
    zone: trdd.zone,
    column: trdd.column,
  })

  if (!decision.allowed) {
    return { allowed: false, status: 403, reason: decision.reason ?? `${verb} not authorized` }
  }
  return { allowed: true }
}
