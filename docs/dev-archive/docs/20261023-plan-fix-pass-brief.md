# Fix pass on the 3-pillars multi-scope plan (advisor final round)

Target (ONE file): ~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md
(642 lines, spec-version 0.2.0). Do NOT commit; the orchestrator commits. Touch no other file except your report.

## Edits (line numbers are from the current file; re-locate each with grep before editing)

E1 line 19 — remove the absolute volume path. Replace
  Plugin repo: `/Volumes/EmaUITEK4TBSSD/Code/3-pillars-tasks-management` (written `$P` below).
with
  Plugin repo: the 3-pillars plugin checkout, `3-pillars-tasks-management` (written `$P` below; its location is host-specific).

E2 line 96 and line 538 — the claim "(rounds recorded on TRDD-7KY62GNB)" is FALSE (the card does not hold them).
  Line 96: replace "(rounds recorded on TRDD-7KY62GNB)" with "(the reasoning is recorded in §8 and in §9 M14 of this plan, and in the delivery message to the plugin session)".
  Line 538: replace "(rounds recorded on TRDD-7KY62GNB)." with "(the reasoning is recorded below, in §9 M14, and in the delivery message to the plugin session)."

E3 §9.2 line ~602 and §9.3 lines ~638-642 — genericize the absolute paths and fix a second false claim.
  Line 602: replace `~/ai-maestro/reports/3-pillars/20261023_125127+0200-measure-multiscope-plan.md`
  with `<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-multiscope-plan.md` (keep the rest of the line).
  §9.3 body: the sentence "are cited on TRDD-7KY62GNB" is FALSE (the card does not cite them). Rewrite §9.3's body so it says:
  the two peer measurements were moved out of /tmp (advisor finding 7: plans and evidence never live in /tmp) and are cited in §9.2
  of this plan; they now live at `<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-multiscope-plan.md` and
  `<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-per-scope-index.md` — `reports/` is gitignored, so these files
  exist only on the host that ran the measurement; §9.2 pastes their load-bearing content for that reason.

E4 apostrophes: line ~549 "the tool own help/error strings" -> "the tool's own help/error strings";
  line ~633 "the tool own help and error strings" -> "the tool's own help and error strings";
  line ~565 "the workgroup own repository" -> "the workgroup's own repository".

E5 janitor mechanism.
  Line 235 heading "### 4.1 `trdd-design-tasks.md` (IND; via the plugin, janitor coordinates)" ->
  "### 4.1 `trdd-design-tasks.md` (IND; shipped by the plugin; the janitor's copy is retired through an issue on `Emasoft/ai-maestro-janitor`)"
  and add, as the FIRST bullet under that heading, exactly:
  "- **Mechanism.** The plugin session files ONE issue on `Emasoft/ai-maestro-janitor` naming every IND rule delta in §4 and the ruling-3 order (publish, user-scope install, then retirement). It never edits `~/.claude/rules/` or the janitor repository directly."
  Line 531 (row C9), last cell: replace "the janitor acknowledges the IND deltas" with
  "the janitor acknowledges the IND deltas on the issue filed on `Emasoft/ai-maestro-janitor` (§4.1 Mechanism)".

E6 frontmatter: bump `spec-version: 0.2.0` -> `0.2.1`. If the frontmatter has an `updated:` field, set it to the output of
  `date +%Y-%m-%dT%H:%M:%S%z` (read the clock; never type a timestamp).

## Tools (mandatory)
- Read: `tldr body "<file>" --from A --to B -f text`. Edit: `fastedit` (`fastedit --help`; `fastedit diff <file>` after). Never Edit/Write/sed/heredoc/python on the target.
- Backticks: never put a payload containing backticks inside a double-quoted shell argument (it is command-substituted, exit 0, silent corruption). Pass snippets via a file in /private/tmp/claude-501/-Users-USER-ai-maestro/5df7f89f-3145-4f72-9a7d-fb40d2af79be/scratchpad/ or single quotes, then re-read the written lines.

## Checks (run all; put each command's output and exit code in the report)
F=<target>
- grep -nE '/Users/|/Volumes/' "$F"            -> no output
- grep -c 'recorded on TRDD-7KY62GNB' "$F"; grep -c 'cited on TRDD-7KY62GNB' "$F"  -> 0 and 0
- grep -nE 'tool own|workgroup own' "$F"        -> no output
- grep -c 'WORKGROUP-NAME-INVALID' "$F" (>=3); grep -c 'M14' "$F" (>=2); grep -c 'Emasoft/ai-maestro-janitor' "$F" (>=3)
- specgrep --design-dir ~/ai-maestro/design lint ; echo rc=$?   -> rc 0, clean
- fastedit diff "$F" — confirm only the lines above changed; re-read each changed line ±3 with tldr.

REPORTING RULES:
- Write ALL detailed output to ~/ai-maestro/docs_dev/20261023-plan-fix-pass-worker-report.md
- Return ONLY: "[DONE/FAILED] plan fix pass - <one-line result>. Report: <filepath>"
- Max 2 lines back. RULE 1: do only this assigned task.
