import { describe, it, expect } from 'vitest'
import {
  headlessStrictDecision,
  HEADLESS_DEFER_TO_HANDLER,
  LITERAL_STRICT_EXEMPTIONS,
  REAL_HEADLESS_STRICT_TABLES,
  type HeadlessStrictTables,
} from '../../lib/headless-strict-gate'
import { STRICT_AGENT_RULES } from '../../lib/sudo-guard'

/**
 * TRDD-HGE9T6VT increment A — the pure decision of the headless central strict gate (lib/headless-strict-gate.ts).
 *
 * Real decideAidTitle, real authorize(), real registry; the registry-drift and no-rule paths are reached by INJECTING
 * tables (the gate's own seam), never by module mocks. Request-level behaviour is in headless-strict-gate-router.test.ts.
 */
const MANAGER = { agentId: '11111111-1111-4111-8111-111111111111', governanceTitle: 'manager' }
const MEMBER = { agentId: '22222222-2222-4222-8222-222222222222', governanceTitle: 'member' }
const COS = { agentId: '33333333-3333-4333-8333-333333333333', governanceTitle: 'chief-of-staff' }
const OWNER = {}

const REAL = REAL_HEADLESS_STRICT_TABLES
const tables = (over: Partial<HeadlessStrictTables>): HeadlessStrictTables => ({ ...REAL, ...over })
const call = (
  auth: Parameters<typeof headlessStrictDecision>[0]['auth'], method: string, template: string,
  over: { delegated?: boolean; rawPathname?: string; t?: HeadlessStrictTables } = {},
) => headlessStrictDecision(
  { auth, method, template, rawPathname: over.rawPathname ?? template, delegated: over.delegated ?? false },
  over.t,
)

describe('headlessStrictDecision — non-strict and drift', () => {
  it('a NON-strict route is never judged: null for a MEMBER, even while the registry drifts', () => {
    /** Drift must not take the whole router down: only strict decisions are untrustworthy */
    const t = tables({ ensureChecked: () => { throw new Error('strict-route tables disagree with security-registry.json') } })
    expect(call(MEMBER, 'GET', '/api/agents', { t })).toBeNull()
  })
  it('registry drift on a STRICT route is a 500 whose body names the drift (fail closed, never the handler)', () => {
    /** The registry and the guard tables disagree: no strict answer can be trusted */
    const t = tables({ ensureChecked: () => { throw new Error('strict-route tables disagree with security-registry.json - refusing') } })
    const out = call(MANAGER, 'POST', '/api/agents', { t })
    expect(out?.status).toBe(500)
    expect(out?.body).toMatchObject({ error: 'strict_routes_drift' })
    expect(String(out?.body.message)).toContain('strict-route tables disagree')
  })
  it('POSITIVE CONTROL — the live registry and guard tables agree (no drift on this repo)', () => {
    /** Without it the drift test above could pass against a gate that always 500s */
    expect(() => REAL.ensureChecked()).not.toThrow()
    expect(call(MANAGER, 'POST', '/api/agents')).toBeNull()
  })
  it('the literal self-restart route is NOT strict even though the registry wildcard [id]/restart matches it', () => {
    /** me/restart is self-only and deliberately not strict; judging it would 403 every agent's self-restart (no rule for the literal key) */
    expect(REAL.isStrict('POST', '/api/sessions/me/restart')).toBe(false)
    expect(call(MEMBER, 'POST', '/api/sessions/me/restart')).toBeNull()
  })
  it('a templated route stays strict (the literal exclusion must not swallow [id] routes)', () => {
    /** Pairs with the test above: both directions of the exclusion */
    expect(REAL.isStrict('POST', '/api/sessions/[id]/restart')).toBe(true)
    expect(REAL.isStrict('DELETE', '/api/agents/cemetery')).toBe(true)
  })
})

