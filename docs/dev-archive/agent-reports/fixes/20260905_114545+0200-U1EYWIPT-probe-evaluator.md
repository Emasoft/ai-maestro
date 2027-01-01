# TRDD-U1EYWIPT — declarative blocker-resolution evaluator (as shipped)

**Scope change applied mid-task (coordinator directive):** the original card text asked for
`blocker-probe:`/`blocker-holds-if:` to be EXECUTED (`sh -c` spawn). Before any exec code was
written, the coordinator ruled this out as arbitrary command execution off git-tracked,
agent-writable frontmatter (CI, janitor heartbeat, and any public-repo cloner would all run it).
The card was rewritten to a DECLARATIVE evaluator over `blocked-by:` only. **No exec/spawn code
was ever written or shipped** — this report describes the shipped design, not the abandoned one.

## Files touched

- `lib/trdd-doctor.ts` — new block inside `lintCorpus()`, lines 1078-1127 (see diff below).
- `tests/unit/trdd-doctor.test.ts` — 3 new tests, inserted after the existing
  `ORDER-STALE-BLOCK` test (around line 299 onward in the final file).

## Design (lib/trdd-doctor.ts:1078-1127)

Inside the existing per-card loop, after the pre-existing `blocker-probe`/`blocker-holds-if`
presence-and-grammar checks (unchanged — still lint-only, never executed):

