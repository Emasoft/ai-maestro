/**
 * Kill endpoint for Haephestos session — accepts POST from sendBeacon.
 *
 * navigator.sendBeacon() can only send POST requests, so this dedicated
 * endpoint handles cleanup when the browser tab closes (beforeunload).
 * This prevents zombie Haephestos sessions from running indefinitely.
 */

import { NextRequest, NextResponse } from 'next/server'
import { enforceSystemOwner } from '@/lib/route-auth'
import { deleteCreationHelper } from '@/services/creation-helper-service'
import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

export const dynamic = 'force-dynamic'

const SESSION_NAME = '_aim-creation-helper'

export async function POST(request: NextRequest) {
  // Owner-only like its sibling creation-helper routes: its only callers are the dashboard's own
  // unload beacon and switch-away fetch (app/page.tsx:146, :455), which carry the owner's session
  // cookie; an agent must not kill the owner's wizard (TRDD-CAVCTULL).
  const authErr = enforceSystemOwner(request)
  if (authErr) return authErr

  try {
    // Kill the tmux session directly — this is the most critical action
    // to stop token consumption. The deleteCreationHelper service may
    // do additional cleanup but killing tmux stops Claude immediately.
    await execFileAsync('tmux', ['kill-session', '-t', SESSION_NAME]).catch(err => console.error('[creation-helper] tmux kill failed:', err))

    // Also run the full service cleanup
    const result = await deleteCreationHelper()
    return NextResponse.json({ killed: true, service: result.data || result.error })
  } catch {
    return NextResponse.json({ killed: true })
  }
}
