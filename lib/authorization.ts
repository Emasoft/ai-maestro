/**
 * Centralized Authorization (RBAC)
 *
 * Single point of RBAC decisions for AI Maestro governance.
 * Replaces per-endpoint governance checks with a consistent policy.
 *
 * Auth hierarchy:
 *   system-owner (web UI) → all allowed
 *   MANAGER → all allowed
 *   CHIEF-OF-STAFF → own team agents only
 *   Others → self only
 *
 * …with ONE hierarchy-independent exception, and it is deliberately the first
 * rule you read here: R42 (USER mandate, 2026-07-14). No agent may DRIVE
 * another agent's session — not a MANAGER, not a CHIEF-OF-STAFF. See
 * DRIVE_ACTIONS below. The hierarchy above governs who may act ON an agent;
 * it never governs who may act AS one.
 */

import type { AgentAuthResult } from './agent-auth'
// TRDD-0IPK36MS: these were previously lazy `require('./…')` calls inside
// lookupGovernanceTitle/lookupTeamIdForAgent. That pattern is invisible to
// production bundlers (webpack/Turbopack resolve a literal require() fine)
// but is UNRESOLVABLE under this project's Vitest/vite-node setup — a
// synchronous `require()` of a relative, extensionless .ts sibling from
// deep inside a function call is not intercepted by vite-node's transform,
// so Node's native CJS resolver looks for `./team-registry.js` (no `.ts`
// fallback) and always throws MODULE_NOT_FOUND. The catch block then
// silently failed CLOSED (team-less / autonomous) on EVERY call, which
// meant authorize()'s COS-own-team change-title branch had NEVER been
// exercised for real by any test in this codebase — every existing test
// that touches this path fully mocks '@/lib/authorization' instead.
// Static imports resolve identically in both production and tests, with no
// circular-import risk (verified: none of these three modules import this
// file, directly or transitively).
import { isManager, isChiefOfStaffAnywhere } from './governance'
import { getAgent } from './agent-registry'
import { loadTeams } from './team-registry'

// ============================================================================
// Types
// ============================================================================

export type AuthAction =
  | 'modify-agent'      // PATCH agent properties (name, folder, avatar, etc.) — NOT title
  | 'change-title'      // Change governance title — special rules: only MANAGER/COS, never self
  | 'delete-agent'      // DELETE agent
  | 'send-command'      // Send command to agent's tmux session
  | 'restart-session'   // Restart agent session
  // R42.8 (USER ruling, 2026-08-05): read/answer the prompt a STALLED agent is
  // blocked on. Deliberately its OWN action and NOT a loosening of
  // 'send-command' — R42 revokes cross-agent send-command and that stays true.
  | 'unblock-prompt'    // Read/answer another agent's PENDING prompt (R42.8 only)
  | 'hibernate-agent'   // Hibernate agent
  | 'wake-agent'        // Wake agent
  | 'link-session'      // Link a tmux session name to an agent record (registry write)
  | 'delete-session'    // Kill an agent's tmux session and/or unlink it (no agent delete)
  | 'create-session'    // SVC2-MAJ-01: createSession is a registry-write + tmux-spawn primitive
  | 'register-agent'    // Register/overwrite an agent record (filesystem write primitive)
  // TRDD-F1SL03CK: the IN-BAND creation path (`POST /api/agents` → CreateAgent), as
  // distinct from `register-agent` above — that one is the bootstrap primitive and is
  // system-owner ONLY, and its own comment says to use this path instead. Until this
  // action existed, `POST /api/agents` called `authenticateFromRequest` and NOTHING
  // else: authentication standing in for authorization, so ANY authenticated agent of
  // ANY title could create agents. R30.1 ("the CHIEF-OF-STAFF requires the MANAGER's
  // approval/mandate to create agents") was law with no enforcement anywhere.
  | 'create-agent'      // POST /api/agents — in-band agent creation (MANAGER + COS)
  | 'manage-team'       // Create/modify/delete teams
  | 'manage-skills'     // Install/remove skills on an agent
  | 'manage-group'      // SVC2-MAJ-07/08: create/update/delete groups + subscribe/notify
  // TRDD-K2WJH7RF: the 3-pillars TRDD lifecycle write verbs. This is the FIRST
  // action that is NOT agent-targeted: a TRDD has no target agent — it has an
  // approval TIER, and the tier names who may act. Its matrix therefore mirrors
  // aimaestro-trdd-approval.md, not the "may caller X act on agent Y" model every
  // other action uses. The ROUTE resolves the TRDD's facts from disk and passes
  // them in as TrddAuthContext, so authorize() stays synchronous and does no I/O.
  | 'manage-trdd'       // PATCH /api/trdd/[id] + approve|refuse|promote|archive
  // 'manage-amp-address' (SVC2-MAJ-18) was DELETED by TRDD-YEE33F3A Part 3: it was
  // wired to zero routes while all four address routes authorize with 'modify-agent'.
  // An action that exists only in a test reads as coverage. Re-adding it means
  // migrating all four address routes at once — never wiring it into just one.
  | 'export-agent'      // TRDD-YEE33F3A: download an agent's full archive — INCLUDING keys/private.pem
  | 'view-agent'        // Read agent data (currently open, for future lockdown)

export interface AuthorizationResult {
  allowed: boolean
  reason?: string
}

/** The TRDD lifecycle write verbs (TRDD-K2WJH7RF Part 1). */
export type TrddVerb = 'edit' | 'approve' | 'refuse' | 'promote' | 'archive'

/**
 * The TITLE that must approve a TRDD — its `min-approval-requirement:` field.
 * This is the authority ladder of aimaestro-trdd-approval.md, verbatim.
 */
export type TrddApprovalTitle = 'none' | 'orchestrator' | 'chief-of-staff' | 'manager' | 'user'

/**
 * The TRDD facts a `manage-trdd` decision needs.
 *
 * The ROUTE reads these off disk and passes them in. authorize() deliberately
 * does NOT grow a filesystem read: it is synchronous and today touches only the
 * registry and the team file. Keeping it honest about what it knows is why the
 * tier arrives as an argument rather than being resolved here (TRDD-K2WJH7RF).
 */
export interface TrddAuthContext {
  /** Which write verb is being attempted. */
  verb: TrddVerb
  /** The target TRDD's `min-approval-requirement:` — the title that must approve. */
  minApproval: TrddApprovalTitle
  /** The TRDD's `assignee:` (agent id), if any — it may `edit` its own card. */
  assigneeAgentId?: string | null
  /** The TRDD's author (`created-by:`). Self-approval is refused — see below. */
  createdByAgentId?: string | null
  /** The folder the card sits in — its life stage (TRDD-MQE5D28T). `archive` needs it. */
  zone?: 'proposals' | 'tasks' | 'archived' | null
  /** The card's `column:` as read from disk BEFORE any transition. `archive` needs it. */
  column?: string | null
}

