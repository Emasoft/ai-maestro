# Open GitHub issues vs TRDD corpus triage — 2026-10-08

Repo: Emasoft/ai-maestro. Method: grep by the issue's distinctive nouns across
design/tasks/ and design/proposals/ (plus trddgrep checks); each hit verified
against the card's title/scope, not just the string match. READ-ONLY — no TRDD
was modified, nothing committed.

| Issue | Covered by | Note |
|---|---|---|
| 177 trdd-graph blocked-card decision-only blocker spelling | NONE | No card mentions "trdd-graph", "decision-only" blockers or blocker spelling in the graph verb. NEEDS-CARD. |
| 176 trddgrep why intermediate blockers + duplicated blockers | NONE | No card covers the `why` verb's intermediate/duplicated blocker chains. NEEDS-CARD. |
| 175 3-pillars spec 4.0.0 describes design/refused/ folder abolished 2026-09-24 | 4DC4QYP1 | Issue-163 migration card's feasibility examination already records "3P-ZON-01/-02/-04 still teach the refused FOLDER the code dropped — MAJOR bump 4.0.0 to 5.0.0 under 3P-VER-01" — the spec-vs-refused-folder catch-up is in its scope. |
| 174 trddgrep validate GRAPH-FALSE-COMPLETE superseded parents | NONE | "GRAPH-FALSE-COMPLETE" appears in no card; no card on superseded parents in validate. NEEDS-CARD. |
| 173 adopt trddgrep fix row in governance-trdd-kanban.md | NONE | Only 4DC4QYP1 names governance-trdd-kanban.md, and only for the slug-path line (already matching); no card covers adding the `trddgrep fix` row. NEEDS-CARD. |
| 172 amp identity guard cd-alone identity text | NONE | Closest hits are placeholder-identity (U49TYPNI, delete dialog) and AMP session identity (LRB76G4S) — neither covers the identity-guard cd-alone text. NEEDS-CARD. |
| 171 trddgrep set title keeps old slug | SZZTVPJF | tasks/TRDD-...-SZZTVPJF: title is verbatim "trddgrep set title keeps the old slug in the card file name" (column: backburner). |
| 170 no verb changes heading level / format-only repair for archived cards | OYWFHTKU | proposals/TRDD-...-OYWFHTKU: "no trddgrep verb repairs a format defect on an archived card" (column: proposal). |
| 169 write-gate residue: 5 of 7 trddgrep write verbs ungated outside checkout | 8I77XISF | proposals/TRDD-...-8I77XISF: "Gate the five remaining trddgrep write verbs and index-verify repair outside the checkout" (column: proposal). |
| 164 pillar-CLI group membership enforcement on read/write | VHTTXPUE | proposals/TRDD-...-VHTTXPUE: "user-scope group access control in the pillar CLIs" cites GitHub issue 164 explicitly; blocked on G6EBLBIQ. |
| 163 OWNER DIRECTIVE: canonical 3-pillars corpus layout migration | 4DC4QYP1 | tasks/TRDD-...-4DC4QYP1 is authored for issue 163 (title "Issue 163 migration - new canonical 3-pillars corpus layout", backburner; sibling EHMGLMTN covers the older layout-migration attempt). |
| 158 unblock-when semantics fixes into TRDD-2UPK4XZG | 2UPK4XZG | tasks/TRDD-...-2UPK4XZG "A card's wait condition is never re-evaluated after the thing it waits on completes" (column: planned) owns the unblock-when semantics. |
| 157 cold-cache-clear lane never fires | YRZXUBW8 | proposals/TRDD-...-YRZXUBW8: "Arm or permanently decline the cold-cache-clear lane (AIM_COLD_CACHE_CLEAR is read and set nowhere)" (column: proposal). |
| 150 staging dir + atomic rename for plugin/CLI dirs | NPAEP3QJ | proposals/TRDD-...-NPAEP3QJ: "populate plugin and CLI directories via staging dir plus atomic rename" (column: proposal). |

## Tally

- 14 issues triaged: 9 covered by an open card, 5 NEEDS-CARD (177, 176, 174, 173, 172).
- Covered: 175→4DC4QYP1, 171→SZZTVPJF, 170→OYWFHTKU, 169→8I77XISF, 164→VHTTXPUE, 163→4DC4QYP1, 158→2UPK4XZG, 157→YRZXUBW8, 150→NPAEP3QJ (9 covered; 175 and 163 share 4DC4QYP1).
- NEEDS-CARD: 177, 176, 174, 173, 172 (5 issues).
- Per instruction, no TRDD was authored for the NEEDS-CARD rows.
