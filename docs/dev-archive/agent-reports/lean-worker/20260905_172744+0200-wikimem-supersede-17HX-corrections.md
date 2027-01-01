# wikimem supersede — ATOM-17HX-5T02 (correction passes)

## Coordinator correction #1 (Part 3 does not remove the multi-writer CONDITION)

1. `memgrep update-mem-atom --atom ATOM-17HX-5T02 --lesson --supersedes --keywords "..." --base-sha256 <hash>`
   → new lesson **ATOM-NM77-XG7E** (`[^2]`, `supersedes: ATOM-17HX-5T02`), embedding the then-current
   (already-once-corrected) body verbatim as `SUPERSEDED BODY:`.
2. `memgrep update-mem-atom --atom ATOM-17HX-5T02 --base-sha256 <hash>` (no `--lesson`) rewrote the
   live body to the coordinator's exact wording: `3e40eaa8` fixed the VALUE; Part 3 (`4cabbee7`) gave
   the key ONE write path (does NOT decide the value; callers must still agree); "state shaped by the
   caller oscillates until the callers agree" — everything else in the body (owner mechanics, six
   writers, rule going forward, residue-closed paragraph) preserved unchanged.

## Coordinator correction #2 (re-verify only — arrived after the body already matched)

Re-read the live atom body: it already stated the corrected wording verbatim (written in step 2
above, before this second message arrived). No further body edit was needed.

Side-effect fix: step 2's body rewrite had dropped the inline `See also: [[marketplace-plugin-registration]]`
link that `reference-mem-atom` had appended to the PREVIOUS body revision (that previous body — link
included — was captured intact inside `[^2]`'s `SUPERSEDED BODY`, so nothing was lost, but the LIVE
page temporarily lost its outbound link, and `marketplace-plugin-registration.md`'s lint flagged
`link-one-sided`). Re-ran `memgrep reference-mem-atom --page … --atom ATOM-17HX-5T02 --to
marketplace-plugin-registration.md --base-sha256 <hash>` → `atom updated, to unchanged`, restoring the
bidirectional link. Re-lint confirms `link-one-sided` is gone from the target page.

## validate + lint (second pass, after both corrections)

### persistent-state-shaped-by-the-caller-oscillates.md
```
$ memgrep validate persistent-state-shaped-by-the-caller-oscillates.md
NONE  persistent-state-shaped-by-the-caller-oscillates.md

$ memgrep lint persistent-state-shaped-by-the-caller-oscillates.md
INFO :100 [atom-oversized] — atom body is 2271 chars (> 1500) — decompose it into smaller atoms (one fact each)
INFO :106 [lesson-uncited] — page-level lesson `[^1]:` — cite it from an atom if it should travel with one
INFO :107 [lesson-uncited] — page-level lesson `[^2]:` — cite it from an atom if it should travel with one
memgrep lint: 3 finding(s), none at or above ERROR
```

### marketplace-plugin-registration.md
```
$ memgrep validate marketplace-plugin-registration.md
NONE  marketplace-plugin-registration.md

$ memgrep lint marketplace-plugin-registration.md
memgrep lint: 0 finding(s), none at or above ERROR
```

## PROJECT needle grep (second pass)

`grep -c -e '/Users/' -e USER -e ugrep -e gnubin -e 'command -v'` → **0** on both files.

## Final live body (ATOM-17HX-5T02)

Opens: "The page's 09:44/09:46 directory→local incident was fixed by commit `3e40eaa8` (2026-09-05
10:07): … Part 3 (`4cabbee7`, the same day) then gave the key ONE write path — a single locked
read-modify-write with exact-prior undo — so competing writers can no longer interleave or corrupt
each other; it does NOT decide the VALUE (values pass through verbatim), so callers must still agree
on it, which is what `3e40eaa8` restored. The page's lesson stands: state shaped by the caller
oscillates until the callers agree." Then the unchanged owner-mechanics / six-writers / rule /
residue-closed paragraphs.

Superseded chain on ATOM-17HX-5T02: `[^1]` ATOM-WG37-8BCQ (residue + "fixed for good" opener wrong),
`[^2]` ATOM-NM77-XG7E (Part 3 does not fix the value, only the write path). Both old bodies preserved
verbatim as `SUPERSEDED BODY:` — nothing deleted.

## Notes for the coordinator

- No git commands run.
- Same 3 INFO-level lint findings as before (oversized atom + 2 uncited page-level lessons) — not
  ERROR, not addressed this pass (out of scope: the correction, not a decomposition).
