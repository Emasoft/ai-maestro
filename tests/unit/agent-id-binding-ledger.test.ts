/**
 * TRDD-91TLL7DW — a handler that takes an AGENT from the request must BIND the caller to it.
 *
 * THE CLASS. `lib/agent-auth.ts` derives the caller's identity from the verified credential and
 * `X-Agent-Id` is only ever a cross-check against it. That foundation is right and is pinned
 * elsewhere. It is void on any handler that then takes the agent to ACT ON from a path segment,
 * query parameter or body field and never ties it to the authenticated caller: no forgery is
 * needed, the caller just names someone else. Authentication alone is not a binding — it proves
 * who is calling and nothing about whether they may touch THAT agent. The 2026-10 audit found
 * three such handlers, all fixed here:
 *   - POST/DELETE /api/agents/:id/repos (headless-only) rewrote any agent's repo list,
 *   - GET /api/agents/[id]/chat returned any agent's whole conversation transcript,
 *   - GET /api/agents/[id]/panel/feedback DRAINED (deleted) any agent's panel-feedback queue.
 *
 * WHAT THIS PINS. Every handler — per HTTP METHOD, not per file, because the holes were GETs next
 * to bound POSTs — whose route is addressed by an agent id (`agents/[id]/…`, `sessions/[id]/…`)
 * or that reads `agentId` / `agent` from the request must contain a BINDING: an `authorize(…)`,
 * a team ACL, an owner-only gate, a self-id comparison, a `denyForeign*` helper, or a hand-off of
 * the VERIFIED caller context into a service/pipeline that decides. A handler with only
 * `authenticateFromRequest` / `requireAuth` / `enforceAuth` is NOT bound. Such a handler must be
 * named in REVIEWED_UNBOUND (in tests/helpers/agent-id-binding-scan.ts), with its verdict and reason. Add a line only by deliberate,
 * reviewed edit; delete it when the handler is bound.
 *
 * WHAT THIS DOES NOT PROVE, stated rather than hidden. It is a source-text check: it sees that a
 * binding token is present in the handler, not that it names the right target or that its result
 * is obeyed. Forwarding `auth.context` / `buildAuthContext(…)` counts as a binding only because
 * the callee (a Change* pipeline's gate 0, or a service) decides — those callees have their own
 * behavioural tests. The per-fix behavioural tests are in the files named at each entry's fix.
 * It also cannot tell a destructive GET from a read, which is why a reviewer must read any NEW
 * ledger entry (panel/feedback was a GET that deleted).
 * The headless half selects a route table entry when it is path-addressed OR its handler reads an agent id from
 * the body or query (HEADLESS_READS_AGENT_PARAM: body?.agentId, query.agentId, searchParams.get, destructuring,
 * a renamed body variable); a verified-caller field (auth.agentId) is never a request read.
 * Headless blind spot: an entry that delegates (`delegateNextRoute(` / `forwardAuthHeaders(`) counts as bound via
 * HEADLESS_BINDING and is not inspected further; the Next handler it imports is what binds.
 * Not selected: destructuring from query, params, parsed.data, await req.json() or JSON.parse(...); snake_case agent_id;
 * computed keys. Over-selection (any <ident>.agentId, e.g. createResult.agentId in POST /api/agents) is deliberate: it
 * can only add bound handlers or force a reviewed ledger line, never hide one.
 *
 * LEDGER RULES (the ledgers live in tests/helpers/agent-id-binding-scan.ts; the rules are enforced by the tests in this file): only GET may be ledgered (a mutating handler must bind), and no
 * stale entries (binding a handler obliges deleting its line).
 */
import { describe, it, expect } from 'vitest'
import { nextHandlers, headlessHandlers, REVIEWED_UNBOUND, REVIEWED_UNBOUND_HEADLESS } from '../helpers/agent-id-binding-scan'


