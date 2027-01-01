# Mint TRDD: create() double "## Approval log" heading bug

## Commands run

1. `trddgrep new --title "create library appends a second Approval log heading when the body already has one" --task-type bugfix --author ai-maestro-hub-session --assignee ai-maestro-hub-session --column todo --min-approval none --authority none --body "$BODY"`
   rc=0 → created `GLFSHTBH`, `design/tasks/TRDD-20260905_205858+0200-GLFSHTBH-create-library-appends-a-second-approval-log-heading-when-th.md`, zone=tasks, column=todo.
2. `trddgrep set GLFSHTBH labels "[trdd-tooling, trddgrep]"` rc=0
3. `grep -c '^## Approval log' design/tasks/TRDD-20260905_205858+0200-GLFSHTBH-*.md` → `1`
4. `trddgrep validate --min-severity error` (run from repo root) → rc=0

## Result

Card minted TRDD-GLFSHTBH, `column: todo`, Tier-0 self-mandate
(`min-approval-requirement: none`, `mandate: true`, `mandated-by: none`).
Body passed via `--body` had no `## Approval log` heading, so
`createTrdd()` emitted exactly one — the library's own MANDATE-log
heading — which is why the grep prints 1, not the duplicate this card
documents. No code was changed, nothing was committed, no other file
was touched.

## Path

design/tasks/TRDD-20260905_205858+0200-GLFSHTBH-create-library-appends-a-second-approval-log-heading-when-th.md
