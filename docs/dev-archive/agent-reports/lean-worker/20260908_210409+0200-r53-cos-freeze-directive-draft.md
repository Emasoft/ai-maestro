# DRAFT — TRDD-0KMDJVON box 6: COS freeze-directive delivery

## DELIVERY-PATH

- **ECHO** — `notifyAgent()` (`lib/notification-service.ts:104`). Fire-and-forget tmux `echo`
  into pane `:0.0` (`lib/notification-service.ts:70`). Already used for a system-style
  notification with `fromName: 'AI Maestro'` at `services/teams-service.ts:1617-1625`. Skips
  silently (returns `notified:false`, never throws) when: notifications disabled
  (`lib/notification-service.ts:106-108`), `messageType` is `system`/`heartbeat`
  (`:111-113`), agent has no session (`:140-143`), session doesn't exist (`:150-155`), or the
  hook state reports the pane busy/mid-turn (`:157-165`). **Failure when COS is mid-turn**: the
  busy-gate at `:161-165` silently drops it — no retry, no record. **Failure when COS is
  hibernated**: R31.1 (`lib/team-registry.ts:669` — "NEVER hibernate the COS") guarantees the
  COS is never hibernated by this freeze itself, but a COS hibernated by something else
  (manual, another rule) has no session → `:150-155` skips silently.
- **INBOX** — the server CAN write a durable message without impersonating an agent, because
  neither write path requires a signing keypair or an authenticated caller: `deliverLocally`
  passes `senderPublicKeyHex` as an OPTIONAL field (`services/amp-service.ts:415-429`, sourced
  from `senderKeyPair?.publicHex` at `:1323`, itself `undefined` unless a real HTTP caller
  authenticated — `services/amp-service.ts:943 loadKeyPair(auth.agentId!)`), and the READ side
  (`listPendingMessages` / `getPendingMessages`, `services/amp-service.ts:1363-1385`,
  `lib/amp-relay.ts:105`) performs **no signature check at all** — signature verification only
  happens on the authenticated `/api/v1/messages/send` ingress path (`:957`, `:1949`), never on
  read. So calling `deliver()` (`lib/message-delivery.ts`, imported `services/amp-service.ts:38`)
  or `queueMessage()` (`lib/amp-relay.ts:68`) in-process from `freezeIncompleteTeam` with
  `envelope.from: 'ai-maestro-server'` and no `senderPublicKeyHex` is a legitimate, unsigned
  system message — not an impersonation of any registered agent's identity, because `from` names
  the server, not an agent id. UNVERIFIED: whether `deliver()`'s local-inbox write path tolerates
  a `senderAgent: undefined` / non-agent `senderName` without throwing — not read past its call
  signature at `services/amp-service.ts:415-429`; the minimal-risk draft below does NOT exercise
  this path for that reason. **Failure**: none relevant to mid-turn/hibernated — INBOX is a file
  write, read whenever the COS next polls/wakes; the risk is the opposite of ECHO's (message sits
  unread if the COS never looks, rather than being silently dropped).

Given ECHO's silent-drop-on-busy is exactly the case R31 exists to survive (a busy COS is the
default state of a working agent), and INBOX's local-write path is UNVERIFIED, the draft below
uses **ECHO only** for this pass — it reuses an already-proven call shape
(`services/teams-service.ts:1617-1625`) with zero new risk, and records the INBOX gap as a
follow-up (Proposed change #6 does not require durability, only that the COS "receives an AMP
message / injected directive" — ECHO satisfies the injected-directive half; the AMP-envelope half
is deferred pending the UNVERIFIED point above).

VERDICT ECHO

## OLD

`lib/team-registry.ts:614-621`:
```ts
export async function isTeamComplete(team: Team): Promise<boolean> {
  const { getAgent } = await import('@/lib/agent-registry')
  const ids = new Set<string>(team.agentIds)
  if (team.chiefOfStaffId) ids.add(team.chiefOfStaffId)

  const titlesPresent = new Set<AgentRole>()
  for (const id of ids) {
    const agent = getAgent(id) // excludes deletedAt/tombstoned agents by default
    if (!agent || !agent.governanceTitle) continue
    titlesPresent.add(agent.governanceTitle)
  }
  return R12_1_REQUIRED_TITLES.every(title => titlesPresent.has(title))
}
```