describe('TRDD-91TLL7DW — Next routes: a handler addressed by an agent binds the caller to it', () => {
  const handlers = nextHandlers()
  const unbound = handlers.filter(h => !h.bound).map(h => h.key).sort()

  it('the scan sees both outcomes — a green run is not an empty run', () => {
    /** Positive controls: a handler known to bind AND one known not to, plus a real population size */
    const byKey = new Map(handlers.map(h => [h.key, h.bound]))
    expect(handlers.length).toBeGreaterThan(80)
    expect(byKey.get('POST /api/agents/[id]/chat')).toBe(true) // authorize('send-command')
    expect(byKey.get('GET /api/agents/[id]/chat')).toBe(true) // fixed here: auth.context → service
    expect(byKey.get('GET /api/agents/[id]/panel/feedback')).toBe(true) // fixed here: authorize
    expect(byKey.get('GET /api/agents/[id]/full')).toBe(false) // authenticated-only by design
  })

  it('no handler addressed by an agent is unbound unless it is in the reviewed ledger', () => {
    /** The class gate: a new route that authenticates but never binds fails here, naming the handler */
    expect(
      unbound,
      'A handler addressed by an agent id (or reading ?agentId=/?agent=) has no binding between the ' +
        'authenticated caller and that agent. Bind it (authorize / self-id check / forward the verified ' +
        'context to a service that decides) or add it to REVIEWED_UNBOUND with a verdict and reason.',
    ).toEqual(Object.keys(REVIEWED_UNBOUND).sort())
  })

  it('only GET handlers are ledgered — a mutating handler must bind', () => {
    /** A ledgered POST/PUT/PATCH/DELETE would be an open door with a reason attached */
    expect(Object.keys(REVIEWED_UNBOUND).filter(k => !k.startsWith('GET '))).toEqual([])
  })
})

describe('TRDD-91TLL7DW — headless router: a handler addressed by an agent binds the caller to it', () => {
  const handlers = headlessHandlers()
  const unbound = handlers.filter(h => !h.bound).map(h => h.key).sort()

  it('the scan sees both outcomes — a green run is not an empty run', () => {
    /** Positive controls: handlers fixed here and one authenticated-only read, plus a real population size */
    const byKey = new Map(handlers.map(h => [h.key, h.bound]))
    expect(handlers.length).toBeGreaterThan(65) // 60 path-addressed alone; body/query readers bring it to 72
    expect(byKey.get('POST /^\\/api\\/agents\\/([^/]+)\\/repos$/')).toBe(true)
    expect(byKey.get('DELETE /^\\/api\\/agents\\/([^/]+)\\/repos$/')).toBe(true)
    expect(byKey.get('GET /^\\/api\\/agents\\/([^/]+)\\/chat$/')).toBe(true)
    expect(byKey.get('GET /^\\/api\\/agents\\/([^/]+)\\/metrics$/')).toBe(false)
    // Agent id taken from the BODY or QUERY, not the path: visible only through HEADLESS_READS_AGENT_PARAM.
    expect(byKey.get('POST /^\\/api\\/groups\\/([^/]+)\\/subscribe$/')).toBe(true) // buildAuthContext(auth) → self-or-MANAGER
    expect(byKey.get('GET /^\\/api\\/agents\\/email-index$/')).toBe(false) // ?agentId= filter, authenticated only
  })

  it('no headless handler addressed by an agent is unbound unless it is in the reviewed ledger', () => {
    /** The class gate for the second server mode, which reimplements the surface by hand */
    expect(unbound, 'A headless handler addressed by an agent id binds nothing — see the header.').toEqual(
      Object.keys(REVIEWED_UNBOUND_HEADLESS).sort(),
    )
  })

  it('only GET handlers are ledgered — a mutating handler must bind', () => {
    /** Same rule as full mode */
    expect(Object.keys(REVIEWED_UNBOUND_HEADLESS).filter(k => !k.startsWith('GET '))).toEqual([])
  })
})
