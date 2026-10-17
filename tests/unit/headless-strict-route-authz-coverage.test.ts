import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { deriveRouteTemplate } from '@/lib/headless-route-template'
import { HEADLESS_DEFER_TO_HANDLER } from '@/lib/headless-strict-gate'

/**
 * DETECTOR — TRDD-HGE9T6VT box 188. This measures, it does not enforce.
 *
 * `security-registry.json` marks 51 route templates "strict" (must carry a sudo
 * token / AID-title authorization). `services/headless-router.ts` reimplements every
 * route as its own regex + handler, independent of the Next.js `app/api/**` tree the
 * registry describes. Many headless handlers do NOT re-implement authorization at
 * all — they DELEGATE, forwarding the request to the hardened Next.js route handler
 * (`const mod = await import('@/app/api/.../route'); await mod.<METHOD>(...)`, often
 * via `delegateNextRoute`) so that handler's own gate stack runs in headless mode too.
 *
 * A handler with no `authorize()`/`decideAidTitle()` call in its OWN body is therefore
 * NOT automatically unguarded — it may be guarded by the target it delegates to,
 * which can itself carry a different (weaker or stronger) enforcement mix. This test
 * classifies every strict route served headless into three categories:
 *
 *   DIRECT    — the handler itself calls authorize()/decideAidTitle().
 *   DELEGATED — the handler forwards to a Next.js route handler; the target file's
 *               own enforcement (authorize/requireAidTitle/requireSudoToken/
 *               enforceSystemOwner) is reported, never assumed safe.
 *   NEITHER   — no authorization call and no delegation. This is the genuinely
 *               unguarded set, and it is the number that matters.
 *
 * It is a SNAPSHOT over the NEITHER set: it passes today because the snapshot
 * matches reality, and it FAILS the moment a new strict route lands in headless
 * without authorization or delegation, or an existing one gets fixed — either
 * direction is a signal worth seeing (update the snapshot when that happens; do not
 * treat this file as the fix itself).
 *
 * TRDD-HGE9T6VT increment A closed the gap in services/headless-router.ts's handle(): a central gate
 * (lib/headless-strict-gate.ts) now judges every strict route served here with the SAME decideAidTitle full mode uses, except
 * the FULLY delegated routes (the twin decides) and the HEADLESS_DEFER_TO_HANDLER routes (the handler decides). The categories
 * above therefore describe each handler's OWN mix, and the last describe block pins which routes the central gate covers.
 */

const PROJECT_ROOT = join(__dirname, '..', '..')
const ROUTER_PATH = join(PROJECT_ROOT, 'services', 'headless-router.ts')
const REGISTRY_PATH = join(PROJECT_ROOT, 'security-registry.json')

/**
 * Blank out every character that is not "real" top-level code: `//` and `/* *\/`
 * comments, `'...'`/`"..."`/`` `...` `` literal contents, and `/regex/` literals.
 * Length-preserving (newlines kept) so positions in the masked string line up 1:1
 * with the original — a brace inside a comment or a template-literal path string
 * (e.g. `` `/api/agents/${params.id}/portfolio` ``) must not be counted as real
 * nesting, and a mention of "authorize(" inside a comment must not count as a call.
 */
