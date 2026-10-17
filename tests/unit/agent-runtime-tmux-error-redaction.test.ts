/**
 * TRDD-X5MVYUTO F1: a failed `tmux new-session` / `tmux set-environment` must not put the
 * AID_AUTH secret (which sits in argv, hence in Node's "Command failed: tmux <argv>" message,
 * .cmd and stack) into the error callers log.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const execFileMock = vi.hoisted(() => vi.fn())

vi.mock('child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('child_process')>()
  return { ...actual, execFile: (...a: unknown[]) => execFileMock(...a) }
})
// The cwd authority is a collaborator unrelated to the behaviour under test.
vi.mock('@/lib/agent-workdir-policy', () => ({ assertAuthorizedAgentWorkdir: () => undefined }))

import { TmuxRuntime } from '@/lib/agent-runtime'

const SECRET = 'sekret-AID-token-0123456789'

/** Make execFile fail the way Node does: message/cmd carry every argv, stderr is tmux's own. */
function failWith(stderr: string): void {
  execFileMock.mockImplementation((file: string, args: string[], ...rest: unknown[]) => {
    const cb = rest[rest.length - 1] as (e: Error | null) => void
    const cmd = `${file} ${args.join(' ')}`
    const err = Object.assign(new Error(`Command failed: ${cmd}\n${stderr}`), {
      cmd,
      code: 1,
      stderr,
    })
    cb(err)
  })
}

async function rejection(p: Promise<unknown>): Promise<Error> {
  try {
    await p
  } catch (e) {
    return e as Error
  }
  throw new Error('expected rejection')
}

describe('TmuxRuntime tmux failure redaction', () => {
  beforeEach(() => {
    execFileMock.mockReset()
  })

  it('createSession failure carries tmux stderr and code but not the AID_AUTH secret', async () => {
    failWith('duplicate session: x')
    const err = await rejection(
      new TmuxRuntime().createSession('x', '/tmp/agents/x', { AID_AUTH: SECRET }),
    )
    expect(err.message).toContain('duplicate session: x')
    expect(err.message).toContain('(1)')
    expect(err.message).not.toContain(SECRET)
    expect(err.stack ?? '').not.toContain(SECRET)
    expect((err as Error & { cmd?: string }).cmd).toBeUndefined()
    expect(err.cause).toBeUndefined()
  })

  it('setEnvironment failure carries tmux stderr and code but not the secret value', async () => {
    failWith('no such session: nope')
    const err = await rejection(new TmuxRuntime().setEnvironment('nope', 'AID_AUTH', SECRET))
    expect(err.message).toContain('no such session: nope')
    expect(err.message).toContain('(1)')
    expect(err.message).not.toContain(SECRET)
    expect(err.stack ?? '').not.toContain(SECRET)
    expect((err as Error & { cmd?: string }).cmd).toBeUndefined()
    expect(err.cause).toBeUndefined()
  })

  it('redacts the secret if tmux stderr itself ever echoes it', async () => {
    failWith(`bad value ${SECRET}`)
    const err = await rejection(new TmuxRuntime().setEnvironment('x', 'AID_AUTH', SECRET))
    expect(err.message).toContain('[redacted]')
    expect(err.message).not.toContain(SECRET)
  })

  it('createSession redacts an env value echoed in stderr', async () => {
    failWith(`oops ${SECRET}`)
    const err = await rejection(
      new TmuxRuntime().createSession('x', '/tmp/agents/x', { AID_AUTH: SECRET }),
    )
    expect(err.message).toContain('[redacted]')
    expect(err.message).not.toContain(SECRET)
  })
})