/**
 * The one authority ladder. `user` is NOT an agent: no agent ever satisfies it,
 * which is exactly what makes a Tier-3 (USER-reserved) TRDD unapprovable by the
 * whole fleet, MANAGER included.
 *
 * Titles absent from this map (member, architect, integrator, maintainer,
 * autonomous) have NO approval authority — they score 0 and may approve only a
 * `none`-tier TRDD, which by definition needs no approval at all.
 */
export const TRDD_AUTHORITY: Record<string, number> = {
  none: 0,
  orchestrator: 1,
  'chief-of-staff': 2,
  manager: 3,
  user: 4,
}

/** Authority of an AGENT caller. Never returns the USER rung — agents cannot hold it. */
function agentAuthority(title: string | undefined | null): number {
  if (!title) return 0
  // Own keys only: a prototype key (constructor, toString, __proto__) passes `in` and a bare lookup on a plain object (TRDD-6KD79BQD).
  const rung = Object.hasOwn(TRDD_AUTHORITY, title) ? TRDD_AUTHORITY[title] : undefined
  // `user` is unreachable for an agent even if a registry record somehow said so.
  return rung === undefined || rung >= TRDD_AUTHORITY.user ? 0 : rung
}

/**
 * The actions an agent may perform on ITSELF (TRDD-D3RP7KQZ, USER decision
 * 2026-07-09). Every other action, applied to self, is denied.
 *
 * The line is between DRIVING a surface and CHANGING what the agent IS.
 *
 * An agent may never reconfigure itself: title, role plugin, skills, MCP
 * servers, hooks, sub-agents, team membership, name, folder. Only a MANAGER,
 * the agent's own COS, or the human via the UI may. The reason is that a
 * self-reconfigure is the one mistake an agent cannot recover from — uninstall
 * the role plugin that defines your job, or drop yourself from your team, and
 * nothing is left that can put it back.
 *
 * Driving its own surface is not that, and is allowed:
 *   • send-command    — inject into its own terminal (the janitor's idiom:
 *                       `/compact`, `/reload-plugins`), answer its own pending
 *                       permission prompt, enqueue a command on itself, push
 *                       HTML to its own dashboard panel. All four routes carry
 *                       this action.
 *   • hibernate-agent — put itself to sleep. `wake-agent` is deliberately NOT
 *                       here: a sleeping agent cannot be the one to wake itself.
 *
 * The test for membership is mechanical: nothing in this set writes the agent's
 * registry record; everything outside it does. That is why it is a small closed
 * set here rather than a per-route exemption scattered across the guard.
 *
 * These grant an agent nothing it could not already do by typing into its own
 * terminal. Configuration is not like that — a self-reconfigure over the API
 * would bypass the Change* governance pipelines entirely.
 */
const SELF_DRIVE_ACTIONS: ReadonlySet<AuthAction> = new Set<AuthAction>([
  'send-command',
  'hibernate-agent',
  // Answering your OWN pending prompt is the original `ama-session` use case and
  // predates R42.8 — it is self-drive, not an exception to anything.
  'unblock-prompt',
])

/**
 * R42 — the actions that DRIVE a running agent's session. No agent may perform
 * one of these on ANOTHER agent. No title is exempt: not CHIEF-OF-STAFF, not
 * MANAGER. (USER mandate, 2026-07-14 — TRDD-BF3JN4TL, docs/GOVERNANCE-RULES.md
 * R42.)
 *
 * WHY it is absolute, and why it outranks the title hierarchy: a MESSAGE lands
 * in an inbox and the recipient decides whether to act on it. An INJECTED
 * command IS the recipient's own action — it bypasses the victim's judgment,
 * its rules, and its governance title. One agent typing into another's pane can
 * make it do anything the victim is permitted to do, which makes every other
 * rule in the system advisory: the R6 comm graph is only a boundary if messaging
 * is the ONLY channel; R26 identity-immutability means nothing if I can type
 * into your session; R30's mandate means nothing if I can make the MANAGER type
 * it for me. So the capability is not restricted — it is REVOKED.
 *
 * Messaging (AMP, governed by the R6 comm graph) is the only channel of
 * agent-to-agent influence. A MANAGER that needs an agent to act ASKS it.
 *
 * The boundary is DRIVE, not authority, and three things stay on the other side
 * of it — do not fold them in here:
 *   • CONFIGURATION (R42.6) — 'modify-agent', 'change-title', 'manage-skills'.
 *     MANAGER/COS still reconfigure an agent's skills, plugins, team, title.
 *     Configuring an agent is not driving it: it changes what the agent IS, and
 *     the agent's own judgment still runs on top of the new configuration.
 *   • LIFECYCLE — 'hibernate-agent', 'wake-agent', 'delete-session'. These stop
 *     or start a process; they never make the victim ACT. R9/R10/R11 grant them
 *     to MANAGER (any) and COS (own team), and R42 does not touch that.
 *   • SELF-drive — an agent driving its OWN surface (the janitor's `/compact`,
 *     answering its own prompt). That is SELF_DRIVE_ACTIONS above, and it is
 *     exactly what the `targetAgentId !== auth.agentId` test preserves.
 *   • UNBLOCK (R42.8, USER ruling 2026-08-05) — 'unblock-prompt', a SEPARATE
 *     action with its own title-scoped gate below. It answers a question the
 *     stalled agent itself raised; it never assigns work. Do NOT fold it in
 *     here, and do NOT re-open 'send-command' to reach it: the whole point is
 *     that the narrow verb is authorized and the general one stays revoked.
 *
 * ⚠ HONEST LIMIT — this closes the API, NOT the tmux channel. Every agent runs
 * under one OS uid, so `tmux send-keys -t <other-agent>` still succeeds and no
 * in-process guard can stop it. R42 therefore ships as API-enforced +
 * rule-mandated (the directive seeded read-only into every agent workdir's
 * .claude/rules/) — that is tamper-EVIDENT, not tamper-PROOF. Never describe it
 * as a sandbox. Real containment needs OS-level isolation (TRDD-BF3JN4TL §
 * honest limit; TRDD-a1019073).
 */
const DRIVE_ACTIONS: ReadonlySet<AuthAction> = new Set<AuthAction>([
  'send-command',
  'restart-session',
])


