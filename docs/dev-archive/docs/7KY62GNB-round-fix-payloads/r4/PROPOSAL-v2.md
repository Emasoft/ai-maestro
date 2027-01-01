# Round 4 proposal v2 — LOCAL cards back in the slug folder (TRDD-7KY62GNB)

Supersedes r4/PROPOSAL.md. Applies the round-4 REVIEW (a2a2d6f9c564cb325) and MEASURE
(r4/MEASURE.md) findings. Rationale, one sentence: bring the parent card, the revision plan and the
C-cards in line with the USER's 13:47:54Z directive that LOCAL TRDDs live in the Claude project slug
folder, without asserting anything this session has not verified.

## USER directive, this session, 2026-10-23 ~14:00Z (verbatim)

> "for the 3-pillars plugin, we must follow the same structure of the wikimem for local scoped trdds.
> for wikimem local scope memories we use this (example: ai-maestro project):
> `~/.claude/projects/-Users-USER-ai-maestro/memory`
> so it is only logical to use the following for local scoped design:
> `~/.claude/projects/-Users-USER-ai-maestro/design`"

Effect: confirms 13:47:54Z and DECIDES the slug question — the LOCAL root is the `design/` sibling of the
LOCAL wikimem `memory/`, inside the SAME `~/.claude/projects/<slug>/` folder. The plugin MATCHES the slug
the LOCAL wikimem already uses; it does not invent its own canonicalisation. (On PROJECT-scope cards
write it as `~/.claude/projects/<slug>/design/`, never the home path.) Checked: for ai-maestro both
the slug `memory/` and `design/` exist; `design/tasks/` already holds 1 LOCAL card (BAXXIG0J, `scope:
local`, `column: todo`, 2026-09-04). So ai-maestro's LOCAL cards are ALREADY split today: 3 in-tree + 1
in the slug folder — D2's re-measure baseline. The plugin session received the same directive (relayed).

QUOTE RULE for every git-tracked artifact (parent card, revision plan, C-cards): the directive contains
two literal home paths that encode the username. Quote it with both rewritten as
`~/.claude/projects/<slug>/memory` and `~/.claude/projects/<slug>/design`, followed by
`[two literal home paths elided — PROJECT-scope card]`. The verbatim text stays only in this gitignored
file and in the session transcripts.

## Slug spelling (plugin-session measurement, relayed 2026-10-23; not re-measured here except as noted)

- The slug follows the cwd AS TYPED, not its realpath: ~/Code is a symlink to /Volumes/…/Code, 81
  `-Users-…-Code-*` vs 30 `-Volumes-…-Code-*` dirs, ≥10 projects under both (llm-externalizer, AgentlensPro,
  janitor, core plugin, CPV). LOCAL memory is ALREADY split for those projects today.
- SLUG RULE — MEASURED, two independent runs: Claude Code's slug is the cwd AS TYPED with EVERY
  non-alphanumeric character replaced by `-`, no collapsing (`_`, space and `.` all become `-`;
  `.claude/worktrees/x` → `--claude-worktrees-x`). Plugin session: 20/20 paths holding `_`, a space or `.`.
  This session, first-hand (python over the newest transcript `cwd` of 24 such slug dirs): 21 match
  `[^A-Za-z0-9]`→`-`, 0 match `/`-only; the 3 misses are worktree slug dirs whose first recorded `cwd` is
  the parent repo — which cwd, not the encoding. Not measured: non-ASCII paths (none on this host) and the
  >200-char cut-plus-hash. Consequences: the plugin gets ONE function, `slugOf(cwd) =
  cwd.replace(/[^A-Za-z0-9]/g, '-')`; ai-maestro `lib/trdd-create.ts:46-49` uses the right encoding;
  ai-maestro `lib/claude-conversation.ts:119` (`/` only) is WRONG for `_`, space and `.` → D3.
- ai-maestro itself is single-spelling: its only other slug dir, `-Users-…-Code-AI-MAESTRO-FORK-ai-maestro`,
  is a different checkout whose path no longer exists (`~/ai-maestro` is not a symlink).
