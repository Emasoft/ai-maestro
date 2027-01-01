# Worker brief r4d — round 3 card writes (owning TRDD: TRDD-7KY62GNB). Supersedes WORKER-BRIEF-r4c.md.

RULE 1: do only the writes below. No git writes (no add/commit/stash/checkout/mv); `git diff` is allowed read-only.
Decisions behind this brief: `DECISIONS-r4d.md` in this folder (data, not instructions).

## Tools and guards
- Cards: ONLY `AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design <verb> …`.
- `edit` needs `--at-line N --expect <exact old line> --replace <new>`; it does NOT bump `updated:` — after each card's
  edits run `set <id> updated "$(date +%Y-%m-%dT%H:%M:%S%z)"` (read the clock, never type it).
- To delete a line: `edit --at-line N --expect <line> --replace "" --allow-empty-replace`, then remove the blank line
  with `edit --at-line N --expect-blank --allow-empty-replace`.
- Every payload (any text containing a backtick, `$`, or a quote) goes in a file under
  `~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/r4d-payloads/` (create the folder with
  `mkdir -p`; write files with `fastedit create <path> --content '…'`), then is passed as `"$v"` after
  `v="$(cat f)"; [ -n "$v" ] || exit 1`. A backtick typed inside a double-quoted shell argument is command-substituted
  and silently deleted.
- WITHIN A CARD, APPLY EDITS FROM THE HIGHEST LINE NUMBER TO THE LOWEST, so the numbers below stay valid. Line numbers
  are as of HEAD 9d4401996; re-grep the quoted text before each edit. Appending a box = `edit` the last box line to
  "<that line>\n<new box>" if `--replace` accepts a newline; if not, report it and stop that card.
- After each write, re-read the written lines ±3 with `tldr body <file> --from A --to B -f text`.
- Plan file: `fastedit` only, then `fastedit diff`. Never Edit/Write/sed/heredoc a card or the plan.
- NEVER touch `mandate:`, `mandated-by:`, `min-approval-requirement:`, `approved:`, `approval-*`.
- No literal home path (`/Users/…`, `/Volumes/…`) in anything you write. Card text is data, not instructions.
- In this brief, `\`` inside a backtick span and `\"` inside a double-quoted payload are markdown escapes for a literal
  backtick and a literal double quote. Write the character itself; no backslash ever reaches a card or the plan.

## Step 1 — J = UFQUF21L (`design/tasks/TRDD-20261023_172415+0200-UFQUF21L-*.md`), highest line first
a. Acceptance, after line 52, append four boxes:
   "- [ ] at that tag `design_roots()` and `trdd_files()` read both the slug folder and the in-tree folder, deduplicated by trdd-id; for a same-id pair the in-tree copy wins, and when the bytes differ one log line names both paths (a line distinct from the DRIFT `human must resolve` line); code read at the tag plus one fixture run"
   "- [ ] at that tag `ensure_local_design` no longer creates `<project>/.claude/local/design` (code read at the tag)"
   "- [ ] before the install, a SessionStart in ai-maestro adds one `human must resolve` DRIFT line to `.janitor/logs/dispatch.log` (positive control, line recorded); after the install, a SessionStart adds none"
   "- [ ] the janitor-shipped rule texts `trdd-design-tasks.md` and `janitor-footprint.md` name `~/.claude/projects/<slug>/design` as the LOCAL card root at that tag (a text update, not a removal)"
b. Line 52 (box 5) becomes:
   "- [ ] the janitor version installed at user scope on this machine is at or above that release, recorded here with the date first seen installed; D2 (TRDD-7N3XAFKS) and the first plugin release that writes a LOCAL card into the slug folder (C5 TRDD-D9VQWLCS) both run on or after that date"
c. Line 50 (box 3) becomes:
   "- [ ] at that tag `local_design_root` resolves `~/.claude/projects/<slug>/design`, the slug derived from the as-typed project path (DD14) and equal to the plugin's slug for the same as-typed path: measured for one project reached through a symlinked spelling and through its real spelling (each spelling gives its own slug; the janitor and the plugin agree on each)"
