# ai-maestro#183 — `trddgrep edit` can now DELETE a blank line

- **Issue:** ai-maestro#183 — `trddgrep edit` cannot remove a line, so a blank line has no content to match and no verb can delete it.
- **Card:** `design/tasks/TRDD-20261020_182547+0200-A0RLQ2YR-trddgrep-edit-cannot-remove-a-line-so-a-blank-line-has-no-co.md` (TRDD-A0RLQ2YR, column `todo`, Tier-0 self-mandate).
- **Branch:** `governance-rules`. **NOT COMMITTED** — the main agent stages and commits by file name.
- **Date:** 2026-10-20.

## THE FIX — a COMPARAND, not an operation

`--expect-blank` names the OTHER comparand: the line at `--at-line N` must carry NO CONTENT.
Its predicate is `line.trim() === ''`, which matches ONLY a line with nothing on it — so the
staleness check keeps its teeth and blocks on every line that HAS content. With an EMPTY
`--replace` the line leaves the document ENTIRELY (the card is one line shorter), which is
what an empty `--replace` on the text path could never do: it emptied a non-blank line and
left it there.

The empty-`--expect` CAS-defeat guard is NOT weakened. The two comparands are distinguishable
at the guard's OWN level (inside `replaceAtLines`), not merely at the call site, and the empty
guard's refusal message is byte-for-byte unchanged.

## FILES CHANGED

| file | change |
|---|---|
| `lib/pillar/edit.ts` | `LineEdit.expectBlank?: boolean`; a guard branch (blank mode refuses a non-empty `expect`, and refuses a non-empty `replace` — it may only DELETE); PASS 1 uses the blank predicate; PASS 2 REBUILDS the document instead of splicing it, and hands the pre-write guard an index-ALIGNED `alignedNext` array; `StaleDocumentError` gains a `comparand: 'text' \| 'blank'` discriminator so the blank refusal says `expected to be BLANK` |
| `lib/pillar/cli.ts` | `parseEditFlags` parses the VALUELESS `--expect-blank` (binds to the current edit, must follow its `--at-line`, never opens an edit, never consumes the next token); `runPillarEdit` threads it through; the read-verb refusal names it; `printHelp` documents it |
| `scripts/trddgrep.mjs` | `--expect-blank` joins the verb-first `EDIT_FLAGS` set; both help texts document it |
| `tests/unit/trddgrep-edit-remove-blank-line.test.ts` | NEW — 12 tests, spawned through the REAL CLI |

## MEASURE FIRST (before anything was written)

1. The staleness check is SUBSTRING CONTAINMENT (`actual.includes(e.expect)`), not equality —
   so for a blank line the only matching comparand is `''`, and that is precisely what the
   CAS-defeat guard refuses. A whitespace comparand therefore cannot work through the text
   path at all, and the new comparand had to be a SEPARATE MODE with its OWN predicate,
   distinguishable at the guard's level.
2. NO existing verb removes a line: the only removal
   (`--expect <whole line> --replace "" --allow-empty-replace`) EMPTIES a non-blank line and
   leaves it there, and `trddgrep fix` has no MD012/whitespace rule (`lib/trdd-doctor.ts`
   holds none) — so a run of blank lines could be shortened only by FILLING blanks with
   content, never by removing them.
3. `parseEditFlags` lives in `lib/pillar/cli.ts` and `replaceAtLines` in `lib/pillar/edit.ts`
   (NOT both in edit.ts, as the brief assumed); the empty-`--expect` guard is in
   `replaceAtLines`.
4. `scripts/trddgrep.mjs` forwards every token to `parseEditFlags` and refuses only the
   leftovers — so the flag needed no new plumbing there beyond the `EDIT_FLAGS` set.

Full measurement record: `reports_dev/trdd-183-blank-line/measurements.md` (M1–M7).

## TWO HAZARDS THE FIX HAD TO HANDLE

**(a) The line-number shift.** A real deletion REMOVES a line, so every line after it moves
up by one — and the other edits of the same batch name lines in the CALLER'S ORIGINAL
numbering. PASS 2 therefore rebuilds the document from `prevLines` rather than splicing it
in place: every edit's target stays the caller's own coordinate, and `changedLines` reports
the lines the caller TARGETED, not the ones that moved.

