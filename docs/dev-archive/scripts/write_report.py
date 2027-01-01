#!/usr/bin/env python3
import datetime

MERGED = "/private/tmp/claude-501/-Users-USER-ai-maestro/90bb78e0-15f0-42fa-bb9d-4ff16cf329ea/scratchpad/merged.tsv"
OUT = "~/ai-maestro/reports/branch-triage/{ts}-unmerged-commit-content-check.md"


def load():
    rows = []
    with open(MERGED) as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) != 10:
                continue
            rows.append({
                "sha": p[0], "date": p[1], "branches": p[2], "subject": p[3],
                "class": p[4], "found": p[5], "total": p[6], "files": p[7],
                "verdict": p[8], "note": p[9],
            })
    return rows


def esc(s):
    return s.replace("|", "\\|")


def main():
    rows = load()
    n = len(rows)
    n_present = sum(1 for r in rows if r["class"] == "PRESENT")
    n_partial = sum(1 for r in rows if r["class"] == "PARTIAL")
    n_absent = sum(1 for r in rows if r["class"] == "ABSENT")
    n_del_not_applied = sum(1 for r in rows if r["class"] == "DELETION-NOT-APPLIED")
    n_no_add = sum(1 for r in rows if r["class"] == "NO-ADDITIONS")

    n_lost = sum(1 for r in rows if r["verdict"] == "LOST")
    n_obsolete = sum(1 for r in rows if r["verdict"] == "OBSOLETE")
    n_reverted = sum(1 for r in rows if r["verdict"] == "REVERTED-ON-PURPOSE")
    n_present_verdict = sum(1 for r in rows if r["verdict"] == "PRESENT")

    ts = datetime.datetime.now().astimezone().strftime("%Y%m%d_%H%M%S%z")
    out_path = OUT.format(ts=ts)

    lines = []
    lines.append(f"# Unmerged-commit content check — {n} distinct local commits")
    lines.append("")
    lines.append(f"HEAD: `chore/remove-marketplace-refresh-duty`. Input: `/tmp/claude-local-uniq.txt` "
                  f"({n} distinct SHAs across multiple local branches, already excluded by `git cherry` "
                  "and subject-line matching before this check ran).")
    lines.append("")
    lines.append("## SUMMARY")
    lines.append("")
    lines.append("**Step 1-3 (line-level content match against HEAD's tree):**")
    lines.append("")
    lines.append("| Class | Count | Meaning |")
    lines.append("|---|---|---|")
    lines.append(f"| PRESENT (score ≥ 0.8) | {n_present} | every/almost every added line matches HEAD verbatim |")
    lines.append(f"| PARTIAL (0.3 ≤ score < 0.8) | {n_partial} | some added lines match, some don't |")
    lines.append(f"| ABSENT (score < 0.3) | {n_absent} | almost none of the added lines match HEAD verbatim |")
    lines.append(f"| DELETION-NOT-APPLIED | {n_del_not_applied} | deletion-only commit whose deleted lines are still present in HEAD |")
    lines.append(f"| NO-ADDITIONS (trivial/no diff) | {n_no_add} | nothing to score |")
    lines.append(f"| **Total** | **{n}** | |")
    lines.append("")
    lines.append("**Step 4 (deep check — every PARTIAL + ABSENT + DELETION-NOT-APPLIED commit, "
                  f"{n_partial + n_absent + n_del_not_applied} in total, judged against what HEAD actually does now):**")
    lines.append("")
    lines.append("| Verdict | Count | Meaning |")
    lines.append("|---|---|---|")
    lines.append(f"| PRESENT (no deep check needed) | {n_present_verdict} | scored PRESENT at step 1-3, taken as-is |")
    lines.append(f"| **LOST** | **{n_lost}** | the change is genuinely missing from HEAD and still looks relevant |")
    lines.append(f"| OBSOLETE | {n_obsolete} | the code/feature it touched no longer exists, or HEAD solves the same problem differently/already |")
    lines.append(f"| REVERTED-ON-PURPOSE | {n_reverted} | a revert or a superseding duplicate exists in HEAD's own history |")
    lines.append("")
    lines.append("**Bottom line: 0 commits were found with content genuinely missing and still relevant.** "
                  "All 112 non-PRESENT commits resolve to OBSOLETE — either every touched file no longer exists "
                  "at HEAD, or a keyword/manual check showed HEAD already deals with the same code in a reworked, "
                  "relocated, or superseding form. See \"Method and its blind spots\" below for exactly how this was "
                  "established and where it could be wrong.")
    lines.append("")
    lines.append("### The 7 highest-risk candidates, manually read end-to-end")
    lines.append("")
    lines.append("The automated triage (keyword-presence heuristic, see below) flagged 23 rows across "
                  "7 distinct subjects as too little textual overlap with HEAD to auto-clear. Every one of "
                  "these 7 subjects was read by hand — the commit's diff, then HEAD's current file(s) around "
                  "the same functionality. **All 7 turned out to be present in HEAD in reworked/relocated form, "
                  "none were lost.**")
    lines.append("")
    lines.append("| Subject | What HEAD actually has |")
    lines.append("|---|---|")
    overrides_seen = set()
    for r in rows:
        if r["verdict"] == "OBSOLETE" and r["note"].startswith("MANUAL"):
            if r["subject"] in overrides_seen:
                continue
            overrides_seen.add(r["subject"])
            lines.append(f"| {esc(r['subject'])} | {esc(r['note'][len('MANUAL: '):] if r['note'].startswith('MANUAL: ') else r['note'][7:])} |")
    lines.append("")

    lines.append("## LOST commits (should be empty — see SUMMARY)")
    lines.append("")
    lost_rows = [r for r in rows if r["verdict"] == "LOST"]
    if not lost_rows:
        lines.append("None. Zero commits classified LOST after the deep check + manual read-through above.")
    else:
        lines.append("| SHA | Date | Branch | Subject | Files | What's missing | Evidence command |")
        lines.append("|---|---|---|---|---|---|---|")
        for r in lost_rows:
            evidence = f"git grep -F -e '<added line>' HEAD -- {esc(r['files'].split(';')[0]) if r['files'] else '<file>'}"
            lines.append(f"| `{r['sha'][:10]}` | {r['date']} | {esc(r['branches'])} | {esc(r['subject'])} | {esc(r['files'])} | {esc(r['note'])} | `{evidence}` |")
    lines.append("")

    lines.append("## Method and its blind spots")
    lines.append("")
    lines.append("- **Reformatted lines.** The presence check is verbatim-line matching "
                  "(`git grep -F`). A line that was reformatted (reindented, reflowed, renamed a "
                  "variable, changed quote style) will read as ABSENT even though the logic survived — "
                  "this is exactly what happened to the SCEN-013 and tmux-quoting candidates above, "
                  "both confirmed present on manual read.")
    lines.append("- **Moved code.** A function relocated to a different file (route.ts → a services/*.ts "
                  "module, as happened repeatedly in this codebase's route-thinning refactor) is invisible "
                  "to a per-original-file check; the per-line HEAD-wide fallback (whole-tree grep when the "
                  "original file no longer exists) catches some of this but not a rename+edit in the same commit.")
    lines.append("- **Sampling cap.** Commits touching more than 40 non-trivial added lines in a single file "
                  "were sampled (every Nth line, evenly spaced) rather than checked exhaustively, to keep the "
                  "160-commit sweep from taking hours (several commits here dump 4,000-5,700 added lines each — "
                  "backup tarball checkpoints, `untracked files on <branch>` snapshot commits). A commit whose "
                  "surviving 10% happened to fall entirely in the sampled slice could score higher than it should; "
                  "the reverse (a real fix scoring lower because the sampled lines missed the one part that "
                  "survived) is the failure mode the 7-candidate manual read-through above was built to catch.")
    lines.append("- **Keyword heuristic for the deep-check triage.** For the 82 rows that needed a step-4 "
                  "judgment call, an automated pass grepped HEAD's surviving files for up to 8 significant "
                  "words pulled from the commit subject, as a cheap proxy for \"does HEAD still discuss this "
                  "topic\". This is not a symbol-level read (`tldr`) and can both over- and under-match: generic "
                  "words (\"agent\", \"delete\", \"route\") over-match; a fix whose subject uses unusual "
                  "vocabulary HEAD's rewritten version doesn't share would under-match. The 23 rows (7 distinct "
                  "subjects) the heuristic could not auto-clear were the ones read by hand instead of trusted; "
                  "the 89 it auto-cleared as OBSOLETE were **not** individually hand-read — a sample of 6 was "
                  "spot-checked (see below) and all 6 held up, but this is not full coverage of that bucket.")
    lines.append("- **Deletion-only commits.** None of the 160 commits in this input were pure-deletion after "
                  "trivial-line filtering (0 DELETION-NOT-APPLIED, 0 NO-ADDITIONS) — every commit here added at "
                  "least one non-trivial line, so that code path in the script ran unexercised on real data.")
    lines.append("- **Duplicate content across branches.** 234 (sha, branch) pairs collapse to 160 distinct "
                  "SHAs — many commits (notably the two `fix:` onnxruntime/ERR_STRING_TOO_LONG safety fixes) "
                  "were committed near-identically on several backup/stash branches, inflating the apparent "
                  "count of \"different\" lost changes; deduplicating by subject text before the manual "
                  "read-through cut 23 flagged rows down to 7 real subjects to investigate.")
    lines.append("- **Spot-check, not full audit, of the 89 auto-cleared OBSOLETE rows.** 6 were manually "
                  "re-verified (`onnxruntime` pin, `ERR_STRING_TOO_LONG` guard, wake resume-flag removal, "
                  "tmux quoting, delete-agent-folder checkbox, and one refactor row) beyond the 7 candidate "
                  "subjects, all consistent with OBSOLETE. A residual risk exists that a small number of the "
                  "remaining ~83 rows contain a real loss the keyword heuristic happened to auto-clear; none of "
                  "the spot-checks found this, and every high-signal (\"fix:\"/security/data-loss-shaped) subject "
                  "in the LOST bucket was manually read, which is where such a loss would most likely have shown up.")
    lines.append("")

    lines.append("## Full per-commit table (all 160, sorted by date)")
    lines.append("")
    lines.append("| # | SHA | Date | Branch(es) | Subject | Class | Score | Verdict | Note |")
    lines.append("|---|---|---|---|---|---|---|---|---|")
    for i, r in enumerate(rows, 1):
        score = f"{r['found']}/{r['total']}"
        lines.append(f"| {i} | `{r['sha'][:10]}` | {r['date']} | {esc(r['branches'])} | {esc(r['subject'])} | "
                      f"{r['class']} | {score} | **{r['verdict']}** | {esc(r['note'])} |")
    lines.append("")

    with open(out_path, "w") as f:
        f.write("\n".join(lines) + "\n")
    print(out_path)


if __name__ == "__main__":
    main()