/**
 * ── TRDD-L6VV9Q7U — the EXPLICIT per-action authorization matrix ───────────
 *
 * Before this existed, authorize() ended with two blanket branches: a MANAGER was
 * unconditionally allowed on any other agent, and a CHIEF-OF-STAFF was allowed
 * across its own team. So an AuthAction with no dedicated branch ABOVE those two
 * lines was granted to the two most powerful titles in the system — not because
 * anyone weighed it, but because nobody wrote a line. The grant was invisible
 * precisely because it was the ABSENCE of code: adding an AuthAction granted it,
 * with no diff to review and no test to fail.
 *
 * The card's proof is a pair of comments, not a theory: `register-agent` is
 * system-owner-only because a security review reasoned about the exact
 * "registry-write + tmux-spawn" primitive that `create-session` IS — and
 * `create-session` was handed to every MANAGER and every COS over its team. Two
 * identical dangers, two opposite policies, and the difference between them was
 * an omission rather than a judgment. `link-session` sits in the same family.
 *
 * The matrix inverts the default. ACTION_POLICY is Record<AuthAction, ActionPolicy>,
 * so adding an AuthAction without a row is a TYPE ERROR — the decision becomes a
 * diff a human reviews instead of a silence nobody sees. An action absent from the
 * map (a value cast in from outside the enum) is DENIED at the matrix tail, never
 * admitted.
 *
 * Every row cites the rule that authorises it. A row with no rule is, by
 * construction, an invention — which is what this matrix makes visible.
 */
type ActionPolicy =
  /** A dedicated branch ABOVE the matrix decides this action and always returns. */
  | { kind: 'branch'; rule: string }
  /** The matrix tail evaluates it: which titles may act on ANOTHER agent. */
  | { kind: 'grant'; manager: boolean; cosOwnTeam: boolean; rule: string }
  /** Fail-closed spelling for a FUTURE action with no rule yet — DENY, pending a USER ruling. The four legacy undecided actions are flagged 'grant' rows ('UNRULED' rule text) instead. */
  | { kind: 'unruled'; rule: string }

const ACTION_POLICY_ROWS: Record<AuthAction, ActionPolicy> = {
  // ── Governed by a dedicated branch ABOVE the matrix ──────────────────────
  // Each of these returns before the matrix is reached, because its rule is not
  // expressible as a title grant: it carries a self-ban, a required target shape,
  // an approval tier, or an unconditional refusal. The row keeps the Record
  // exhaustive AND makes REMOVING the branch fail CLOSED here, instead of quietly
  // reopening the fall-through grant the branch was written to close.
  'change-title': { kind: 'branch', rule: 'R9/R10 + the no-self-title-change ban — the change-title branch above' },
  'delete-agent': { kind: 'branch', rule: 'R11 + the no-self-delete ban + USER ruling 2026-10-05 (MANAGER, or CHIEF-OF-STAFF over its own team; soft only) — the delete-agent branch above' },
  'manage-team': { kind: 'branch', rule: 'R9/R10/R12 — the manage-team branch above' },
  'create-agent': { kind: 'branch', rule: 'R30.1/R30.2 — the create-agent branch above' },
  'register-agent': { kind: 'branch', rule: 'SVC2-CRIT-04, system-owner only — the register-agent branch above' },
  'export-agent': { kind: 'branch', rule: 'TRDD-YEE33F3A, system-owner only — the export-agent branch above' },
  'manage-trdd': { kind: 'branch', rule: 'TRDD-K2WJH7RF, the approval-tier matrix — the manage-trdd branch above' },
  'unblock-prompt': { kind: 'branch', rule: 'R42.8 — the unblock-prompt branch above (never an ASSISTANT target; MANAGER, or CHIEF-OF-STAFF over its own team)' },

  // ── Evaluated by the matrix tail (the former "General rules") ────────────
  // `manager` / `cosOwnTeam` are the grants that used to be IMPLICIT in the two
  // blanket branches. Each row states the rule that authorises it: these are the
  // DECIDED policies the card contrasts with the undecided four below.
  'modify-agent': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'R42.6 (cross-agent CONFIGURATION is preserved; only cross-agent DRIVE is revoked)' },
  'manage-skills': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'R42.6 (cross-agent CONFIGURATION is preserved; only cross-agent DRIVE is revoked)' },
  'wake-agent': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'R10.3 (LIFECYCLE: start a process; it never makes the victim act)' },
  'hibernate-agent': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'R10.3 (LIFECYCLE: stop a process; it never makes the victim act)' },
  'view-agent': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'read-only — the card classes it harmless, so there is no restriction to state' },
  // R42 revokes cross-agent DRIVE for EVERY title. The R42 branch above denies it
  // first, so these rows are reached only on a self-target, which SELF_DRIVE_ACTIONS
  // already decided. `false/false` restates the rule HERE too, so no future
  // re-ordering of the branches can resurrect the grant it revoked.
  'send-command': { kind: 'grant', manager: false, cosOwnTeam: false, rule: 'R42 (no agent may inject a command into another agent, under any title)' },
  'restart-session': { kind: 'grant', manager: false, cosOwnTeam: false, rule: 'R42 (stop/restart are keystroke injection, whatever the route is named)' },

  // ── UNRULED LEGACY GRANTS — status quo preserved, NOT a decision (TRDD-L6VV9Q7U) ──
  // These four are the ones the card names. This change is a pure no-op: they keep
  // the grant they always had (MANAGER and own-team CHIEF-OF-STAFF allowed), which
  // was never a decision but the ABSENCE of one. Each rule string starts with
  // 'UNRULED' so the set stays greppable and a test pins it; the USER ruling moves
  // the row. An engineer must not choose for them in either direction.
  'delete-session': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'UNRULED — status quo preserved, NOT a decision. PENDING USER ANSWER asked 2026-10-05: a process-level session kill may be a hard-kill reserved to the user (see TRDD-A50RC5G8). TRDD-L6VV9Q7U ruling 1.' },
  'create-session': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'UNRULED — status quo preserved, NOT a decision. Pending TRDD-L6VV9Q7U ruling 2: registry-write + tmux-spawn primitive; register-agent is system-owner only.' },
  'link-session': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'UNRULED — status quo preserved, NOT a decision. Pending TRDD-L6VV9Q7U ruling 2: the same registry-write primitive family as create-session/register-agent.' },
  'manage-group': { kind: 'grant', manager: true, cosOwnTeam: true, rule: 'UNRULED — status quo preserved, NOT a decision. Pending TRDD-L6VV9Q7U ruling 3: R1 defines groups but never says who administers them.' },
}

// Deeply frozen at module load: any importer could otherwise flip `manager: true` on a row and
// authorize() would read the live object, making "every row is a reviewed diff" a compile-time-only property.
for (const row of Object.values(ACTION_POLICY_ROWS)) Object.freeze(row)
export const ACTION_POLICY: Readonly<Record<AuthAction, Readonly<ActionPolicy>>> = Object.freeze(ACTION_POLICY_ROWS)

// ============================================================================
// Authorization
// ============================================================================

/**
 * The ONLY titles a CHIEF-OF-STAFF may soft-delete, inside its own team (TRDD-A50RC5G8). Strings are the AgentRole
 * values of types/agent.ts (lowercase-kebab). This list is the orchestrator's INTERPRETATION of the USER ruling of
 * 2026-10-05 ("CHIEF-OF-STAFF (this one only in its own team) can kill/delete an agent"), not the ruling itself;
 * the user may amend it. Anything not listed is denied — manager, chief-of-staff, maintainer, autonomous, assistant,
 * and any title added in future stays denied until someone decides.
 * To change who a COS may delete, edit this const.
 */
