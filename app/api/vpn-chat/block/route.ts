/**
 * POST   /api/vpn-chat/block — Block a user (add to local blocklist).
 * DELETE /api/vpn-chat/block — Unblock a user (remove from local blocklist).
 *
 * The blocklist is LOCAL only — never synced to mesh peers.
 * The blocked user is never notified.
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { addBlock, removeBlock, getBlocklist } from '@/lib/vpn-chat-log'
import { enforceAuth, enforceSystemOwner } from '@/lib/route-auth'
import { internalError } from '@/lib/error-response'

export const dynamic = 'force-dynamic'

const BlockSchema = z.object({
  /** The user identifier to block/unblock: `<userName>@<hostId>` */
  userId: z.string().min(1).max(256),
}).strict()

// GET /api/vpn-chat/block — List all blocked users
// Any authenticated caller may READ the list (agents may need to see whether a user is blocked):
// a decision, not an oversight (TRDD-F0NJBQ51).
export async function GET(request: NextRequest) {
  const authErr = enforceAuth(request)
  if (authErr) return authErr

  try {
    const blocked = getBlocklist()
    return NextResponse.json({ blocked }, { status: 200 })
  } catch (error) {
    return internalError(error, 'vpn-chat-block-get')
  }
}

// POST /api/vpn-chat/block — Block a user
export async function POST(request: NextRequest) {
  // Owner-only: blocking is a human moderation act and removing a block is not fail-safe (TRDD-F0NJBQ51).
  const authErr = enforceSystemOwner(request)
  if (authErr) return authErr

  try {
    let raw: unknown
    try { raw = await request.json() } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = BlockSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          issues: parsed.error.issues.map(i => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 400 },
      )
    }

    addBlock(parsed.data.userId)
    return NextResponse.json({ ok: true, blocked: parsed.data.userId }, { status: 200 })
  } catch (error) {
    return internalError(error, 'vpn-chat-block-post')
  }
}

// DELETE /api/vpn-chat/block — Unblock a user
export async function DELETE(request: NextRequest) {
  // Owner-only: blocking is a human moderation act and removing a block is not fail-safe (TRDD-F0NJBQ51).
  const authErr = enforceSystemOwner(request)
  if (authErr) return authErr

  try {
    let raw: unknown
    try { raw = await request.json() } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = BlockSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          issues: parsed.error.issues.map(i => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 400 },
      )
    }

    removeBlock(parsed.data.userId)
    return NextResponse.json({ ok: true, unblocked: parsed.data.userId }, { status: 200 })
  } catch (error) {
    return internalError(error, 'vpn-chat-block-delete')
  }
}
