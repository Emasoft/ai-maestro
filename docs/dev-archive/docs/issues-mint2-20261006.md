# Issue to card map (mint2, 2026-10-06)

#169 -> 8I77XISF (proposals, column proposal)
#143 -> X2TO8B7C (proposals, column proposal)
#131 -> VBV57DRH (proposals, column proposal)
#59 -> P9Y1TE0W (proposals, column proposal)
#130 -> 3HRLKY88 (proposals, column proposal)
#127 -> N02MQWBA (proposals, column proposal)
#120 -> 1YI3IKYU (proposals, column proposal)
#107 -> 0QC40GBG (proposals, column proposal)
#44 -> S1AWES1V (proposals, column proposal)
#68 -> FNF7I0V6 (proposals, column proposal)
#63 -> 3I9Y0NYK (proposals, column proposal)

Skipped: none. #59 grep of design/tasks and design/proposals found no live card for the retrospective objective floor or sweep scheduling (hits were unrelated), so minted.
Note: card 1YI3IKYU had a placeholder card id corrected via trddgrep edit after minting.

## trddgrep validate (exit 1, 10 lines, none on the 11 new cards; all pre-existing: legacy refused folder, 4 MANDATE-FORGED on archived 2026-10-06 cards 2KSHY3TO Z96M8H7D W029KGVC JATF9GE4, body-state warnings)
```
WARN	LEGACY-REFUSED-FOLDER	(corpus)	design/refused	3 card(s) still sit in the legacy design/refused/ folder — the owner ruled there is no refused folder; refused is a column in proposals/ (Emasoft/ai-
ERROR	MANDATE-FORGED	2KSHY3TO	design/archived/TRDD-20261006_170159+0200-2KSHY3TO-no-trddgrep-verb-repairs-a-format-defect-on-an-archived-card.md	`mandate: true` issued by 'none' (rank 0) on a TRDD who
ERROR	MANDATE-FORGED	Z96M8H7D	design/archived/TRDD-20261006_170737+0200-Z96M8H7D-ship-the-pillar-cli-usage-rules-in-repo-versioned-with-the-t.md	`mandate: true` issued by 'none' (rank 0) on a TRDD who
ERROR	MANDATE-FORGED	W029KGVC	design/archived/TRDD-20261006_170750+0200-W029KGVC-unblock-when-carry-back-into-trdd-2upk4xzg-two-semantics-fix.md	`mandate: true` issued by 'none' (rank 0) on a TRDD who
ERROR	MANDATE-FORGED	JATF9GE4	design/archived/TRDD-20261006_170806+0200-JATF9GE4-populate-plugin-and-cli-directories-via-staging-dir-plus-ato.md	`mandate: true` issued by 'none' (rank 0) on a TRDD who
WARN	BODY-STATE-CLAIM	70A521D9	design/archived/TRDD-70a521d9-5641-4a11-975f-2ca6f5bd9b0c-remove-rag-memory.md	the body restates the pipeline position ("DONE — Phases 0-8 landed in commits e2b1e229..08
WARN	BODY-STATE-CLAIM	7123D51A	design/archived/TRDD-7123d51a-9da8-4886-a000-af6359f08e1e-subconscious-self-change-tracker.md	the body claims "Implemented 2026-04-20 (core tracker + scanner extension +
WARN	BODY-STATE-CLAIM	EAC02238	design/archived/TRDD-eac02238-7f2a-498f-92d4-e30d4688607b-ledger-per-op-audit.md	the body restates the pipeline position ("Completed — shipped under follow-up work (`c7a
WARN	BODY-STATE-CLAIM	EF0C6C0A	design/archived/TRDD-ef0c6c0a-0712-4506-9f6b-57bcfee2b22e-r21-aio-compliance-audit.md	the body restates the pipeline position ("Done — all 10 audit items migrated or doc
WARN	GRAPH-UNCLAIMED	W029KGVC	design/archived/TRDD-20261006_170750+0200-W029KGVC-unblock-when-carry-back-into-trdd-2upk4xzg-two-semantics-fix.md	declares derived, but no parent lists it
```

git status --short design/ : 11 new untracked files in design/proposals/
