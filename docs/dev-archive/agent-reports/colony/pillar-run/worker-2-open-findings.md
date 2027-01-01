# worker-2 — open-findings pass (STALE-COLUMN / APPROVAL-*)

Before: 7 findings. After: 4 findings (3 cleared).

## Cleared (3)

### U9UNWXMV (APPROVAL-UNAPPROVED-IN-WORK-ZONE)
`approved: false` was stale. STATE block explicitly records "USER GAVE THE GO
(2026-07-18): implement", and Phase 1a/1b already landed under that go
(commits `06d9f439`, `ab749309`, verified real via `git cat-file -t`). Set
`approved: true`, `approval-judge: user`, `approval-datetime` = the card's own
`created:` timestamp (no finer-grained time recorded anywhere on the card).
Added an `## Approval log` line documenting the correction.

### HW72YBZW (APPROVAL-NO-JUDGE)
`approved: true` but no judge recorded. The card's own `## Approval log`
already reads "2026-07-31T17:08:43+0200 — APPROVED by USER". Added
`approval-judge: user`, `approval-datetime: 2026-07-31T17:08:43+0200` (copied
verbatim from the existing log line).

### ZUAFN6PB (APPROVAL-NO-JUDGE)
Self-mandate (`mandate: true`, `mandated-by: self`, `min-approval-requirement:
none`) with no `## Approval log` section at all. Added
`approval-judge: ai-maestro`, `approval-datetime` = `created:`, plus a new
`## Approval log` section recording the self-mandate (matches the
convention used elsewhere in the corpus for `mandated-by: self` cards).

## Reported unfixable within this worker's scope (4)

### 979DBDAA (STALE-COLUMN) — false positive, no action
STATE block opens with "PLAN ONLY — NOT yet built" and repeats "Still PLAN
ONLY" later; `implementation-commits:` is absent from frontmatter entirely.
Nothing in the card supports "finished". The detector's heuristic misfired
(likely on words like "confirmed"/"resolved" inside the design-synthesis
prose). Column `design` is correct as-is; no edit made.

### 2XV78BND (STALE-COLUMN) — false positive, no action
The card's own `## Approval log` reads: "APPROVED by ASSISTANT-MANAGER
(min-approval-requirement: manager), §D4 APPROVAL-UNAPPROVED-IN-WORK-ZONE
drain. **Column stays as-is per the ruling.**" A MANAGER already explicitly
ruled the column should remain `todo`. Column is correct as-is; no edit made.

### 78J4I4QS (STALE-COLUMN) — genuine conflict between two rules, not resolved
Card is deployed, live-verified, and every gating acceptance box is checked
(commits `6eef63fe`, `fcd0fa5b`, `4982a3f1` all verified as real commits).
Only one acceptance box remains open — the dashboard banner — and the card's
own text calls it "explicitly not gating". Moving `column: ai_review` →
`complete` would violate the terminal-column checklist gate (every `- [ ]`
box must be checked before a terminal column). Ticking that box myself would
fabricate a check that never ran (forbidden). Resolving this cleanly needs
splitting the banner into its own follow-up TRDD, which is outside this
worker's authorized scope (I was not asked to create new TRDDs). Left as-is.

### JDEQSPOG (APPROVAL-UNAPPROVED-IN-WORK-ZONE) — correct fix identified, blocked by scope rule
Card is genuinely unapproved: its own `## Approval log` says "FILED, not
approved. Analysis is Tier 0; promotion is USER-gated." `min-approval-
requirement: user`, `approved: false`, sitting in `design/tasks/` with
`column: todo`. The textbook-correct fix per the approval-tiers rule is to
`git mv` it into `design/proposals/` and set `column: proposal`. My task
instructions explicitly forbid moving files ("Do not commit, push, or move
files"), so I could not perform the required folder move; changing only the
`column:` field without the move would create a zone/column mismatch (a
different, worse defect). Left as-is; flagging for a worker with move
authority.
