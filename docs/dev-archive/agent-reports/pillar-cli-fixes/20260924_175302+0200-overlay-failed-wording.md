# Overlay wording fix — `failed` is not a terminal-column verdict

TRDD-MQE5D28T. Two overlay rule files claimed "marking a card `failed` ... is
MANAGER or USER, same as any other terminal-column verdict." That is false:
per the owner's 2026-09-24 rulings, `failed` in design/tasks/ is OPEN and
retryable, not terminal. The authority (MANAGER or USER) was correct; only
the justification clause was wrong.

## Files edited

1. `rules/aimaestro/aimaestro-trdd-approval.md` — subsection
   "`failed` stays open by default; archiving it is a definitive act":
   replaced "same as any other terminal-column verdict" with "unchanged by
   the 2026-09-24 rulings — `failed` is not a terminal column, so the card
   stays open."

2. `rules/aimaestro/aimaestro-manager-approval-defaults.md` — table row
   `| <any> → failed |`: replaced "same as any other terminal-column
   verdict" with "unchanged by the 2026-09-24 rulings — `failed` is not a
   terminal column."

## Verification

- `rg -n "terminal-column verdict" rules/aimaestro/` → no matches (exit 1).
- `rg -c "unchanged"` → 2 hits in aimaestro-trdd-approval.md, 1 hit in
  aimaestro-manager-approval-defaults.md.

No other content changed in either file.
