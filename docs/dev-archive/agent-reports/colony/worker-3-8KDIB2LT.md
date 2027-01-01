# TRDD-8KDIB2LT — close the last open acceptance box

## What I did
Read `lib/pillar/cli.ts` (the shared implementation behind both `scripts/prrdgrep.mjs` and
`scripts/specgrep.mjs`) and took the real subcommand set from its dispatch: `list` (default),
`show`, `lint`, `validate`, `edit`, plus `env`/`help`. Both scripts exist on disk (the card's
premise that they "do not exist yet" is stale — they landed under TRDD-Q3GZJI1X's aftermath).

Edited `docs/SCRIPT-LAYER.md` only:
- Added two rows to "The pillar CLIs" table, next to the existing `trddgrep`/`trdd:doctor`/
  `pillars:lint` rows, naming `prrdgrep` and `specgrep` each with their full subcommand list
  (`list`/`show`/`lint`/`validate`/`edit`/`env`), noting neither has a `yarn` wrapper in
  `package.json` yet (verified: only `trddgrep` is registered there — that's a separate open
  item in the card, not this box, and out of my write-scope anyway).
- Fixed the now-inaccurate "Three tools read the 3-pillars corpus..." lead-in to "These tools"
  since the table now lists five entries, not three.

`CLAUDE.md` was intentionally NOT edited — see judgement call below.

## Verification
No test or script in this repo checks `docs/SCRIPT-LAYER.md` content specifically (grepped
`tests/` and `package.json` for "SCRIPT-LAYER" — zero hits). The closest thing to a
"script-manifest" check is `scripts/build-script-manifest.mjs --check`, which validates
`.sh` CLI dispatch parity, unrelated to markdown docs. Ran it anyway per the acceptance
criterion's spirit:

```
bash scripts/with-node.sh node --import tsx scripts/build-script-manifest.mjs --check
```

Result: exit 1, reporting drift in `aimaestro-trdd.sh` (verbs/flags). This drift is
pre-existing and untouched by my change — confirmed via `git status --short`, which shows
only `docs/SCRIPT-LAYER.md` and two unrelated files (`app/page.tsx`,
`tmux-keychain-alarm*`) modified/added by other work in this tree; I did not touch
`scripts/aimaestro-trdd.sh`. So this check's result is unaffected by my edit.

## Judgement call: should CLAUDE.md also name prrdgrep/specgrep's subcommands?

**No — I did not add it, and I recommend against it.**

CLAUDE.md's own opening states it is "deliberately small" because it "rides the cached
prefix of every turn of every session," so its cost is `bytes × turns × sessions`, and
"editing it invalidates that prefix, re-billing the whole prompt." It already explicitly
delegates detail to the wiki, "loaded on demand by symptom instead of always," keeping
only "what you need before you can do anything at all."

CLAUDE.md already carries a one-line pointer to the pillar CLIs (line 100-102): the
`trddgrep` verb list plus the exit-code trichotomy and the `||` warning. That's the
budget the doctrine allows: enough to not misuse the trichotomy, not a full subcommand
inventory for three CLIs. Naming `prrdgrep`'s and `specgrep`'s full verb sets there would
duplicate what `docs/SCRIPT-LAYER.md` now states in full, permanently inflating every
turn's cached prefix for detail that's only needed when someone is actually about to use
one of those two tools — which the doctrine says belongs in the wiki, recalled by symptom
(there's already a wiki entry, `pillar-tooling-scale-and-index`, and a `three-pillars-
conformance-spec` entry in the topic index at the bottom of CLAUDE.md for exactly this).

If the ruling goes the other way, the minimal compliant edit is one short clause appended
to the existing line 100 sentence (e.g. "· `prrdgrep`/`specgrep` (`list`/`show`/`lint`/
`validate`/`edit`/`env`) over PRRD/SPEC") — not a new subsection — to keep the doctrine's
"tight pointer" shape the card's own already-ticked box (line 170-175) describes CLAUDE.md
as having.
