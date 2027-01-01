# File C1-C9 worker report (2026-10-23)

Ids: C1=G8X0AJ8X C2=3Z8RW9PB C3=9N8A11A2 C4=YBJCY913 C5=D9VQWLCS C6=GJ8BIJDJ C7=P4EWBVJM C8=TM0D79MZ C9=B3X4SE8A

Done: nine cards minted (all rc=0, assignee main-agent@ai-maestro accepted, C9 task-type docs); parent-trdd, derived true, derived-kind eht, npt [], eht [] set on all nine; C1 and C4 stay todo; C2,C3,C5-C9 set blocked-by + pre-block-column todo and moved to blocked per brief; 7KY62GNB eht extended with the nine ids (25 kept, order kept); STATE line appended (rc=0); plan section 7 sentence replaced, spec-version 0.2.3, updated 2026-10-23T13:33:30+0200; copy to plugin repo cmp=0; `grep -c 'implementing plugin session'` = 0; specgrep lint rc=0 (clean).

Note: first set loop failed (zsh `set -- $kv` does not split); redone with explicit args, all confirmed by frontmatter read.

## Finding (not fixed, outside brief)
`trddgrep validate` rc=1 and `lint --min-severity error` rc=1: 7 new ERROR BLOCKED-WITHOUT-PROBE findings, one per blocked child (3Z8RW9PB, 9N8A11A2, D9VQWLCS, GJ8BIJDJ, P4EWBVJM, TM0D79MZ, B3X4SE8A): the doctor wants `blocker-probe:` + `blocker-holds-if:` on a parked card. No finding names 7KY62GNB or C1/C4. Other findings (APPROVAL-NO-TOKEN, LEGACY-REFUSED-FOLDER) are pre-existing warnings. Decision needed: add probes (declarative) or ordering by another mechanism.

## New card files
design/tasks/TRDD-20261023_133156+0200-G8X0AJ8X-per-scope-index-location-independent-of-ai-maestro.md
design/tasks/TRDD-20261023_133156+0200-3Z8RW9PB-host-corpus-registry.md
design/tasks/TRDD-20261023_133156+0200-9N8A11A2-id-collision-check-covers-in-tree-local-and-registry-corpora.md
design/tasks/TRDD-20261023_133202+0200-YBJCY913-classify-the-real-user-root-as-user-retire-the-path-segment-.md
design/tasks/TRDD-20261023_133202+0200-D9VQWLCS-workgroup-field-and-declared-scope-precedence.md
design/tasks/TRDD-20261023_133202+0200-GJ8BIJDJ-multi-copy-update-and-copies-id.md
design/tasks/TRDD-20261023_133203+0200-P4EWBVJM-all-scopes-scope-workgroup-assignee-read-view.md
design/tasks/TRDD-20261023_133203+0200-TM0D79MZ-notify-block-help-screens-and-the-skill-references.md
design/tasks/TRDD-20261023_133203+0200-B3X4SE8A-spec-5-0-0-and-the-rule-deltas.md
Also modified: design/tasks/TRDD-20261020_150922+0200-7KY62GNB-...md, design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md
