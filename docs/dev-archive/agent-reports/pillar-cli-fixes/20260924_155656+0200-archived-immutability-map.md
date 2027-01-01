# Archived-immutability research map

Branch: fix/pillar-cli-issues-165-167. Read-only research; the only write made was
appending the owner's two verbatim rulings (2026-09-24, session 2) to
`design/tasks/TRDD-20260924_142113+0200-MQE5D28T-...md` under a new
`## Owner rulings — 2026-09-24 (session 2)` heading, via `trddgrep append --create`.

## Q1 — the "3-stage life" frontmatter field

**Does not exist yet, anywhere.** Grepped `lib/trdd-vocabulary.ts`, `lib/trdd-store.ts`,
`lib/trdd-doctor.ts`, all of `lib/`, `scripts/`, `app/`, and `specgrep "life-stage"` /
`"three stages"` / `"3 life-stages"` — zero hits.

What exists today is a **folder-derived, code-only** `TrddZone` type, not a frontmatter
field: `lib/pillar/kinds.ts:118-119`

```
export type TrddZone = 'proposals' | 'tasks' | 'archived' | 'refused'
export const TRDD_ZONES: readonly TrddZone[] = ['proposals', 'tasks', 'archived', 'refused']
```

— **4 values, not 3.** `refused` is a distinct terminal zone alongside `archived` (see Q5).
`zone` is computed by `parseTrddFile`/`listTrddFiles` from **which folder the file
physically sits in** (`lib/trdd-store.ts:176-190`); it is never read from or written to
frontmatter. `trddgrep --porcelain`'s zone column is this same computed value, not a field.
There is no field in any TRDD card today that records "proposed / tasked / archived" — the
owner's mention of "maybe `status`? or `life-stage`?" is uninstantiated; `status:` (per
`lib/trdd-vocabulary.ts:144-153`, USER ruling 2026-07-30) already carries an unrelated
different aspect (e.g. `status: normative` in specs) and must not be repurposed for this.

## Q2 — mutations of a card already in `design/archived/` or `design/refused/`

The one shared predicate is `isDefinitiveCard(column, zone)` in
`lib/trdd-vocabulary.ts:90-92`: true when `column` is in `DEFINITIVE_COLUMNS`
(`complete, completed, superseded, published, live, cancelled, refused`) **or** `zone ===
'archived' || zone === 'refused'`. This predicate is only 4 days old (owner ruling
2026-09-24, per its own docstring) and is not consistently threaded through every writer:

