# Janitor bug cards report (2026-10-21)

## Cards created

Both cards: task-type bugfix, column todo, zone tasks, author and assignee main-agent@ai-maestro, min-approval-requirement none. Each body has a Problem section quoting the janitor report as UNVERIFIED, an Acceptance section with four unchecked boxes, and an Approval log section.

| id | title | file |
|---|---|---|
| CCEAXMB5 | trddgrep lint flags a backburner card with review-after as BLOCKED-WITHOUT-PROBE | ~/ai-maestro/design/tasks/TRDD-20261021_201630+0200-CCEAXMB5-trddgrep-lint-flags-a-backburner-card-with-review-after-as-b.md |
| L528VERC | trddgrep edit cannot delete a line or remove a frontmatter field | ~/ai-maestro/design/tasks/TRDD-20261021_201635+0200-L528VERC-trddgrep-edit-cannot-delete-a-line-or-remove-a-frontmatter-f.md |

Both files were read back in full and match the specified text.

The tool itself wrote these fields, because the floor is none: status tasked, mandate true, mandated-by none, approved true, approval-judge main-agent@ai-maestro, and an Approval log line recording a MANDATE. They were not hand-written.

## Validate

Command: trddgrep --design-dir ~/ai-maestro/design validate, output in /tmp/v.txt.
Exit code 1 (findings exist in the corpus; not 2, so the check ran). Output is 108 lines.
Lines naming CCEAXMB5: 0. Lines naming L528VERC: 0. Neither new card is flagged.
The 108 existing findings were not triaged; they are outside this task.

## Git state

Both new files show as untracked (??). git diff --cached is empty. Nothing was staged or committed. The tool printed a git add and git commit suggestion, which was not run.

## Observations for the caller

1. Card L528VERC Problem may be partly stale. The current trddgrep help for edit documents --allow-empty-replace (deletes the matched text when placed after that edit replace) and --expect-blank (deletes a blank line, requires --allow-empty-replace). So an empty replace leaving a blank line may no longer be the whole story. Frontmatter field removal is still not covered: set inserts or replaces a field and no unset verb appears in the help. Acceptance box 1 (reproduce) should settle it. The body was left as specified.
2. None of the acceptance boxes in either card was started; reproduction and fixes are the cards own work.
3. A scratch file was written to /tmp/trddgrep-help.txt instead of the session scratchpad. It is harmless and can be removed.