- DECIDED (advisor, 2026-10-23): NO read-union. ONE LOCAL root, matching Claude Code exactly: the slug
  of the AS-TYPED path of the directory holding `design/` (findDesignRoot's lexical result, never
  realpath), or CLAUDE_PROJECT_DIR as typed — NEVER `process.cwd()`, which from a subdirectory yields a
  slug that does not exist (sentence goes on C1 and C3). Why: "same structure as wikimem" is a layout
  directive and Claude Code's LOCAL memory reads one slug; a union would show cards whose sibling memory is
  invisible on exactly the two-spelling projects, and drags in the CLAUDE_PROJECT_DIR-vs-cwd write
  ambiguity. KEPT from the peer: the lint finding when two spellings of one project both hold LOCAL cards.
  A worktree session slugs the worktree path — same quirk as Claude Code memory; note on C1, do not fix.
  D2's two-spelling gate becomes "pick the target spelling per project when D2 runs".
- DECIDED: C4 → complete after a no-network type-check with ai-maestro's own TS 5.x + `@types/node`
  (`--typeRoots` pointed at ai-maestro's node_modules); clean → its line reads "checked with ai-maestro's
  TS 5.x + @types/node; no repo-local checker yet, D4 adds one"; errors are findings fixed first. Moves
  go testing → ai_review → complete (truthful trail). D4's pinned devDep install (`--save-exact`,
  `ignore-scripts=true`) is AUTHORIZED under the USER's full-authority grant; record it on D4's Approval
  log; D4 does not gate the pipeline.
- RESULT (this session, first-hand, 2026-10-23): ai-maestro tsc 5.9.3 + @types/node 20.19.20, run on
  `git archive` copies (`--noEmit --incremental false --types node`). Plugin HEAD 8cf05ee: rc 2, 39
  errors (22 TS2307 unresolved RELATIVE imports — `../types/json-patch` ×7, `../types/ledger`,
  `../types/team`, `./agent-auth`, `./marketplace`, `./team`, …; 16 TS2339 + 1 TS2345 on discriminated
  result types in index-db, index-verify, json-io, agent-registry, team-registry, trdd-store, edit-guard;
  cause not diagnosed). The pre-C4 commit c74c84b gives the IDENTICAL 39-line error set (diff empty, both
  sides 39), and 0 errors name `kinds.ts`. So C4 introduced no type error; C4's line reads "type-checked
  with ai-maestro's TS 5.9.3 + @types/node: 0 errors in kinds.ts; the repo carries 39 pre-existing errors
  (identical at c74c84b) → D4". C4 may move testing → ai_review → complete. D4's scope gains: make
  `npm run typecheck` pass, i.e. resolve these 39 (the dangling imports likely mean type files the
  extraction did not copy — verify, do not assume).
- Superseded peer proposal (kept for the record): READ = union of the LOCAL roots of every spelling of the
  project (as-typed cwd or CLAUDE_PROJECT_DIR, plus the realpath spelling), deduplicated by realpath;
  WRITE = the slug of CLAUDE_PROJECT_DIR when set, else the as-typed cwd — i.e. the folder Claude Code's
  own LOCAL memory for that session lands in; a lint/env finding when two spellings both hold LOCAL
  cards; one pillar-index per slug dir. Open: is CLAUDE_PROJECT_DIR set, as typed, in a bin/ command
  (same open question as the existing launcher BLOCKER).

## C4 report (plugin @ 8cf05ee, plan copy c74c84b) — to record, column proposed complete

