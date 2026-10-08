import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

/**
 * TRDD-SHGIKNLN — pins the POST /api/help/agent CREATE path's workdir refusal.
 *
 * Verified chain (sixteen review forks, card head a77d57174):
 *   createAssistantAgent → getRuntime() is the TmuxRuntime singleton →
 *   runtime.createSession('_aim-assistant', process.cwd()) → validateCwd →
 *   assertAuthorizedAgentWorkdir → checkWorkdirPathPolicy refuses the
 *   server's cwd (the install tree) BEFORE any tmux session is spawned —
 *   so no new-session ever fires (the read-only has-session probe from
 *   assistantSessionExists runs first and is the only permitted tmux call),
 *   the service catch converts the throw to a 500, and the registry write
 *   is never reached.
 *
 * SERVICE-level, not route-level: this drives createAssistantAgent directly;
 * the route's error→status mapping is pinned by delegation (route.ts reads
 * result.status), not executed here.
 *
 * The REAL runtime runs here; only `child_process` is mocked, recording every
 * tmux invocation so the "nothing spawns" half of the claim is proven, not
 * assumed. Mocking the runtime itself would route the call to the registry's
 * own workdir gate (agent-registry.ts:628) and never exercise validateCwd.
 *
 * SYSTEM_HELPER_NAMES (haephestos, creation-helper, role-plugins, cemetery)
 * does NOT contain '_aim-assistant' — the refusal comes from the workdir
 * policy, not the name block-list. If the refusal ever stops firing, an
 * AMP-key agent could (re)create the system assistant; that regression must
 * be loud here.
 */

let dir: string
const tmuxCalls: Array<{ cmd: string; args: string[] }> = []

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'aim-helpagent-create-'))
  vi.stubEnv('HOME', dir)
  vi.resetModules()
  tmuxCalls.length = 0
  vi.doMock('child_process', async (orig) => {
    const actual = await orig<object>()
    return {
      ...actual,
      execFile: (cmd: string, args: string[], opts: unknown, cb?: unknown) => {
        const callback = (typeof opts === 'function' ? opts : cb) as (e: Error | null) => void
        tmuxCalls.push({ cmd, args })
        // has-session / list-sessions fail "no server" → sessionExists → false;
        // anything that would actually spawn must not run in a test.
        callback(new Error('not-running-under-test'))
        return undefined
      },
    }
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('child_process')
  rmSync(dir, { recursive: true, force: true })
})

describe('createAssistantAgent (POST /api/help/agent service) — workdir refusal (TRDD-SHGIKNLN)', () => {
  it('the server cwd is refused by the workdir policy (the create-path precondition)', async () => {
    // The refusal's premise: process.cwd() at test time is NOT under ~/agents/
    // and IS a protected/install root. If a future runner relocates the test
    // under ~/agents/, this guard says the refusal test below no longer
    // measures what the card verified — it must be re-derived, not trusted.
    const { checkWorkdirPathPolicy } = await import('@/lib/workdir-path-policy')
    expect(checkWorkdirPathPolicy(process.cwd()).ok).toBe(false)
  })

  it('createAssistantAgent fails 500 at createSession before any tmux session spawns', async () => {
    const { createAssistantAgent } = await import('@/services/help-service')
    const result = await createAssistantAgent()

    expect(result.status).toBe(500)
    expect(result.data?.success).toBe(false)
    // NARROWED to the install-tree arm the card verified — a generic
    // /agent-workdir-policy/ match would also pass on the external-workdir
    // arm (agent-workdir-policy.ts:100-147), pinning a different mechanism.
    expect(result.error).toMatch(/inside the ai-maestro installation/)
    // The load-bearing claim: the throw fires BEFORE tmux spawns a session, so
    // no leaked session can exist — validateCwd runs ahead of the new-session
    // exec. The ONLY tmux call allowed before the throw is the read-only
    // has-session probe from assistantSessionExists().
    // Non-vacuity: at least one tmux call must have been recorded, or the
    // two assertions below pass on an empty list.
    expect(tmuxCalls.length).toBeGreaterThan(0)
    expect(tmuxCalls.filter(c => c.args[0] === 'new-session')).toEqual([])
    expect(tmuxCalls.every(c => c.args[0] === 'has-session')).toBe(true)
  })

  it('the refusal is the workdir policy, not the name block-list', async () => {
    const { SYSTEM_HELPER_NAMES } = await import('@/lib/agent-registry')
    expect(SYSTEM_HELPER_NAMES.has('_aim-assistant')).toBe(false)
  })
})