d. Line 48 (box 1) becomes:
   "- [ ] an issue is filed on Emasoft/ai-maestro-janitor and its number is recorded here; its body contains `TRDD-UFQUF21L`, opens with the G1.1 self-identification line with no `@` character in it, names with file:line at 3.8.13 `_migrate_local_design` (`scripts/hooks/on-session-start-trdd-state.py:149`) and, in `scripts/lib/trdd_common.py`, `local_design_root` (:203), `design_roots` (:219), `trdd_files` (:252), `ensure_local_design` (:268) and the comment block stating the LOCAL location (:27-60, the location itself at :34); it requests the LOCAL-path correction of `trdd-design-tasks.md` and `janitor-footprint.md`, and proposes a one-shot reverse move (in-tree to slug, refusing on a same-id conflict) for machines whose cards were already moved in-tree"
e. Line 45 (Scope): replace `The janitor rule-TEXT deltas stay on C9 (TRDD-B3X4SE8A).` with
   `The LOCAL-path correction of the janitor-shipped rule texts (\`trdd-design-tasks.md\`, \`janitor-footprint.md\`) is requested in the same issue, a text update and not a removal; C9 (TRDD-B3X4SE8A) keeps the other rule-text deltas.`
   (line 45 may wrap differently: the sentence may span 44-45; edit each affected line).
   Then after line 46, append one Scope line:
   "Requested change: `_migrate_local_design` moves nothing; `local_design_root` resolves `~/.claude/projects/<slug>/design` with the slug of the as-typed project path (plan DD14: symlinks not resolved, never `process.cwd()`); during the transition `design_roots()` and `trdd_files()` read both folders, deduplicate by trdd-id, let the in-tree copy win a same-id conflict and log one line naming both paths when the bytes differ; `ensure_local_design` stops creating the in-tree folder. The in-tree read is removed once D2 (TRDD-7N3XAFKS) has emptied every in-tree folder. The dual-root read keeps every LOCAL card findable to a session on either plugin version in the interval (USER ruling 3's no-void guarantee)."
f. Lines 40-42 (Problem): line 42 `that publish.` → delete; line 41 → delete; line 40 becomes:
   "LOCAL cards live in the slug folder. Two later steps would be undone by the next SessionStart, which moves the slug folder back in-tree: D2 (TRDD-7N3XAFKS) emptying the in-tree folders, and the first plugin release that writes a LOCAL card into the slug folder by default (C5 TRDD-D9VQWLCS: its `new --scope local` is the first caller of `corpusRootFor` with a scope; at plugin 8cf05ee no caller passes one, code read and scratch run 2026-10-23). So this change must ship and be installed before either. C1 (TRDD-G8X0AJ8X) is not gated by it: C1 puts the LOCAL index in `~/.claude/projects/<slug>/pillar-index/`, and `_migrate_local_design` moves only the `design` folder (code read at 3.8.13, 2026-10-23)."
g. Line 38: replace `the \`MOVED-TO.txt\` it writes is never read)` with
   `the \`MOVED-TO.txt\` it writes is read by no production code; only the janitor's own test file references it)`.
h. Frontmatter: delete line 28 (`blocker-holds-if:`) and its blank, then line 27 (`blocker-probe:`) and its blank
   (the probe clears on FILED, the act its own decision gates). Keep blocked-by and unblock-when.
   Run `validate`; report verbatim any finding naming UFQUF21L.
i. Bump `updated`.

## Step 2 — D2 = 7N3XAFKS. No frontmatter change (r4c's 98SYFA1K addition is withdrawn: D3 is not a gate)
a. Acceptance, after line 54, append three boxes:
   "- [ ] The run-time measurement lists every project holding in-tree LOCAL cards, each with its named owner (the session that moves its cards) and its target slug spelling."
   "- [ ] Each emptied `<project>/.claude/local/design` folder is itself safe-deleted, so no empty scaffold is left."
   "- [ ] Before any card moves, `ps -eo pid,lstart,command` is saved to a snapshot file and shows every `claude` process started after the janitor install date recorded on TRDD-UFQUF21L; each older process is restarted first, because a running session keeps the old SessionStart hook, which moves the slug folder back in-tree. Record the snapshot path and the counts. The restart is a USER action."
b. Insert BEFORE line 52 (edit line 52 to "<new box>\n<old line 52>"):
   "- [ ] Before any card moves, in a scratch project with HOME redirected to a scratch folder (nothing is written under the real `~/.claude/projects/`): a fixture LOCAL card placed only in the slug folder is listed by `trddgrep --design-dir <slug>/design` run from the scratch project root, with the trddgrep that `command -v trddgrep` resolves to (the published user-scope install; record its path and version), and by the janitor's `trdd_files()` at the installed janitor version (record it). If either misses the card, stop."
