/**
 * POST /api/auth/login
 *
 * User logs in with governance password → gets httpOnly session cookie.
 * This closes SF-058: browser requests without the cookie are now rejected
 * instead of receiving system-owner access.
 *
 * Body: { password: string } XOR { devToken: string } (TRDD-A9335BZ6)
 * Success: 200 + Set-Cookie: aim_session=<token>
 * Failure: 401 { error: "Invalid password" | "Invalid token" }
 */

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSession, buildSessionCookie } from '@/lib/session-auth'
import { checkAndRecordAttempt, resetRateLimit } from '@/lib/rate-limit'
import { recordAuthFailure, recordAuthSuccess, isLockedDown } from '@/lib/kill-switch'
import { verifyDevToken } from '@/lib/dev-mode-token'

const LoginSchema = z.union([
  z.object({ password: z.string().min(1).max(256) }).strict(),
  z.object({ devToken: z.string().min(1).max(256) }).strict(),
])

export async function POST(request: Request) {
  try {
    // TRDD-X5MVYUTO: a JSON.parse error message quotes part of the body (here the password);
    // parse in its own catch that logs nothing so it never reaches the outer console.error.
    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const parsed = LoginSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Password required' }, { status: 400 })
    }
    const isDevToken = 'devToken' in parsed.data
    const devToken = isDevToken ? (parsed.data as { devToken: string }).devToken : null
    const password = !isDevToken ? (parsed.data as { password: string }).password : null

    // Kill switch: reject login attempts during lockdown
    if (isLockedDown()) {
      return NextResponse.json(
        { error: 'System is in emergency lockdown. Try again later.' },
        { status: 503 }
      )
    }

    // API2-MAJ-06: rate-limit must be keyed by source so an attacker
    // probing from one IP can't lock out a legitimate user logging in
    // from another. Fall back to the global bucket only when the IP is
    // unavailable (which keeps DoS protection on direct loopback).
    // CC-GOV-014: Rate-limit login attempts
    const sourceIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'unknown'
    const rateLimitKey = `auth-login:${sourceIp}`
    const rateCheck = checkAndRecordAttempt(rateLimitKey)
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Try again later.' },
        { status: 429 }
      )
    }
    // Outer global cap: even with per-IP keying, cap total login attempts
    // across the host so an IPv6 rotation attack can't multiply effective
    // budget. 200/min is well above legitimate usage.
    const globalRateCheck = checkAndRecordAttempt('auth-login:global', 200)
    if (!globalRateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Try again later.' },
        { status: 429 }
      )
    }

    const valid = isDevToken
      ? await verifyDevToken(devToken as string)
      : await (await import('@/lib/governance')).verifyPassword(password as string)
    // verifyPassword returns false for both "no password set" and "wrong password".
    // verifyDevToken is fail-closed the same way (disabled/never-minted/mismatch).
    // This is intentional — we don't reveal whether a password/token exists.
    if (!valid) {
      recordAuthFailure()
      return NextResponse.json(
        { error: isDevToken ? 'Invalid token' : 'Invalid password' },
        { status: 401 }
      )
    }

    // Reset rate limit and kill switch counter on successful login.
    // Reset only the per-source bucket — the global bucket continues to
    // accumulate so a successful login does NOT launder attempts from
    // other sources (API2-MAJ-06).
    resetRateLimit(rateLimitKey)
    recordAuthSuccess()

    // Unlock encrypted security config with the plaintext password. Skipped
    // on the dev-token branch — there is no plaintext password, same as the
    // WebAuthn branch in app/api/auth/webauthn/authenticate/route.ts, which
    // relies on the config's default-key fallback for the same reason.
    if (!isDevToken) {
      const { unlockSecurityConfig } = await import('@/lib/security-config')
      unlockSecurityConfig(password as string)
    }

    // Create session
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined
    const token = await createSession(ip || undefined)

    // Determine if HTTPS (for Secure flag on cookie)
    const isSecure = request.url.startsWith('https')

    const response = NextResponse.json({ success: true })
    response.headers.set('Set-Cookie', buildSessionCookie(token, isSecure))
    response.headers.set('Cache-Control', 'no-store')

    return response
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[Auth Login] Error:', msg)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
