'use client'

import { useEffect, useState } from 'react'
import { Activity } from 'lucide-react'

interface RotatorStatus {
  tickNextAction: string | null
  tickArmed?: boolean
}

const POLL_MS = 30_000

/**
 * Separate banner for "the rotator is ARMED but not beating" (TRDD-XQ0E1EZ0, the residue
 * TRDD-CVQJNW3A named). RotatorReauthBanner is deliberately SILENT on a null `tickNextAction`
 * because armed-but-dead and never-armed both arrive as null — so to the owner its silence is
 * indistinguishable from health. THIS component is the missing half of that signal: it renders
 * ONLY on `tickArmed && tickNextAction === null`, the one combination that means the human armed
 * the flag file but no beat has concluded anything within the stamp's 300 s freshness window.
 *
 * Never-armed stays silent (the R16 default is OFF — alarming on it would put a permanent banner
 * on every install that never opted in). Same alarm-fatigue discipline as its sibling: silent on
 * `ok`/`rotating`/`stuck`/`reauth-needed` (the sibling owns `reauth-needed`) and on any non-ok
 * response.
 */
export default function RotatorTickNotBeatingBanner() {
  const [status, setStatus] = useState<RotatorStatus | null>(null)

  useEffect(() => {
    let cancelled = false

    const poll = async () => {
      try {
        const response = await fetch('/api/oauth-rotator/status')
        if (!response.ok) return
        const data = (await response.json()) as RotatorStatus
        if (!cancelled) setStatus(data)
      } catch {
        // Same fallback-to-prior-state as RotatorReauthBanner: on first load the prior state is
        // null, so a failing route renders as silence, never as a false alarm.
      }
    }

    poll()
    const id = setInterval(poll, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  if (!(status?.tickArmed && status.tickNextAction === null)) return null

  return (
    <div
      role="alert"
      className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 mx-4 mt-4 flex items-start gap-3"
    >
      <Activity className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <h3 className="text-sm font-semibold text-amber-300 mb-1">OAuth rotator is armed but not beating</h3>
        <p className="text-sm text-amber-200/90">
          The tick flag is present but no rotation beat has reported within the last 5 minutes.
          The rotator cannot confirm it is protecting your accounts — check the server logs for
          the tick beat.
        </p>
      </div>
    </div>
  )
}
