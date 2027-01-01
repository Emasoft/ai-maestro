# Round 4, review round 2 — close C4, gate its deferred half, fix D2 (TRDD-7KY62GNB)

Rationale, one sentence: close C4 on the evidence it actually has, move the half of its late-added box that
must follow the migration into its own blocked card, and make D2's gate and duplicate handling match what
was measured.

Measured first-hand, 2026-10-23 (this session, or its MEASURE fork adfafff814dbef027):
- M1. Plugin 8cf05ee `scopeOfDesignDir` (src/lib/pillar/kinds.ts:412) already returns `local` for both
  `<project>/.claude/local/design` and `~/.claude/projects/<slug>/design`. Its docstring keeps the old
  layout "until the migration has run and the old layout is empty". So half 1 of C4 box 3 is already true.
  Half 2 (stop inferring LOCAL from `.claude/local/`) is not done, and it must FOLLOW D2.
- M2. SCOPE-CONTRADICTS-PATH, `--no-index`, janitor DATA root: rc 0 with 0 findings over 9 cards at 8cf05ee;
  rc 1 with exactly 1 ERROR naming G0TDJE4R at c74c84b. No files were written (`find -newer` gave 0 lines).
  On both LOCAL folders at 8cf05ee it gave rc 0 and 0 findings.
- M3. `move YBJCY913 complete` is refused while box 3 is `[ ]` (store:1758). `[~]` counts toward total but
  not open (trdd-body.ts:144-147; doctor:231-232, "deliberately not doing this"). ai_review to dev,
  testing and ai_review are legal with no flags.
- M4. Nothing executes `blocker-probe`. The doctor only tests that the field is present
  (BLOCKED-WITHOUT-PROBE, trdd-doctor.ts:1281). The janitor auto-unblocks a card only when all
  `unblock-when` predicates hold (`terminal` = {published, complete, live, failed, superseded, cancelled,
  refused}) AND every `blocked-by` id is DONE ({complete, completed, published, live}). D2's probe encodes
  the terminal set, so it claims "unblocked" for a superseded blocker that the janitor still holds.
- M5. BAXXIG0J is in both LOCAL folders and byte-identical (cmp rc 0, column todo).
- M6. The WY198OIP card exists (janitor repo design/archived, column complete). PROPOSAL-v2 line 108's
  "exists nowhere on this machine" is false. The claim reached no card and no plan line (grep).
- M7. C1, C3 and C5-C9 are todo or blocked with no delivered code, so their empty implementation-commits
  is correct. 18X03E6N already lists its SHAs.
- M8. Plugin repo has no git remote; its name is 3-pillars-tasks-management.

## Writes (one trddgrep worker; the plan is edited with fastedit; no git by the worker)

C4 YBJCY913:
1. set implementation-commits `[3-pillars-tasks-management@8cf05ee]`.
2. Box 1: change "(1 today)" to "(1 at the pre-C4 commit c74c84b)".
3. Box 3 becomes `- [~]` with its text kept and this reason appended: "half 1 (the slug folder classifies
   as LOCAL) was already true at 8cf05ee, measured 2026-10-23; half 2 (stop inferring LOCAL from
   `.claude/local/`) moved to TRDD-<E>, because it must follow the D2 move".
4. Move the `Source:` line below the box list, so the boxes are one contiguous list (swap the two lines
   with `edit --at-line`).
5. Problem, after its "Added 2026-10-23: ..." sentence, append: "Half 1 was already true at 8cf05ee; half
   2 is TRDD-<E>."
6. Append to the Implementation log: "2026-10-23 FIRST-HAND (supervising session's MEASURE fork): box 1 at
   8cf05ee rc 0, 0 findings over 9 cards; c74c84b rc 1, 1 ERROR naming G0TDJE4R; no files written. Box 2
   rests on the peer's first-hand neuter above, which this session did not repeat."
7. Bump `updated:`, then move dev, testing, ai_review, complete (one move each). The card has no
   release-via, so complete archives it; stage the archived path. On a refusal, stop and report verbatim.

New card E (depth-1 EHT of 7KY62GNB), title "Stop inferring LOCAL scope from an in-tree .claude/local path
after the migration", task-type refactor:
- Problem: half 2 of C4's added box, which needs the old layout to be empty first.
- Scope (plugin code): remove the `.claude/local/design` branch from `scopeOfDesignDir` and the docstring
  sentence that keeps it. D1 keeps detecting the retired location by PATH, never by scope.
- Acceptance:
  - D1 (QMM0UIE9) reports 0 in every project on this machine before the change lands.
  - `scopeOfDesignDir` returns `project` for `<project>/.claude/local/design` and `local` for
    `~/.claude/projects/<slug>/design`, with a test for each.
  - D1 still flags a fixture card under `<project>/.claude/local/design` after the change.
  - A neuter (the old branch restored) reddens the test.
- Fields: parent-trdd 7KY62GNB, derived true, derived-kind eht, npt [] and eht [], blocked-by [7N3XAFKS],
  unblock-when [trdd:7N3XAFKS terminal], pre-block-column backburner, and a delivered-set probe like D2's
  (item 2 below), then move blocked.
- Append E to the END of the parent's `eht:` list.

D2 7N3XAFKS:
1. blocker-probe: the column set becomes `(complete|completed|published|live)`, the labels become
   ALL-DELIVERED and NOT-ALL-DELIVERED, and blocker-holds-if becomes `not-match:^ALL-DELIVERED$`. The probe
   then agrees with the janitor's actual hold (M4). Keep the field, because deleting it raises
   BLOCKED-WITHOUT-PROBE.
2. Scope, append: "A target path that already exists is compared with cmp: equal, safe-delete the in-tree
   copy only; different, stop and report, never overwrite. BAXXIG0J is already in the slug folder and
   byte-identical (cmp rc 0, 2026-10-23), so ai-maestro has 2 cards to copy and 1 duplicate to remove."
3. Bump `updated:`.

Plan (ai-maestro copy only), spec-version 0.2.4 to 0.2.5:
- C4 row: drop "and no longer inferring LOCAL from a `.claude/local/` path (that folder now holds the
  PROJECT index)"; add "the slug-folder half was already true at 8cf05ee; the stop-inferring half is
  TRDD-<E>"; acceptance "(1 today)" becomes "(1 at c74c84b)".
- Derived-tasks line: add "E = TRDD-<E> (stop inferring LOCAL from `.claude/local/`, blocked-by D2)" and
  the ordering "D1 and C1, then D2, then E".

## Not changed, with the reason
- HGBAMGGS: its authorization line stays under `## Approval log`. That log is append-only, so removing a
  line from it is worse than a misplaced entry. The line records an authorization decision, not an
  approval field.
- C1, C3, C5-C9 implementation-commits: correctly empty (M7).
- Review round 1 finding "no MEASURE fork exists": REJECTED. MEASURE fork adfafff814dbef027 was spawned in
  the same response as the review fork, and a fork cannot see its own spawning turn.
- Review round 1 recommendation to split half 1 into its own unblocked card: dropped, because half 1 is
  already true (M1).
- PROPOSAL-v2 (docs_dev): record that its line 55 was overridden and its line 108 WY198OIP claim is false
  (M6). This session writes that note itself; it is outside the design tree.

## Commit
One commit, every changed path by name with `git commit -F` (the r4 changes plus this round), the message
citing TRDD-7KY62GNB, TRDD-YBJCY913 and TRDD-7N3XAFKS and the why. The diff is re-read before committing.
