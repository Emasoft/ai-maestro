# Fix pass 2 on the 3-pillars multi-scope plan (REVIEW findings on 190e0e67d)

Target (ONE file): ~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md
(643 lines, spec-version 0.2.1). Do NOT commit. Touch no other file except your report.
Line numbers are from the current file; re-locate each with grep before editing.

R1 line 96: replace "(the reasoning is recorded in §8 and in §9 M14 of this plan, and in the delivery message to the plugin session)"
   with "(each row's `why` column carries its reasoning; the advisor rounds themselves are in a gitignored working file on the planning host)".
R2 line 539: replace "(the reasoning is recorded below, in §9 M14, and in the delivery message to the plugin session)."
   with "(each decision below carries its reasoning; Q3's measurement is §9 M14; the advisor rounds are in a gitignored working file on the planning host)."
R3 Move the "**Mechanism.**" bullet (currently the first bullet under the §4.1 heading, line ~237) OUT of §4.1 and into the §4 introduction
   (the prose between the "## 4. Rule changes" heading at line 226 and the "### 4.1" heading), as its LAST paragraph, reworded exactly:
   "**Mechanism (applies to all of §4).** The plugin session files ONE issue on `Emasoft/ai-maestro-janitor` that lists every IND rule delta in §4, DD6's move of the USER card root, and the ruling-3 order: publish on the `Emasoft/emasoft-plugins` marketplace, install at user scope, then remove or rewrite the janitor-installed copies. The issue body opens with the PRRD G1.1 self-identification line and contains no `@` handle. Filing it is an outward-facing act, authorized by the USER's delegation to implement this plan (\"the clude handling that instance will be allowed to implement the plan and the changes\", relayed verbatim in the delivery message). The plugin session never hand-edits the janitor-installed copies in `~/.claude/rules/` or the janitor repository; installing the plugin's own rule files is governed by C9 and ruling 3."
   (The \" above means a plain double quote in the file.) Remove the old bullet from §4.1 entirely.
   Change the §4.1 heading to: "### 4.1 `trdd-design-tasks.md` (IND; to be shipped by the plugin; the janitor-installed copy is removed or rewritten per the §4 Mechanism)".
R4 row C9 (line ~532), last cell: replace "(§4.1 Mechanism)" with
   "(§4 Mechanism; an external dependency: once the issue is filed, record it on C9 as `unblock-when: [issue:Emasoft/ai-maestro-janitor#<n>]`)".
R5 §9.2 heading (line ~602): replace "(pasted, because /tmp does not keep files)" with "(pasted, because `reports/` is gitignored and host-local)".
R6 line 18: after "(`~/.claude/plans/zesty-percolating-tide.md`" insert ", host-local" so it reads "(`~/.claude/plans/zesty-percolating-tide.md`, host-local)".
   line 19: append the sentence " `<ai-maestro>` below means the ai-maestro checkout." to the end of the line.
R7 line 82: right after the first "ai-maestro#164" on that line, insert " (a bare `#164` anywhere below means this ai-maestro issue, not one in the plugin repository)".
R8 §7 (heading "## 7. Derived cards" at line 513): add, as the last sentence of the prose before the table (line ~522), exactly:
   "File C1–C9 in the parent's corpus, the ai-maestro `design/tasks/`, so parent and children share one corpus and the depth-1 `eht:` invariant stays checkable; each child's code lands in the plugin repository and is cited in its `implementation-commits:` as `<repo>@<sha>`."
R9 frontmatter: `spec-version: 0.2.1` -> `0.2.2`; `updated:` = output of `date +%Y-%m-%dT%H:%M:%S%z` (read the clock).

## Tools (mandatory)
Read with `tldr body "<file>" --from A --to B -f text`; edit ONLY with `fastedit` (`fastedit --help`; `fastedit diff` after). Never Edit/Write/sed/heredoc/python on the target.
Never put a payload with backticks inside a double-quoted shell argument (silent command substitution); pass snippets via a file in
/private/tmp/claude-501/-Users-USER-ai-maestro/5df7f89f-3145-4f72-9a7d-fb40d2af79be/scratchpad/ and re-read the written lines.

## Checks (outputs + exit codes in the report)
- grep -nE '/Users/|/Volumes/' "$F" -> none; grep -c 'delivery message to the plugin session' "$F" -> 0
- grep -c 'Mechanism' "$F" -> the §4 paragraph + C9 cell + §4.1 heading (3); confirm the old §4.1 bullet is gone
- grep -c 'Emasoft/ai-maestro-janitor' "$F" (>=3); grep -c 'WORKGROUP-NAME-INVALID' "$F" (>=3); grep -c 'M14' "$F" (>=2)
- grep -n 'because /tmp does not keep' "$F" -> none
- specgrep --design-dir ~/ai-maestro/design lint ; echo rc=$?  -> rc 0 clean
- fastedit diff "$F": only the lines above changed; re-read every changed line ±3 with tldr.

REPORTING RULES:
- Write ALL detailed output to ~/ai-maestro/docs_dev/20261023-plan-fix-pass2-worker-report.md
- Return ONLY: "[DONE/FAILED] plan fix pass 2 - <one-line result>. Report: <filepath>"
- Max 2 lines back. RULE 1: do only this assigned task.
