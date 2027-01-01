---
date: 2026-10-06
author: main-agent@ai-maestro
purpose: TRDD cards minted for five uncovered Emasoft/ai-maestro issues; do not commit (orchestrator stages)
---

# Issues triage — TRDD cards minted 2026-10-06

Corpus: ~/ai-maestro/design (standalone mode). All five minted via `trddgrep --design-dir ... new`, all landed in design/tasks/ at column backburner, zone=tasks. Not committed — orchestrator stages and commits.

## Issue → TRDD id

| Issue | trdd-id | File (design/tasks/) | task-type |
|---|---|---|---|
| #171 | SZZTVPJF | TRDD-20261006_170145+0200-SZZTVPJF-trddgrep-set-title-keeps-the-old-slug-in-the-card-file-name.md | bugfix |
| #170 | 2KSHY3TO | TRDD-20261006_170159+0200-2KSHY3TO-no-trddgrep-verb-repairs-a-format-defect-on-an-archived-card.md | bugfix |
| #162 | Z96M8H7D | TRDD-20261006_170737+0200-Z96M8H7D-ship-the-pillar-cli-usage-rules-in-repo-versioned-with-the-t.md | docs |
| #158 | W029KGVC | TRDD-20261006_170750+0200-W029KGVC-unblock-when-carry-back-into-trdd-2upk4xzg-two-semantics-fix.md | bugfix |
| #150 | JATF9GE4 | TRDD-20261006_170806+0200-JATF9GE4-populate-plugin-and-cli-directories-via-staging-dir-plus-ato.md | security |

Each body cites its issue as `Emasoft/ai-maestro issue #<n>` and carries the external-ref line with the real URL:
- https://github.com/Emasoft/ai-maestro/issues/171
- https://github.com/Emasoft/ai-maestro/issues/170
- https://github.com/Emasoft/ai-maestro/issues/162
- https://github.com/Emasoft/ai-maestro/issues/158
- https://github.com/Emasoft/ai-maestro/issues/150

## trddgrep validate output (after minting)

Exit code 0 (clean — no errors). All rows are pre-existing WARN findings on OTHER cards, none on the five minted here:

- WARN LEGACY-REFUSED-FOLDER (corpus) — design/refused holds 3 legacy cards; owner ruling says refused is a column (Emasoft/ai-maestro-janitor#309). Pre-existing, unrelated to this batch.
- WARN BODY-STATE-CLAIM x4 — 70A521D9, 7123D51A, EAC02238, EF0C6C0A (all design/archived/ cards restating their pipeline position in the body). Pre-existing, unrelated to this batch.

## Suggested staging (by name, never git add -A)

git add design/tasks/TRDD-20261006_170145+0200-SZZTVPJF-trddgrep-set-title-keeps-the-old-slug-in-the-card-file-name.md design/tasks/TRDD-20261006_170159+0200-2KSHY3TO-no-trddgrep-verb-repairs-a-format-defect-on-an-archived-card.md design/tasks/TRDD-20261006_170737+0200-Z96M8H7D-ship-the-pillar-cli-usage-rules-in-repo-versioned-with-the-t.md design/tasks/TRDD-20261006_170750+0200-W029KGVC-unblock-when-carry-back-into-trdd-2upk4xzg-two-semantics-fix.md design/tasks/TRDD-20261006_170806+0200-JATF9GE4-populate-plugin-and-cli-directories-via-staging-dir-plus-ato.md