const COS_DELETABLE_TITLES: readonly string[] = ['member', 'architect', 'orchestrator', 'integrator']

/**
 * Authorize an action based on authenticated identity.
 *
 * @param auth - Result from authenticateAgent()
 * @param action - What the caller wants to do
 * @param targetAgentId - Agent being acted upon (if applicable)
 * @returns Whether the action is allowed, with reason if denied
 */
export function authorize(
  auth: AgentAuthResult,
  action: AuthAction,
  targetAgentId?: string,
  trdd?: TrddAuthContext
): AuthorizationResult {
  // ── AUTH-CRIT-01 fix (2026-05-04) — fail-closed on errored auth result ──
  // BUG: previous version returned { allowed: true } for any auth result with
  // !auth.agentId, including failures where agentId is undefined because the
  // token was rejected. The error path coexisted with the system-owner path:
  // an `AgentAuthResult` from a failed authenticate() (e.g. malformed token)
  // would set { error: 'token_invalid', agentId: undefined } and slip into the
  // system-owner branch, granting unrestricted access to any caller that
  // forwarded the failed result. Verified by the comm-graph review agent.
  // FIX: check auth.error FIRST. Only when there is no error AND no agentId
  // is the caller a legitimate system-owner (web UI without agent identity).
  if (auth.error) {
    return { allowed: false, reason: auth.error }
  }

  // ── M1/U1 fix (2026-06-19 R26-R40 audit) — deny-by-default for a model-ON
  // non-system-owner USER principal ──────────────────────────────────────
  // BUG: under the user-authority model (R36/R37), a non-maestro web/AID user
  // resolves to { userId, userTitle:'user' } with NO agentId. The legacy
  // `!agentId ⇒ system-owner` grant below would then hand that ordinary user
  // unrestricted access on every agent-callable strict route (delete-agent,
  // delete-team, session kill/stop/restart). A `userId`-bearing principal whose
  // title is NOT maestro/maestro-delegate is the active-non-owner user and MUST
  // be denied here, NOT fall through into the system-owner branch.
  // ZERO-REGRESSION: this keys on the PRESENCE of `userId`, never on `!agentId`.
  // The flag-OFF web session resolves to `{}` (no userId — see agent-auth.ts
  // authenticateAgent Case 1), so it skips this branch and is still granted by
  // the legacy path below — byte-equivalent to pre-model behavior. A model-ON
  // system-owner (userTitle 'maestro' / 'maestro-delegate') also skips this
  // branch and keeps its system-owner grant.
  if (auth.userId && auth.userTitle !== 'maestro' && auth.userTitle !== 'maestro-delegate') {
    return {
      allowed: false,
      reason: `User "${auth.userTitle ?? 'user'}" is not authorized to ${action} via the AI Maestro API`,
    }
  }

  // System-owner (web UI) → always allowed (no error AND no agentId)
  if (!auth.agentId) {
    return { allowed: true }
  }

  // Resolve title: prefer session secret (always current), fall back to registry lookup
  const title = auth.governanceTitle || lookupGovernanceTitle(auth.agentId)

  // ── Special rule: change-title ──────────────────────────────
  // Title changes have unique governance constraints:
  //   - No agent can change its OWN title (not even MANAGER)
  //   - Only MANAGER and COS can change titles at all
  //   - COS is restricted to agents in their own team
  if (action === 'change-title') {
    // Self-assignment is always forbidden
    if (targetAgentId && targetAgentId === auth.agentId) {
      return { allowed: false, reason: 'No agent can change its own governance title' }
    }

    // MANAGER can change any other agent's title
    if (title === 'manager') {
      return { allowed: true }
    }

    // COS can change titles of agents in their own team
    if (title === 'chief-of-staff') {
      if (!targetAgentId) {
        return { allowed: false, reason: 'Chief-of-Staff must specify target agent for title change' }
      }
      // TRDD-A50RC5G8: registry decides — caller must be the chiefOfStaffId of a team containing the target. The
      // token's team id can be stale and a chief-of-staff TITLE is not supervision.
      const supervision = cosSupervision(auth.agentId, targetAgentId)
      if (supervision === 'ok') {
        // Target-title deny-list. A MANAGER may sit in a team's agentIds, so supervision alone is not enough: a chair
        // must not retitle an agent that outranks it (authority ladder: manager > chief-of-staff). An ASSISTANT is
        // refused by the same precedent as the unblock-prompt branch of this file (`targetTitle === 'assistant'`,
        // line 846): its session is a human conversation surface. A chief-of-staff TITLE held by a non-chair confers
        // no authority, so it is deliberately NOT listed. Fail closed on an unknown/unreadable target.
        let rawTargetTitle: unknown
        try {
          const targetAgent = getAgent(targetAgentId)
          if (!targetAgent) {
            return { allowed: false, reason: `Chief-of-Staff cannot change the title of ${targetAgentId}: target agent is not in the registry (TRDD-A50RC5G8)` }
          }
          rawTargetTitle = targetAgent.governanceTitle
        } catch (err) {
          console.error('[authorization] change-title target lookup failed:', err)
          return { allowed: false, reason: 'Chief-of-Staff cannot change the title of an agent whose record could not be read (TRDD-A50RC5G8)' }
        }
        const targetTitle = typeof rawTargetTitle === 'string' ? rawTargetTitle.trim().toLowerCase() : ''
        if (targetTitle === 'manager' || targetTitle === 'assistant') {
          return { allowed: false, reason: 'Chief-of-Staff cannot change the title of a MANAGER or an ASSISTANT (TRDD-A50RC5G8)' }
        }
        return { allowed: true }
      }
      if (supervision === 'unreadable') {
        return { allowed: false, reason: 'Team registry could not be read; refusing to change the title (TRDD-A50RC5G8)' }
      }
      return { allowed: false, reason: 'Chief-of-Staff can only change titles of agents in their own team' }
    }

    // Everyone else: denied
    return { allowed: false, reason: `Only MANAGER or CHIEF-OF-STAFF can change governance titles` }
  }

  // ── Special rule: delete-agent ──────────────────────────────
  // USER ruling 2026-10-05 (TRDD-A50RC5G8): MANAGER, and a CHIEF-OF-STAFF over its OWN team, may delete an agent —
  // soft only; DeleteAgent (services/element-management-service.ts) refuses hard/deleteFolder for any agent caller.
  // No agent can delete itself via API.
  if (action === 'delete-agent') {
    if (targetAgentId && targetAgentId === auth.agentId) {
      return { allowed: false, reason: 'No agent can delete itself via API' }
    }
    if (title === 'manager') {
      return { allowed: true }
    }
    if (title === 'chief-of-staff') {
      // TRDD-A50RC5G8: the grant is decided by the REGISTRY alone — the caller must be the chiefOfStaffId of a team
      // that contains the target. auth.teamId is deliberately NOT consulted (a token's team id outlives a team
      // change), and the title alone is not supervision (a COS-titled member of a team passed the old team-equality test).
      const supervision = targetAgentId ? cosSupervision(auth.agentId, targetAgentId) : 'not-cos'
      if (supervision === 'unreadable') {
        // A throwing read says nothing about who chairs what — do not tell the caller it chairs no team.
        return { allowed: false, reason: 'Team registry could not be read; refusing (soft delete only)' }
      }
      if (supervision === 'not-cos') {
        return {
          allowed: false,
          reason: 'You are not the chief of staff of any team that contains this agent (soft delete only)',
        }
      }
      if (supervision === 'other-team') {
        return { allowed: false, reason: 'Chief-of-Staff can only delete agents in their own team (soft delete only)' }
      }
      // Supervision is not enough: a MANAGER (team-registry exempts it from single-team membership), an
      // ASSISTANT or any other non-working title can be listed in agentIds, so the target's title is tested
      // against an allow-list. Fail CLOSED like the unblock-prompt branch: unknown target or a throwing
      // registry read → denied.
      let rawTitle: unknown
      try {
        const targetAgent = getAgent(targetAgentId as string)
        if (!targetAgent) {
          return {
            allowed: false,
            reason: `A CHIEF-OF-STAFF may not delete ${targetAgentId}: target agent is not in the registry (TRDD-A50RC5G8)`,
          }
        }
        rawTitle = targetAgent.governanceTitle
      } catch (err) {
        console.error('[authorization] delete-agent target lookup failed:', err)
        return {
          allowed: false,
          reason: 'A CHIEF-OF-STAFF may not delete an agent whose record could not be read (TRDD-A50RC5G8)',
        }
      }
      // Untitled / empty / non-string title is NOT defaulted to member: fail closed.
      const targetTitle = typeof rawTitle === 'string' ? rawTitle.trim().toLowerCase() : ''
      if (!targetTitle) {
        return {
          allowed: false,
          reason: 'A CHIEF-OF-STAFF may not delete an agent that has no governance title (TRDD-A50RC5G8)',
        }
      }
      if (!COS_DELETABLE_TITLES.includes(targetTitle)) {
        return {
          allowed: false,
          reason: `A CHIEF-OF-STAFF may delete only team members it supervises (${COS_DELETABLE_TITLES.join(', ')}); target title is ${targetTitle}`,
        }
      }
      return { allowed: true }
    }
    return { allowed: false, reason: 'Only MANAGER, or a CHIEF-OF-STAFF over its own team, can delete agents (soft delete only)' }
  }

  // ── Special rule: manage-team (create/delete teams) ─────────
  // Only system-owner and MANAGER can create or delete teams.
  if (action === 'manage-team') {
    if (title === 'manager') {
      return { allowed: true }
    }
    return { allowed: false, reason: 'Only MANAGER can manage teams' }
  }

  // ── Special rule: create-agent (in-band creation) ──────────
  // TRDD-F1SL03CK. Two rules compose here and NEITHER is sufficient alone — that is
  // the whole finding, so it is worth stating where the code is:
  //
  //   R30.2 — a team-creation mandate authorizes the COS to create the 5 base members
  //           plus specialised MEMBERs. So a COS creating agents IS normal operation,
  //           and this layer must not deny it outright.
  //   R30.1 — but the COS "requires the MANAGER's approval/mandate" to do so. That is
  //           a per-act check, not a title check, and it is what the portfolio token
  //           enforces (`OPERATIONS_REQUIRING_TOKEN`, lib/portfolio-check.ts).
  //
  // So: this gate answers "is this caller ALLOWED TO HOLD the authority" (a title
  // question), and the token gate answers "does this caller HAVE a mandate right now"
  // (a per-act question). Enforcing only the token would let any title present a
  // mandate; enforcing only the title would let a COS create agents with no mandate
  // at all. The card's own words: "the token gate alone is not sufficient — it
  // enforces 'has a mandate', not 'is allowed to hold one'."
  //
  // The system-owner / web caller was already granted by the `!auth.agentId` branch
  // far above, so by this line the caller is provably an agent.
  if (action === 'create-agent') {
    if (title === 'manager' || title === 'chief-of-staff') {
      return { allowed: true }
    }
    return {
      allowed: false,
      reason: 'Only MANAGER and CHIEF-OF-STAFF can create agents (R30.1/R30.2); a COS additionally requires a MANAGER mandate',
    }
  }

  // ── Special rule: register-agent ───────────────────────────
  // SVC2-CRIT-04 fix (2026-05-06): registerAgent writes ~/.aimaestro/agents/<id>.json
  // and creates tmux sessions under arbitrary names. Only system-owner is permitted —
  // not even MANAGER, because registerAgent is the bootstrap primitive that mints
  // agent records. Use createAgent + ChangeTitle pipelines for in-band agent creation.
  if (action === 'register-agent') {
    return { allowed: false, reason: 'Only the system owner can register agent records' }
  }

  // ── Special rule: export-agent ─────────────────────────────
  // TRDD-YEE33F3A. The export archive is not "the agent's data" — it is the
  // agent's IDENTITY. exportAgentZip() does `archive.directory(getKeysDir(id),
  // 'keys')` (services/agents-transfer-service.ts), copying the directory whose
  // private.pem lib/amp-keys.ts annotates "Agent's private key (NEVER shared)".
  // The same archive carries registrations/ (external AMP provider API keys),
  // agent.db, and every inbox/sent/archived message.
  //
  // Handing that to ANY agent — MANAGER and the target's own COS included —
  // creates an unbounded, undetectable impersonation capability. The holder can
  // forge Ed25519-signed AMP messages as the victim forever, and no downstream
  // governance check can tell those from the real thing, because they ARE
  // correctly signed. MANAGER already governs an agent completely without ever
  // needing its signing key; COS coordinates a team, it does not impersonate its
  // members. There is no role here for which "can sign as you" is the right
  // grant.
  //
  // So this mirrors `register-agent`: system-owner ONLY. The `!auth.agentId`
  // branch above has already granted the human/web caller, so by the time
  // control reaches this line the caller is provably an agent. Deny, always.
  //
  // Self-export is denied too, and deliberately. It grants an agent nothing it
  // lacks (it can read its own keys off disk today) while turning the API into a
  // single-request exfiltration channel for a compromised one. If a real
  // self-backup flow ever needs this, widen it here, on purpose, with a test.
  if (action === 'export-agent') {
    return {
      allowed: false,
      reason: 'Only the system owner can export an agent — the archive contains keys/private.pem',
    }
  }

  // ── Special rule: manage-trdd (TRDD-K2WJH7RF) ──────────────
  // The first NON-agent-targeted action, and it MUST return early. Every rule
  // below keys on a target agent, and in particular the general
  // "MANAGER → always allowed" would otherwise let a MANAGER approve a Tier-3
  // (USER-reserved) TRDD and approve its OWN proposal — the two things this
  // matrix exists to forbid.
  //
  // The human/system-owner never reaches this line (granted at `!auth.agentId`
  // above), so the caller here is provably an AGENT.
  if (action === 'manage-trdd') {
    if (!trdd) {
      // Fail closed. A manage-trdd check with no TRDD context cannot be decided,
      // and guessing would mean guessing an approval tier.
      return {
        allowed: false,
        reason: 'manage-trdd requires the TRDD context (verb + min-approval-requirement)',
      }
    }

    const callerRung = agentAuthority(title)
    // An unrecognized tier is treated as MANAGER-level, never as `none`: an
    // unparseable frontmatter field must not silently open a card to everyone.
    const requiredRung = Object.hasOwn(TRDD_AUTHORITY, trdd.minApproval)
      ? TRDD_AUTHORITY[trdd.minApproval]
      : TRDD_AUTHORITY.manager

    switch (trdd.verb) {
      // `edit` = the mechanical column transitions, which are EXEMPT from
      // approval (aimaestro-manager-approval-defaults.md §A). So the gate is
      // OWNERSHIP, not tier: the card's assignee drives its own card, its team's
      // ORCHESTRATOR dispatches it, MANAGER may always act.
      case 'edit': {
        if (title === 'manager') return { allowed: true }
        if (trdd.assigneeAgentId && trdd.assigneeAgentId === auth.agentId) {
          return { allowed: true }
        }
        if (title === 'orchestrator' && trdd.assigneeAgentId) {
          // TRDD-A50RC5G8: the registry decides (the caller must be the orchestratorId of a team containing the
          // assignee). The old `auth.teamId ??` let a token's team id — valid for 1 hour — outlive a team change.
          const orch = orchestratorOverAssignee(auth.agentId as string, trdd.assigneeAgentId)
          if (orch === 'ok') return { allowed: true }
          if (orch === 'unreadable') {
            return { allowed: false, reason: 'Team registry could not be read; refusing to edit the TRDD (TRDD-A50RC5G8)' }
          }
          return {
            allowed: false,
            reason: 'ORCHESTRATOR can only edit TRDDs assigned within its own team',
          }
        }
        return {
          allowed: false,
          reason: 'Only the TRDD assignee, its team ORCHESTRATOR, or MANAGER can edit a TRDD',
        }
      }

      // approve / promote share one rule because promotion IS the approval act.
      // Letting them diverge would make `promote` a way to launder an approval
      // the caller could not grant.
      case 'approve':
      case 'promote': {
        // Self-approval defeats the approval system entirely. Mirrors the way
        // change-title already refuses self even for a MANAGER.
        if (trdd.createdByAgentId && trdd.createdByAgentId === auth.agentId) {
          return { allowed: false, reason: `An agent cannot ${trdd.verb} a TRDD it authored` }
        }
        if (trdd.minApproval === 'user') {
          return {
            allowed: false,
            reason: `This TRDD requires USER approval — no agent can ${trdd.verb} it`,
          }
        }
        if (callerRung < requiredRung) {
          return {
            allowed: false,
            reason: `${title || 'agent'} cannot ${trdd.verb} a TRDD requiring ${trdd.minApproval} approval`,
          }
        }
        return { allowed: true }
      }

      // `refuse` carries the same authority as approve — deciding a proposal is
      // ONE gate, whichever way it goes. Self is deliberately NOT banned here:
      // refusing your own proposal is a withdrawal, and withdrawing costs the
      // system nothing.
      case 'refuse': {
        if (trdd.minApproval === 'user') {
          return {
            allowed: false,
            reason: 'This TRDD requires USER approval — no agent can refuse it',
          }
        }
        if (callerRung < requiredRung) {
          return {
            allowed: false,
            reason: `${title || 'agent'} cannot refuse a TRDD requiring ${trdd.minApproval} approval`,
          }
        }
        return { allowed: true }
      }

      // `archive` makes a card DEFINITIVE (TRDD-MQE5D28T D3, owner rulings 2026-09-24).
      // Who may do it depends on the card's life stage, read from disk BEFORE the move:
      //   proposals/ → its AUTHOR only. MANAGER and CHIEF-OF-STAFF never archive a proposal.
      //   failed     → MANAGER, or the CHIEF-OF-STAFF of the assignee's team — never the
      //                owner. The column checked is the one on disk, so asking for
      //                `state: cancelled` cannot launder a failed card past this rule.
      //   otherwise  → MANAGER or the owner (assignee or author), as before.
      // These rules bind AGENTS: the human system owner is granted before this matrix
      // (`!auth.agentId`), which is intended — outside the harness the USER decides.
      // WHICH target states are legal is a DATA invariant enforced in trdd-authz.ts,
      // because it must bind that human owner too.
      case 'archive': {
        if (!trdd.zone) {
          // Fail closed: without the life stage the author-only and failed-card rules
          // cannot be applied, and guessing "tasked" would grant MANAGER a proposal.
          return { allowed: false, reason: 'archive requires the card\'s folder (zone) to decide who may archive it' }
        }
        if (trdd.zone === 'archived') {
          // An archived card is definitive history (TRDD-MQE5D28T D8): archiving it AGAIN
          // could only rewrite it. Until step-5 G9 removes the store's in-place
          // archived→superseded rewrite, this is the cheap gate that stops an archived
          // `failed` card from having its forensic column overwritten. It binds AGENTS only:
          // the human-owner bypass above the matrix still reaches the store — G9 closes that.
          return {
            allowed: false,
            reason: 'Archived cards are immutable, definitive history — they cannot be archived again (owner ruling 2026-09-24: no option may exist to un-archive a TRDD)',
          }
        }
        if (trdd.zone === 'proposals') {
          if (trdd.createdByAgentId && trdd.createdByAgentId === auth.agentId) return { allowed: true }
          return {
            allowed: false,
            reason: 'Only its author can archive a proposal — MANAGER and CHIEF-OF-STAFF never archive a proposal (owner ruling 2026-09-24)',
          }
        }
        if (trdd.column === 'failed') {
          if (title === 'manager') return { allowed: true }
          if (title === 'chief-of-staff' && trdd.assigneeAgentId) {
            // Same team scope as the ORCHESTRATOR edit rule: a COS is its own team's
            // entry point (R6 v3). An unresolvable assignee has no team → deny.
            // TRDD-A50RC5G8: registry chiefOfStaffId of the assignee's team, never the token's (stale) team id or the title.
            const supervision = cosSupervision(auth.agentId, trdd.assigneeAgentId)
            if (supervision === 'ok') {
              return { allowed: true }
            }
            if (supervision === 'unreadable') {
              return { allowed: false, reason: 'Team registry could not be read; refusing to archive a failed TRDD (TRDD-A50RC5G8)' }
            }
          }
          return {
            allowed: false,
            reason: 'Archiving a failed TRDD makes it definitive — only MANAGER, or the CHIEF-OF-STAFF of its assignee\'s team, may decide that (owner rulings 2026-09-24)',
          }
        }
        if (title === 'manager') return { allowed: true }
        const isOwner =
          (trdd.assigneeAgentId && trdd.assigneeAgentId === auth.agentId) ||
          (trdd.createdByAgentId && trdd.createdByAgentId === auth.agentId)
        if (isOwner) return { allowed: true }
        return { allowed: false, reason: 'Only the TRDD owner or MANAGER can archive a TRDD' }
      }

      default: {
        // Exhaustiveness: a new verb must STATE its policy here, never inherit one.
        const unknown: never = trdd.verb
        return { allowed: false, reason: `Unknown TRDD verb: ${String(unknown)}` }
      }
    }
  }

  // ── R42: no agent may DRIVE another agent ───────────────────
  // The USER's absolute rule (2026-07-14, TRDD-BF3JN4TL). See DRIVE_ACTIONS for
  // the full argument. This MUST sit above the general "MANAGER → always
  // allowed" and the COS own-team grant below — those are precisely the two
  // titles it revokes, and it is the only rule here that binds a MANAGER.
  //
  // Fails CLOSED on an unresolved target: `undefined !== auth.agentId` denies.
  // That matters — the session routes resolve `[id]` (a tmux session NAME) to an
  // agent id via a registry read, and a stale/unknown session name yields
  // `undefined`. "We could not prove this is you" must never read as "it is you".
  //
  // The human/system-owner never reaches this line (granted at `!auth.agentId`
  // above), so the caller here is provably an AGENT. The USER driving an agent
  // from the dashboard — including the chat box that carries the MANAGER its
  // orders — is unaffected.
  if (DRIVE_ACTIONS.has(action) && targetAgentId !== auth.agentId) {
    return {
      allowed: false,
      reason:
        `R42: no agent may ${action} on another agent — not even a MANAGER or CHIEF-OF-STAFF. ` +
        `Messaging is the only channel of agent-to-agent influence: ask, never inject.`,
    }
  }

  // ── R42.8 — the UNBLOCK exception, title-scoped ─────────────
  // USER ruling 2026-08-05 (verbatim, first person, having been reminded R42 is
  // absolute): a question or permission query blocking an agent from doing its
  // work is the ONE case where reading and answering another agent's terminal is
  // necessary — "only the MANAGER and the CHIEF-OF-STAFF are allowed".
  //
  // Why this does not undo R42's rationale: an INJECTED command is the victim's
  // own action taken without its judgment. A pending prompt is the opposite —
  // the agent already CHOSE the action and is waiting on an input IT asked for.
  // Answering it resumes the agent's own decision; it never supplies a new one.
  //
  // Reached only when targetAgentId !== auth.agentId — self-unblock is
  // SELF_DRIVE_ACTIONS below, and it must stay that way so an agent can always
  // answer its own prompt regardless of title.
  //
  // WHY A TITLE-SCOPED GATE IS WORTH ANYTHING HERE: the caller's identity and
  // title are NOT self-asserted. THE SERVER IS THE NOTARY of every agent
  // identity — it created or imported the agent, it registered the agent and its
  // AID into the signed ledger, it alone holds the private key that signs and
  // rotates that AID, and it alone signs and verifies AMP messages. So
  // `auth.agentId` / `auth.governanceTitle` arriving here are the server reading
  // back its OWN notarized record, which is why this decision can be trusted at
  // all. An agent CLAIMING a title over any other channel proves nothing.
  if (action === 'unblock-prompt' && targetAgentId !== auth.agentId) {
    // Fails CLOSED on an unresolved target, same reasoning as the R42 test
    // above: "we could not prove who this is" must never read as "it is fine".
    if (!targetAgentId) {
      return {
        allowed: false,
        reason: 'R42.8: unblocking requires a resolved target agent — refusing an unidentified target',
      }
    }

    let targetTitle: string | null = null
    try {
      const targetAgent = getAgent(targetAgentId)
      if (!targetAgent) {
        return {
          allowed: false,
          reason: `R42.8: target agent ${targetAgentId} is not in the registry — refusing to unblock an unknown session`,
        }
      }
      targetTitle = (targetAgent.governanceTitle as string | undefined)?.toLowerCase() ?? null
    } catch (err) {
      // A registry read that THREW is not a registry read that said "no". Deny,
      // and say so — a swallowed error here would silently widen the exception.
      console.error('[authorization] R42.8 target lookup failed:', err)
      return {
        allowed: false,
        reason: 'R42.8: could not read the target agent record — refusing to unblock',
      }
    }

    // (d) NEVER an ASSISTANT, under ANY title. Its session is the surface a
    // human talks THROUGH, so text injected there is indistinguishable from
    // something its human said — an unblock would forge the human's intent.
    if (targetTitle === 'assistant') {
      return {
        allowed: false,
        reason:
          'R42.8: no title may unblock an ASSISTANT — its session is a human conversation surface, ' +
          'so injected text is indistinguishable from something the human said.',
      }
    }

    if (title === 'manager') {
      return { allowed: true }
    }

    if (title === 'chief-of-staff') {
      // TRDD-A50RC5G8: registry chiefOfStaffId of the target's team; stale token team id / title are not supervision.
      const supervision = cosSupervision(auth.agentId, targetAgentId)
      if (supervision === 'ok') {
        return { allowed: true }
      }
      if (supervision === 'unreadable') {
        return { allowed: false, reason: 'R42.8: team registry could not be read — refusing to unblock (TRDD-A50RC5G8)' }
      }
      return {
        allowed: false,
        reason: 'R42.8: a CHIEF-OF-STAFF may only unblock agents of its OWN team',
      }
    }

    return {
      allowed: false,
      reason: `R42.8: only a MANAGER or a CHIEF-OF-STAFF may unblock another agent (caller title: ${title})`,
    }
  }

  // ── Universal rule: no agent can RECONFIGURE itself via API ─
  // Agents cannot change their own properties, title, skills, plugins, MCP
  // servers, hooks, sub-agents or team, and cannot delete themselves. Only the
  // MANAGER, the agent's own COS, or the human via the UI may do that.
  //
  // SELF-DRIVE is the exception and returns ALLOWED here. It must return early:
  // the general rules below deny any non-MANAGER/COS caller that names a target,
  // and "itself" is a target.
  if (targetAgentId && targetAgentId === auth.agentId) {
    if (SELF_DRIVE_ACTIONS.has(action)) {
      return { allowed: true }
    }
    return { allowed: false, reason: 'No agent can modify itself via the AI Maestro API' }
  }

  // ── General rules → THE MATRIX TAIL (TRDD-L6VV9Q7U) ─────────
  //
  // Before this, the tail was two BLANKET branches: MANAGER -> unconditional
  // allow, CHIEF-OF-STAFF -> own-team allow. So any AuthAction with no dedicated
  // branch ABOVE them was granted to both titles — not by a decision, but by the
  // ABSENCE of one, and an AuthAction added tomorrow would be granted the moment
  // it was defined, with no diff to review and no test to fail.
  //
  // Every action still reaching this point is now decided from ACTION_POLICY.
  // An action absent from the map (a value cast in from outside the enum) is
  // DENIED: the safe default for a new value is do-nothing, and only this
  // spelling has it.
  return decideFromPolicy(ACTION_POLICY, auth, title, action, targetAgentId)
}

