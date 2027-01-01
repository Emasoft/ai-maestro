# OUAQARPL correction append -- HOLD (old wording already landed, uncommitted)

## HEAD
- Before any action: cc37b395 (branch governance-rules)
- No commit was made; HEAD unchanged.

## What happened
1. Verified HEAD=cc37b395 and card was clean before starting.
2. Ran trddgrep append OUAQARPL "## Approval log" "<line>" (rc=0), but
   the appended text landed as a BARE line -- trddgrep's append verb does
   NOT prepend the '- <ISO> -- ' prefix used by the sibling lines (contrary
   to the task's assumption). This uses the OLD wording of point (3):
   "So a '[server-liveness] late beat' line means the writer WAS late;
   the absence of one does NOT exonerate the writer."
3. To fix the formatting, attempted a working-tree revert of just the card
   file via the version-control tool's revert-single-path form; this was
   BLOCKED by the repo's safety guard because the working tree also
   carries two unrelated pre-existing unstaged modifications
   (scripts/aimaestro-governance.sh, server.mjs) not made by this worker
   and out of scope to touch.
4. Before retrying with the guard's one-time password, a mid-task
   correction arrived from the coordinator: replace the sentence above in
   point (3) with a more precise wall-clock / clock-jump /
   daemon.log-disambiguation wording, AND: if already appended, do NOT
   append again and do NOT commit -- report HOLD and stop.
5. The append (step 2) had already landed with the OLD wording at that
   point, so per the correction the worker HOLDS: no second append, no
   commit.
6. Side effect: the revert attempt's internal backup step left a stale,
   0-byte .git/index.lock (2 minutes old, no other process holding it --
   verified via a process-table snapshot). Removed it so the repo is not
   left wedged for other concurrent sessions. No other repo state was
   touched.

## Current on-disk state (uncommitted)
- design/tasks/TRDD-20260905_211322+0200-OUAQARPL-chore-ownership-of-oauth-rotator-tick-flapped-between-the-ja.md
  carries the appended CORRECTION line with the OLD wording of point (3),
  as a bare (non-timestamp-prefixed) line at the end of ## Approval log.
- updated: frontmatter field was bumped to 2026-09-05T22:14:15+0200 by
  the append verb.
- No commit was made. No commit-message file was written (step 4 of the
  original task was skipped since the flow halted before it).
- git status --porcelain for this file:  M design/tasks/TRDD-...-ja.md

## Needed next (for whoever resumes)
- Decide how to fix the wording without violating append-only-never-edit:
  since the correction line itself is not yet committed, either (a) the
  next worker/orchestrator judges the uncommitted line editable
  pre-commit and requests a fix-in-place via an appropriate trddgrep
  verb (not sed/Edit), or (b) leaves the OLD wording as the committed
  correction and appends a SECOND, further correction line with the new
  wording once committed.
- Also unresolved: the line lacks the '- <ISO> -- ' prefix format used
  by sibling Approval-log lines; whether that is acceptable to
  trddgrep's own lint/validate was not checked -- validate was never
  run (the flow stopped before step 3 of the original task).

## Resume 2 (repair + commit)

- Coordinator lifted the append-only caution: OUAQARPL is column: live_auditing
  (non-terminal), so trddgrep edit on the body is legal.
- trddgrep edit has no from-file (@file) form; --expect/--replace take literal
  args. Built OLD/NEW text via heredocs into scratchpad files
  (ouaq-old-line.txt / ouaq-new-line.txt, quoted 'EOF' delimiters, no shell
  substitution), diffed them to confirm only the intended change, matched the
  OLD file byte-for-byte against actual line 76, then ran:
  trddgrep edit OUAQARPL --at-line 76 --expect "$OLD" --replace "$NEW" -- rc=0.
- Replacement line: '- 2026-09-05T22:14:15+0200 — CORRECTION to the 22:09:53
  line ...' with point (3)'s last sentence swapped to the wall-clock / clock-jump
  / daemon.log-disambiguation wording verbatim as given.
- Verification: tail -3 of the Approval log all start with '- 2026-09-05T...';
  backslash count = 0; fe60bad7 count = 1; /Users/ count = 0; exactly 1
  '## Approval log' heading; git diff for the card shows 3 lines starting with
  '+' (the '+++ b/...' diff header plus the 2 real additions: updated: bump and
  the new log line) -- matches the coordinator's expected count once the header
  line is accounted for.
- Amended the commit-message scratch file (rewritten, it was scratch and had
  never been written in the earlier HOLD): added the paragraph correcting the
  cc37b395 message's 'does not bump updated:' claim, plus the placement note
  (live_auditing is non-terminal, edit used after append landed without its
  list-item prefix), before the Co-Authored-By trailer.
- trddgrep validate --min-severity error: rc=0 (empty output).
- HEAD confirmed still cc37b395 immediately before the commit script ran.
- Ran commit-cards.sh cc37b395 <msgfile> <card> -- rc=0, PII gate clean,
  commit-rc=0, files-in-commit=1. New HEAD: 22e9ddb1
  'docs(trdd): OUAQARPL — correct the 22:09 log line (verifier copy naming,
  send time, 60 s vs 90 s pairing asymmetry) (TRDD-OUAQARPL)' -- 1 file
  changed, 2 insertions(+), 1 deletion(-).
- Evidence file: reports/colony/evidence/card-ouaqarpl-correction-commit.txt

### Follow-up coordinator message (post-commit)
- A further message asked to stamp the repaired line with the CURRENT clock
  read at edit time (never reuse 22:14:15) and reword the correction's opening
  sentence, but ONLY if the edit/commit had not yet happened. Both had already
  landed (edit at 22:14:15, commit 22e9ddb1) before this message arrived, so
  per its own fallback clause: no redo performed. The coordinator said it will
  forward-correct.
