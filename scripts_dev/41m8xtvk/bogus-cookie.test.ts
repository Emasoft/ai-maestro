import { it, expect } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'

it('bogus aim_session cookie vs owner-gated route', async () => {
  const realHome = os.homedir()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-41m-'))
  process.env.HOME = tmp // getStateDir() = join(homedir(), '.aimaestro'); homedir() honours $HOME
  expect(os.homedir()).toBe(tmp)
  delete (globalThis as any).__aiMaestroKillSwitch
  const { NextRequest } = await import('next/server')
  const { middleware } = await import('@/middleware')
  const ks = await import('@/lib/kill-switch')
  const { GET } = await import('@/app/api/agents/creation-helper/response/route')
  const out: string[] = []
  const log = (s: string) => { out.push(s); console.log(s) }
  const mk = (cookie?: string) => new NextRequest('http://localhost:23000/api/agents/creation-helper/response', {
    method: 'GET', headers: cookie ? { cookie, 'x-forwarded-for': '203.0.113.9' } : { 'x-forwarded-for': '203.0.113.9' },
  })
  log(`tmp HOME=${tmp} realHome=${realHome}`)
  // (1) middleware
  const noCookie = middleware(mk())
  log(`middleware no-cookie: status=${noCookie.status} next=${noCookie.headers.get('x-middleware-next')}`)
  const mw = middleware(mk('aim_session=bogus123'))
  log(`middleware bogus cookie: status=${mw.status} passthrough(x-middleware-next)=${mw.headers.get('x-middleware-next')}`)
  log(`status before: ${JSON.stringify(ks.getKillSwitchStatus())}`)
  // (2) route
  const res = await GET(mk('aim_session=bogus123'))
  log(`route GET bogus cookie: status=${res.status} body=${JSON.stringify(await res.json())}`)
  log(`status after 1: ${JSON.stringify(ks.getKillSwitchStatus())}`)
  // (4) repeat
  for (let i = 2; i <= 25; i++) {
    const r = await GET(mk('aim_session=bogus123'))
    const s = ks.getKillSwitchStatus()
    log(`call ${i}: route=${r.status} failures=${s.consecutiveFailures} locked=${s.isLocked} activated=${s.activatedCount}`)
  }
  // lockdown effect on a write-shaped request to owner-gated route + GET
  const getAfter = await GET(mk('aim_session=bogus123'))
  log(`GET after lockdown: status=${getAfter.status}`)
  const { enforceSystemOwner } = await import('@/lib/route-auth')
  const post = enforceSystemOwner(new NextRequest('http://localhost:23000/api/agents/creation-helper/response', { method: 'POST', headers: { cookie: '[REDACTED]' } }))
  log(`POST-shaped enforceSystemOwner after lockdown: status=${post?.status} body=${JSON.stringify(await post?.json())}`)
  const lf = path.join(tmp, '.aimaestro', 'kill-switch-lockdown.json')
  log(`temp lockdown file exists=${fs.existsSync(lf)} ${fs.existsSync(lf) ? fs.readFileSync(lf, 'utf-8') : ''}`)
  fs.writeFileSync(path.join(tmp, 'RESULT.txt'), out.join('\n'))
  fs.mkdirSync('~/ai-maestro/scripts_dev/41m8xtvk', { recursive: true })
  fs.writeFileSync('~/ai-maestro/scripts_dev/41m8xtvk/last-run.txt', out.join('\n'))
})