describe('headlessStrictDecision — the literal-sibling exemption list', () => {
  it('pins the exact exemption list (adding a key is a reviewed decision: its handler must restrict itself by hand)', () => {
    /** An EXACT list, not a structural rule: every literal route not on it that matches a wildcard strict key is judged */
    expect([...LITERAL_STRICT_EXEMPTIONS].sort()).toEqual([
      'DELETE /api/agents/creation-helper/session',
      'DELETE /api/sessions/restore',
      'POST /api/sessions/me/restart',
    ])
  })
  it('a hypothetical literal sibling NOT on the list is judged and refused for an agent (fail closed, default-closed)', () => {
    /** /api/sessions/hypothetical/restart matches the strict POST_/api/sessions/[id]/restart wildcard; no rule for the literal key -> 403 */
    expect(REAL.isStrict('POST', '/api/sessions/hypothetical/restart')).toBe(true)
    expect(call(MEMBER, 'POST', '/api/sessions/hypothetical/restart')).toMatchObject({ status: 403, body: { error: 'aid_title_forbidden', route: 'POST /api/sessions/hypothetical/restart' } })
    expect(call(MANAGER, 'POST', '/api/sessions/hypothetical/restart')?.status).toBe(403)
    expect(call(OWNER, 'POST', '/api/sessions/hypothetical/restart')).toBeNull()
  })
  it('each listed exemption is non-strict for the gate even though the registry wildcard matches it', () => {
    /** The positive side of the list: a member of the set is never judged */
    for (const key of LITERAL_STRICT_EXEMPTIONS) {
      const [method, template] = key.split(' ')
      expect(REAL.isStrict(method, template), key).toBe(false)
    }
  })
})

describe('headlessStrictDecision — who is judged', () => {
  it('a strict route with NO agent rule fails closed 403 (injected strictness for a route absent from every table)', () => {
    /** The undeclared-strict-route hole: a new strict route served headless must be refused, not allowed */
    const t = tables({ isStrict: (m, tpl) => tpl === '/api/synthetic/[id]/undeclared' })
    const out = call(MANAGER, 'POST', '/api/synthetic/[id]/undeclared', { t })
    expect(out?.status).toBe(403)
    expect(out?.body).toMatchObject({ error: 'aid_title_forbidden', message: 'This operation is not available to agents.', route: 'POST /api/synthetic/[id]/undeclared' })
  })
  it('the system owner is not judged here (owner-only key would 403 any agent, the owner passes)', () => {
    /** Owner sudo in headless stays its own box */
    expect(call(MEMBER, 'POST', '/api/agents/import')?.body).toMatchObject({ error: 'aid_title_forbidden' })
    expect(call(OWNER, 'POST', '/api/agents/import')).toBeNull()
  })
  it('no identity at all (whitelist / forwarded-peer paths) on a strict route is refused 403', () => {
    /** A strict route must never run on an unproven caller; null is "no result", not "owner" */
    expect(call(null, 'POST', '/api/agents')?.status).toBe(403)
    expect(call(undefined, 'POST', '/api/agents')?.status).toBe(403)
  })
  it('a MEMBER creating an agent is refused 403 with the title-gate error; a MANAGER passes (positive control)', () => {
    /** The real decideAidTitle, not a stub */
    expect(call(MEMBER, 'POST', '/api/agents')).toMatchObject({ status: 403, body: { error: 'aid_title_forbidden', route: 'POST /api/agents' } })
    expect(call(MANAGER, 'POST', '/api/agents')).toBeNull()
  })
  it('a FULLY delegated route is not judged here (the twin decides), a non-delegated one is', () => {
    /** Avoids a second decideAidTitle / portfolio-token use in front of the twin's own */
    expect(call(MEMBER, 'PUT', '/api/teams/[id]', { delegated: true })).toBeNull()
    expect(call(MEMBER, 'PUT', '/api/teams/[id]', { delegated: false })?.status).toBe(403)
  })
})

