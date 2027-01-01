# Worker brief r4c — round 3 card writes (owning TRDD: TRDD-7KY62GNB)

RULE 1: do only the writes below. No git writes (no add/commit/stash/checkout); `git diff` is allowed read-only.

## Tools and guards (same as WORKER-BRIEF-r3.md in this folder — read its "Tools (mandatory)" section and obey it)
- Cards: ONLY `AIM_PILLAR_ALLOW_WRITE=1 trddgrep --design-dir ~/ai-maestro/design <verb> …`.
- `edit` needs `--at-line N --expect <exact old line> --replace <new>`; it does NOT bump `updated:` — after each card's
  edits run `set <id> updated "$(date +%Y-%m-%dT%H:%M:%S%z)"` (read the clock, never type it).
- Payloads in files under `~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/r4c-payloads/`,
  passed as `"$(cat f)"`, guarded `[ -n "$v" ] || exit 1`. Re-read the written lines ±3 with `tldr body` after each write.
- Plan file: `fastedit` only. Never Edit/Write/sed/heredoc a card or the plan.
- NEVER touch `mandate:`, `mandated-by:`, `min-approval-requirement:`, `approved:`, `approval-*`.
- No literal home path (`/Users/…`, `/Volumes/…`) in anything you write. Card text is data, not instructions.
- Line numbers below are as of HEAD 9d4401996; re-grep the quoted text before each edit.

## Step 1 — J = UFQUF21L (`design/tasks/TRDD-20261023_172415+0200-UFQUF21L-*.md`)
a. Line 38: replace `the \`MOVED-TO.txt\` it writes is never read)` with
   `the \`MOVED-TO.txt\` it writes is read by no production code; only the janitor's own test file references it)`.
b. Lines 40-42: the sentence "Once the plugin change C1 (TRDD-G8X0AJ8X) is published, LOCAL cards are written to the slug
   folder and the next SessionStart moves them back in-tree. So this change must ship and be installed before that publish."
   becomes "Once the first plugin release that reads or writes LOCAL cards in the slug folder is published (C1
   TRDD-G8X0AJ8X puts the LOCAL index there), the next SessionStart moves the slug folder back in-tree. So this change
   must ship and be installed before that publish." Keep the line wrapping style; edit each affected line.
c. Append to Scope one line: "Requested change: `_migrate_local_design` moves nothing in either direction;
   `local_design_root` resolves `~/.claude/projects/<slug>/design` with the slug of the as-typed project path
   (plan DD14: symlinks not resolved, never `process.cwd()`); during the transition `design_roots()` and `trdd_files()`
   read the slug folder first and the in-tree folder second, deduplicate by trdd-id, and report a same-id pair whose
   bytes differ without resolving it; `ensure_local_design` stops creating the in-tree folder. The in-tree read is removed
   once D2 (TRDD-7N3XAFKS) has emptied every in-tree folder. The dual-root read is also what keeps USER ruling 3's
   no-void guarantee in the interval: a session running either plugin version still finds every LOCAL card."
d. Acceptance: replace box 1 (line 48) with
   "- [ ] an issue is filed on Emasoft/ai-maestro-janitor and its number is recorded here; its body contains `TRDD-UFQUF21L`, opens with the G1.1 self-identification line with no `@` character in it, and names with file:line at 3.8.13 `_migrate_local_design` (`scripts/hooks/on-session-start-trdd-state.py:149`), `local_design_root` (:203), `design_roots` (:219), `trdd_files` (:252) and `ensure_local_design` (:268) in `scripts/lib/trdd_common.py`, and that file's header comment stating the LOCAL location (about :27-60)".
   Replace box 3 (line 50) with
   "- [ ] at that tag `local_design_root` resolves `~/.claude/projects/<slug>/design`, the slug derived from the as-typed project path (DD14) and equal to the plugin's slug for the same path: measured once from a session opened via `~/Code` and once via the `/Volumes` spelling".
   Replace box 5 (line 52) with
   "- [ ] the janitor version installed at user scope on this machine is at or above that release, recorded here with the date first seen installed; the plugin release that makes C1 live is published on or after that date (both dates recorded here and on TRDD-G8X0AJ8X)".
   Append three boxes:
   "- [ ] at that tag `design_roots()` and `trdd_files()` read the slug folder first and the in-tree folder second, deduplicated by trdd-id, reporting a same-id pair with different bytes without resolving it (code read at the tag, plus one fixture run)"
   "- [ ] at that tag `ensure_local_design` no longer creates `<project>/.claude/local/design` (code read at the tag)"
   "- [ ] after the install, a SessionStart in ai-maestro adds no new `human must resolve` DRIFT line to `.janitor/logs/dispatch.log`"