function maskNonCode(text: string): string {
  const out = text.split('')
  const n = text.length
  let i = 0
  while (i < n) {
    const c = text[i]

    if (c === '/' && text[i + 1] === '/') {
      let j = i
      while (j < n && text[j] !== '\n') {
        out[j] = ' '
        j++
      }
      i = j
      continue
    }

    if (c === '/' && text[i + 1] === '*') {
      let j = i
      while (j < n - 1 && !(text[j] === '*' && text[j + 1] === '/')) {
        out[j] = text[j] === '\n' ? '\n' : ' '
        j++
      }
      out[j] = ' '
      if (j + 1 < n) out[j + 1] = ' '
      i = j + 2
      continue
    }

    if (c === "'" || c === '"') {
      const quote = c
      let j = i + 1
      out[i] = ' '
      while (j < n && text[j] !== quote) {
        if (text[j] === '\\') {
          out[j] = ' '
          j++
          if (j < n) out[j] = ' '
          j++
          continue
        }
        out[j] = text[j] === '\n' ? '\n' : ' '
        j++
      }
      if (j < n) out[j] = ' '
      i = j + 1
      continue
    }

    if (c === '`') {
      let j = i + 1
      out[i] = ' '
      while (j < n && text[j] !== '`') {
        if (text[j] === '\\') {
          out[j] = ' '
          j++
          if (j < n) out[j] = ' '
          j++
          continue
        }
        out[j] = text[j] === '\n' ? '\n' : ' '
        j++
      }
      if (j < n) out[j] = ' '
      i = j + 1
      continue
    }

    if (c === '/') {
      // Regex-vs-division heuristic: a `/` following an operator/punctuator/`return`
      // (or the start of the region) opens a regex literal. Every `pattern:` in this
      // file is exactly this shape (`pattern: /^\/api\/.../$/`).
      let k = i - 1
      while (k >= 0 && (text[k] === ' ' || text[k] === '\t')) k--
      const prevChar = k >= 0 ? text[k] : ''
      const precedingWord = text.slice(Math.max(0, k - 6), k + 1)
      const regexish =
        prevChar === '' ||
        '([{,:;!&|?=~^%<>+-*'.includes(prevChar) ||
        precedingWord.endsWith('return')
      if (regexish) {
        let j = i + 1
        let inClass = false
        while (j < n) {
          if (text[j] === '\\') {
            j += 2
            continue
          }
          if (text[j] === '[') inClass = true
          else if (text[j] === ']') inClass = false
          else if (text[j] === '/' && !inClass) break
          j++
        }
        for (let k2 = i; k2 <= Math.min(j, n - 1); k2++) {
          if (text[k2] !== '\n') out[k2] = ' '
        }
        i = j + 1
        continue
      }
    }

    i++
  }
  return out.join('')
}

interface ParsedRoute {
  method: string
  template: string
  hasAuthzCall: boolean
  /** `app/api/.../route` (no extension) this handler forwards to, or null. */
  delegateTarget: string | null
}

const GUARD_NAMES = ['authorize(', 'requireAidTitle', 'requireSudoToken', 'enforceSystemOwner'] as const
type GuardName = (typeof GUARD_NAMES)[number]

const guardCache = new Map<string, GuardName[]>()

/** Reads a delegated target's own guard calls, masking comments/strings first. */
function resolveTargetGuards(delegateTarget: string): GuardName[] {
  const cached = guardCache.get(delegateTarget)
  if (cached) return cached
  const filePath = join(PROJECT_ROOT, `${delegateTarget}.ts`)
  const targetSource = readFileSync(filePath, 'utf8')
  const targetMasked = maskNonCode(targetSource)
  const guards = GUARD_NAMES.filter((g) => targetMasked.includes(g))
  guardCache.set(delegateTarget, guards)
  return guards
}

/** One route array entry, matched on the ORIGINAL (unmasked) source. */
const ROUTE_ENTRY_RE = /\{ method: '([A-Z]+)', pattern: (\/[^,]*\/), paramNames: \[([^\]]*)\]/g