- `c.column === 'blocked' && blockedBy.length > 0` scopes the new rule to exactly the cards that
  name a blocker card (cards parked only via `review-after:` / `hub-blocked` / `fleet-ask` carry
  no `blocked-by:` and are untouched, per the coordinator's directive).
- Each id in `blocked-by:` is resolved through the SAME `byId: Map<string, Card[]>` the
  NPT-ordering check (line ~1090) and the graph delegation already use — built from
  `loadCorpus()`, which walks **all four TRDD_ZONES** (`proposals/tasks/archived/refused`), keyed
  by `normalizeTrddRef` (case/prefix-insensitive). This is the `findTrdd`-equivalent lookup asked
  for; it is not a new/duplicate implementation.
- Any id that resolves to no card at all → **BLOCKER-UNRESOLVED** (WARN). Card stays blocked
  (fail-open) — no BLOCKER-RELEASED can fire in the same branch.
- If every resolved blocker's `column` is in `TERMINAL_DONE` (`complete | completed | published |
  live | superseded`) → **BLOCKER-RELEASED** (ERROR), message names each blocker as `id:column`
  and the restore target from `pre-block-column:` (or says none is recorded). **Never auto-moves**
  the card — the finding is advisory only, per the card text.
- If blockers resolve but at least one is still open (non-terminal) → no finding; the block
  genuinely holds.

## Zero execution — grep proof

```
$ grep -nE "\b(spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(" lib/trdd-doctor.ts
1440:    const out = execFileSync('git', ['log', '--reverse', '--format=%aI', '--', filePath], {
```

That is the **pre-existing, untouched** `gitFirstCommitDate()` helper (git log for the file's
first-commit date) — nothing to do with this change. Grep over the new hunk (lines 1078-1127)
alone: 0 matches for any exec/spawn call (the only hits in that range are two PROSE comment
mentions of "spawning"/"execution", not code).

## Overlap noted, not touched

`lib/trdd-graph.ts`'s existing `danglingBlocker`/`unknownBlocker` checks (surfaced by the doctor
as `GRAPH-DANGLING-BLOCKER` ERROR / `GRAPH-UNKNOWN-BLOCKER` ERROR) already fire **per-blocker**
(ANY single terminal or missing blocker), which is a different predicate than the new rules'
**ALL-blockers** semantics and lacks the restore-column detail. Both rule pairs now coexist on a
card with one terminal blocker among several (existing `GRAPH-DANGLING-BLOCKER` fires; new
`BLOCKER-RELEASED` does not, correctly, since the block still holds). This overlap is a design
decision for the coordinator to review — out of scope here (delegated file, not touched).

## Recorded neuter

Toggled `if (c.column === 'blocked' && blockedBy.length > 0)` → `if (false && c.column === ...)`
via the Edit tool (temporarily), ran the full doctor suite, restored via Edit tool. Exactly:

```
FAIL  BLOCKER-RELEASED — every blocked-by id resolves to a terminal-done column
FAIL  BLOCKER-UNRESOLVED — a blocked-by id resolving to no card in any zone stays blocked, fail-open
FAIL  THE GATE — the real corpus lints clean > design/ has zero ERROR-level findings   [PRE-EXISTING, UNRELATED — see below]
Tests  3 failed | 86 passed (89)
```

Restored (feature back on): `1 failed | 88 passed (89)` — the same pre-existing failure, my 2
new tests green, plus a 3rd new test (`BLOCKER-RELEASED does NOT fire while one blocker is still
open`) which is a negative control and correctly stays green under both states except when the
positive assertion inside it is reached — verified it passes in the enabled run.

## The pre-existing, unrelated failure (`THE GATE … zero ERROR-level findings`)

`errors.filter(e => PERMANENTLY_EXCLUDED_AS_P6MSMQ2I_REPRODUCTION.has(e.id)).toHaveLength(1)`
expects exactly one lingering CHECKLIST-style error on card `G6A54OYK`. A concurrent commit
already on this branch (`b2dd5269 docs(trdd): G6A54OYK and 39OPYXQ9 complete -> superseded in
place …`) flipped `G6A54OYK` to `column: superseded`, which removed that error. **Proven
unrelated to this change**: `git stash push -- lib/trdd-doctor.ts tests/unit/trdd-doctor.test.ts`
(reverting to HEAD, i.e. no BLOCKER-RELEASED/UNRESOLVED code and no new tests at all) then
running the doctor suite reproduces the IDENTICAL failure at the identical assertion. This is a
pre-existing test/corpus drift belonging to whoever owns that test's exclusion-set maintenance —
not fixed here per instructions (not my file/scope to repair, and not caused by my edit).

## tsc — before / after, with attribution

- Before edit: `bash scripts/with-node.sh npx tsc --noEmit` → exit 0, 0 lines.
- After edit: same command → exit 0, 0 lines.
- No red at any point; no attribution needed. (Confirmed the concurrent worker's
  `lib/trdd-store.ts` / `tests/unit/trdd-store.test.ts` changes were present throughout via `git
  status` and did not redden `tsc` either.)

## Live-corpus `trddgrep validate` (through the bare PATH `trddgrep`, which resolves to
`AIM_ROOT=~/ai-maestro` — this checkout)

```
$ trddgrep validate
exit=0
```

Full output (5 lines, all pre-existing `STALE-COLUMN`/`BODY-STATE-CLAIM` WARNs unrelated to this
change — ids 979DBDAA, 70A521D9, 7123D51A, EAC02238, EF0C6C0A):

```
WARN  STALE-COLUMN      979DBDAA  design/tasks/TRDD-20260621_203501+0200-979dbdaa-amp-session-identity-resolution.md          ...
WARN  BODY-STATE-CLAIM  70A521D9  design/archived/TRDD-70a521d9-...-remove-rag-memory.md                                        ...
WARN  BODY-STATE-CLAIM  7123D51A  design/archived/TRDD-7123d51a-...-subconscious-self-change-tracker.md                        ...
WARN  BODY-STATE-CLAIM  EAC02238  design/archived/TRDD-eac02238-...-ledger-per-op-audit.md                                     ...
WARN  BODY-STATE-CLAIM  EF0C6C0A  design/archived/TRDD-ef0c6c0a-...-r21-aio-compliance-audit.md                                ...
```

**Box 4 answer: `trddgrep validate` lists NO currently-releasable parked card** — zero
`BLOCKER-RELEASED` and zero `BLOCKER-UNRESOLVED` lines (`grep -c "BLOCKER-RELEASED\|BLOCKER-UNRESOLVED"` → `0`).

Manually enumerated every `column: blocked` card in `design/tasks/` with its `blocked-by:` to
cross-check the tool's silence (14 cards found, all with non-terminal blockers):

```
47A35BA2  blocked-by: [TRDD-0EJKEU2C, TRDD-ACA7013M, TRDD-GA53VW1Q]
F181A4AE  blocked-by: [TRDD-44RGLOO8]
JT3U4ZVM  blocked-by: [9Z2P2SDA]
8K68E16G  blocked-by: [F1SL03CK]
5CIL7A07  blocked-by: [Y8VPE3NS, U6AS2YWB, 8C1Z42GV]
KCRMSNL7  blocked-by: [TRDD-1GGQ4HWY, TRDD-9ZIF82HI, TRDD-CHN16JXZ]
SPS63XHA  blocked-by: [HW72YBZW]
T3FXA0Y0  blocked-by: [YU37A3M4]
U6AS2YWB  blocked-by: [3RIWC3FI]
IALQ43QP  blocked-by: [DPPYVLVH]
GY0LJV6S  blocked-by: [MVZTEKX4]
MN0Q1IA2  blocked-by: [DPPYVLVH]
17K0SHDQ  blocked-by: [U4N18CRY]
UAP7ZEJL  blocked-by: [D552QXOU]
```

None of these resolve entirely to terminal-done columns, matching the tool's silence.

## What could not be verified

- The `--no-probes` flag mentioned in the original prompt no longer applies — there is nothing to
  skip executing, since nothing executes. Not added.
- Did not investigate or fix the `G6A54OYK`/`PERMANENTLY_EXCLUDED_AS_P6MSMQ2I_REPRODUCTION`
  pre-existing failure — out of scope, reported above with proof of pre-existence.
- Did not touch `lib/trdd-store.ts` or `tests/unit/trdd-store.test.ts` (concurrent worker's
  files) — confirmed via `git status --short` throughout that only my two files show as modified
  by me (store files independently modified by the other worker, unrelated diffs, not read in
  detail here).
