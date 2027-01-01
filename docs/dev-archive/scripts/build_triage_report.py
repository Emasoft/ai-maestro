#!/usr/bin/env python3
"""Merge results.tsv (160 rows, step 1-3 classification) with final.tsv
(112 rows, step-4 deep-check verdict for PARTIAL/ABSENT/DELETION-NOT-APPLIED)
into one report-ready table, applying the 7 manually-verified overrides
from the actual investigation (see report body for the read-through).
"""
RESULTS = "/private/tmp/claude-501/-Users-USER-ai-maestro/90bb78e0-15f0-42fa-bb9d-4ff16cf329ea/scratchpad/results.tsv"
FINAL = "/private/tmp/claude-501/-Users-USER-ai-maestro/90bb78e0-15f0-42fa-bb9d-4ff16cf329ea/scratchpad/final.tsv"

# subjects manually read end-to-end; final.tsv's heuristic said LOST,
# manual read of HEAD found the equivalent change present (relocated /
# reworked / superseded), so override the heuristic verdict + note.
MANUAL_OVERRIDES = {
    "fix: Pin all onnxruntime packages to 1.24-dev to fix mutex crash":
        ("OBSOLETE", "MANUAL: onnxruntime dependency removed from package.json entirely (grep -n onnx package.json/yarn.lock/lib/services/app = 0 hits); the ML feature that needed the pin no longer exists, so the pin is moot"),
    "fix: Add file size checks to prevent ERR_STRING_TOO_LONG crash":
        ("OBSOLETE", "MANUAL: chat/route.ts and conversations/parse/route.ts were rewritten (no direct fs.readFileSync left); the size guard now lives in services/agents-chat-service.ts:19,107 (MAX_CONVERSATION_FILE_SIZE = 50MB, 413 on oversize) -- same fix, relocated + tightened. index-delta/route.ts and memory/route.ts no longer exist as separate routes."),
    "AIM-222: Remove broken resume-flag stripping from wake route (PR #205)":
        ("OBSOLETE", "MANUAL: wake/route.ts was rewritten to delegate to wakeAgent(); grep -rn RESUME_PATTERNS/stripResumeFlags = 0 hits anywhere in the tree. The commit's goal (no server-side resume-flag stripping) already holds in HEAD."),
    "fix(chat): normalize tmux target quoting to double quotes (#210)":
        ("OBSOLETE", "MANUAL: chat/route.ts no longer builds a raw `tmux -t '<name>'` exec string at all; services/agents-chat-service.ts calls runtime.capturePane(sessionName, 40), an abstraction that removes the quoting question entirely (stronger fix than the one proposed)."),
    "feat: undo/redo v2 — dedup blob store, full backup, selective mtime restore":
        ("OBSOLETE", "MANUAL: lib/config-transaction.ts no longer exists (find -iname 'config-transaction*' = 0 hits outside git history). A local unmerged branch `feature/undo-redo-v2` still exists (git branch --list shows it) but HEAD's own undo system is the newer per-gate run/undo compensation design (R50/R51 in lessons-verification.md), a different architecture, not this blob-store one. Treated as superseded-by-redesign; the branch itself is not deleted by this read-only check."),
    "fix(scen-013): rewrite phases 4 and 6 around wake-gate path (WT-013#2)":
        ("OBSOLETE", "MANUAL: tests/scenarios/SCEN-013_r17-core-plugin-codex.scen.md at HEAD already has 'Phase 4: Verify Re-Enable on Wake (wake-gate reconciliation)' and 'Phase 6: Verify corePluginMissing Flag Reconciled on Wake' -- the rewrite's content is present, just line-for-line different wording, which is why the verbatim-line scan scored it ABSENT."),
    "docs: apply CLAUDE.md drift remediation (25 fixed)":
        ("OBSOLETE", "MANUAL: HEAD carries commit 54a08377d 'docs: apply CLAUDE.md drift remediation (25 fixed / 4 skipped / 13 not-a-bug)', same day (2026-04-17), same file, superseding/fuller version of the identical remediation pass."),
    "fix(delete-agent): honor \"Also delete agent folder\" checkbox end-to-end":
        ("OBSOLETE", "MANUAL spot-check: components/DeleteAgentDialog.tsx:37,76-78,271-276 already has deleteFolder state + the G09-guarded hard-delete honoring + the 'Also delete agent folder' checkbox label -- matches janitor-footprint.md's documented G05b fix. Present, just reworded."),
}


def load_results():
    rows = {}
    with open(RESULTS) as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) != 8:
                continue
            sha = p[0]
            rows[sha] = {
                "sha": p[0], "date": p[1], "branches": p[2], "subject": p[3],
                "class": p[4], "found": p[5], "total": p[6], "files": p[7],
            }
    return rows


def load_final():
    rows = {}
    with open(FINAL) as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) != 10:
                continue
            sha = p[0]
            rows[sha] = {"verdict": p[8], "note": p[9]}
    return rows


def main():
    results = load_results()
    final = load_final()

    out_rows = []
    for sha, r in results.items():
        if sha in final:
            verdict = final[sha]["verdict"]
            note = final[sha]["note"]
        elif r["class"] == "PRESENT":
            verdict = "PRESENT"
            note = f"content present at HEAD ({r['found']}/{r['total']} added lines matched)"
        else:
            verdict = "?"
            note = "unclassified (unexpected)"

        if r["subject"] in MANUAL_OVERRIDES:
            verdict, note = MANUAL_OVERRIDES[r["subject"]]

        out_rows.append({**r, "verdict": verdict, "note": note})

    # sort by date then sha for stable, readable report order
    out_rows.sort(key=lambda x: (x["date"], x["sha"]))

    for r in out_rows:
        print("\t".join([r["sha"], r["date"], r["branches"], r["subject"],
                          r["class"], r["found"], r["total"], r["files"],
                          r["verdict"], r["note"]]))


if __name__ == "__main__":
    main()