// Exists so tests can exercise the lost-branch and unruled guards without a mutable ACTION_POLICY; authorize() cannot be given a table.
export function decideFromPolicy(
  table: Readonly<Record<string, Readonly<ActionPolicy>>>,
  auth: AgentAuthResult,
  title: string | undefined,
  action: AuthAction,
  targetAgentId?: string
): AuthorizationResult {
  // authorize() already returned for the system-owner case; the tail needs a caller identity, so deny without one.
  if (!auth.agentId) return { allowed: false, reason: 'No caller identity for a matrix decision' }
  const policy = table[action]
  if (!policy) {
    return {
      allowed: false,
      reason: `No authorization policy is defined for action "${String(action)}" — denying (TRDD-L6VV9Q7U)`,
    }
  }

  // A 'branch' action is decided by its own branch ABOVE and must never arrive
  // here. If one does, its branch was lost or re-ordered: DENY rather than fall
  // through to a grant, or removing a gate would reopen the hole silently —
  // which is precisely the failure mode this matrix exists to prevent.
  if (policy.kind === 'branch') {
    return {
      allowed: false,
      reason: `The policy for "${action}" is decided by its own branch, which did not run — denying rather than inheriting a grant (TRDD-L6VV9Q7U)`,
    }
  }

  // UNRULED: no governance rule authorises this action yet. Fail CLOSED and name
  // the ruling that must be made — a plausible value shipped by an engineer
  // becomes law by deployment, indistinguishable from a decision anyone made.
  if (policy.kind === 'unruled') {
    return {
      allowed: false,
      reason: `No rule authorises "${action}" — undecided governance question, denied by default (TRDD-L6VV9Q7U: ${policy.rule})`,
    }
  }

  // ── Decided grants: R42.6 configuration, R10.3 lifecycle, read-only ──
  // MANAGER → only where its row grants it. This was the blanket; it is now the
  // same decision, STATED, with the authorising rule named beside it.
  if (title === 'manager') {
    if (policy.manager) return { allowed: true }
    return { allowed: false, reason: `MANAGER may not ${action} another agent (${policy.rule})` }
  }

  // CHIEF-OF-STAFF → own team agents only, and only where its row grants it.
  if (title === 'chief-of-staff') {
    if (!targetAgentId) {
      return { allowed: false, reason: 'Chief-of-Staff must specify a target agent' }
    }
    // A row with cosOwnTeam:false denies COS regardless of team; saying "own team" there would be a false reason.
    if (!policy.cosOwnTeam) {
      return { allowed: false, reason: `Chief-of-Staff may not ${action} another agent (${policy.rule})` }
    }
    // TRDD-A50RC5G8: registry chiefOfStaffId of the target's team; stale token team id / title are not supervision.
    const supervision = cosSupervision(auth.agentId, targetAgentId)
    if (supervision === 'ok') {
      return { allowed: true }
    }
    if (supervision === 'unreadable') {
      return { allowed: false, reason: `Team registry could not be read; refusing to ${action} (TRDD-A50RC5G8)` }
    }
    return { allowed: false, reason: `Chief-of-Staff can only ${action} agents in their own team` }
  }

  // All other titles → denied (no agent can modify other agents)
  if (!targetAgentId) {
    return { allowed: false, reason: `${title || 'agent'} cannot ${action}` }
  }

  return { allowed: false, reason: `${title || 'agent'} cannot ${action} other agents` }
}

