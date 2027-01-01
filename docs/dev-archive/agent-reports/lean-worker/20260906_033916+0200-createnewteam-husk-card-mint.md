# createNewTeam husk TRDD mint — report

## Commands run
1. `trddgrep new --help` -> unrecognised; used `trddgrep help`.
2. Wrote body to reports/lean-worker/tmp-r42-body.md (Write tool).
3. `BODY="$(cat reports/lean-worker/tmp-r42-body.md)" && trddgrep new --title "createNewTeam has no team-level compensation - a failure after saveTeams leaves the team and its COS behind under a 500" --task-type bugfix --author ai-maestro-hub-session --min-approval none --column todo --body "$BODY"`

## Result
- Card created: `design/tasks/TRDD-20260906_033849+0200-C3CHP8L2-createnewteam-has-no-team-level-compensation-a-failure-after.md`
- trdd-id: C3CHP8L2
- `## Approval log` heading count: 1
- `trddgrep validate <card>`: rc=0 (clean)

## ISSUE — STOP AND REPORT (per instructions, no deletion performed)
The card's auto-generated slug is `createnewteam-has-no-team-level-compensation-a-failure-after`,
which does NOT contain the word `husk` (required so the ledger can find it via
`*createnewteam*husk*`). `trddgrep new` has no `--slug` flag exposed in help; the slug is derived
from `--title` and truncated. The title as given did not place "husk" early enough (or at all —
it used "compensation"/"husk" was only in the row-42 brief's own vocabulary, not the literal title
text) to survive truncation.

Per the brief ("If the slug or title comes out wrong, STOP and report — NEVER delete a file"),
no further mutation was performed: the file was NOT deleted, NOT re-minted, NOT edited to rename.

## Next step (for the coordinator to decide)
Re-title with "husk" placed near the front (e.g. "createNewTeam husk - no team-level compensation
...") and re-mint as a NEW card, OR accept the existing id C3CHP8L2 and update the ledger's find
pattern to use the id instead of the slug glob.
