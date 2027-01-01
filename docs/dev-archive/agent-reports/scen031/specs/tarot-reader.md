# REQUIREMENTS — tarot-reader

CLI tool: draw tarot cards and render each card as ASCII / Unicode art.

## CLI
```
tarot-reader [OPTIONS]
```
- `-n/--count N` — draw N cards (default 1). Ignored if `--spread` given.
- `--spread {single,three,celtic-cross}` — named spread:
  - `single` = 1 card
  - `three` = 3 cards, positions: Past / Present / Future
  - `celtic-cross` = 10 cards, standard labeled positions.
- `--deck {major,full}` — `major` = 22 Major Arcana only; `full` = 78 (Major +
  56 Minor: Wands/Cups/Swords/Pentacles × Ace..10,Page,Knight,Queen,King).
  Default `full`.
- `--seed S` — integer seed for reproducible draws.
- `--no-reversed` — never draw reversed cards (default: each card 50% reversed).
- `--list` — print all card names in the selected deck and exit.

## Rendering
For each drawn card print a bordered card frame (Unicode box-drawing) containing:
the card number/name, a central glyph (Major Arcana → a representative
emoji/Unicode symbol; Minor → suit symbol ♠♥♦♣ style, e.g. Wands🔥 Cups💧
Swords⚔️ Pentacles🪙), the orientation (Upright / Reversed — reversed shows an
inverted marker), and a one-line keyword meaning (distinct upright vs reversed).
Spread positions are labeled above each card. Keep frames aligned; no nested
scrollbars — let lines be as wide as needed.

## Data
Full 78-card dataset embedded in `src/` (name + upright keywords + reversed
keywords + glyph per card). No external deps, no network.

## Tests (real, no mocks)
`--count N` draws N; `--seed` reproducible (same seed → same cards+orientation);
`--spread` sizes (single=1, three=3, celtic-cross=10); `--no-reversed` yields all
upright; deck sizes (major=22, full=78, no duplicates); `--list` output; every
card renders without error; reversed meaning differs from upright.
Every test function: one-line docstring describing intent.

## Packaging
`[project.scripts]` → `tarot-reader = "src.entrypoint:main"`. `dependencies = []`.
`README.md` with sample output. `CHANGELOG.md` Unreleased → Added.

## Acceptance
`make lint`, `make format-check`, `make typecheck`, `make test` green locally + CI.