function parseParamNames(raw: string): string[] {
  return raw
    .split(',')
    .map((p) => p.trim().replace(/^['"]|['"]$/g, ''))
    .filter((p) => p.length > 0)
}

function parseRoutes(source: string, masked: string): ParsedRoute[] {
  const arrayStart = source.indexOf('const routes: Route[] = [')
  const arrayEnd = source.indexOf('\n]\n', arrayStart)
  if (arrayStart === -1 || arrayEnd === -1) {
    throw new Error('could not locate the `routes` array in headless-router.ts — did its shape change?')
  }

  const routes: ParsedRoute[] = []
  ROUTE_ENTRY_RE.lastIndex = arrayStart
  let match: RegExpExecArray | null
  while ((match = ROUTE_ENTRY_RE.exec(source)) !== null) {
    if (match.index >= arrayEnd) break
    const [, method, patternLiteral, paramNamesRaw] = match
    const patternSource = patternLiteral.slice(1, -1) // strip the delimiting slashes
    const paramNames = parseParamNames(paramNamesRaw)
    const template = deriveRouteTemplate(patternSource, paramNames)

    // Bound this ONE entry (route object + its handler body) by brace-counting on the
    // MASKED text, starting at the entry's opening `{`. Never "scan to the next
    // `{ method:`" — a `{` inside a nested object/template expression inside an
    // earlier handler would desync that and mis-attribute later code to this route.
    const entryOpen = match.index
    let depth = 0
    let j = entryOpen
    while (j < masked.length) {
      const ch = masked[j]
      if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) break
      }
      j++
    }
    const entryEnd = j + 1
    const body = masked.slice(entryOpen, entryEnd)
    const hasAuthzCall = body.includes('authorize(') || body.includes('decideAidTitle(')

    // Delegation detection needs the REAL import string, which maskNonCode blanks
    // out (it lives inside quotes) — so this reads the UNMASKED slice of `source`
    // at the same brace-counted bounds, never the whole file (avoids attributing
    // an unrelated handler's import to this route).
    const origBody = source.slice(entryOpen, entryEnd)
    const importMatch = origBody.match(/import\(\s*['"][^'"]*(app\/api\/[^'"]+\/route)['"]\s*\)/)
    let delegateTarget: string | null = null
    if (importMatch) {
      const candidate = importMatch[1]
      const modCalled = new RegExp(`mod\\.${method}\\b`).test(origBody)
      const bareCalled = new RegExp(`\\b${method}\\s*\\(`).test(origBody)
      if (modCalled || bareCalled) {
        delegateTarget = candidate
      }
    }

    routes.push({ method, template, hasAuthzCall, delegateTarget })
  }
  return routes
}


/**
 * TRDD-HGE9T6VT increment A: the `DELEGATED_STRICT_ROUTES` table is consulted by matchRoute BEFORE the `routes` array and
 * holds strict routes served by forwarding to the full-mode twin (today `DELETE /api/agents/cemetery`). The array parser
 * above never saw it, so that key showed up as NEITHER (its in-array entry is dead code). Entries here are keyed
 * `'METHOD /literal/path': async (...) => { ... }`, so the path IS the template.
 */
const DELEGATED_TABLE_ENTRY_RE = /'([A-Z]+) (\/[^']*)': async/g

function parseDelegatedTable(source: string, masked: string): ParsedRoute[] {
  const tableStart = source.indexOf('export const DELEGATED_STRICT_ROUTES')
  const tableEnd = source.indexOf('\n}\n', tableStart)
  if (tableStart === -1 || tableEnd === -1) {
    throw new Error('could not locate DELEGATED_STRICT_ROUTES in headless-router.ts — did its shape change?')
  }
  const parsed: ParsedRoute[] = []
  DELEGATED_TABLE_ENTRY_RE.lastIndex = tableStart
  let match: RegExpExecArray | null
  while ((match = DELEGATED_TABLE_ENTRY_RE.exec(source)) !== null) {
    if (match.index >= tableEnd) break
    const [whole, method, template] = match
    // Bound the entry by brace-counting the MASKED text from the arrow body's opening `{`.
    let j = masked.indexOf('{', match.index + whole.length)
    const entryOpen = j
    let depth = 0
    while (j < masked.length) {
      if (masked[j] === '{') depth++
      else if (masked[j] === '}') {
        depth--
        if (depth === 0) break
      }
      j++
    }
    const origBody = source.slice(entryOpen, j + 1)
    const importMatch = origBody.match(/import\(\s*['"][^'"]*(app\/api\/[^'"]+\/route)['"]\s*\)/)
    const forwarded = importMatch !== null && new RegExp(`mod\\.${method}\\b`).test(origBody)
    parsed.push({ method, template, hasAuthzCall: false, delegateTarget: forwarded ? importMatch![1] : null })
  }
  return parsed
}

/** `FULLY_DELEGATED_STRICT_KEYS` read from the source (the router module itself is not imported: this suite stays a pure source scan). */
function parseFullyDelegatedKeys(source: string): string[] {
  const m = source.match(/export const FULLY_DELEGATED_STRICT_KEYS[^=]*= new Set\(\[([\s\S]*?)\]\)/)
  if (!m) throw new Error('could not locate FULLY_DELEGATED_STRICT_KEYS in headless-router.ts — did its shape change?')
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])
}

describe('headless strict-route authorization coverage (TRDD-HGE9T6VT box 188, detector only)', () => {
  const source = readFileSync(ROUTER_PATH, 'utf8')
  const masked = maskNonCode(source)

  const routes = [...parseRoutes(source, masked), ...parseDelegatedTable(source, masked)]
  const fullyDelegatedKeys = parseFullyDelegatedKeys(source)
  const registry = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as {
    entries: Record<string, string>
  }
  const strictKeys = Object.keys(registry.entries).filter(
    (k) => registry.entries[k] === 'strict'
  )

  // key -> aggregate over every route entry matching that method+template. DIRECT
  // wins over DELEGATED wins over NEITHER (any entry with its own authz call, or
  // failing that any delegating entry, is enough to clear the key).
  type Category = 'direct' | 'delegated' | 'neither'
  const categoryByKey = new Map<string, Category>()
  const delegateTargetByKey = new Map<string, string>()
  for (const r of routes) {
    const key = `${r.method}_${r.template}`
    const current = categoryByKey.get(key) ?? 'neither'
    if (r.hasAuthzCall) {
      categoryByKey.set(key, 'direct')
    } else if (r.delegateTarget && current !== 'direct') {
      categoryByKey.set(key, 'delegated')
      delegateTargetByKey.set(key, r.delegateTarget)
    } else if (!categoryByKey.has(key)) {
      categoryByKey.set(key, 'neither')
    }
  }

  const servedHeadless = strictKeys.filter((k) => categoryByKey.has(k)).sort()
  const direct = servedHeadless.filter((k) => categoryByKey.get(k) === 'direct')
  const delegated = servedHeadless.filter((k) => categoryByKey.get(k) === 'delegated')
  const neither = servedHeadless.filter((k) => categoryByKey.get(k) === 'neither')

  it('positive control: the analysis actually saw strict routes served headless, at least one DIRECT and at least one DELEGATED', () => {
    // A 0 here means the parser/derivation found nothing to compare — the detector
    // would be measuring an empty set, which is indistinguishable from "all clean".
    // The DELEGATED-non-empty assertion specifically catches a regression back to
    // the old binary detector: if delegation detection silently breaks, every
    // delegated route falls into NEITHER and this test fails loudly instead of the
    // NEITHER snapshot quietly growing by ~40%.
    expect(routes.length).toBeGreaterThan(0)
    expect(strictKeys.length).toBeGreaterThan(0)
    expect(servedHeadless.length).toBeGreaterThan(0)
    expect(direct.length).toBeGreaterThan(0)
    expect(delegated.length).toBeGreaterThan(0)
  })

  it('pins the exact set of strict routes served headless with NEITHER an authz call NOR delegation (genuinely unguarded)', () => {
    // Snapshot, not a rule. If this list shrinks because a route got fixed or
    // delegation was added, update it here — that direction is progress. If it
    // grows, that is the regression this test exists to catch.
    //
    // TRDD-F1SL03CK (2026-09-10): 'POST_/api/agents' joined this list the moment
    // security-registry.json classified POST /api/agents as strict (the portfolio-
    // token flip in lib/portfolio-check.ts activated its token check). This is the
    // expected/documented growth path this test's own docstring calls out above —
    // services/headless-router.ts's POST /api/agents handler (its own
    // authenticateAgent()+CreateAgent() reimplementation) has no authorize()/
    // decideAidTitle() call and does not delegate to the Next.js route, so it is
    // genuinely unguarded there. Not fixed in this change — see security-registry.json's
    // _comment for the disclosed, deliberately out-of-scope gap.
    expect(neither).toEqual([
      // TRDD-BZW1QAZ5 / TRDD-A50RC5G8: 'DELETE_/api/agents/[id]' left this list — a HARD delete is now delegated
      // TRDD-0SRD09AX: 'DELETE_/api/agents/[id]/session' also left this list — `?deleteAgent=true` is delegated; pinned in the breakdown below.
      // (needs a sudo token); soft delete stays on the in-table path. It is pinned in the delegated breakdown below.
      'DELETE_/api/sessions/[id]',
      'DELETE_/api/teams/[id]',
      'DELETE_/api/teams/[id]/orchestrator',
      // TRDD-BZW1QAZ5: 'PATCH_/api/agents/[id]' (execution-affecting bodies) and 'POST_/api/agents/[id]/transfer' (whole route)
      // left this list — both are now delegated (needs a sudo token for the owner); see the delegated breakdown below.
      'PATCH_/api/agents/[id]/session',
      'POST_/api/agents/cemetery',
      'POST_/api/agents/import',
      'POST_/api/teams',
      'PUT_/api/teams/[id]/orchestrator',
    ])
  })

  it('records the routes served headless that DIRECTLY call authorize()/decideAidTitle(), for contrast', () => {
    expect(direct).toEqual([
      'DELETE_/api/agents/role-plugins',
      'DELETE_/api/agents/role-plugins/install',
      'GET_/api/agents/[id]/probe',
      // TRDD-BZW1QAZ5: the headless POST /api/agents handler now calls authorize('create-agent'), mirroring the
      // Next route; it left the "neither" list above (that pin's old comment recorded it as genuinely unguarded).
      'POST_/api/agents',
      'POST_/api/agents/role-plugins/install',
      'POST_/api/sessions/[id]/restart',
      'POST_/api/sessions/[id]/stop',
    ])
  })

  it('reports the DELEGATED routes and their target file\'s own enforcement — delegation is not automatically safe', () => {
    // Delegated routes route to a Next.js handler with an independent guard mix
    // (see resolveTargetGuards). This is reported, never assumed: a target with
    // only requireSudoToken (e.g. trdd/[id]/approve) is materially different from
    // one with authorize() (e.g. teams/[id]), and the snapshot below pins BOTH the
    // set and each one's guard mix so a target quietly losing a guard is caught.
    const breakdown = delegated
      .map((k) => `${k} -> ${delegateTargetByKey.get(k)} [${resolveTargetGuards(delegateTargetByKey.get(k)!).join(',')}]`)
      .sort()
    expect(breakdown).toEqual([
      // Hard delete only is delegated (requireSudoToken); soft delete stays in-table (TRDD-BZW1QAZ5 / TRDD-A50RC5G8).
      'DELETE_/api/agents/[id] -> app/api/agents/[id]/route [requireSudoToken]',
      // TRDD-0SRD09AX: only `?deleteAgent=true` is delegated (requireSudoToken + the DeleteAgent pipeline); session-only stays in-table.
      'DELETE_/api/agents/[id]/session -> app/api/agents/[id]/session/route [requireSudoToken]',
      // TRDD-HGE9T6VT increment A: read from the DELEGATED_STRICT_ROUTES table (matchRoute consults it before the `routes` array;
      // the in-array cemetery entry is dead code), so the key moved here from the NEITHER list above.
      'DELETE_/api/agents/cemetery -> app/api/agents/cemetery/route [requireSudoToken]',
      // PATCH is delegated only for a body carrying program, programArgs or workingDirectory; other bodies stay in-table.
      'PATCH_/api/agents/[id] -> app/api/agents/[id]/route [requireSudoToken]',
      'PATCH_/api/trdd/[id] -> app/api/trdd/[id]/route [requireSudoToken]',
      'POST_/api/agents/[id]/transfer -> app/api/agents/[id]/transfer/route [requireSudoToken]',
      'POST_/api/governance/password -> app/api/governance/password/route [requireSudoToken,enforceSystemOwner]',
      'POST_/api/trdd/[id]/approve -> app/api/trdd/[id]/approve/route [requireSudoToken]',
      'POST_/api/trdd/[id]/archive -> app/api/trdd/[id]/archive/route [requireSudoToken]',
      'POST_/api/trdd/[id]/promote -> app/api/trdd/[id]/promote/route [requireSudoToken]',
      'POST_/api/trdd/[id]/refuse -> app/api/trdd/[id]/refuse/route [requireSudoToken]',
      'PUT_/api/teams/[id] -> app/api/teams/[id]/route [requireSudoToken]',
    ])
  })

  it('every FULLY delegated key is a strict route served here as DELEGATED, and every deferred key is a strict route', () => {
    // The exemption sets in the gate/router must name real strict routes, or an entry is dead (or a typo that exempts nothing).
    for (const key of fullyDelegatedKeys) {
      const registryKey = key.replace(' ', '_')
      expect(strictKeys, key).toContain(registryKey)
      expect(categoryByKey.get(registryKey), key).toBe('delegated')
    }
    for (const key of HEADLESS_DEFER_TO_HANDLER) expect(strictKeys, key).toContain(key.replace(' ', '_'))
  })

  it('pins the strict routes served headless that the CENTRAL GATE judges: all but the fully delegated and the deferred (TRDD-HGE9T6VT increment A)', () => {
    // A new strict route served headless lands HERE by default (gated), never in an exemption set: adding it to this list is
    // the review step, and exempting it means editing FULLY_DELEGATED_STRICT_KEYS / HEADLESS_DEFER_TO_HANDLER, each pinned elsewhere.
    const exempt = new Set([...fullyDelegatedKeys, ...HEADLESS_DEFER_TO_HANDLER])
    const gated = servedHeadless.filter((k) => !exempt.has(k.replace('_', ' ')))
    expect(gated).toEqual([
      'DELETE_/api/agents/[id]',
      'DELETE_/api/agents/[id]/session',
      'DELETE_/api/agents/role-plugins',
      'DELETE_/api/agents/role-plugins/install',
      'DELETE_/api/sessions/[id]',
      'DELETE_/api/teams/[id]',
      'GET_/api/agents/[id]/probe',
      'PATCH_/api/agents/[id]/session',
      'POST_/api/agents',
      'POST_/api/agents/cemetery',
      'POST_/api/agents/import',
      'POST_/api/agents/role-plugins/install',
      'POST_/api/sessions/[id]/restart',
      'POST_/api/sessions/[id]/stop',
      'POST_/api/teams',
    ])
  })
})
