# TRDD corpus structural sweep — 2026-07-10 (TRDD task #34)

> **RESOLVED 2026-07-10 04:24 — `5c81ca39`. TOTAL VIOLATIONS: 0.** All six true
> violations repaired. The cycle's hypothesis below was **CONFIRMED by reading both
> bodies**: ZFHY7UGU's own Open-questions section already calls the other "EHT
> TRDD-ANYCPRTX", and ANYCPRTX exists because the tools became deps. Six files
> touched, each gaining `derived: true` + `derived-kind:` (migrate-on-touch) —
> which matters, because `depth1`/`unclaimed`/`kindMismatch`/`parentMismatch` only
> run on a TRDD that declares itself derived. Seven already carried the flag; now
> thirteen. **Every check the repair relies on was falsified** against a broken
> copy (scanner root is now `process.argv[2]`): depth1, twoParents, cycles,
> parentMismatch, kindMismatch, falseComplete, blockedNotBlocked, danglingBlocker
> each fire on demand. `falseComplete` fires on precisely the new
> `ZFHY7UGU → ANYCPRTX` edge, so the repair created a live gate, not a label.
> Not exercised: `unclaimed`, `parentIsDerived`, `childMissing`,
> `childDerivedFalse`, `unknownBlocker` — the repair does not depend on them; task
> #38 (durable test) should cover them.
>
> One correction to the caution below: reopening a child of the **epic** does not
> trip `falseComplete`, because the epic is `blocked`, and the flock gate only runs
> on a terminal column. A blocked parent is not claiming completion.

Scanner: `trdd-scan.mjs` (scratchpad). Corpus: `design/{proposals,tasks,archived,refused}`
= 7 + 72 + 56 + 18 = **153 files**, of which **146 parse** with YAML frontmatter.

## Two scanner artifacts, ruled out before any "fix"

1. **The join key is the 8-char PREFIX, not the whole `trdd-id:`.** The corpus mixes
   v1 full-UUID ids (`903b7a20-bddf-4368-...`) with v2 8-char base36 ids, and every
   cross-reference cites the first 8 chars. A naive full-id match reported 16 phantom
   `childMissing` violations. After prefix matching: **0**.
2. **7 pre-frontmatter v0 TRDDs** carry a `**TRDD ID:**` body line and no YAML at all:
   `80557822`, `8e8be91a`, `b02f376b`, `c7a81642`, `d46b42e9`, `e5aae555`, `eac02238`
   (all in `design/tasks/`). Legacy, not violations. Not checked.

## TRUE violations: 6

### A. one-parent law — 2

| Child | Claimed by | Its own `parent-trdd:` |
|---|---|---|
| `280DF70U` | `SCLSRS6E:eht`, `229CJGYH:eht`, `41FJM8A8:eht`, `KJQZEYXW:eht`, `OOCL7ABZ:eht`, `TDFSELI1:eht` | `SCLSRS6E` |
| `GT0TAJFL` | `SCLSRS6E:npt`, `TDFSELI1:npt` | `SCLSRS6E` |

Both are the *shared dependency drawn as a derivation edge* mistake — the same one
caught on `WNZ72SFO` earlier today. A sibling's dependency belongs in `blocked-by:`,
never in `npt:`/`eht:` (which establish parenthood).

**Proposed repair:** the child's own `parent-trdd:` is authoritative and already says
`SCLSRS6E` in both cases. So `SCLSRS6E` keeps the claim; the five sibling `eht:`
entries and `TDFSELI1.npt` drop it.

**CAUTION — all seven files are `column: complete`.** Editing a terminal TRDD's body
is an anti-pattern; frontmatter *graph repair* is arguably different, but the gate it
would express (`blocked-by:`) is already satisfied — 280DF70U and GT0TAJFL are both
complete. So the repair removes stale edges and records the causal lineage in prose,
it does not add retroactive `blocked-by:` entries pointing at completed TRDDs (that
would itself trip the `danglingBlocker` check).

### B. cycle — 1 (reported twice, once from each end)

`ANYCPRTX.npt = [ZFHY7UGU]` and `ZFHY7UGU.eht = [ANYCPRTX]` — each claims the other as
its child. Both `column: complete`, both `parent-trdd: null`.

One edge must go. **Unverified hypothesis** (needs both TRDD bodies read before acting):
ANYCPRTX exists *because* ZFHY7UGU shipped a Claude-only tooling skill, which makes it
an **EHT of ZFHY7UGU** — so keep `ZFHY7UGU.eht`, clear `ANYCPRTX.npt`, and set
`ANYCPRTX.parent-trdd: TRDD-ZFHY7UGU` + `derived: true, derived-kind: eht`. Do NOT
apply this from CLAUDE.md alone; read both TRDDs first.

### C. blocked-column consistency — 2 — **FIXED this turn**

`K2WJH7RF` and `A6D93B9C` both sat at `column: planned` with `blocked-by: [YEE33F3A]`,
which is open (`planned`). Non-empty `blocked-by:` + non-terminal ⇒ `column: blocked`.
Both now `blocked` with `pre-block-column: planned`.

## Clean: 0 violations

`depth1` (no derived TRDD carries npt/eht) · `parentIsDerived` · `unclaimed` ·
`kindMismatch` · `parentMismatch` · `childMissing` · `childDerivedFalse` ·
`falseComplete` (no terminal TRDD has an open child) · `danglingBlocker` ·
`unknownBlocker`.

## Migration backlog — NOT violations (migrate-on-touch)

- **80 files carry the legacy `approval-tier:`**; only **8** carry
  `min-approval-requirement:`. Do not mass-rewrite — migrate when a file is touched.
- **18 claim-edges name a child with no `derived:` field** (the field postdates most of
  the corpus). Same policy. Distinct ids: `ZFHY7UGU`, `ANYCPRTX`, `41FJM8A8`,
  `TDFSELI1`, `OOCL7ABZ`, `229CJGYH`, `KJQZEYXW`, `GT0TAJFL`, `280DF70U`, `VT6SSI0T`,
  `QH6WD7XI`, `E6MD2FNX`.

## Recommendation — DONE `69f80f2a`

The scanner is the D4 watchdog's cheap, zero-LLM pre-filter, and it is now a durable
check: `lib/trdd-graph.ts` + `tests/unit/trdd-corpus-invariants.test.ts`, hard-failing
on all thirteen violation classes and silent on the migration backlog. 25 tests —
thirteen make a check fire, three drive the fs→YAML→node pipeline (an edgeless graph
satisfies every invariant), the rest assert the real corpus. Full suite: 155 files,
2427 passed. `scripts_dev/trdd-scan.mjs` is superseded by it.

**It found a shipped bug on the way.** `lib/trdd-store.ts` matched only the v2
filename shape, so ten v1 `TRDD-<uuid>-<slug>.md` files — three with live frontmatter
— were invisible to `findTrdd`, `searchTrdds`, `/api/trdd` and `aimaestro-trdd.sh`.
CLAUDE.md cites `TRDD-70a521d9` by name; `read 70a521d9` returned 404 for a file on
disk. Discovered only because this scanner counted 146 TRDDs where the shipped module
counted 143, and I checked the gap instead of reconciling to it. Fixed in `194434e1`
with the v1 shape, an exported `listTrddFiles` (one owner for "what is a TRDD file"),
and a read-only `status:` → `column:` mapping so a v1 child can never read as open.
