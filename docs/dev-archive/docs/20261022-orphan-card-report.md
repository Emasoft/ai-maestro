# Orphan card report

- New card: TRDD-9ND9EDCP, design/tasks/TRDD-20261022_203400+0200-9ND9EDCP-pillar-index-filenames-key-on-the-realpath-so-symlink-spelle.md (column backburner, min-approval none, parent 7KY62GNB, author main-agent@ai-maestro)
- Set via trddgrep: mandate true, derived true, derived-kind eht. REFUSED: mandated-by self ("written only by the create/approve code paths") -- field absent from the card.
- Parent eht diff: appended 9ND9EDCP after 65ECACCW; all 24 prior entries kept.
- Validate: docs_dev/20261022-orphan-card-validate.txt, rc=1 (pre-existing findings elsewhere); zero lines name 7KY62GNB or 9ND9EDCP.
- Measurements put in the card (preliminary): 47 design dirs under ~/Code, 22 index files hash the symlink spelling, 21 the realpath spelling, 271 sqlite files total. Reaper (lib/pillar/index-orphans.ts:60-90) reaps only when all targets are gone, so symlink-spelled indexes with live targets are not reaped.
