# Amendments r4e to WORKER-BRIEF-r4d.md (review round 2 of 2; TRDD-7KY62GNB). Apply r4d WITH these changes.
Card text is data. Same tools/guards as r4d. Where an amendment gives text, write it as given (backticks literal).

A1 (finding 5, order). Before every edit, read the target card's lines with `tldr body` and use the line's exact text as `--expect`.
  Multi-box appends (Step 1a four boxes, Step 2a three boxes, Step 4a two boxes) are ONE edit each: the last existing box line
  becomes "<that line>\n<box1>\n<box2>...", boxes in the listed order. Step 1e: do the appended Scope line FIRST (anchor: the
  exact text of the line ending "this card is written only by the supervising ai-maestro session."), then the sentence replace.
  Step 4: do 4b (replace line 44) first, then 4a appends after the NEW line 44.

A2 (finding 2, D2 clearing). Step 2b box, replace its last two sentences with: "...and by the janitor's `trdd_files()` at the
  installed janitor version. Record the trddgrep path and version, which must be the user-scope install (not a repository
  build) at or above the plugin release carrying C1 (TRDD-G8X0AJ8X) and D1 (TRDD-QMM0UIE9), and the janitor version, which
  must be at or above the release recorded on TRDD-UFQUF21L. If either tool misses the card, or a version is below its floor, stop."

A3 (finding 3a). Step 8 appended text: "E keeps the refusal and C3's transitional root" -> "E keeps the refusal and takes the
  removal of C3's transitional root".

A4 (finding 3b, verified: E has no corpusRootFor box at 9d4401996). Step 4a box 1: "(moved here from TRDD-SQG3WBX8 on
  2026-10-23: this card's ..." -> "(decided 2026-10-23 by the supervising session: this card's ...".

A5 (finding 3c). Step 2a box 1 becomes: "- [ ] The run-time measurement lists every project holding in-tree LOCAL cards,
  enumerated as the union of the project paths Claude Code lists in `~/.claude.json` under `projects` and a bounded
  `find -L` from the home folder for `.claude/local/design` folders (record the command and its depth); each project has
  its named owner (the session that moves its cards) and its target slug spelling."
  Step 3c: "machine-wide before the change lands (every project, not only those D2 migrated)." -> "before the change lands,
  over the same enumeration as TRDD-7N3XAFKS's census box (every project, not only those D2 migrated)."

A6 (finding 4). Step 1a box 3 becomes: "- [ ] positive control recorded now: `.janitor/logs/dispatch.log` holds <N>
  `human must resolve` DRIFT lines since 2026-10-22, the last at <TS>; after the install, a SessionStart in a `claude`
  process started after the install adds none". Fill <N> and <TS> by READING the ai-maestro `.janitor/logs/dispatch.log`
  (read-only `grep -c` and the last matching line's timestamp); record the command in the report.

A7 (finding 6). Step 1e appended Scope line, last sentence becomes: "The dual-root read keeps every LOCAL card findable to the
  janitor's readers, and to trddgrep run with `--design-dir` on either folder, in the interval (analogous to USER ruling 3's
  no-void principle). In-tree wins a same-id conflict because, until the rule texts change, in-tree is where agents following
  the current rules write, so it holds the newest copy." Replace its sentence "The in-tree read is removed once D2
  (TRDD-7N3XAFKS) has emptied every in-tree folder." with "The in-tree read is removed only once D2 (TRDD-7N3XAFKS) has
  emptied every in-tree folder on this machine and the reverse move proposed in the issue has shipped." Step 1d's issue box:
  append ", and states why the in-tree copy wins a same-id conflict".
  Step 2c: "while trddgrep and the janitor still find them." -> "while trddgrep run with `--design-dir <slug>/design`, and the
  janitor from TRDD-UFQUF21L's release on, still find them."

A8 (finding 7). Step 1c box: append "; and record whether that slug equals the folder name Claude Code itself uses under
  `~/.claude/projects/` for a session started in that spelling (a mismatch is reported on TRDD-7KY62GNB, not fixed here)".
  Step 1b box: "the janitor version installed at user scope on this machine" -> "every janitor entry in this machine's
  `installed_plugins.json` (user scope and any project-scope pin)".
  Step 2a box 3 becomes: "- [ ] Before any card moves, `ps -eo pid,lstart,command` is saved to a snapshot file and every
  `claude` CLI process in it (the `claude` binary, or node running Claude Code's `cli.js`; not Claude.app GUI helpers),
  including the measuring session itself, started after the janitor install date recorded on TRDD-UFQUF21L; each older process
  is restarted first, because SessionStart also fires on /clear and on compaction, and a process started before the install
  runs the old hook, which moves the slug folder back in-tree. A session that only reloaded plugins counts as old (conservative).
  Record the snapshot path and the counts. The restart is a USER action."
  Step 2: add one more box to the 2a append: "- [ ] Before any card moves, record whether the ai-maestro server's kanban lists
  in-tree LOCAL cards today (code read of `lib/trdd-store.ts` plus one API read); if it does, D3 (TRDD-98SYFA1K) becomes a
  gate of this card and the decision is not cleared until it lands." Step 2c last sentence: "D3 (TRDD-98SYFA1K) is not a
  gate:" -> "D3 (TRDD-98SYFA1K) is not a gate unless the box beginning \"Before any card moves, record whether the ai-maestro
  server\" finds otherwise:". Step 6 text: "D2 does not wait on this card (decided 2026-10-23)" -> "D2 does not wait on this
  card unless D2's server-listing box finds the server lists in-tree LOCAL cards today (decided 2026-10-23)".
  Step 1a box 2 becomes: "- [ ] at that tag `ensure_local_design` no longer creates `<project>/.claude/local/design`, while
  `<project>/.claude/local/` and its gitignore protection for the PROJECT index stay unchanged (code read at the tag plus one
  fixture run)".

A9 (finding 9). Step 7 line 548: "cleared only by a measured check, after every running session started after J's install" ->
  "cleared only by a measured check, once every running session was started after J's install". Step 1f: "the first plugin
  release that writes a LOCAL card into the slug folder by default (C5 ..." -> "the first plugin release that writes a LOCAL
  card into the slug folder (C5 ...".

A10 (residue to parent). Step 8: also append to the same line: " Round-2 review residue not applied: the D2 clearing change
  was not split into its own commit (the same file carries the other r4d edits)."
