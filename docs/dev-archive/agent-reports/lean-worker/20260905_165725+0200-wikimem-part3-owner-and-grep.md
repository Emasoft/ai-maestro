# Wikimem writes — Part 3 owner consolidation + grep resolution lesson

## Recall performed first
- `memgrep recall "extraKnownMarketplaces settings.json owner writer marketplace registration" .claude/project/memory`
  → top hit: `persistent-state-shaped-by-the-caller-oscillates.md` (already carries ATOM-M907-Z5QU
  documenting the multi-writer oscillation bug this fix resolves). Chosen as the owning page.
- `memgrep recall "grep resolves differently bash vs Bash tool alias ugrep gnubin" LOCAL PROJECT roots`
  → no existing page covers this subject (closest was `nul-byte-makes-a-file-invisible-to-grep`,
  a different symptom). Minted new LOCAL topic page `shell-tool-command-resolution`.

## Record 1 — PROJECT scope
- Page: `~/ai-maestro/.claude/project/memory/persistent-state-shaped-by-the-caller-oscillates.md`
- Verb: `memgrep new-mem-atom --page ... --keywords ... --desc ... --trdd TRDD-Y0XEEUXN`
- Atom id: **ATOM-17HX-5T02**
- `memgrep validate`: rc=0, `NONE`
- `memgrep lint`: 0 findings, none at/above ERROR

## Record 2 — LOCAL scope
- New topic page created: `memgrep new-mem-topic --tier component --scope local --name shell-tool-command-resolution --type reference`
  (took 3 attempts to satisfy the 15-distinct-phrase `--description` minimum)
  → `~/.claude/projects/-Users-USER-ai-maestro/memory/shell-tool-command-resolution.md`
- Verb: `memgrep new-mem-atom --page ... --keywords ... --desc ...` (no `--trdd`; origin stated in-body as a direct measurement)
- Atom id: **ATOM-U17Y-N6RB**
- Verb printed a WARN: atom body 1743 chars > 1500-char budget — written anyway per the verb's own guidance (janitor-memory-split will decompose later)
- `memgrep validate`: rc=0, `NONE`
- `memgrep lint`: 1 INFO finding (`atom-oversized`, expected/consistent with the WARN above), 0 at/above ERROR

## Verification
Both pages: `validate` rc=0 (`NONE`) and `lint` 0 ERROR-or-above findings (record 2 carries 1 benign INFO).
