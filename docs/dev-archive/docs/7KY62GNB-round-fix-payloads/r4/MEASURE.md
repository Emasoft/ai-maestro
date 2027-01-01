# MEASURE-AND-VERIFY-REPORT — round 4 (TRDD-7KY62GNB), 2026-10-23

## Step 1 — plan copies byte-identical; DD2/DD5/DD9/Q11 and a "still READ until" clause present
- `cmp` → `differ: char 1, line 1`, cmp=1. The ~/.claude/plans copy and the ai-maestro design/specs copy are NOT byte-identical (they differ from the first byte; likely the frontmatter).
- ai-maestro copy: `3:spec-version: 0.2.3`; `101: | DD2 | PROJECT and LOCAL indexes at <project>/.claude/local/pillar-index/ ...`; `104: | DD5 | LOCAL cards live in-tree at <project>/.claude/local/design/ (TRDD-WY198OIP); the legacy slug-dir LOCAL corpora ~/.claude/projects/<slug>/design/ are still READ until they are empty; LOCAL wiki notes stay in the slug dir. Q11 asks the USER. | ✓ VERIFIED the migration is PARTIAL (2026-10-23, §9 M13): 31 cards remain in legacy slug-dir corpora across 9 projects (1 for ai-maestro)`; `108: | DD9 | A copy of a USER card placed inside a project folder goes in that project's LOCAL root <project>/.claude/local/design/ ...`; `574: - **Q11 (where LOCAL cards live) — DECIDED.** LOCAL cards in-tree (TRDD-WY198OIP, DD5).`
- Verdict: byte-identical REFUTED; DD2, DD5, DD9, Q11 and the "still READ until" clause CONFIRMED (all in the ai-maestro copy).

## Step 2 — C1, C3, C6, C7, C9, 18X03E6N name the in-tree LOCAL folder
- C1 G8X0AJ8X: `35: - [ ] fixture: the PROJECT/LOCAL index lands in .claude/local/pillar-index/ ...` (the index folder, not the LOCAL card folder).
- C3 9N8A11A2 (title: "id-collision check covers in-tree local and registry corpora"): `35: collisionRoots() scans this project's three roots + the registry, and KEEPS the legacy slug-dir root while it holds cards (31 today, §9 M13)`; `39: - [ ] a fixture id present only in <repo>/.claude/local/design makes new re-roll, and so does one present only in the legacy slug-dir root`.
- C6 GJ8BIJDJ: no match.
- C7 P4EWBVJM: no match.
- C9 B3X4SE8A: no match.
- 18X03E6N: `56: ... walk up from cwd to the first ancestor that has design/, never past the git toplevel; skip .claude/local (the LOCAL-scope corpus).`; `66: - [ ] .claude/local is skipped`; `75: N3 no .claude/local skip`; commit notes at 84-85 (start guard under .claude/local; bounded walk stopping at .claude/local).
- Verdict: PARTLY REFUTED. C3 and 18X03E6N name the in-tree LOCAL folder; C1 names only the .claude/local index folder; C6, C7, C9 name neither (by this needle).

## Step 3 — WY198OIP terminal, moved LOCAL cards in-tree
- `find ~/ai-maestro/design -iname '*WY198OIP*'` → empty (grep then errored on an empty path).
- Extra read-only find over the whole ai-maestro tree and its slug dir → also empty.
- Verdict: UNCLEAR. The WY198OIP card is not in this machine's ai-maestro tree or slug dir; its column cannot be read from here (it may live in another repo's corpus).

## Step 4 — 11 in-tree LOCAL cards on this machine, 3 in ai-maestro
- ai-maestro `.claude/local/design`: 3 cards (control: `ls` shows a `tasks` subfolder).
- Under ~/Code and ~/agents (maxdepth 7): AI-MAESTRO-AUTONOMOUS-AGENT 2, AI-MAESTRO-JANITOR/ai-maestro-janitor 11, AI-MAESTRO-MAINTAINER-AGENT 2, AI-MAESTRO-PLUGIN 2, AI-MAESTRO-WEBDESIGN-AGENT 1, AgentlensPro 5, EMASOFT-ASSISTANT-MANAGER 1, llm-externalizer 1 = 25, none under ~/agents.
- Total measured: 28 (3 + 25), in 9 projects. The "11" equals the janitor repo's count alone.
- Verdict: "3 in ai-maestro" CONFIRMED; "11 total" REFUTED (28 measured; maxdepth 7 may undercount).

## Step 5 — ai-maestro slug folder has a design/ dir
- `drwxr-xr-x 3 ... Sep 24 07:36 design` and `memory` (94 entries).
- Verdict: CONFIRMED — the slug folder already holds a design/ dir (the legacy LOCAL corpus; DD5 says 1 card remains there).

## Step 6 — Claude Code names a project reached through ~/Code by its realpath
- 190 slug folders; `-Users-USER-Code-*` 81, `-Volumes-EmaUITEK4TBSSD-Code-*` 30; 19 project names appear under BOTH prefixes, e.g. AI-MAESTRO-AUTONOMOUS-AGENT-ai-maestro-autonomous-agent, AI-MAESTRO-JANITOR-ai-maestro-janitor, AI-MAESTRO-MAINTAINER-AGENT-ai-maestro-maintainer-agent, AI-MAESTRO-PLUGIN-ai-maestro-plugin, AI-MAESTRO-WEBDESIGN-AGENT.
- Verdict: REFUTED. Claude Code's slug follows the path the session was started from, not always the realpath: the same project has two slug folders depending on whether it was opened via ~/Code or /Volumes/... (inferred from the folder names; which session used which path was not checked). A LOCAL root in the slug folder therefore splits one project's LOCAL cards across two folders unless the plugin canonicalises.

## Step 7 — 7KY62GNB card lines 118-122
- 118: OPEN — bodies of YQLAKLD9 and 40U5M0DD not read.
- 119: OPEN — ensure-deps.sh reinstall trigger on package.json/lock changes lacks USER consent.
- 120: OPEN 2026-10-23 PER-SCOPE INDEX — "... PROJECT and LOCAL indexes go in <project>/.claude/local/pillar-index/ with a nested .gitignore containing *; the USER index goes in ~/.claude/3-pillars/pillar-index/; no ~/.aimaestro or ~/.cache rung and no AIM_..." (cut at 500 chars).
- 121: OPEN 2026-10-23 derived TRDDs to file — (a) trdd-create collision check covers the old slug folder, not in-tree .claude/local/design; (b) scopeOfDesignDir tags USER only on a cross-projects-coordination path.
- Verdict: CONFIRMED — the collision lines sit at 120-121 as the proposal says (the command printed 118-122, not 105-125).
