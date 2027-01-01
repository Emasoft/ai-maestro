# Review fixups report: cards D4F0E2S4 and 7KY62GNB

Source spec: /private/tmp/claude-501/-Users-USER-ai-maestro/b7ba3a26-1875-4e59-b1c2-6d7a1c3e0c44/scratchpad/spec-review-fixups.md

Status: all eight spec items applied through trddgrep (exit 0 each). Nothing committed, pushed or staged.

## Writes performed

| Card | Spec item | Verb | Line | Result |
|---|---|---|---|---|
| D4F0E2S4 | 1 | edit (batch, line 28) | 28 | watchdog line refs 311,337,374 changed to 312,338,375 |
| D4F0E2S4 | 2 | edit (batch, line 30) | 30 | Census bullet replaced by spec text |
| D4F0E2S4 | 3 | append "## Problem" | end of Problem (after census) | Not-a-regression bullet added |
| D4F0E2S4 | 4 | append "## Question" | end of Question (after item 3) | line "4. Do the two words mean different things?" added |
| D4F0E2S4 | 5 | edit (batch, line 42) | 42 | invariant acceptance box replaced by spec text |
| D4F0E2S4 | 6 | edit (batch, line 43) | 43 | non-canonical-value box replaced by spec text |
| 7KY62GNB | 7 | edit (line 32) | 32 | OUTSIDE THE FLOCK bullet replaced by spec text |

The four D4F0E2S4 edits ran as one all-or-nothing batch before the two appends, so the line numbers used were the originals. Every --expect matched on the first try; no adaptation was needed.

## Diff lines for the two cards (git diff -- design/tasks/, filtered to changed lines)

- D4F0E2S4, watchdog bullet: "-" old line 28 / "+" new line 28 (the text now reads lib/trdd-watchdog.ts:312,338,375)
- D4F0E2S4, census: "- Census, command: ... design/<zone>/*.md ... Results on 2026-10-22: tasks plus proposals have 103 none and 19 self, not counting this card (this card carries none, so 104 with it). archived has 51 none and 149 self."
- D4F0E2S4, added bullet: "+- Not a regression in the tool: git log -G mandated-by -- lib/trdd-create.ts shows one commit, 744cc3315 (2026-08-20, server-side minting) ..."
- D4F0E2S4, added question: "+4. Do the two words mean different things? self says the sender is the receiver; none names a rank. If mandated-by names the author's title, none is coherent and only the rule prose is wrong."
- D4F0E2S4, acceptance box 3: "+- [ ] Invariant check tested on both spellings, with a recorded neuter run: removing the self-to-none ternary turns the self test red and leaves the none test green."
- D4F0E2S4, acceptance box 4: "+- [ ] Decide what happens to active cards with the non-canonical spelling (migrate them on next touch, or leave them), and state that archived cards stay as written because they are frozen."
- 7KY62GNB, line 32: "-" old OUTSIDE THE FLOCK bullet / "+" new bullet (now begins "0JEX8XKF was listed in eht: in error, as a duplicate of TRDD-VM3ZHVO5" and ends "re-measure VM3ZHVO5's pins.")

Per-needle grep of the diff, each found once: 312,338,375; design/<zone>/*.md; Results on 2026-10-22; Not a regression in the tool; "4. Do the two words"; removing the self-to-none ternary; Decide what happens to active cards; When Step 8 re-points; was listed in eht: in error.

The diff also contains changed lines from other cards that this task did not write (for example a "PROBE REPLACED" line and a "MEASURED ROUTE" line). Those were already unstaged in the working tree when the session started and were not touched.

## Structure read-back (D4F0E2S4, tldr, lines 24-50)

The Problem section ends with the census bullet and then the new "Not a regression" bullet. The Question section now has items 1 to 4. The Acceptance section has the four boxes, with the new text on boxes 3 and 4. Approval log is unchanged.

## Validate

Command: AIM_PILLAR_ALLOW_WRITE=0 trddgrep --design-dir ~/ai-maestro/design validate (read-only verb; the variable was set to 0 and has no effect on it).
- Exit code: 1 (findings exist in the corpus; these predate this task).
- Total TAB finding rows across the corpus: 107.
- Rows naming D4F0E2S4: 0.
- Rows naming 7KY62GNB: 0.

The spec check therefore passes: findings naming either card are 0.

## Not done / not verified

- Nothing committed, pushed or staged (per spec).
- The corpus-wide validate exit of 1 is not caused by these edits. I did not inspect the 107 rows beyond counting the two card ids.
- The text of the new acceptance boxes and the new Question item was written as the spec dictates. Whether the content is correct is the spec author's decision, not checked here.