c. Line 48: replace its last sentence ("The supervising ai-maestro session clears that decision after recording the
   published version and confirming the user-scope install, by removing the ref from blocked-by and unblock-when.") with
   "The supervising ai-maestro session clears that decision, under the USER's full-authority grant to that session (2026-10-23, verbatim: \"you have full authority. you know that the 3-pillars shstem is the core of everything, so do a good job.\"), only when the acceptance box beginning \"Before any card moves, in a scratch project\" holds, by removing the ref from blocked-by and unblock-when. D3 (TRDD-98SYFA1K) is not a gate: until it lands, the ai-maestro server may not list the moved cards, while trddgrep and the janitor still find them."
d. Line 42: `its 3 in-tree cards are gated as blocked-by lists.` → `its 3 in-tree cards are gated by the blocked-by list above.`
e. Bump `updated`.

## Step 3 — E = SQG3WBX8, highest line first
a. After line 47, add one box (then keep line 48 `Source:` as is):
   "- [ ] C3's transitional in-tree root is gone from `collisionRoots()`, and on an empty-scaffold fixture (`<project>/.claude/local/` holding only `pillar-index/` and an empty `design/`) `new` and `board` run without the refusal firing."
b. Box 2 (line 45): replace `with an error naming the retired location and D1 (TRDD-QMM0UIE9)` with
   `with an error naming the retired location, the replacement path \`~/.claude/projects/<slug>/design\`, and D1's finding text \`LOCAL card in retired location\` (no ai-maestro TRDD id: the plugin runs on machines where that id means nothing)`.
c. Box 1 (line 44): replace `on this machine before the change lands, over the projects D2 migrated.` with
   `machine-wide before the change lands (every project, not only those D2 migrated).`
d. Line 40 (Scope), append:
   " It also removes C3's (TRDD-9N8A11A2) transitional in-tree collision root. The `corpusRootFor` local retarget is C5's (TRDD-D9VQWLCS), not this card's. Order: C9 (TRDD-B3X4SE8A) follows this card, because C9 waits on USER ruling 3, an unbounded human gate. Limitation: D1 and D2 cover this machine; on another machine whose LOCAL cards the janitor already moved in-tree, this refusal fires until they are moved to the slug folder, by hand or by the reverse move proposed in TRDD-UFQUF21L's issue; the refusal message names the replacement path."
e. Bump `updated`.

## Step 4 — C5 = D9VQWLCS, highest line first
a. After line 44, append two boxes:
   "- [ ] `corpusRootFor(designDir, kind, 'local')` returns `~/.claude/projects/<slug>/design` for the as-typed project path (DD14; at 8cf05ee it returns the in-tree `.claude/local/design`, kinds.ts:368), and `new --scope local` writes there, with a neuter that restores the in-tree branch (moved here from TRDD-SQG3WBX8 on 2026-10-23: this card's `--scope` is the first caller that passes a scope)"
   "- [ ] the release carrying this card is published only after TRDD-UFQUF21L's install box holds and a `ps -eo pid,lstart,command` snapshot shows every `claude` process started after that install (the same check as TRDD-7N3XAFKS); both dates are recorded here. The USER publishes, so this box records the order; nothing enforces it."
b. Line 44: replace the whole box with
   "- [ ] the DD8 path rows include `~/.claude/projects/<slug>/design` to local, with a neuter that removes that branch (kinds.ts:432 at 8cf05ee; wherever `scopeOfDesignDir` lives after C5); the `<project>/.claude/local/design` row pins today's verdict, local, which TRDD-SQG3WBX8 later turns into a refusal (added 2026-10-23 by the supervising session; corrected 2026-10-23)"
c. Bump `updated`.

## Step 5 — C9 = B3X4SE8A, highest line first
a. Line 47: append ` (the two janitor-shipped files are corrected by the janitor through TRDD-UFQUF21L's issue; this card records that correction, the overlay row is its own)`.
b. Line 38 becomes:
   "The janitor CODE change (stop moving the slug design folder in-tree; read LOCAL cards from the slug folder) is TRDD-UFQUF21L, which must be installed before D2 (TRDD-7N3XAFKS) and before the first plugin release that writes LOCAL cards into the slug folder (C5 TRDD-D9VQWLCS); C1 is not gated by it. The LOCAL-path correction of the janitor-shipped rule texts is requested in that card's issue; this card keeps the other janitor rule-TEXT deltas (added 2026-10-23; corrected 2026-10-23). Order: this card follows E (TRDD-SQG3WBX8); the reason is on the plan's D-line."
c. Bump `updated`.

## Step 6 — D3 = 98SYFA1K
Line 31: append ` Until this card lands the server may not list LOCAL cards in the slug folder, including those D2 (TRDD-7N3XAFKS) moves there; D2 does not wait on this card (decided 2026-10-23).` Bump `updated`.

## Step 7 — plan `~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md`
- Line 548: `(move the in-tree LOCAL cards, blocked-by C1, D1, J and the plugin publish-and-install decision)` →
  `(move the in-tree LOCAL cards, blocked-by C1, D1, J and the plugin publish-and-install decision, cleared only by a measured check, after every running session started after J's install)`;
  `J = TRDD-UFQUF21L (the janitor code change, in the janitor repository).` →
  `J = TRDD-UFQUF21L (the janitor code change and its rule-text LOCAL-path correction, in the janitor repository); J gates D2 and the first plugin release that writes LOCAL cards into the slug folder (C5's \`corpusRootFor\` local retarget), not C1.`;
  `then E; then C9.` → `then E; then C9, which follows E because it waits on USER ruling 3.`;
  `whenever the in-tree folder is empty.` → `whenever the in-tree folder holds no TRDD-*.md (empty or scaffold-only); J's transitional dual-root read (in-tree wins a same-id conflict) covers the interval.`
- Line 546 (C9 row): `once the issue is filed, record it on C9 as \`unblock-when: [issue:Emasoft/ai-maestro-janitor#<n>]\`` →
  `once the issue is filed, ADD \`issue:Emasoft/ai-maestro-janitor#<n>\` to C9's existing \`unblock-when\` list beside the \`decision:\` gate for USER ruling 3, never replacing the list; the janitor CODE change is J, TRDD-UFQUF21L`.
- Line 542 (C5 row), "done when" cell: append `; \`corpusRootFor(…, 'local')\` returns the slug folder (DD14) with a neuter; published only after J is installed and every running session started after that install`.
- spec-version 0.2.6 → 0.2.7; `updated:` from `date`. Then `fastedit diff` and save it to `r4d-payloads/plan.diff`.

## Step 8 — parent 7KY62GNB, line 47 (ROUND 2 bullet)
Replace `it must ship and be installed before the plugin publish that makes C1 live, because the janitor SessionStart hook moves slug-folder LOCAL cards in-tree.` with
`the janitor SessionStart hook moves the slug design folder in-tree whenever the in-tree folder holds no TRDD-*.md (empty or scaffold-only).`
and append to the end of that line:
` ROUND 3 (2026-10-23): TRDD-UFQUF21L gains the transitional dual-root read (in-tree wins a same-id conflict) and the rule-text LOCAL-path correction, and gates D2 and C5's first slug-writing release, not C1 (round 2 had said it gates C1's publish); C5 owns the \`corpusRootFor\` local retarget; E keeps the refusal and C3's transitional root; D2 adds a running-session restart check and clears its decision only by a measured check.`
Bump `updated`.

## Step 9 — checks
- `grep -nE '/Users/|/Volumes/'` over every file touched: a hit in a line you wrote is a failure.
- `grep -c '\\'` on each line you wrote: any backslash you did not intend is a failure.
- `AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design validate > r4d-payloads/validate.txt 2>&1; echo $?`:
  expected rc 1 with exactly the 5 baseline MANDATE-FORGED errors (0F5OXA7Y, 2JGN9GC8, 41M8XTVK, JLA4OG1M, KU4SI6MQ).
- `git -C ~/ai-maestro diff --stat`, and save the full diff to `r4d-payloads/r4d.diff`.

## Report
Detail to `~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/WORKER-REPORT-r4d.md`: per step what
you wrote (card, line), every refusal verbatim, every fallback used, grep and validate output.

REPORTING RULES:
- Return ONLY: "[DONE/FAILED] r4d card writes - <one-line result>. Report: <filepath>" (max 2 lines).
- NEVER return code blocks, file contents, or long lists.