// ============================================================================
// Governance Lookup Helpers (for legacy AMP key path)
// ============================================================================

/**
 * Look up governance title from registry. Used when AID token is not available
 * (legacy AMP API key path where title is not embedded in the token).
 */
function lookupGovernanceTitle(agentId: string): string {
  try {
    // Check if agent is the MANAGER
    if (isManager(agentId)) return 'manager'
    if (isChiefOfStaffAnywhere(agentId)) return 'chief-of-staff'

    // Fall back to agent record
    const agent = getAgent(agentId)
    return (agent?.governanceTitle as string) || 'autonomous'
  } catch (err) {
    // AUTH-MIN-02 fix: surface the swallowed exception in logs instead of
    // silently falling back to 'autonomous'. A registry corruption or disk
    // error here was previously invisible.
    console.warn('[authorization] lookupGovernanceTitle failed, falling back to autonomous:', { agentId, err })
    return 'autonomous'
  }
}

/**
 * Registry verdict on a CHIEF-OF-STAFF delete: 'ok' when `cosId` is the chiefOfStaffId of some team that contains
 * `targetId` (member or orchestrator) — ALL teams searched, never the first match; 'other-team' when it chairs a
 * team but not the target's; 'not-cos' when it chairs no team; 'unreadable' when the read threw (says nothing about who chairs what → deny).
 * TRDD-A50RC5G8: this must read the registry and require chiefOfStaffId — a token's teamId can be stale, and a
 * chief-of-staff TITLE alone (or mere membership of a team) is not supervision.
 */
