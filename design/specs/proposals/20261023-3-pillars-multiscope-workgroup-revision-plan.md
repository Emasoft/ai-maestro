---
spec: 3-pillars-multiscope-workgroup-revision-plan
spec-version: 0.2.13
status: draft
created: 2026-10-23T12:38:08+0200
updated: 2026-10-24T13:54:24+0200
maintainer: ai-maestro
project-id: ai-maestro
requested-by: TRDD-7KY62GNB (plan Step 4)
---

# DRAFT — 3-pillars revision plan: multi-scope indexes, workgroups, card copies, notify list

**Status: DRAFT, not normative.** This file proposes changes to `design/specs/3-pillars-spec.md`, to
four rule files, to the four tools and to the skills. Nothing here is applied. It lives in
`design/specs/proposals/` per `design/specs/README.md` (a draft has no authority until approved).

**Provenance.** This file is a proposal written by the supervising session from the USER directives it cites in §1; it is not normative. Its plugin code citations are plugin HEAD `f8f64ff`, with line numbers of the `src/` files (for example `src/scripts/trddgrep.mjs`): every plugin citation of that form that carries no commit tag was re-read at that commit in 0.2.9 and matched, and a citation that names another commit (for instance `c74c84b`) was measured there and says so. The installed `trddgrep` runs the bundle `dist/trddgrep.mjs`, whose line numbers differ from those of the `src/` files. Evidence pasted in §9.2 was not re-measured in 0.2.9 unless its entry says so, except its plugin line citations, which the re-read above covers. Where the only source is the uncommitted plugin working tree as of 2026-10-24 (WT), the citation gives the symbol or file name and no line number, because that tree is being edited. Janitor and ai-maestro citations keep their line numbers. The two USER acts that U11 quotes reached this session through the plugin session, so the supervising session checked both in the plugin session's own transcript: the USER's turn at 2026-10-24 05:58:04+0200, and the USER's 06:00:18+0200 answer to the plugin session's question, which chose the two options U11 records. This file lives in `design/specs/proposals/`, which `specgrep` does not scan (it scans the documents directly under `design/specs/`), so a `specgrep` lint run says nothing about this plan.

Owning card: TRDD-7KY62GNB, plan Step 4 (`~/.claude/plans/zesty-percolating-tide.md`, host-local).
Plugin repo: the 3-pillars plugin checkout, `3-pillars-tasks-management` (written `$P` below; its location is host-specific). `<ai-maestro>` below means the ai-maestro checkout.

Evidence markers: **✓ VERIFIED** = read in this session, with `file:line`; **? INFERRED** = not read
or not measured. The commit each plugin line number is measured at is stated in the Provenance paragraph above.

**Binding constraint on everything below — USER ruling 3 (2026-10-21, verbatim on TRDD-7KY62GNB):**
"for example if you delete those rules before having installed the plugin with the new rules/skills, you create a temporary void of instructions for the dozens of claude code instances running now.  you must do it after the plugin is  published on the Emasoft/emasoft-plugins marketplace and installed at user scope."
Scope of the ruling (decided): it blocks REMOVING or REWRITING the EXISTING rule and skill files that
running instances load (janitor-shipped `~/.claude/rules`, the ai-maestro overlays, the
ai-maestro-plugin `ama-*` skills, `governance-trdd-kanban.md`); those deltas (§4, and the parts of
§3 and §6 that rewrite them) are applied only after the plugin is published and installed at user
scope. It does NOT block plugin code, plugin help text, the plugin's own NEW skill, or this spec
proposal text. Known window, stated and accepted: between publish and the rule deltas, the tool
applies declared-scope precedence while the installed IND rule still says "path is authoritative".
PRRD golden rules are USER-only; nothing here edits one.

---

## 1. Requirements — the USER directives, verbatim, each with the requirement derived from it

**U1** (index independence): "tell the claude handling the 3-pillars plugin to make the folder with the 3-pillars indexes independent from ai-maestro. maybe a subfolder of ~/.claude would work fine, but you must make sure its only for user-scoped trdd, not for project scoped or local scoped trdds. those 2 should still have their indexes inside the specific project folder the trdd belongs to. in ai-maestro those are called workdirs of the agents, but they are always the same project folders of claude code instances, with local scoped data in the slug dirs under ~/.claude/projects"
- R1: the USER-scope index lives under `~/.claude/`; the PROJECT and LOCAL indexes live inside the
  project folder; no index location depends on `~/.aimaestro`.

**U2** (portability, all-scope search): "this should have been planned better before in the plan phase, since we need those indexes to survive and being independent of ai-maestro or even of claude, since if the same project is moved on the cloud via claude desktop, for example, it must still bring with it all trdds project scoped. but the trddgrep must still be able to search them all: user scoped, project scoped and local scoped."
- R2: moving a project folder carries its PROJECT cards (and its index cache); `trddgrep` can
  search all three scopes in one call.
- Honest reading of "indexes survive": the index stores ABSOLUTE realpaths (§9 item M1, the peer
  measurement: `files.path TEXT PRIMARY KEY` in `$P/src/lib/pillar/index-db.ts`, rows are absolute
  realpaths) and is keyed by a realpath hash (3P-IDX-02). A moved folder therefore REBUILDS its
  index on first use. What survives is the CARDS; the index is a rebuildable cache (3P-IDX-01) and
  is rebuilt silently (§9 M2). The plan does not try to make the index itself portable, because
  that would make the cache an authority.

**U3** (workgroup, multi-copy): "it is essential that if the user/global scoped trdd (that are actually split in workgroups, the groups of agents working on the same projects together) are assigned to a specific agent/main-claude, the agent must be able to find it with trddgrep, so it will know what tasks it must do. The best way to do this is to user the power of the trdd files of being all-encompassing. not only they contain the kanban data, but they should also contain the workgroup name if they are user scoped. in this way it becomes irrelevant where the trdd files are or where the index is deployed. the trddgrep will search them all, and will automatically be able to know what workgroup each trdd belongs to, if it is user scoped or project scoped, etc. each trdd has a unique id, ao even if the trdd are duplicated into the projects folders of many different agents/claude-instances, the trddgrep knows it is the same trdd, and it will always update all copies of it. just checking the frontmatter fields "scope" and "workgroup" and "assigned-to" would be enough to determine what agents must be notified of changes, for example."
- R3a: a USER-scope card carries `workgroup:`; scope and workgroup are read from the FRONTMATTER,
  not inferred from the path.
- R3b: the same id in several folders is ONE card with several COPIES; a write updates every copy
  `trddgrep` knows about.
- R3c: an agent finds the USER cards assigned to it with `trddgrep`.

**U4**: "yes, my typo. it is 'assignee' of course"
- R4: the field U3 calls "assigned-to" is the existing `assignee:`. No new field.

**U5**: "the agent that made the changes to the trdd is responsible to notify all the parties involved after every change"
- R5: notification is the EDITING AGENT's duty, after every change.

**U6**: "the trddgrep must only provide a list after each edit of all the assignee and the judges that needs to be notified, but the actual messages must be sent by the agent that made the changes. of course inside the ai-maestro harness, any change to the trdd will also enforce the governance rules that include the notification of assignements or of mandates (to agents) and of approval requests (to judges, like MANAGER agent or CHIEF-OF-STAFF agents)"
- R6: `trddgrep` prints, after every write, the list of parties to notify; it sends NOTHING. Inside
  the harness the governance rules additionally apply (assignment and mandate notices to agents,
  approval requests to judges).

**U7**: "the difference is that while inside the maestro harness it is possible to use the ai-maestro scripts/api to send the messages exactly to the agents that need to receive the notification or approval request, because ai-maestro knows them all and know where they are and how to identify them and message them, in the case of the trddgrep used outside of the ai-maestro harness, as normal trdd files scattered around, there is no secure way to identify the agents or claude projects that are mentioned in the frontmatter as assignee or judges. so finding them is somthing that cannot be automated, but must be done proactively by the same agent that made or update the trdd file. usually using sendmessage or opening an issue on github on the project relative to the trdd and attaching the updated trdd file."
- R7: inside the harness the agent delivers through the ai-maestro scripts/API; outside it, the
  agent delivers by hand (SendMessage, or a GitHub issue on the card's project with the updated card
  attached). The tool never resolves a name to an identity outside the harness.

**U8**: "be sure to plan this well and to consult the advisor on this"
**U9**: "then once you planned the new specs and rules for the 3 pillars system, and planned the changes to the skills and the help screens of the 4 tools, you can again ask the advisor opinion. and only if everything is ok you will finally send the plan to the new 3-pilllaranplugin claude."
- R8/R9 (process): advisor review of this plan before it is sent to the plugin session; the
  orchestrator sends it, not this file's author.

