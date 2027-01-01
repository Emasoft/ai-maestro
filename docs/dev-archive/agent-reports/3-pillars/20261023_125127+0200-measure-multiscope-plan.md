# [AGENTLENSPRO-MEASURE-REPORT] multi-scope index + one-view plan (2026-10-23)
P=/Volumes/EmaUITEK4TBSSD/Code/3-pillars-tasks-management

1. ASSUMPTION: the index stores absolute paths, so a committed index is machine-specific.
   COMMAND: grep CREATE TABLE index-db.ts (L137 files, L150 records, L167 edges); sqlite3 "file:<newest ~/.aimaestro/pillar-index/*.sqlite>?immutable=1" "select path from files limit 2"
   OBSERVED: files.path TEXT PRIMARY KEY; records.path / edges.path also path-keyed. Rows: /Volumes/EmaUITEK4TBSSD/PROJECTS/apple-docs-mcp/design/archived/TRDD-...md (absolute realpath). files.identity = `git:<blob-sha>` for tracked+clean files, else `stat:<size>:<mtime-ns>` (freshness.ts:18-21,144) — also machine/checkout-specific.
   VERDICT: confirmed. (Plain `sqlite3 -readonly <path>` failed "unable to open database file (14)" because of the WAL; the immutable=1 URI worked, read-only.)

2. ASSUMPTION: a missing index is built silently from the cards on first query.
   COMMAND: tldr body index-db.ts 911-1036 (openIndex); index-build.ts 100-140 (syncIndex); grep console. in both files.
   OBSERVED: openIndex does mkdirSync(dirname, recursive) then `new Database(file)` (creates the file), migrate(db) builds the schema, stamps application_id; callers then syncIndex, which diffs identities (all "added" on an empty index) and parses them inside one IMMEDIATE transaction. No console output anywhere in index-db.ts/index-build.ts. A failed open on a damaged file records to `${file}.heal.json` (ledger sits BESIDE the index file) and rebuilds.
   VERDICT: confirmed (silent cold build; the ledger is a sibling file `<index>.sqlite.heal.json`).

3. ASSUMPTION: trdd-create's id-collision check spans every scope root.
   COMMAND: tldr body trdd-create.ts 35-90
   OBSERVED: collisionRoots(projectDesignDir) = [projectDesignDir, ~/.claude/projects/<slug>/design, userDesignRoot()], filtered by existence. It checks the LEGACY slug LOCAL location, NOT the current in-tree `<project>/.claude/local/design` (TRDD-WY198OIP).
   VERDICT: REFUTED (partially) — spans PROJECT + USER + legacy slug LOCAL; misses in-tree LOCAL. A LOCAL card minted in .claude/local/design can collide undetected.

4. ASSUMPTION: the search CLI resolves ONE corpus and never reads userDesignRoot().
   COMMAND: grep -n "userDesignRoot|findDesignRoot|designDirVal" trddgrep.mjs cli.ts
   OBSERVED: trddgrep.mjs:200-201 and cli.ts:223-224: designDir = --design-dir or findDesignRoot(); no userDesignRoot reference in either.
   VERDICT: confirmed.

5. ASSUMPTION: --porcelain row shape (what a scope column would extend).
   COMMAND: grep porcelain trddgrep.mjs; read L804-808, L1884-1888, help L1753-1756.
   OBSERVED: show and search only: `path(abs)\tid\tcolumn\tzone\ttitle`. Help + comments: "additive-only contract", title is LAST on purpose ("a rogue tab in it cannot shift the machine fields"). Board ignores --porcelain.
   VERDICT: confirmed — but a scope field can NOT be appended last without breaking "title last"; inserting it before title moves title from field 5 to 6 (breaking for index-based consumers). Needs an explicit decision.

6. ASSUMPTION: who consumes trddgrep output outside the plugin.
   COMMAND: grep -rln "trddgrep.*--porcelain|--porcelain.*trddgrep" ai-maestro/scripts, ai-maestro/lib, janitor cache; then grep code files (*.py *.sh *.mjs *.ts) for trddgrep.
   OBSERVED: no CODE consumer of --porcelain (the hits are janitor TRDD .md prose only). BUT janitor 3.8.13 scripts/lib/jev_compaction_lane.py:198-224 runs `trddgrep --design-dir <root>/design` and parses the HUMAN board dump with _HEADER_RE `^═+\s*(\S+)\s*\(` and _ID_RE `^\s*([A-Z0-9]{8})\s+\S+\s+\S+\s+(.*)$`. Adding a scope badge token to board rows shifts what _ID_RE captures as title; it also passes --design-dir explicitly (so the union-vs-flag semantics matter to it).
   VERDICT: confirmed for --porcelain (no code consumer); NEW RISK: board-dump format change breaks the janitor's parser.

7. ASSUMPTION: PROJECT→LOCAL citation lint and cross-root id collision detection exist.
   COMMAND: grep -n "LOCAL|local-scope|scope" and "ID-DUPLICATE" trdd-doctor.ts; read kinds.ts scopeOfDesignDir (L430-446), isUserCorpusPath (L387-401), USER_SCOPE_SEGMENT (L372).
   OBSERVED: SCOPE-CONTRADICTS-PATH (L761-770) and a symlink-escape rule (L819) exist; ID-DUPLICATE (L567) is per-corpus only. No rule forbidding a PROJECT card citing a LOCAL id found. IMPORTANT: scopeOfDesignDir() returns 'user' ONLY for paths containing the segment `cross-projects-coordination` (an ai-maestro layout); the janitor DATA design dir and ~/.claude/3-pillars/design (userDesignRoot()) classify as 'project'. It also classifies the legacy ~/.claude/projects/<slug>/design as 'local'.
   VERDICT: refuted — no PROJECT→LOCAL citation lint, no cross-root collision lint; and the existing scope classifier mis-scopes the USER root, so a per-scope plan must not reuse scopeOfDesignDir unchanged.

8. ASSUMPTION: USER root content on this host.
   COMMAND: ls ~/.claude/plugins/data/ai-maestro-janitor-ai-maestro-plugins/design/; ls .../design/tasks | wc -l
   OBSERVED: archived proposals specs tasks; tasks holds 5 entries.
   VERDICT: confirmed (USER root exists and is non-empty).

9. ASSUMPTION: the plugin repo has a LOCAL corpus and ignores .claude/local.
   COMMAND: ls -d $P/.claude/local/design; git -C $P check-ignore -v .claude/local/x
   OBSERVED: no such directory; check-ignore rc=1 (NOT ignored — .gitignore holds only node_modules/ reports/ reports_dev/ *_dev/).
   VERDICT: refuted — no LOCAL corpus here and .claude/local is not ignored in this repo.