| Write path | Guarded by `isDefinitiveCard`? | Result on an archived/refused card |
|---|---|---|
| `editTrdd` (PATCH `/api/trdd/[id]`, `trddgrep edit`) → `validateTrddFieldEdits` in `lib/trdd-edit-guard.ts:117-133` | **Yes** | Refuses every field except `updated`/`superseded-by` |
| `setTrddField` (`trddgrep set`) `lib/trdd-store.ts:538-593` | **Indirectly** — calls `introducedViolations` (line 583-587) which itself calls the same guard/gate logic (`candidateFrontmatter` + zone) | Refuses `column:` outright always (line 548-554); other fields go through the same gate as edit |
| `appendTrddSection` (`trddgrep append`) `lib/trdd-store.ts:641-660` (offsets in the file printed above; see "isApprovalLog" check) | **Yes, for NEW sections only** | Refuses creating any new `## heading` except `## Approval log` (append-only, exempt); appending to an **existing** heading is not re-checked against the freeze at all — only the "create a new section" branch is gated |
| `checkTrddBox` (`trddgrep check-box`) `lib/trdd-store.ts:1135-1164` | **No — no `isDefinitiveCard` call at all** | **Gap found**: ticking/unticking an acceptance box on an archived or refused card succeeds unconditionally. Confirmed at every layer: the CLI dispatch (`scripts/trddgrep.mjs:1254-1269`) calls `checkTrddBox` directly with no pre-check, and `lib/pillar/write-gate.ts:68` documents that `check-box` (along with `new set append move`) is **not gated** by the separate `AIM_PILLAR_ALLOW_WRITE` mechanism either — that mechanism is orthogonal and does not stand in for the freeze |
| `archiveTrdd` in-place `archived → superseded` branch, `lib/trdd-store.ts:1192-1243` | Special-cased explicitly (IND base step 12's one permitted terminal-to-terminal edit) — requires `complete`/`completed` source column, `--superseded-by`, `--reason`; refuses `published`/`live`/`failed` as "release-pipeline statements, NON-EXEMPT" | Only this one column rewrite is legal on an already-archived card |
| `promoteTrdd`/`refuseTrdd`/`advanceColumn` | N/A — each requires the card to be in `proposals`/`proposals`/`tasks` respectively; a card in `archived`/`refused` fails that zone check before reaching any freeze logic | Refused with "TRDD not found"-style zone errors, not the freeze message |
| `fixCorpus` (`trddgrep fix`, `--fix`) `lib/trdd-doctor.ts:1646-2035` | **Partial and inconsistent** — see below | Multiple repairs can mutate an archived/refused card today |
| `lib/trdd-watchdog.ts` | **N/A — never touches these zones** | `WATCHDOG_ZONES = ['tasks', 'proposals']` (line 237); `archived`/`refused` are excluded from the watchdog's own repair scope entirely (they are only read into the cross-zone `supersededByMap` at line 260-266, never written) |

### `fixCorpus` in detail (the biggest gap)

Only **two** of its repairs check anything zone/column-related, and both use the
**wrong/narrower** predicate (`TERMINAL_DONE`, not `isDefinitiveCard`):

- `dateFieldRepairable(field, column)` at `lib/trdd-doctor.ts:388-399`: `return field ===
  'updated' || !TERMINAL_DONE.includes(column)`. `TERMINAL_DONE` (`lib/trdd-vocabulary.ts:41-47`)
  is `{complete, completed, published, live, superseded}` — it **excludes `cancelled` and
  `refused`**. So a card sitting in `archived/` with `column: cancelled`, or in `refused/`
  with `column: refused`, is NOT "frozen" by this check, and an off-format datetime field
  other than `updated` on such a card **will be rewritten**.
- The body-state-claim-line removal at `lib/trdd-doctor.ts:1957-1978`: `const frozen =
  TERMINAL_DONE.includes(c.column)` — same gap (misses `cancelled`/`refused`).

Three repairs in the same function run with **no zone/frozen check whatsoever**:
- Missing-`column:` insertion, `lib/trdd-doctor.ts:1881-1910` (fires whenever `!c.column`,
  regardless of zone).
- `trdd-id` uppercase normalization, `lib/trdd-doctor.ts:1912-1918`.
- `title:` lifted from the H1, `lib/trdd-doctor.ts:1920-1937`.

None of these three consult `c.zone` or `isDefinitiveCard` at all — they run purely off
`c.parseError`/`opts.selector`/`opts.neighbourhoodOf`, none of which encode the freeze. A
`--fix` run today can therefore rewrite `trdd-id:`, `title:`, or insert a `column:` on a
card physically sitting in `design/archived/` or `design/refused/`, in direct tension with
"the archived cards are like corpses ... photographed forever in the state it was when it
was archived" — even though every one of these particular repairs is individually harmless
in the cases observed so far (no live corpus card currently triggers them in the frozen
zones), the code path exists and is unguarded.

The `ZONE-MISMATCH` lint rule itself (`lib/trdd-doctor.ts:962-971`, using
`expectedZone` from `lib/trdd-vocabulary.ts:199-212`) is explicitly `autofixable: false` —
`fix` never moves a file's zone. But `expectedZone` does not yet special-case `failed` in
`archived/` at all (see Q4) — an archived `failed` card, which the owner ruling explicitly
wants to allow, will fire `ZONE-MISMATCH` under today's code, because `expectedZone('failed',
...)` falls through to `WORKING_COLUMNS.includes('failed') → 'tasks'`, never `'archived'`.

## Q3 — un-archive paths

**None found, at any layer.** Enumerated every write verb:
- `promoteTrdd` requires `trdd.zone === 'proposals'` (`lib/trdd-store.ts:279-281`).
- `refuseTrdd` requires `trdd.zone === 'proposals'` (`lib/trdd-store.ts:328-330`).
- `advanceColumn` requires `trdd.zone === 'tasks'` (`lib/trdd-store.ts:381-383`).
- `archiveTrdd` refuses outright when `trdd.zone === 'archived' || trdd.zone === 'refused'`
  except the one in-place `archived → superseded` column-only rewrite that never changes
  zone (`lib/trdd-store.ts:1192-1246`).
- `trddgrep move` (`scripts/trddgrep.mjs:1290` onward) dispatches to exactly these four
  store functions based on the target column's `expectedZone` — it has no fifth path.
- `fixCorpus`'s `ZONE-MISMATCH` repair is `autofixable: false` (never auto-`git mv`s).
- No CLI verb, server route, or doctor repair calls `moveZone(..., 'proposals')` or
  `moveZone(..., 'tasks')` with a source `trdd.zone` of `archived`/`refused` anywhere in
  the codebase (grepped every call site of `moveZone`: only inside `promoteTrdd`,
  `refuseTrdd`, `advanceColumn`'s comment (it never calls `moveZone`), and `archiveTrdd`).

So the owner's "no option in the trddgrep tool must exist to un-archive a trdd" is already
true of the current code — there is no existing capability to walk back, only a gap in
*write protection* on the fields of an already-archived card (Q2).

## Q4 — does archiving rewrite `column:`, and which columns can it write

**`archiveTrdd` always overwrites `column:` to `opts.state`** — `lib/trdd-store.ts:1310`:
`const edits: Array<[string, string]> = [['column', opts.state], ...]`. It does **not**
preserve the pre-archive column. `opts.state` is typed `ArchiveState = 'complete' |
'completed' | 'cancelled' | 'superseded' | 'published' | 'live'` (`lib/trdd-store.ts:506`)
— **`failed` is not a legal `ArchiveState` today**, so there is currently no way to archive a
card while recording that it was `failed` (the exact "preserve failed on archive" case the
new ruling asks for is not implemented). The HTTP route further narrows this to just three:
`ARCHIVE_STATES = ['completed', 'cancelled', 'superseded']` (`app/api/trdd/[id]/archive/
route.ts:8`; matches `ARCHIVABLE_STATES` in `lib/trdd-authz.ts:39`) — `published`/`live` are
store-level legal states but not reachable through the HTTP archive route at all (only
reachable, if ever, via `trddgrep move <id> published` etc., which routes through
`advanceColumn`, which itself refuses because `expectedZone('published', ...) !== 'tasks'`
— so in practice `published`/`live` archival is currently **unreachable through any verb**).

`expectedZone` (`lib/trdd-vocabulary.ts:199-212`) is the arbiter of which `column:` values
belong in `archived/`: `completed, cancelled, superseded, published, live`, plus `complete`
conditionally (`archived` only when `release-via` is `none`/absent — line 206-209). `failed`
is never included (falls through to `WORKING_COLUMNS → 'tasks'`, line 210-211).

## Q5 — `refused/` vs the owner's 3 stages

`refused/` is a **separate, 4th zone**, not folded into "archived" anywhere in code or
specs. `specgrep show 3P-ZON-04` ("refusal-is-terminal-but-not-archival", MUST — the tool
truncates the clause body after "a refused proposal moves to..."; the id/title alone already
states the rule: refusal is terminal but explicitly **not** archival). `specgrep show
3P-ZON-05` ("archive-eligible-set") and `3P-ZON-06` ("failed-is-open") likewise truncate
past their opening clause under `specgrep show`/`specgrep "<pattern>"` — this appears to be
a display limit in the `specgrep` tool itself, not a corpus gap (both ids resolve and both
one-line titles are legible). `isDefinitiveCard` (Q1/Q2) treats `zone === 'refused'` as
definitive on the same footing as `zone === 'archived'` — i.e. in code, `refused` is
**already terminal/frozen** exactly like `archived`, even though it is a structurally
distinct folder from `archived/` and the owner's new ruling (recorded above) explicitly
says a refused proposal "does not become archived. it remains in the proposals[sic, refused]
and can be edited and improved and proposed again" — this directly **contradicts** today's
freeze, which currently allows only `updated`/`superseded-by` on anything in `refused/`,
and there is no verb (per Q3) that could move it back to `proposals/` for a re-propose even
if editing were re-opened.

## Q6 — who may move a proposal to `refused/`, and who may archive a proposal (orchestrator follow-up)

**Refuse path** (`design/proposals/` → `design/refused/`): `POST /api/trdd/[id]/refuse`
(`app/api/trdd/[id]/refuse/route.ts:49-55`) calls `refuseTrdd`. Authorization is
`lib/authorization.ts` case `'refuse'` (lines 497-511): **any agent whose title's
`agentAuthority` rung is ≥ the card's `min-approval-requirement` rung may refuse it — no
author/owner check at all**, and the code comment explicitly says self-refusal ("refusing
your own proposal is a withdrawal") is deliberately allowed. So today ANY sufficiently
senior agent — MANAGER, or any title meeting the tier, not just MANAGER/COS — can move
someone else's proposal to `refused/`. There is no carve-out matching "the manager and the
cos never archive a proposal" for the *refuse* verb (the owner's new ruling only addresses
*archive*, not *refuse*, so refuse's current behaviour may or may not need to change —
flagged for the human to decide, not assumed).

**Archive path** — this is where the direct contradiction is. `app/api/trdd/[id]/archive/
route.ts:9-14` (docstring): *"git-mv's the file (from proposals/ or tasks/) → design/
archived/"* — **confirmed in code that `archiveTrdd` accepts a card in EITHER
`proposals/` or `tasks/` zone** (`lib/trdd-store.ts`: the only zone refusal is `if
(trdd.zone === 'archived' || trdd.zone === 'refused') → already terminal`, line 1244-1246;
there is no requirement that `trdd.zone === 'tasks'`). So archiving a still-*proposed* card
directly (skipping `refused/` entirely) is already a legal, reachable code path today.

Authorization for `archive` is `lib/authorization.ts` case `'archive'` (lines 517-524):

```
case 'archive': {
  if (title === 'manager') return { allowed: true }
  const isOwner =
    (trdd.assigneeAgentId && trdd.assigneeAgentId === auth.agentId) ||
    (trdd.createdByAgentId && trdd.createdByAgentId === auth.agentId)
  if (isOwner) return { allowed: true }
  return { allowed: false, reason: 'Only the TRDD owner or MANAGER can archive a TRDD' }
}
```

Findings against the new ruling ("a MANAGER or a COS cannot archive a TRDD in the proposed
stage. Only the author can"):

1. **`title === 'manager' → allowed: true` is unconditional** — it does not check the
   card's zone at all, so a MANAGER can archive a card still in `design/proposals/`
   (a "proposed" card) exactly as freely as one in `design/tasks/`. This is the direct
   contradiction the orchestrator's question names.
2. **COS is not mentioned in this switch at all.** `title === 'chief-of-staff'` falls
   through to the `isOwner` check only — so today a COS can archive a proposal only if it
   happens to be the card's `assignee` or `created-by`, which is incidental, not a
   deliberate policy either way; there is no explicit COS carve-out to remove because none
   exists (the comment "the manager and the cos never archive a proposal" implies a
   symmetry with MANAGER that the code does not currently have for COS — COS is simply
   unprivileged here, same as any other non-owner title).
3. **`isOwner` matches `assigneeAgentId` OR `createdByAgentId`**, not "author"
   (`created-by`) alone. The new ruling says "only the author can" — under today's code, a
   card's *assignee* (who may not be its author) is also treated as an owner able to
   archive it. This is broader than "author-only" and would need narrowing if the ruling is
   implemented literally.
4. **No zone-conditional branch exists anywhere in this switch** — there is no `if (trdd.zone
   === 'proposals') { require author }` special case at all; the same `archive` rule applies
   uniformly whether the card is a proposal or an open task. Implementing the ruling requires
   adding exactly that zone-conditional branch (author-only when zone is `proposals`; current
   owner-or-MANAGER rule presumably still fine for `tasks`, per the existing "archived cards
   ... only a MANAGER or CHIEF-OF-STAFF ... decision" framing already recorded in
   `TRDD-MQE5D28T`'s first ruling set for the `failed`-in-`tasks` → `archived` case).

`expectedZone`/`isDefinitiveCard`/the specs treat `design/refused/` as terminal (Q5) but say
nothing about `design/proposals/` being author-locked for archival — no code path or spec
clause currently expresses "a proposal may only be archived by its author" at all; this is a
wholly new constraint introduced by the second 2026-09-24 ruling.