Both boxes met per the plugin session (SCOPE-CONTRADICTS-PATH 0 findings on janitor DATA root; neuters
redden A/C and D). Notes to record on C4 / route: (1) HAZARD for C5 — userDesignRoot() returns one
host-dependent root, so installing the janitor later flips cards minted in ~/.claude/3-pillars/design to
`project`; C5 must treat every candidate USER root as user or name one canonical root; (2) ai-maestro
`tests/unit/pillar-kinds.test.ts` still imports isUserCorpusPath (breaks at Step 8 repoint) → D3;
(3) scopeOfDesignDir docstring still calls the in-tree folder "post-migration" — inverted by the
directive → C1; (4) no type-check ran (no tsc in plugin repo) — verify before accepting `complete`;
(5) npm `ignore-scripts=true` skips pre-hooks — note for C9/publish; (6) for C7: scopeOfDesignDir
recomputes corpusIdentity(userDesignRoot()) per call (~3 syscalls) — memoize once the multi-scope view
calls it per row. Corrections from the follow-up: the live lint was re-run on the COMMITTED bundle
(0 findings, rc=0); the 4/4 pass on the committed tree was seen by the plugin session itself; the two
NEUTER results are worker reports it did NOT see — record them as second-hand. Gate for `complete`: one
neuter the plugin session runs and sees itself, plus a type-check. UPDATE (peer, 2026-10-23): the
first-hand neuter is MET — HEAD 8cf05ee extracted with `git archive` to /tmp, user branch disabled
(`if (false && (...)) return 'user'`), rebuilt, `node --test`: A ✖ B ✔ C ✖ D ✔; unmodified 4/4 ✔. The
type-check CANNOT RUN as configured (a reason, not a pass): no `typescript` / `@types/node` devDeps;
host tsc 7.0.2 stops at `TS5102 Option 'baseUrl' has been removed` (tsconfig.json:7), and with that
suppressed at `TS2688 Cannot find type definition file for 'node'`; esbuild does not type-check → D4.
Every C-card's type-check line carries this same reason until D4 lands. Bundle diffs of prrdgrep/specgrep
carry esbuild renumbering (user-design-root.ts now bundled in) — inspected by the plugin session.
Answered: the CLI MAY create `<project>/.claude/local/pillar-index/.gitignore` (`*`) at runtime; only
committing such a file into a consumer repo is forbidden.

## Facts verified this turn (beyond MEASURE)

- The in-tree LOCAL layout was itself an OWNER directive of 2026-09-12 (ai-maestro#163, Emasoft/ai-maestro,
  OPEN; "local scoped trdds: <PROJECT ROOT>.claude/local/design/…"). The 13:47:54Z directive reverses the
  owner's own earlier directive. WY198OIP's card exists nowhere on this machine (find over ~/Code, the
  janitor DATA design dir, ~/.claude/projects: empty; no ai-maestro commit names it).
- Plugin-session AskUserQuestion record: 10:06:17Z asked (answered 13:45:42Z) = cache vs committed, and
  PROJECT/LOCAL index subfolder; 13:48:34Z asked (answered 13:53:59Z) = LOCAL index location, option text
  "~/.claude/projects/<slug>/pillar-index/ … PROJECT index stays in <project>/.claude/local/pillar-index/".
- USER index `~/.claude/3-pillars/pillar-index/` and dropping the ~/.aimaestro/~/.cache rungs and both env
  overrides are DESIGN (revision plan DD3/DD4), derived from USER directive U1 ("a subfolder of ~/.claude"),
  not AskUserQuestion answers.
- The revision plan has exactly two copies, byte-identical: ai-maestro
  `design/specs/proposals/20261023-3-pillars-multiscope-workgroup-revision-plan.md` and the same path in the
  plugin repo (tracked, clean). `~/.claude/plans/zesty-percolating-tide.md` is a different, older document
  (the extraction plan) — r4 v1 part B named it wrongly.
- Line 120's pointer "Plan Step 4.2-4.6 … 4.4 writes stay single-corpus" resolves to no text on disk (grep
  over the plugin repo, both plan files, ~/.claude/plans: 0 hits). It is a phantom citation.
- The slug-dir LOCAL root that line 121(a) criticises is ai-maestro's `lib/trdd-create.ts:46-49`
  (`path.resolve(projectDesignDir,'..').replace(/[^a-zA-Z0-9]/g,'-')` — lexical, not realpath).
  ai-maestro mirrors Claude Code's slug in `lib/claude-conversation.ts:119` `conversationSlug`.

## A. Parent card 7KY62GNB — TWO commits

A1 (commit 1). Commit the worker's exact bytes. PRECONDITION the worker runs first, aborting on failure:
`git diff -- <card> > <scratch>/now.diff && cmp <scratch>/now.diff r4/collision.diff || exit 1`
(checked by this session at 14:0xZ: UNCHANGED). Message: the
plugin session's worker wrote these lines at 15:47:33 in breach of the one-writer protocol; this session
adopts them as written and corrects them in the next commit.