function cosSupervision(cosId: string, targetId: string): 'ok' | 'other-team' | 'not-cos' | 'unreadable' {
  try {
    const chaired = loadTeams().filter((team) => team.chiefOfStaffId === cosId)
    if (chaired.length === 0) return 'not-cos'
    return chaired.some((team) => team.agentIds?.includes(targetId) || team.orchestratorId === targetId)
      ? 'ok'
      : 'other-team'
  } catch (err) {
    // 'unreadable', not 'not-cos': a throw does not prove the caller chairs no team.
    console.warn('[authorization] cosSupervision failed, denying:', { cosId, targetId, err })
    return 'unreadable'
  }
}


/**
 * Registry verdict on an ORCHESTRATOR editing a TRDD card: true when some team has `orchestratorId === orchId` AND
 * contains the assignee (member, chief of staff or orchestrator slot — WIDER than the membership notion
 * cosSupervision uses) — ALL teams searched. TRDD-A50RC5G8: the token's teamId outlives a team change, so it is
 * never consulted; an unreadable registry is its own verdict, not "denied as outsider".
 */
function orchestratorOverAssignee(orchId: string, assigneeId: string): 'ok' | 'denied' | 'unreadable' {
  try {
    return loadTeams().some(
      (team) =>
        team.orchestratorId === orchId &&
        (team.agentIds?.includes(assigneeId) || team.chiefOfStaffId === assigneeId || team.orchestratorId === assigneeId),
    )
      ? 'ok'
      : 'denied'
  } catch (err) {
    console.warn('[authorization] orchestratorOverAssignee failed, denying:', { orchId, assigneeId, err })
    return 'unreadable'
  }
}