`lib/team-registry.ts:640-645` (docstring on `freezeIncompleteTeam`):
```
 * NOT YET WIRED into createNewTeam / ChangeTeam / DeleteAgent / ChangeTitle call
 * sites (TRDD-0KMDJVON acceptance items 3/5) — those are transaction-gated
 * pipelines needing their own R50/R51 compensations and are deferred to a
 * follow-up pass. Also NOT implemented here: the COS notification (acceptance
 * item 6) and the unfreeze-on-repair path (Proposed change #4) — this pass
 * covers only the freeze primitive + its completeness predicate.
```

`lib/team-registry.ts:662-680` (freeze body, end of function):
```ts
  console.log(`[freezeIncompleteTeam] Froze team ${teamId}, hibernated ${hibernated.length} agent(s), spared COS`)
  return { frozen: true, hibernated }
}
```

## NEW

`lib/team-registry.ts:614-621` — split the predicate so both the boolean and the missing-list
share one source of truth:
```ts
/**
 * The R12.1 titles NOT held by any live agent on the team's roster (empty when
 * complete). `isTeamComplete()` is now `missingTitles(team).length === 0` — kept as
 * a separate export because most callers only need the boolean.
 */
export async function missingTitles(team: Team): Promise<AgentRole[]> {
  const { getAgent } = await import('@/lib/agent-registry')
  const ids = new Set<string>(team.agentIds)
  if (team.chiefOfStaffId) ids.add(team.chiefOfStaffId)

  const titlesPresent = new Set<AgentRole>()
  for (const id of ids) {
    const agent = getAgent(id) // excludes deletedAt/tombstoned agents by default
    if (!agent || !agent.governanceTitle) continue
    titlesPresent.add(agent.governanceTitle)
  }
  return R12_1_REQUIRED_TITLES.filter(title => !titlesPresent.has(title))
}

export async function isTeamComplete(team: Team): Promise<boolean> {
  return (await missingTitles(team)).length === 0
}
```

Docstring rewrite (`:640-645`), striking the two stale sentences:
```
 * Wired into createNewTeam / ChangeTeam / DeleteAgent / ChangeTitle call sites
 * (3847007d, 299ae728, 9ef24a62). The COS notification (acceptance item 6) fires
 * from inside this function, below. The unfreeze-on-repair path
 * (`unfreezeTeamIfComplete`) and its wake-guard wiring (9ef24a62) are also live.
```

Notification, added at the end of `freezeIncompleteTeam` (`:662` onward), after the freeze
persists — the single site every caller (`services/teams-service.ts:522`,
`services/element-management-service.ts:4398,7397,7558,9773`) already routes through, so a
per-call-site notify would (a) need re-deriving `missingTitles` 5× instead of once and (b) risk
divergent subject wording across the 5 pipelines; one site keeps the message and the freeze
atomic in the same function:
```ts
  console.log(`[freezeIncompleteTeam] Froze team ${teamId}, hibernated ${hibernated.length} agent(s), spared COS`)

  // Acceptance item 6 — tell the COS what to do. No COS on the team → nobody to
  // notify; log for the MANAGER instead (Proposed change #6).
  if (team.chiefOfStaffId) {
    const missing = await missingTitles(team)
    const { notifyAgent } = await import('@/lib/notification-service')
    await notifyAgent({
      agentId: team.chiefOfStaffId,
      agentName: team.chiefOfStaffId,
      fromName: 'AI Maestro',
      subject: `Team "${team.name}" frozen — missing ${missing.join(', ')}. Create the missing agent(s) to unfreeze (R12.2).`,
      messageId: `freeze-${teamId}-${Date.now()}`,
      messageType: 'notification',
    })
  } else {
    console.warn(`[freezeIncompleteTeam] Team ${teamId} frozen with no COS — nobody notified; MANAGER must repair the roster manually`)
  }

  return { frozen: true, hibernated }
}
```

(`agentName` uses `team.chiefOfStaffId` as a placeholder — `notifyAgent` falls back to
`getAgentByName` only when `agentId` misses; passing the id for both args matches the existing
call shape at `services/teams-service.ts:1617-1625`, which does the same.)

## UNDO

