# trddgrep-new fields card

H0: 7b58646a

## Mint command
```
bash scripts/with-node.sh node --import tsx scripts/trddgrep.mjs new --title "trddgrep new mints project-scope cards without scope and project-id" --task-type bugfix --column todo --author ai-maestro-hub-session --min-approval none --body "$(cat <body-file>)"
```

id: 8D9ZYZX9
path: design/tasks/TRDD-20260906_022303+0200-8D9ZYZX9-trddgrep-new-mints-project-scope-cards-without-scope-and-pro.md

## head -22
```
---
trdd-id: 8D9ZYZX9
title: trddgrep new mints project-scope cards without scope and project-id
column: todo
created: 2026-09-06T02:23:03+0200
updated: 2026-09-06T02:23:03+0200
current-owner: ai-maestro-hub-session
created-by: ai-maestro-hub-session
task-type: bugfix
min-approval-requirement: none
assignee: ai-maestro-hub-session
mandate: true
mandated-by: none
approved: true
approval-judge: ai-maestro-hub-session
approval-datetime: 2026-09-06T02:23:03+0200
---

# trddgrep new mints project-scope cards without scope and project-id

## Problem
`trddgrep new` (scripts/trddgrep.mjs) mints a PROJECT-scope card without `scope:` and without `project-id:`, although the ai-maestro overlay (rules/aimaestro/aimaestro-trdd-approval.md, "Scope discriminators"; rules/aimaestro/aimaestro-kanban-multiagent.md) says a `scope: project` card MUST carry `project-id` — it is the discriminator that binds the card to the project board. Measured 2026-09-06: of 193 cards in design/tasks + design/proposals, 90 carry `project-id:` and 105 carry `scope:`; TRDD-OUAQARPL and TRDD-6B1ND5TD, both minted by the verb this week, carry neither. The PRRD frontmatter carries `project-id: ai-maestro`, so the value is available to the tool. `trddgrep validate --min-severity error` and the doctor both pass such cards (the IND base says the field is "lint-enforced incrementally"), so the gap is invisible until a cross-project query keys on `project-id`.
```

validate rc: 0

## OUT (commit script)
reports/colony/evidence/card-trddgrep-new-fields-mint-commit.txt

## show --stat
```
97e0db5f docs(trdd): mint TRDD-8D9ZYZX9 — trddgrep new mints project-scope cards without scope and project-id

 ...ts-project-scope-cards-without-scope-and-pro.md | 37 ++++++++++++++++++++++
 1 file changed, 37 insertions(+)
```