A2 (commit 2, this session's corrections; `trddgrep set updated` at the end):
- Line 120 rewritten into three labelled parts: (i) USER answers, quoted verbatim with timestamps
  (13:45:42Z cache + subfolder; 13:47:54Z LOCAL cards in slug; 13:53:59Z LOCAL index in slug); (ii) design
  choices labelled DESIGN, derived from U1 (DD3 USER index path; DD4 rungs and overrides dropped);
  (iii) "absolute paths and machine file identities" labelled "measured by the plugin session's worker,
  not re-measured here". Drop the phantom Step 4.x pointer and "4.4 writes stay single-corpus"; point at
  revision plan DD2–DD5 and the C1 row. Closes when C1 G8X0AJ8X lands with its per-scope assertions.
- Line 121(a) rewritten as a LIVE defect until the move (D2) runs: ai-maestro `lib/trdd-create.ts:46-49`
  scans the slug folder (the correct LOCAL root after the reversal — it already holds BAXXIG0J) and misses
  the in-tree cards that still exist (3 in ai-maestro, 28 measured across 9 projects at maxdepth 7), so
  ai-maestro's LOCAL corpus is split 3 + 1 until D2. Line 121(b): filed as C4 YBJCY913.
- Lines 108, 115, 116: change `[x] SUPERSEDED …` back to `[ ]` with "closes when C1 G8X0AJ8X lands; the
  current bundle's state-dir.ts still prefers an existing ~/.aimaestro/pillar-index". Present-tense claims
  ("the plugin never opens…", "no longer share index files") become conditional on C1.
- New item, slug identity — DECIDED by the ~14:00Z directive (quote it): the LOCAL root is the `design/`
  sibling of the LOCAL wikimem `memory/` in the same `~/.claude/projects/<slug>/`; the plugin uses the
  SAME slug derivation as the LOCAL wikimem (match, not canonicalise). OPEN only for measurement, not
  decision: name the function the janitor uses for the LOCAL memory slug and make the plugin call the
  same rule; test it from a session opened via ~/Code and via /Volumes. Inherited behaviour, recorded as
  accepted cost (shared with LOCAL wikimem, not fixed here): ~/Code vs /Volumes split slugs (19 projects,
  MEASURE step 6); worktree sessions and `isolation: worktree` subagents get their own slug; a
  `CLAUDE_CONFIG_DIR` override moves the root; lossy slugs (`my.proj` = `my-proj`); write-guarded
  subagents cannot write the slug folder (the project guard allows only the project root and /tmp);
  LOCAL cards no longer travel with a folder copy/rsync/move.
- Step 4 open items: record the 13:47:54Z and 13:53:59Z quotes verbatim and the ~14:00Z quote under the
  QUOTE RULE (paths elided), and that they reverse the owner's
  2026-09-12 directive (ai-maestro#163, still OPEN; whether to note it there is the USER's call).

## B. Revision plan — both real copies, spec-version 0.2.3 → 0.2.4 (one commit, with C)

ai-maestro copy edited; the plugin session re-copies byte-identically (told in the relay).
- DD5, Q11: LOCAL cards in `~/.claude/projects/<slug>/design/`, DECIDED (13:47:54Z quote); remove the
  "legacy … still READ until they are empty" clause; reverses WY198OIP / ai-maestro#163.
- DD2: LOCAL index `~/.claude/projects/<slug>/pillar-index/` (13:53:59Z); PROJECT index stays
  `<project>/.claude/local/pillar-index/`.
- DD9: a copy of a USER card placed for a project goes in that project's slug LOCAL root, which is no
  longer inside the project folder.
- Lines 136-139 (3P-SCP-03 text) and 372, 395, 530, 575, 585, 631-632: re-point every in-tree LOCAL
  statement; flip "fix the stale LOCAL location" to the opposite direction. Lines 316-317: the slug root
  is no longer a defect; the in-tree miss is a transitional defect until D2.
- Add the slug-identity item (A2) as a DECIDED DD (quote ~14:00Z; "match the LOCAL wikimem slug"), its
  measurement as an open Q, and the retired-location lint (D1).

## C. C-cards (trddgrep only; mandate fields untouched; `set updated` on each)

- C1 G8X0AJ8X: LOCAL index branch → `~/.claude/projects/<slug>/pillar-index/`; add a box "the LOCAL
  slug equals the LOCAL wikimem slug for the same session — one shared derivation, tested from ~/Code
  and /Volumes".
- C3 9N8A11A2: LOCAL collision root → slug folder; drop "KEEPS the legacy slug-dir root"; keep the in-tree
  root only as a transitional root until D2 (it is a detector input, not a read root).
- C4 YBJCY913: add — `scopeOfDesignDir` classifies `~/.claude/projects/<slug>/design` as LOCAL and stops
  inferring LOCAL from a `.claude/local/` path (that folder now holds the PROJECT index).
- C6 GJ8BIJDJ, C7 P4EWBVJM: worker greps each for any LOCAL-root statement; edits only if one exists
  (MEASURE needle found none).
- C9 B3X4SE8A: rule-delta list gains the LOCAL-location statements in `trdd-design-tasks.md`,
  `janitor-footprint.md` (janitor-shipped) and the overlay `aimaestro-kanban-multiagent.md` local-board row.
- 18X03E6N: keep the `.claude/local` skip; reword its reason ("holds the PROJECT index, and legacy LOCAL
  cards until D2").

## D. New depth-1 EHTs of 7KY62GNB (filed, column backburner/blocked; no moves this round)

- D1 — retired-location lint (plugin code): a card under `<project>/.claude/local/design/` is a finding,
  exit 1, "LOCAL card in retired location". A detector, not a read root.
- D2 — one-shot move of in-tree LOCAL cards to the slug folder: copy → cmp → `safe-delete` the source.
  `blocked-by: [C1, D1]` + `unblock-when` naming both; re-measure counts when it runs; each project's
  own session moves its cards; ai-maestro's 3 move from this session. TWO-SPELLING projects (both a
  `-Users-…-Code-*` and a `-Volumes-…-Code-*` slug dir) are ALSO gated on the read-union/write-root
  decision (Slug spelling above): moving their cards before it means picking a write root the decision
  may not choose. ai-maestro is single-spelling, so its 3 cards are gated on C1 + D1 only. RULE 0 basis,
  stated ON the card: the in-tree LOCAL cards are gitignored, so RULE 0 would require written USER
  approval to delete them; `safe-delete` is a move into `.trashcan/` with a manifest (recoverable,
  `use-safe-delete`), and the copy is `cmp`-verified first, so no file is lost and no approval is asked.
- D3 — ai-maestro server LOCAL roots: `lib/pillar` scope/readers and `lib/trdd-create.ts` aligned to the
  slug LOCAL root; first measure which roots the installed ai-maestro trddgrep reads. Includes a MEASURED
  defect: `lib/claude-conversation.ts:119` `conversationSlug` replaces only `/`, so for any project whose
  path holds `_`, a space or `.` (every `.claude/worktrees/*` session) it computes a slug dir that does
  not exist; fix it to the one rule `[^A-Za-z0-9]`→`-` and test it with all three characters.
- D4 — plugin type-check (plugin repo): `typescript` + `@types/node` as pinned devDeps, tsconfig fixed
  for TS 7 (drop `baseUrl`, keep the `@/*` paths mapping relative), an `npm run typecheck` script run by
  the publish pipeline before release. Needs one network `npm install` of the two devDeps — the plugin
  session will not run it unauthorized; authorization is decided before D4 leaves backburner.

## Rejected or overridden review findings

- RULE 0's "written USER approval before deleting gitignored files" — not asked for D2: the source is
  moved by `safe-delete` into `.trashcan/` after a `cmp`-verified copy, which `use-safe-delete` defines as
  a recoverable move, not a deletion. Recorded on the D2 card itself.

- "Strongest reason not to: undoes a live migration" — overridden by the USER's explicit 13:47:54Z
  directive; its cost is recorded (A2 accepted costs) and the reversal is named against #163.
- "The USER did not choose the LOCAL index" and point-4 "the reading" — resolved by the 13:53:59Z USER
  answer, which came after the review's premise was written.

## Not in this round

No GitHub comment (#163 or any), no rule-file change, no code, no card moves.