**U10** (LOCAL cards and their index live in the Claude project slug folder; three USER answers, 2026-10-23, recorded in the plugin session and this one; they override U1's "inside the specific project folder" for LOCAL data and reverse TRDD-WY198OIP and the owner's 2026-09-12 directive, ai-maestro#163): 13:47:54Z, mid-turn message: "local scoped trdds should stay in the slugs of the claude project like the local wikimems". 13:53:59Z, AskUserQuestion answer: "LOCAL cards stay in ~/.claude/projects/<slug>/design. Where should the index for those LOCAL cards go?"="Slug dir, beside the cards (Recommended)". ~14:00Z, this session (the two literal home paths are rewritten and elided under the PROJECT-card quote rule): "for the 3-pillars plugin, we must follow the same structure of the wikimem for local scoped trdds. for wikimem local scope memories we use this (example: ai-maestro project): `~/.claude/projects/<slug>/memory` so it is only logical to use the following for local scoped design: `~/.claude/projects/<slug>/design`" [two literal home paths elided — PROJECT-scope card]
- R10: LOCAL cards are in `~/.claude/projects/<slug>/design/`, under the same slug the LOCAL wikimem uses (DD5, DD14); the LOCAL index sits beside those cards as one file (U11, R11, DD2).

**U11** (USER directive of 2026-10-24T05:58:04+0200, relayed verbatim by the plugin session; it supersedes the PROJECT half of the USER's 13:45:42Z answer (".claude/local/pillar-index"), the plugin session's rendering of the USER's 13:53:59Z LOCAL answer as `~/.claude/projects/<slug>/pillar-index/` (that answer, "Slug dir, beside the cards", agrees with U11), and the index paths of 0.2.7's R10, DD2 and DD3): "pillar-index? wrong name to give to the folder. correct the folder name to 'design'. And be sure distinguish the 3 different indexes paths: local_scope_index_3ps.db (in the slug design subfolder of each ~/.claude/project/<slug>/), project_scope_index_3ps.db (in the design subfolder of each project) and user_scope_index_3ps.db (in the ~/.claude/three_pillars_system/ or whatever you used for global/user scope)." The USER typed the singular `project`; the folder on disk is `~/.claude/projects/<slug>/` (a correction by the supervising session). At 06:00:18+0200 the USER accepted two options the plugin session offered, quoted verbatim: "On first use, trddgrep adds a design/.gitignore with the lines *_index_3ps.db, *_index_3ps.db-wal, *_index_3ps.db-shm. You commit that file once; it then protects every clone." and "~/.claude/3-pillars/design/ … which will be the USER design root. It sits there even while the cards are still in the janitor's folder." The ignore-line spelling, the fail-closed check, the corpus test, the LOCAL build rule, the folders the tool creates, the consumer skip, the mapping of every resolvable USER root to the one USER index file the USER named (`user_scope_index_3ps.db`), the eviction rule, the duration of the interim USER split and the V6 eviction test are this session's decisions, not the USER's; each is tagged (session decision) where it is decided. The interim USER split itself (the USER index in `~/.claude/3-pillars/design/` while the USER cards stay in the janitor's folder) is the USER's choice: the accepted option reads "It sits there even while the cards are still in the janitor's folder."
- R11: each scope's index is ONE file in that scope's design folder: `local_scope_index_3ps.db` in `~/.claude/projects/<slug>/design/`, `project_scope_index_3ps.db` in `<project>/design/`, `user_scope_index_3ps.db` in `~/.claude/3-pillars/design/` (DD2, DD3); the USER cards are the one exception: until DD6 or ruling 3 moves them to `~/.claude/3-pillars/design/`, they stay in the janitor DATA `design/` (DD3), which is the USER's choice (U11), so the USER index sits apart from them. LOCAL has its own interval, between C1 and C5/D2, stated in §5.1 Index location.

**An earlier directive that bears on U3 — ai-maestro#164 (a bare `#164` anywhere below means this ai-maestro issue, not one in the plugin repository) (owner directive 2026-09-12, quoted there
verbatim; ✓ VERIFIED by `gh issue view 164 --repo Emasoft/ai-maestro`, state OPEN):** USER-scope
work is split into GROUPS ("One GROUP can include many TEAMS"); "each group has a dedicated github
repo that only carry the design folder of the group"; and "user scoped design group folders are only
created and managed when inside ai-maestro harness. agents outside the ai-maestro harness cannot read
or write into the user-scoped design group folders." U3's "workgroups, the groups of agents working
on the same projects together" names the same concept. The tension between #164's
outside-the-harness prohibition and U3/U7's scattered-files model is settled by decision Q1 (§8).

---

## 2. Decisions — made under the USER delegation, with the advisor

The USER delegated these choices: "do not ask for my opinion. ask the advisor." Each row is a DECISION
made by the planner with the advisor (each row's `why` column carries its reasoning; the advisor rounds themselves are in a gitignored working file on the planning host), not an open default.

| # | decision | why |
|---|---|---|
| DD1 | Every index is a rebuildable, gitignored CACHE (3P-IDX-01 unchanged). | U2 survival is the cards'; §1 R2 note. |
| DD2 | The PROJECT index is the file `<project>/design/project_scope_index_3ps.db`. The tool ignores it by writing the exact line `*_index_3ps.db*` into `design/.gitignore` (session decision; that one line also covers the `-wal`, `-shm` and `-journal` files; a second run leaves the file byte-identical; the tool creates the file when absent, and it stays untracked until the project owner commits it). It is fail-closed, and one index build runs in a fixed order that the type checker cannot see (session decision): (1) the corpus test below; (2) for a PROJECT index, write the line (idempotent), then re-read `design/.gitignore` and confirm the line is present; (3) run `git -C <designDir> check-ignore -q <basename of the index file>` (this form answers from any working directory, and the index file and even its folder need not exist); (4) build. Exit 0 (ignored) builds. Exit 1 (the file is tracked, or a later `!` negation line un-ignores it) prints one loud stderr warning and answers from the full card walk, as DD4. Exit 128 (git could not answer: the folder is not in a git work tree, or the repository is corrupt; a repository with dubious ownership is ? INFERRED to give 128 too, not reproduced) builds only when the step (2) re-read found the line, because then nothing can commit the file, and it separates two cases by a `.git` entry test alone (a file or a directory named `.git` in the folder or any ancestor): if none exists, it is not a repository and the build is silent; if one exists while git cannot answer, the build prints a loud stderr warning (the fail-fast policy). A `git rev-parse --is-inside-work-tree` probe is not used: it gives 128 in both cases too (measured 2026-10-24: a folder outside any repository, and a repository whose `.git/HEAD` is garbage), so it separates nothing. Known limit: a `.git` ancestor walk is not git's repository discovery; it ignores filesystem boundaries, `GIT_CEILING_DIRECTORIES`, `GIT_DIR` and a `.git` file that points elsewhere, so it can disagree with git (? INFERRED from git's documented discovery rules, not reproduced); the result is a wrong warning or a silent build behind a re-read ignore line, not a committed index. If the line is not present after the write (for instance an unwritable `design/`), the tool answers from the walk. Git absent (exit 127 from a shell, a spawn ENOENT in-process) is handled as exit 128 with the same guards (session decision). The ignore check applies to every scope whose index folder lies inside a git work tree, but only the PROJECT scope writes a `.gitignore`: for USER or LOCAL, exit 1 (for instance `~/.claude` kept inside a dotfiles repository) means the tool answers from the walk with one loud warning that names the line to add (session decision). Measured 2026-10-24 with git 2.56.0; the exit statuses 0 (ignored), 1 (none ignored) and 128 (fatal error) are the documented ones, from the EXIT STATUS section of `git help check-ignore` (✓ VERIFIED by reading that section of the `git-check-ignore` man page, rendered with `col -b`). The LOCAL index is the file `~/.claude/projects/<slug>/design/local_scope_index_3ps.db`, beside the LOCAL cards. Corpus test (session decision; a C1 deliverable, not current behaviour): today the code has no corpus test, because `assertCorpusRoot` (`store.ts:101-114`) accepts any existing directory; the index is TRDD-only, walking the zones `proposals`, `tasks` and `archived` (`kinds.ts:220`, at plugin f8f64ff) non-recursively (`store.ts:137-150`), and `specs/`, `requirements/` and the PRRD are never indexed (`kinds.ts` and `store.ts` are identical at HEAD and in the WT). A design folder is a corpus root when it holds a zone folder (`proposals/`, `tasks/`, `archived/`) or a `TRDD-*.md`; a folder holding only index files, a `.gitignore`, or both is not, and neither is a `design/` holding only specs, requirements or a PRRD. A folder that fails the test gets no index and no `.gitignore`, in every scope, PROJECT included. The corpus test is evaluated once per invocation, before the registry block of `trddgrep` (`src/scripts/trddgrep.mjs:382-393` at plugin f8f64ff, which runs for every verb except `help`, `--help` and `-h`, and today registers any existing folder, with no corpus test), and its result feeds two consumers: C2's first-sight registration, which skips a folder that fails the test (DD3; the C2 row of §7 owns the skip, its test and its neuter), and C1's index build, step (1) of the order above. It never gates the corpus-root resolver (`findDesignRoot` in `design-root.ts`, and `--design-dir`) that `prrdgrep` and `specgrep` may share (C1 row: a characterization test pins it). `trddgrep env` PREDICTS the index decision and never performs it (session decision, made after the last review round; a C1 deliverable): it runs steps (1) and (3) of the order above without writing anything and never runs step (2). It prints `index=<path>` when the build would use an index, else `index=none <reason>`, with exactly one reason for each way the order ends without an index: `not-a-corpus` (step (1) fails; the retired in-tree LOCAL folder `<project>/.claude/local/design` also reports it, because it is never an index corpus, see the LOCAL build rule in §5.1 Index location), `not-ignored` (step (3) exits 1: a USER or LOCAL index folder inside a git work tree that does not ignore the file, or a PROJECT index that is tracked or un-ignored by a later negation line) and `git-unavailable` (step (3) exits 128, or 127 for git absent, while a `.git` entry exists; the build prints its loud warning there and builds only behind a re-read ignore line, as above, so for a PROJECT index `env` prints `index=<path> git-unavailable`, and for a USER or LOCAL index, which write no line, `index=none git-unavailable`). For a PROJECT index whose ignore line is not yet present, `env` cannot run step (3) as the build would, because the build writes the line first; it prints the path followed by `(ignore line not yet present)`. `env` does not predict the unwritable `design/` outcome, which belongs to step (2). `env` is not read-only today: the registry block of `trddgrep` runs for `env` (its guard excludes only `help`, `--help` and `-h`), so `env` registers a corpus, and after the C2 skip only one that passes the corpus test; making `env` skip that block is a behaviour change outside 0.2.9 and goes to a card (not yet filed). | U11 (05:58:04+0200) and the USER's 06:00:18+0200 acceptance of the option that puts the ignore lines in `design/.gitignore` (quoted in U11). That option named three globs (`*_index_3ps.db`, `*_index_3ps.db-wal`, `*_index_3ps.db-shm`); the single line `*_index_3ps.db*` is this session's choice, not the USER's: it covers those three plus the `-journal` rollback file in one line. The plugin working tree as of 2026-10-24 writes the USER's three lines instead (`PROJECT_IGNORE_LINES` in `index-db.ts`, WT), and those leave two files not ignored, measured with `git check-ignore`: the `-journal` rollback file (created by the sidecar handling in `index-db.ts`, WT) and the heal ledger `<index file>.heal.json` (its default name in `index-db.ts`, WT); the plugin session was told on 2026-10-24. They supersede the PROJECT half of the USER's 13:45:42Z answer (".claude/local/pillar-index") and the 13:53:59Z LOCAL rendering (`~/.claude/projects/<slug>/pillar-index/`); both stay in U10 and TRDD-7KY62GNB as the record. The index sits beside the cards and is not a card (it is not a `TRDD-*.md`), and any consumer that reads every file in the folder must skip `*_index_3ps.db*` (session decision; the consumer-skip EHT, derived tasks of §7). That skip cannot bind `grep -r`, which ignores `.gitignore`: a recursive grep over a project now also scans the binary index file, and the remedy is the caller's `-I` or `--exclude='*_index_3ps.db*'` (a known cost and a USER-report item). Read effect, not claimed by the rationale above: on a PROJECT corpus `openIndex` calls `ensureProjectIndexIgnore` (both in `index-db.ts`, WT), and the six read verbs `why`, `unblocks`, `roots`, `show`, `board` and `next` reach `openIndex` (the verb dispatch in `trddgrep.mjs` runs `loadGraph` for them, which goes through `tryIndex` to `loadTrddGraphViaIndex` in `index-open.ts`; all WT), so a read can write `design/.gitignore` once and leave a clean tree dirty, which blocks a publish that requires a clean tree (CPV's `publish.py`). The USER's accepted option says "On first use", which covers reads, so this plan does not restrict it; the mitigation is the rollout order of §7 (commit `design/.gitignore` first in each known repo). There is no write gate to go around in either codebase: `lib/pillar/write-gate.ts` was removed from ai-maestro in commit `b48085869` (under TRDD-7KY62GNB; ✓ VERIFIED against git on 2026-10-24: the commit deletes the file and is an ancestor of ai-maestro HEAD), and the plugin has none at HEAD or in the WT. The nested `*` gitignore of §9 M3 is no longer used. |
| DD3 | The USER index is the file `~/.claude/3-pillars/design/user_scope_index_3ps.db`. Opening the USER index needs two folder levels, `~/.claude/3-pillars/` and its `design/`, and creates them when absent (session decision). C1 creates no index file outside the scope's design folder and no folder beyond `~/.claude/3-pillars/` and its `design/` (C1 row; C1 card no-create box) (session decision); `~/.claude` itself is not 'beyond': it is their ancestor, which the registry or the recursive mkdir of the index folder may create. That rule is about the index, not the registry: the corpus registry (C2, DD12) creates `~/.claude/3-pillars/` on first sight of any corpus (at plugin HEAD f8f64ff, any existing design folder; after the C2 skip, one that passes the corpus test), before any index decision. `registryPath` and `observeCorpus` in `registry.ts` write `<home>/.claude/3-pillars/corpora.json` through `updateJson`, and `acquireLock` in `json-io.ts` makes the parent folder with a recursive mkdir (plugin HEAD f8f64ff, by symbol name; ✓ VERIFIED by reading, not executed), so on a HOME without `~/.claude` the first `trddgrep` invocation that sees a corpus (any verb except help) creates `~/.claude` and `~/.claude/3-pillars/` before any index is opened, and this plan does not make the USER index build depend on `~/.claude` already existing. Node's recursive mkdir creates every missing ancestor (confirmed by experiment on 2026-10-24 for `mkdirSync` alone, run in a scratch fake HOME), and `openIndex` makes the index's parent folder with such a call (`index-db.ts:925-926` at plugin HEAD f8f64ff; by symbol only in the WT; ✓ VERIFIED by reading, not executed). Until DD6 or ruling 3 moves the USER cards there, they stay in the janitor DATA `design/` folder (`userDesignRoot()` rung (b), DD6), so the USER cards and the USER index sit in different folders: that split is the USER's choice (U11: "It sits there even while the cards are still in the janitor's folder."), and only its duration, until DD6 or ruling 3, is this session's (session decision). A design folder that fails the corpus test (DD2) is not a corpus: C2's first-sight registration skips it. The C2 row of §7 owns that skip, with its test and its neuter, and the C1 row refers to it; the C1 card's hazard box keeps only that half (session decision). The folder `~/.claude/3-pillars/design/` is classed user on every `userDesignRoot()` rung, so it never gets a PROJECT index or a `.gitignore` (C1 row; the two `~/.claude/3-pillars/design` rows of the scope table in §5.1 Index location) (session decision, made after the last review round). | U11 ("or whatever you used for global/user scope") and the USER's 06:00:18+0200 acceptance of the option `~/.claude/3-pillars/design/` (quoted in U11); this replaces the earlier DESIGN choice `~/.claude/3-pillars/pillar-index/` (from U1, "a subfolder of ~/.claude"). On the planning host the folder was absent when measured (§9 M10, 2026-10-24), so nothing collided there. The 0.2.8 rule that the `trddgrep` walk-up skips a folder failing the corpus test is withdrawn, because it could resolve an ancestor's corpus and blocked `trddgrep new` in a specs-only `design/` (review r5 H3) (session decision). |
| DD4 | The `~/.aimaestro/pillar-index` and `~/.cache/3-pillars/pillar-index` rungs and BOTH env overrides (`AIM_PILLAR_INDEX_DIR`, `PILLARS_INDEX_DIR`) are dropped. An unwritable index dir prints one loud stderr warning and the command answers from the full card walk. | U1. The earlier resolver order of `pillarIndexDir()` was, ✓ VERIFIED at plugin 1cd9282 `src/lib/pillar/state-dir.ts:18-34`: (a) `AIM_PILLAR_INDEX_DIR` (b) `PILLARS_INDEX_DIR` (c) `~/.aimaestro/pillar-index` when `~/.aimaestro` exists (d) `$XDG_CACHE_HOME`-or-`~/.cache` + `/3-pillars/pillar-index`; plugin 7cb3c7f already dropped the rungs and the overrides, and HEAD f8f64ff exports `pillarIndexDirFor(designDir, env, home)` at `state-dir.ts:30`. Cost: the entries under `~/.aimaestro/pillar-index` (279 on the planning host when measured, §9 M10) become orphans; they are regenerable cache. Tests must redirect `HOME` instead of setting an override. |
| DD5 | LOCAL cards live in `~/.claude/projects/<slug>/design/`, the `design/` sibling of the LOCAL wikimem `memory/` in the same slug folder. DECIDED by the USER (13:47:54Z: "local scoped trdds should stay in the slugs of the claude project like the local wikimems"; ~14:00Z, quoted in U10 and DD14). The in-tree `<project>/.claude/local/design/` is a RETIRED location: this reverses TRDD-WY198OIP and the owner's 2026-09-12 directive (ai-maestro#163, still OPEN); cards still in it stay until D2 (TRDD-7N3XAFKS) moves them and D1 (TRDD-QMM0UIE9) flags them. Q11 is answered. | ✓ VERIFIED (2026-10-23, §9 M13): 31 cards sit in 9 slug-dir corpora (1 for ai-maestro, BAXXIG0J) and the in-tree `.claude/local/design/` roots hold 3 cards in ai-maestro (28 across 9 projects at maxdepth 7, measured later the same day); `git check-ignore` reports `.gitignore:205` `.claude/local/` in ai-maestro. The classifier still recognises both layouts (`kinds.ts:421` block comment at plugin c74c84b, where the function `scopeOfDesignDir` is at `kinds.ts:430`: "Both stay until the migration has run and the old layout is empty"; at plugin HEAD f8f64ff that comment is gone and `scopeOfDesignDir`, `kinds.ts:410-433`, still returns `local` for both layouts, the in-tree one at `kinds.ts:429` and the slug one at `kinds.ts:430`); C4 makes the slug folder the LOCAL one. |
| DD6 | The USER CARD root (not only the index) moves to `~/.claude/3-pillars/design/`, after ruling 3 and in agreement with the janitor; until then `userDesignRoot()` keeps reading the janitor DATA folder. | ✓ VERIFIED `$P/src/lib/pillar/user-design-root.ts:18` `userDesignRoot()`: (a) `PILLARS_USER_DESIGN_DIR` (b) the janitor DATA `design/` when it exists (c) `~/.claude/3-pillars/design`. U2 asks for independence from ai-maestro; rung (b) is an ai-maestro-janitor plugin DATA folder. 9 cards live there today, 1 with `scope: user` (§9 M11). |
| DD7 | Copy sync is bounded to the corpora THIS HOST knows (a host corpus registry, §5.1). A clone of a workgroup's own repository (#164) is a registry corpus like any other, so USER cards cross hosts by push and pull there (Q10). Every other copy (another host outside the group, a cloud clone) is reached by the editing agent's notice with the card attached. | Advisor finding 1; U7 (no secure discovery); #164 (the group repo). |
| DD8 | A declared frontmatter `scope:` wins over the path. An ABSENT `scope:` is derived from the path, as today (no finding). A declared scope that disagrees with the folder it sits in is a lint finding, never an auto-repair. GRANDFATHERING (mirrors 3P-KAN-21): a USER card without `workgroup:` gets `USER-WORKGROUP-MISSING` as WARN when its `created:` predates the tool constant `WORKGROUP_REQUIRED_SINCE` (an ISO date in the new shared scope module `$P/src/lib/pillar/scope.ts`, set by C9 to the 5.0.0 release date), and as ERROR on or after it; never autofixed, the tool cannot know the group. | U3; advisor finding 3. The absent case is required: the doctor's own comment records that 312 of 659 cards omit `scope:` (✓ VERIFIED `$P/src/lib/trdd-doctor.ts:746-750`, SCOPE-CONTRADICTS-PATH block), and 8 of the 9 USER-root cards omit it (§9 M11). Without the absent rule the reversal is undefined on half the corpus. |
| DD9 | A copy of a USER card placed inside a project folder goes in that project's slug LOCAL root `~/.claude/projects/<slug>/design/` (outside the project folder, never pushed), never in `<project>/design/` (pushed). | Privacy follows storage, as the doctor's symlink-escape rule states (✓ VERIFIED message text at `$P/src/lib/trdd-doctor.ts:819`). A `scope: user` card in a pushed root publishes cross-project designs. |
| DD10 | A multi-copy write is ALL-OR-NOTHING: every known copy is read and checked (the `--expect` guard, the field gate) under its own lock before ANY copy is written; one divergent or stale copy refuses the whole write (exit 2) and names every copy. | Advisor finding 2 ("never silently pick a winner"); mirrors the existing all-or-nothing `edit` batch (trddgrep help: "a batch is ALL-OR-NOTHING"). |
| DD11 | MINT creates exactly ONE copy, at the root `--scope` names. Multi-copy applies to UPDATES only. Copies are created by the agents that receive the card (a file drop), never by the tool fanning out. | A tool that fans a new card into folders it was not asked to touch writes outside the caller's scope. |
| DD12 | Registry write discipline: a corpus is APPENDED to `~/.claude/3-pillars/corpora.json` (tmp+rename under a lockfile) the first time any invocation sees it, and that is the only read-path write, so steady state is read-only. A corpus is marked `missing` lazily, only by write verbs and `index-verify`; reads report a vanished corpus on stderr and write nothing. | Advisor round 1, point 2: "missing-marking" and a read-only steady state contradicted each other. |
| DD13 | An UNWRITABLE copy (sandbox or permission refusal on another project's folder) makes the multi-copy write refuse all-or-nothing (exit 2), naming the unwritable copy. The caller may pass `--copy <path>` to update its own copy only, knowingly; NOTIFY then lists the other copies' paths as stale. | DD10 extended to the failure the harness sandbox actually produces; a silent partial write would create divergence on purpose. |
| DD14 | LOCAL slug identity. The plugin MATCHES the slug the LOCAL wikimem already uses (USER directive ~14:00Z, 2026-10-23, quoted with the two literal home paths rewritten and elided): "for the 3-pillars plugin, we must follow the same structure of the wikimem for local scoped trdds. for wikimem local scope memories we use this (example: ai-maestro project): `~/.claude/projects/<slug>/memory` so it is only logical to use the following for local scoped design: `~/.claude/projects/<slug>/design`" [two literal home paths elided — PROJECT-scope card]. ONE function: `slugOf(path) = path.replace(/[^A-Za-z0-9]/g, '-')`, no collapsing. INPUT: the AS-TYPED path of the directory holding `design/` (findDesignRoot's lexical result, never realpath) or CLAUDE_PROJECT_DIR as typed, NEVER `process.cwd()`, which from a subdirectory yields a slug that does not exist. ONE LOCAL root, NO read-union (advisor, 2026-10-23): a union would show cards whose sibling memory is invisible on two-spelling projects. A lint finding when two spellings of one project both hold LOCAL cards. A worktree session slugs the worktree path (same quirk as Claude Code memory; not fixed here). | Directive: USER ~14:00Z and 13:47:54Z. MEASURED: the slug follows the cwd AS TYPED, not its realpath (`~/Code` is a symlink to a volume-mounted path: 81 `-Users-…-Code-*` slug dirs vs 30 `-Volumes-…-Code-*`, at least 10 projects under both). The encoding was measured twice: by the plugin session on 20 of 20 paths holding an underscore, a space or a dot, and by this session on 24 slug dirs (21 match `[^A-Za-z0-9]` to dash, 0 match slash-only, and the 3 misses are worktree slug dirs whose first recorded cwd is the parent repo, a cwd matter and not the encoding). NOT measured: non-ASCII paths (none on this host) and the over-200-character cut plus hash. ai-maestro `lib/trdd-create.ts:46-49` uses the right encoding; `lib/claude-conversation.ts:119` replaces only the slash and is wrong for those characters (D3, TRDD-98SYFA1K). Accepted costs, inherited from LOCAL wikimem and not fixed here: the `~/Code` vs `/Volumes` split of slugs, worktree and isolation-worktree slugs, a CLAUDE_CONFIG_DIR override moving the root, lossy slugs, write-guarded subagents unable to write the slug folder, LOCAL cards no longer travelling with a folder copy. |
| DD15 | A card under `<project>/.claude/local/design/` is a lint finding, "LOCAL card in retired location", exit 1. It is a DETECTOR and never a read root (D1, TRDD-QMM0UIE9); D2 (TRDD-7N3XAFKS) moves the cards, copy then cmp then safe-delete. | DD5. The in-tree cards are gitignored, so RULE 0 would require written approval to delete them; safe-delete is a recoverable move into `.trashcan/` after a cmp-verified copy, so none is asked. |
| DD16 | The three design folder locations are configurable by environment variable, bounded per scope (USER choice of 2026-10-24, quoted verbatim on C10): `PILLARS_USER_DESIGN_DIR` must be absolute and is refused when the realpath of the value itself when it exists, else of its nearest existing ancestor, or any ancestor of that realpath, holds an entry named `.git`, file or directory (the DD2 walk, with its known limit); `PILLARS_PROJECT_DESIGN_SUBDIR` and `PILLARS_LOCAL_DESIGN_SUBDIR` are one folder-name segment each (no `/` or `\`, no leading `.`, which also refuses `.`, `..` and `.git`; the LOCAL one may not be `memory`, the LOCAL wikimem store in the same slug folder, a stopgap until plan 0.2.14 sets the general collision rule), default `design`, and the LOCAL one parameterizes only the slug layout (the retired in-tree `.claude/local/design` stays fixed, DD15). A violation exits 2. All three are validated once before every verb except `help`, `--help` and `-h`. An empty value means unset. Only the variables are checked, never the default roots. The PROJECT index follows the configured project folder and the LOCAL index the configured slug folder; the USER index stays at DD3's fixed path. | USER directive relayed by the plugin session, 2026-10-24. An unbounded value could take a PROJECT folder out of its repo or put a USER root inside one. Two disclosed behaviour changes of `PILLARS_USER_DESIGN_DIR` against plugin 6429eac (`user-design-root.ts` unchanged at 215246d): a value inside a git repo, and a relative value (resolved against the current folder at 6429eac), now both exit 2. Session decisions, not the USER's words: empty means unset, as at 6429eac; a violation exits 2; validation runs before every verb; the `.git` test matches a file or a directory; the leading-dot and `memory` limits; the default roots are not checked, because a `~/.claude` inside a dotfiles repo would otherwise be refused (the case DD2 warns of). The USER index stays at DD3's fixed path. `tests/registry.test.mjs` (plugin 215246d) sets the variable inside the plugin repo, so the repo limit breaks it; the fix is not decided here (C10 Notes). |

---

## 3. Spec changes — `design/specs/3-pillars-spec.md` (proposed; spec proposal text is not blocked by ruling 3, applying the rule deltas that rewrite existing rule files waits for publish and install)

**Version bump: `spec-version: 4.0.0` → `5.0.0` (MAJOR).** 3P-TRDD-06 is a scope MUST and is
reversed; 3P-VER-01 makes that MAJOR. The spec moves to the plugin (zesty Step 8); these clauses ride
that move. ✓ VERIFIED current `spec-version: 4.0.0` (spec frontmatter line 3) and the highest clause
ids in use: KAN-22, TRDD-13, ZON-12, DAG-03, IDX-15, BND-03 (spec read in full this session).

### 3.1 Amended clauses

Form note: below, clause anchors sit in list items, which keeps this draft out of specgrep's live
record set (verified: 382 records before and after this file). On promotion each clause is rewritten
in the spec's line-initial form (3P-MNT-03: the anchor and bold key-phrase at the line start).

- **`3P-TRDD-01` id-grammar** — replace "`MUST` be unique across BOTH scope roots (project + local)"
  with: "`MUST` be unique across EVERY scope root (project, local, user). The same id in two files
  in DIFFERENT corpora denotes ONE card held as COPIES (3P-CPY-01); the same id twice inside ONE
  corpus stays an ERROR (ID-DUPLICATE)."
- **`3P-TRDD-06` scope-is-path → scope-is-declared** (the REVERSAL, named as one): "A TRDD's scope
  is `project`, `local` or `user`. A declared `scope:` field IS the scope. An absent `scope:` is
  derived from the corpus root the file sits in (`<repo>/design/` = project,
  `~/.claude/projects/<slug>/design/` = local, the USER root = user). A declared scope that disagrees
  with its folder is a lint finding (3P-SCP-03) and `MUST NOT` be auto-repaired." Also state the LOCAL
  location as `~/.claude/projects/<slug>/design/` (the in-tree `.claude/local/design/` of
  TRDD-WY198OIP is retired, DD5).
- **`3P-ZON-08` local-promotion** — "ids are unique across BOTH roots" → "across every root"; add
  that promotion rewrites `scope:` (the declared field is now authoritative, so a moved file with an
  unchanged field has not changed scope).
- **`3P-IDX-02` outside-the-corpus** — keep "outside the corpus it indexes" (the slug
  `outside-the-corpus` stays until C9 renames it) and say what it now means: the index file sits
  in the folder of the cards it indexes but is not part of that corpus, which is the TRDD cards the index covers
  (the index is TRDD-only today; the corpus test, DD2). Replace the realpath-hash key with one index file per corpus
  folder: each scope's file name is fixed; a PROJECT index folder is unique per project and a
  LOCAL one per slug; one USER index serves every root `userDesignRoot()` can resolve ((a)
  `PILLARS_USER_DESIGN_DIR`, (b) the janitor DATA `design/`, (c) `~/.claude/3-pillars/design`) (the USER named one USER index file; serving every resolvable root with it is this session's decision),
  and a change of resolved root evicts and rebuilds it (session decision); for USER the index folder
  (`~/.claude/3-pillars/design`) differs from the card folder (janitor DATA `design`, rung (b))
  until DD6 or ruling 3: that split is the USER's choice (U11), and only its duration is this session's (session decision). Replace the staleness rule: the index records no corpus root; on every
  open the sync lists the live card paths under the resolved corpus root as absolute paths and
  evicts every indexed row not in that set, so an index opened against a different root is fully
  evicted and rebuilt (read from the plugin code (`syncWithin`, `diffIdentities`), not executed;
  the V6 test closes it; C1 publication-order box). Open risk: live paths are absolute as
  spelled, so a corpus reached by two spellings (a `~/Code` symlink and its `/Volumes` target)
  evicts and rebuilds on every switch; relative paths would instead keep stale rows when a folder
  moves. The C1 alias test characterizes this risk and does not close it: it records whether rows stay stable or the index rebuilds when one corpus is opened by two spellings, and it pins the outcome observed when C1 ships, so a later change in either direction turns it red and forces a decision; it asserts neither outcome is correct, and this plan does not assert that evicting on an alias
  switch is the right behaviour. Replace "(host state, gitignored)"
  with: "The PROJECT index is `<project>/design/project_scope_index_3ps.db`, ignored by the line
  `*_index_3ps.db*` in `design/.gitignore`; the LOCAL index is
  `~/.claude/projects/<slug>/design/local_scope_index_3ps.db`; the USER index is
  `~/.claude/3-pillars/design/user_scope_index_3ps.db`. No index location depends on any harness."
- **`3P-BND-02` discriminator-table** — add two rows: "`workgroup:` as a FIELD (its value, the board
  filter on it) → **IND**"; "group MEMBERSHIP enforcement (who may read or write a workgroup's
  cards, ai-maestro#164) → **DEP**".
- **`3P-GREP`** — list the three new families (3P-MNT-03 requires it).
- **Noticed, NOT in this plan's scope:** `3P-ZON-01` still names a `refused/` folder, while the owner
  ruling of 2026-09-24 made `refused` a column with no folder (the plugin's own
  `$P/src/lib/pillar/kinds.ts:215-219` says so, ✓ VERIFIED). File it separately; do not fold it in.

### 3.2 New family `3P-SCP` — scope, workgroup, identity

- `3P-SCP-01` **scope-field** — `scope:` takes `project | local | user`. Precedence: declared, else
  path-derived (3P-TRDD-06). A tool `MUST` compute scope through ONE shared function used by the
  mint, the linter, the board and the notify list.
- `3P-SCP-02` **workgroup-field** — a `scope: user` card `MUST` carry `workgroup: <name>`; a
  `project` or `local` card `MUST NOT`. Grammar (proposed, Q9): kebab-case,
  `^[a-z0-9][a-z0-9-]{0,63}$`. `workgroup:` is the USER-scope DISCRIMINATOR. It supersedes the
  PROPOSED `host-id:` discriminator of `aimaestro-kanban-multiagent.md`: #164 says there are no
  cross-host groups, so a group already implies its host; `host-id:` survives only as optional
  provenance. `project-id:` stays the PROJECT discriminator and `repo:` stays a per-card annotation.
  (? INFERRED that `host-id:` was never implemented: `grep -rn "host-id" $P/src` finds one hit, a
  comment at `$P/src/lib/trdd-create.ts:318` ("those bind through host-id / created-by instead"); no
  writer and no reader of the field was found.)
- `3P-SCP-03` **scope-path-agreement-is-linted-not-forced** — a declared scope whose folder is a
  different root is a WARN (`SCOPE-OUTSIDE-ITS-ROOT`), except the privacy case 3P-SCP-04.
- `3P-SCP-04` **privacy-follows-storage** — a `scope: local` or `scope: user` card stored in a
  git-tracked PROJECT root is an ERROR (`SCOPE-PRIVACY-LEAK`): the push publishes it.
- `3P-SCP-05` **user-root-is-a-location-not-a-shape** — the USER root is found by the resolver
  (`userDesignRoot()`), never by a path-segment convention. The
  `cross-projects-coordination/<group>/design` layout (`USER_SCOPE_SEGMENT`, ✓ VERIFIED
  `$P/src/lib/pillar/kinds.ts:372`; `isUserCorpusPath` `:387`; both at plugin c74c84b, and neither exists at plugin HEAD f8f64ff, where `scopeOfDesignDir` is `kinds.ts:410-433`) is RETIRED: a frontmatter field now
  carries the group, which is the decision kinds.ts:355-365 says the shape was waiting for
  ("belongs with groups (ai-maestro#164)").

### 3.3 New family `3P-CPY` — copies

- `3P-CPY-01` **same-id-same-card** — files sharing an id across corpora are copies of ONE card.
  There is no master copy.
- `3P-CPY-02` **known-copies** — the copies a tool can see are those in the host corpus registry
  (3P-CPY-05) plus the corpus it was launched in. A tool `MUST NOT` claim to have updated copies it
  cannot see; its output names exactly the copies it wrote.
- `3P-CPY-03` **write-all-or-none** — an update applies to every known copy or to none (DD10). Each
  copy is checked against the caller's guard (`--expect`, the field gate) under that copy's lock;
  locks are taken in sorted realpath order. A copy that fails the check refuses the write, names
  both paths, and changes no copy.
- `3P-CPY-04` **divergence-is-reported-never-resolved** — a read that meets two copies with
  different content `MUST` warn on stderr naming both paths, and `MUST NOT` pick one silently. The
  lint `COPY-DIVERGES` is an ERROR. Repair is a per-copy judgment (`--copy <path>`, §5.1).
- `3P-CPY-05` **host-corpus-registry** — a host keeps a registry of the corpus roots its tools have
  opened, at `~/.claude/3-pillars/corpora.json`, appended on each invocation (realpath, root kind,
  last-seen). The only read-path write is the append the first time any invocation sees a corpus
  (tmp+rename under a lockfile; steady state is read-only). A corpus is marked `missing` lazily, only
  by write verbs and `index-verify` (DD12), never dropped silently; reads report a vanished corpus on
  stderr and write nothing. The registry is a cache: deleting it loses only the copy-discovery list.
- `3P-CPY-06` **zone-moves-per-copy** — a `move`/`archive` moves the file in EVERY copy's corpus;
  committing each moved file in its own repository is the agent's job (3P-ZON-10 applies per repo),
  and the tool's output lists every copy as `tracked` or `ignored` (a USER copy in a gitignored LOCAL
  root, DD9, has nothing to commit).

### 3.4 New family `3P-NTF` — the notify list

- `3P-NTF-01` **list-after-every-write** — every successful write verb prints a NOTIFY block: the
  parties named in the card as WRITTEN, one line each, with the field that names them: every
  `assignee:` value; the judge TITLE from `min-approval-requirement:` (no judge line when `none`);
  and, for `scope: user`, the `workgroup:`.
- `3P-NTF-02` **names-not-identities** — the list carries names and titles EXACTLY as written in
  the frontmatter. A tool `MUST NOT` resolve them to sessions, hosts or accounts outside the harness
  (U7).
- `3P-NTF-03` **the-tool-sends-nothing** — the tool `MUST NOT` send a message, open an issue, or
  call a network service to notify. The NOTIFY block says, in words, that nothing was sent (U6).
- `3P-NTF-04` **delivery-split** — inside the ai-maestro harness the editing agent delivers through
  the ai-maestro scripts/API, and the DEP governance rules (assignment and mandate notices,
  approval requests) apply on top. Outside the harness the editing agent delivers by hand:
  SendMessage to a session it knows, or a GitHub issue on the card's project with the updated card
  attached (U7). The SPLIT is IND; the in-harness delivery mechanics are DEP.
- `3P-NTF-05` **the-list-is-also-the-copy-list** — the NOTIFY block lists every copy written and
  every repository whose working tree changed, so the agent knows what to commit and where to send.

---

## 4. Rule changes — proposed text deltas (removing or rewriting the existing rule files is applied after publish and install, ruling 3 as narrowed in the header)

Who applies each: the three IND bases are janitor-shipped today (per the plan's rule inventory,
zesty "Rule ownership"; ? INFERRED, not re-read here) and move to the plugin under USER ruling 2;
their new text ships FROM THE PLUGIN skill (zesty Step 5), and the janitor updates or drops its
copies through its own card (TRDD-OM7ACUMG handover). The overlays are ai-maestro's
(`rules/aimaestro/`, seeded by `lib/agent-rules-seed.ts`). `governance-trdd-kanban.md` is
user-authored (no source repo).

**Mechanism (applies to all of §4).** The plugin session files ONE issue on `Emasoft/ai-maestro-janitor` that lists every IND rule delta in §4, DD6's move of the USER card root, and the ruling-3 order: publish on the `Emasoft/emasoft-plugins` marketplace, install at user scope, then remove or rewrite the janitor-installed copies. The issue body opens with the PRRD G1.1 self-identification line and contains no `@` handle. Filing it is an outward-facing act, authorized by the USER's delegation to implement this plan ("the clude handling that instance will be allowed to implement the plan and the changes", relayed verbatim in the delivery message). The plugin session never hand-edits the janitor-installed copies in `~/.claude/rules/` or the janitor repository; installing the plugin's own rule files is governed by C9 and ruling 3.

### 4.1 `trdd-design-tasks.md` (IND; to be shipped by the plugin; the janitor-installed copy is removed or rewritten per the §4 Mechanism)

- **Step 1** heading "a TRDD is PROJECT-, LOCAL-, or USER-scoped, and its SCOPE IS ITS PATH" → "a
  TRDD is PROJECT-, LOCAL-, or USER-scoped, and its SCOPE IS ITS `scope:` FIELD". Replace "`scope:`
  may appear (absent = `project`) but the **path is authoritative**" with: "`scope:` is written on
  every card (the mint always writes it). When present it is authoritative; when absent the scope is
  the root the file sits in. A `scope: user` card also carries `workgroup:`. A copy of a USER card
  inside a project goes in that project's LOCAL root, never in `design/`."
- **Step 2** add after the uniqueness sentence: "The same id in two DIFFERENT corpora is one card
  held as copies; `trddgrep` updates every copy it knows on this host and lists them."
- **Step 14** "One kanban board, `scope` as a badge" → add: "`trddgrep --all-scopes` is the one view
  over every root this host knows; it shows a scope badge and, for USER cards, the workgroup."
- **New step 16 — notify after every change:** "After every write, `trddgrep` prints the parties to
  notify. It sends nothing. Notifying them is your job: inside the ai-maestro harness through its
  scripts/API; outside it by SendMessage or a GitHub issue on the card's project with the updated
  card attached."

### 4.2 `universal-kanban.md` (IND; via the plugin)

- "Card discipline — One card = one TRDD" add: "A card may exist as several copies (same id); they
  are one card, shown once."
- "Rendering the board" add the `--all-scopes` view and its badges; keep the grep recipe.

### 4.3 `aimaestro-kanban-multiagent.md` (DEP; ai-maestro)

- The three-kanbans table, row **user / host**: filter `scope: user ∧ host-id == <host>` →
  `scope: user ∧ workgroup == <group>`; cardinality "1 per HOST" → "1 per WORKGROUP (all on one
  host, ai-maestro#164)"; "where its TRDDs live" adds "plus copies in member agents' LOCAL roots".
- The paragraph "The discriminator is a frontmatter field": `host-id:` → `workgroup:`; state that
  `host-id:` is now optional provenance.
- Add: "Delivery of change notices: the harness knows every agent, so the editing agent sends the
  NOTIFY list through `amp-send` / the API (3P-NTF-04)."

### 4.4 `aimaestro-trdd-approval.md` (DEP; ai-maestro)

- "Scope discriminators" table, row `user`: discriminator `host-id:` → **`workgroup:` (required)**;
  "MUST NOT carry `project-id`" kept.
- Add under Part B routing: "After every edit the tool's NOTIFY block names the judge title from
  `min-approval-requirement:`; the editing agent turns it into the approval request this Part
  already requires. The list is a reminder, never a substitute for the routing."

### 4.5 `governance-trdd-kanban.md` (user-authored; the USER applies or authorises)

- The trddgrep verb table gains `copies <id>` and the `--all-scopes`, `--scope`, `--workgroup`,
  `--assignee`, `--copy` flags (§5.1). The stale write-gate paragraph is already scheduled to go with
  the plugin (zesty "Ordering rule"); this plan adds nothing to that decision.

---

## 5. Tool changes

Exit-code contract is KEPT for all four tools: `0` clean/answered · `1` findings/no match · `2`
could not run (✓ VERIFIED in the help of trddgrep, prrdgrep and specgrep, captured this session). A
non-empty NOTIFY block never changes the exit code.

### 5.1 `trddgrep`

**Corpus selection (reads).** Today one corpus: `--design-dir`, else `findDesignRoot()`
(✓ VERIFIED `$P/src/scripts/trddgrep.mjs:200` and `$P/src/lib/pillar/cli.ts:223`; `userDesignRoot`
is not read there, §9 M4). New flags:
- `--scope project|local|user` — select one root of the current project (or the USER root).
- `--all-scopes` — the union: this project's PROJECT and LOCAL roots, the USER root, and every
  registry corpus. Cards dedupe by id; divergent copies warn (3P-CPY-04).
- `--workgroup G` — USER cards of workgroup G only (implies `--scope user` unless `--all-scopes`).
- `--assignee A` — cards whose `assignee:` equals A (R3c: "the agent must be able to find it").

**Writes.** `new` gains `--scope` (default: the root the CLI resolved, as today) and `--workgroup G`
(required with `--scope user`). ✓ VERIFIED: the mint ALWAYS writes `scope:`
(`$P/src/lib/trdd-create.ts:309-347`, `lines.push` of `scope: ${scope}` at `:345`) and derives it
from the target dir (`:327`, `scopeOfDesignDir(designDir)`) — that call site changes to honour
`--scope`. Every update verb (`set`, `append`, `check-box`, `move`, `edit`, `fix`, `archive`)
applies to all known copies under 3P-CPY-03, plus `--copy <path>` to restrict the write to one copy
(the divergence repair path). There is no single write function today: each verb has its own
function in `$P/src/lib/trdd-store.ts`, and they share `withTrddLock` (`:807`) and `atomicWriteSync`
(`$P/src/lib/pillar/edit.ts:474`) (✓ VERIFIED by grep). The multi-copy layer therefore wraps the
verb functions at the CLI dispatch, not inside one shared writer. New read verb `copies <id>`: each
copy's path, root kind, content digest, and `same`/`DIVERGES`.

**Collision check (defect a).** `collisionRoots()` (✓ VERIFIED `$P/src/lib/trdd-create.ts:44-53`)
scans `[projectDesignDir, ~/.claude/projects/<slug>/design, userDesignRoot()]`: the slug folder is the
LOCAL root decided on 13:47:54Z (DD5), so scanning it is correct; the defect is transitional: it MISSES
the in-tree `<project>/.claude/local/design` cards that still exist until D2 moves them (3 in ai-maestro,
BAXXIG0J being in the slug folder), so ai-maestro's LOCAL corpus is split 3 + 1. Fix: scan the
current project's three roots plus every registry corpus; the LOCAL root is the slug of the AS-TYPED
path or CLAUDE_PROJECT_DIR, never `process.cwd()` (DD14).

**Scope classifier (defect b).** `scopeOfDesignDir()` (✓ VERIFIED at plugin c74c84b `$P/src/lib/pillar/kinds.ts:430-446`)
returned `user` only for a path containing `cross-projects-coordination/<group>/…/design`, so the
real USER root classified as `project` at c74c84b. At plugin HEAD f8f64ff the function is `kinds.ts:410-433` and tests the USER root first, by identity against `userDesignRoot()` (§5.1 Index location); the live run below is the 1 finding that the C4 row records at c74c84b (the C4 row records 0 at HEAD). ✓ VERIFIED LIVE: `trddgrep --design-dir <janitor DATA
design> lint --rule SCOPE-CONTRADICTS-PATH` exits 1 with one ERROR on G0TDJE4R: "`scope: user`
contradicts the card's own location, which is a project corpus. The PATH is authoritative
(ai-maestro#163)…" — a correct card flagged, by a message that states the rule this plan reverses.
Fix: classify the resolved USER root as `user` by identity (`corpusIdentity` against
`userDesignRoot()`), and retire `USER_SCOPE_SEGMENT`.

**Output formats.**
- Single-corpus output (no `--all-scopes`, no `--scope`) stays BYTE-IDENTICAL. This keeps the
  janitor's parser working: ✓ VERIFIED `jev_compaction_lane.py:93-94` (janitor 3.8.13 cache)
  `_HEADER_RE = ^═+\s*(\S+)\s*\(` and `_ID_RE = ^\s*([A-Z0-9]{8})\s+\S+\s+\S+\s+(.*)$`, run with an
  explicit `--design-dir` (`:198` onward), against rows shaped `  <id> <prio> <column>  <title>`
  (✓ VERIFIED live board sample). Backward-compatibility cost of this plan: zero, provided badges
  appear only in the new modes.
- Board under `--all-scopes`: the badge goes at the END of the row, `  <id> <prio> <column>  <title>
  [P]` / `[L]` / `[U:<workgroup>]`, never as a token after the column (`_ID_RE` would capture it as
  the title if a future janitor ran the new mode). Proposed; only the new mode, so either placement
  keeps today's consumer working.
- `--porcelain` under `--all-scopes`/`--scope`: `path · id · column · zone · scope · workgroup ·
  title` (title stays LAST, the help's own rule: "a rogue tab in it cannot shift the machine
  fields"). Single-corpus porcelain unchanged (`path · id · column · zone · title`, ✓ VERIFIED help
  text). No CODE consumer of `--porcelain` exists (§9 M6).
- `show <id>` lists every known copy below the card, marking divergence.
- **NOTIFY block** (after every successful write; stdout, after the verb's own result; Q3):

```text
NOTIFY — nothing has been sent; notifying these parties is YOUR job (3P-NTF-03)
  assignee    main-agent@ai-maestro         (assignee:)
  judge       manager                       (min-approval-requirement:)
  workgroup   clawd-components              (workgroup:, scope: user)
COPIES WRITTEN — commit the TRACKED ones, each in its own repository
  ~/.claude/projects/<slug-of-projA>/design/tasks/TRDD-…-ABCD1234-….md   (local root of projA, in no repository)
  ~/.claude/projects/<slug-of-projB>/design/tasks/TRDD-…-ABCD1234-….md   (local root of projB, in no repository)
  (a USER card's copies sit in LOCAL roots, DD9; a PROJECT card's copy in a clone reads `tracked`)
OUTSIDE THE HARNESS: SendMessage to a session you know, or open a GitHub issue on the card's
  project and attach the updated card. INSIDE THE HARNESS: send it with amp-send / the API.
```

  `--porcelain` form: one line per party `notify⇥<role>⇥<name>⇥<field>` and per copy
  `copy⇥<path>⇥<root-kind>⇥<repo-toplevel>`. Which of the last two lines prints is chosen by the
  existing `env` harness detection (✓ VERIFIED live: `trddgrep env` prints `mode=standalone` with a
  `reason=` line).
- **`env`** gains: `scope_root.project=<path> found|missing`, `scope_root.local=…`,
  `scope_root.user=…`, `index.<scope>=<dir> writable|unwritable`, `registry=<path> <n> corpora (<m>
  missing)`.

**Help text to add (exact lines, same style as today's help):**

```text
  trddgrep --all-scopes …     read EVERY root this host knows: this project's design/ and
      its slug LOCAL root ~/.claude/projects/<slug>/design/, the USER root, and every corpus in ~/.claude/3-pillars/corpora.json.
      A card held as several COPIES (same id) is shown once; copies that differ are warned
      about on stderr, naming both paths — never silently merged.
  --scope project|local|user  read (or, with new, mint into) one root only
  --workgroup G               USER cards of workgroup G only
  --assignee A                cards whose assignee: is exactly A
  trddgrep copies <id>        every known copy of the card: path · root · digest · same|DIVERGES
      Exit: 0 all copies identical · 1 copies diverge · 2 could not run.

  COPIES. An update (set · append · check-box · move · edit · fix · archive) writes EVERY known
      copy or NONE: each copy is checked against your --expect and the field gate first, and one
      stale or divergent copy refuses the whole write (exit 2, both paths named, no copy changed).
      --copy <path>   write only that copy (the way to repair a divergence, one copy at a time).
      Copies on other hosts or in clones are invisible here: send them the card (see NOTIFY).

  NOTIFY. After every write the tool prints the parties named in the card — each assignee:, the
      judge title from min-approval-requirement:, the workgroup: of a USER card — and every copy
      it wrote. It SENDS NOTHING. Telling them is your job: inside the ai-maestro harness use
      amp-send or the API; outside it use SendMessage, or a GitHub issue on the card's project
      with the updated card attached.

  SCOPE. A card's scope is its scope: field; a card without one takes the scope of the root it
      sits in. A USER card carries workgroup:. A copy of a USER card inside a project belongs in
      that project's slug LOCAL root (~/.claude/projects/<slug>/design/), never in design/
      (which is pushed).
```

**Lint changes (the replacement for the peer's 4.5, advisor finding 4).**
- NEW `COPY-DIVERGES` (error) — same id in two known corpora, different bytes. Reported by `lint
  --all-scopes`; a single-corpus lint cannot see it, and `env` says so.
- REWRITTEN `SCOPE-CONTRADICTS-PATH` → `SCOPE-OUTSIDE-ITS-ROOT` (warn): the message states that the
  declared field is authoritative; still not autofixable (the doctor's own reasoning in that block,
  `trdd-doctor.ts:756-760`, stands: field vs file move is a judgment).
- NEW `SCOPE-PRIVACY-LEAK` (error) — 3P-SCP-04.
- NEW `USER-WORKGROUP-MISSING` (error from `WORKGROUP_REQUIRED_SINCE`, warn for a card whose `created:`
  predates it; never autofixed, the tool cannot know the group; DD8) and `WORKGROUP-ON-NON-USER`
  (warn) — 3P-SCP-02.
- NEW `WORKGROUP-NAME-INVALID` (error) — an existing `workgroup:` value that does not match
  `^[a-z0-9][a-z0-9-]{0,63}$` (Q9); write verbs also refuse to SET a non-conforming value.
- KEPT `ID-DUPLICATE` (error, per corpus; ✓ VERIFIED `trdd-doctor.ts:565-573`).
- The peer's 4.5 "same id in two scopes" lint is SUPERSEDED (a same-id pair across corpora is now
  legal). The peer's PROJECT-cites-LOCAL lint is not part of this plan: the rule already exists
  (trdd-design-tasks step 3), no lint for it exists (§9 M7); a separate card if wanted.

**Index location.** The index resolver (`pillarIndexDirFor(designDir, env, home)` at plugin HEAD f8f64ff `src/lib/pillar/state-dir.ts:30-39`; renamed `indexFileFor` in `state-dir.ts` in the uncommitted plugin working tree (WT) as of 2026-10-24, cited by symbol only) returns one index FILE per scope (U11, DD2, DD3): PROJECT →
`<project>/design/project_scope_index_3ps.db` (the tool writes the line `*_index_3ps.db*` into
`design/.gitignore`, fail-closed per DD2); LOCAL → `~/.claude/projects/<slug>/design/local_scope_index_3ps.db` (slug per DD14); USER → `~/.claude/3-pillars/design/user_scope_index_3ps.db` (opening it needs two folder levels, `~/.claude/3-pillars/` and its `design/`, and creates them when absent; DD3). LOCAL build rule (session decision): the LOCAL index is built only when the slug `design/` passes the corpus test (DD2); otherwise there is no folder, no index and no warning. Reason: the janitor SessionStart hook `scripts/hooks/on-session-start-trdd-state.py`, function `_migrate_local_design` (lines 149-236, called at line 377), is in the same place in janitor 3.6.3 through 3.8.13 (the whole file is byte-identical in the cached copies of those versions as of 2026-10-24; 3.8.13 is installed at user scope; ✓ VERIFIED by reading the source and comparing the cached copies, not executed). Its trigger is: the slug `design/` is a directory (its content is not tested); the in-tree `.claude/local/design` holds no `TRDD-*.md` (searched recursively); and either the project has no git repository (or git is absent) or `git check-ignore -q <in-tree>/tasks/probe.md` exits 0. It then removes the in-tree folder with `rmtree` if it exists, moves the slug folder with `shutil.move`, and writes `MOVED-TO.txt`, on every SessionStart, failing open on any error. The load-bearing link: a slug `design/` that C1 creates only to hold an index satisfies that trigger, so the move would repeat every session and the index would be rebuilt every open. The corpus test (no cards, no build, no folder created) prevents C1 from creating that trigger; it does not stop the hook from moving a slug corpus that already exists, or a slug `design/` that exists for any other reason, because the trigger tests only that the folder is a directory. That is why D2 depends on J (§7). Interval: between C1 and C5/D2 LOCAL cards may still sit in the in-tree folder, so the LOCAL index is built only where the slug folder holds cards, and elsewhere (including every open of the in-tree `.claude/local/design`) LOCAL read verbs build no index and answer from the full card walk, which is slower than today's `~/.aimaestro` index. That walk fallback is a C1 requirement with a test: no index file, no folder, no warning, read verbs exit 0 with walk results (silent by design, unlike exit 1 of the ignore check, which warns) (session decision). Until D2 lands, the LOCAL build rule is the only guard against the hook (C1 done-when). Callers to re-point (§9 M5):
`index-open.ts` ×2, `index-verify.ts`, and the `index-verify` branch of `trddgrep.mjs`.
`index-verify --all` iterates the registry instead of one directory. Only the trddgrep bundle
changes (§9 M8).

Which scope and which index file an explicit `--design-dir X` gets, today and after C1. The `Today` column is ✓ VERIFIED by reading the plugin working tree as of 2026-10-24 (the code was read, not run) (`indexFileFor` in `state-dir.ts`, `scopeOfDesignDir` at `kinds.ts:410-433`, an unchanged file; at HEAD the resolver is `pillarIndexDirFor`, `state-dir.ts:30-39`). The `After C1` column is the target the C1 fixtures assert; a row is marked CHANGED when its behaviour differs after C1, which is true of every row. The two rows for `~/.claude/3-pillars/design` take their Today cells from the classifier at `kinds.ts:410-433` (plugin f8f64ff, unchanged in the WT) and from the index code read in the WT; they were read, not executed. The classifier tests USER first (X inside `userDesignRoot()` with no `design` segment below it), then any `.claude/local/design` or `.claude/projects/<slug>/design` segment pair as LOCAL, and calls everything else PROJECT. A USER root reached through `PILLARS_USER_DESIGN_DIR` outside `~/.claude` takes the same USER branch (? INFERRED, not traced).

| X | scope | index file | Today (plugin working tree, read 2026-10-24) | After C1 (target) |
|---|---|---|---|---|
| the janitor DATA `design/` (`userDesignRoot()` rung (b), when it exists) | user (`kinds.ts:426`) | `~/.claude/3-pillars/design/user_scope_index_3ps.db`, not inside X | builds it, creating every missing ancestor of the index folder; writes no `.gitignore` (`ensureProjectIndexIgnore` runs only for the PROJECT index file) | CHANGED: builds only when the corpus test passes (DD2), and creates no folder beyond `~/.claude/3-pillars/` and its `design/` (DD3); the ignore check of DD2 applies when the index folder lies inside a git work tree; writes no `.gitignore` |
| `~/.claude/3-pillars/design` while the janitor DATA `design/` exists (`userDesignRoot()` rung (b)) | project today (the complement, `kinds.ts:432`); user after C1 | after C1: `~/.claude/3-pillars/design/user_scope_index_3ps.db`, inside X | classed project, because X is not inside the rung (b) root; with cards it builds `X/project_scope_index_3ps.db` and writes `X/.gitignore` | CHANGED: classed user on every `userDesignRoot()` rung (session decision, made after the last review round: U11 names this folder the USER index home), builds `user_scope_index_3ps.db` when the corpus test passes, writes no `.gitignore` |
| `~/.claude/3-pillars/design` with no janitor DATA `design/` (rung (c): `userDesignRoot()` is X itself) | user (`kinds.ts:426`) | `X/user_scope_index_3ps.db`, inside X | builds it unconditionally, even with no cards; writes no `.gitignore` | CHANGED: corpus test first (DD2): with no cards nothing is created and no folder beyond X; with cards the index is built and the ignore check applies when X lies inside a git work tree; writes no `.gitignore` |
| `~/.claude/projects/<slug>/design` | local (`kinds.ts:430`) | `<slug folder>/design/local_scope_index_3ps.db`, inside X | builds it, even when X holds no cards; writes no `.gitignore` | CHANGED: builds it when the corpus test passes (unchanged for a folder with cards); a slug folder without cards gets no index and creates no folder beyond X (the LOCAL build rule); the ignore check applies inside a git work tree; writes no `.gitignore` |
| `<repo>/design` | project | `realpath(X)/project_scope_index_3ps.db`, inside X | writes or appends `X/.gitignore` before the first build, also on the six read verbs | CHANGED: corpus test, then the ignore line and its re-read, then `check-ignore`, then the build (DD2); a `design/` holding only specs, requirements or a PRRD gets no index and no `.gitignore` |
| a folder outside any repo, any name | project (the complement, `kinds.ts:432`) | `realpath(X)/project_scope_index_3ps.db`, inside X | builds and writes `X/.gitignore` even with no git and no cards | CHANGED: corpus test first; with no cards nothing is created (no index, no `.gitignore`); with cards it writes the `.gitignore` and builds through the exit 128 path with the DD2 guards (silent, not a repository) |
| `<project>/.claude/local/design` | local | in the slug folder, not inside X: `~/.claude/projects/<slug of the as-typed project path>/design/local_scope_index_3ps.db` | builds the index in the slug folder, creating a slug `design/` that satisfies the janitor hook trigger | CHANGED: no index is built and no folder is created, whether or not a slug folder exists; read verbs answer from the walk (exit 0, no warning) until D2 moves the cards |

C1 carries one fixture per row (C1 row), and each fixture asserts the `After C1` column.

### 5.2 `prrdgrep` — what changes and what does NOT

- NO notify list: a PRRD has no assignee, and its proposal routing is a DEP concern
  (`aimaestro-prrd-governance.md`).
- NO multi-copy: one PRRD per project.
- `env` gains the same `scope_root.*` lines (#164: PRRD and spec scopes follow the same logic,
  "Apply the same logic to specs and you will get it"). `--scope` read selection is proposed for a
  later version, not v1 (Q8). Porcelain and exit codes unchanged.
- Help: one line under `env`: "  … lists each scope root this host knows (project · local · user),
  found or missing".

### 5.3 `specgrep` — what changes and what does NOT

Same as prrdgrep: no notify list, no copies, `env` scope roots only, help gains the same one line.

### 5.4 `trddkanban` (PLANNED in zesty Step 4, NOT built; the help below is a proposal, unverified)

- Standalone: the HTML board gains a scope badge and a workgroup chip per card, and filter controls
  (scope, workgroup, assignee). Default board = this project's PROJECT and LOCAL roots;
  `--all-scopes` adds the USER root and the registry corpora; divergent copies render once with a
  warning chip naming both paths.
- Inside the harness: opens the ai-maestro kanban (unchanged plan).
- It never writes a card, so it prints no NOTIFY block.
- Help:

```text
trddkanban [--all-scopes] [--scope S] [--workgroup G] [--assignee A]
    render the 22-column board as one self-contained HTML file and open it
    (inside the ai-maestro harness: open the dashboard kanban instead)
    Read-only. Exit: 0 rendered · 1 no cards matched · 2 could not run.
```

### 5.5 ai-maestro's own `lib/pillar` copy (the server) — the coexistence this plan creates

Zesty Step 8 keeps ai-maestro's server copy of `lib/pillar` running (the watchdog and the routes)
until a separate card removes it (? INFERRED from the plan text; the server code was not read here).
Two consequences of this plan, stated so neither surprises:
- **Index files stop being shared.** DD4 drops the `~/.aimaestro/pillar-index` rung in the PLUGIN
  only; the server keeps opening its indexes there. That REMOVES the open risk on TRDD-7KY62GNB that
  the server build and the plugin CLI spell index paths differently and rewrite each other's index
  (a win), and it means the plugin's `index-verify --all` no longer sees the server's indexes.
- **Two doctors would disagree.** The server doctor still runs SCOPE-CONTRADICTS-PATH with the
  path-authoritative rule (via the D4 watchdog), while the plugin runs the reversed rule; on one
  corpus the two would disagree on every declared-scope card. So the reversal lands in the server
  copy in the same release window, or the server copy is removed first (C5).

---

## 6. Skill changes

### 6.1 The plugin's skill (`$P/skills/3-pillars/`, zesty Step 5)

The USER asked for ONE big skill with references and checklists (zesty "USER plan-review
demands"). This plan therefore adds REFERENCES and CHECKLISTS to that one skill, not new skills
(a separate `3-pillars-notify` skill was considered and not adopted).

- SKILL.md description gains triggers: "workgroup", "user-scoped card", "card copy", "notify after
  editing a card", "who to tell about a TRDD change", "all scopes".
- `references/scopes-copies-and-workgroups.md` — teaches: the three roots and where each lives
  (DD2-DD6, DD9); declared `scope:` wins, absent → root; `workgroup:` is required on USER cards; the
  same id = the same card; known copies are this host's registry only; writes are all-or-nothing;
  how to read `copies <id>` and repair a divergence with `--copy`.
- `references/notify-after-every-edit.md` — teaches, in these words: "the notify list is YOUR to-do
  outside the harness: SendMessage or a GitHub issue on the card's project with the card attached;
  nothing has been sent." Plus: names are as written, never resolved; inside the harness use the
  ai-maestro scripts, and the governance routing still applies.
- `checklists/notify-after-every-edit.md` — after the write: read the NOTIFY block; commit each copy
  in its own repository; send each party the change with the card attached; record what was sent
  where (the Approval log for an approval request).
- `checklists/receive-a-card-copy.md` — a card arrives by issue or message: put it in the right root
  (DD9); run `trddgrep copies <id>` and `lint --all-scopes`; a COPY-DIVERGES finding is resolved by
  judgment, never by overwriting.
- `references/cli-reference.md` gains §5.1's flags, verb and blocks.

### 6.2 ai-maestro-plugin skills (? INFERRED from their names; bodies NOT read)

Listed from the highest cached version,
`~/.claude/plugins/cache/ai-maestro-plugins/ai-maestro-plugin/3.2.6/skills/` (✓ VERIFIED listing;
which version each agent loads is per workdir and was not checked): `ama-trdd-find`,
`ama-trdd-update`, `ama-trdd-write`, `ama-trdd-transition`, `ama-trdd-server`, `ama-kanban-render`,
`team-kanban`, `ama-prrd-get`, `ama-prrd-find`, `ama-prrd-edit`, `ama-prrd-propose`.
- Stay harness-only: all of them.
- Depend on the new fields: `ama-trdd-find` (`--assignee`, `--workgroup`, `--all-scopes`);
  `ama-trdd-update`, `ama-trdd-write`, `ama-trdd-transition` (consume the NOTIFY block and deliver it
  through `amp-send`); `ama-kanban-render`, `team-kanban` (the user board filters by `workgroup:`);
  `ama-trdd-server` (? INFERRED: the server-side path, which must accept `workgroup:`).
- Unaffected: the four `ama-prrd-*` skills.
- Each update is an ai-maestro-plugin change, filed as its own card after the plugin ships; the
  bodies must be read first.

---

## 7. Derived cards — depth-1 children of TRDD-7KY62GNB

**Wording flag:** the brief says "siblings of TRDD-7KY62GNB". 7KY62GNB has no `parent-trdd:`
(✓ VERIFIED frontmatter read), so it has no siblings. Proposed: each card below is a depth-1 CHILD
in 7KY62GNB's `eht:` (they gate its completion, and the plugin should not publish without them; Q4:
C1-C8 and C10 land before the first publish, C9 after), each with `derived: true`, `derived-kind: eht`, and
parent `parent-trdd: 7KY62GNB`, empty `npt:`/`eht:`, ordered among themselves by `blocked-by:`
(never by `npt:`). Filed with `trddgrep new` by the supervising ai-maestro session, not by this plan and not by the plugin session: the plugin session makes no writes in the ai-maestro repository, and reports each `<repo>@<sha>` and each column change to the supervising session, which records them on the cards. Filed 2026-10-23 as C1 = TRDD-G8X0AJ8X, C2 = TRDD-3Z8RW9PB, C3 = TRDD-9N8A11A2, C4 = TRDD-YBJCY913, C5 = TRDD-D9VQWLCS, C6 = TRDD-GJ8BIJDJ, C7 = TRDD-P4EWBVJM, C8 = TRDD-TM0D79MZ, C9 = TRDD-B3X4SE8A, and on 2026-10-24 C10 = TRDD-0ZCS7AHD.
File C1–C10 in the parent's corpus, the ai-maestro `design/tasks/`, so parent and children share one
corpus and the depth-1 `eht:` invariant stays checkable; each child's code lands in the plugin
repository and is cited in its `implementation-commits:` as `<repo>@<sha>`.

| # | title | scope (one unit) | ordering | done when |
|---|---|---|---|---|
| C1 | Per-scope index location independent of ai-maestro | the index resolver (G); drop the two rungs and both overrides (DD4); one index file per scope in that scope's design folder (U11); the PROJECT index ignored through the `design/.gitignore` line `*_index_3ps.db*`, fail-closed, in the DD2 order: corpus test, write the line, re-read it, `check-ignore`, build (DD2, session decision); C1 creates no index file outside the scope's design folder and no folder beyond `~/.claude/3-pillars/` and its `design/` (DD3, session decision); `trddgrep env` predicts the index decision and prints `index=<resolved path>` or `index=none <reason>`, computed as DD2 states (session decision, made after the last review round); it builds the LOCAL index only when the slug `design/` passes the corpus test (DD2; G, session decision) and builds none for the in-tree `.claude/local/design`; no index and no `.gitignore` in any `design/` that fails the corpus test, PROJECT included (DD2); unwritable → warn + walk; re-point the callers of `pillarIndexDirFor` at plugin HEAD f8f64ff (`index-open.ts:132` and `:164`; `trddgrep.mjs:1053`, `:1054` (two calls) and `:1081`; `index-verify.ts:226` is a doc comment only); `index-verify --all` over the registry; classify `~/.claude/3-pillars/design` as user on every `userDesignRoot()` rung (DD3; the scope table of §5.1) (session decision, made after the last review round); the registration skip for a folder that fails the corpus test belongs to the C2 row (DD3) | — | fixture: the PROJECT index is `design/project_scope_index_3ps.db`, and `git check-ignore -v` shows it and its `-wal` and `-shm` paths ignored while a card `.md` in the same folder is not; `git check-ignore` also covers `<index>.heal.json`, `<index>.lock` and `<index>-journal`; the fixture starts without `design/.gitignore`, the tool writes it, and a second run leaves it byte-identical; fail-closed case: with the database already tracked, or a negation line after the tool's line, the tool prints the warning, writes no index file and answers from the walk; the check is `git -C <designDir> check-ignore -q <basename of the index file>`; exit 128 cases, each with cards present: a folder outside git builds silently and writes the `.gitignore`, a repository whose `.git/HEAD` is garbage builds with a loud stderr warning (the `.git` entry test of DD2), and git absent from PATH is handled as exit 128; step (2) case, which stops before `check-ignore` runs: an unwritable `design/` (the line cannot be written or re-read) builds nothing and answers from the walk; order test: a failing corpus test creates nothing (no folder, no index, no `.gitignore`), and a seeded failure at each step of the DD2 order (corpus test, write, re-read, `check-ignore`) stops the later steps; `~/.claude` kept inside a git repository (a dotfiles setup): the USER and LOCAL index builds get exit 1, print one loud warning that names the line to add, write no `.gitignore` and answer from the walk; the LOCAL index is `~/.claude/projects/<slug>/design/local_scope_index_3ps.db` under a redirected HOME, with the LOCAL slug asserted against a literal expected slug for each spelling, `~/Code` and `/Volumes`, never by comparing two calls of one function (the slug input is the as-typed design-root path or CLAUDE_PROJECT_DIR, never `process.cwd()`, DD14); two LOCAL cases, each proving a different guard: the slug case (cards in `~/.claude/projects/<slug>/design` under a redirected HOME) proves the corpus test and the index path, and the in-tree case (`<project>/.claude/local/design`) proves the LOCAL build rule: no index and no slug folder; with cards in both the in-tree and the slug folder, opening the slug folder builds the LOCAL index in the slug folder over the slug cards and opening the in-tree folder builds no index and answers from the walk; with cards only in-tree no LOCAL index file and no slug `design/` is created, and read verbs exit 0 with walk results and no warning (the LOCAL walk fallback of §5.1, silent by design, unlike exit 1 which warns); until D2 lands, the LOCAL build rule is the only guard against the janitor hook (§5.1 Index location); LOCAL negative: with no slug `design/`, or one that fails the corpus test, nothing is created and no warning is printed; the USER index is `~/.claude/3-pillars/design/user_scope_index_3ps.db` under a redirected HOME; under a fake HOME the USER build creates no folder beyond `~/.claude/3-pillars/` and its `design/` (`~/.claude` is their ancestor, not 'beyond' them, and is created when absent) and no index file outside them; a folder that fails the corpus test (DD2) gets no index: a `design/` holding only `specs/`, only `requirements/` or only a PRRD gets no index file and no `.gitignore`; bootstrap fixture (session decision), three verbs in a specs-only `design/` (no zone folder, no card): `board` exits 0, writes nothing inside it (no index, no `.gitignore`) and leaves no entry in the registry (the C2 skip); then `new` creates the zone folder and the card and builds no index; then `board` builds the index, and for PROJECT also writes the `.gitignore`; characterization test of the resolver (DD2): on that specs-only fixture `prrdgrep env` and `specgrep env` print the same output before and after C1, because the corpus test never gates the resolver they may share (DD2); one fixture per row of the scope table in §5.1 Index location, each asserting the `After C1` column (scope, index file path as printed by the `index=` line of `trddgrep env`, whether a `.gitignore` is written, and for the CHANGED rows the no-index outcomes); `env` prediction fixtures (DD2): one for each reason (`not-a-corpus`, `not-ignored`, `git-unavailable`), one for a plain `index=<path>`, and one for a PROJECT index whose ignore line is not yet present (`(ignore line not yet present)`); in each, `env` writes no index and no `.gitignore`, and a neuter that makes `env` perform step (2) of DD2 reddens the no-`.gitignore` assertion (the registry entry that `env` adds for a corpus that passes the corpus test is outside these assertions, because the registry block runs for `env`, DD2); classification requirement (session decision, made after the last review round): `~/.claude/3-pillars/design` is classed user on every `userDesignRoot()` rung, with a test under a fake HOME in which the janitor DATA `design/` exists (rung (b)) and under one in which it does not (rung (c)), cards in `~/.claude/3-pillars/design`, asserting that `env` prints the `user_scope_index_3ps.db` path in both and that no `.gitignore` is written, and a neuter that removes the added identity test, which reddens the rung (b) case only; the registration skip belongs to the C2 row, whose test and neuter cover it (DD3); alias case, a characterization test: open the same corpus via `~/Code` and then via `/Volumes`, in the normal case and in the fail-closed case of a tracked database, and snapshot the outcome observed when C1 ships (rows stable or index rebuilt, and warn-and-walk or build), so a later change in either direction turns the test red and forces a decision; it does not assert that either outcome is correct, accepting a rebuild on alias is a separate decision recorded on the C1 card; nothing is created under `~/.aimaestro` or `~/.cache`; a neuter (restore the `~/.aimaestro` rung) reddens a test named for it, and the neuter fixture seeds the fake HOME's `.aimaestro` so the restored rung is taken |
| C2 | Host corpus registry | `~/.claude/3-pillars/corpora.json`; a corpus is appended (tmp+rename under a lockfile) the first time any invocation sees it, the only read-path write; the append skips a folder that fails the corpus test (DD2, DD3), so a specs-only `design/` is not registered; `missing` is marked lazily, only by write verbs and `index-verify`, reads report a vanished corpus on stderr and write nothing (DD12); `env` lines | blocked-by C1 | two fixture corpora both appear after one run each, each run spawning only the verb under test and never `env` (the registry block runs for `env`, which would register the fixture by itself); neither a specs-only `design/` nor a `design/` holding only `user_scope_index_3ps.db` is in the registry after a run; that file is seeded as a zero-byte file, which SQLite opens as an empty database (the corpus test reads names, not content); the index-only one is seeded before its run as `~/.claude/3-pillars/design/` under a fake HOME (the USER index home: U11, DD2, DD3, the §5.1 scope table), with `PILLARS_USER_DESIGN_DIR` unset, in two arms: no janitor DATA `design/` under the fake HOME (`userDesignRoot()` rung (c)), and one present and empty (rung (b), as on the planning host), there only so that rung (b) resolves and never a run's `--design-dir`; each such folder is run once with the read verb `next` and once with a write verb, meaning a verb the registry block runs in write mode, that adds no card (for example `set` on an absent id: the registry block runs before the verb, so the run registers or skips the folder before `set` fails), never `env` or a help verb; each of these runs, and each positive-control run, gets its own freshly seeded fake HOME and registry, one per folder, arm and verb; a positive control is run in each arm under each verb: the same `~/.claude/3-pillars/design/` holding the same index file and a `tasks/` folder with one valid card is registered, so a skip keyed on scope, on the `~/.claude/3-pillars/` prefix or on equality with `userDesignRoot()` reddens at least one run (the arms, the verbs, the per-run fake HOME, the zero-byte index file and the positive control are a session decision); a removed one shows `missing` after a write verb or `index-verify`, not absent, and, for a corpus already in the registry, a read-only verb leaves the registry byte-identical; a neuter (skip the append) reddens, and a second neuter (remove the corpus-test check) makes the specs-only and index-only folders appear under each of the two verbs |
| C3 | Id-collision check covers in-tree LOCAL and registry corpora (defect a) | `collisionRoots()` scans this project's three roots + the registry; the LOCAL root is the slug folder (DD5, input per DD14: as-typed path or CLAUDE_PROJECT_DIR, never `process.cwd()`); the in-tree root is a transitional detector input only, until D2 moves the cards | blocked-by C2 | a fixture id present only in the slug LOCAL root makes `new` re-roll, and so does one present only in the transitional in-tree `<repo>/.claude/local/design`; a neuter (old root list) reddens |
| C4 | Classify the real USER root as user; retire the path-segment convention (defect b) | `scopeOfDesignDir` by identity against `userDesignRoot()`, classifying `~/.claude/projects/<slug>/design` as LOCAL; `USER_SCOPE_SEGMENT`/`isUserCorpusPath` removed with every reference swept | — | `lint --rule SCOPE-CONTRADICTS-PATH` on the janitor DATA root reports 0 for G0TDJE4R (1 at c74c84b); a neuter reddens; the slug-folder half was already true at 8cf05ee; the stop-inferring half is TRDD-SQG3WBX8 |
| C5 | `workgroup:` field and declared-scope precedence | mint `--scope`/`--workgroup`; one shared scope module `$P/src/lib/pillar/scope.ts` (with the `WORKGROUP_REQUIRED_SINCE` constant, DD8); the lint renames/additions of §5.1 including `WORKGROUP-NAME-INVALID` (Q9); the SAME change in ai-maestro's server `lib/pillar` copy in the same release window, or that copy removed first (§5.5) | blocked-by C4 | a fixture matrix (declared × path × absent) gives the DD8 verdicts; each new lint has a seeded violation in every shape the corpus uses and a neuter; the server doctor and the plugin doctor give the same SCOPE verdicts on one fixture corpus; `corpusRootFor(…, 'local')` returns the slug folder (DD14) with a neuter; published only after J is installed and every running session started after that install |
| C6 | Multi-copy update and `copies <id>` | all-or-nothing writes, sorted locks, `--copy`, divergence warnings on read, `COPY-DIVERGES` | blocked-by C2, C5 | the multi-copy divergence fixture (§9 V3) passes; a neuter that writes copies one by one leaves a half-written set and reddens |
| C7 | `--all-scopes` / `--scope` / `--workgroup` / `--assignee` read view | union read, dedupe, badges and porcelain columns ONLY in the new modes | blocked-by C2 | single-corpus board/porcelain byte-identical to HEAD (the janitor regex stays safe); a union fixture shows each card once with the right badge |
| C8 | NOTIFY block, help screens, and the skill references | §5.1 block and porcelain form; the help text of the 4 tools; the plugin own NEW skill with §6.1 references and checklists (plugin code, help text and the new skill are not blocked by ruling 3 and ship with the plugin) | blocked-by C5, C6 | every write verb prints the block; a card with `min-approval-requirement: none` prints no judge line; a neuter dropping the workgroup line reddens; help-text diff reviewed |
| C9 | Spec 5.0.0 and the rule deltas | §3 and §4 text, as a proposal; the removal or rewriting of the EXISTING rule and skill files running instances load (ruling 3, as narrowed in the header) is applied after publish and user-scope install; sets `WORKGROUP_REQUIRED_SINCE` to the 5.0.0 release date | blocked-by C5, C6, C8 | the spec conformance test and the overlay filename contract test stay green; every new clause id is greppable; the janitor acknowledges the IND deltas on the issue filed on `Emasoft/ai-maestro-janitor` (§4 Mechanism; an external dependency: once the issue is filed, ADD `issue:Emasoft/ai-maestro-janitor#<n>` to C9's existing `unblock-when` list beside the `decision:` gate for USER ruling 3, never replacing the list; the janitor CODE change is J, TRDD-UFQUF21L) |
| C10 | Env-configurable design folder locations, bounded per scope | the three variables of DD16; one config module that every plugin design-folder resolver reads (`kinds.ts`, `design-root.ts`, `state-dir.ts`, `user-design-root.ts`, and `collisionRoots` in `trdd-create.ts`); the same change in ai-maestro's server copy of `lib/pillar` in the same release window, or that copy removed first (§5.5), made by the supervising session | no blocked-by edge; built on C1's code in the plugin tree; whether C3 and C5 depend on C10 is measured in plan 0.2.14 before any edge is added | each limit has a violating fixture that exits 2, its own neuter and a positive control; with a non-default name for each scope, scope classification, index placement and the id-collision check behave as with the default; every test that sets a variable runs under a fake HOME and the real USER files hash unchanged; the release notes state the two behaviour changes |

Derived tasks of the parent filed 2026-10-23 for the LOCAL reversal (EHTs of TRDD-7KY62GNB, depth 1, not C-cards): D1 = TRDD-QMM0UIE9 (retired-location lint, DD15), D2 = TRDD-7N3XAFKS (move the in-tree LOCAL cards, blocked-by C1, D1, J and the plugin publish-and-install decision, cleared only by a measured check, once every running session was started after J's install), D3 = TRDD-98SYFA1K (ai-maestro server LOCAL roots and the conversationSlug defect), D4 = TRDD-HGBAMGGS (plugin type-check; pinned devDependency install (session decision under the full-authority grant). Source: the card's Approval log entry of 2026-10-23, which authorizes the install with ignore-scripts=true, and its Implementation log entries of 2026-10-24, which record the pins and, quoted from the card, "a hand run of better-sqlite3's own install script under Node 22 in the plugin session's tree (not covered: the USER's 2026-10-22 consent on TRDD-7KY62GNB covers that script only through ensure-deps)". That hand run is not covered by the 2026-10-22 consent, and no USER ruling is recorded). E = TRDD-SQG3WBX8 (stop inferring LOCAL from `.claude/local/`, which holds nothing of the pillars once D2 has moved the in-tree LOCAL cards, since the PROJECT index now lives in `design/`, U11). J = TRDD-UFQUF21L (the janitor code change and its rule-text LOCAL-path correction, in the janitor repository); J gates D2 and the first plugin release that writes LOCAL cards into the slug folder (C5's `corpusRootFor` local retarget), not C1. That "not C1" holds only because of the LOCAL build rule (G): C1 never creates a slug `design/` for the index, so the janitor hook has no new folder to move. That rule only stops C1 from creating the hook's trigger; it does not stop the hook from moving a slug corpus that already exists, so D2 depends on J. Until D2 lands, the rule is the only guard against the hook (C1 done-when). Order: D1, C1 and J, with two steps that are not yet filed as cards and have no TRDD id, the consumer skip (DD2), done before C1's release, and the commit of `design/.gitignore` in each known repo, done before the release that writes it; then the plugin publish and user-scope install; then D2; then E; then C9, which follows E because it waits on USER ruling 3. D2 and E are blocked by J because the janitor SessionStart hook moves the slug design folder in-tree under the conditions stated in §5.1 Index location (the slug `design/` is a directory, the in-tree folder holds no TRDD-*.md anywhere, and the project has no git repository or the in-tree path is ignored); J's transitional dual-root read (in-tree wins a same-id conflict) covers the interval. Rollout order: `design/.gitignore` with the line `*_index_3ps.db*` is committed in the known repos before the release that writes it, so that release does not leave a dirty tree; the supervising session commits ai-maestro's, and the USER owns the others. This rollout step is also the mitigation for the read-verb write of `design/.gitignore` (DD2). Card edits that follow from the registration skip (made by the supervising session when this revision is applied): the hazard box of the C1 card TRDD-G8X0AJ8X (line 47 when read on 2026-10-24) keeps only its second half, that C2's first-sight registration skips a folder that fails the corpus test, and drops the half that says the `trddgrep` walk-up does not take such a folder as a corpus (withdrawn, DD3); the C2 card TRDD-3Z8RW9PB gets a box for the skip, with the test and the neuter of the C2 row. Existing plugin tests that assert the index is not under the design folder (the old `3P-IDX-02` meaning) go red with C1 and are in C1's scope. Orphans are regenerable cache: a `.claude/local/pillar-index/` written by an in-progress C1 build, and a LOCAL index that the janitor hook moved under `.claude/local/design/`. DD6 must not require its target to be absent, because the USER index will already live in `~/.claude/3-pillars/design/` once C1 ships. The consumer skip (DD2) is a real EHT (not yet filed) that blocks C1's release: the janitor's `design-tracked.py:40` (janitor 3.8.13) and the `trdd_common.py` walk read `design/`; its janitor issue needs the USER's go-ahead.

---

## 8. Decisions on the former open questions

The USER delegated these: "do not ask for my opinion. ask the advisor." Each former question is
now a DECISION, made by the planner with the advisor (each decision below carries its reasoning; Q3's measurement is §9 M14; the advisor rounds are in a gitignored working file on the planning host).

- **Q1 (#164 vs U3/U7) — DECIDED.** The tool reads and writes USER cards wherever they are on disk.
  #164 (2026-09-12) is earlier than U3/U7 (2026-10-23), and U7 says there is no secure identification
  outside the harness, so a membership check there cannot be enforced. #164 membership refusal is a
  harness-only extra.
- **Q2 (where USER copies sit in a project) — DECIDED.** DD9: the project LOCAL root.
- **Q3 (NOTIFY placement) — DECIDED, MEASURED.** 11391 code files scanned (ai-maestro-plugins cache
  all versions including janitor 3.6.3-3.8.13, web-scenario-tester 0.1.11, the role plugins, the
  plugin src and scripts, ai-maestro scripts/lib/services/app); 122 mention `trddgrep`; the capture
  shape (`$(trddgrep`, `trddgrep ... |`, subprocess/execFile/spawn of trddgrep) hit 9 lines, all false
  positives (a `|` inside the tool's own help/error strings, plus build.mjs tool-name array): 0 captures
  of write-verb stdout (§9 M14). Decision: the NOTIFY block goes to stdout AFTER the verb result; `new`
  keeps its existing first stdout line; scripts that need a stable machine shape use `--porcelain`,
  which emits `NOTIFY<TAB>role<TAB>name` lines after the result line.
- **Q4 (release order) — DECIDED.** C1-C8 and C10 land before the first publish (the published skill and
  help must describe shipped behaviour); C9 (spec 5.0.0 and rule deltas) is applied after publish and
  user-scope install, per ruling 3 as narrowed in the header. Session decision, 2026-10-24: C10 is in that set because its limits refuse values the unpublished code accepts, and adding them after a publish would break installed users.
- **Q5 (write atomicity) — DECIDED.** DD10, all-or-nothing.
- **Q6 (USER card root) — DECIDED.** DD6.
- **Q7 (overrides) — DECIDED.** Drop both index-dir overrides; tests redirect HOME.
- **Q8 (prrdgrep/specgrep scopes) — DECIDED.** v1 adds only the `env` scope-root lines.
- **Q9 (workgroup grammar) — DECIDED.** `[a-z0-9][a-z0-9-]{0,63}`; write verbs refuse to SET a
  non-conforming value; an existing non-conforming value is a lint finding, `WORKGROUP-NAME-INVALID`
  (§5.1, C5).
- **Q10 (receiving a copy from another host) — DECIDED.** No import verb. The receiver drops the
  file into the right root (DD9) and `lint --all-scopes` reports any conflict; nothing is auto-merged.
  For USER cards the cross-host channel is the workgroup's own repository (#164: "each group has a
  dedicated github repo"; members "pull and synch" from it): a clone of it is a registry corpus like
  any other, the editor pushes there, members pull. The issue-with-attachment route is for PROJECT
  cards and for hosts outside the group.
- **Q11 (where LOCAL cards live) — DECIDED by the USER.** LOCAL cards in `~/.claude/projects/<slug>/design/` (13:47:54Z, ~14:00Z; DD5, DD14), LOCAL index the file `local_scope_index_3ps.db` in that same design folder (U11, 2026-10-24T05:58:04+0200, superseding the 13:53:59Z rendering `~/.claude/projects/<slug>/pillar-index/`; DD2). This reverses TRDD-WY198OIP and the owner's 2026-09-12 directive (ai-maestro#163, still OPEN; whether to note it there is the USER's call).
- **Q12 (LOCAL slug derivation) — OPEN, a measurement and not a decision.** Name the function the janitor uses for the LOCAL memory slug and make the plugin call the same rule; test it from a session opened via `~/Code` and one opened via `/Volumes`. The decision (match the LOCAL wikimem slug, DD14) is made.

---

## 9. Verification plan, and the evidence this plan rests on

### 9.1 How each change is proven

- **V1 fixture differential per scope:** one fixture tree with a project `design/`, a
  slug LOCAL root `~/.claude/projects/<slug>/design/`, and a USER root under a redirected HOME; for each of `--scope project`,
  `local`, `user` and `--all-scopes`, the board, `next`, search and porcelain outputs are compared
  with the walk (`--no-index`): byte-identical.
- **V2 single-corpus byte identity:** board, lint, search and porcelain on a frozen copy of the
  ai-maestro corpus are byte-identical to plugin HEAD (protects the janitor regex).
- **V3 multi-copy divergence fixture:** three copies of one card in three registry corpora; (a)
  identical → `set` writes all three and NOTIFY lists three copies; (b) one copy edited by hand →
  `set` exits 2, names both paths, and all three files are byte-identical to before (`cmp`); (c)
  `--copy` repairs one; (d) a read warns once, naming both paths.
- **V4 notify list:** for every write verb, the block's parties equal the card's `assignee:` values,
  the `min-approval-requirement:` title (absent for `none`), and the `workgroup:` of a USER card; the
  tool makes no network call (? INFERRED method; choose a concrete one in C8).
- **V5 privacy:** a `scope: user` card placed in a git-tracked `design/` gives `SCOPE-PRIVACY-LEAK`.
- **V6 index containment:** the suite runs under a redirected HOME. Positive control that the redirect reached each spawned CLI (session decision): every spawned `trddgrep` also runs `trddgrep env`, whose `registry=<path>` line (`trddgrep.mjs:1750-1769` at plugin HEAD f8f64ff; the registry block at `:382-393` excludes only `help`, `--help` and `-h`, so it runs for `env` and registers a corpus (the comment at `:1745-1749` that calls the `env` case read-only is about environment resolution, not about this block), and `registryPath()` defaults to `os.homedir()`, which honours `$HOME`) must start with the fake HOME; a `registry=` path outside the fake HOME shows that the redirect missed that child. The C2 registry test is the exception: it spawns only the verb under test and never `env`, because an `env` beside each spawn registers each fixture corpus by itself and would satisfy the test without the verb (C2 row). Once C1 lands, `trddgrep env` also prints `index=<resolved path>` or `index=none <reason>` (C1 row), and V6 asserts that this path lies under the fake HOME. Secondary check, by entry name and never by count: before and after the suite, list the entry names at depth 1 of `~/.claude/3-pillars/` and of `~/.claude/3-pillars/design/` in the real home, and of the retired rungs `~/.aimaestro/pillar-index` and `~/.cache/3-pillars`; a new entry matching `*_index_3ps.db*` fails the check, and a new entry with any other name that is not one of the fixture's is reported, not failed, because other host sessions write in `~/.claude/3-pillars/` and its `design/` while the suite runs; `git status --porcelain --ignored` of the plugin repo's own `design/` is unchanged before and after (PROJECT containment, which a redirected HOME does not give; an addition of 0.2.9 that no review finding asked for); and the USER index file appears under the redirected HOME in the USER test. Blind spots, stated: the entry-name compare cannot see a rewrite of an index file that already exists in the real home, so the `registry=` and `index=` paths are the primary proof and the compare is secondary; `git status --porcelain --ignored` on the plugin repo's own `design/` shows an already existing ignored index as `!!` whether or not a test modified it, and can turn red falsely because the plugin session runs `trddgrep` on that same folder meanwhile; and the `registry=` check proves the redirect for a spawn that runs `env`, not for every spawn. A global setup that asserts the home directory is the fixture HOME protects code running in the test process only; it is not the mitigation for spawned CLIs, whose environment is set per spawn. Named eviction test (session decision): build a USER index under the fixture HOME, change the resolved root through rung (a) `PILLARS_USER_DESIGN_DIR` to a new root holding the SAME relative card names with DIFFERENT content, reopen, and assert each row's path and content come from the new root; assert on rows, never on file bytes.
- **Neuter per new guard:** each new guard (registry append, collision roots, USER classification,
  declared-scope precedence, all-or-nothing, each lint, each NOTIFY line) has one recorded neuter run
  that reddens a test NAMED for it; a neuter that reddens everything or nothing is a finding about
  the test.

### 9.2 Evidence — load-bearing observations from the peer measurements (pasted, because `reports/` is gitignored and host-local)

From `<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-multiscope-plan.md` and `.../20261023_125127+0200-measure-per-scope-index.md` (peer session,
2026-10-23); "re-verified here" marks what this session read itself:
- **M1** the index stores absolute realpaths: `files.path TEXT PRIMARY KEY`; `records.path` and
  `edges.path` are path-keyed; `files.identity` is `git:<blob-sha>` or `stat:<size>:<mtime-ns>`.
- **M2** a missing index is built silently: `openIndex` mkdirs, creates, migrates and stamps; no
  console output in `index-db.ts`/`index-build.ts`; the heal ledger is `<index>.sqlite.heal.json`
  beside the index.
- **M3** a nested `.gitignore` of `*` ignores itself and its siblings (mktemp repo, `check-ignore`).
- **M4** (re-read at plugin HEAD f8f64ff in 0.2.9) one `trddgrep` invocation resolves ONE corpus (`src/scripts/trddgrep.mjs:200` and `src/lib/pillar/cli.ts:223`: the `--design-dir` value, or `findDesignRoot()`), and the CLI does read `userDesignRoot()`: `scopeOfDesignDir` reads it for the scope verdict (`kinds.ts:422`), and `index-verify --all` builds its sweep list from the corpus, `userDesignRoot()` and the registry (`trddgrep.mjs:1047`, `:1054`). The 0.2.8 wording of this item, that the CLI never reads `userDesignRoot()`, is not true at f8f64ff (review r6, LOW-5).
- **M5** `pillarIndexDir` callers at plugin c74c84b: `index-open.ts:132,164`; `index-verify.ts:289`;
  `trddgrep.mjs:1049`; defined at `state-dir.ts:24` (the definition re-verified here, at c74c84b; at plugin HEAD f8f64ff the resolver is `pillarIndexDirFor`, `state-dir.ts:30-39`).
- **M6** no CODE consumer of `--porcelain`; the janitor parses the HUMAN board dump (re-verified
  here: `jev_compaction_lane.py:93-94`).
- **M7** no PROJECT-cites-LOCAL lint; `ID-DUPLICATE` is per corpus only; `scopeOfDesignDir`
  mis-scopes the USER root (re-verified here, and live on G0TDJE4R).
- **M8** only `dist/trddgrep.mjs` bundles the index-dir code.
- **M9** the plugin repo has no LOCAL corpus and does NOT ignore `.claude/local/`.
- **M10** (planning host only, not a property of other hosts) `~/.claude/3-pillars` was absent when measured; `~/.aimaestro/pillar-index` had 279 entries.
- **M11** (this session) the janitor DATA USER root holds 9 cards; 1 declares `scope: user`
  (G0TDJE4R, archived), 8 declare no scope.
- **M12** (this session) `grep -rln workgroup` over `$P/src` and `ai-maestro/lib` finds no file: the
  field does not exist yet.
- **M13** (this session) LOCAL cards are SPLIT between the decided slug root and the retired in-tree root: `find ~/.claude/projects -path "*/design/*" -name
  "TRDD-*.md"` counts 31 cards in 9 slug-dir corpora (the decided LOCAL root, DD5), every one at `<slug>/design/<zone>/` (18
  tasks, 12 archived, 1 proposals); the retired in-tree `.claude/local/design/` holds 3 in ai-maestro (11 across
  a depth-6, non-exhaustive search; 28 across 9 projects at maxdepth 7, measured later the same day).
- **M14** (this session, advisor round 1) the Q3 capture scan: 11391 code files scanned
  (ai-maestro-plugins cache, all versions including janitor 3.6.3-3.8.13, web-scenario-tester 0.1.11,
  the role plugins; the plugin src and scripts; ai-maestro scripts, lib, services and app); 122 mention
  `trddgrep`; the capture-shape regex (`$(trddgrep`, `trddgrep ... |`, subprocess/execFile/spawn of
  trddgrep) hit 9 lines, ALL false positives (a `|` inside the tool's own help and error strings, plus
  build.mjs tool-name array). 0 captures of write-verb stdout. This replaces the first scan, which
  ended in `head -40` and was truncated.

### 9.3 Orchestrator action (done)

The two peer measurements were moved out of /tmp (advisor finding 7: plans and evidence never live in /tmp) and are cited in §9.2
of this plan; they now live at `<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-multiscope-plan.md` and
`<ai-maestro>/reports/3-pillars/20261023_125127+0200-measure-per-scope-index.md`. `reports/` is gitignored, so these files
exist only on the host that ran the measurement; §9.2 pastes their load-bearing content for that reason.
