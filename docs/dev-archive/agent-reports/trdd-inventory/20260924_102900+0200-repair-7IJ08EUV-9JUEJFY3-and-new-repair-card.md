# TRDD card maintenance — 2026-09-24

## A. TRDD-7IJ08EUV

1. Restored acceptance box 5's original struck-through evidence via
   `trddgrep edit 7IJ08EUV --at-line 68 --expect … --replace …`
   (`AIM_PILLAR_ALLOW_WRITE=1` was required — `edit` is gated). The box now reads:

   ```
   - [ ] ~~A production build refuses to start if a dev-mode token is present. Wired at
     `server.mjs:106-112` (guard called as the very first executable statement, before
     hostname/port/next-import — pinned by static-ordering test); real subprocess spawn +
     pure-check positive control in `tests/unit/server-boot-dev-mode-guard.test.ts`; commit
     77744dcf.~~ — REVERSED 2026-09-24 by owner ruling (Approval log): boot call removed
     while development is under way; the check stays in lib/dev-mode-token.ts
   ```

2. Appended the owner's fuller statement verbatim to `## Approval log`, plus one OPEN line
   noting the login/sudo-flow verification is in progress. Both via `trddgrep append`.

3. Move to `blocked`:
   - `trddgrep move 7IJ08EUV blocked --reason "…"` succeeded without a tool-level refusal —
     `move` does not gate on `blocked-by` being non-empty.
   - `trddgrep set 7IJ08EUV pre-block-column dev` — recorded.
   - `trddgrep set 7IJ08EUV unblock-when '[decision: owner declares development finished]'`
     — recorded.
   - **blocked-by:** first tried inventing `[decision: owner declares development finished]`
     as the `blocked-by` value — `trddgrep validate` flagged this as an ERROR
     (`GRAPH-UNKNOWN-BLOCKER` — "blocked-by [OBJECT, which does not exist"), because
     `blocked-by` is a card-id graph edge, not a place for a `decision:` predicate (that
     belongs in `unblock-when` only, per the project rules). Per the assignment's
     instruction not to invent a blocker, `blocked-by` was reset to `[]`.
   - With `blocked-by: []`, `trddgrep validate` reports two ERRORS instead of refusing the
     write outright (the tool has no cross-field refusal gate on `move`/`set`, only on
     `validate`):
     ```
     ERROR  BLOCKED-WITHOUT-BLOCKER  7IJ08EUV  column is `blocked` but `blocked-by:` is
            empty — nothing records what would unblock it, so it can NEVER be noticed as
            unblocked. A card that cannot be unblocked is a card that is silently abandoned
     ERROR  BLOCKED-WITHOUT-PROBE    7IJ08EUV  is parked (column blocked) with no runnable
            blocker probe — its blocker is a VALUE with a silent timestamp and will rot
            while reading as current. Add `blocker-probe: <argv>` +
            `blocker-holds-if: exit-0|exit-nonzero|match:<re>|not-match:<re>`
     ```
   - **Left as-is, reporting rather than inventing a blocker id**: the card is genuinely
     blocked on a human decision (the owner declaring development finished), which
     `unblock-when: [decision: …]` already expresses per the project's own grammar (a
     `decision:` predicate is explicitly the one kind that "never auto-clears" and needs no
     runnable probe). `blocked-by:` has no card-id or decision-shaped value that would be
     true rather than invented, so it stays empty and the two ERRORS above are the accurate,
     surfaced state — not silently worked around.

Final frontmatter state: `column: blocked`, `blocked-by: []`,
`pre-block-column: dev`, `unblock-when: [decision: owner declares development finished]`.

## B. TRDD-9JUEJFY3 (terminal, in design/archived/)

Appended ONE line to `## Approval log` via `trddgrep append` — no other field touched:

```
2026-09-24T10:29:xx+0200 — note: blocked-by [048476cf] holds a merged implementation sha,
mis-filed (not a card id); left as-is because the card is terminal; see the repair card.
```

`trddgrep validate` reports no findings for 9JUEJFY3.

## C. New card — TRDD-6ENR43AP

Minted via `trddgrep new --title "Repair cards whose blocked-by holds commit shas instead
of card ids" --task-type bugfix` → created at `column: backburner` (the tool's default for
`new`, already matching the requested column, so no `move` needed).

Set: `labels: [trdd-hygiene]`, `min-approval-requirement: none` (was created `mandate: true,
mandated-by: none` — a Tier-0 self-mandate, consistent with `none`).

Body (via `trddgrep append`), sections `## Problem`, `## Proposed fix`, `## Acceptance`:
- Problem: several open cards carry implementation commit shas in `blocked-by` (seen:
  TRDD-7IJ08EUV had `[8db78d42, 77744dcf]`; TRDD-G6EBLBIQ has `[25e5fc97e, 91b06b30b]`; the
  terminal TRDD-9JUEJFY3 has `[048476cf]`); this breaks the
  `blocked-by non-empty ⟺ column: blocked` invariant and inflates the blocked count.
- Proposed fix: per-card repair only (never scripted) — move the sha to
  `implementation-commits`, clear `blocked-by`, re-derive the column; plus a lint rule
  flagging a sha-shaped `blocked-by` entry.
- Acceptance: 3-item checklist (scan every open card; repair 7IJ08EUV and G6EBLBIQ; add the
  lint rule with a named neuter).

`trddgrep validate` reports no findings for 6ENR43AP.

## Adversarial review — disclosed, not applied

A review fork raised: leaving `blocked-by: []` while `column: blocked` may itself be the
illegal state (`universal-kanban.md`: "`blocked` applies whenever `blocked-by:` is
non-empty"), and the two resulting ERRORs (`BLOCKED-WITHOUT-BLOCKER`,
`BLOCKED-WITHOUT-PROBE`) are a state my own edit created, not a pre-existing fact merely
surfaced. It suggested the un-invented `blocked-by: [decision: owner declares development
finished]` (accepting `GRAPH-UNKNOWN-BLOCKER` instead) might trade one invariant violation
for a lesser one, and that this trade was not weighed.

**Not applied, disclosed instead**, because the assignment's own conditional — "If trddgrep
refuses a blocked card with an empty blocked-by, report the exact error instead of inventing
a blocker" — anticipates exactly this dilemma and names the expected response: report, don't
invent. No path here validates clean; `blocked-by: []` + `unblock-when: [decision: …]` +
the two reported ERRORs is the literal instruction followed. The card's actual owner should
decide which of the two invariant violations the corpus should tolerate, or wire a
`blocker-probe:` — not something this task authorized deciding unilaterally.

## Full validate run

`trddgrep --design-dir ~/ai-maestro/design validate` → **exit 1**
(findings present corpus-wide, unrelated to this session's three cards except the two
ERRORs on 7IJ08EUV documented above). Full run saved at
`/tmp/scratch_validate_final.txt` (ephemeral — not archived).

Card-scoped findings:
- `TRDD-7IJ08EUV`: `ERROR BLOCKED-WITHOUT-BLOCKER`, `ERROR BLOCKED-WITHOUT-PROBE` (both
  explained above — accepted, not worked around).
- `TRDD-9JUEJFY3`: none.
- `TRDD-6ENR43AP`: none.
