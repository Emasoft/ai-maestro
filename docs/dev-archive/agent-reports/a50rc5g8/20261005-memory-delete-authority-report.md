# Memory correction: delete authority (TRDD-A50RC5G8)
Stale statements found (3 hits, 2 pages):
- team-creation.md:145 (atom ^6CWB5MVD) "COS may delete an own-team agent | denied - Only MANAGER can delete agents"
- an-unenforced-rule-produces-a-success-not-an-error.md:66-68 (atom ^S7X879S9) quoted denial "COS cannot delete"
Fix: `memgrep update-mem-atom --lesson --supersedes` on each atom (no retire; atoms hold other valid content). Lessons added: ATOM-V8KC-QYR4 (^2, team-creation), ATOM-TWGA-A6Z7 (^3, an-unenforced...). They carry the current facts, the symptom keywords, and mark the chair soft-delete title list as an interpretation awaiting the user.
Validate: both NONE, rc 0. Lint: no ERROR; only INFO lesson-uncited.
Caveats: memgrep warned that some lesson keywords share no word with each page's page-level description; no verb edits a page description, so not changed. The original stale sentences remain in the atom bodies (not-retired atoms keep their text; the supersede lesson embeds the old body as dated history). Raw verb output: memgrep-out.txt in this folder.

## Follow-up: qualify "user-only and sudo-protected"
The verb refuses to supersede a lesson itself ("no BODY atom answering to ATOM-V8KC-QYR4"), so same-id correction of the two earlier lessons is NOT expressible. Instead a further corrective lesson (with the ruled / as-implemented / awaiting-the-user split, TRDD-VR4OPNVI, headless hard delete not yet sudo-gated) was added on each same atom (^6CWB5MVD, ^S7X879S9) via update-mem-atom --lesson --supersedes. The earlier overstated lessons ATOM-V8KC-QYR4 and ATOM-TWGA-A6Z7 remain in the pages and are not edited; the new lessons say they are overstated. Needs a decision if they must be removed. Validate/lint results: see memgrep-out.txt.
