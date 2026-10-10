/**
 * POST /api/trdd/create   (TRDD-40DYBI4T)
 *
 * Server-side TRDD minting — the highest-frequency board mutation, previously
 * hand-rolled by every plugin agent (wrong id alphabets, `ls`-glob collision
 * checks, typed timestamps: each a recorded fleet failure mode).
 *
 * NOT strict: authoring is Tier-0 EXEMPT intake (manager-approval-defaults §B).
 * The gate that matters is structural and lives in lib/trdd-create: a card whose
 * `min-approval-requirement` exceeds the AUTHENTICATED caller's authority lands in
 * proposals/ as `column: proposal` — the mandate rule enforced at mint, from the
 * VERIFIED title, never from a body field the caller could inflate.
 *
 * Body: { title, taskType, column?, minApproval?, parent?, derivedKind?, npt?, eht?, body?, agentId? }
 * `agentId` selects WHICH project's design/ (default: the server's own repo),
 * exactly like GET /api/trdd.
 */
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/route-auth'
import { resolveDesignDir } from '@/lib/trdd-design-dir'
import { createTrdd } from '@/lib/trdd-create'
import { recordMandateToken, registryTitleOf } from '@/lib/trdd-approval-token'
import { AUTHORITY_RANK } from '@/lib/trdd-vocabulary'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if (!auth.ok) return auth.error
  const ctx = auth.context

  let body: Record<string, unknown>
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  // The author's authority comes from the VERIFIED identity — owner = 'user';
  // an agent's title maps onto the ladder, and any title without approval
  // authority (member, architect, integrator, …) is 'none'.
  // The registry title is lowercased; an un-normalised capitalised request title would silently downgrade a real mandate to a proposal (TRDD-ADYYHLIC).
  const title = typeof ctx.governanceTitle === 'string' ? ctx.governanceTitle.toLowerCase() : ''
  // The mandate decision needs the title on the request AND the registry to agree: the token is
  // signed from the registry (what verify checks), so deciding from the request alone could write
  // `mandate: true` on a card the server then refuses to sign. Taking the LOWER of the two never
  // widens anyone's authority: a caller with no title on the request (an AMP key) stays 'none'.
  // Own-key tests: `in` also accepts inherited keys ('constructor', '__proto__'), which would read as a rank.
  const requestAuthority = Object.hasOwn(AUTHORITY_RANK, title) ? title : 'none'
  const registryTitle = ctx.agentId ? (registryTitleOf(ctx.agentId) ?? '') : ''
  const registryAuthority = Object.hasOwn(AUTHORITY_RANK, registryTitle) ? registryTitle : 'none'
  const agentAuthority = AUTHORITY_RANK[registryAuthority] < AUTHORITY_RANK[requestAuthority] ? registryAuthority : requestAuthority
  const authorAuthority = ctx.isSystemOwner ? 'user' : agentAuthority
  // #168: the ONE identity helper — `name#uuid` for an agent, `user` for the owner. This
  // route used to write the bare NAME while approve/refuse/archive wrote the bare UUID.
  const { trddActorIdentity } = await import('@/lib/trdd-authz')
  const author = trddActorIdentity(ctx.agentId)

  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : undefined)
  const list = (k: string) => (Array.isArray(body[k]) ? (body[k] as unknown[]).filter((x): x is string => typeof x === 'string') : undefined)

  try {
    const designDir = resolveDesignDir(auth, str('agentId') ?? null)
    const result = createTrdd(designDir, {
      title: str('title') ?? '',
      taskType: str('taskType') ?? '',
      column: str('column'),
      minApproval: str('minApproval'),
      authorAuthority,
      author,
      parent: str('parent'),
      // TRDD-O1ZW03DG box 1: validated at the ONE site (lib/trdd-create) — the
      // route only forwards whatever string the caller sent, enum-checked there.
      derivedKind: str('derivedKind') as 'npt' | 'eht' | undefined,
      npt: list('npt'),
      eht: list('eht'),
      body: str('body'),
    })
    // A mandate above `none` is only verifiable with a signed token (TRDD-ADYYHLIC); a null
    // token (ledger unavailable) leaves the card created and reported unverifiable.
    const mandateToken = await recordMandateToken(ctx, result)
    // Say so when a mandate above `none` could not be given a token: the receiver's verify will
    // fail on it, and without this the issuer would only learn that from the receiver.
    const unverifiable = result.mandate && result.minApproval !== 'none' && !mandateToken
    return NextResponse.json({
      ...result,
      ...(mandateToken ? { mandateToken } : {}),
      ...(unverifiable ? { mandateToken: null, mandateWarning: 'mandate created WITHOUT a mandate-token (the token could not be minted); verify will report it unverifiable — create it again once the audit ledger is available' } : {}),
    }, { status: 201 })
  } catch (err) {
    // createTrdd throws on caller mistakes (bad title/type/column), on the loud RNG
    // backstop, and on a zone it cannot read (a non-ENOENT error from idTaken). The
    // first two are rightly 400. A filesystem fault is a server-side error and 400 is
    // knowingly wrong for it; it stays 400 until this write path is reworked. Nothing is
    // written in any of the three cases.
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 })
  }
}
