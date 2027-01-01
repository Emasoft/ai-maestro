#!/usr/bin/env python3
"""Final triage layer for the NEEDS-MANUAL-REVIEW rows: grep each still-
existing touched file at HEAD for significant keywords pulled from the
commit subject (proxy for "does HEAD's version of this file still deal
with the same topic, even if reworded?"). This is a keyword heuristic,
not a symbol-level read — the report says so; it exists to shrink 82
ambiguous rows down to a short list worth an actual manual look.
"""
import subprocess
import re

REPO = "~/ai-maestro"
DEEP = "/private/tmp/claude-501/-Users-USER-ai-maestro/90bb78e0-15f0-42fa-bb9d-4ff16cf329ea/scratchpad/deep.tsv"

STOP = set("""the a an of to for in on with and or is are was were be been
this that from into your our their as by at it its fix fixes fixed
feat feature refactor chore docs test tests update updates add adds
added remove removes removed change changes changed use uses using
not no yes via now new old file files code work works""".split())


def run(args):
    return subprocess.run(args, cwd=REPO, capture_output=True, text=True, errors="replace")


def keywords(subject):
    subject = re.sub(r"^[a-z]+(\([\w./-]+\))?:\s*", "", subject, flags=re.I)
    words = re.findall(r"[A-Za-z][A-Za-z0-9_-]{3,}", subject)
    out = []
    for w in words:
        lw = w.lower()
        if lw in STOP:
            continue
        out.append(w)
    return out[:8]


def grep_file_for_any(path, terms):
    if not terms:
        return []
    hits = []
    for t in terms:
        r = run(["git", "grep", "-F", "-q", "-e", t, "HEAD", "--", path])
        if r.returncode == 0:
            hits.append(t)
    return hits


def main():
    with open(DEEP) as f:
        rows = [line.rstrip("\n").split("\t") for line in f if line.strip()]

    for r in rows:
        sha, date, branches, subject, cls, found, total, files_s, verdict, note = r
        if verdict != "NEEDS-MANUAL-REVIEW":
            print("\t".join(r))
            continue
        files = [x for x in files_s.split(";") if x]
        terms = keywords(subject)
        all_hits = []
        for path in files:
            ex = run(["git", "cat-file", "-e", f"HEAD:{path}"]).returncode == 0
            if not ex:
                continue
            all_hits += grep_file_for_any(path, terms)
        hit_frac = len(set(all_hits)) / max(1, len(terms))
        found_frac = int(found) / max(1, int(total))
        if hit_frac >= 0.4 or found_frac >= 0.5:
            new_verdict = "OBSOLETE"
            new_note = f"HEAD still discusses the topic (kw-hits {sorted(set(all_hits))}, found {found}/{total}); likely superseded/reworked, not lost"
        else:
            new_verdict = "LOST"
            new_note = f"no topic keywords found in surviving files (terms tried: {terms}); found {found}/{total}"
        print("\t".join([sha, date, branches, subject, cls, found, total, files_s, new_verdict, new_note]))


if __name__ == "__main__":
    main()
