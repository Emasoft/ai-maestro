# Rule paragraph removal: governance-trdd-kanban.md (2026-10-21)

Target: ~/.claude/rules/governance-trdd-kanban.md (not git-tracked, no commit).
Removed: the stale "Write gate" paragraph, original lines 156-163 (8 lines, ending with the blank line before "Exempt:").

## 1. Backup
- Path: ~/ai-maestro/docs_dev/backups/governance-trdd-kanban.md.20261021-pre-gate-removal
- Made with cp -p before any edit. cmp against the original: identical.

## 2. Boundary check before deletion (all held)
- Line 155: blank.
- Line 156: starts "Write gate — USER 2026-10-21:".
- Line 164: starts "Exempt:".

## 3. Edit
- Method: sed '156,163d' written to a temp file in the session scratchpad, then mv over the rule file. The task allowed this scripted route. fastedit was not used, and I did not test whether it handles anchored .md deletion.
- The mv replaced the inode, so the file came out as 644 / group wheel. I restored it to 600 / group staff to match the backup, which is a cp -p copy of the original.
- Line count: 169 before, 161 after.

## 4. Verification
- grep -c "AIM_PILLAR_ALLOW_WRITE\|Write gate" on the rule file: 0.
- diff backup vs rule file: 8 lines with "<" (the deleted lines), 0 lines with ">".
- Lines 150-160 of the rule file re-read after the edit: intact. Line 155 is blank, then "Exempt:" follows.

## 5. Diff output (diff backup rule)
156,163d155
< Write gate — USER 2026-10-21: "limiting it only to ai-maestro project folder is insane"; its removal is
< pending owner confirmation in the ai-maestro session. Until then, outside the ai-maestro checkout every
< trddgrep write verb + `index-verify --repair`, and prrdgrep `edit`/`add`, are refused (specgrep has no gate);
< `AIM_PILLAR_ALLOW_WRITE=1` lifts it. Delete this paragraph once `~/ai-maestro/lib/pillar/write-gate.ts`
< no longer refuses outside the checkout (read its `WRITE_VERBS`/`writeRefusal`; never test with a live write):
<
< `AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir <root> edit <id> --expect X --replace Y`
<

## 6. Not verified
- The paragraph's own removal condition (that ~/ai-maestro/lib/pillar/write-gate.ts no longer refuses writes outside the checkout) was not checked. The assignment asked for the deletion only. The session snapshot lists a commit titled "remove the cwd write gate" (b48085869), which suggests the condition may hold, but I did not confirm it.
