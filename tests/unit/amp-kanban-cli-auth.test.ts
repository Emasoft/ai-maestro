import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// TRDD-17K0SHDQ (W-D probe finding, 2026-08-19): the six amp-kanban-*.sh CLIs sent NO
// Authorization header at all — every `curl` to `$API/api/...` carried only Content-Type — so
// the whole kanban family 401'd (`auth_required`) for every agent once the server dropped its
// localhost exemption. Measured live from a registered MANAGER's server-spawned session with a
// valid AID_AUTH in its env. The fix routes every API curl through the caller's credential.
//
// TRDD-ZD9R8LEF: that credential used to be a `_KANBAN_AUTH` array splatted onto curl's argv
// (readable via `ps`), and the task body went out as `-d "$BODY"`. Every API call now goes through
// `_aim_curl` (credential rendered into a curl config over a pipe) with the body on stdin.
//
// WHY A SOURCE-SHAPE GUARD and not a spawn test: the scripts refuse to run without an AMP
// identity (the R32 gate in amp-helper.sh), which a unit test cannot and must not fabricate.
// The behavioural proof is the live probe itself (recorded on the card); the credential/argv
// behaviour of `_aim_curl` itself is driven for real in cli-secrets-off-argv.test.ts. This guard
// pins the invariant that made the defect possible — an API call site that is a bare `curl`.

const REPO = path.resolve(__dirname, '../..')
// API call sites per script, measured before the migration (team-id lookup + the main call).
// Hard-coded so a dropped site cannot pass: a count that tracked the extractor would not notice.
const SITE_COUNTS: Record<string, number> = {
  'amp-kanban-archive.sh': 2,
  'amp-kanban-create-task.sh': 2,
  'amp-kanban-edit.sh': 2,
  'amp-kanban-get.sh': 2,
  'amp-kanban-list.sh': 2,
  'amp-kanban-move.sh': 2,
}

/** Every curl / `_aim_curl` invocation line (continuation lines joined) that targets the ai-maestro API. */
function apiCurlSites(src: string): string[] {
  const joined = src.replace(/\\\n\s*/g, ' ')
  return joined
    .split('\n')
    .filter((l) => /\b(_aim_curl|curl)\s/.test(l) && !/^\s*#/.test(l))
    .filter((l) => /\$API\/api\/|\$URL\b/.test(l))
}

/** A site is migrated when its command is `_aim_curl` and no bare `curl` word is left on the line. */
const isBareCurl = (site: string): boolean => /\bcurl\s/.test(site)

describe('amp-kanban-*.sh — every API call goes through _aim_curl', () => {
  for (const [name, count] of Object.entries(SITE_COUNTS)) {
    it(`${name}: sources common.sh, has no auth array, and every API site is _aim_curl`, () => {
      const src = fs.readFileSync(path.join(REPO, 'scripts', name), 'utf8')
      expect(src).toMatch(/shell-helpers\/common\.sh/)
      expect(src).not.toMatch(/get_auth_args _KANBAN_AUTH/)
      expect(src).not.toMatch(/\$\{_KANBAN_AUTH\[@\]/)
      const sites = apiCurlSites(src)
      // non-vacuity: the exact pre-change site count (team-id lookup AND the main call)
      expect(sites).toHaveLength(count)
      for (const s of sites) {
        expect(s, `bare curl API site in ${name}: ${s.slice(0, 120)}`).toMatch(/\b_aim_curl\s/)
        expect(isBareCurl(s), `bare curl API site in ${name}: ${s.slice(0, 120)}`).toBe(false)
      }
    })
  }

  it('positive control — the extractor sees a bare-curl API site (the pre-fix shape) and flags it', () => {
    const preFix = 'RESPONSE=$(curl -s -w "\\n%{http_code}" --connect-timeout 5 --max-time 15 \\\n    -X POST "$API/api/teams/$TEAM_ID/tasks" \\\n    -H "Content-Type: application/json")\n'
    const sites = apiCurlSites(preFix)
    expect(sites).toHaveLength(1)
    expect(isBareCurl(sites[0])).toBe(true)
  })

  it('positive control — a bare `curl ... "$API/api/x"` line is flagged, an `_aim_curl` line is not', () => {
    const bare = apiCurlSites('TEAM_ID=$(curl -sf "$API/api/x" | jq -r .a)\n')
    expect(bare).toHaveLength(1)
    expect(isBareCurl(bare[0])).toBe(true)
    const ok = apiCurlSites('TEAM_ID=$(_aim_curl -sf "$API/api/x" | jq -r .a)\n')
    expect(ok).toHaveLength(1)
    expect(isBareCurl(ok[0])).toBe(false)
  })
})