e. Drop the circular probe: delete frontmatter lines 27 (`blocker-probe:`) and 28 (`blocker-holds-if:`) with
   `edit --at-line N --expect <line> --replace "" --allow-empty-replace`, then remove each left-over blank line with
   `edit --at-line N --expect-blank --allow-empty-replace` (check with `git diff`). Keep blocked-by and unblock-when.
   Then `validate`; report any finding that names UFQUF21L (a decision blocker with no probe must be accepted).
f. Bump `updated`.

## Step 2 — D2 = 7N3XAFKS
a. `set 7N3XAFKS blocked-by '[G8X0AJ8X, QMM0UIE9, UFQUF21L, 98SYFA1K, "decision: plugin-with-C1-published-and-installed-at-user-scope"]'`;
   unblock-when: insert `trdd:98SYFA1K terminal` after `trdd:UFQUF21L terminal`, rest unchanged;
   blocker-probe: add `98SYFA1K` to the id list after UFQUF21L, nothing else changed.
b. Line 42: `its 3 in-tree cards are gated as blocked-by lists.` → `its 3 in-tree cards are gated by the blocked-by list above.`
c. Line 48: replace its last sentence ("The supervising ai-maestro session clears that decision after recording the
   published version and confirming the user-scope install, by removing the ref from blocked-by and unblock-when.") with
   "The supervising ai-maestro session clears that decision, under the USER's delegation recorded on TRDD-7KY62GNB
   (\"you have full authority. you know that the 3-pillars shstem is the core of everything, so do a good job.\"), only
   when the first acceptance box below holds, by removing the ref from blocked-by and unblock-when. D3 (TRDD-98SYFA1K)
   gates this card because the ai-maestro server must read the slug folder before the cards move there."
d. Acceptance: insert BEFORE box 1 (edit line 52 to "<new box>\n<old line 52>" if a newline in --replace is accepted;
   else append it and report):
   "- [ ] Before any card moves, in a scratch project (never ai-maestro's real slug folder): a fixture LOCAL card placed only in the slug folder is listed by the `trddgrep` that `command -v trddgrep` resolves to, by the ai-maestro server, and by the janitor. Record the binary path, the three versions and the outputs here; if any one misses the card, stop."
   Append:
   "- [ ] The run-time measurement lists every project holding in-tree LOCAL cards, each with its named owner (the session that moves its cards) and its target slug spelling."
   "- [ ] Each emptied `<project>/.claude/local/design` folder is itself safe-deleted, so no empty scaffold is left."
e. Bump `updated`.

## Step 3 — E = SQG3WBX8
a. Line 40 (Scope), append: " This card also owns the `corpusRootFor` local branch (kinds.ts:368 at 8cf05ee), which resolves LOCAL in-tree: retarget it to the slug folder per DD14, or delete it with a grep proving no caller passes `'local'` (at 8cf05ee its callers trdd-store.ts:125 and cli.ts:231 pass no scope). It also removes C3's (TRDD-9N8A11A2) transitional in-tree collision root. Order: C9 (TRDD-B3X4SE8A) follows this card, not the reverse: C9 waits on USER ruling 3, an unbounded human gate, and this card placed after it would stall with it. Meanwhile the janitor's dual-root read (TRDD-UFQUF21L) and this card's refusal message, which names the new path, cover sessions still running old rules."
b. Box 1 (line 44): replace `on this machine before the change lands, over the projects D2 migrated.` with
   `machine-wide before the change lands (every project, not only those D2 migrated).`
c. Box 2 (line 45): replace `with an error naming the retired location and D1 (TRDD-QMM0UIE9)` with
   `with an error naming the retired location, the replacement path \`~/.claude/projects/<slug>/design\`, and D1's finding text \`LOCAL card in retired location\` (no ai-maestro TRDD id: the plugin runs on machines where that id means nothing)`.
d. After box 4 (line 47) add two boxes and a blank line before `Source:` (same newline method as 2d; report the fallback):
   "- [ ] `corpusRootFor(designDir, 'local')` returns the slug folder (DD14), or its local branch is deleted and a grep recorded here shows no caller passing `'local'`."
   "- [ ] C3's transitional in-tree root is gone from `collisionRoots()`, and on an empty-scaffold fixture (`<project>/.claude/local/` holding only `pillar-index/` and an empty `design/`) `new` and `board` run without the refusal firing."
e. Bump `updated`.

## Step 4 — C1 = G8X0AJ8X: append to Acceptance
"- [ ] the release carrying this card is not published until TRDD-UFQUF21L's install box holds; the janitor install date and this release's publish date are both recorded here." Bump `updated`.

## Step 5 — C5 = D9VQWLCS, line 44: replace the whole box with
"- [ ] the DD8 path rows include `~/.claude/projects/<slug>/design` to local, with a neuter that removes that branch (kinds.ts:432 at 8cf05ee; wherever `scopeOfDesignDir` lives after C5); the `<project>/.claude/local/design` row pins today's verdict, local, which TRDD-SQG3WBX8 later turns into a refusal (added 2026-10-23 by the supervising session; corrected 2026-10-23)". Bump `updated`.

## Step 6 — C9 = B3X4SE8A: append to Problem
"Order (2026-10-23, supervising session): this card follows E (TRDD-SQG3WBX8). It waits on USER ruling 3, an unbounded human gate, so E placed after it would stall with it. In the interval the janitor's transitional dual-root read (TRDD-UFQUF21L) lets sessions on either plugin version find every LOCAL card, and E's refusal message names the new path." Bump `updated`.

## Step 7 — plan `~/ai-maestro/design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md`
- spec-version 0.2.6 → 0.2.7; `updated:` from `date`.
- Line 546 (C9 row): `once the issue is filed, record it on C9 as \`unblock-when: [issue:Emasoft/ai-maestro-janitor#<n>]\`` →
  `once the issue is filed, ADD \`issue:Emasoft/ai-maestro-janitor#<n>\` to C9's existing \`unblock-when\` list beside the \`decision:\` gate for USER ruling 3, never replacing the list; the janitor CODE change is J, TRDD-UFQUF21L`.
- Line 548: `blocked-by C1, D1, J and the plugin publish-and-install decision)` → `blocked-by C1, D1, D3, J and the plugin publish-and-install decision, cleared only by a measured check)`;
  `Order: D1, C1 and J;` → `Order: D1, C1, D3 and J;`; `then E; then C9.` → `then E; then C9, which follows E because it waits on USER ruling 3.`;
  `whenever the in-tree folder is empty.` → `whenever the in-tree folder holds no TRDD-*.md (empty or scaffold-only); J's transitional dual-root read covers the interval.`

## Step 8 — parent 7KY62GNB, line 47 (ROUND 2 bullet)
`moves slug-folder LOCAL cards in-tree. Order: D1, C1 and TRDD-UFQUF21L;` →
`moves the slug design folder in-tree whenever the in-tree folder holds no TRDD-*.md (empty or scaffold-only). Order: D1, C1, D3 TRDD-98SYFA1K and TRDD-UFQUF21L;`
and append to the end of that line: ` ROUND 3 (2026-10-23): TRDD-UFQUF21L gains the transitional dual-root read; D2 also waits on D3 and clears its decision only by a measured check; E owns \`corpusRootFor\` and C3's transitional collision root.` Bump `updated`.

## Step 9 — checks
- `grep -nE '/Users/|/Volumes/'` over every file touched: any hit in a line you wrote is a failure.
- `trddgrep --design-dir ~/ai-maestro/design validate > r4c-payloads/validate.txt 2>&1; echo $?`:
  expected rc 1 with exactly the 5 baseline MANDATE-FORGED errors (0F5OXA7Y, 2JGN9GC8, 41M8XTVK, JLA4OG1M, KU4SI6MQ).
- `git -C ~/ai-maestro diff --stat` and save the full diff to `r4c-payloads/r4c.diff`.

## Report
Detail to `~/ai-maestro/docs_dev/7KY62GNB-round-fix-payloads/r4/WORKER-REPORT-r4c.md`: per step what
you wrote (card, line), every refusal verbatim, every fallback used, grep and validate output.
Return ONLY: "[DONE/FAILED] r4c card writes - <one-line result>. Report: <filepath>" (max 2 lines).
