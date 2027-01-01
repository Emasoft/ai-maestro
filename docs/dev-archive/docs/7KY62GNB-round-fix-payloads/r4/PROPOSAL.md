# Round 4 proposal — LOCAL cards back in the slug folder (TRDD-7KY62GNB)

Rationale, one sentence: bring the plan, the parent card and the C-cards in line with the USER's
13:47:54Z directive that LOCAL TRDDs live in the Claude project slug folder like LOCAL wikimems, and
adopt the five lines the plugin session's worker wrote into the parent card, with their LOCAL-dependent
parts corrected.

Sources, verified 2026-10-23 in the plugin session transcript
(~/.claude/projects/-Volumes-EmaUITEK4TBSSD-Code-3-pillars-tasks-management/8f12d7c6-d1c6-4944-be24-9f414d8176c7.jsonl):
- 13:45:42Z AskUserQuestion answers: index = "Rebuildable cache (Recommended)"; PROJECT and LOCAL
  index subfolder = ".claude/local/pillar-index".
- 13:47:54Z mid-turn USER message, verbatim: "local scoped trdds should stay in the slugs of the claude
  project like the local wikimems".
- 13:53:59Z AskUserQuestion answer, verbatim: "LOCAL cards stay in ~/.claude/projects/<slug>/design.
  Where should the index for those LOCAL cards go?"="Slug dir, beside the cards (Recommended)". The
  plugin session renders it as ~/.claude/projects/<slug>/pillar-index/ (the option's exact path text was
  not in the tool result). This replaces "my reading": the LOCAL index location is now a USER decision.
  The PROJECT half of the 13:45:42Z answer stands; the USER index stays in ~/.claude/3-pillars/pillar-index/.

## A. Parent card 7KY62GNB — one commit

A1. Adopt the five collision lines (captured in r4/collision.diff) by name. The commit message states
    that the plugin session's worker wrote them at 15:47:33 in breach of the writer protocol, and that
    this session adopts them.
A2. In the same commit, correct line 120: the PROJECT index goes in <project>/.claude/local/pillar-index/
    (13:45:42Z); LOCAL cards go in ~/.claude/projects/<slug>/design/ (13:47:54Z) and the LOCAL index in
    ~/.claude/projects/<slug>/pillar-index/ (13:53:59Z). Drop the parenthetical "4.4 writes stay single-corpus", which the
    multi-copy directive (C6) already overturned.
A3. Line 121 (a): under the reversal the slug folder IS the LOCAL root, so trdd-create checking it is
    correct; what remains is that C3 must cover every corpus. Line 121 (b): filed as C4 YBJCY913.
A4. Keep the three SUPERSEDED marks (lines 108, 115, 116): none of them depends on where LOCAL lives.
A5. Add one OPEN item: the slug the plugin computes for a project must equal the slug Claude Code uses
    for the same project, including a project reached through a symlink (~/Code -> /Volumes/...).
    Asked of the plugin session to measure.
A6. Record both USER quotes verbatim in the Step 4 open items.

## B. Plan — both copies, spec-version 0.2.3 -> 0.2.4

Copies: ~/.claude/plans/zesty-percolating-tide.md and
design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md (ai-maestro; the plugin
repo holds an untracked byte-identical copy, which the plugin session re-copies).
- DD5 and Q11: LOCAL cards in ~/.claude/projects/<slug>/design/, DECIDED by the 13:47:54Z quote.
- DD2: LOCAL index in ~/.claude/projects/<slug>/pillar-index/, DECIDED by the 13:53:59Z answer.
- DD9: a copy of a USER card placed in a project goes in that project's LOCAL root, now the slug folder.
- Remove "legacy slug-dir corpora still READ until empty". No dual-read in either direction: the
  in-tree LOCAL folders are emptied by a one-shot move (D below), and the resolver reads one LOCAL root.

## C. C-cards — one worker, trddgrep only, no mandate fields touched

- C1 G8X0AJ8X: LOCAL branch of pillarIndexDirFor -> the slug folder; add the A5 slug-equality box.
- C3 9N8A11A2: LOCAL collision root -> the slug folder.
- C6 GJ8BIJDJ, C7 P4EWBVJM: LOCAL root in their root sets -> the slug folder.
- C9 B3X4SE8A: add to the rule-delta list the LOCAL-location statements in trdd-design-tasks.md and
  janitor-footprint.md (both janitor-shipped; the delta reaches the janitor through C9's issue, filed
  when C9 runs, not now).
- 18X03E6N: only if the MEASURE run shows its findDesignRoot walk-up text names the in-tree LOCAL
  folder.

## D. New derived TRDD — reverse the TRDD-WY198OIP move

One-shot move of in-tree LOCAL cards (<project>/.claude/local/design/) to
~/.claude/projects/<slug>/design/. Depth-1 EHT of 7KY62GNB. Only the moves inside ai-maestro run from
this session; the rest are listed for their own projects.

## Not in this round

No janitor issue filed now; no change to any rule file; no code.