None of the five callers' compensations need to revert the notification. Each undo (e.g.
`services/teams-service.ts:~601-620`) clears `frozen` and wakes the hibernated agents — i.e. it
reverses the FREEZE, not the fact that a message was once sent. `notifyAgent` is explicitly
"fire-and-forget — failures don't affect message delivery" (`lib/notification-service.ts:102`)
and is not itself a mutation with state to roll back (no file write, no registry change — it's a
tmux echo). R51's shape, as TRDD-0KMDJVON states it, requires a compensation for the pipeline's
OWN mutations under its own transaction; a best-effort side-channel notice that nothing reads back
is not one of those mutations. UNVERIFIED: the exact R51 clause text — not re-read from
GOVERNANCE-RULES.md in this pass (out of scope: the brief says quote it from the card, and the
card itself was not opened here — this file is a draft over `lib/team-registry.ts`, not the TRDD).
Deliberately fire-and-forget; no compensation drafted.

## TEST

Added to `tests/unit/team-registry-freeze-incomplete.test.ts` (style per the file's existing
`vi.mock` fixtures — `registry` Map for agents, `FAKE_HOME`/`FAKE_STATE` isolation already set up
at the top of the file):

```ts
vi.mock('@/lib/notification-service', () => ({
  notifyAgent: vi.fn(async () => ({ success: true, notified: true })),
}))
import { notifyAgent } from '@/lib/notification-service'

describe('freezeIncompleteTeam — COS notification (TRDD-0KMDJVON box 6)', () => {
  beforeEach(() => {
    vi.mocked(notifyAgent).mockClear()
  })

  it('notifies the COS once, naming every missing title, when the team freezes', async () => {
    // ...fixture: team with chiefOfStaffId set, missing 'architect' and 'integrator'
    await freezeIncompleteTeam(team.id)
    expect(notifyAgent).toHaveBeenCalledTimes(1)
    const call = vi.mocked(notifyAgent).mock.calls[0][0]
    expect(call.agentId).toBe(team.chiefOfStaffId)
    expect(call.subject).toContain('architect')
    expect(call.subject).toContain('integrator')
  })

  it('does not notify when the team is already complete', async () => {
    // ...fixture: all 5 R12_1_REQUIRED_TITLES present
    await freezeIncompleteTeam(team.id)
    expect(notifyAgent).not.toHaveBeenCalled()
  })

  it('does not notify when chiefOfStaffId is unset (Proposed change #6)', async () => {
    // ...fixture: incomplete team, team.chiefOfStaffId = undefined
    await freezeIncompleteTeam(team.id)
    expect(notifyAgent).not.toHaveBeenCalled()
  })
})
```

**Neuter**: delete the `if (team.chiefOfStaffId) { … await notifyAgent(…) … }` block (leave only
`return { frozen: true, hibernated }`). Reddens the first test
(`toHaveBeenCalledTimes(1)` → 0 calls). The other two stay green under this neuter (they assert
absence), so they alone would NOT catch the deletion — the first test is the one load-bearing
assertion; the other two guard against a *wrongly-unconditional* call.

## STALE-COMMENTS

- `lib/team-registry.ts:640-641` — "NOT YET WIRED into createNewTeam / ChangeTeam / DeleteAgent /
  ChangeTitle call sites (TRDD-0KMDJVON acceptance items 3/5)". STALE: all 4 call sites are wired
  (`services/teams-service.ts:522`; `services/element-management-service.ts:4398,7397,7558,9773`),
  landed in 3847007d, 299ae728, 9ef24a62 per the brief's pre-measured facts (not independently
  re-verified against git log in this pass — UNVERIFIED against the actual commit contents,
  taken from the brief's FACTS section).
- `lib/team-registry.ts:643-645` — "Also NOT implemented here: the COS notification (acceptance
  item 6) and the unfreeze-on-repair path (Proposed change #4)". Half-stale: the unfreeze path
  (`unfreezeTeamIfComplete`, `:694`) IS implemented (same file, below this docstring) — the
  docstring is describing itself inaccurately even before this draft. The COS-notification half
  was accurate until this draft; the draft above resolves it.
- `lib/team-registry.ts:687-692` — "the wake-guard change that consumes this flag is a follow-up
  pass". STALE per the brief's FACTS (9ef24a62 wired the wake-guard) — not independently
  re-verified in this pass (grep for the wake-guard call site was not run; out of the 5 files this
  brief scoped to read).