**(b) The pre-write guard's index alignment.** The guard compares `prevLines[lineNo - 1]`
with `nextLines[lineNo - 1]` — the SAME index on both sides. Handing it the real
next-document would make a deletion compare the DELETED line against whatever moved into
its slot — a comparison between two unrelated lines, which is how a deletion could trip a
rule that was never violated. The guard is therefore handed `alignedNext`, whose indices
agree with `prevLines` by construction; a deleted line reads `''`, which carries no rule or
clause declaration — and a blank line can never BE a declaration, so a deletion cannot
remove one from the corpus.

## VERIFICATION

`bash scripts/with-node.sh npx vitest run tests/unit/trddgrep-edit-remove-blank-line.test.ts`
— **12/12 passing** (39 s; the suite spawns the real CLI, one process per case).

The sibling suites still pass: `[REDACTED]` + `pillar-edit-guard` + `pillar-lint` + the new
file — **4 files, 71 tests, 71 passing**.

`bash scripts/with-node.sh npx tsc --noEmit` — **exit 0**, no errors (mine or anyone's).
`bash scripts/with-node.sh npx eslint lib/pillar/edit.ts lib/pillar/cli.ts scripts/trddgrep.mjs tests/unit/trddgrep-edit-remove-blank-line.test.ts --quiet` — **exit 0**, clean.

### NEUTER CHECKS (each restored byte-identically; sha256 verified)

| neuter | what it disables | result |
|---|---|---|
| A | the BLANK predicate (`actual.trim() !== ''` → never blocks) | **4 of 12 RED** — the non-blank-line refusals |
| B | the empty-`--expect` guard (`e.expect === '' && false`) | **EXACTLY 1 RED** — the test that pins that refusal, whose message is asserted byte-for-byte |
| C | the original-numbering batch resolution (replaced with splice semantics) | **EXACTLY 1 RED** — the line-shift test |

`lib/pillar/edit.ts` sha256 after every restore: `f66c120b4c60d2651605745c4190735dad7fa50fe7dda209194baa00e97e104e`.

## THE CARD'S RE-CLASSIFICATION TRIGGER — WHICH CASE HOLDS

The card said: *"If the implementer's measurement shows the fix CANNOT be made without
relaxing the existing guard … then this card MUST be re-classified to `manager`."*

**THE EXPECTED CASE HOLDS: the fix does NOT touch the guard, so the card stays Tier-0 and
no MANAGER approval is required.** The empty-`--expect` guard's refusal is byte-for-byte
unchanged, its branch is still reached by exactly the same condition, and a whitespace-only
`--expect` still cannot match a blank line (both pinned by tests, both confirmed by neuter).
What the fix DID change, and the trigger is silent about, is the guard's SURROUNDING code:
the blank branch sits BESIDE the empty branch, and a blank edit with a non-empty `replace`
is refused there too — a NEW refusal, not a relaxation of an old one.

## NOTE FOR THE MAIN AGENT

- **NOTHING IS COMMITTED.** Stage by file name: `lib/pillar/edit.ts`, `lib/pillar/cli.ts`,
  `scripts/trddgrep.mjs`, `tests/unit/trddgrep-edit-remove-blank-line.test.ts`.
- `git stash@{0}` holds a REDUNDANT copy of the `lib/pillar/edit.ts` + `lib/pillar/cli.ts`
  changes (a leftover from a `git stash pop` that was refused mid-restore; the files were
  restored from my own snapshots and sha256-verified instead). Dropping it is destructive and
  was refused by `git_safety_guard.py`, so it was deliberately left for the main agent.
- `tests/unit/pillar-grep-cli.test.ts` has TWO PRE-EXISTING failures
  (`--min-severity error…` and `--rule STALE-COLUMN`) that assert on the LIVE corpus's
  validate findings. MEASURED to fail identically with my changes stashed — not mine.
- `lib/pillar/cli.ts` and `scripts/trddgrep.mjs` carry an unrelated IN-FLIGHT diff from
  another agent working in the same tree; my sites are far from theirs.