describe('headlessStrictDecision — the defer-to-handler set', () => {
  it('pins the exact defer set and that every member has an agent rule', () => {
    /** Adding a key must be a reviewed decision; a deferred key with no rule is dead */
    expect([...HEADLESS_DEFER_TO_HANDLER].sort()).toEqual([
      'DELETE /api/agents/[id]/session',
      'DELETE /api/teams/[id]/orchestrator',
      'PATCH /api/agents/[id]',
      'PUT /api/teams/[id]/orchestrator',
    ])
    for (const k of HEADLESS_DEFER_TO_HANDLER) expect(Object.keys(STRICT_AGENT_RULES)).toContain(k)
  })
  it('an own-team COS reaches the orchestrator handler (deferred); without the defer the table would refuse it', () => {
    /** The table says manage-team = MANAGER only; full mode and the handler admit this team's COS */
    expect(call(COS, 'PUT', '/api/teams/[id]/orchestrator')).toBeNull()
    expect(call(COS, 'DELETE', '/api/teams/[id]/orchestrator')).toBeNull()
    const noDefer = tables({ deferToHandler: new Set() })
    expect(call(COS, 'PUT', '/api/teams/[id]/orchestrator', { t: noDefer })).toMatchObject({ status: 403, body: { error: 'aid_title_forbidden' } })
  })
  it('removing ONE route defer entry leaves every OTHER route deferred (the deferral is per-route)', () => {
    /**
     * The deferral is PER-ROUTE, and the gate's own lookup is keyed by the route
     * (`tables.deferToHandler.has(key)`). Removing one route's entry must not disturb the
     * others.
     *
     * WHY IT LIVES HERE — PLACEMENT. A guard over a test's own construction belongs next to
     * the module whose behaviour it constrains, so it lives here, where the gate is the
     * SUBJECT. Be clear about what the move DID and DID NOT change: the guard's question set
     * is still derived from the set it builds (a filter that dropped a second route's entry
     * would remove that route from the question) — that property RELOCATED with the code, it
     * did not go away. The set's MEMBERSHIP is pinned by a DIFFERENT, pre-existing test in
     * this file ("pins the exact defer set and that every member has an agent rule").
     *
     * WHAT THE OLD HOME ASKED, because the record must not call it a defect that was fixed.
     * The old home was SOUND for the question it asked: "with THIS route's defer entry
     * removed, are the OTHER routes still deferred?" Its question set was necessarily the
     * filter's own output, and it DID catch a gate that honoured only one route — it was one
     * of the 9 parity-file reds under the neuter, not the source of the 9. Nothing about it
     * was fixed by the move; the move widened the QUESTION (below) and put the guard next
     * to the module it constrains.
     *
     * WHAT IS ACTUALLY NEW HERE, stated as three concrete facts rather than a slogan:
     *   (i) the old home removed EXACTLY ONE route's entry (the session route); this guard
     *       removes ANY of the four, so a gate that special-cased the other three would
     *       have passed the old assertion and fails this one;
     *   (ii) the tightened shape and message assertions below. The old home's assertion on
     *       OTHER routes' deferral was "not null" ONLY — it asked the gate whether the other
     *       routes still deferred, and a null was the whole answer, so a gate that returned
     *       a 500 'strict_routes_drift' (a table fault) or a no-identity 403 satisfied it.
     *       (The old home ALSO asserted the shape and the per-caller message for the REMOVED
     *       route itself, but that assertion STAYED in the parity file — it was never part of
     *       what moved, so it is not this guard's contribution either.)
     *   (iii) the premise loop, which pins the guard's own precondition.
     * The old home DID exercise an injected set (it built one and asked the gate about the
     * remaining routes), so "the injected-set behaviour" is NOT the new contribution, and
     * this guard does NOT replace the parity matrix's per-route coverage: the parity matrix
     * drives the REAL router with the REAL defer set across 20 strict routes, so it
     * independently DETECTS the same regression end-to-end (measured 2026-10-20: 9 reds in
     * the parity file, 6 of them in the matrix block).
     *
     * THE NEUTER THAT WAS MEASURED (2026-10-20): lib/headless-strict-gate.ts's defer lookup
     * was changed to honour only the FIRST element of the INJECTED set —
     *   `if ([...tables.deferToHandler][0] === key && tables.ruleKeys.has(key)) return null`
     * (a hard-coded-key mutant is a DIFFERENT mutant and is caught by a different
     * assertion). Then every other route stops deferring and this test goes red AMONG
     * others: 12 tests red in total, 9 of them in the parity file. A SECOND neuter, which
     * rewrites the decision's message to the no-identity text, is what measures the FIRST
     * half of the loop below (the first neuter never exercises it — the removed route is
     * never the injected set's first element).
     */
      // THE PREMISE, asserted rather than assumed. This guard reads a MEMBER's verdict on
      // each deferred route, which is only a meaningful observation if every deferred route
      // is (a) STRICT and (b) REFUSED for a MEMBER once its defer entry is gone. Both are
      // properties of TODAY's defer set, not of the deferral mechanism. The premise is
      // pinned HERE so a future addition is caught by a message that names the premise
      // rather than by a message that blames the gate. It is a FAIL-FAST with a better
      // message, not new coverage: the main loop below asserts the same two facts. What it
      // adds is that it names the two ways the premise can break, which the main loop's
      // message does not.
      for (const p of [...HEADLESS_DEFER_TO_HANDLER]) {
        const [pm, pt] = p.split(' ')
        const premiseVerdict = call(MEMBER, pm, pt, { t: tables({ deferToHandler: new Set() }) })
        expect(
          premiseVerdict?.status,
          `${p}: the guard's premise — every deferred route is STRICT and REFUSED for a MEMBER ` +
          `when it is not deferred. The observed verdict is printed beside this message. Two ` +
          `ways it can fail: the route is no longer STRICT (the gate does not judge it at all ` +
          `and returns null — NOT "allowed", unjudged), or the route is now ALLOWED for a ` +
          `MEMBER (judged and permitted). Either way this route's defer entry is not doing ` +
          `what the guard reads, so re-check the premise before reading a later failure as a ` +
          `gate regression.`,
        ).toBe(403)
        // The no-identity refusal carries the SAME error code as a title refusal
        // (lib/headless-strict-gate.ts:154), so the code alone would let it satisfy this
        // premise. Unreachable with a MEMBER auth — it always has an identity — but the
        // premise claims more than the check behind it unless the text is excluded.
        expect(
          premiseVerdict?.body.message,
          `${p}: the premise is a TITLE refusal for a MEMBER, not the no-identity refusal ` +
          `(which shares the error code and would satisfy the status check on its own)`,
        ).not.toBe('No verified identity for a strict operation.')
      }
    for (const otherKey of [...HEADLESS_DEFER_TO_HANDLER]) {
      const [method, template] = otherKey.split(' ')
      const oneRemoved = tables({
        deferToHandler: new Set([...HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== otherKey)),
      })
      // the removed route must now be DECIDED by the gate, not deferred.
      //
      // THE MESSAGE, NOT THE CODE, IS THE DISCRIMINATOR. The gate has three non-null
      // returns and TWO of them carry the error code 'aid_title_forbidden': the title
      // refusal from decide(), and the no-identity refusal
      // ('No verified identity for a strict operation.', lib/headless-strict-gate.ts:154).
      // So asserting the code alone cannot distinguish "the gate DECIDED this route" from
      // "the gate never got an identity". A third return — the 500 'strict_routes_drift'
      // from ensureChecked() — is a table fault, not a decision. Asserting the STATUS (403,
      // not 500) and excluding the no-identity MESSAGE excludes all three in one step.
      //
      // WHAT IS AND IS NOT PINNED, so the message does not overstate the check: the
      // assertion proves the refusal is SOME title refusal for a MEMBER — a non-empty
      // message that is not the no-identity text. It does NOT prove the message is the
      // CALLER'S own refusal: a refusal produced for a different title would pass. The
      // exact per-route text is deliberately not pinned here — that is the per-title
      // refusal's business (and the parity file pins it per caller), and pinning all four
      // here would make a reword in lib/authorization.ts look like a deferral regression.
      const decided = call(MEMBER, method, template, { t: oneRemoved })
      expect(
        decided?.status,
        `${otherKey}: removing its defer entry must make the gate REFUSE this route for a MEMBER ` +
        `(403). The observed verdict is printed beside this message. The real causes of a ` +
        `failure here are: the refusal's SHAPE changed (a 500 'strict_routes_drift' is a table ` +
        `fault, not a decision; a 403 whose message is 'No verified identity for a strict ` +
        `operation.' means the gate never reached decide()), the route is no longer STRICT ` +
        `(the gate does not judge it and returns null), or the route is now ALLOWED for a ` +
        `MEMBER (judged and permitted) — the last one would have been caught by the premise ` +
        `loop above, which runs first.`,
      ).toBe(403)
      expect(
        decided?.body.message,
        `${otherKey}: a no-identity refusal means the gate never reached decide() — it is not a ` +
        `decision on this route, and the shared error code alone would have hidden that`,
      ).not.toBe('No verified identity for a strict operation.')
      expect(
        decided?.body.message,
        `${otherKey}: a decision on this route carries SOME title refusal as its message, so an ` +
        `empty message means the gate did not decide it`,
      ).toBeTruthy()
      // and every OTHER route must still defer. The null is attributable to the deferral
      // only IN COMBINATION with the assertion above: a route ALLOWED for a MEMBER, and a
      // route that is no longer STRICT, would ALSO return null, so neither half is
      // meaningful alone. The premise loop above rules both of those out for TODAY's set.
      for (const stillKey of [...HEADLESS_DEFER_TO_HANDLER].filter((k) => k !== otherKey)) {
        const [m2, t2] = stillKey.split(' ')
        expect(
          call(MEMBER, m2, t2, { t: oneRemoved }),
          `${otherKey}: removing its defer entry must leave ${stillKey} deferred`,
        ).toBeNull()
      }
    }
  })
  it('a deferred key WITHOUT an agent rule is not honoured: it falls through to the fail-closed 403', () => {
    /** A defer entry must not become a hole for a route the table never declared */
    const key = 'POST /api/synthetic/[id]/deferred-no-rule'
    const t = tables({ isStrict: (m, tpl) => tpl === '/api/synthetic/[id]/deferred-no-rule', deferToHandler: new Set([key]) })
    expect(call(MANAGER, 'POST', '/api/synthetic/[id]/deferred-no-rule', { t })?.status).toBe(403)
  })
})
