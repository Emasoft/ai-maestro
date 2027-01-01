# TRDD mint report — gate disagreement on mandated-by

## Command used
```
BODY_CONTENT="$(cat reports/lean-worker/tmp-r33-body.md)" && \
NO_COLOR=1 npx tsx scripts/trddgrep.mjs new \
  --title "TRDD write gate disagreement on mandated-by field between CLI set and API route" \
  --task-type bugfix \
  --author ai-maestro-hub-session \
  --min-approval none \
  --body "$BODY_CONTENT"
```
(First attempt minted under a title lacking "gate" in its slug; that untracked, uncommitted file was removed per RULE 0 and re-minted with the title above.)

Then: `npx tsx scripts/trddgrep.mjs move 2G1AR7BB todo`

## Card
- id: 2G1AR7BB
- path: ~/ai-maestro/design/tasks/TRDD-20260906_030101+0200-2G1AR7BB-trdd-write-gate-disagreement-on-mandated-by-field-between-cl.md

## Verification
- `find design/tasks -maxdepth 1 -iname "TRDD-*gate*mandated*.md"` → matched (1 file, the card above)
- `grep -c "^column: todo"` = 1
- `grep -c "/Users/"` = 0
- `trddgrep validate ~/ai-maestro/design/tasks/TRDD-20260906_030101+0200-2G1AR7BB-trdd-write-gate-disagreement-on-mandated-by-field-between-cl.md` exit code = 0 (corpus-wide validate run; card 2G1AR7BB not named in any WARN/ERROR line — the 5 WARNs printed all belong to unrelated pre-existing cards)
