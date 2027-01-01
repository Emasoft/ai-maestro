#!/usr/bin/env python3
"""Read-only content-presence check for unmerged commits.
ponytail: no framework, straight subprocess calls to git. Upgrade to
GitPython if this needs to run against many repos.
"""
import subprocess
import sys
import re
from collections import defaultdict

REPO = "~/ai-maestro"
INPUT = "/tmp/claude-local-uniq.txt"


def run(args, **kw):
    return subprocess.run(args, cwd=REPO, capture_output=True, text=True,
                           errors="replace", **kw)


def is_trivial(line: str) -> bool:
    s = line.strip()
    if not s:
        return True
    if s in ("{", "}", "(", ")", "[", "]", "};", "),", "],", "{}", "()"):
        return True
    if len(s) < 12:
        return True
    # pure comment delimiter lines
    if re.fullmatch(r"[/*#\-=]+", s):
        return True
    return False


def parse_diff_added_lines(diff_text: str):
    """Return {filepath: [added_line, ...]} and also deleted-only info."""
    added = defaultdict(list)
    deleted = defaultdict(list)
    cur_file = None
    is_binary = False
    for line in diff_text.splitlines():
        if line.startswith("diff --git "):
            cur_file = None
            is_binary = False
            continue
        if line.startswith("Binary files"):
            is_binary = True
            continue
        if line.startswith("+++ "):
            path = line[4:].strip()
            if path == "/dev/null":
                cur_file = None
            else:
                cur_file = path[2:] if path.startswith(("a/", "b/")) else path
            continue
        if line.startswith("--- "):
            continue
        if cur_file is None or is_binary:
            continue
        if line.startswith("+++") or line.startswith("---"):
            continue
        if line.startswith("+"):
            content = line[1:]
            if not is_trivial(content):
                added[cur_file].append(content)
        elif line.startswith("-"):
            content = line[1:]
            if not is_trivial(content):
                deleted[cur_file].append(content)
    return added, deleted


def file_exists_at_head(path: str) -> bool:
    r = run(["git", "cat-file", "-e", f"HEAD:{path}"])
    return r.returncode == 0


def line_present_in_head(line: str, path: str, path_exists: bool) -> bool:
    if path_exists:
        r = run(["git", "grep", "-F", "-q", "-e", line, "HEAD", "--", path])
        if r.returncode == 0:
            return True
        return False
    else:
        r = run(["git", "grep", "-F", "-q", "-e", line, "HEAD"])
        return r.returncode == 0


MAX_LINES_PER_FILE = 40  # ponytail: bounds worst case runtime; sampled evenly, noted in report


def sample(lines):
    if len(lines) <= MAX_LINES_PER_FILE:
        return lines
    step = len(lines) / MAX_LINES_PER_FILE
    return [lines[int(i * step)] for i in range(MAX_LINES_PER_FILE)]


def classify_commit(sha: str):
    r = run(["git", "show", "--format=", "--unified=0", sha])
    diff_text = r.stdout
    added_full, deleted_full = parse_diff_added_lines(diff_text)
    added = {p: sample(v) for p, v in added_full.items()}
    deleted = {p: sample(v) for p, v in deleted_full.items()}

    total_added = sum(len(v) for v in added.values())
    files = sorted(set(list(added.keys()) + list(deleted.keys())))

    if total_added == 0:
        # deletion-only or purely trivial diff
        if not deleted:
            return "NO-ADDITIONS", 0, 0, files, {}
        # check whether deleted lines are still present in HEAD -> not applied
        still_present = 0
        total_del = 0
        detail = {}
        for path, lines in deleted.items():
            exists = file_exists_at_head(path)
            found = 0
            for ln in lines:
                total_del += 1
                if line_present_in_head(ln, path, exists):
                    found += 1
                    still_present += 1
            detail[path] = (found, len(lines))
        if total_del == 0:
            return "NO-ADDITIONS", 0, 0, files, {}
        frac = still_present / total_del
        if frac >= 0.5:
            return "DELETION-NOT-APPLIED", 0, total_del, files, detail
        return "NO-ADDITIONS", 0, total_del, files, detail

    found_total = 0
    detail = {}
    for path, lines in added.items():
        exists = file_exists_at_head(path)
        found = 0
        for ln in lines:
            if line_present_in_head(ln, path, exists):
                found += 1
        found_total += found
        detail[path] = (found, len(lines))

    score = found_total / total_added
    if score >= 0.8:
        cls = "PRESENT"
    elif score >= 0.3:
        cls = "PARTIAL"
    else:
        cls = "ABSENT"
    return cls, found_total, total_added, files, detail


def main():
    rows = []  # (sha, date, branch, subject)
    seen = {}
    order = []
    with open(INPUT) as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            parts = line.split("|", 3)
            if len(parts) != 4:
                continue
            sha, date, branch, subject = parts
            rows.append((sha, date, branch, subject))
            if sha not in seen:
                seen[sha] = {"date": date, "branches": [branch], "subject": subject}
                order.append(sha)
            else:
                seen[sha]["branches"].append(branch)

    results = []
    for i, sha in enumerate(order, 1):
        info = seen[sha]
        cls, found, total, files, detail = classify_commit(sha)
        results.append({
            "sha": sha,
            "date": info["date"],
            "branches": info["branches"],
            "subject": info["subject"],
            "class": cls,
            "found": found,
            "total": total,
            "files": files,
            "detail": detail,
        })
        print(f"[{i}/{len(order)}] {sha[:10]} {cls} ({found}/{total}) {info['subject'][:60]}",
              file=sys.stderr)

    # emit TSV to stdout for the report-writer step
    for r in results:
        print("\t".join([
            r["sha"], r["date"], ";".join(r["branches"]), r["subject"],
            r["class"], str(r["found"]), str(r["total"]),
            ";".join(r["files"]),
        ]))


if __name__ == "__main__":
    main()
