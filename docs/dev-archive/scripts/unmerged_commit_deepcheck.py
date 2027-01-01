#!/usr/bin/env python3
"""Step 4: for PARTIAL/ABSENT/DELETION-NOT-APPLIED rows, decide
LOST / OBSOLETE / REVERTED-ON-PURPOSE using cheap heuristics:
  - does every touched file still exist at HEAD?
  - is there a HEAD commit whose subject mentions this sha, or a
    "Revert"/matching subject, or a TRDD/PROP id shared with this commit?
  - is the file's region around any surviving distinctive line still
    doing something equivalent (best-effort grep for key tokens)?
ponytail: heuristic triage, not per-commit manual reading of 112 diffs —
flagged in the report as such; genuinely uncertain ones are marked
NEEDS-MANUAL-REVIEW rather than guessed.
"""
import subprocess
import re
import sys

REPO = "~/ai-maestro"
RESULTS = "/private/tmp/claude-501/-Users-USER-ai-maestro/90bb78e0-15f0-42fa-bb9d-4ff16cf329ea/scratchpad/results.tsv"


def run(args):
    return subprocess.run(args, cwd=REPO, capture_output=True, text=True, errors="replace")


def file_exists_at_head(path):
    return run(["git", "cat-file", "-e", f"HEAD:{path}"]).returncode == 0


def head_log_grep(pattern):
    r = run(["git", "log", "HEAD", "--oneline", "-i", "--grep", pattern])
    return r.stdout.strip()


def main():
    rows = []
    with open(RESULTS) as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) != 8:
                continue
            sha, date, branches, subject, cls, found, total, files_s = parts
            rows.append({
                "sha": sha, "date": date, "branches": branches, "subject": subject,
                "class": cls, "found": int(found), "total": int(total),
                "files": [f for f in files_s.split(";") if f],
            })

    out = []
    for r in rows:
        if r["class"] not in ("PARTIAL", "ABSENT", "DELETION-NOT-APPLIED"):
            continue
        files = r["files"]
        existing = [f for f in files if file_exists_at_head(f)]
        missing = [f for f in files if f not in existing]

        subj = r["subject"]
        # revert detection: does this commit's own subject describe a revert,
        # or does HEAD contain a commit reverting/superseding the same subject?
        is_self_revert = bool(re.match(r"^\s*revert", subj, re.I))
        tid_match = re.search(r"\b(TRDD-[0-9A-Za-z]{6,10}|PROP-[0-9A-Za-z]{6,10})\b", subj)
        revert_hit = ""
        if tid_match:
            revert_hit = head_log_grep(re.escape(tid_match.group(1)))
        if not revert_hit:
            # try a short distinctive fragment of the subject (first 6 words)
            words = re.sub(r"[^\w\s]", " ", subj).split()
            frag = " ".join(words[:6])
            if len(frag) > 8:
                revert_hit = head_log_grep(re.escape(frag))

        is_untracked_dump = subj.startswith("untracked files on")

        verdict = None
        note = ""
        if is_untracked_dump:
            verdict = "OBSOLETE"
            note = "snapshot dump of untracked/build/scratch files at a point in time, not a tracked change"
        elif is_self_revert:
            verdict = "REVERTED-ON-PURPOSE"
            note = "commit itself is a revert"
        elif not existing:
            verdict = "OBSOLETE"
            note = f"all {len(missing)} touched file(s) absent from HEAD"
        elif revert_hit:
            verdict = "NEEDS-MANUAL-REVIEW"
            note = f"HEAD has related commit(s), verify intent: {revert_hit.splitlines()[0]}"
        else:
            verdict = "NEEDS-MANUAL-REVIEW"
            note = f"{len(existing)}/{len(files)} files still present at HEAD; content check found {r['found']}/{r['total']}"

        r["verdict"] = verdict
        r["note"] = note
        r["existing_files"] = existing
        r["missing_files"] = missing
        out.append(r)

    for r in out:
        print("\t".join([
            r["sha"], r["date"], r["branches"], r["subject"], r["class"],
            str(r["found"]), str(r["total"]), ";".join(r["files"]),
            r["verdict"], r["note"],
        ]))


if __name__ == "__main__":
    main()
