# ai-maestro#183 — MEASUREMENTS (before any edit)

## M1 — the staleness check compares SUBSTRING containment, not equality
`lib/pillar/edit.ts` PASS 1:
```ts
const actual = lines[e.line - 1]
if (actual === undefined || !actual.includes(e.expect)) throw new StaleDocumentError(...)
```
For a BLANK line `actual === ''`, the ONLY `expect` that satisfies `''.includes(expect)`
is `expect === ''` — which is exactly the comparand the CAS-defeat guard refuses.
=> A blank line has NO comparand the TEXT mode can carry. The fix MUST add a second
mode with its OWN predicate, not a whitespace comparand smuggled through the text path.
=> The blank comparand must be DISTINGUISHABLE FROM THE EMPTY ONE AT THE GUARD'S LEVEL
   (inside `replaceAtLines`), not merely at the call site.

## M2 — the empty-`--expect` guard lives in `lib/pillar/edit.ts::replaceAtLines`
Exact message (must not change):
`replaceAtLines: the expected text at line ${e.line} is empty. An empty X matches every
line, so the staleness check could never block and the replacement would be blindly
prepended to whatever that line now holds. Pass the text you actually read.`
`parseEditFlags` (lib/pillar/cli.ts) does NOT reject an empty expect; it only requires
`--expect` to be PRESENT. The refusal happens in `replaceAtLines`.

## M3 — no verb removes a line
- `scripts/trddgrep.mjs` verbs: why, unblocks, roots, next, show, board, doctor/lint/
  validate, index-verify, edit, new, set, append, check-box, move, archive, env, help.
  No remove / delete-line verb.
- `lib/trdd-doctor.ts` autofixable rules: none is a whitespace/blank rule
  (grep MD012 / multiple-blanks / blank => no hit). MD012 is markdownlint's rule,
  not a trddgrep finding, so `trddgrep fix` has no path to it.
  CONFIRMED: the issue's claim is true.
- The EXISTING way to "remove" a line is `--expect "<whole line>" --replace ""`, which
  EMPTIES the line but LEAVES it (and needs `--allow-empty-replace`). So a run of blanks
  can be shortened only by filling blanks with content, never by removing them.

## M4 — the `edit` write path is shared, so ONE implementation reaches all three tools
`trddgrep edit` (scripts/trddgrep.mjs:1103) calls `parseEditFlags` + `runPillarEdit`
from `lib/pillar/cli.ts` — the same core prrdgrep/specgrep use. So a new comparand flag
parsed in `parseEditFlags` reaches all three tools with ONE implementation, and
`scripts/trddgrep.mjs` needs NO change: it forwards every token to `parseEditFlags` and
refuses only the leftovers. (The task listed `parseEditFlags` as living in edit.ts; it
actually lives in `lib/pillar/cli.ts` — that file is in flight by another agent, so the
edit there is kept to the two smallest possible spots and fastedit's stat guard is
relied on to detect a concurrent write.)

## M5 — the pre-write guard reasons about prev/next BY LINE INDEX
`lib/pillar/edit-guard.ts::pillarPreWriteCheck` compares `prevLines[lineNo-1]` with
`nextLines[lineNo-1]` for each `changedLines` entry. A line REMOVAL shifts every line
below it. Measured that this is SAFE for the blank case: a removed line is BLANK, so it
carries no declaration id, and every per-line rule in the guard is keyed on a
declaration id being present on BOTH sides (PRRD) or on the PREVIOUS id (SPEC). A blank
previous line therefore produces no false violation. The TRDD path compares
FRONTMATTER only, which a body deletion cannot change. The archived path refuses a
blank-line edit outright (it is not a pipeline-state claim), which is the CORRECT
outcome for a frozen card.

## M6 — the write gate already covers `edit`
`lib/pillar/write-gate.ts`: WRITE_VERBS.trddgrep includes 'edit'. No change needed. The
new comparand adds no new VERB, so the gate needs no change either.

## M7 — the deletion must be opt-in twice
`lib/pillar/cli.ts::runPillarEdit` already refuses an empty `--replace` unless that
edit carries `--allow-empty-replace`. A blank-line REMOVAL is an empty replace, so it
inherits that opt-in for free — the caller must say twice that the removal is intended.
