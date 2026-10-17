/**
 * TRDD-91TLL7DW — shared source scan for the agent-id binding ledger and its generated inventory.
 * One implementation: tests/unit/agent-id-binding-ledger.test.ts asserts the class gate, and
 * tests/security/agent-id-binding-inventory.test.ts snapshots the full per-handler record, so the
 * two cannot drift. The verdict of an unbound handler is its ledger reason; nothing is kept twice.
 */
import { readFileSync, readdirSync, statSync } from 'fs'
import path from 'path'
import { stripComments } from './strip-comments'

const repoRoot = path.resolve(__dirname, '..', '..')
const apiRoot = path.join(repoRoot, 'app', 'api')
const ROUTER = path.join(repoRoot, 'services', 'headless-router.ts')

/**
 * Evidence that the caller is tied to the target. Deliberately EXCLUDES the pure authentication
 * helpers (authenticateFromRequest / requireAuth / enforceAuth): those are the gap this file exists for.
 */
const BINDING =
  /\bauthorize\(|\bcheckTeamAccess\(|\benforceSystemOwner\(|\benforceMaestro\(|\brequireSudoToken\(|\bwithAuthorizedTrdd\(|\bresolveDesignDir\(|\bcanIssue\(|\bgate0Auth\(|\bdenyForeign\w*\(|\bresolveAuthorizedAgentParam\(|\.agentId\s*!==?\s*\w|\w\s*!==?\s*\w+\.agentId|\bauth\.context\b|\bauthContext\b|\bbuildAuthContext\(|\brequestingAgentId\b|\bisSystemOwner\b/

/** A request-sourced agent id that is NOT carried in the path. */
const READS_AGENT_PARAM =
  /searchParams\.get\(\s*['"](agentId|agent)['"]\s*\)|\bparams\.agentId\b|\bbody\.agentId\b|\bagentIdQuery\b|\bparsed\.data\.agentId\b/

function findRouteFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...findRouteFiles(full))
    else if (entry === 'route.ts') out.push(full)
  }
  return out
}

export interface Handler {
  key: string
  method: string
  bound: boolean
  mode: 'next' | 'headless'
  /** Which selection branch matched: the route is addressed by an id in the path, the handler reads one from the request, or both. */
  idSource: 'path' | 'request' | 'path+request'
  /** First listed authentication call present in the handler text (not proven to guard every branch). Binding helpers that also authenticate (enforceMaestro, gate0Auth, withAuthorizedTrdd, resolveAuthorizedAgentParam) are not listed here, so 'none' means no listed call, not necessarily unauthenticated. */
  callerCheck: string
  /** Exact text of the first BINDING match, or null. */
  binding: string | null
  /** bound → `bound by <binding>`; unbound → the ledger reason ('UNLEDGERED' when there is none). */
  verdict: string
}

const CALLER_CHECK =
  /\b(authenticateFromRequestAsync|authenticateFromRequest|authenticateAgent|requireAuth|enforceAuth|requireSudoToken|enforceSystemOwner)\b/

function describeHandler(
  base: { key: string; method: string; mode: Handler['mode']; pathAddressed: boolean; reads: boolean; body: string },
  bindingRe: RegExp,
  ledger: Readonly<Record<string, string>>,
): Handler {
  const m = bindingRe.exec(base.body)
  const binding = m ? m[0] : null
  return {
    key: base.key,
    method: base.method,
    bound: binding !== null,
    mode: base.mode,
    idSource: base.pathAddressed ? (base.reads ? 'path+request' : 'path') : 'request',
    callerCheck: CALLER_CHECK.exec(base.body)?.[1] ?? 'none',
    binding,
    verdict: binding !== null ? `bound by ${binding}` : (ledger[base.key] ?? 'UNLEDGERED'),
  }
}

/** Every Next handler addressed by an agent id or reading an agent param, with whether it binds. */
export function nextHandlers(): Handler[] {
  const out: Handler[] = []
  for (const f of findRouteFiles(apiRoot).sort()) {
    const rel = path.relative(apiRoot, f).replace(/\/route\.ts$/, '')
    const src = stripComments(readFileSync(f, 'utf8'))
    const decls = [...src.matchAll(/^export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/gm)]
    const pathAddressed = /^(agents|sessions)\/\[id\]/.test(rel)
    decls.forEach((m, i) => {
      const body = src.slice(m.index, i + 1 < decls.length ? decls[i + 1].index : src.length)
      const reads = READS_AGENT_PARAM.test(body)
      if (!pathAddressed && !reads) return
      out.push(
        describeHandler(
          { key: `${m[1]} /api/${rel}`, method: m[1], mode: 'next', pathAddressed, reads, body },
          BINDING,
          REVIEWED_UNBOUND,
        ),
      )
    })
  }
  return out
}

/**
 * Headless handlers addressed by an agent/session id. `forwardAuthHeaders(` counts: the handler
 * forwards the caller's real credentials to the Next handler it imports, which binds.
 */
const HEADLESS_BINDING = new RegExp(BINDING.source + '|\\bdelegateNextRoute\\(|\\bforwardAuthHeaders\\(')

/**
 * A request-sourced agent id in the headless spellings that is NOT carried in the path:
 * `body?.agentId` / `body.agentId`, `query.agentId` / `query.agent`, `searchParams.get('agentId'|'agent')`,
 * plus every Next spelling. The Next half already selects on READS_AGENT_PARAM; without this the headless
 * half saw only path-addressed entries, so a handler taking the agent from the body or query was invisible.
 */
const HEADLESS_READS_AGENT_PARAM = new RegExp(
  [
    READS_AGENT_PARAM.source,
    // any <ident>.agentId except the verified-caller objects the router actually uses (auth, hlAuth, ampAuth, ctx)
    '(?<![\\w$])(?!(?:auth|hlAuth|ampAuth|ctx)\\b)[A-Za-z_$][\\w$]*\\??\\.agentId\\b',
    '\\b(?:body|query)\\??\\.agent\\b',
    '\\.get\\(\\s*[\'"]agent(?:Id)?[\'"]\\s*\\)',
    '\\??\\.?\\[\\s*[\'"]agent(?:Id)?[\'"]\\s*\\]',
    // const { agentId } = body | body ?? {} | await readJsonBody(req)
    '\\{[^}]*\\bagent(?:Id)?\\b[^}]*\\}\\s*=\\s*(?:await\\s+)?(?:body\\b|readJsonBody\\()',
  ].join('|'),
)

export function headlessHandlers(): Handler[] {
  const lines = readFileSync(ROUTER, 'utf8').split('\n')
  const start = lines.findIndex(l => l.startsWith('const routes: Route[] = [')) + 1
  const end = lines.findIndex((l, i) => i > start && l.startsWith(']'))
  if (start === 0 || end < 0) throw new Error('headless-router route table not found — enumerator is broken, not the router')
  const entries: Array<{ method: string; pattern: string; at: number }> = []
  for (let i = start; i < end; i++) {
    const m = lines[i].match(/^ {2}\{ method: '([A-Z]+)', pattern: (\/.*?\/),/)
    if (m) entries.push({ method: m[1], pattern: m[2], at: i })
  }
  // Strip over the WHOLE table once so a /* inside a // comment cannot swallow live code.
  const table = stripComments(lines.slice(start, end).join('\n')).split('\n')
  const out: Handler[] = []
  entries.forEach((e, k) => {
    const from = e.at - start
    const to = k + 1 < entries.length ? entries[k + 1].at - start : table.length
    const body = table.slice(from, to).join('\n')
    const pathAddressed = /api\\\/(agents|sessions)\\\/\(\[\^\/\]\+\)/.test(e.pattern)
    const reads = HEADLESS_READS_AGENT_PARAM.test(body)
    if (!pathAddressed && !reads) return
    out.push(
      describeHandler(
        { key: `${e.method} ${e.pattern}`, method: e.method, mode: 'headless', pathAddressed, reads, body },
        HEADLESS_BINDING,
        REVIEWED_UNBOUND_HEADLESS,
      ),
    )
  })
  return out
}

/**
 * Handlers that authenticate (or not) but do not bind the caller to the addressed agent.
 * AUTH-READ-OPEN  = the route's own documentation, or the sibling `GET /api/agents/[id]`, makes any
 *                   authenticated caller entitled to read this; nothing mutates.
 * NEEDS-OWNER     = no authentication at all in full mode (middleware.ts checks only the credential
 *                   SHAPE, so a forged `Bearer aim_tk_…` reaches it), or a policy nobody has decided.
 */
const REVIEWED_UNBOUND: Readonly<Record<string, string>> = {
  'GET /api/agents/[id]': 'AUTH-READ-OPEN: CC-GOV-008 — authenticated read of the agent record',
  'GET /api/agents/[id]/full': 'AUTH-READ-OPEN: documented fleet-monitor surface, public key only (route comment)',
  'GET /api/agents/[id]/prompt': 'AUTH-READ-OPEN: documented fleet-monitor surface (route comment); R42.8 gates ANSWERING, not reading',
  'GET /api/agents/[id]/queue': 'AUTH-READ-OPEN: documented fleet-monitor surface (route comment)',
  'GET /api/agents/[id]/metrics': 'AUTH-READ-OPEN: route comment — GET /api/agents/[id] already returns the same metrics',
  'GET /api/agents/[id]/panel': 'AUTH-READ-OPEN: connected-client and pending-event COUNTS only',
  'GET /api/agents/[id]/ensure-core': 'AUTH-READ-OPEN: one boolean, is the core plugin present',
  'GET /api/agents/[id]/portfolio/verify': 'AUTH-READ-OPEN: route comment — verification grants nothing, deliberately wider than the portfolio GET',
  'GET /api/sessions/[id]/activity-signals': 'AUTH-READ-OPEN: route comment — no-content derived signals',
  'GET /api/sessions/[id]/pane-status': 'AUTH-READ-OPEN: route comment — current pane command only',
  'GET /api/sessions/[id]/command': 'AUTH-READ-OPEN: CC-GOV-012 — idle/ready flag only',
  'GET /api/agents/email-index': 'AUTH-READ-OPEN: address-book lookup; ?agentId= is a filter, not an actor',
  'GET /api/agents/role-plugins/status': 'AUTH-READ-OPEN: role-plugin install status; ?agentId= is a filter',
  'GET /api/governance/reachable': 'AUTH-READ-OPEN: comm-graph reachability query; ?agentId= is the subject asked about',
  'GET /api/governance/transfers': 'AUTH-READ-OPEN: CC-GOV-009 — authenticated list; ?agentId= is a filter',
  'GET /api/agents/[id]/amp/addresses': 'NEEDS-OWNER: no authentication at all — are agent address lists public?',
  'GET /api/agents/[id]/amp/addresses/[address]': 'NEEDS-OWNER: no authentication at all — same question as the list',
  'GET /api/agents/[id]/email/addresses': 'NEEDS-OWNER: no authentication at all — same question',
  'GET /api/agents/[id]/email/addresses/[address]': 'NEEDS-OWNER: no authentication at all — same question',
  'GET /api/agents/[id]/metadata': 'NEEDS-OWNER: no authentication at all, yet GET /api/agents/[id] returns this metadata only to an authenticated caller',
  'GET /api/agents/[id]/session': 'NEEDS-OWNER: no authentication at all — session status of any agent',
  'GET /api/agents/[id]/skills/settings': 'NEEDS-OWNER: no authentication at all — skill settings of any agent',
  'GET /api/v1/governance/requests': 'NEEDS-OWNER: no authentication in the GET — lists cross-host governance requests, ?agentId= filter',
}

/** Headless twins of the entries above: the same reads, authenticated by the router-wide credential gate (TRDD-8Q5EVGV1); checked 2026-10-17: none of these keys matches HEADLESS_AUTH_WHITELIST in services/headless-router.ts. */
const REVIEWED_UNBOUND_HEADLESS: Readonly<Record<string, string>> = {
  'GET /^\\/api\\/agents\\/([^/]+)$/': 'twin of GET /api/agents/[id]',
  'GET /^\\/api\\/agents\\/([^/]+)\\/metrics$/': 'twin of GET /api/agents/[id]/metrics',
  'GET /^\\/api\\/agents\\/([^/]+)\\/metadata$/': 'twin of GET /api/agents/[id]/metadata (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/session$/': 'twin of GET /api/agents/[id]/session (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/skills\\/settings$/': 'twin of GET /api/agents/[id]/skills/settings (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/amp\\/addresses$/': 'twin of the Next address GET (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/amp\\/addresses\\/([^/]+)$/': 'twin of the Next address GET (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/email\\/addresses$/': 'twin of the Next address GET (NEEDS-OWNER)',
  'GET /^\\/api\\/agents\\/([^/]+)\\/email\\/addresses\\/([^/]+)$/': 'twin of the Next address GET (NEEDS-OWNER)',
  'GET /^\\/api\\/sessions\\/([^/]+)\\/command$/': 'twin of GET /api/sessions/[id]/command',
  'GET /^\\/api\\/agents\\/email-index$/': 'twin of GET /api/agents/email-index',
  'GET /^\\/api\\/agents\\/role-plugins\\/status$/': 'twin of GET /api/agents/role-plugins/status',
  'GET /^\\/api\\/governance\\/reachable$/': 'twin of GET /api/governance/reachable',
  'GET /^\\/api\\/governance\\/transfers$/': 'twin of GET /api/governance/transfers',
  'GET /^\\/api\\/v1\\/governance\\/requests$/': 'twin of GET /api/v1/governance/requests (NEEDS-OWNER)',
}

export { REVIEWED_UNBOUND, REVIEWED_UNBOUND_HEADLESS }
